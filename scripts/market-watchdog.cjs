const { setTimeout: sleep } = require('node:timers/promises');

const STALL_MS = 480_000;
const STARTUP_MS = 90_000;

function assess({ asOf, runs }, now, predecessor) {
  const age = now - Date.parse(asOf);
  const stale = !Number.isFinite(age) || age < -60_000 || age >= STALL_MS;
  const worker = runs.find(run => {
    if (String(run.id) === String(predecessor)) return false;
    const queuedFor = now - Date.parse(run.created_at);
    if (queuedFor < 0 || !Number.isFinite(queuedFor)) return false;
    const recovery = run.display_title?.includes('top-coins-recovery');
    if (['queued', 'pending', 'requested', 'waiting'].includes(run.status)) {
      return queuedFor < (recovery ? 300_000 : STARTUP_MS);
    }
    if (run.status !== 'in_progress') return false;
    const runningFor = now - Date.parse(run.run_started_at || run.created_at);
    return runningFor < (stale ? STARTUP_MS : STALL_MS);
  });
  return { worker: worker?.id, age, stale };
}

async function checkHandoff({ read, dispatch, predecessor, pause = sleep, now = Date.now }) {
  const first = await read();
  const before = assess(first, now(), predecessor);
  if (!predecessor && before.worker && !before.stale) {
    console.log('Active worker', before.worker, 'snapshot age ms', before.age);
    return;
  }
  // Give the normal handoff a head start, then re-read both independent signals.
  await pause(60_000);
  const second = await read();
  const after = assess(second, now(), predecessor);
  const advanced = !after.stale && Date.parse(second.asOf) > (Date.parse(first.asOf) || 0);
  console.log('Snapshot age ms', after.age, 'advanced', advanced, 'worker', after.worker ?? 'none');
  if (!after.worker && !advanced) {
    await dispatch();
    console.log('Requested one recovery');
  }
  if (before.stale && after.stale) {
    const action = after.worker ? `Worker ${after.worker} already starting` : 'Recovery requested';
    throw new Error(`Market snapshot still stale after recheck (age ms ${after.age}). ${action}.`);
  }
}

async function runWatchdog({ github, context }) {
  const scope = context.repo;
  const predecessor = context.payload.client_payload?.from_run_id ?? context.payload.workflow_run?.id;
  async function read() {
    const [file, runs] = await Promise.all([
      github.rest.repos.getContent({ ...scope, path: 'public/data/top-coins.json', ref: 'main' })
        .catch(error => { if (error.status !== 404) throw error; return null; }),
      github.rest.actions.listWorkflowRuns({ ...scope, workflow_id: 'generate-top-coins-snapshot.yml',
        branch: 'main', per_page: 30 })
    ]);
    let asOf;
    if (file) {
      try {
        const payload = JSON.parse(Buffer.from(file.data.content, 'base64').toString('utf8'));
        if (payload.source === 'binance' && payload.coins?.length === 150) asOf = payload.asOf;
      } catch { console.warn('Invalid published snapshot'); }
    }
    return { asOf, runs: runs.data.workflow_runs };
  }
  await checkHandoff({
    read, predecessor,
    dispatch: () => github.rest.repos.createDispatchEvent({
      ...scope, event_type: 'top-coins-recovery', client_payload: { from_run_id: String(context.runId) }
    })
  });
}

module.exports = { assess, checkHandoff, runWatchdog };
