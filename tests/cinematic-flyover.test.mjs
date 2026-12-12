import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { loadTypescript } from './load-typescript.mjs';

const {
  accountForNewTowers, buildCinematicFlyoverPlan, orbitDimensions,
  pickCinematicFlyoverTargets, sampleCinematicFlyoverPlan
} = loadTypescript('src/scene/cinematicFlyover.ts');

const towers = Array.from({ length: 64 }, (_, i) => {
  const angle = i * 2.4, radius = Math.sqrt(i) * 5;
  return { sequence: i, x: radius * Math.sin(angle), z: radius * Math.cos(angle),
    height: 4 + i % 8, radius: 2, usdNotional: i * 100 };
});
Object.assign(towers[0], { height: 25, isTopVolume: true });
Object.assign(towers[21], { height: 33, isTopGainer: true });
Object.assign(towers[16], { height: 38 });
const park = { x: 43, z: 0, w: 6, d: 5 };
const wide = orbitDimensions(48, 41);

function flight(sceneKind, angle = 0, options = {}) {
  return buildCinematicFlyoverPlan({
    sceneKind, targets: pickCinematicFlyoverTargets(towers, { mode: sceneKind }),
    obstacles: towers, parks: [park], boundsRadius: 48, maxY: 41,
    startPosition: new Vector3(Math.sin(angle) * wide.distance, wide.elevation, Math.cos(angle) * wide.distance),
    startTarget: new Vector3(0, wide.lookY, 0), ...options
  });
}

function sample(plan, t) {
  const eye = new Vector3(), aim = new Vector3();
  const { complete } = sampleCinematicFlyoverPlan(plan, t, eye, aim);
  return { eye, aim, direction: aim.clone().sub(eye), complete };
}

test('automatic orbit frames the skyline and foreground streets on a wide screen', () => {
  // Representative 100-tower layout at the reference viewport ratio.
  const aspect = 1.58;
  const { distance, elevation, lookY } = orbitDimensions(52, 42, aspect);
  const camera = new PerspectiveCamera(50, aspect);
  camera.position.set(0, elevation, distance);
  camera.lookAt(0, lookY, 0);
  camera.updateMatrixWorld();
  const screenY = (y, z) => (1 - new Vector3(0, y, z).project(camera).y) / 2;
  const width = new Vector3(45, 18, 0).project(camera).x; // Symmetric extent from -45 to +45.
  const roof = screenY(40, -40), street = screenY(0, 45);
  assert.ok(width > 0.54 && width < 0.63);
  assert.ok(roof > 0.19 && roof < 0.27);
  assert.ok(street > 0.86 && street < 0.94);
});

test('narrow screens and tall early towers retain room and flyovers return to the same orbit', () => {
  const aspect = 390 / 844;
  const portrait = orbitDimensions(48, 41, aspect);
  assert.ok(portrait.distance > wide.distance && portrait.elevation > wide.elevation);
  assert.deepEqual(orbitDimensions(18, 42, aspect), orbitDimensions(18, 42, 1.58));
  for (const kind of ['market', 'crypto']) {
    const plan = flight(kind, 0, { aspect });
    const { eye, aim } = sample(plan, plan.totalDuration);
    assert.ok(Math.abs(Math.hypot(eye.x, eye.z) - portrait.distance) < 1e-8);
    assert.ok(Math.abs(eye.y - portrait.elevation) < 1e-8);
    assert.ok(Math.abs(aim.y - portrait.lookY) < 1e-8);
  }
});

test('Market and Crypto choose their own skyline leader and distinct activity landmark', () => {
  const picks = (mode) => Array.from(pickCinematicFlyoverTargets(towers, { mode }), t => t.sequence);
  assert.deepEqual(picks('market'), [21, 0]);
  assert.deepEqual(picks('crypto'), [16, 63]);
  assert.equal(flight('market', 0, { targets: [] }), null);
});

