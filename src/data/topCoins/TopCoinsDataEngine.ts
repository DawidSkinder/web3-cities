import { MARKET_DELAY_MS } from './types';
import { validateSnapshot } from './validateSnapshot';
import type { TopCoinItem, TopCoinsSnapshot, TopCoinsStaticSnapshotFile } from './types';

type TopCoinsDataEngineConfig = {
  endpoint?: string;
  rawEndpoint?: string;
  limit?: number;
  pollMs?: number;
  storageKey?: string;
};

type TopCoinsSnapshotListener = (snapshot: TopCoinsSnapshot) => void;

type TopCoinsSnapshotSeed = Omit<TopCoinsSnapshot, 'sequence' | 'emittedAt'>;

const DEFAULT_POLL_MS = 60_000;
const MIN_POLL_MS = 60_000;
const LOCAL_STORAGE_KEY = 'top200:last-good-snapshot:v2';
const RAW_SLOT_COUNT = 16;
const RAW_SLOT_LOOKBACK = 4;

function positiveModulo(value: number, mod: number) {
  return ((value % mod) + mod) % mod;
}

function resolveDefaultEndpoint() {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.endsWith('/') ? base : `${base}/`}data/top-coins.json`;
}

function resolveDefaultRawEndpoint() {
  const fromEnv = String(import.meta.env.VITE_TOP_COINS_RAW_URL ?? '').trim();
  if (fromEnv) return fromEnv;

  if (typeof window === 'undefined') return '';
  const host = window.location.hostname.toLowerCase();
  if (!host.endsWith('.github.io')) return '';

  const owner = host.split('.')[0] ?? '';
  const repo = window.location.pathname.split('/').filter(Boolean)[0] ?? '';
  if (!owner || !repo) return '';

  const branch = String(import.meta.env.VITE_TOP_COINS_RAW_BRANCH ?? 'main').trim() || 'main';
  return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/public/data/top-coins.json`;
}

function resolveRawSlotEndpoint(rawEndpoint: string, slotIndex: number) {
  const normalized = rawEndpoint.trim();
  if (!normalized) return '';

  try {
    const url = new URL(normalized, 'https://example.com');
    if (!url.pathname.endsWith('/top-coins.json')) return '';
    url.pathname = url.pathname.replace(/top-coins\.json$/, `top-coins-slot-${slotIndex}.json`);
    url.search = '';
    url.hash = '';
    return url.toString();
  } catch {
    return '';
  }
}

function parsePollMs(raw: unknown, minMs: number, fallbackMs: number) {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallbackMs;
  return Math.max(minMs, Math.floor(parsed));
}

function parseLimit(raw: unknown) {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return 150;
  return Math.max(1, Math.min(150, Math.floor(parsed)));
}

function topBy<T>(items: T[], getValue: (item: T) => number) {
  let best: T | null = null;
  let bestValue = -Infinity;
  for (const item of items) {
    const value = getValue(item);
    if (value > bestValue) {
      best = item;
      bestValue = value;
    }
  }
  return best;
}


// Retain the newest verified file across mode changes even when storage is denied.
let memory: { key: string; file: TopCoinsStaticSnapshotFile } | undefined;

export class TopCoinsDataEngine {
  private readonly rawEndpoint: string;
  private readonly pagesEndpoint: string;
  private readonly limit: number;
  private readonly pollMs: number;
  private readonly storageKey: string;

  private readonly listeners = new Set<TopCoinsSnapshotListener>();
  private started = false;
  private timer: number | null = null;
  private activeAbort: AbortController | null = null;

  private sequence = 0;
  private sessionMaxQuoteVolume = 0;
  private sessionMaxAbsPct = 0;
  private lastSnapshot: TopCoinsSnapshot | null = null;
  private lastGoodPayload: TopCoinsStaticSnapshotFile | null = null;

  private lastFetchAt = 0;
  private lastSuccessAt = 0;
  private lastAsOf = 0;
  private lastSeenHash = 'none';

  constructor(config: TopCoinsDataEngineConfig = {}) {
    const pagesEndpoint = config.endpoint?.trim() || resolveDefaultEndpoint();
    const rawEndpoint = config.rawEndpoint?.trim() || resolveDefaultRawEndpoint();

    this.rawEndpoint = rawEndpoint;
    this.pagesEndpoint = pagesEndpoint;
    this.limit = parseLimit(config.limit ?? import.meta.env.VITE_TOP_COINS_LIMIT);
    this.pollMs = parsePollMs(config.pollMs ?? import.meta.env.VITE_TOP_COINS_POLL_MS, MIN_POLL_MS, DEFAULT_POLL_MS);
    this.storageKey = config.storageKey?.trim() || LOCAL_STORAGE_KEY;
  }

