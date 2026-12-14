import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import { loadTypescript } from './load-typescript.mjs';

const { SpatialIndex } = loadTypescript('src/scene/SpatialIndex.ts');
test('spatial broad phase returns the same exact local neighbors in original insertion order', () => {
  const index = new SpatialIndex(16), points = [];
  for (let i = 0; i < 2500; i++) {
    const point = { id: i, x: Math.sin(i * 17.3) * 300, z: Math.cos(i * 7.1) * 300 };
    points.push(point); index.add(point, point.x, point.z);
  }
  for (let i = 0; i < 200; i++) {
    const x = Math.sin(i * 4.2) * 300, z = Math.cos(i * 1.7) * 300, r = 1 + i % 40;
    const inside = (p) => Math.hypot(p.x - x, p.z - z) <= r;
    assert.deepEqual(Array.from(index.query(x, z, r).filter(inside), p => p.id), points.filter(inside).map(p => p.id));
  }
  index.clear();
  assert.equal(index.query(0, 0, 1000).length, 0);
});

const { createFrameStore } = loadTypescript('src/scene/frameStore.ts');
test('frame store notifies only its subscribers and releases them on unmount', () => {
  const initial = {}, store = createFrameStore(initial); let calls = 0;
  const stop = store.subscribe(() => calls++);
  store.set(initial); assert.equal(calls, 0);
  const next = { x: 2 }; store.set(next);
  assert.equal(store.getSnapshot(), next); assert.equal(calls, 1);
  stop(); store.set({ x: 3 }); assert.equal(calls, 1);
});

const { solveTopCoinsLayout } = loadTypescript('src/scene/topCoinsLayout.ts');
const { solveOriginalLayout } = loadTypescript('tests/fixtures/market-layout-reference.ts');
for (const fixture of JSON.parse(fs.readFileSync('tests/fixtures/market-layout.json', 'utf8'))) {
  test(`worker solver preserves original layout: ${fixture.name}`, () => {
    const result = solveTopCoinsLayout(structuredClone(fixture.nodes), fixture.hasExisting);
    // Hundreds of crowded collision passes amplify tiny platform math differences.
    // Compare every coordinate to the pre-worker code on the same runtime.
    const original = solveOriginalLayout(structuredClone(fixture.nodes), fixture.hasExisting);
    assert.equal(result.targets.size, fixture.result.targets.length);
    assert.equal(result.layoutIters, fixture.result.layoutIters);
    assert.equal(result.overlapFix, fixture.result.overlapFix);
    assert.ok(Math.abs(result.cityRadius - fixture.result.cityRadius) < 1e-10);
    assert.ok(Math.abs(result.minSeparation - original.minSeparation) < 1e-10);
    // Retain the recorded positions as a second check on the baseline platform
    // and for the smaller fixtures that are stable across platforms.
    const checkRecorded = fixture.nodes.length < 150 || (process.platform === 'darwin' && process.arch === 'arm64');
    for (const [symbol, target] of fixture.result.targets) {
      const actual = result.targets.get(symbol);
      const expected = original.targets.get(symbol);
      assert.equal(actual.districtId, target.districtId);
      for (const axis of ['x', 'z']) {
        assert.ok(Math.abs(actual[axis] - expected[axis]) < 1e-10, `${symbol} ${axis} vs original`);
        if (checkRecorded) assert.ok(Math.abs(actual[axis] - target[axis]) < 1e-10, `${symbol} ${axis} vs recording`);
      }
    }
  });
}

const { commitTower, MAX_CRYPTO_TOWERS, nextBirth } = loadTypescript('src/scene/cryptoLots.ts');
test('a day of busy blocks retains a fixed city, original roads, the whole total and the oldest record', () => {
  const state = { towers: [], total: 0, largest: null };
  let last = 0;
  for (let sequence = 1; sequence <= 28800; sequence++) {
    const tower = { sequence, x: sequence, z: -sequence, footprintX: sequence, districtId: sequence,
      usdNotional: sequence === 1 ? 1000 : 0.25 };
    commitTower(state, tower);
    const lot = (sequence - 1) % MAX_CRYPTO_TOWERS + 1;
    assert.equal(tower.lotSequence ?? tower.sequence, lot);
    assert.equal(tower.x, lot);
    assert.equal(tower.footprintX, lot);
    assert.equal(tower.districtId, lot);
    last = nextBirth(last, 100000, 3000);
    assert.ok(last <= 103000);
  }
  assert.equal(state.towers.length, MAX_CRYPTO_TOWERS);
  assert.equal(state.towers.at(-1).sequence, 28800);
  assert.equal(state.total, 1000 + 28799 * 0.25);
  assert.equal(state.largest.sequence, 1);
});
