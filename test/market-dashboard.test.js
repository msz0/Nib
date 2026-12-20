'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { addOrRemoveFavorite, cleanMarketDashboard, mergeMarketData } = require('../market-dashboard');
const { createMarketMonitor } = require('../market-alerts');

test('market dashboard preferences sanitize favorites, alert thresholds, and quote data', () => {
  const prefs = cleanMarketDashboard({
    showHomeTile: false,
    showNearEyes: true,
    favorites: ['crypto:BTC', 'crypto:BTC', 'crypto:UNKNOWN', 'stock:AAPL', 'bad'],
    alerts: {
      'crypto:BTC': { buy: 60000, sell: '70000' },
      'stock:AAPL': { buy: -1, sell: 300 }
    },
    latest: { crypto: [{ symbol: 'BTC', price: 65000, change: 2, trend: [1, 2, 'bad'] }, { symbol: 'NOPE', price: 2 }] }
  });
  assert.deepEqual(prefs.favorites, ['crypto:BTC', 'stock:AAPL']);
  assert.deepEqual(prefs.alerts, { 'crypto:BTC': { buy: 60000, sell: null }, 'stock:AAPL': { buy: null, sell: 300 } });
  assert.deepEqual(prefs.latest.crypto, [{ symbol: 'BTC', price: 65000, change: 2, period: '24h', trend: [1, 2] }]);
  assert.equal(prefs.showHomeTile, false);
  assert.equal(prefs.showNearEyes, true);
});

test('favorite updates enforce supported instrument types and remove their alerts', () => {
  const prefs = addOrRemoveFavorite({ favorites: ['crypto:BTC'], alerts: { 'crypto:BTC': { buy: 50000 } } }, 'stock:AAPL', true);
  assert.deepEqual(prefs.favorites, ['crypto:BTC', 'stock:AAPL']);
  assert.deepEqual(addOrRemoveFavorite(prefs, 'crypto:BTC', false).alerts, {});
  assert.throws(() => addOrRemoveFavorite({}, 'crypto:UNKNOWN', true), /Unsupported/);
});

test('market data merging keeps the last successful quote when a provider fails', () => {
  const merged = mergeMarketData(
    { crypto: [{ symbol: 'BTC', price: 50, change: 1 }], stocks: [], updatedAt: 1 },
    { crypto: [], stocks: [{ symbol: 'AAPL', price: 200, change: -1 }], errors: ['Crypto unavailable'], updatedAt: 2 }
  );
  assert.deepEqual(merged.crypto.map(item => item.price), [50]);
  assert.deepEqual(merged.stocks.map(item => item.symbol), ['AAPL']);
  assert.equal(merged.updatedAt, 2);
});

test('market alerts notify once while a quote stays past target, then re-arm after it recovers', async () => {
  let price = 90;
  const notifications = [];
  let updates = 0;
  const monitor = createMarketMonitor({
    getPreferences: () => ({ favorites: ['crypto:BTC'], alerts: { 'crypto:BTC': { buy: 100 } } }),
    getMarketData: async () => ({ ok: true, crypto: [{ symbol: 'BTC', price }], stocks: [], errors: [], updatedAt: Date.now() }),
    onUpdate: () => { updates++; },
    notify: notification => notifications.push(notification)
  });
  await monitor.poll();
  await monitor.poll();
  assert.equal(notifications.length, 1);
  price = 110;
  await monitor.poll();
  price = 95;
  await monitor.poll();
  assert.equal(notifications.length, 2);
  assert.equal(updates, 4);
  assert.match(notifications[0].body, /BTC.*at or below.*100/);
});

test('favorite quotes refresh in the background even without configured alerts', async () => {
  let watchlist;
  let updates = 0;
  const monitor = createMarketMonitor({
    getPreferences: () => ({ favorites: ['crypto:BTC', 'stock:AAPL'] }),
    getMarketData: async input => {
      watchlist = input;
      return { ok: true, crypto: [], stocks: [], errors: [], updatedAt: Date.now() };
    },
    onUpdate: () => { updates++; },
    notify: () => assert.fail('No alert should fire without a threshold.')
  });
  await monitor.poll();
  assert.deepEqual(watchlist, { crypto: ['BTC'], stocks: ['AAPL'] });
  assert.equal(updates, 1);
});

test('Dashboard settings and Island surfaces expose the market integration', () => {
  const settings = fs.readFileSync(path.join(__dirname, '..', 'settings.js'), 'utf8');
  const island = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const icons = fs.readFileSync(path.join(__dirname, '..', 'icons.js'), 'utf8');
  assert.match(settings, /const MARKET_PAGE = \['dashboard', 'Market dashboard', 'currency'\]/);
  assert.match(settings, /availablePages = \(\) => hasLiveMarketPlugin\(\)/);
  assert.match(settings, /marketAvailable \? \['dashboard'\]/);
  assert.match(settings, /const islandSlots = \(\) => hasLiveMarketPlugin\(\)/);
  assert.match(icons, /"currency": "<circle/);
  assert.match(settings, /head\('Market dashboard', 'A temporary live view of your saved crypto and stock favorites\.'/);
  assert.match(settings, /Refresh prices/);
  assert.match(settings, /market-sparkline/);
  assert.match(settings, /showHomeTile/);
  assert.match(settings, /showNearEyes/);
  assert.match(settings, /Notify at or below/);
  assert.match(settings, /Notify at or above/);
  assert.match(settings, /\['market',\s*'Market favorite'\]/);
  assert.match(island, /k === 'market' \? marketEyeQuote\(\)/);
  assert.match(island, /S\.marketDashboard\?\.showNearEyes && I\.left !== 'market'/);
  assert.match(island, /if \(!hasLiveMarketPlugin\(\) \|\| !prefs\?\.favorites\?\.length\) return '';/);
  assert.match(settings, /marketplaceId==='live-market-updater'/);
  assert.match(island, /marketSummaryCard\(\)/);
  assert.match(island, /if \(!hasLiveMarketPlugin\(\)/);
  assert.match(island, /marketEyeQuote\(\)/);
  assert.match(island, /nib\.onMarketUpdate/);
});
