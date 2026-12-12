import type { buildTowerSegments } from '../../scene/towerSegments';

export type Lot = {
  x: number;
  z: number;
  baseW: number;
  baseD: number;
  districtId: number;
  sequence: number;
};

export type CardTower = Lot & Parameters<typeof buildTowerSegments>[0] & {
  usdNotional: number;
  btcVolume: number;
  logUsd: number;
  heightScore: number;
  symbol?: string;
  baseAsset?: string;
  quoteAsset?: string;
  priceChangePercent?: number;
  quoteVolume24h?: number;
  lastPrice?: number;
  rank?: number;
};

const compactUsd = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2
});
const compactAmount = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });

export function fmtUsdCompact(value: number) {
  return Number.isFinite(value) ? compactUsd.format(Math.max(0, value)) : '$0';
}

export function fmtAssetAmount(value: number, ticker: string) {
  const decimals = value >= 10 ? 2 : value >= 1 ? 3 : value >= 0.1 ? 4 : 5;
  const amount = Math.abs(value) >= 10_000 ? compactAmount.format(value) : value.toFixed(decimals);
  return `${Number.isFinite(value) ? amount : '0'} ${ticker}`;
}

export function getTopCoinTicker(symbol?: string, baseAsset?: string) {
  const base = baseAsset?.trim().toUpperCase();
  if (base) return base;
  const raw = symbol?.trim().toUpperCase() || 'N/A';
  return raw.replace(/(USDT|USDC|BUSD|FDUSD|TUSD|USD)$/i, '') || raw;
}

export function cardDetails(tower: CardTower, ticker?: string) {
  if (ticker) {
    return {
      title: fmtUsdCompact(tower.usdNotional),
      subtitle: fmtAssetAmount(tower.btcVolume, ticker),
      metrics: [
        { label: 'Log USD', value: tower.logUsd.toFixed(2) },
        { label: 'Height score', value: tower.heightScore.toFixed(2) },
        { label: 'Height', value: tower.height.toFixed(1) }
      ],
      location: { label: 'District', value: String(tower.districtId + 1) }
    };
  }
  const change = tower.priceChangePercent ?? 0;
  const quote = tower.lastPrice ?? 0;
  const price = quote > 0 && quote < 0.001 ? quote.toPrecision(3) : quote.toFixed(4);
  return {
    title: getTopCoinTicker(tower.symbol, tower.baseAsset),
    subtitle: tower.quoteAsset ? `${price} ${tower.quoteAsset}` : `Price ${price}`,
    metrics: [
      { label: '24h change', value: `${change > 0 ? '+' : ''}${change.toFixed(2)}%` },
      { label: '24h volume', value: fmtUsdCompact(tower.quoteVolume24h ?? 0) }
    ],
    location: { label: 'Volume rank', value: tower.rank == null ? '–' : `#${tower.rank}` }
  };
}

/** Fit all district members together in plan, preserving the X/Z aspect and orientation. */
export function districtPlan(members: readonly Lot[]) {
  let xMin = Infinity, zMin = Infinity, xMax = -Infinity, zMax = -Infinity;
  for (const lot of members) {
    xMin = Math.min(xMin, lot.x - lot.baseW / 2);
    xMax = Math.max(xMax, lot.x + lot.baseW / 2);
    zMin = Math.min(zMin, lot.z - lot.baseD / 2);
    zMax = Math.max(zMax, lot.z + lot.baseD / 2);
  }
  const scale = 36 / Math.max(12, xMax - xMin, zMax - zMin);
  return members.map(lot => ({
    sequence: lot.sequence,
    x: (lot.x - (xMin + xMax) / 2) * scale,
    y: (lot.z - (zMin + zMax) / 2) * scale,
    width: Math.max(2, lot.baseW * scale),
    depth: Math.max(2, lot.baseD * scale)
  }));
}
