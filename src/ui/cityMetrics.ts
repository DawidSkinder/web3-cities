import type { CryptoCityPreset } from '../data/cryptoCity/presets';
import type { TopCoinsSnapshot } from '../data/topCoins/types';
import type { BlockEvent } from '../data/trades/types';

type MarketLeader = { symbol: string; value: string };

export type UiMetricPanel = {
  title: string;
  microcopy: string;
  skyline: number[];
} & ({
  kind: 'crypto';
  ticker: string;
  accent: string;
  total: string;
  largest: string;
  amount: string;
  flow: string;
  buckets: number[];
  trend: 'Up' | 'Down' | 'Flat';
  change: string;
} | {
  kind: 'market';
  market: {
    positive: number;
    negative: number;
    volume: MarketLeader;
    gainer: MarketLeader & { change: number };
    loser: MarketLeader & { change: number };
  } | null;
});

type CryptoTowerLike = {
  usdNotional: number;
  baseVolume: number;
};

const compactNumber = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 2
});

function clampPercent(value: number) {
  return Math.min(999, Math.max(0, value));
}

function formatUsdCompact(value: number) {
  const abs = Math.abs(value);
  if (!Number.isFinite(value) || abs < 0.005) return '$0';
  if (abs >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `$${(value / 1_000).toFixed(2)}K`;
  return `$${value.toFixed(abs >= 100 ? 0 : 2)}`;
}

function formatSignedPercent(value: number) {
  const sign = value > 0 ? '+' : value < 0 ? '-' : '';
  return `${sign}${Math.abs(value).toFixed(2)}%`;
}

function formatCryptoBaseAmount(value: number, ticker: string) {
  if (!Number.isFinite(value) || Math.abs(value) < 0.00000001) return `0 ${ticker}`;
  const abs = Math.abs(value);
  if (abs >= 10_000) return `${compactNumber.format(value)} ${ticker}`;
  const decimals = abs >= 100 ? 2 : abs >= 10 ? 2 : abs >= 1 ? 3 : 4;
  return `${value.toFixed(decimals)} ${ticker}`;
}

export function deriveCryptoCityMetrics({
  towers,
  events,
  preset,
  nowMs = Date.now()
}: {
  towers: CryptoTowerLike[];
  events: BlockEvent[];
  preset: CryptoCityPreset;
  nowMs?: number;
}): UiMetricPanel {
  const cityValue = towers.reduce((sum, tower) => sum + Math.max(0, tower.usdNotional || 0), 0);
  const largestBuyTower =
    towers.reduce<CryptoTowerLike | null>((largest, tower) => {
      if (!largest) return tower;
      return tower.usdNotional > largest.usdNotional ? tower : largest;
    }, null) ?? null;

  // Use event window boundaries instead of tower birth timestamps so the 1m flow reflects
  // market-time activity, not the scene's paced tower reveal timing.
  const currentWindowStart = nowMs - 60_000;
  const previousWindowStart = nowMs - 120_000;
  const buckets = Array<number>(20).fill(0);
  let currentFlow = 0, previousFlow = 0;
  for (const event of events) {
    const time = Number.isFinite(event.windowEnd) ? event.windowEnd : event.emittedAt;
    const value = Math.max(0, event.metrics.buyNotionalQuote || 0);
    if (time >= currentWindowStart && time <= nowMs) {
      currentFlow += value;
      // Include a block ending exactly now in the last three-second interval.
      buckets[Math.min(19, Math.floor((time - currentWindowStart) / 3000))] += value;
    } else if (time >= previousWindowStart && time < currentWindowStart) {
      previousFlow += value;
    }
  }
  const delta = currentFlow - previousFlow;
  const baseline = Math.max(previousFlow, 1);
  const nearZeroDelta = Math.abs(delta) <= Math.max(25_000, baseline * 0.03);

  // The centre block is the record, surrounded by the eight most recent other buys.
  const skyline = largestBuyTower ? [largestBuyTower.usdNotional] : [];
  for (let i = towers.length - 1; i >= 0 && skyline.length < 9; i--) {
    if (towers[i] !== largestBuyTower) skyline.push(towers[i].usdNotional);
  }

  return {
    kind: 'crypto',
    title: preset.metricTitle,
    microcopy: preset.metricMicrocopy,
    ticker: preset.assetTicker,
    accent: preset.theme.primary,
    skyline,
    total: formatUsdCompact(cityValue),
    largest: formatUsdCompact(largestBuyTower?.usdNotional ?? 0),
    amount: formatCryptoBaseAmount(largestBuyTower?.baseVolume ?? 0, preset.assetTicker),
    flow: formatUsdCompact(currentFlow),
    buckets,
    trend: nearZeroDelta ? 'Flat' : delta > 0 ? 'Up' : 'Down',
    change: nearZeroDelta ? '' : clampPercent((Math.abs(delta) / baseline) * 100).toFixed(0) + '%'
  };
}

export function deriveBtcCityMetrics({
  towers,
  events,
  preset,
  nowMs = Date.now()
}: {
  towers: Array<{ usdNotional: number; btcVolume: number }>;
  events: BlockEvent[];
  preset: CryptoCityPreset;
  nowMs?: number;
}) {
  return deriveCryptoCityMetrics({
    towers: towers.map((tower) => ({
      usdNotional: tower.usdNotional,
      baseVolume: tower.btcVolume
    })),
    events,
    preset,
    nowMs
  });
}

export function deriveMarketCityMetrics(snapshot: TopCoinsSnapshot | null): UiMetricPanel {
  const title = 'Market City Data';
  if (!snapshot?.items.length) {
    return { kind: 'market', title, market: null, skyline: [],
      microcopy: 'Waiting for the latest market snapshot.' };
  }

  let topGainer = snapshot.items[0]!;
  let topLoser = snapshot.items[0]!;
  let topVolume = snapshot.items[0]!;
  let positive = 0;
  let negative = 0;

  for (const item of snapshot.items) {
    if (item.priceChangePercent > topGainer.priceChangePercent) topGainer = item;
    if (item.priceChangePercent < topLoser.priceChangePercent) topLoser = item;
    if (item.quoteVolume > topVolume.quoteVolume) topVolume = item;

    // Neutral movers are omitted from the public breadth readout to keep the panel concise.
    if (item.priceChangePercent > 0) positive += 1;
    if (item.priceChangePercent < 0) negative += 1;
  }

  return {
    kind: 'market',
    title,
    microcopy: 'A live read on winners, laggards, liquidity, and directional breadth across the current universe.',
    skyline: snapshot.items.filter(item => item.rankByQuoteVolume <= 9)
      .sort((a, b) => a.rankByQuoteVolume - b.rankByQuoteVolume).map(item => item.quoteVolume),
    market: {
      positive, negative,
      gainer: { symbol: topGainer.symbol, change: topGainer.priceChangePercent, value: formatSignedPercent(topGainer.priceChangePercent) },
      loser: { symbol: topLoser.symbol, change: topLoser.priceChangePercent, value: formatSignedPercent(topLoser.priceChangePercent) },
      volume: { symbol: topVolume.symbol, value: formatUsdCompact(topVolume.quoteVolume) }
    }
  };
}
