'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { getWeather, seasonFor } = require('../weather');

test('maps forecast codes and rejects invalid data', async () => {
  const requests = [];
  const fetchFn = async url => {
    requests.push(url);
    return {
      ok: true,
      json: async () => url.hostname === 'api.open-meteo.com'
        ? {
          timezone: 'Europe/London',
          current: {
            time: '2026-07-01T12:00', temperature_2m: 12.6, weather_code: 95,
            apparent_temperature: 11, relative_humidity_2m: 75, wind_speed_10m: 14,
            wind_direction_10m: 270, wind_gusts_10m: 22, pressure_msl: 1012,
            visibility: 10000, uv_index: 4, is_day: 1
          },
          hourly: {
            time: ['2026-07-01T12:00', '2026-07-01T13:00'],
            temperature_2m: [13, 14], precipitation_probability: [30, 40],
            wind_speed_10m: [14, 16], weather_code: [95, 61]
          },
          daily: {
            time: ['2026-07-01'],
            temperature_2m_max: [18], temperature_2m_min: [9],
            precipitation_probability_max: [55], weather_code: [95],
            sunrise: ['2026-07-01T04:45'], sunset: ['2026-07-01T21:20'],
            uv_index_max: [6], wind_speed_10m_max: [25]
          }
          }
        : { current: { us_aqi: 42, european_aqi: 18, pm2_5: 7.2, pm10: 12 } }
    };
  };
  const result = await getWeather(51.5, -0.1, fetchFn);
  assert.equal(result.mode, 'storm');
  assert.equal(result.temperature, 13);
  assert.equal(result.description, 'Thunderstorm');
  assert.equal(result.windDirection, 270);
  assert.equal(result.airQuality.usAqi, 42);
  assert.equal(result.airQuality.pm25, 7.2);
  assert.equal(result.hourly.length, 2);
  assert.equal(result.daily[0].sunrise, '2026-07-01T04:45');
  assert.equal(requests.length, 2);
  assert.equal(requests[0].searchParams.get('forecast_hours'), '24');
  assert.ok(requests[1].searchParams.get('current').includes('us_aqi'));
  assert.ok(['winter','spring','summer','autumn'].includes(result.season));
  await assert.rejects(getWeather(100, 0, fetchFn), /coordinates/);
  await assert.rejects(getWeather(0, 0, async () => ({ ok: false })), /unavailable/);
});

test('season follows the hemisphere', () => {
  assert.equal(seasonFor(51.5, new Date(2026, 6, 1)), 'summer');
  assert.equal(seasonFor(-33.9, new Date(2026, 6, 1)), 'winter');
  assert.equal(seasonFor(-33.9, new Date(2026, 0, 1)), 'summer');
});

test('weather remains available when the air-quality service is unavailable', async () => {
  const fetchFn = async url => url.hostname === 'api.open-meteo.com'
    ? { ok: true, json: async () => ({ current: { temperature_2m: 8, weather_code: 3 } }) }
    : { ok: false };
  const result = await getWeather(51.5, -0.1, fetchFn);
  assert.equal(result.temperature, 8);
  assert.equal(result.airQuality, null);
  assert.match(result.airQualityError, /unavailable/i);
});
