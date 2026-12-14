import type { CryptoCityPreset } from '../cryptoCity/presets';
import { BinanceTradeFeed } from './BinanceTradeFeed';
import { MockTradeFeed } from './MockTradeFeed';
import { TradeWindowAggregator } from './TradeWindowAggregator';
import type {
  BlockEvent,
  BlockEventIntegrityMetrics,
  FeedStatusEvent,
  NormalizedTrade,
  TradeFeed,
  TradeFeedMode,
  TradeSource
} from './types';

type DataEngineConfig = {
  preset: CryptoCityPreset;
  feedMode?: TradeFeedMode;
  windowMs?: number;
  graceMs?: number;
  logWindows?: boolean;
  onFeedStatus?: (event: FeedStatusEvent) => void;
};

type BlockEventListener = (event: BlockEvent) => void;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function formatSigned(value: number, decimals: number) {
  const sign = value > 0 ? '+' : value < 0 ? '-' : '';
  return `${sign}${Math.abs(value).toFixed(decimals)}`;
}

function formatTimestamp(ms: number) {
  return new Date(ms).toISOString().slice(11, 19);
}

export function resolveTradeFeedMode(): TradeFeedMode {
  const urlMode =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('feed')
      : null;
  return urlMode === 'mock' ? 'mock' : 'live';
}

export class CryptoSpotCityDataEngine {
  private readonly preset: CryptoCityPreset;
  private readonly onFeedStatus: DataEngineConfig['onFeedStatus'];
  private readonly feedMode: TradeFeedMode;
  private readonly windowMs: number;
  private readonly graceMs: number;
  private readonly logWindows: boolean;
  private readonly listeners = new Set<BlockEventListener>();
  private readonly aggregator: TradeWindowAggregator;
  private activeFeed: TradeFeed | null = null;
  private activeSource: TradeSource = 'binance';
  private started = false;
  private liveTradeSeen = false;
  private coverageStart = 0;
  private incomplete = false;

  private dedupDroppedTotal = 0;
  private backfillTradesIngestedTotal = 0;
  private lastBackfillActivityAt = 0;
  private readonly backfillRecentWindowMs = 30_000;

  private sessionMaxBuyNotional = 0;
  private sessionMaxBuyNotionalWindowStart = 0;
  private sessionMaxBuyNotionalSequence = 0;
  private sessionMaxInitialized = false;

  constructor(config: DataEngineConfig) {
    this.preset = config.preset;
    this.onFeedStatus = config.onFeedStatus;
    this.feedMode = config.feedMode ?? resolveTradeFeedMode();
    this.windowMs = config.windowMs ?? 3000;
    this.graceMs = config.graceMs ?? 6000;
    this.logWindows = config.logWindows ?? true;

    this.aggregator = new TradeWindowAggregator({
      windowMs: this.windowMs,
      graceMs: this.graceMs,
      feedMode: this.feedMode,
      getCurrentSource: () => this.activeSource,
      getIntegritySnapshot: () => this.getIntegritySnapshot(),
      onBlockEvent: (event) => this.handleBlockEvent(event)
    });
  }

  start() {
    if (this.started) {
      return;
    }

    this.started = true;
    this.liveTradeSeen = false;
    this.coverageStart = 0;
    this.incomplete = false;
    this.resetIntegrityAndSessionStats();
    this.aggregator.start();

    if (this.feedMode === 'mock') {
      this.startFeed(new MockTradeFeed(this.preset.mock));
      return;
    }

    this.startFeed(new BinanceTradeFeed({ symbol: this.preset.binanceSymbol }));
  }

  stop() {
    this.started = false;
    this.activeFeed?.stop();
    this.activeFeed = null;
    this.aggregator.stop();
  }

