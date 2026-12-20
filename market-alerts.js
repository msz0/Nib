'use strict';

const { parseInstrumentKey, cleanMarketDashboard } = require('./market-dashboard');

function createMarketMonitor({ getPreferences, getMarketData, onUpdate, notify, onError = () => {}, intervalMs = 60000 }) {
  let timer = null;
  let busy = false;
  const active = new Set();

  async function poll() {
    if (busy) return;
    const preferences = cleanMarketDashboard(getPreferences());
    const instruments = preferences.favorites.map(parseInstrumentKey).filter(Boolean);
    const targets = Object.entries(preferences.alerts).flatMap(([key, alert]) => {
      const instrument = parseInstrumentKey(key);
      return instrument ? [['buy', alert.buy], ['sell', alert.sell]].map(([direction, threshold]) => ({
        ...instrument, direction, threshold
      })).filter(item => item.threshold !== null) : [];
    });
    const currentKeys = new Set(targets.map(item => `${item.key}:${item.direction}:${item.threshold}`));
    for (const key of active) if (!currentKeys.has(key)) active.delete(key);
    if (!instruments.length) return;

    const watchlist = {
      crypto: [...new Set(instruments.filter(item => item.kind === 'crypto').map(item => item.symbol))],
      stocks: [...new Set(instruments.filter(item => item.kind === 'stock').map(item => item.symbol))]
    };
    busy = true;
    try {
      const result = await getMarketData(watchlist);
      if (!result?.ok) return;
      onUpdate(result);
      const quotes = new Map([
        ...(result.crypto || []).map(item => [`crypto:${item.symbol}`, item]),
        ...(result.stocks || []).map(item => [`stock:${item.symbol}`, item])
      ]);
      for (const target of targets) {
        const quote = quotes.get(target.key);
        if (!quote || !Number.isFinite(quote.price)) continue;
        const condition = target.direction === 'buy' ? quote.price <= target.threshold : quote.price >= target.threshold;
        const alertKey = `${target.key}:${target.direction}:${target.threshold}`;
        if (!condition) {
          active.delete(alertKey);
          continue;
        }
        if (active.has(alertKey)) continue;
        active.add(alertKey);
        notify({
          title: target.direction === 'buy' ? 'Nib buy-price alert' : 'Nib sell-price alert',
          body: `${target.symbol} is ${target.direction === 'buy' ? 'at or below' : 'at or above'} your $${target.threshold} target (now $${quote.price}).`
        });
      }
    } finally {
      busy = false;
    }
  }

  return {
    poll,
    start() {
      if (timer) return;
      const run = () => poll().catch(onError);
      run();
      timer = setInterval(run, intervalMs);
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = null;
    }
  };
}

module.exports = { createMarketMonitor };
