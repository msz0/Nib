'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const settings = fs.readFileSync(path.join(__dirname, '..', 'settings.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'settings.css'), 'utf8');
const main = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');

test('settings navigation preserves sidebar and per-page scroll positions', () => {
  assert.match(settings, /const pageScroll = Object\.create\(null\)/);
  assert.ok(settings.includes("const navScrollTop = $('#side .nav-groups')?.scrollTop || 0"));
  assert.match(settings, /pageScroll\[page\] = \$\('#main'\)\.scrollTop/);
  assert.match(settings, /m\.scrollTop = pageScroll\[page\] \|\| 0/);
  assert.match(settings, /if \(nextPage === page\) return/);
});

test('Discord has its own Settings page and icon while Connections keeps calendar and Claude', () => {
  assert.ok(settings.includes("['discord', 'Discord', 'discord']"));
  assert.ok(settings.includes("['Integrations', ['music', 'discord', 'connect']]"));
  const discordStart = settings.indexOf('  discord() {');
  const connectStart = settings.indexOf('  connect() {', discordStart);
  const generalStart = settings.indexOf('  general() {', connectStart);
  const discordPage = settings.slice(discordStart, connectStart);
  const connectionsPage = settings.slice(connectStart, generalStart);
  assert.match(discordPage, /Application Client ID/);
  assert.match(discordPage, /Connect Discord/);
  assert.match(discordPage, /Disconnect Discord/);
  assert.doesNotMatch(connectionsPage, /Application Client ID|Show voice avatars/);
  assert.match(connectionsPage, /appleCalendarPanel\(\), googleCalendarPanel\(\)/);
  assert.match(connectionsPage, /Claude Code/);
});

test('dashboard scroll containers keep stable native scrolling without visible scrollbars', () => {
  assert.match(css, /#side\{[^}]*height:100%;min-height:0;overflow:hidden/);
  assert.match(css, /\.nav-groups\{[^}]*overscroll-behavior:contain/);
  assert.match(css, /#main\{[^}]*min-height:0;[^}]*overscroll-behavior:contain/);
  assert.match(css, /html,body,#main,#side \.nav-groups\{[^}]*scrollbar-width:none[^}]*scroll-behavior:auto/);
  assert.match(css, /html::-webkit-scrollbar,body::-webkit-scrollbar,#main::-webkit-scrollbar,#side \.nav-groups::-webkit-scrollbar\{display:none/);
  assert.doesNotMatch(css, /#main\{[^}]*scroll-behavior:smooth/);
  assert.doesNotMatch(css, /\.nav-groups\{[^}]*scroll-behavior:smooth/);
});

test('tray uses the Nib application icon with a PNG fallback', () => {
  assert.match(main, /const W = 520, H = 400, APP_ICON = path\.join\(__dirname, 'build', 'icon\.ico'\)/);
  assert.match(main, /title: 'Settings', icon: APP_ICON/);
  assert.match(main, /const candidates = \[APP_ICON, path\.join\(__dirname, 'build', 'icon\.png'\)\]/);
  assert.match(main, /if \(!image\.isEmpty\(\)\) return image\.resize\(\{ width: 32, height: 32 \}\)/);
  assert.match(main, /new Tray\(trayIcon\(\)\)/);
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'build', 'icon.ico')));
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'build', 'icon.png')));
test('tray and Settings window use the Nib application icon', () => {
  assert.match(main, /const W = 520, H = 400, APP_ICON = path\.join\(__dirname, 'assets', 'icon\.ico'\)/);
  assert.match(main, /title: 'Settings', icon: APP_ICON/);
  assert.match(main, /new Tray\(nativeImage\.createFromPath\(APP_ICON\)\)/);
  assert.match(settings, /src="assets\/icon\.png"/);
  assert.doesNotMatch(main, /catIcon/);
});

test('automatic Game Mode is removed while manual Game Mode remains available', () => {
  assert.doesNotMatch(settings, /Automatic Game Mode|gameModeAuto/);
  assert.match(settings, /Game Mode shortcut/);
  assert.doesNotMatch(main, /detectFullscreenWindow|autoGameTimer/);
  assert.match(main, /delete S\.gameModeAuto/);
  assert.match(main, /label: 'Game Mode'/);
});
