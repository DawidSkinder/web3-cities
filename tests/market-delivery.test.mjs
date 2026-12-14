import { test } from 'node:test';
import assert from 'node:assert/strict';
import watchdog from '../scripts/market-watchdog.cjs';

const now = Date.now();
const time = age => new Date(now - age * 1000).toISOString();
const run = (status, age, id = 2) => ({ id, status, created_at: time(age) });
const stalled = { asOf: time(900), runs: [{ ...run('completed', 10), conclusion: 'success' }] };

async function simulate(first, second, predecessor) {
  let checks = 0, dispatches = 0;
  await watchdog.checkHandoff({
    predecessor, read: async () => ++checks === 1 ? first : second,
    now: () => now, pause: ms => assert.equal(ms, 60000), dispatch: () => { dispatches++; }
  });
  return dispatches;
}

test('lost handoff, failed startup, stale queue and stuck checkout each trigger one confirmed recovery', async () => {
  for (const candidate of [
    stalled, { asOf: time(60), runs: [] }, { runs: [run('completed', 5)] },
    { asOf: time(900), runs: [run('in_progress', 660), run('queued', 999999)] },
    { asOf: time(900), runs: [run('in_progress', 200)] }
  ]) assert.equal(await simulate(candidate, candidate, 1), 1);
});

test('progress, new worker, or a previous recovery prevents duplicate dispatch', async () => {
  for (const candidate of [
    { ...stalled, asOf: time(10) }, { ...stalled, runs: [run('in_progress', 70)] },
    { ...stalled, runs: [run('queued', 65)] },
    { ...stalled, runs: [{ ...run('pending', 180), display_title: 'Market worker · top-coins-recovery · 123' }] }
  ]) assert.equal(await simulate(stalled, candidate, 1), 0);
  assert.equal(await simulate({ asOf: time(80), runs: [run('in_progress', 240)] }, stalled), 0);
  const old = { asOf: time(40), runs: [run('in_progress', 10, 1)] };
  assert.equal(await simulate(old, old, '1'), 1);
});

test('a failed GitHub read never authorizes recovery', async () => {
  let requests = 0;
  await assert.rejects(watchdog.checkHandoff({
    read: async () => { throw Error('GitHub API unavailable'); }, dispatch: () => requests++
  }));
  assert.equal(requests, 0);
});

test('the Actions adapter reads the main file and worker list without duplicating a healthy worker', async () => {
  let reads = 0;
  const github = { rest: {
    repos: {
      getContent: async ({ path, ref }) => {
        assert.equal(path, 'public/data/top-coins.json');
        assert.equal(ref, 'main');
        const file = { source: 'binance', coins: Array(150).fill({}), asOf: time(20) };
        return { data: { content: Buffer.from(JSON.stringify(file)).toString('base64') } };
      },
      createDispatchEvent: async () => assert.fail('Healthy worker was duplicated')
    },
    actions: { listWorkflowRuns: async ({ workflow_id, branch }) => {
      reads++;
      assert.equal(branch, 'main');
      assert.equal(workflow_id, 'generate-top-coins-snapshot.yml');
      return { data: { workflow_runs: [run('in_progress', 100)] } };
    } }
  } };
  await watchdog.runWatchdog({ github, context: { repo: {}, payload: {} } });
  assert.equal(reads, 1);
});
