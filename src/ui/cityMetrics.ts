import type { CryptoCityPreset } from '../data/cryptoCity/presets';
import { MARKET_DELAY_MS, type TopCoinsSnapshot } from '../data/topCoins/types';
import type { BlockEvent, FeedStatusEvent } from '../data/trades/types';

type MarketLeader = { symbol: string; value: string };

export type UiMetricPanel = {
  title: string;
  microcopy: string;
  skyline: number[];
  skylineIds: (number | string | undefined)[];
} & ({
  kind: 'crypto';
  ticker: string;
  accent: string;
  total: string;
  largest: string;
  amount: string;
  flow: string;
  buckets: number[];
  trend: 'Up' | 'Down' | 'Flat' | 'Gathering data' | 'New activity';
  change: string;
} | {
  kind: 'market';
  unavailable?: boolean;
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
  sequence?: number;
};

const compactNumber = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 2
});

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
  sessionTotal,
  events,
  preset,
  feed,
  nowMs = Date.now()
}: {
  towers: CryptoTowerLike[];
  sessionTotal?: number;
  events: BlockEvent[];
  preset: CryptoCityPreset;
  feed?: FeedStatusEvent | null;
  nowMs?: number;
}): UiMetricPanel {
  const cityValue = sessionTotal ?? towers.reduce((sum, tower) => sum + Math.max(0, tower.usdNotional || 0), 0);
  const largestTower =
    towers.reduce<CryptoTowerLike | null>((largest, tower) => {
      if (!largest) return tower;
      return tower.usdNotional > largest.usdNotional ? tower : largest;
    }, null) ?? null;

  // Use event window boundaries instead of tower birth timestamps so the 1m flow reflects
  // market-time activity, not the scene's paced tower reveal timing.
  const latest = events[events.length - 1];
  const end = latest && latest.windowEnd <= nowMs ? latest.windowEnd : nowMs;
  const currentWindowStart = end - 60_000;
  const previousWindowStart = end - 120_000;
  const simulated = feed?.state === 'mock-running';
  const connected = simulated || feed?.state === 'connected';
  // Count complete, consecutive intervals from the current connection only.
  // Empty intervals are valid evidence of quiet trading. Missing intervals are not.
  let expectedStart = previousWindowStart;
  const buckets = Array<number>(20).fill(0);
  let currentFlow = 0, previousFlow = 0;
  for (const event of events) {
    const time = Number.isFinite(event.windowEnd) ? event.windowEnd : event.emittedAt;
    const value = Math.max(0, event.metrics.buyNotionalQuote || 0);
    if (time > end || time <= previousWindowStart) continue;
    if (event.windowStart === expectedStart && event.source === feed?.source && time === expectedStart + 3000) {
      expectedStart = time;
    }
    if (time > currentWindowStart) {
      currentFlow += value;
      buckets[Math.ceil((time - currentWindowStart) / 3000) - 1] += value;
    } else {
      previousFlow += value;
    }
  }
  const delta = currentFlow - previousFlow;
  const comparable = connected && feed.timestamp <= previousWindowStart && expectedStart === end;
  const newActivity = previousFlow === 0 && currentFlow > 0;
  const flat = Math.abs(delta) <= previousFlow * 0.03;
  const percent = previousFlow > 0 ? Math.abs(delta) / previousFlow * 100 : 0;
  const trend = !comparable ? 'Gathering data' : newActivity ? 'New activity'
    : flat ? 'Flat' : delta > 0 ? 'Up' : 'Down';
  const change = trend === 'Up' || trend === 'Down' ? (percent > 999 ? '>999%' : percent.toFixed(0) + '%') : '';
  const waiting = !connected || !latest || latest.source !== feed.source || latest.windowEnd <= feed.timestamp;
  const interrupted = feed && !connected && feed.state !== 'connecting';
  const unknown = interrupted || (feed?.incomplete && (!latest || currentWindowStart < feed.timestamp));
  const microcopy = simulated ? 'Simulated activity · ' + preset.assetName
    : feed?.state === 'recovering' ? 'Checking for missed trades…'
    : interrupted || (waiting && events.length && !feed?.incomplete) ? 'Reconnecting · Last recorded activity'
    : feed?.incomplete ? 'Trade gap · Session totals incomplete'
    : connected && !latest ? 'Connected · Waiting for a trade'
    : waiting ? 'Connecting to the trade feed…'
    : latest?.hasTrades === false ? 'Connected · Waiting for the next trade'
    : 'Live ' + preset.assetName + ' trades · Buy flow over the last minute';

  // The centre block is the record, surrounded by the eight most recent other tower blocks.
  const skyline = largestTower ? [largestTower] : [];
  for (let i = towers.length - 1; i >= 0 && skyline.length < 9; i--) {
    if (towers[i] !== largestTower) skyline.push(towers[i]);
  }

  return {
    kind: 'crypto',
    title: preset.metricTitle,
    microcopy,
    ticker: preset.assetTicker,
    accent: preset.theme.primary,
    skyline: skyline.map(t => t.usdNotional),
    skylineIds: skyline.map(t => t.sequence),
    total: formatUsdCompact(cityValue),
    largest: formatUsdCompact(largestTower?.usdNotional ?? 0),
    amount: formatCryptoBaseAmount(largestTower?.baseVolume ?? 0, preset.assetTicker),
    flow: unknown || !latest ? '—' : formatUsdCompact(currentFlow),
    buckets: unknown ? Array(20).fill(0) : buckets,
    trend, change
  };
}

