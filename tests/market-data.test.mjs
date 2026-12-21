import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, unlink, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildSnapshot, publishFiles, refreshMarket } from '../scripts/generate-top-coins-snapshot.mjs';
import { fakeBrowser } from './fake-browser.mjs';
import { loadTypescript } from './load-typescript.mjs';

const now = 1_800_000_000_000;
const symbols = ['JUP', 'SYRUP', '币安人生', ...Array.from({ length: 147 }, (_, i) => 'TOKEN' + i)]
  .map(baseAsset => ({ baseAsset, quoteAsset: 'USDT', symbol: baseAsset + 'USDT', status: 'TRADING', isSpotTradingAllowed: true }));
const tickers = symbols.map(({ symbol }, i) => ({ symbol, quoteVolume: String(10000 - i), lastPrice: '10',
  highPrice: '12', lowPrice: '9', priceChangePercent: '2', closeTime: now - 1000, count: 100 }));
const fixture = buildSnapshot(tickers, { symbols }, new Set(['JUPUSDT.png']), now);
const at = offset => ({ ...fixture, asOf: new Date(now + offset).toISOString() });
const { deriveMarketCityMetrics } = loadTypescript('src/ui/cityMetrics.ts');
const { validateSnapshot } = loadTypescript('src/data/topCoins/validateSnapshot.ts', fakeBrowser(now));

test('rank real spot symbols, use local logos and preserve exchange time', async () => {
  const snapshot = await validateSnapshot(fixture);
  assert.deepEqual(snapshot.coins.slice(0, 3).map(row => row.base), ['JUP', 'SYRUP', '币安人生']);
  assert.equal(snapshot.coins[0].logoPath, '/data/logos/JUPUSDT.png');
  assert.equal(snapshot.coins[2].logoPath, null);
  assert.equal(Date.parse(snapshot.asOf), now - 1000);
  assert.throws(() => buildSnapshot(tickers, { symbols }, new Set(), now + 130000), /Stale/);
  for (const invalid of [{ closeTime: now - 700000 }, { lastPrice: 'abc' }, { quoteVolume: null }]) {
    assert.throws(() => buildSnapshot([{ ...tickers[0], ...invalid }, ...tickers.slice(1)], { symbols }, new Set(), now));
  }
  for (const invalid of [{ status: 'BREAK' }, { isSpotTradingAllowed: false }, { baseAsset: '../JUP' }]) {
    assert.throws(() => buildSnapshot(tickers, { symbols: [{ ...symbols[0], ...invalid }, ...symbols.slice(1)] }, new Set(), now));
  }
});

test('reject invalid ranks, timestamps, duplicates, unsafe icons, invalid numbers and mismatched hashes', async () => {
  for (const change of [
    f => { f.coins[1] = { ...f.coins[0], rankByQuoteVolume: 2 }; },
    f => { f.coins[2].rankByQuoteVolume = 1; }, f => { f.coins[1].quoteVolume = 'invalid'; },
    f => { f.coins[2].logoPath = '/data/logos/../unsafe.png'; }, f => { f.coins[1].lastPrice = 11; },
    f => { f.hash = 'deadbeef'; }, f => { f.coins.pop(); }, f => { f.asOf = at(86400000).asOf; }
  ]) {
    const file = structuredClone(fixture);
    change(file);
    await assert.rejects(validateSnapshot(file));
  }
  const actual = JSON.parse(await readFile('public/data/top-coins.json', 'utf8'));
  await validateSnapshot({ ...actual, asOf: fixture.asOf });
});

test('publication writes the same complete payload to both paths, refusing regressions', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'market-publish-'));
  try {
    const time = Date.now() - 3000;
    const file = { ...fixture, asOf: new Date(time).toISOString() };
    await publishFiles(file, dir);
    await assert.rejects(publishFiles({ ...file, asOf: new Date(time - 5000).toISOString() }, dir), /older/);
    const paths = await readdir(dir);
    assert.equal(paths.length, 2);
    for (const name of paths) assert.deepEqual(JSON.parse(await readFile(join(dir, name))), file);
  } finally {
    for (const name of await readdir(dir)) await unlink(join(dir, name));
    await rmdir(dir);
  }
});

