import type { TopCoinItem, TopCoinsStaticSnapshotFile } from './types';

export async function validateSnapshot(input: unknown): Promise<TopCoinsStaticSnapshotFile> {
  const file = input as TopCoinsStaticSnapshotFile;
  const time = Date.parse(file?.asOf);
  if (!Number.isFinite(time) || time <= 0 || time > Date.now() + 60_000 || new Date(time).toISOString() !== file.asOf ||
      file.source !== 'binance' || file.intervalSec !== 60 || !Array.isArray(file.coins) || file.coins.length !== 150 ||
      typeof file.hash !== 'string' || !/^[a-f0-9]{8}$/.test(file.hash)) {
    throw new Error('Invalid market snapshot');
  }
  const seen = new Set<string>();
  let volume = Infinity;
  const coins = file.coins.map((row: TopCoinItem, i) => {
    const { symbol, base, quote, lastPrice, priceChangePercent, quoteVolume,
      rankByQuoteVolume, tradeCount, highPrice, lowPrice, logoPath } = row;
    if (typeof base !== 'string' || !/^[\p{L}\p{N}]+$/u.test(base) || quote !== 'USDT' || symbol !== base + quote ||
        seen.has(symbol) || rankByQuoteVolume !== i + 1 || quoteVolume > volume ||
        ![lastPrice, priceChangePercent, quoteVolume, highPrice, lowPrice].every(Number.isFinite) ||
        lowPrice <= 0 || lastPrice < lowPrice || lastPrice > highPrice || priceChangePercent <= -100 ||
        quoteVolume <= 0 || !Number.isSafeInteger(tradeCount) || tradeCount <= 0 ||
        (logoPath !== null && logoPath !== '/data/logos/' + symbol + '.png')) {
      throw new Error('Invalid market row ' + (i + 1));
    }
    seen.add(symbol);
    volume = quoteVolume;
    return { symbol, base, quote, lastPrice, priceChangePercent, quoteVolume,
      rankByQuoteVolume, tradeCount, highPrice, lowPrice };
  });
  // Match the generator's change fingerprint. It excludes time and optional icons.
  const text = JSON.stringify({ source: file.source, intervalSec: file.intervalSec, coins });
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  const hash = Array.from(new Uint8Array(digest, 0, 4), b => b.toString(16).padStart(2, '0')).join('');
  if (file.hash !== hash) throw new Error('Market data checksum mismatch');
  return file;
}
