'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { registerWeatherIpc } = require('../weather-ipc');

test('weather IPC caches briefly but lets the user force a fresh lookup', async () => {
  const handlers = {};
  const window = { webContents: {} };
  const settings = { weather: { enabled: true, last: null } };
  let fetchCount = 0, saveCount = 0;
  registerWeatherIpc({
    ipcMain: { handle: (name, handler) => { handlers[name] = handler; } },
    getWindow: () => window,
    getSettings: () => settings,
    save: () => { saveCount++; },
    getWeather: async () => ({ temperature: ++fetchCount })
  });
  const handler = handlers['weather:get'];
  const event = { sender: window.webContents };

  assert.equal((await handler(event, { latitude: 51, longitude: 0 })).weather.temperature, 1);
  assert.equal((await handler(event, { latitude: 51, longitude: 0 })).weather.temperature, 1);
  assert.equal((await handler(event, { latitude: 51, longitude: 0, force: true })).weather.temperature, 2);
  assert.equal(fetchCount, 2);
  assert.equal(saveCount, 2);
});
