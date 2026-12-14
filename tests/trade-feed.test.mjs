import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadTypescript } from './load-typescript.mjs';
import { fakeBrowser } from './fake-browser.mjs';

const rows = JSON.parse(fs.readFileSync('tests/fixtures/lunc-agg-trades.json', 'utf8'));
const presets = loadTypescript('src/data/cryptoCity/presets.ts').CRYPTO_CITY_PRESETS;
const ok = data => ({ ok: true, json: async () => data });
function run({ preset = presets.lunc, fetch = async () => ok([]), demo = false } = {}) {
  const browser = fakeBrowser(rows[0].T - 50);
  const sockets = [], events = [], statuses = [], requests = [];
  class Socket {
    constructor(url) { this.url = url; sockets.push(this); }
    send(row) { this.onmessage({ data: JSON.stringify({ ...row, s: preset.binanceSymbol, e: 'aggTrade' }) }); }
    close() { this.closed = true; this.onclose?.(); }
  }
  browser.window.location.search = demo ? '?feed=mock' : '';
  const { CryptoSpotCityDataEngine } = loadTypescript('src/data/trades/CryptoSpotCityDataEngine.ts', {
    ...browser, WebSocket: Socket, fetch: (url, opts) => { requests.push(url); return fetch(url, opts); },
    importMetaEnv: { VITE_TRADE_FEED_MODE: 'mock' }
  });
  const engine = new CryptoSpotCityDataEngine({ preset, ...preset.engine,
    logWindows: false, onFeedStatus: e => statuses.push(e) });
  engine.subscribe(event => events.push(event));
  engine.start();
  sockets[0]?.onopen();
  return { ...browser, sockets, events, statuses, requests, stop: () => engine.stop() };
}

test('all six real feeds stay connected through three minutes of silence, simulation is opt-in', async () => {
  for (const preset of Object.values(presets)) {
    const b = run({ preset });
    await b.advance(180000);
    assert.equal(b.sockets.length, 1);
    assert.equal(b.sockets[0].closed, undefined);
    assert.equal(b.statuses.at(-1).state, 'connected');
    assert.ok(b.requests.length > 0 && b.requests.length < 15);
    assert.equal(b.events.length, 0);
    b.stop();
    assert.equal(b.timers.size, 0);
  }
  const b = run({ demo: true });
  assert.equal(b.statuses.at(-1).state, 'mock-running');
  assert.equal(b.sockets.length, 0);
  b.stop();
});

test('one buy followed by silence closes its block and eventually leaves the minute', async () => {
  const b = run();
  b.sockets[0].send(rows[0]);
  await b.advance(14000);
  assert.equal(b.events[0].metrics.tradeCount, 2);
  assert.equal(b.events[0].metrics.buyNotionalQuote.toFixed(8), '7.34839690');
  await b.advance(75000);
  assert.ok(b.events.slice(-20).every(e => !e.hasTrades));
  assert.equal(b.sockets.length, 1);
  b.stop();
});

test('LUNC reconnect buffers newer frames and reconciles REST overlap down to the last 2 ms', async () => {
  let resolve;
  const b = run({ fetch: () => new Promise(r => { resolve = r; }) });
  b.sockets[0].send(rows[0]);
  b.sockets[0].close();
  await b.advance(3000);
  b.sockets.at(-1).onopen();
  b.sockets.at(-1).send(rows[3]);
  b.sockets.at(-1).send(rows[2]);
  assert.match(b.requests[0], /fromId=111013319/);
  assert.equal(b.events.length, 0);
  resolve(ok([rows[0], rows[1], rows[2], rows[2]]));
  await b.advance(500);
  const blocks = b.events.filter(e => e.hasTrades);
  assert.equal(blocks.length, 2);
  assert.equal(blocks[1].metrics.tradeCount, 6);
  assert.equal(blocks[1].metrics.buyNotionalQuote.toFixed(8), '28.36508118');
  assert.equal(blocks.reduce((sum, e) => sum + e.metrics.buyNotionalQuote, 0).toFixed(8), '35.71347808');
  assert.equal(b.statuses.at(-1).incomplete, false);
  b.stop();
});