function market(fetch, saved) {
  const b = fakeBrowser(now), events = [], calls = [];
  if (saved === 'denied') Object.defineProperty(b.window, 'localStorage', { get() { throw Error('denied'); } });
  else b.window.localStorage = { getItem: () => saved ? JSON.stringify(saved) : null, setItem: (_, s) => { saved = JSON.parse(s); } };
  const { TopCoinsDataEngine } = loadTypescript('src/data/topCoins/TopCoinsDataEngine.ts', {
    ...b, fetch: async (url, opts) => {
      calls.push(url);
      const data = await fetch(url, opts);
      return { ok: true, json: async () => data };
    }
  });
  const start = () => {
    const e = new TopCoinsDataEngine({ rawEndpoint: 'https://raw.githubusercontent.com/test/top-coins.json' });
    e.subscribe(event => events.push(event));
    e.start();
    return e;
  };
  return { ...b, start, engine: start(), events, calls, saved: () => saved,
    async until(condition) {
      for (let i = 0; i < 100 && !condition(); i++) await new Promise(resolve => setTimeout(resolve, 2));
      assert.ok(condition(), 'Expected poll result');
    } };
}

test('older Pages, unavailable raw, and total failure retain the last verified timestamp until recovery', async () => {
  let phase = 0;
  const m = market(url => {
    if (phase === 2) return at(110000);
    if (phase || url.includes('github')) throw Error('offline');
    return at(-86400000);
  }, at(-180000));
  await m.until(() => m.events.length === 2);
  assert.equal(m.saved().asOf, at(-180000).asOf);
  assert.equal(m.events.at(-1).debug.lastFetchOk, false);
  assert.match(deriveMarketCityMetrics(m.events.at(-1), now).microcopy, /Saved · Delayed/);
  phase++;
  await m.advance(60000);
  await m.until(() => m.events.length === 3);
  assert.equal(m.events.at(-1).asOfIso, at(-180000).asOf);
  phase++;
  await m.advance(60000);
  await m.until(() => m.events.length === 4);
  assert.equal(m.events.at(-1).asOfIso, at(110000).asOf);
  assert.equal(m.events.at(-1).debug.lastFetchOk, true);
  m.engine.stop();
  assert.equal(m.timers.size, 0);
});

test('denied storage, stale slots and mode changes cannot stop or rewind a newer verified result', async () => {
  let older = false;
  const m = market(url => older ? at(-900000) : url.includes('slot-') ? at(-91000) : at(-1000), 'denied');
  await m.until(() => m.events.length);
  assert.equal(m.events.at(-1).asOf, now - 1000);
  older = true;
  m.engine.stop();
  const next = m.start();
  await m.until(() => m.events.length === 3);
  assert.equal(m.events.at(-1).asOf, now - 1000);
  next.stop();
});

test('hung requests release the poll, show unavailable, and recover immediately on reconnect', async () => {
  let hang = true;
  const m = market((_, { signal }) => hang
    ? new Promise((_, reject) => signal.addEventListener('abort', () => reject(Error('timeout')))) : fixture);
  await m.advance(10100);
  assert.match(deriveMarketCityMetrics(m.events.at(-1)).microcopy, /unavailable/);
  hang = false;
  m.window.dispatchEvent(new Event('online'));
  await m.until(() => m.events.at(-1).debug.lastFetchOk);
  assert.match(deriveMarketCityMetrics(m.events.at(-1), now + 120000).microcopy, /Delayed/);
  m.engine.stop();
  assert.equal(m.timers.size, 0);
});

