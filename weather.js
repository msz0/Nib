'use strict';

const WEATHER_CURRENT = [
  'temperature_2m', 'relative_humidity_2m', 'apparent_temperature', 'is_day',
  'precipitation', 'rain', 'showers', 'snowfall', 'snow_depth', 'weather_code',
  'cloud_cover', 'pressure_msl', 'surface_pressure', 'wind_speed_10m',
  'wind_direction_10m', 'wind_gusts_10m', 'visibility', 'uv_index'
].join(',');
const AIR_CURRENT = [
  'us_aqi', 'european_aqi', 'pm2_5', 'pm10', 'carbon_monoxide',
  'nitrogen_dioxide', 'sulphur_dioxide', 'ozone', 'dust', 'ammonia',
  'aerosol_optical_depth'
].join(',');

function seasonFor(latitude, date = new Date()) {
  const month = date.getMonth();
  const northernSeason = month >= 2 && month <= 4 ? 'spring'
    : month >= 5 && month <= 7 ? 'summer'
      : month >= 8 && month <= 10 ? 'autumn' : 'winter';
  if (Number(latitude) >= 0) return northernSeason;
  return ({ spring: 'autumn', summer: 'winter', autumn: 'spring', winter: 'summer' })[northernSeason];
}

function weatherDescription(code) {
  if (code === 0) return 'Clear sky';
  if (code === 1) return 'Mostly clear';
  if (code === 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Fog';
  if ([51, 53, 55, 56, 57].includes(code)) return 'Drizzle';
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'Rain';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'Snow';
  if ([95, 96, 99].includes(code)) return 'Thunderstorm';
  return 'Changing conditions';
}

function numberOrNull(value) {
  return Number.isFinite(value) ? value : null;
}

function readAirQuality(current) {
  if (!current) return null;
  return {
    usAqi: numberOrNull(current.us_aqi),
    europeanAqi: numberOrNull(current.european_aqi),
    pm25: numberOrNull(current.pm2_5),
    pm10: numberOrNull(current.pm10),
    carbonMonoxide: numberOrNull(current.carbon_monoxide),
    nitrogenDioxide: numberOrNull(current.nitrogen_dioxide),
    sulphurDioxide: numberOrNull(current.sulphur_dioxide),
    ozone: numberOrNull(current.ozone),
    dust: numberOrNull(current.dust),
    ammonia: numberOrNull(current.ammonia),
    aerosolOpticalDepth: numberOrNull(current.aerosol_optical_depth)
  };
}

async function getWeather(latitude, longitude, fetchFn = fetch) {
  const lat = Number(latitude), lon = Number(longitude);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) {
    throw new Error('Location coordinates are invalid.');
  }

  const forecastUrl = new URL('https://api.open-meteo.com/v1/forecast');
  forecastUrl.search = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: WEATHER_CURRENT,
    hourly: 'temperature_2m,precipitation_probability,wind_speed_10m,weather_code',
    forecast_hours: '24',
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code,sunrise,sunset,uv_index_max,wind_speed_10m_max',
    forecast_days: '5',
    timezone: 'auto'
  });
  const airUrl = new URL('https://air-quality-api.open-meteo.com/v1/air-quality');
  airUrl.search = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: AIR_CURRENT,
    timezone: 'auto'
  });

  const request = async url => {
    const response = await fetchFn(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error('Weather service is unavailable.');
    return response.json();
  };
  const [forecastResult, airResult] = await Promise.allSettled([request(forecastUrl), request(airUrl)]);
  if (forecastResult.status === 'rejected') throw forecastResult.reason;
  const data = forecastResult.value;
  const current = data && data.current;
  if (!current || !Number.isFinite(current.temperature_2m) || !Number.isInteger(current.weather_code)) {
    throw new Error('Weather data was incomplete.');
  }

  let airQuality = null, airQualityError = '';
  if (airResult.status === 'fulfilled') {
    const airData = airResult.value;
    airQuality = readAirQuality(airData && airData.current);
    if (!airQuality || Object.values(airQuality).every(value => value == null)) {
      airQuality = null;
      airQualityError = 'Air-quality data is not available for this location right now.';
    }
  } else {
    airQualityError = airResult.reason.message || 'Air-quality data is temporarily unavailable.';
  }

  const hourly = data.hourly || {};
  const daily = data.daily || {};
  const timeIndex = Array.isArray(hourly.time)
    ? Math.max(0, hourly.time.findIndex(time => time >= current.time))
    : 0;
  const hours = Array.from({ length: 6 }, (_, index) => {
    const i = timeIndex + index;
    if (!hourly.time || !hourly.time[i]) return null;
    return {
      time: hourly.time[i],
      temperature: numberOrNull(hourly.temperature_2m && hourly.temperature_2m[i]),
      precipitationProbability: numberOrNull(hourly.precipitation_probability && hourly.precipitation_probability[i]),
      windSpeed: numberOrNull(hourly.wind_speed_10m && hourly.wind_speed_10m[i]),
      weatherCode: numberOrNull(hourly.weather_code && hourly.weather_code[i])
    };
  }).filter(Boolean);
  const days = Array.from({ length: Math.min(5, (daily.time || []).length) }, (_, index) => ({
    date: daily.time[index],
    high: numberOrNull(daily.temperature_2m_max && daily.temperature_2m_max[index]),
    low: numberOrNull(daily.temperature_2m_min && daily.temperature_2m_min[index]),
    precipitationProbability: numberOrNull(daily.precipitation_probability_max && daily.precipitation_probability_max[index]),
    weatherCode: numberOrNull(daily.weather_code && daily.weather_code[index]),
    sunrise: daily.sunrise && daily.sunrise[index] || '',
    sunset: daily.sunset && daily.sunset[index] || '',
    uvIndex: numberOrNull(daily.uv_index_max && daily.uv_index_max[index]),
    windSpeed: numberOrNull(daily.wind_speed_10m_max && daily.wind_speed_10m_max[index])
  }));
  const code = current.weather_code;
  const mode = code === 0 || code === 1 ? 'sunny'
    : code === 2 || code === 3 || code === 45 || code === 48 ? 'cloudy'
      : [95, 96, 99].includes(code) ? 'storm'
        : [71, 73, 75, 77, 85, 86].includes(code) ? 'snow' : 'rain';

  return {
    mode,
    description: weatherDescription(code),
    temperature: Math.round(current.temperature_2m),
    apparentTemperature: numberOrNull(current.apparent_temperature),
    humidity: numberOrNull(current.relative_humidity_2m),
    isDay: current.is_day === 1,
    precipitation: numberOrNull(current.precipitation),
    rain: numberOrNull(current.rain),
    showers: numberOrNull(current.showers),
    snowfall: numberOrNull(current.snowfall),
    snowDepth: numberOrNull(current.snow_depth),
    cloudCover: numberOrNull(current.cloud_cover),
    pressure: numberOrNull(current.pressure_msl),
    surfacePressure: numberOrNull(current.surface_pressure),
    windSpeed: numberOrNull(current.wind_speed_10m),
    windDirection: numberOrNull(current.wind_direction_10m),
    windGust: numberOrNull(current.wind_gusts_10m),
    visibility: numberOrNull(current.visibility),
    uvIndex: numberOrNull(current.uv_index),
    season: seasonFor(lat),
    time: current.time || '',
    timezone: data.timezone || '',
    hourly: hours,
    daily: days,
    airQuality,
    airQualityError
  };
}

module.exports = { getWeather, seasonFor, weatherDescription };
