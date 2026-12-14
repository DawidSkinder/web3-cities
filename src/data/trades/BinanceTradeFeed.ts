import type { FeedHandlers, FeedStatusEvent, NormalizedTrade, TradeFeed } from './types';

const PAGE_SIZE = 1000;
const MAX_PENDING = 10 * PAGE_SIZE;
const CHECK_SILENCE_MS = 15_000;
const REQUEST_BUDGET_MS = 8000;

// The socket and REST must use the same identity. A raw trade can be only
// part of an aggregate, so subtracting overlapping raw IDs loses precision.
type AggregateTrade = NormalizedTrade & { rawTradeIdStart: number; rawTradeIdEnd: number };

function normalize(input: unknown, transport: 'rest' | 'ws', symbol: string): AggregateTrade | null {
  if (!input || typeof input !== 'object') return null;
  const row = input as Record<string, unknown>;
  if (transport === 'ws' && (row.s !== symbol || row.e !== 'aggTrade')) return null;
  const { a, f, l, T, m, p, q } = row;
  if (typeof a !== 'number' || typeof f !== 'number' || typeof l !== 'number' || typeof T !== 'number' ||
      ![a, f, l, T].every(Number.isSafeInteger) || a < 0 || f < 0 || l < f || T <= 0 ||
      typeof m !== 'boolean' || typeof p !== 'string' || typeof q !== 'string' ||
      !(+p > 0 && +q > 0 && Number.isFinite(+p * +q))) return null;
  const side = m ? 'sell' : 'buy';
  return {
    id: a, idKind: 'aggTrade', timestamp: T, price: +p, quantity: +q, isBuyerMaker: m,
    aggressorSide: side, side, source: 'binance', transport, rawTradeIdStart: f, rawTradeIdEnd: l
  };
}

export class BinanceTradeFeed implements TradeFeed {
  readonly source = 'binance' as const;
  private readonly symbol: string;
  private ws: WebSocket | null = null;
  private handlers: FeedHandlers | null = null;
  private timer?: number;
  private request?: AbortController;
  private attempt = 0;
  private state?: FeedStatusEvent['state'];
  private last: AggregateTrade | null = null;
  private openedAt = 0;
  private lastActivity = 0;
  private quiet = false;
  private pending = new Map<number, AggregateTrade>();

  constructor({ symbol }: { symbol: string }) {
    this.symbol = symbol.trim().toUpperCase();
  }

  start(handlers: FeedHandlers) {
    this.stop();
    this.handlers = handlers;
    this.state = undefined;
    this.attempt = 0;
    this.openedAt = 0;
    this.last = null;
    this.quiet = false;
    this.connect();
    window.addEventListener('online', this.onReturn);
    window.addEventListener('pageshow', this.onReturn);
    document.addEventListener('visibilitychange', this.onReturn);
  }

  stop() {
    this.handlers = null;
    this.release();
    this.pending.clear();
    window.removeEventListener('online', this.onReturn);
    window.removeEventListener('pageshow', this.onReturn);
    document.removeEventListener('visibilitychange', this.onReturn);
  }

  private status(state: FeedStatusEvent['state'], reason?: string) {
    if (state === this.state && !reason) return;
    this.state = state;
    this.handlers?.onStatus?.({ source: this.source, state, timestamp: Date.now(), reason });
  }

