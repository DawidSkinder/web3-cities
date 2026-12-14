import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTypescript } from './load-typescript.mjs';
import { fakeBrowser } from './fake-browser.mjs';

test('a failed or stalled layout releases pending requests and permits a fresh solve', async () => {
  const b = fakeBrowser(), workers = [];
  class Worker {
    constructor() { workers.push(this); }
    terminate() { this.stopped = true; }
    postMessage({ id }) { this.id = id; }
  }
  const { TopCoinsLayoutWorker } = loadTypescript('src/scene/TopCoinsLayoutWorker.ts', { ...b, Worker });
  const solver = new TopCoinsLayoutWorker();
  const first = solver.solve([], false);
  assert.equal(first, solver.solve([], false));
  const second = solver.solve([], true);
  workers[0].onerror();
  await Promise.all([assert.rejects(first, /failed/), assert.rejects(second, /failed/)]);
  assert.ok(workers[0].stopped);
  assert.equal(b.timers.size, 0);
  const hung = assert.rejects(solver.solve([], false), /timed out/);
  await b.advance(16000);
  await hung;
  const retried = solver.solve([], false);
  workers[2].onmessage({ data: { id: workers[2].id, result: 123 } });
  assert.equal(await retried, 123);
  solver.stop();
  assert.equal(b.timers.size, 0);
});
