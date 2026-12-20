'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const settings = fs.readFileSync(path.join(__dirname, '..', 'settings.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'settings.css'), 'utf8');
const main = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
const island = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('Appearance settings exposes Dark, Light, and Night dashboard modes', () => {
  assert.match(settings, /\['appearance', 'Appearance', 'sliders'\]/);
  assert.match(settings, /appearance\(\) \{/);
  assert.match(settings, /\['dark','Dark'\],\['light','Light'\],\['night','Night'\]/);
});

test('dashboard theme changes apply immediately and have light and night styles', () => {
  assert.match(settings, /S\.dashboardTheme = value/);
  assert.match(settings, /document\.documentElement\.dataset\.theme = theme/);
  assert.match(settings, /applyDashboardTheme\(\);/);
  assert.match(css, /:root\[data-theme="light"\]/);
  assert.match(css, /:root\[data-theme="night"\]/);
  assert.match(main, /dashboardTheme: 'dark'/);
});

test('dashboard appearance remains separate from the island theme', () => {
  const appearancePage = settings.slice(settings.indexOf('appearance() {'), settings.indexOf('plugins() {'));
  assert.doesNotMatch(appearancePage, /S\.theme\s*=/);
  assert.match(settings, /S\.theme\|\|'dark'/);
  assert.match(island, /root\.dataset\.theme = S\.theme \|\| 'dark'/);
  assert.match(settings, /never changes your island/);
});