export function deriveBtcCityMetrics({
  towers,
  sessionTotal,
  events,
  preset,
  feed,
  nowMs = Date.now()
}: {
  towers: Array<{ usdNotional: number; btcVolume: number; sequence?: number }>;
  sessionTotal?: number;
  events: BlockEvent[];
  preset: CryptoCityPreset;
  feed?: FeedStatusEvent | null;
  nowMs?: number;
}) {
  return deriveCryptoCityMetrics({
    towers: towers.map((tower) => ({
      usdNotional: tower.usdNotional,
      sequence: tower.sequence,
      baseVolume: tower.btcVolume
    })),
    events,
    sessionTotal,
    preset,
    feed,
    nowMs
  });
}

export function deriveMarketCityMetrics(snapshot: TopCoinsSnapshot | null, nowMs = Date.now()): UiMetricPanel {
  const title = 'Market City Data';
  if (!snapshot?.items.length) {
    return { kind: 'market', title, unavailable: !!snapshot, market: null, skyline: [], skylineIds: [],
      microcopy: snapshot ? 'Market data unavailable · Retrying' : 'Waiting for the latest market snapshot.' };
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

  const leaders = snapshot.items.filter(item => item.rankByQuoteVolume <= 9)
    .sort((a, b) => a.rankByQuoteVolume - b.rankByQuoteVolume);
  const saved = snapshot.debug?.lastFetchOk === false;
  const delayed = nowMs - snapshot.asOf >= MARKET_DELAY_MS;
  const label = saved ? (delayed ? 'Saved · Delayed' : 'Saved snapshot') : delayed ? 'Delayed snapshot' : 'Market snapshot';
  const asOf = snapshot.asOfIso?.slice(0, 16).replace('T', ' ');
  return {
    kind: 'market',
    title,
    microcopy: asOf ? `${label} · ${asOf} UTC` : 'Market snapshot',
    skyline: leaders.map(item => item.quoteVolume),
    skylineIds: leaders.map(item => item.symbol),
    market: {
      positive, negative,
      gainer: { symbol: topGainer.symbol, change: topGainer.priceChangePercent, value: formatSignedPercent(topGainer.priceChangePercent) },
      loser: { symbol: topLoser.symbol, change: topLoser.priceChangePercent, value: formatSignedPercent(topLoser.priceChangePercent) },
      volume: { symbol: topVolume.symbol, value: formatUsdCompact(topVolume.quoteVolume) }
    }
  };
}
