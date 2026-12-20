'use strict';

const CRYPTO = new Set(['BTC', 'ETH', 'SOL', 'DOGE', 'XRP', 'ADA', 'BNB']);
const STOCK = /^[A-Z][A-Z0-9.-]{0,9}$/;
const MAX_FAVORITES = 16;

function parseInstrumentKey(value) {
  if (typeof value !== 'string') return null;
  const match = /^(crypto|stock):([A-Z][A-Z0-9.-]{0,9})$/.exec(value);
  if (!match || (match[1] === 'crypto' && !CRYPTO.has(match[2])) || (match[1] === 'stock' && !STOCK.test(match[2]))) return null;
  return { key: value, kind: match[1], symbol: match[2] };
}

function cleanQuoteList(value, kind) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 8).filter(item => item && typeof item.symbol === 'string').map(item => {
    const symbol = item.symbol.trim().toUpperCase();
    const instrument = parseInstrumentKey(`${kind}:${symbol}`);
    if (!instrument || !Number.isFinite(item.price) || item.price <= 0) return null;
    return {
      symbol,
      price: item.price,
      change: Number.isFinite(item.change) ? item.change : null,
      period: kind === 'crypto' ? '24h' : 'today',
      trend: Array.isArray(item.trend) ? item.trend.filter(Number.isFinite).slice(-24) : []
    };
  }).filter(Boolean);
}

function cleanMarketDashboard(value) {
  const input = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const favorites = [];
  const kindCounts = { crypto: 0, stock: 0 };
  for (const item of (Array.isArray(input.favorites) ? input.favorites : []).map(parseInstrumentKey).filter(Boolean)) {
    if (favorites.includes(item.key) || kindCounts[item.kind] >= 8 || favorites.length >= MAX_FAVORITES) continue;
    favorites.push(item.key);
    kindCounts[item.kind]++;
  }
  const alerts = {};
  const sourceAlerts = input.alerts && typeof input.alerts === 'object' && !Array.isArray(input.alerts) ? input.alerts : {};
  for (const key of favorites) {
    const entry = sourceAlerts[key];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const clean = {};
    for (const direction of ['buy', 'sell']) {
      const amount = entry[direction];
      clean[direction] = typeof amount === 'number' && Number.isFinite(amount) && amount >= 0 && amount <= 1e12
        ? Math.round(amount * 1e8) / 1e8
        : null;
    }
    if (clean.buy !== null || clean.sell !== null) alerts[key] = clean;
  }
  const latest = input.latest && typeof input.latest === 'object' ? input.latest : {};
  return {
    showHomeTile: input.showHomeTile !== false,
    showNearEyes: input.showNearEyes === true,
    favorites,
    alerts,
    latest: {
      crypto: cleanQuoteList(latest.crypto, 'crypto'),
      stocks: cleanQuoteList(latest.stocks, 'stock'),
      errors: Array.isArray(latest.errors) ? latest.errors.filter(error => typeof error === 'string').slice(0, 8).map(error => error.slice(0, 240)) : [],
      updatedAt: Number.isFinite(latest.updatedAt) ? latest.updatedAt : 0
    }
  };
}

function addOrRemoveFavorite(value, key, favorite) {
  const prefs = cleanMarketDashboard(value);
  const instrument = parseInstrumentKey(key);
  if (!instrument) throw new Error('Unsupported market symbol.');
  if (favorite) {
    const sameKind = prefs.favorites.filter(item => item.startsWith(`${instrument.kind}:`));
    if (!prefs.favorites.includes(instrument.key) && sameKind.length >= 8) {
      throw new Error(`You can save up to 8 ${instrument.kind} assets.`);
    }
    if (!prefs.favorites.includes(instrument.key) && prefs.favorites.length >= MAX_FAVORITES) {
      throw new Error('You can save up to 16 favorite assets.');
    }
    if (!prefs.favorites.includes(instrument.key)) prefs.favorites.push(instrument.key);
  } else {
    prefs.favorites = prefs.favorites.filter(item => item !== instrument.key);
    delete prefs.alerts[instrument.key];
  }
  return prefs;
}

function mergeMarketData(previous, update) {
  const old = cleanMarketDashboard({ latest: previous }).latest;
  const fresh = cleanMarketDashboard({ latest: update }).latest;
  const merge = (before, after) => {
    const quotes = new Map(before.map(item => [item.symbol, item]));
    for (const item of after) quotes.set(item.symbol, item);
    return [...quotes.values()].slice(-8);
  };
  return {
    crypto: merge(old.crypto, fresh.crypto),
    stocks: merge(old.stocks, fresh.stocks),
    errors: fresh.errors,
    updatedAt: fresh.updatedAt
  };
}

module.exports = { addOrRemoveFavorite, cleanMarketDashboard, mergeMarketData, parseInstrumentKey };
