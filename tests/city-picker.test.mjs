import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadTypescript } from './load-typescript.mjs';

const { nextCityIndex } = loadTypescript('src/ui/city-picker/navigation.ts');
const { CRYPTO_CITY_PRESETS } = loadTypescript('src/data/cryptoCity/presets.ts');
const count = 1 + Object.keys(CRYPTO_CITY_PRESETS).length;

test('direct city links resolve to real preset keys regardless of ticker case or whitespace', () => {
  const window = { location: { search: '' } };
  const { resolveCityMode, isCryptoCityMode } = loadTypescript('src/lib/cityMode.ts', { window, URLSearchParams });
  for (const key of Object.keys(CRYPTO_CITY_PRESETS)) {
    const ticker = key.toUpperCase();
    assert.equal(isCryptoCityMode(ticker), false);
    for (const search of [`?mode=crypto&asset=${ticker}`, `?mode=CRYPTO&asset=+${key}+`, `?mode=${ticker}`]) {
      window.location.search = search;
      assert.equal(resolveCityMode(), key);
    }
  }
  window.location.search = '?mode=crypto&asset=unknown';
  assert.equal(resolveCityMode(), 'top200');
});

test('City picker arrows preserve columns and return to the full-width Market option', () => {
  const move = (index, key) => nextCityIndex(key, index, count);
  assert.equal(move(0, 'ArrowDown'), 1);
  assert.equal(move(0, 'ArrowUp'), count - 1);
  for (let i = 1; i < count; i++) {
    assert.equal(move(i, 'ArrowUp'), i <= 2 ? 0 : i - 2);
    assert.equal(move(i, 'ArrowDown'), i + 2 < count ? i + 2 : 0);
  }
});

test('Every city can be reached in reading order without selecting it', () => {
  let current = 0;
  for (let i = 0; i < count; i++) {
    assert.equal(current, i);
    const next = nextCityIndex('ArrowRight', current, count);
    assert.equal(nextCityIndex('ArrowLeft', next, count), current);
    current = next;
  }
  assert.equal(current, 0);
  assert.equal(nextCityIndex('Home', 3, count), 0);
  assert.equal(nextCityIndex('End', 3, count), count - 1);
  assert.equal(nextCityIndex('Enter', 3, count), null);
});