test('returning to an overdue tab refreshes once and stopping rejects late responses', async () => {
  const releases = [];
  let phase = 0;
  const m = market(() => phase ? new Promise(resolve => { releases.push(resolve); }) : fixture);
  await m.until(() => m.events.length === 1);
  phase++;
  const minute = [...m.timers.values()].find(t => t.at === now + 60000);
  minute.at += 90000; // Browser throttled the background interval.
  await m.advance(65000);
  m.document.dispatchEvent(new Event('visibilitychange'));
  m.window.dispatchEvent(new Event('pageshow'));
  await m.until(() => releases.length === 3);
  assert.equal(m.calls.length, 6);
  assert.notEqual(m.calls[0], m.calls[3]);
  m.engine.stop();
  for (const resolve of releases) resolve(at(64000));
  await m.flush();
  assert.equal(m.events.length, 1);
});

test('a slower poll preserves newer data saved by another tab during the request', async () => {
  const releases = [];
  const m = market(() => new Promise(resolve => releases.push(resolve)), at(-90000));
  await m.until(() => releases.length === 3);
  m.window.localStorage.setItem('top200:last-good-snapshot:v2', JSON.stringify(at(-1000)));
  for (const resolve of releases) resolve(at(-30000));
  await m.until(() => m.events.length === 3);
  assert.equal(m.events.at(-1).asOf, now - 1000);
  assert.equal(m.saved().asOf, at(-1000).asOf);
  m.engine.stop();
});

test('quiet pairs refresh in batches, rerank and check promoted rows without advancing the source clock', async () => {
  const extra = ['USDS', 'RLUSD'].map(baseAsset => ({ ...symbols[0], baseAsset, symbol: baseAsset + 'USDT' }));
  const rows = [...tickers, ...extra.map(({ symbol }) => ({ ...tickers[0], symbol, quoteVolume: '9000' }))];
  for (const i of [1, 2, 150]) rows[i] = { ...rows[i], closeTime: now - 900000 };
  const requests = [];
  const snapshot = await refreshMarket(rows, { symbols: [...symbols, ...extra] }, new Set(), async path => {
    const url = new URL(path, 'https://example.com');
    assert.equal(url.searchParams.get('windowSize'), '1d');
    const names = JSON.parse(url.searchParams.get('symbols'));
    requests.push(names);
    return names.map(symbol => ({ ...tickers[0], symbol, closeTime: now, quoteVolume: symbol === 'USDSUSDT' ? '11000' : '5' }));
  }, () => now);
  assert.deepEqual(requests, [['SYRUPUSDT', '币安人生USDT'], ['USDSUSDT']]);
  assert.equal(snapshot.asOf, fixture.asOf);
  assert.equal((await validateSnapshot(snapshot)).coins[0].base, 'USDS');
  assert.equal(snapshot.coins.length, 150);
});

test('refresh cannot mask an old batch, partial or malformed replacement, or a request that took too long', async () => {
  const repair = (rows, fn, clock = () => now) => refreshMarket(rows, { symbols }, new Set(), fn, clock);
  const quiet = tickers.map((row, i) => i < 2 ? { ...row, closeTime: now - 700000 } : row);
  const unexpected = () => assert.fail('Unexpected fetch');
  assert.equal((await repair(tickers, unexpected)).hash, fixture.hash);
  await assert.rejects(repair(quiet, unexpected, () => now + 130000), /Stale Binance batch/);
  await assert.rejects(repair(tickers.map((r, i) => i < 21 ? { ...r, closeTime: now - 700000 } : r), unexpected), /Too many/);
  for (const response of [[], [tickers[0]], [tickers[0], tickers[0]], [tickers[0], tickers[3]],
    [tickers[0], quiet[1]], [tickers[0], { ...tickers[1], quoteVolume: 'bad' }],
    [tickers[0], { ...tickers[1], closeTime: now + 70000 }]]) {
    await assert.rejects(repair(quiet, async () => response), /ticker/);
  }
  let elapsed = 0;
  await assert.rejects(repair(quiet, async () => {
    elapsed = 130000;
    return tickers.slice(0, 2).map(row => ({ ...row, closeTime: now + elapsed }));
  }, () => now + elapsed), /Stale Binance batch/);
});
