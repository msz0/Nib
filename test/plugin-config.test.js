'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { cleanPlugins, pluginDocument } = require('../plugin-config');
const { MARKETPLACE_URL, cleanMarketplace } = require('../plugin-marketplace');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('cleanPlugins accepts only bounded web and sandboxed code plugins', () => {
  const web = { id: 'web-123', name: 'Weather', desc: 'Forecast', url: 'https://example.com/widget' };
  const code = { id: 'code-123', name: 'Timer', desc: 'Local timer', code: 'root.textContent="hello"' };
  assert.deepEqual(cleanPlugins([web]), [web]);
  assert.deepEqual(cleanPlugins([code]), [code]);
  assert.deepEqual(cleanPlugins([{ ...code, marketplaceId: 'pomodoro-focus' }])[0].marketplaceId, 'pomodoro-focus');
  const icon = 'data:image/png;base64,AAAA';
  assert.deepEqual(cleanPlugins([{ ...code, iconKey: 'currency', icon }])[0], { ...code, iconKey: 'currency', icon });
  assert.deepEqual(cleanPlugins([{ ...code, iconKey: 'not-an-icon', icon: 'https://example.com/icon.png' }])[0], code);
  assert.equal(cleanPlugins([{ ...code, icon: 'data:image/png;base64,' + 'A'.repeat(300001) }])[0].icon, undefined);
  assert.deepEqual(cleanPlugins([{ ...web, url: 'http://example.com' }]), []);
  assert.deepEqual(cleanPlugins([{ ...web, url: 'https://user:pass@example.com' }]), []);
  assert.deepEqual(cleanPlugins([{ ...code, code: 'x'.repeat(20001) }]), []);
  assert.deepEqual(cleanPlugins([{ ...web, id: 'custom-code' }]), []);
  assert.equal(cleanPlugins(Array.from({ length: 22 }, (_, i) => ({ ...web, id: `web-${i}` }))).length, 20);
});

test('Plugins page renders current installs immediately when opened', () => {
  const settings = fs.readFileSync(path.join(__dirname, '..', 'settings.js'), 'utf8');
  const pluginPage = settings.slice(settings.indexOf('plugins() {'), settings.indexOf('apps() {'));
  assert.match(pluginPage, /drawInstalled\(\);\s*drawMarketplace\(\);\s*drawOnlineMarketplace\(\);\s*loadOnlineMarketplace\(\);/);
});

