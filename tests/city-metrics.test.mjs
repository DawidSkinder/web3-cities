import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadTypescript } from './load-typescript.mjs';

const { deriveBtcCityMetrics, deriveMarketCityMetrics } = loadTypescript('src/ui/cityMetrics.ts');
const { CRYPTO_CITY_PRESETS } = loadTypescript('src/data/cryptoCity/presets.ts');
const preset = CRYPTO_CITY_PRESETS.btc;
const nowMs = 200_000;
const event = (age, value) => ({ windowEnd: nowMs - age, emittedAt: nowMs, metrics: { buyNotionalQuote: value } });

const feed = { source: 'binance', state: 'connected', timestamp: 0 };
function windows(values) {
  return values.map((value, i) => {
    const age = (values.length - i - 1) * 3000;
    return { ...event(age, value), windowStart: nowMs - age - 3000, source: 'binance' };
  });
}
const panelFor = (events, status = feed) => deriveBtcCityMetrics({ events, feed: status, towers: [], preset, nowMs });

test('20 completed buckets reconcile with the minute total, counting each boundary once', () => {
  const events = windows([999999, 150000, ...Array(18).fill(0), 50000, 40000, 20000,
    ...Array(15).fill(0), -200, 40000, 200000]);
  const panel = panelFor(events);
  assert.equal(panel.buckets.length, 20);
  assert.equal(panel.buckets[0], 40000);
  assert.equal(panel.buckets[1], 20000);
  assert.equal(panel.buckets[19], 200000);
  assert.equal(panel.buckets.reduce((a, b) => a + b), 300000);
  assert.equal(panel.flow, '$300.00K');
  assert.equal(panel.trend, 'Up');
  assert.equal(panel.change, '50%');
});

test('constant flow never spikes during warmup or after a connection gap', () => {
  const events = windows(Array(40).fill(30000));
  for (const n of [1, 20, 30, 39]) {
    const panel = panelFor(events.slice(-n));
    assert.equal(panel.trend, 'Gathering data');
    assert.equal(panel.change, '');
    assert.equal(panel.buckets.reduce((a, b) => a + b), Math.min(n, 20) * 30000);
  }
  assert.equal(panelFor(events).trend, 'Flat');
  assert.equal(panelFor(events.filter((_, i) => i !== 12)).trend, 'Gathering data');
  assert.equal(panelFor(events, { ...feed, timestamp: nowMs - 119999 }).trend, 'Gathering data');
  assert.equal(panelFor(events, { ...feed, state: 'disconnected' }).trend, 'Gathering data');
  assert.match(panelFor(events, { ...feed, state: 'reconnecting' }).microcopy, /Reconnecting/);
  const mock = panelFor(events, { source: 'mock', state: 'mock-running', timestamp: 0 });
  assert.match(mock.microcopy, /Simulated/);
  assert.equal(mock.trend, 'Gathering data');
  assert.match(panelFor(events).microcopy, /Live Bitcoin/);
  assert.match(panelFor([]).microcopy, /Waiting for a trade/);
  assert.match(panelFor([], null).microcopy, /Connecting/);
});

test('a verified empty minute, a quiet pair and a true surge are distinct', () => {
  const values = Array(40).fill(0);
  assert.equal(panelFor(windows(values)).trend, 'Flat');
  values[39] = 100000;
  assert.equal(panelFor(windows(values)).trend, 'New activity');
  values[1] = 100;
  assert.equal(panelFor(windows(values)).change, '>999%');
});

test('each asset keeps its unit, record, total and recent buys when the record is older', () => {
  const towers = [{ usdNotional: 287020, btcVolume: 6.024 },
    ...Array.from({ length: 10 }, (_, i) => ({ usdNotional: (i + 1) * 1000, btcVolume: 0.1 }))];
  for (const preset of Object.values(CRYPTO_CITY_PRESETS)) {
    const panel = deriveBtcCityMetrics({ towers, preset, nowMs, feed, events: windows([100000, ...Array(39).fill(0)]) });
    assert.equal(panel.total, '$342.02K');
    assert.equal(panel.largest, '$287.02K');
    assert.equal(panel.amount, '6.024 ' + preset.assetTicker);
    assert.equal(panel.accent, preset.theme.primary);
    assert.deepEqual([...panel.skyline], [287020, 10000, 9000, 8000, 7000, 6000, 5000, 4000, 3000]);
    assert.equal(panel.trend, 'Down');
    assert.equal(panel.change, '100%');
  }
});

test('waiting and flat states do not invent bars or buildings', () => {
  const empty = deriveBtcCityMetrics({ towers: [], events: [], preset, nowMs });
  assert.equal(empty.trend, 'Gathering data');
  assert.equal(empty.total, '$0');
  assert.equal(empty.change, '');
  assert.equal(empty.skyline.length, 0);
  assert.ok(empty.buckets.every(n => n === 0));
  assert.equal(deriveMarketCityMetrics(null).market, null);
  const withoutEnd = { emittedAt: nowMs - 100, metrics: { buyNotionalQuote: 12000 } };
  const small = deriveBtcCityMetrics({ events: [withoutEnd], towers: [], preset, nowMs });
  assert.equal(small.trend, 'Gathering data');
  assert.equal(small.buckets[19], 12000);
});

