'use strict';

const RATE_LIMIT_MS = 5000;
const CACHE_MS = 15000;
const { cleanWatchlist } = require('./market-data');

function registerMarketIpc({ ipcMain, getWindow, getWindows, getMarketData, onMarketData = () => {} }) {
  const lastRequest = new WeakMap();
  const cache = new Map();
  const isAuthorized = sender => {
    const windows = typeof getWindows === 'function' ? getWindows() : [getWindow()];
    return windows.some(window => window && (!window.isDestroyed || !window.isDestroyed()) && sender === window.webContents);
  };
  ipcMain.handle('market:get', async (event, input) => {
    if (!isAuthorized(event.sender)) return { ok: false, error: 'Market data request was not authorized.' };
    try {
      const key = JSON.stringify(cleanWatchlist(input));
      const now = Date.now();
      const cached = cache.get(key);
      if (cached && now - cached.at < CACHE_MS) return cached.value;
      if (now - (lastRequest.get(event.sender) || 0) < RATE_LIMIT_MS) {
        return { ok: false, error: 'Please wait a few seconds before refreshing market data.' };
      }
      lastRequest.set(event.sender, now);
      const value = await getMarketData(input);
      if (value && value.ok) onMarketData(value);
      cache.set(key, { at: Date.now(), value });
      while (cache.size > 8) cache.delete(cache.keys().next().value);
      return value;
    } catch (error) {
      return { ok: false, error: error.message || 'Market data could not be loaded.' };
    }
  });
}

module.exports = { registerMarketIpc };
