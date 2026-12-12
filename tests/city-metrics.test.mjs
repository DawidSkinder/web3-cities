import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadTypescript } from './load-typescript.mjs';

const { deriveBtcCityMetrics, deriveMarketCityMetrics } = loadTypescript('src/ui/cityMetrics.ts');
const { CRYPTO_CITY_PRESETS } = loadTypescript('src/data/cryptoCity/presets.ts');
const preset = CRYPTO_CITY_PRESETS.btc;
const nowMs = 200_000;
const event = (age, value) => ({ windowEnd: nowMs - age, emittedAt: nowMs, metrics: { buyNotionalQuote: value } });

test('the 20 three-second bars reconcile with the minute total and exclude the previous minute', () => {
  const events = [
    event(120001, 999999), event(120000, 150000), event(60001, 50000),
    event(60000, 30000), event(57001, 10000), event(57000, 20000),
    event(3000, 40000), event(0, 200000), event(-1, 10000), event(200, -200)
  ];
  const panel = deriveBtcCityMetrics({ events, towers: [], preset, nowMs });
  assert.equal(panel.buckets.length, 20);
  assert.equal(panel.buckets[0], 40000);
  assert.equal(panel.buckets[1], 20000);
  assert.equal(panel.buckets[19], 240000);
  assert.equal(panel.buckets.reduce((a, b) => a + b), 300000);
  assert.equal(panel.flow, '$300.00K');
  assert.equal(panel.trend, 'Up');
  assert.equal(panel.change, '50%');
});

test('each asset keeps its unit, record, total and recent buys when the record is older', () => {
  const towers = [{ usdNotional: 287020, btcVolume: 6.024 },
    ...Array.from({ length: 10 }, (_, i) => ({ usdNotional: (i + 1) * 1000, btcVolume: 0.1 }))];
  for (const preset of Object.values(CRYPTO_CITY_PRESETS)) {
    const panel = deriveBtcCityMetrics({ towers, preset, nowMs, events: [event(61000, 100000)] });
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
  assert.equal(empty.trend, 'Flat');
  assert.equal(empty.total, '$0');
  assert.equal(empty.change, '');
  assert.equal(empty.skyline.length, 0);
  assert.ok(empty.buckets.every(n => n === 0));
  assert.equal(deriveMarketCityMetrics(null).market, null);
  const withoutEnd = { emittedAt: nowMs - 100, metrics: { buyNotionalQuote: 12000 } };
  const small = deriveBtcCityMetrics({ events: [withoutEnd], towers: [], preset, nowMs });
  assert.equal(small.trend, 'Flat');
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
