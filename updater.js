'use strict';

function parsedVersion(value) {
  const match = String(value || '').match(/^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/);
  return match ? { parts: match.slice(1, 4).map(Number), pre: match[4] || '' } : null;
}

function versionAtLeast(actual, minimum) {
  const a = parsedVersion(actual), b = parsedVersion(minimum);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) if (a.parts[i] !== b.parts[i]) return a.parts[i] > b.parts[i];
  return !a.pre || !!b.pre && a.pre.localeCompare(b.pre, undefined, { numeric: true }) >= 0;
}

function registerUpdater({ app, autoUpdater, ipcMain, dialog, send }) {
  let requiredUpdate = null;
  const finishRequiredUpdate = (error, info) => {
    const current = requiredUpdate;
    if (!current) return;
    requiredUpdate = null;
    clearTimeout(current.timer);
    error ? current.reject(error) : current.resolve(info);
  };
  const requireMinimumUpdate = minimumVersion => {
    if (!parsedVersion(minimumVersion)) return Promise.reject(Object.assign(new Error('Invalid required version.'), { safeCode: 'invalid_version' }));
    if (versionAtLeast(app.getVersion(), minimumVersion)) return Promise.resolve({ alreadyCurrent: true });
    if (!app.isPackaged) return Promise.reject(Object.assign(new Error('This source build cannot install updates.'), { safeCode: 'source_build' }));
    if (requiredUpdate) return Promise.reject(Object.assign(new Error('Another required update is already running.'), { safeCode: 'update_busy' }));
    return new Promise((resolve, reject) => {
      requiredUpdate = { minimumVersion, resolve, reject, timer: setTimeout(() => finishRequiredUpdate(Object.assign(new Error('Update check timed out.'), { safeCode: 'update_timeout' })), 120000) };
      autoUpdater.checkForUpdates().catch(error => finishRequiredUpdate(Object.assign(error, { safeCode: 'update_check_failed' })));
    });
  };

  ipcMain.handle('updates:check', async () => {
    if (!app.isPackaged) return { ok: false, message: 'Updates are available in installed builds. This source version can be updated by replacing its files.' };
    try { await autoUpdater.checkForUpdates(); return { ok: true }; }
    catch (error) { return { ok: false, message: 'Update check failed: ' + String(error.message || error) }; }
  });
  autoUpdater.autoDownload = false;
  autoUpdater.on('update-available', info => {
    send({ type: 'nib-update', version: info.version });
    if (requiredUpdate) {
      if (!versionAtLeast(info.version, requiredUpdate.minimumVersion)) {
        finishRequiredUpdate(Object.assign(new Error('The available Nib release does not meet the required version.'), { safeCode: 'required_release_unavailable' }));
        return;
      }
      autoUpdater.downloadUpdate().catch(error => finishRequiredUpdate(Object.assign(error, { safeCode: 'update_download_failed' })));
      return;
    }
    dialog.showMessageBox({ type: 'info', buttons: ['Update now', 'Later'], defaultId: 0, cancelId: 1,
      title: 'Nib update', message: `Nib ${info.version} is available`, detail: 'Update now? Nib will download it and restart.' })
      .then(result => { if (result.response === 0) autoUpdater.downloadUpdate().catch(() => {}); });
  });
  autoUpdater.on('update-not-available', () => {
    if (requiredUpdate) finishRequiredUpdate(Object.assign(new Error('No update is available that meets the required version.'), { safeCode: 'required_release_unavailable' }));
  });
  autoUpdater.on('update-downloaded', () => {
    if (requiredUpdate) {
      finishRequiredUpdate(null, { downloaded: true });
      setTimeout(() => autoUpdater.quitAndInstall(true, true), 400);
      return;
    }
    autoUpdater.quitAndInstall(true, true);
  });
  autoUpdater.on('error', error => {
    console.log('[update] error:', error.message);
    if (requiredUpdate) finishRequiredUpdate(Object.assign(new Error('Required update failed.'), { safeCode: 'update_failed' }));
  });
  if (app.isPackaged) {
    setTimeout(() => autoUpdater.checkForUpdates().catch(() => {}), 15000);
    setInterval(() => autoUpdater.checkForUpdates().catch(() => {}), 6 * 60 * 60 * 1000);
  }
  return { requireMinimumUpdate, versionAtLeast };
}

module.exports = { registerUpdater, versionAtLeast };
