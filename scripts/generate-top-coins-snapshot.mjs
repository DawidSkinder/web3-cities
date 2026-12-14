import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dataDir = fileURLToPath(new URL('../public/data/', import.meta.url));
const endpoints = ['https://data-api.binance.vision', 'https://api.binance.com', 'https://api-gcp.binance.com'];
const LIMIT = 150;

async function fetchMarket(resource) {
  const errors = [];
  for (const base of endpoints) {
    try {
      const response = await fetch(`${base}/api/v3/${resource}`, { signal: AbortSignal.timeout(6000) });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return await response.json();
    } catch (error) {
      errors.push(`${base} ${error.message}`);
    }
  }
  throw new Error(`${resource} unavailable. ${errors.join(' | ')}`);
}

function number(value) {
  if (typeof value !== 'number' && !(typeof value === 'string' && value.trim())) return NaN;
  return Number(value);
}

export function buildSnapshot(tickers, exchangeInfo, logos = new Set(), now = Date.now()) {
  if (!Array.isArray(tickers) || !Array.isArray(exchangeInfo?.symbols)) throw new Error('Invalid Binance response');
  const eligible = new Map();
  for (const entry of exchangeInfo.symbols) {
    const { symbol, baseAsset, quoteAsset, status, isSpotTradingAllowed } = entry;
    if (status !== 'TRADING' || !isSpotTradingAllowed || quoteAsset !== 'USDT') continue;
    if (typeof baseAsset !== 'string' || !/^[\p{L}\p{N}]+$/u.test(baseAsset) || symbol !== baseAsset + quoteAsset) continue;
    eligible.set(symbol, baseAsset);
  }

  const rows = new Map();
  for (const ticker of tickers) {
    const { symbol } = ticker;
    if (!eligible.has(symbol)) continue;
    if (rows.has(symbol)) throw new Error('Duplicate ticker ' + symbol);
    const quoteVolume = number(ticker.quoteVolume);
    if (!Number.isFinite(quoteVolume) || quoteVolume < 0) throw new Error('Invalid volume ' + symbol);
    rows.set(symbol, { ticker, quoteVolume });
  }
  const ranked = [...rows.values()]
    .sort((a, b) => b.quoteVolume - a.quoteVolume || a.ticker.symbol.localeCompare(b.ticker.symbol))
    .slice(0, LIMIT);
  if (ranked.length !== LIMIT) throw new Error('Insufficient eligible tickers');

  const coins = ranked.map(({ ticker, quoteVolume }, index) => {
    const { symbol, closeTime } = ticker;
    const lastPrice = number(ticker.lastPrice), priceChangePercent = number(ticker.priceChangePercent);
    const tradeCount = number(ticker.count), highPrice = number(ticker.highPrice), lowPrice = number(ticker.lowPrice);
    if (![lastPrice, priceChangePercent, highPrice, lowPrice].every(Number.isFinite) ||
        lowPrice <= 0 || lastPrice < lowPrice || lastPrice > highPrice || priceChangePercent <= -100 ||
        quoteVolume <= 0 || !Number.isSafeInteger(tradeCount) || tradeCount <= 0) {
      throw new Error('Invalid ticker ' + symbol);
    }
    if (!Number.isSafeInteger(closeTime) || closeTime > now + 60_000 || now - closeTime > 600_000) {
      throw new Error('Stale or future ticker ' + symbol);
    }
    return { symbol, base: eligible.get(symbol), quote: 'USDT', lastPrice, priceChangePercent,
      quoteVolume, rankByQuoteVolume: index + 1, tradeCount, highPrice, lowPrice };
  });
  const latest = Math.max(...ranked.map(row => row.ticker.closeTime));
  if (now - latest > 120_000) throw new Error('Stale Binance batch');
  const payload = { source: 'binance', intervalSec: 60, coins };
  const hash = createHash('sha256').update(JSON.stringify(payload)).digest('hex').slice(0, 8);
  // Only reference assets already shipped with Pages. A missing icon uses the ticker disc.
  const items = coins.map(coin => ({
    ...coin, logoPath: logos.has(coin.symbol + '.png') ? '/data/logos/' + coin.symbol + '.png' : null
  }));
  const available = items.filter(coin => coin.logoPath).length;
  return { asOf: new Date(latest).toISOString(), intervalSec: 60, source: 'binance', hash,
    logosAttempted: LIMIT, logosDownloaded: available, logosMissing: LIMIT - available, coins: items };
}

export async function publishFiles(snapshot, directory = dataDir) {
  await mkdir(directory, { recursive: true });
  const latest = path.join(directory, 'top-coins.json');
  let previous;
  try {
    previous = JSON.parse(await readFile(latest, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
  }
  const timestamp = Date.parse(snapshot.asOf);
  const existing = Date.parse(previous?.asOf);
  if (existing > timestamp && existing <= Date.now() + 60_000) throw new Error('Refusing an older snapshot');
  const slot = Math.floor(timestamp / 60_000) % 16;
  const output = JSON.stringify(snapshot, null, 2) + '\n';
  for (const target of [path.join(directory, `top-coins-slot-${slot}.json`), latest]) {
    await writeFile(target + '.tmp', output);
    await rename(target + '.tmp', target);
  }
  console.log(`Market ${snapshot.asOf} · ${snapshot.coins.length} coins · ${snapshot.hash} · slot ${slot}`);
}

async function generate() {
  const [tickers, exchange, logos] = await Promise.all([
    fetchMarket('ticker/24hr'), fetchMarket('exchangeInfo'),
    readdir(path.join(dataDir, 'logos')).catch(() => [])
  ]);
  await publishFiles(buildSnapshot(tickers, exchange, new Set(logos)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  generate().catch(error => {
    console.error('[top-coins-snapshot]', error.message);
    process.exitCode = 1;
  });
}