  start() {
    if (this.started) return;
    this.started = true;
    if (memory?.key === this.storageKey) this.publish(memory.file, 'local-cache', false);
    this.pollNow();
    this.timer = window.setInterval(this.pollNow, this.pollMs);
    window.addEventListener('online', this.onReturn);
    window.addEventListener('pageshow', this.onReturn);
    document.addEventListener('visibilitychange', this.onReturn);
  }

  stop() {
    this.started = false;
    if (this.timer !== null) window.clearInterval(this.timer);
    window.removeEventListener('online', this.onReturn);
    window.removeEventListener('pageshow', this.onReturn);
    document.removeEventListener('visibilitychange', this.onReturn);
    this.activeAbort?.abort();
    this.activeAbort = null;
  }

  private onReturn = () => {
    if (!document.hidden && (Date.now() - this.lastFetchAt >= this.pollMs ||
        (!this.activeAbort && !this.lastSnapshot?.debug.lastFetchOk))) this.pollNow();
  };

  subscribe(listener: TopCoinsSnapshotListener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(seed: TopCoinsSnapshotSeed) {
    this.sequence += 1;
    const snapshot: TopCoinsSnapshot = {
      ...seed,
      sequence: this.sequence,
      emittedAt: Date.now()
    };
    this.lastSnapshot = snapshot;
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  private computeChangedCount(nextItems: TopCoinItem[], prevItems: TopCoinItem[] | null) {
    if (!prevItems || prevItems.length === 0) return nextItems.length;

    const prevMap = new Map<string, TopCoinItem>();
    for (const item of prevItems) {
      prevMap.set(item.symbol, item);
    }

    let changed = 0;
    for (const next of nextItems) {
      const prev = prevMap.get(next.symbol);
      if (!prev) {
        changed += 1;
        continue;
      }

      const pctDelta = Math.abs(next.priceChangePercent - prev.priceChangePercent);
      const volumeBase = Math.max(prev.quoteVolume, 1);
      const volumeDeltaRatio = Math.abs(next.quoteVolume - prev.quoteVolume) / volumeBase;
      if (pctDelta > 0.1 || volumeDeltaRatio > 0.05) {
        changed += 1;
      }
    }

    return changed;
  }

  private publish(payload: TopCoinsStaticSnapshotFile | null, endpoint: string, lastFetchOk: boolean, lastError: string | null = null) {
    const fetchedAt = Date.now();
    const items = payload?.coins.slice(0, this.limit) ?? [];
    const hashChanged = !!payload && payload.hash !== this.lastSeenHash;
    const changedCount = hashChanged ? this.computeChangedCount(items, this.lastSnapshot?.items ?? null) : 0;
    if (payload) {
      this.lastGoodPayload = payload;
      this.lastAsOf = Date.parse(payload.asOf);
      this.lastSeenHash = payload.hash;
      memory = { key: this.storageKey, file: payload };
    }
    if (lastFetchOk) this.lastSuccessAt = fetchedAt;

    const topGainer = topBy(items, (item) => item.priceChangePercent) ?? items[0] ?? null;
    const topLoser = topBy(items, (item) => -item.priceChangePercent) ?? items[0] ?? null;
    const topVolume = topBy(items, (item) => item.quoteVolume) ?? items[0] ?? null;

    let positive = 0;
    let negative = 0;
    for (const item of items) {
      if (item.priceChangePercent > 0) positive += 1;
      if (item.priceChangePercent < 0) negative += 1;
    }

    this.sessionMaxQuoteVolume = Math.max(
      this.sessionMaxQuoteVolume,
      ...items.map((item) => item.quoteVolume)
    );
    this.sessionMaxAbsPct = Math.max(this.sessionMaxAbsPct, ...items.map((item) => Math.abs(item.priceChangePercent)));

    const nextUpdateAt = fetchedAt + this.pollMs;
    const breadthBase = Math.max(items.length, 1);
    const breadth = (positive - negative) / breadthBase;

    this.emit({
      kind: 'top-coins-snapshot',
      asOf: this.lastAsOf,
      asOfIso: this.lastAsOf ? new Date(this.lastAsOf).toISOString() : '',
      hash: this.lastSeenHash,
      hashChanged,
      ttlMs: this.pollMs,
      items,
      stats: {
        topGainer: {
          symbol: topGainer?.symbol ?? 'N/A',
          pct: topGainer?.priceChangePercent ?? 0
        },
        topLoser: {
          symbol: topLoser?.symbol ?? 'N/A',
          pct: topLoser?.priceChangePercent ?? 0
        },
        topVolume: {
          symbol: topVolume?.symbol ?? 'N/A',
          quoteVolume: topVolume?.quoteVolume ?? 0
        },
        sessionMaxQuoteVolume: this.sessionMaxQuoteVolume,
        sessionMaxAbsPct: this.sessionMaxAbsPct,
        marketBreadth: {
          positive,
          negative
        },
        breadth
      },
      debug: {
        symbols: items.length,
        fetchedAt,
        lastFetchAt: this.lastFetchAt,
        lastSuccessAt: this.lastSuccessAt,
        lastAsOf: this.lastAsOf,
        lastHash: this.lastSeenHash,
        hashChanged,
        changedCount,
        refreshAgeSec: this.lastAsOf > 0 ? Math.max(0, (fetchedAt - this.lastAsOf) / 1000) : 0,
        pollMs: this.pollMs,
        nextUpdateAt,
        endpoint,
        lastError,
        lastFetchOk,
        logosMissing: payload?.logosMissing ?? 0,
        logosAttempted: payload?.logosAttempted ?? items.length,
        logosDownloaded: payload?.logosDownloaded ?? 0
      }
    });
  }

  private pollNow = () => {
    if (!this.started || this.activeAbort) return;
    const controller = new AbortController();
    this.activeAbort = controller;
    this.lastFetchAt = Date.now();
    void this.refresh(controller.signal).catch(error => {
      if (!controller.signal.aborted) this.publish(this.lastGoodPayload, 'local-cache', false, String(error));
    }).finally(() => {
      if (this.activeAbort === controller) this.activeAbort = null;
    });
  };

  private async readSaved(signal: AbortSignal, previous?: string | null) {
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (raw && raw !== previous) {
        const saved = await validateSnapshot(JSON.parse(raw));
        if (!signal.aborted && Date.parse(saved.asOf) > this.lastAsOf) this.publish(saved, 'local-cache', false);
      }
      return raw;
    } catch {
      // Storage may be blocked or contain data from a previous build.
      return null;
    }
  }

  private async refresh(signal: AbortSignal) {
    const initial = await this.readSaved(signal);
    if (signal.aborted) return;
    const minute = Math.floor(Date.now() / 60_000);
    const slot = (offset: number) => resolveRawSlotEndpoint(this.rawEndpoint, positiveModulo(minute - offset, RAW_SLOT_COUNT));
    const errors: string[] = [];
    const fetchBatch = async (endpoints: string[]) => {
      const batch = new AbortController();
      const cancel = () => batch.abort();
      signal.addEventListener('abort', cancel);
      const timeout = window.setTimeout(cancel, 5000);
      try {
        const results = await Promise.all([...new Set(endpoints.filter(Boolean))].map(async endpoint => {
          try {
            const url = new URL(endpoint, window.location.origin);
            url.searchParams.set('t', String(minute));
            const response = await fetch(url.toString(), { cache: 'no-store', signal: batch.signal });
            if (!response.ok) throw new Error('HTTP ' + response.status);
            const payload = await validateSnapshot(await response.json());
            return { endpoint, payload, time: Date.parse(payload.asOf) };
          } catch (error) {
            errors.push(endpoint + ' ' + String(error));
            return null;
          }
        }));
        return results.filter((r): r is NonNullable<typeof r> => !!r);
      } finally {
        window.clearTimeout(timeout);
        signal.removeEventListener('abort', cancel);
      }
    };

    // Two batches of at most five seconds each. Compare by exchange time, never by response order.
    const candidates = await fetchBatch(this.rawEndpoint ? [slot(0), slot(1), this.rawEndpoint] : [this.pagesEndpoint]);
    if (signal.aborted) return;
    if (this.rawEndpoint && !candidates.some(c => c.time >= Math.max(this.lastAsOf, Date.now() - MARKET_DELAY_MS))) {
      const fallback = Array.from({ length: RAW_SLOT_LOOKBACK - 1 }, (_, i) => slot(i + 2));
      candidates.push(...await fetchBatch([...fallback, this.pagesEndpoint]));
    }
    if (signal.aborted) return;
    // A faster tab may have persisted a newer result while this poll was in flight.
    const observed = await this.readSaved(signal, initial);
    if (signal.aborted) return;
    const best = candidates.sort((a, b) => b.time - a.time)[0];
    if (!best || best.time < this.lastAsOf) {
      this.publish(this.lastGoodPayload, 'local-cache', false, best ? 'Older snapshot ignored' : errors.join(' | '));
      return;
    }
    const advanced = best.time > this.lastAsOf;
    this.publish(best.payload, best.endpoint, true);
    if (advanced) {
      try {
        if (window.localStorage.getItem(this.storageKey) === observed) {
          window.localStorage.setItem(this.storageKey, JSON.stringify(best.payload));
        }
      } catch { /* The in-memory copy remains usable. */ }
    }
  }
}
