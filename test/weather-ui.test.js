'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const settings = fs.readFileSync(path.join(__dirname, '..', 'settings.js'), 'utf8');
const settingsHtml = fs.readFileSync(path.join(__dirname, '..', 'settings.html'), 'utf8');
const main = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
const icons = require('../icons');

test('all season choices visibly style the island even without a weather scene', () => {
  for (const season of ['spring', 'summer', 'autumn', 'winter']) {
    assert.match(html, new RegExp(`#island\\[data-season="${season}"\\] #weather-sky`));
  }
  assert.match(html, /isl\.dataset\.weather = 'snow'/);
});

test('island transparency affects its surface without fading content or themed edges', () => {
  assert.match(html, /--surface-bg:color-mix\(in srgb,var\(--bg\) var\(--surface-opacity\),transparent\)/);
  assert.match(html, /--surface-tint:color-mix\(in srgb,var\(--tint\) var\(--surface-opacity\),transparent\)/);
  assert.match(html, /background:linear-gradient\(180deg,var\(--surface-bg\) 0,var\(--surface-bg\) 32%,var\(--surface-tint\) 100%\)/);
  assert.match(html, /100 - clamp\(\+S\.island\.alpha \|\| 0, 0, 80\)/);
  assert.doesNotMatch(html, /#island\{[^}]*opacity:var\(--a\)/);
  assert.match(html, /\[data-theme="night"\] #island\{--bg:rgb\(7 11 17\);--tint:rgb\(5 8 13\)/);
  assert.doesNotMatch(html, /\[data-theme="(?:light|custom|night)"\] #clip\{background:/);
});

test('notch corner edges follow the same surface colors as the island', () => {
  assert.match(html, /#island::before,#island::after\{[^}]*linear-gradient\(180deg,var\(--surface-bg\).*var\(--surface-tint\)/);
  assert.match(html, /#island::before\{[^}]*mask:radial-gradient\(circle at 0 100%,transparent 11\.4px,#000 12px\)/);
  assert.match(html, /#island::after\{[^}]*mask:radial-gradient\(circle at 100% 100%,transparent 11\.4px,#000 12px\)/);
  assert.doesNotMatch(html, /#island\.open::before,#island\.open::after,#island\.mus::before,#island\.mus::after\{background:var\(--surface-bg\)\}/);
});

test('transparent island window keeps masked corner pixels transparent', () => {
  const islandWindow = main.slice(main.indexOf('const makeWindow = () =>'), main.indexOf('// throw the island window away'));
  assert.match(islandWindow, /transparent: true, backgroundColor: '#00000000'/);
});

test('cherry blossoms remain visible on custom colors and at folded size', () => {
  assert.match(html, /#island\[data-blossoms="on"\] #weather-sky\{opacity:\.52\}/);
  assert.match(html, /\.season-particle\.blossom\{[^}]*drop-shadow\(0 1px 1px #24101ddd\) drop-shadow\(0 0 2px #fff9\)/);
  assert.match(html, /kind === 'blossom' \? 9 : 7/);
});

test('custom home tiles fade their fills while keeping contrast-aware text bold', () => {
  assert.match(html, /color-mix\(in srgb,color-mix\(in srgb,var\(--notch-fg\) 10%,var\(--notch-color\) 90%\) var\(--surface-opacity\),transparent\)/);
  assert.match(html, /\[data-theme="custom"\] #pin\.nib-home \.tt,\[data-theme="custom"\] #pin\.nib-home \.tb small\{color:var\(--notch-fg\);opacity:1\}/);
  assert.match(html, /\[data-theme="custom"\] #pin\.nib-home \.tt\{font-weight:700\}/);
  assert.match(html, /\[data-theme="custom"\] #pin\.nib-home \.tb small\{font-weight:550\}/);
  assert.match(html, /root\.style\.setProperty\('--notch-fg',notchLight\?'#152033':'#ffffff'\)/);
});

test('live weather exposes detailed conditions, air quality, and forecasts on the island', () => {
  for (const text of ['weather: () =>', 'Air quality & pollutants', 'PM2.5', 'Nitrogen dioxide', 'Next hours', '5-day outlook', 'windDirection', 'uvIndex']) {
    assert.ok(html.includes(text), `Expected weather panel to include ${text}`);
  }
  assert.match(html, /setInterval\(refreshWeather, 60\*1000\)/);
});

test('weather has a dedicated settings category, day-progress eye slot, and its own icon', () => {
  assert.match(settings, /\['weather', 'Weather', 'weather'\]/);
  assert.match(settings, /\['dayProgress', 'Day progress'\]/);
  assert.match(html, /k === 'dayProgress' \? `\$\{dayElapsedPercent\(\)\}% done`/);
  assert.ok(icons.stroke.weather);
  assert.match(html, /data-a="weatherRefresh"/);
});

test('left and right eye selectors remain in Island settings', () => {
  const islandSettings = settings.slice(settings.indexOf('island() {'));
  assert.ok(islandSettings.includes("row('Left of the eyes'"));
  assert.ok(islandSettings.includes("row('Right of the eyes'"));
  assert.ok(!settings.slice(0, settings.indexOf('island() {')).includes("row('Left of the eyes'"));
  assert.match(settings, /else if \(page === 'island'\) \{ pageScroll\[page\] = \$\('#main'\)\.scrollTop; show\(\); \}/);
});

test('weather is an Apps widget and its home tile follows the chosen widget order', () => {
  assert.match(main, /\['weather', 'Weather', 'Live local weather and air quality', 'weather'\]/);
  assert.match(html, /order\(\)\.filter\(on\)\.slice\(0,6\)/);
  assert.doesNotMatch(html, /ids\.unshift\('weather'\)/);
});

test('Settings uses the Nib icon at the top and no longer shows Support under General', () => {
  assert.match(settings, /src="assets\/icon\.png"/);
  assert.match(settingsHtml, /img-src 'self' data:/);
  assert.doesNotMatch(settings, /supportAccountPanel|Nib support account/);
});

test('seasonal island effects can be toggled and react to live season and snow conditions', () => {
  assert.match(settings, /Seasonal island effects/);
  assert.match(settings, /seasonalEffects: S\.weather\?\.seasonalEffects === false/);
  for (const effect of ['snowfall', 'snowbanks', 'icicles', 'blossoms', 'leaves', 'summerGlow', 'rain', 'thunderstorm', 'fog', 'aurora']) {
    assert.ok(settings.includes(`['${effect}'`), `Expected a manual ${effect} option`);
    assert.ok(html.includes(`manual.has('${effect}')`), `Expected island rendering for ${effect}`);
  }
  assert.match(settings, /These stay on until you switch them off/);
  assert.match(html, /S\.weather\?\.seasonalEffects !== false/);
  assert.match(html, /\.season-particle\.blossom/);
  assert.match(html, /\.season-particle\.leaf/);
  assert.match(html, /\.season-particle\.snowflake/);
  assert.match(html, /season-snowbanks::before/);
  assert.match(html, /season-icicles::before/);
  assert.match(html, /lightning-flash/);
  assert.match(html, /weather-aurora/);
  assert.match(html, /weather-fog/);
  for (const effect of ['rain', 'storm', 'fog', 'aurora']) {
    assert.ok(html.includes(`#island[data-${effect}="on"] #weather-sky`), `Expected ${effect} to reveal the effect layer even without seasonal tint`);
  }
  assert.match(html, /prefers-reduced-motion:reduce\)\{\.season-particle/);
});
