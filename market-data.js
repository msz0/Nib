'use strict';

const COINS = { BTC: 'bitcoin', ETH: 'ethereum', SOL: 'solana', DOGE: 'dogecoin', XRP: 'ripple', ADA: 'cardano', BNB: 'binancecoin' };

function cleanWatchlist(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Market watchlist is invalid.');
  const clean = (items, kind) => {
    if (!Array.isArray(items) || items.length > 8) throw new Error(`Choose up to 8 ${kind} symbols.`);
    const symbols = items.map(value => {
      if (typeof value !== 'string') throw new Error(`Invalid ${kind} symbol.`);
      const symbol = value.trim().toUpperCase();
      if (kind === 'crypto' ? !Object.hasOwn(COINS, symbol) : !/^[A-Z][A-Z0-9.-]{0,9}$/.test(symbol)) {
        throw new Error(`Unsupported ${kind} symbol: ${symbol || value}.`);
      }
      return symbol;
    });
    return [...new Set(symbols)];
  };
  const watchlist = { crypto: clean(input.crypto || [], 'crypto'), stocks: clean(input.stocks || [], 'stock') };
  if (!watchlist.crypto.length && !watchlist.stocks.length) throw new Error('Add at least one market symbol.');
  return watchlist;
}

async function getJSON(url, fetchFn) {
  const response = await fetchFn(url, {
    signal: AbortSignal.timeout(10000),
    headers: { 'User-Agent': 'Nib market widget' }
  });
  if (!response.ok) throw new Error(`Market data provider returned HTTP ${response.status}.`);
  return response.json();
}

async function fetchCrypto(symbols, fetchFn) {
  if (!symbols.length) return [];
  const ids = symbols.map(symbol => COINS[symbol]);
  const url = new URL('https://api.coingecko.com/api/v3/coins/markets');
  url.search = new URLSearchParams({
    vs_currency: 'usd',
    ids: ids.join(','),
    order: 'market_cap_desc',
    per_page: String(ids.length),
    page: '1',
    sparkline: 'true',
    price_change_percentage: '24h'
  });
  const data = await getJSON(url, fetchFn);
  const coinsById = new Map(Array.isArray(data) ? data.map(coin => [coin.id, coin]) : []);
  return symbols.map(symbol => {
    const coin = coinsById.get(COINS[symbol]);
    if (!coin || !Number.isFinite(coin.current_price)) return null;
    return {
      symbol,
      price: coin.current_price,
      change: Number.isFinite(coin.price_change_percentage_24h) ? coin.price_change_percentage_24h : null,
      period: '24h',
      trend: Array.isArray(coin.sparkline_in_7d?.price) ? coin.sparkline_in_7d.price.filter(Number.isFinite).slice(-24) : []
    };
  }).filter(Boolean);
}

async function fetchStock(symbol, fetchFn) {
  const url = new URL(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}`);
  url.search = new URLSearchParams({ range: '1d', interval: '5m' });
  const data = await getJSON(url, fetchFn);
  const result = data?.chart?.result?.[0];
  const meta = result?.meta;
  const closes = result?.indicators?.quote?.[0]?.close;
  const price = Number.isFinite(meta?.regularMarketPrice)
    ? meta.regularMarketPrice
    : Array.isArray(closes) ? closes.findLast(Number.isFinite) : null;
  if (!Number.isFinite(price)) throw new Error(`No current quote for ${symbol}.`);
  const previous = Number.isFinite(meta.chartPreviousClose) ? meta.chartPreviousClose : meta.previousClose;
  const trend = Array.isArray(closes) ? closes.filter(Number.isFinite).slice(-24) : [];
  return {
    symbol,
    price,
    change: Number.isFinite(previous) && previous > 0 ? ((price - previous) / previous) * 100 : null,
    period: 'today',
    trend
  };
}

async function getMarketData(input, fetchFn = fetch) {
  const watchlist = cleanWatchlist(input);
  const [cryptoResult, stockResults] = await Promise.all([
    fetchCrypto(watchlist.crypto, fetchFn).then(data => ({ data, error: '' }), error => ({ data: [], error: error.message })),
    Promise.all(watchlist.stocks.map(symbol => fetchStock(symbol, fetchFn).then(data => ({ data, error: '' }), error => ({ data: null, error: error.message }))))
  ]);
  const stockData = stockResults.filter(result => result.data).map(result => result.data);
  const errors = [...(cryptoResult.error ? [`Crypto: ${cryptoResult.error}`] : []), ...stockResults.filter(result => result.error).map(result => `Stock: ${result.error}`)];
  return { ok: true, crypto: cryptoResult.data, stocks: stockData, errors, updatedAt: Date.now() };
}

module.exports = { cleanWatchlist, getMarketData };