  private release() {
    window.clearTimeout(this.timer);
    this.request?.abort();
    this.request = undefined;
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      ws.onopen = ws.onclose = ws.onmessage = ws.onerror = null;
      ws.close();
    }
  }

  private reconnect = () => {
    this.release();
    if (!this.handlers) return;
    this.status('reconnecting');
    const delay = Math.min(30_000, 1000 * 2 ** Math.min(this.attempt++, 5));
    this.timer = window.setTimeout(() => this.connect(), delay + Math.random() * 500);
  };

  private connect() {
    this.status(this.openedAt || this.attempt ? 'reconnecting' : 'connecting');
    let socket: WebSocket;
    try {
      socket = new WebSocket(`wss://stream.binance.com:9443/ws/${this.symbol.toLowerCase()}@aggTrade`);
    } catch {
      this.reconnect();
      return;
    }
    this.ws = socket;
    this.timer = window.setTimeout(this.reconnect, 10_000);
    socket.onclose = socket.onerror = this.reconnect;
    socket.onopen = () => {
      window.clearTimeout(this.timer);
      this.lastActivity = Date.now();
      if (this.openedAt) {
        void this.check(true);
      } else {
        this.openedAt = this.lastActivity;
        this.status('connected');
        this.scheduleCheck();
      }
    };
    socket.onmessage = ({ data }) => {
      let trade: AggregateTrade | null;
      try { trade = normalize(JSON.parse(data), 'ws', this.symbol); }
      catch { trade = null; }
      if (!trade) return;
      this.lastActivity = Date.now();
      this.attempt = 0;
      if (this.quiet && !this.request) {
        this.quiet = false;
        window.clearTimeout(this.timer);
        this.scheduleCheck();
      }
      if (this.last && trade.id <= this.last.id) {
        this.handlers?.onDuplicate?.(trade);
        return;
      }
      if (this.request || (this.last && trade.id !== this.last.id + 1)) {
        if (this.pending.size >= MAX_PENDING) {
          this.pending.clear();
          this.reconnect();
          return;
        }
        this.pending.set(trade.id, trade);
        if (!this.request) void this.check(true);
        return;
      }
      this.deliver(trade);
      this.status('connected');
    };
  }

  private deliver(trade: AggregateTrade) {
    if (this.last && trade.rawTradeIdStart <= this.last.rawTradeIdEnd) {
      this.status('gap', 'Overlapping raw trades');
      return;
    }
    if (this.last && (trade.id !== this.last.id + 1 || trade.rawTradeIdStart !== this.last.rawTradeIdEnd + 1)) {
      this.status('gap', 'Missing trade IDs');
    }
    this.last = trade;
    this.handlers?.onTrade(trade);
  }

  private onReturn = () => {
    if (document.hidden || !this.handlers || this.request) return;
    if (!this.ws) {
      window.clearTimeout(this.timer);
      this.connect();
    } else if (this.ws.readyState === WebSocket.OPEN && Date.now() - this.lastActivity >= CHECK_SILENCE_MS) {
      void this.check(false);
    }
  };

  private scheduleCheck() {
    // One timer per stream. Verify the idle period without closing a quiet pair.
    const delay = this.quiet ? CHECK_SILENCE_MS : 6000;
    this.timer = window.setTimeout(() => {
      if (Date.now() - this.lastActivity < delay) this.scheduleCheck();
      else void this.check(false);
    }, delay);
  }

  private async check(recovering: boolean, retry = true) {
    window.clearTimeout(this.timer);
    const controller = new AbortController();
    this.request = controller;
    const deadline = window.setTimeout(() => controller.abort(), REQUEST_BUDGET_MS);
    this.timer = deadline;
    const since = Date.now();
    if (recovering) this.status('recovering');
    const rows = new Map<number, AggregateTrade>();
    let cursor = this.last ? this.last.id + 1 : null;
    let complete = false;
    try {
      for (let page = 0; page < MAX_PENDING / PAGE_SIZE; page++) {
        const query = cursor == null ? 'startTime=' + this.openedAt : 'fromId=' + cursor;
        const response = await fetch(
          `https://api.binance.com/api/v3/aggTrades?symbol=${this.symbol}&${query}&limit=${PAGE_SIZE}`,
          { signal: controller.signal, cache: 'no-store' }
        );
        if (!response.ok) throw new Error('Binance HTTP ' + response.status);
        const data = await response.json();
        if (controller.signal.aborted || !Array.isArray(data)) throw new Error('Recovery interrupted');
        for (const row of data) {
          const trade = normalize(row, 'rest', this.symbol);
          if (!trade) throw new Error('Invalid trade');
          if (this.last && trade.id <= this.last.id) continue;
          rows.set(trade.id, trade);
          cursor = Math.max(cursor ?? 0, trade.id + 1);
        }
        if (data.length < PAGE_SIZE) { complete = true; break; }
      }
    } catch {
      // A contiguous socket tail can still prove coverage if REST is down.
    } finally {
      window.clearTimeout(deadline);
    }
    if (this.request !== controller) return;
    this.request = undefined;
    this.quiet = !rows.size && !this.pending.size;
    const missedOnSocket = !recovering && !this.pending.size &&
      [...rows.values()].some(trade => trade.timestamp < since - 2000);
    for (const [id, trade] of this.pending) {
      if (rows.has(id)) this.handlers?.onDuplicate?.(trade);
      rows.set(id, trade);
    }
    const hasTail = this.pending.size > 0;
    const ordered = [...rows.values()].sort((a, b) => a.id - b.id);
    // REST replication can briefly trail the live stream. Retry a real hole once
    // while continuing to buffer new frames. No unfinished window is released.
    const previous = this.last?.id;
    const hole = previous != null && ordered.some((trade, i) =>
      trade.id !== (i ? ordered[i - 1].id : previous) + 1);
    if (retry && hasTail && hole && rows.size < MAX_PENDING) {
      this.pending = rows;
      this.status('recovering');
      this.request = controller;
      this.timer = window.setTimeout(() => { void this.check(true, false); }, 1000);
      return;
    }
    this.pending.clear();
    if (!complete && !hasTail && rows.size < MAX_PENDING) {
      this.status('recovering', 'Awaiting trade confirmation');
      // Keep listening. A live trade can prove continuity on its own.
      if (rows.size) this.reconnect();
      else {
        this.lastActivity = Date.now();
        this.scheduleCheck();
      }
      return;
    }
    for (const trade of ordered) {
      this.deliver(trade);
    }
    if (!complete && !hasTail) {
      // Continue from the committed cursor on another connection within a new budget.
      this.reconnect();
      return;
    }
    if (complete) this.handlers?.onConfirmedThrough?.(since - 2000);
    this.attempt = 0;
    this.lastActivity = Date.now();
    if (missedOnSocket) {
      this.reconnect();
      return;
    }
    this.status('connected');
    this.scheduleCheck();
  }
}