test('Market breadth excludes neutral coins and volume ranks never reorder the source', () => {
  const items = Object.freeze([
    { symbol: 'AAAUSDT', priceChangePercent: -4, rankByQuoteVolume: 2, quoteVolume: 200000 },
    { symbol: 'BBBUSDT', priceChangePercent: 0, rankByQuoteVolume: 1, quoteVolume: 2100000 },
    { symbol: 'CCCUSDT', priceChangePercent: 13, rankByQuoteVolume: 3, quoteVolume: 50000 }
  ]);
  const { market, skyline } = deriveMarketCityMetrics({ items });
  assert.equal(market.positive, 1);
  assert.equal(market.negative, 1);
  assert.equal(market.volume.symbol, 'BBBUSDT');
  assert.equal(market.volume.value, '$2.10M');
  assert.equal(market.gainer.value, '+13.00%');
  assert.equal(market.loser.value, '-4.00%');
  assert.deepEqual([...skyline], [2100000, 200000, 50000]);
});

test('the first committed tower, a park slot, a new record and a fresh city keep distinct totals', () => {
  const towers = [];
  const metrics = () => deriveBtcCityMetrics({ towers, preset, events: windows([4800]), feed, nowMs });
  assert.equal(metrics().flow, '$4.80K');
  towers.push({ sequence: 1, usdNotional: 14560, btcVolume: 0.1 });
  const first = metrics();
  assert.equal(first.total, '$14.56K');
  assert.equal(first.largest, first.total);
  assert.deepEqual([...first.skylineIds], [1]);
  towers.push({ sequence: 3, usdNotional: 20200, btcVolume: 0.15 });
  assert.deepEqual([...metrics().skylineIds], [3, 1]);
  assert.equal(metrics().total, '$34.76K');
  assert.equal(metrics().flow, first.flow);
  const next = deriveBtcCityMetrics({ towers: [], events: [], preset: CRYPTO_CITY_PRESETS.eth, nowMs });
  assert.deepEqual([...next.skylineIds], []);
  assert.equal(next.total, '$0');
});

test('a reconnect cannot advertise old windows as live and a complete simulated session can trend', () => {
  const events = windows(Array(40).fill(1000));
  assert.match(panelFor(events, { ...feed, timestamp: nowMs }).microcopy, /Reconnecting/);
  const replay = events.map(e => ({ ...e, source: 'mock' }));
  const panel = panelFor(replay, { state: 'mock-running', timestamp: 0, source: 'mock' });
  assert.equal(panel.trend, 'Flat');
  assert.match(panel.microcopy, /Simulated/);
});

test('Market labels use the snapshot time and only highlight assets in the volume illustration', () => {
  const items = Array.from({ length: 10 }, (_, i) => ({
    symbol: 'TOKEN' + i, priceChangePercent: i + 1, quoteVolume: 100 + i, rankByQuoteVolume: 10 - i
  }));
  for (const sign of [-1, 1]) {
    const panel = deriveMarketCityMetrics({
      asOfIso: '2026-10-22T08:58:07.388Z',
      items: items.map(item => ({ ...item, priceChangePercent: sign * item.priceChangePercent }))
    });
    assert.equal(panel.microcopy, 'Market snapshot · 2026-10-22 08:58 UTC');
    assert.equal(panel.market.positive, sign > 0 ? 10 : 0);
    assert.equal(panel.market.negative, sign < 0 ? 10 : 0);
    assert.equal(panel.skylineIds.indexOf('TOKEN0'), -1);
    assert.equal(panel.skylineIds.length, 9);
    panel.skylineIds.forEach((id, i) => assert.equal(items.find(t => t.symbol === id).quoteVolume, panel.skyline[i]));
  }
});

test('small markets reflect relative changes and mark unverified intervals', () => {
  const events = windows([...Array(20).fill(100), ...Array(20).fill(10)]);
  assert.equal(panelFor(events).trend, 'Down');
  assert.equal(panelFor(events).change, '90%');
  const gap = panelFor(events, { ...feed, incomplete: true, timestamp: nowMs - 9000 });
  assert.match(gap.microcopy, /incomplete/);
  assert.equal(gap.flow, '—');
  assert.equal(gap.trend, 'Gathering data');
});

test('the session value remains independent of visible lots and includes small real trades exactly', () => {
  const panel = deriveBtcCityMetrics({ towers: [{ usdNotional: 0.25, btcVolume: 1, sequence: 500 }],
    sessionTotal: 89.25, events: [], preset, nowMs });
  assert.equal(panel.total, '$89.25');
  assert.equal(panel.largest, '$0.25');
});