  subscribe(listener: BlockEventListener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private resetIntegrityAndSessionStats() {
    this.dedupDroppedTotal = 0;
    this.backfillTradesIngestedTotal = 0;
    this.lastBackfillActivityAt = 0;
    this.sessionMaxBuyNotional = 0;
    this.sessionMaxBuyNotionalWindowStart = 0;
    this.sessionMaxBuyNotionalSequence = 0;
    this.sessionMaxInitialized = false;
  }

  private startFeed(feed: TradeFeed) {
    this.activeFeed?.stop();
    this.activeFeed = feed;
    this.activeSource = feed.source;

    feed.start({
      onTrade: (trade) => this.handleTrade(trade),
      onConfirmedThrough: (time) => this.aggregator.confirmThrough(time),
      onDuplicate: (trade) => {
        this.dedupDroppedTotal++;
        this.aggregator.recordDedupDrop(trade);
      },
      onStatus: (event) => this.handleFeedStatus(event)
    });
  }

  private handleTrade(trade: NormalizedTrade) {
    if (trade.source === 'binance' && trade.transport === 'ws' && !this.liveTradeSeen) {
      this.liveTradeSeen = true;
      console.info(`[${this.preset.title}] live trade stream active (Binance ${this.preset.binanceSymbol}).`);
    }

    if (trade.transport === 'rest') {
      this.lastBackfillActivityAt = Date.now();
      this.backfillTradesIngestedTotal++;
    }

    if (!this.aggregator.ingest(trade)) {
      this.handleFeedStatus({ source: trade.source, state: 'gap', timestamp: Date.now(), reason: 'Late trade' });
      this.handleFeedStatus({ source: trade.source, state: 'connected', timestamp: Date.now() });
    }
  }

  private handleFeedStatus(event: FeedStatusEvent) {
    if (event.state === 'stopped') return;
    if (event.state === 'gap') {
      this.aggregator.breakContinuity();
      this.coverageStart = event.timestamp;
      this.incomplete = true;
    }
    if (event.state === 'connected') {
      this.coverageStart ||= event.timestamp;
      event = { ...event, timestamp: this.coverageStart };
    }
    this.onFeedStatus?.({ ...event, incomplete: this.incomplete });
    console.info(`[${this.preset.title}][feed] source=${event.source} state=${event.state} ${event.reason ?? ''}`);
  }

  private handleBlockEvent(event: BlockEvent) {
    this.attachSessionMax(event);

    if (this.logWindows) {
      this.logBlockEvent(event);
    }

    for (const listener of this.listeners) {
      listener(event);
    }
  }

  private attachSessionMax(event: BlockEvent) {
    const currentBuyNotional = Math.max(0, event.metrics.buyNotionalQuote || 0);
    if (!this.sessionMaxInitialized) {
      this.sessionMaxInitialized = true;
      this.sessionMaxBuyNotional = currentBuyNotional;
      this.sessionMaxBuyNotionalWindowStart = event.windowStart;
      this.sessionMaxBuyNotionalSequence = event.sequence;
    } else if (currentBuyNotional > this.sessionMaxBuyNotional) {
      this.sessionMaxBuyNotional = currentBuyNotional;
      this.sessionMaxBuyNotionalWindowStart = event.windowStart;
      this.sessionMaxBuyNotionalSequence = event.sequence;
    }

    event.metrics.sessionMaxBuyNotional = this.sessionMaxBuyNotional;
    event.metrics.sessionMaxBuyNotionalWindowStart = this.sessionMaxBuyNotionalWindowStart;
    event.metrics.sessionMaxBuyNotionalSequence = this.sessionMaxBuyNotionalSequence;
  }

  private getIntegritySnapshot(): Omit<
    BlockEventIntegrityMetrics,
    'dedupDroppedWindow' | 'lateTradesBufferedWindow'
  > {
    const backfillUsedRecently =
      this.lastBackfillActivityAt > 0 && Date.now() - this.lastBackfillActivityAt <= this.backfillRecentWindowMs;

    return {
      dedupDroppedTotal: this.dedupDroppedTotal,
      backfillUsedRecently,
      backfillTradesIngested: this.backfillTradesIngestedTotal,
      feed:
        this.activeSource === 'mock'
          ? 'mock'
          : this.backfillTradesIngestedTotal > 0
            ? 'live-ws+rest'
            : 'live-ws'
    };
  }

  private logBlockEvent(event: BlockEvent) {
    const metrics = event.metrics;
    const imbalancePct = metrics.imbalance * 100;
    const intensityPct = clamp(metrics.intensity * 100, 0, 100);
    console.log(
      `[${this.preset.title}][${formatTimestamp(event.windowEnd)}] ${event.source}/${event.feedMode} ` +
        `n=${metrics.tradeCount} buyN=${metrics.buyTradeCount} v=${metrics.totalVolume.toFixed(4)} ` +
        `buyV=${metrics.buyBaseQty.toFixed(4)} buyQ=${metrics.buyNotionalQuote.toFixed(2)} ` +
        `maxBuyQ=${metrics.sessionMaxBuyNotional.toFixed(2)} ` +
        `dup=${metrics.integrity.dedupDroppedWindow}/${metrics.integrity.dedupDroppedTotal} ` +
        `late=${metrics.integrity.lateTradesBufferedWindow} ` +
        `bf=${metrics.integrity.backfillTradesIngested}${metrics.integrity.backfillUsedRecently ? '*' : ''} ` +
        `imb=${formatSigned(imbalancePct, 1)}% avg=${metrics.averageTradeSize.toFixed(5)} ` +
        `dp=${formatSigned(metrics.priceChange, 2)} vol=${metrics.volatility.toFixed(2)} I=${intensityPct.toFixed(0)}`
    );
  }
}
