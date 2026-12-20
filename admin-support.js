const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const FEATURE_FLAGS = new Set(['calendar.google', 'screen.ocr', 'voice.memo', 'ai.chat']);
const REPAIR_ACTIONS = new Set(['retry_calendar_sync', 'refresh_app_state']);
const FEATURES = new Set(['media', 'focus', 'notes', 'clipboard', 'files', 'calendar', 'apps', 'discord', 'chat', 'coffee', 'system', 'screen_tools', 'voice_memo', 'claude']);
const MAX_ACTIONS = 20;

function create({ file, installationFile, config, encrypt, decrypt, openExternal, appVersion }) {
  const baseUrl = String(config && config.supabaseUrl || '').replace(/\/+$/, '');
  const anonKey = String(config && config.anonKey || '').trim();
  let session = null;
  let pendingState = '';
  let user = null;
  let consent = false;
  let revokePending = false;
  let remoteFlags = {};
  let installationId = '';
  const usage = new Map();
  let lastUsageFlush = 0;

  const configured = () => /^https:\/\//i.test(baseUrl) && !!anonKey;
  const readEncrypted = () => {
    try { return JSON.parse(decrypt(fs.readFileSync(file))); }
    catch (error) {
      if (fs.existsSync(file)) throw new Error('Could not read the encrypted Nib support account: ' + error.message);
      return null;
    }
  };
  const persist = () => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const temp = file + '.tmp';
    try {
      fs.writeFileSync(temp, encrypt(JSON.stringify({ session, user, consent, revokePending, remoteFlags })));
      fs.renameSync(temp, file);
    } catch (error) {
      try { fs.rmSync(temp, { force: true }); } catch {}
      throw new Error('Could not securely save Nib support account: ' + error.message);
    }
  };
  const loadInstallationId = () => {
    try {
      const value = fs.readFileSync(installationFile, 'utf8').trim();
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) return value;
    } catch {}
    return rotateInstallationId();
  };
  function rotateInstallationId() {
    installationId = crypto.randomUUID();
    fs.mkdirSync(path.dirname(installationFile), { recursive: true });
    fs.writeFileSync(installationFile, installationId, { mode: 0o600 });
    return installationId;
  }
  const saved = readEncrypted();
  if (saved) {
    session = saved.session || null;
    user = saved.user || null;
    consent = saved.consent === true;
    revokePending = saved.revokePending === true;
    remoteFlags = saved.remoteFlags && typeof saved.remoteFlags === 'object' ? saved.remoteFlags : {};
  }
  installationId = loadInstallationId();

  const status = () => ({
    configured: configured(),
    connected: !!(session && session.access_token && user && user.id),
    consent,
    userId: user && user.id || '',
    email: user && user.email || '',
    installationId,
    revokePending,
    remoteFlags: { ...remoteFlags }
  });

  async function jsonRequest(url, options = {}) {
    const response = await fetch(url, {
      ...options,
      signal: options.signal || AbortSignal.timeout(15000)
    });
    let data = {};
    try { data = await response.json(); } catch {}
    if (!response.ok) {
      const error = new Error(data.msg || data.message || data.error_description || data.error || 'Support service request failed (HTTP ' + response.status + ').');
      error.status = response.status;
      throw error;
    }
    return data;
  }

  async function authRequest(pathname, body) {
    return jsonRequest(baseUrl + '/auth/v1/' + pathname, {
      method: 'POST',
      headers: { apikey: anonKey, 'content-type': 'application/json' },
      body: JSON.stringify(body)
    });
  }

  async function refreshSession() {
    if (!session || !session.refresh_token) throw new Error('Link your Nib account in Settings first.');
    if (Number(session.expires_at || 0) > Math.floor(Date.now() / 1000) + 60) return;
    const renewed = await authRequest('token?grant_type=refresh_token', { refresh_token: session.refresh_token });
    session = {
      ...renewed,
      expires_at: Math.floor(Date.now() / 1000) + Math.max(60, Number(renewed.expires_in) || 3600)
    };
    if (renewed.user) user = { id: renewed.user.id, email: renewed.user.email || '' };
    persist();
  }

  async function api(endpoint, options = {}) {
    await refreshSession();
    return jsonRequest(baseUrl + '/rest/v1/' + endpoint, {
      method: options.method || 'GET',
      headers: {
        apikey: anonKey,
        Authorization: 'Bearer ' + session.access_token,
        ...(options.body ? { 'content-type': 'application/json', Prefer: options.prefer || 'return=representation' } : {}),
        ...(options.headers || {})
      },
      ...(options.body ? { body: JSON.stringify(options.body) } : {})
    });
  }

  async function startEmailLink(value) {
    if (!configured()) throw new Error('Nib support is not configured for this Supabase project yet.');
    const email = String(value || '').trim().toLowerCase();
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.');
    pendingState = crypto.randomBytes(24).toString('hex');
    const redirect = 'http://127.0.0.1:47821/nib/auth/callback?state=' + pendingState;
    try {
      await authRequest('otp?redirect_to=' + encodeURIComponent(redirect), { email, create_user: true });
      return { ok: true, message: 'Check your email and open the Nib sign-in link on this PC.' };
    } catch (error) {
      pendingState = '';
      throw error;
    }
  }

  function callbackPage(request) {
    const url = new URL(request.url, 'http://127.0.0.1');
    if (url.pathname !== '/nib/auth/callback') return false;
    const requestedState = url.searchParams.get('state') || '';
    const content = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; connect-src 'self'; style-src 'unsafe-inline'"><title>Nib account sign-in</title><body style="font:16px Segoe UI,sans-serif;background:#101210;color:#eee;display:grid;place-items:center;min-height:90vh"><p id="status">Completing sign-in for Nib…</p><script>
(() => {
  const state = ${JSON.stringify(requestedState)};
  const values = new URLSearchParams(location.hash.replace(/^#/, ''));
  const payload = {
    state,
    access_token: values.get('access_token'),
    refresh_token: values.get('refresh_token'),
    expires_in: values.get('expires_in')
  };
  history.replaceState(null, '', location.pathname);
  if (!payload.access_token || !payload.refresh_token) {
    document.getElementById('status').textContent = 'Sign-in link is invalid or expired. Close this tab and request a new link in Nib.';
    return;
  }
  fetch('/nib/auth/callback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) })
    .then(async response => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not finish Nib sign-in.');
      document.getElementById('status').textContent = 'Nib account connected. You can close this tab and return to Nib.';
    })
    .catch(error => { document.getElementById('status').textContent = error.message; });
})();
</script></body>`;
    return content;
  }

  function callbackPost(request, response, onConnected = () => {}) {
    const url = new URL(request.url, 'http://127.0.0.1');
    if (request.method !== 'POST' || url.pathname !== '/nib/auth/callback') return false;
    let raw = '';
    let tooLarge = false;
    request.on('data', chunk => {
      raw += chunk;
      if (raw.length > 20000) {
        tooLarge = true;
        request.destroy();
      }
    });
    request.on('end', async () => {
      try {
        if (tooLarge) throw new Error('Sign-in response was too large.');
        const result = await finishEmailLink(JSON.parse(raw || '{}'));
        onConnected(result);
        response.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
        response.end(JSON.stringify({ ok: true }));
      } catch (error) {
        response.writeHead(400, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
        response.end(JSON.stringify({ ok: false, error: error.message || 'Could not complete Nib sign-in.' }));
      }
    });
    return true;
  }

  async function finishEmailLink(payload) {
    if (!payload || !pendingState || payload.state !== pendingState) throw new Error('This sign-in link was not requested by Nib or has expired.');
    const accessToken = String(payload.access_token || '');
    const refreshToken = String(payload.refresh_token || '');
    if (accessToken.length < 20 || accessToken.length > 10000 || refreshToken.length < 20 || refreshToken.length > 10000) {
      throw new Error('The sign-in response was invalid.');
    }
    const profile = await jsonRequest(baseUrl + '/auth/v1/user', {
      headers: { apikey: anonKey, Authorization: 'Bearer ' + accessToken }
    });
    if (!profile || !profile.id || !profile.email) throw new Error('Supabase did not return a verified email account.');
    session = {
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_at: Math.floor(Date.now() / 1000) + Math.max(60, Number(payload.expires_in) || 3600)
    };
    user = { id: profile.id, email: profile.email };
    pendingState = '';
    persist();
    if (consent) await registerInstallation();
    return status();
  }

  async function registerInstallation() {
    if (!consent || !status().connected) throw new Error('Sign in and enable remote support consent first.');
    const response = await api('nib_installations?on_conflict=installation_id', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=representation',
      body: {
        installation_id: installationId,
        user_id: user.id,
        app_version: String(typeof appVersion === 'function' ? appVersion() : 'unknown').slice(0, 40),
        platform: 'windows',
        last_seen_at: new Date().toISOString(),
        telemetry_consent: true
      }
    });
    if (!Array.isArray(response) || !response.length) throw new Error('Support service did not confirm this installation.');
    return response[0];
  }

  async function setConsent(enabled) {
    if (enabled === true) {
      if (!status().connected) throw new Error('Connect your Nib account before enabling remote support.');
      consent = true;
      revokePending = false;
      try {
        persist();
        await registerInstallation();
      } catch (error) {
        consent = false;
        persist();
        throw error;
      }
    } else {
      const shouldRevoke = status().connected && consent;
      consent = false;
      revokePending = shouldRevoke;
      usage.clear();
      persist();
      if (shouldRevoke) {
        try { await retryRevocation(); }
        catch { return { ...status(), warning: 'Remote support is disabled on this PC. Removal of previously uploaded data will retry when online.' }; }
      }
    }
    return status();
  }

  async function retryRevocation() {
    if (!revokePending || !status().connected) return status();
    await api('rpc/nib_revoke_telemetry', { method: 'POST', body: { p_installation_id: installationId } });
    revokePending = false;
    persist();
    return status();
  }

  async function disconnect() {
    if (consent) await setConsent(false);
    if (revokePending) await retryRevocation();
    if (status().connected) {
      try {
        await jsonRequest(baseUrl + '/auth/v1/logout', {
          method: 'POST',
          headers: { apikey: anonKey, Authorization: 'Bearer ' + session.access_token }
        });
      } catch (error) {
        if (error.status !== 401) throw error;
      }
    }
    session = null;
    user = null;
    consent = false;
    revokePending = false;
    remoteFlags = {};
    usage.clear();
    rotateInstallationId();
    persist();
    return status();
  }

  function trackFeature(feature) {
    if (!consent || !FEATURES.has(feature)) return false;
    usage.set(feature, Math.min(100000, (usage.get(feature) || 0) + 1));
    return true;
  }

  async function flushUsage() {
    if (!consent || !usage.size || Date.now() - lastUsageFlush < 60000) return;
    const counts = [...usage.entries()];
    const day = new Date().toISOString().slice(0, 10);
    await registerInstallation();
    for (const [feature, count] of counts) {
      await api('rpc/nib_record_usage', {
        method: 'POST',
        body: { p_installation_id: installationId, p_day: day, p_feature_key: feature, p_event_count: count }
      });
    }
    usage.clear();
    lastUsageFlush = Date.now();
  }

  async function submitDiagnostics(records) {
    if (!consent || !status().connected) throw new Error('Enable remote support consent before submitting diagnostics.');
    if (!Array.isArray(records) || records.length > 10) throw new Error('Invalid diagnostic batch.');
    const safeRecords = records.map(item => {
      const component = String(item && item.component || '');
      const errorCode = String(item && item.error_code || '');
      if (!/^[A-Za-z0-9._-]{1,80}$/.test(component) || !/^[A-Za-z0-9._-]{1,80}$/.test(errorCode)) {
        throw new Error('Diagnostic fields must be short error codes only.');
      }
      return {
        installation_id: installationId,
        app_version: String(typeof appVersion === 'function' ? appVersion() : 'unknown').slice(0, 40),
        component,
        error_code: errorCode
      };
    });
    if (safeRecords.length) {
      await api('nib_diagnostics', {
        method: 'POST',
        prefer: 'return=minimal',
        body: safeRecords
      });
    }
    return { submitted: safeRecords.length };
  }

  const featureEnabled = key => remoteFlags[key] !== false;
  async function setFeatureFlag(key, enabled) {
    if (!FEATURE_FLAGS.has(key) || typeof enabled !== 'boolean') throw new Error('Unsupported feature setting.');
    remoteFlags = { ...remoteFlags, [key]: enabled };
    persist();
  }

  function normalizeAction(row) {
    if (!row || typeof row.id !== 'string' || row.status !== 'delivered' || !row.payload || typeof row.payload !== 'object') return null;
    const payload = row.payload;
    if (row.action_type === 'require_update' &&
      Object.keys(payload).length === 1 &&
      typeof payload.minimum_version === 'string' &&
      /^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]+)?$/.test(payload.minimum_version)) {
      return { id: row.id, type: row.action_type, payload };
    }
    if (row.action_type === 'feature_flag' &&
      Object.keys(payload).length === 2 &&
      FEATURE_FLAGS.has(payload.key) &&
      typeof payload.enabled === 'boolean') {
      return { id: row.id, type: row.action_type, payload };
    }
    if (row.action_type === 'repair_action' &&
      Object.keys(payload).length === 1 &&
      REPAIR_ACTIONS.has(payload.repair)) {
      return { id: row.id, type: row.action_type, payload };
    }
    if (row.action_type === 'diagnostics_request' && Object.keys(payload).length === 0) {
      return { id: row.id, type: row.action_type, payload };
    }
    return null;
  }

  async function ackAction(id, state, summary = '') {
    await api('rpc/nib_ack_admin_action', {
      method: 'POST',
      body: { p_action_id: id, p_status: state, p_result_summary: String(summary).slice(0, 500) }
    });
  }

  async function pollActions(handleAction) {
    if (!consent || !status().connected) return { handled: 0 };
    const rows = await api('rpc/nib_claim_admin_actions', {
      method: 'POST',
      body: { p_installation_id: installationId }
    });
    let handled = 0;
    for (const row of (Array.isArray(rows) ? rows : []).slice(0, MAX_ACTIONS)) {
      const action = normalizeAction(row);
      if (!action) {
        await ackAction(row.id, 'failed', 'unsupported_action');
        handled++;
        continue;
      }
      try {
        const result = await handleAction(action);
        await ackAction(action.id, 'completed', result && result.summary || 'completed');
      } catch (error) {
        await ackAction(action.id, 'failed', error && error.safeCode || 'action_failed');
      }
      handled++;
    }
    return { handled };
  }

  return {
    status,
    startEmailLink,
    callbackPage,
    callbackPost,
    finishEmailLink,
    setConsent,
    retryRevocation,
    disconnect,
    registerInstallation,
    trackFeature,
    flushUsage,
    submitDiagnostics,
    featureEnabled,
    setFeatureFlag,
    pollActions
  };
}

module.exports = { create, __test: { FEATURE_FLAGS, REPAIR_ACTIONS } };
