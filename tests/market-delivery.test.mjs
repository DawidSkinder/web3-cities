import { test } from 'node:test';
import assert from 'node:assert/strict';
import watchdog from '../scripts/market-watchdog.cjs';

const now = Date.now();
const time = age => new Date(now - age * 1000).toISOString();
const run = (status, age, id = 2) => ({ id, status, created_at: time(age) });
const stalled = { asOf: time(900), runs: [{ ...run('completed', 10), conclusion: 'success' }] };

async function simulate(first, second, predecessor, expectStale = false) {
  let checks = 0, dispatches = 0;
  const result = watchdog.checkHandoff({
    predecessor, read: async () => ++checks === 1 ? first : second,
    now: () => now, pause: ms => assert.equal(ms, 60000), dispatch: () => { dispatches++; }
  });
  if (expectStale) await assert.rejects(result, /still stale.*Recovery requested/);
  else await result;
  return dispatches;
}

test('lost handoff, failed startup, stale queue and stuck checkout each trigger one confirmed recovery', async () => {
  for (const candidate of [
    stalled, { runs: [run('completed', 5)] },
    { asOf: time(900), runs: [run('in_progress', 660), run('queued', 999999)] },
    { asOf: time(900), runs: [run('in_progress', 200)] }
  ]) assert.equal(await simulate(candidate, candidate, 1, true), 1);
  const recent = { asOf: time(60), runs: [] };
  assert.equal(await simulate(recent, recent, 1), 1);
});

test('progress, new worker, or a previous recovery prevents duplicate dispatch', async () => {
  for (const candidate of [
    { ...stalled, asOf: time(10) }, { asOf: time(40), runs: [run('in_progress', 70)] }
  ]) assert.equal(await simulate(stalled, candidate, 1), 0);
  assert.equal(await simulate({ asOf: time(80), runs: [run('in_progress', 240)] }, stalled), 0);
  const old = { asOf: time(40), runs: [run('in_progress', 10, 1)] };
  assert.equal(await simulate(old, old, '1'), 1);
});

test('persistent staleness fails the check even when replacement workers keep starting', async () => {
  for (const candidate of [
    { ...stalled, runs: [run('in_progress', 70)] },
    { ...stalled, runs: [run('queued', 65)] },
    { ...stalled, runs: [{ ...run('pending', 180), display_title: 'Market worker · top-coins-recovery · 123' }] }
  ]) await assert.rejects(watchdog.checkHandoff({
    read: async () => candidate, pause: async () => {}, now: () => now,
    dispatch: () => assert.fail('duplicate dispatch')
  }), /still stale/);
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

test('failed ticks keep the minute cadence and the fifth failure reaches Actions', async () => {
  const { readFileSync } = await import('node:fs');
  const { spawnSync } = await import('node:child_process');
  const workflow = readFileSync('.github/workflows/generate-top-coins-snapshot.yml', 'utf8');
  const loop = workflow.match(/for tick in 1 2 3 4 5; do[\s\S]*?\n +done/)[0];
  for (const finalSuccess of [true, false]) {
    const script = `set -euo pipefail
      bash() { [[ "$tick" == 5 && "${finalSuccess}" == true ]]; }
      date() { echo 17; }
      sleep() { echo "pause $1"; }
      ${loop}`;
    const run = spawnSync('bash', ['-c', script], { encoding: 'utf8' });
    assert.equal(run.status, finalSuccess ? 0 : 1, run.stderr);
    assert.equal(run.stdout.match(/pause 43/g).length, 4);
    assert.equal(run.stdout.match(/::warning::/g).length, finalSuccess ? 4 : 5);
  }
});