test('a second disconnect cancels recovery and ignores the superseded response', async () => {
  const pending = [];
  const b = run({ fetch: (_, opts) => new Promise(resolve => pending.push({ resolve, ...opts })) });
  b.sockets[0].send(rows[0]);
  for (let i = 0; i < 2; i++) {
    b.sockets.at(-1).close();
    await b.advance(3000);
    b.sockets.at(-1).onopen();
  }
  assert.equal(pending.length, 2);
  assert.ok(pending[0].signal.aborted);
  pending[1].resolve(ok(rows.slice(1)));
  pending[0].resolve(ok([{ ...rows[1], q: '90000000' }]));
  await b.advance(500);
  assert.equal(b.events.filter(e => e.hasTrades).at(-1).metrics.buyNotionalQuote.toFixed(8), '28.36508118');
  b.stop();
});

test('an unfillable jump stays explicit and a partially overlapping raw range never double counts', async () => {
  const b = run();
  b.sockets[0].send(rows[0]);
  b.sockets[0].send({ ...rows[1], f: rows[0].l });
  b.sockets[0].send(rows[2]);
  await b.advance(1300);
  assert.equal(b.statuses.at(-1).incomplete, true);
  b.sockets[0].send(rows[3]);
  await b.advance(300);
  assert.equal(b.events.filter(e => e.hasTrades).at(-1).metrics.buyNotionalQuote.toFixed(8), '15.30805668');
  b.stop();
});

test('40k equal-time trades and duplicates use a single cursor and a constant number of timers', async () => {
  const b = run();
  for (let i = 0; i < 40000; i++) {
    const trade = { ...rows[0], a: i, f: i, l: i, q: '1', p: '1' };
    b.sockets[0].send(trade);
    b.sockets[0].send(trade);
  }
  assert.equal(b.timers.size, 2);
  await b.advance(14000);
  assert.equal(b.events[0].metrics.buyNotionalQuote, 40000);
  assert.equal(b.events[0].metrics.integrity.dedupDroppedWindow, 40000);
  b.stop();
});

test('a late REST replica gets a second chance before buffered live trades close the window', async () => {
  const group = [10, 100, 20, 1].map((value, i) => ({
    ...rows[0], a: i, f: i, l: i, p: '1', q: String(value), T: rows[0].T + (i === 3 ? 3000 : 0)
  }));
  let calls = 0;
  const b = run({ fetch: () => ok(++calls === 1 ? [] : group.slice(1, 3)) });
  b.sockets[0].send(group[0]);
  b.sockets[0].send(group[2]);
  await b.advance(500);
  b.sockets[0].send(group[3]);
  assert.equal(b.events.length, 0);
  await b.advance(1000);
  assert.equal(b.events[0].metrics.buyNotionalQuote, 130);
  assert.equal(b.statuses.at(-1).incomplete, false);
  assert.equal(calls, 2);
  b.stop();
});

test('a stalled REST probe times out and releases a contiguous stream without manufacturing trades', async () => {
  const b = run({ fetch: (_, { signal }) => new Promise((_, reject) =>
    signal.addEventListener('abort', () => reject(Error('aborted')))) });
  b.sockets[0].send(rows[0]);
  await b.advance(15000);
  assert.equal(b.events.length, 0);
  assert.equal(b.statuses.at(-1).state, 'recovering');
  b.sockets[0].send(rows[1]);
  await b.advance(300);
  assert.equal(b.events[0].metrics.buyNotionalQuote.toFixed(8), '7.34839690');
  assert.equal(b.statuses.at(-1).state, 'connected');
  b.stop();
});

test('a suspended tab catches up in bounded batches without walking through a day of empty slots', async () => {
  const b = run();
  b.sockets[0].send(rows[0]);
  b.sockets[0].send({ ...rows[1], T: rows[0].T + 86400000 });
  await b.advance(250);
  assert.equal(b.events.length, 24);
  await b.advance(500);
  assert.equal(b.events.length, 41);
  assert.equal(b.events.filter(e => e.hasTrades).length, 1);
  b.stop();
});
