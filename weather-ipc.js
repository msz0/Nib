'use strict';

const WEATHER_CACHE_MS = 5 * 60 * 1000;

function registerWeatherIpc({ ipcMain, getWindow, getSettings, save, getWeather }) {
  ipcMain.handle('weather:get', async (event, coords) => {
    const window = getWindow();
    const settings = getSettings();
    if (!window || event.sender !== window.webContents || !settings.weather?.enabled) {
      return { ok: false, error: 'Live weather is not enabled.' };
    }
    if (coords?.force !== true && Date.now() - (settings.weather.last?.at || 0) < WEATHER_CACHE_MS) {
      return { ok: true, weather: settings.weather.last };
    }
    try {
      const weather = await getWeather(coords?.latitude, coords?.longitude);
      settings.weather.last = { ...weather, at: Date.now() };
      save();
      return { ok: true, weather: settings.weather.last };
    } catch (error) {
      return { ok: false, error: error.message || 'Weather lookup failed.' };
    }
  });
}

module.exports = { registerWeatherIpc };
