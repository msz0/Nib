'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { cleanWatchlist, getMarketData } = require('../market-data');
const { registerMarketIpc } = require('../market-ipc');

test('market watchlists are normalized, deduplicated, and bounded', () => {
  assert.deepEqual(cleanWatchlist({ crypto: [' btc ', 'BTC'], stocks: ['aapl', 'MSFT'] }), {
    crypto: ['BTC'],
    stocks: ['AAPL', 'MSFT']
  });
  assert.throws(() => cleanWatchlist({ crypto: ['UNKNOWN'], stocks: [] }), /Unsupported crypto symbol/);
  assert.throws(() => cleanWatchlist({ crypto: [], stocks: ['AAPL/../../secret'] }), /Unsupported stock symbol/);
  assert.throws(() => cleanWatchlist({ crypto: [], stocks: [] }), /at least one/);
  assert.throws(() => cleanWatchlist({ crypto: Array(9).fill('BTC'), stocks: [] }), /up to 8/);
});

test('market data uses only the fixed crypto and stock providers and returns normalized quotes', async () => {
  const hosts = [];
  const result = await getMarketData({ crypto: ['BTC'], stocks: ['AAPL'] }, async url => {
    hosts.push(new URL(url).hostname);
    if (new URL(url).hostname === 'api.coingecko.com') {
      return { ok: true, json: async () => [{ id: 'bitcoin', current_price: 67234.5, price_change_percentage_24h: 2.5, sparkline_in_7d: { price: [66000, 67234.5] } }] };
    }
    return {
      ok: true,
      json: async () => ({
        chart: {
          result: [{
            meta: { regularMarketPrice: 205, chartPreviousClose: 200 },
            indicators: { quote: [{ close: [201, 205] }] }
          }]
        }
      })
    };
  });
  assert.deepEqual(hosts.sort(), ['api.coingecko.com', 'query1.finance.yahoo.com']);
  assert.deepEqual(result.crypto, [{ symbol: 'BTC', price: 67234.5, change: 2.5, period: '24h', trend: [66000, 67234.5] }]);
  assert.deepEqual(result.stocks, [{ symbol: 'AAPL', price: 205, change: 2.5, period: 'today', trend: [201, 205] }]);
  assert.equal(result.ok, true);
});

test('market IPC rejects callers other than the Nib window', async () => {
  const handlers = {};
  const sender = {};
  registerMarketIpc({
    ipcMain: { handle: (name, handler) => { handlers[name] = handler; } },
    getWindow: () => ({ webContents: sender }),
    getMarketData: async () => ({ ok: true })
  });
  assert.deepEqual(await handlers['market:get']({ sender: {} }, { crypto: ['BTC'] }), {
    ok: false,
    error: 'Market data request was not authorized.'
  });
});

test('market IPC permits the Settings window to refresh validated dashboard quotes', async () => {
  const handlers = {};
  const island = { webContents: {} };
  const settings = { webContents: {} };
  let published = 0;
  const value = { ok: true, crypto: [{ symbol: 'BTC', price: 10 }], stocks: [], errors: [], updatedAt: 1 };
  registerMarketIpc({
    ipcMain: { handle: (name, handler) => { handlers[name] = handler; } },
    getWindow: () => island,
    getWindows: () => [island, settings],
    getMarketData: async input => {
      assert.deepEqual(input, { crypto: ['BTC'], stocks: [] });
      return value;
    },
    onMarketData: () => { published++; }
  });
  assert.deepEqual(await handlers['market:get']({ sender: settings.webContents }, { crypto: ['BTC'], stocks: [] }), value);
  assert.equal(published, 1);
});