test('pluginDocument embeds source without allowing script-tag injection', () => {
  const document = pluginDocument('root.innerHTML="<script>alert(1)</script>"');
  assert.match(document, /sandbox|Content-Security-Policy/);
  assert.doesNotMatch(document, /<script>alert\(1\)<\/script>/);
  assert.match(document, /connect-src 'none'/);
  assert.match(document, /plugin\.textContent=/);
  assert.doesNotMatch(document, /unsafe-eval|new Function|eval\(/);
  const themedDocument = pluginDocument('root.textContent="hello"', { foreground: '#112233', light: true });
  assert.match(themedDocument, /background:transparent/);
  assert.match(themedDocument, /color:#112233/);
  assert.match(themedDocument, /color-scheme:light/);
  assert.match(pluginDocument('', { foreground: 'red; background:url(https://evil.test)' }), /color:#eceef3/);
  const catDocument = pluginDocument('', { catFace: '#123456', catEyes: '#abcdef', catAccessory: 'crown', catPersonality: 'playful' });
  assert.match(catDocument, /--nib-cat-face:#123456/);
  assert.match(catDocument, /--nib-cat-eyes:#abcdef/);
  assert.match(catDocument, /"catAccessory":"crown"/);
  assert.match(catDocument, /"catPersonality":"playful"/);
  const wizardCatDocument = pluginDocument('', { catAccessory: 'wizard' });
  assert.match(wizardCatDocument, /"catAccessory":"wizard"/);
  assert.match(pluginDocument('', { catAccessory: 'invalid' }), /"catAccessory":"none"/);
  assert.match(pluginDocument('', { marketAccess: true }), /window\.nibMarket=/);
  const marketDocument = pluginDocument('', { marketAccess: true, marketFavorites: ['crypto:BTC', 'crypto:UNKNOWN'] });
  assert.match(marketDocument, /"marketFavorites":\["crypto:BTC"\]/);
  assert.match(marketDocument, /nib-market-favorite/);
  assert.doesNotMatch(pluginDocument('', { marketAccess: false }), /window\.nibMarket=/);
  const island = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(island, /background:transparent/);
  assert.match(island, /p\.marketplaceId === 'live-market-updater'\) frame\.style\.height = '246px'/);
});

test('new cat accessories are selectable, rendered, and accepted by plugin themes', () => {
  const settings = fs.readFileSync(path.join(__dirname, '..', 'settings.js'), 'utf8');
  const main = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  const island = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  for (const accessory of ['flower', 'halo', 'wizard', 'ufo', 'sparkles']) {
    assert.ok(settings.includes(`['${accessory}',`));
    assert.ok(main.includes(`'${accessory}'`));
    assert.ok(island.includes(`id="cat-${accessory}"`));
    assert.ok(island.includes(`data-accessory="${accessory}"`));
    assert.ok(island.includes(`'${accessory}'`));
    assert.match(pluginDocument('', { catAccessory: accessory }), new RegExp(`"catAccessory":"${accessory}"`));
  }
  assert.match(island, /const accessory=\['none','headphones','glasses','bow','crown','flower','halo','wizard','ufo','sparkles'\]\.includes\(S\.catAccessory\)/);
  assert.match(island, /@keyframes catUfoHover/);
  assert.match(island, /@keyframes catSparkleTwinkle/);
  assert.match(island, /@keyframes catHaloFloat\{50%\{transform:translateY\(-7px\) scale\(1\.12\)/);
  assert.match(island, /<svg id="nib" viewBox="0 0 64 64" width="34" height="34"/);
  assert.match(island, /prefers-reduced-motion:reduce[^}]*#nib \.ufo-beam/);
  assert.match(settings, /nibTheme\.catAccessory===/);
  assert.doesNotMatch(island, /cat-butterfly|catButterflyFlap/);
});

test('Nib marketplace is pinned to its official registry and validates bounded entries', () => {
  const registry = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'plugins', 'registry.json'), 'utf8'));
  const cleaned = cleanMarketplace(registry.plugins);
  assert.equal(MARKETPLACE_URL, 'https://raw.githubusercontent.com/msz0/Nib/main/plugins/registry.json');
  assert.equal(cleaned.length, registry.plugins.length);
  assert.equal(new Set(cleaned.map(plugin => plugin.iconKey)).size, cleaned.length);
  assert.ok(cleaned.every(plugin => typeof plugin.iconKey === 'string'));
  assert.equal(cleanMarketplace([
    ...registry.plugins,
    { ...registry.plugins[0], name: 'duplicate' },
    { ...registry.plugins[0], id: 'bad id' },
    { ...registry.plugins[0], code: 'x'.repeat(20001) },
    { ...registry.plugins[0], desc: 'x'.repeat(81) }
  ]).length, registry.plugins.length);

  const html = fs.readFileSync(path.join(__dirname, '..', 'settings.html'), 'utf8');
  const settings = fs.readFileSync(path.join(__dirname, '..', 'settings.js'), 'utf8');
  const island = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /connect-src https:\/\/raw\.githubusercontent\.com/);
  assert.match(html, /plugin-marketplace\.js/);
  assert.match(settings, /nib\.pickLogo\(\)/);
  assert.match(settings, /Upload image/);
  assert.match(island, /pluginIconMarkup/);
  assert.match(island, /plugin-tile-body/);
});

test('playful plugins are present in Nib and the marketplace with valid sandbox code', () => {
  const registry = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'plugins', 'registry.json'), 'utf8'));
  const ids = registry.plugins.map(plugin => plugin.id);
  assert.ok(ids.includes('tiny-island-garden'));
  assert.ok(ids.includes('purrsonality-oracle'));
  assert.ok(ids.includes('tiny-island-quest'));
  const marketPlugin = registry.plugins.find(plugin => plugin.id === 'live-market-updater');
  assert.ok(marketPlugin);
  for (const plugin of cleanMarketplace(registry.plugins)) {
    assert.doesNotThrow(() => new vm.Script(plugin.code), plugin.name);
  }

  const settings = fs.readFileSync(path.join(__dirname, '..', 'settings.js'), 'utf8');
  const marketCodeStart = settings.indexOf('const liveMarketCode=`') + 'const liveMarketCode=`'.length;
  const marketCodeEnd = settings.indexOf('`;', marketCodeStart);
  const marketCode = settings.slice(marketCodeStart, marketCodeEnd);
  assert.match(marketCode, /window\.nibMarket\.get/);
  assert.match(settings, /marketplaceId:'live-market-updater'/);
  assert.match(marketCode, /createElementNS\('http:\/\/www\.w3\.org\/2000\/svg','polyline'\)/);
  assert.match(marketCode, /positive\?'\#22c55e':'\#ef4444'/);
  assert.equal(marketCode.replace(/\s+/g, ''), marketPlugin.code.replace(/\s+/g, ''));
  assert.doesNotThrow(() => new vm.Script(marketCode));
  assert.match(settings, /Nib’s Cat Café/);
  assert.match(settings, /oldCafe=.*cat\.textContent="🐱"/);
  const cafe = settings.indexOf("name:'Nib’s Cat Café'");
  const codeStart = settings.indexOf("code:'", cafe) + "code:'".length;
  let codeEnd = codeStart;
  while (codeEnd < settings.length && settings[codeEnd] !== "'") {
    if (settings[codeEnd] === '\\') codeEnd++;
    codeEnd++;
  }
  const cafeCode = settings.slice(codeStart, codeEnd);
  assert.doesNotThrow(() => new vm.Script(cafeCode));
  assert.match(cafeCode, /nibTheme\.catAccessory/);
  assert.match(cafeCode, /id="nib-cat"/);
});