test('restart matches the exact off-centre view and the release matches the normal orbit', () => {
  for (const kind of ['market', 'crypto']) {
    const plan = flight(kind, Math.PI - 0.01);
    const mid = sample(plan, plan.totalDuration * 0.52);
    const restart = flight(kind, 0, { startPosition: mid.eye, startTarget: mid.aim });
    const first = sample(restart, 0);
    assert.ok(mid.eye.distanceTo(first.eye) < 1e-8);
    assert.ok(mid.aim.distanceTo(first.aim) < 1e-8);
    assert.equal(first.complete, false);
    const end = sample(restart, restart.totalDuration);
    assert.equal(end.complete, true);
    assert.ok(end.aim.distanceTo(new Vector3(0, wide.lookY, 0)) < 1e-8);
    assert.ok(Math.abs(end.eye.y - wide.elevation) < 1e-8);
    assert.ok(Math.abs(Math.hypot(end.eye.x, end.eye.z) - wide.distance) < 1e-8);
  }
});

test('both routes descend to a real park then carry the eye across the city centre', () => {
  for (const kind of ['market', 'crypto']) {
    const plan = flight(kind);
    const direct = flight(kind, 0, { parks: [] });
    assert.ok(plan.totalDuration > direct.totalDuration + 8);
    assert.ok(direct.totalDuration >= 60);
    let atPark = false, inCentre = false, through = false;
    for (let t = 0; t < plan.totalDuration; t += 0.1) {
      const { eye, aim } = sample(plan, t);
      if (eye.y < 6 && Math.hypot(aim.x - park.x, aim.z - park.z) < 2) atPark = true;
      if (atPark && Math.hypot(eye.x, eye.z) < 11 && eye.y < 38) inCentre = true;
      if (inCentre && eye.x < -8) through = true;
    }
    assert.ok(atPark && inCentre && through, kind);
  }
});

test('motion stays continuous across spans, including the heading seam, and clears towers', () => {
  for (const kind of ['market', 'crypto']) {
    for (const angle of [0, Math.PI - 0.01, -2.2, 1.65]) {
      const plan = flight(kind, angle);
      let previous = sample(plan, 0);
      for (let i = 1; i < plan.totalDuration * 60; i++) {
        const pose = sample(plan, i / 60);
        const speed = pose.direction.angleTo(previous.direction) * 60 * 180 / Math.PI;
        assert.ok(speed < 22, `${kind} turn at ${i / 60}s was ${speed} degrees per second`);
        for (const tower of towers) {
          const margin = Math.hypot(tower.x - pose.eye.x, tower.z - pose.eye.z) - tower.radius;
          assert.ok(margin > 1.5 || pose.eye.y > tower.height + 1.5, `${kind} at ${i / 60}s near ${tower.sequence}`);
        }
        previous = pose;
      }
      for (let i = 1; i < plan.track.length - 1; i++) {
        const t = i * plan.secondsPerSpan, h = 0.001;
        const here = sample(plan, t);
        const before = here.eye.clone().sub(sample(plan, t - h).eye).divideScalar(h);
        const after = sample(plan, t + h).eye.sub(here.eye).divideScalar(h);
        assert.ok(before.distanceTo(after) < 0.05);
        assert.ok(before.length() > 0.01, 'camera stopped at a waypoint');
      }
    }
  }
});

test('reduced motion follows a gentler wide arc without the low crossing', () => {
  for (const kind of ['market', 'crypto']) {
    const plan = flight(kind, 0, { reducedMotion: true });
    let last = sample(plan, 0);
    for (let i = 1; i <= plan.totalDuration * 30; i++) {
      const p = sample(plan, i / 30);
      assert.ok(Math.hypot(p.eye.x, p.eye.z) > 48);
      assert.ok(p.direction.angleTo(last.direction) * 30 < 0.09);
      last = p;
    }
  }
});

test('new Crypto records can change an upcoming ascent without jumping or retargeting a shot in progress', () => {
  const plan = flight('crypto');
  const growth = [...towers, { sequence: 65, x: -27, z: 32, height: 55, radius: 3 }];
  const t = plan.totalDuration * 0.28;
  const before = sample(plan, t);
  accountForNewTowers(plan, t, growth);
  const after = sample(plan, t);
  assert.equal(after.eye.distanceTo(before.eye), 0);
  assert.equal(after.aim.distanceTo(before.aim), 0);
  assert.equal(plan.ascent.lead.sequence, 65);
  const shot = plan.totalDuration - 4 * plan.secondsPerSpan;
  const { aim } = sample(plan, shot);
  assert.ok(Math.hypot(aim.x + 27, aim.z - 32) < 2);
  accountForNewTowers(plan, shot, [...growth, { sequence: 66, x: 52, z: -30, height: 64, radius: 3 }]);
  assert.equal(plan.ascent.lead.sequence, 65);
});
