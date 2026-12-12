import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ConeGeometry, Matrix4, Object3D, PerspectiveCamera, ShaderLib, Vector3 } from 'three';
import { loadTypescript } from './load-typescript.mjs';

const { buildTowerSegments, towerBands } = loadTypescript('src/scene/towerSegments.ts');
const { buildVehicle, positionVehicle } = loadTypescript('src/scene/vehicles.ts');
const { buildRange, buildSky } = loadTypescript('src/scene/terrain.ts');
const { getCryptoCityPreset } = loadTypescript('src/data/cryptoCity/presets.ts');
const { fitTowerBeam } = loadTypescript('src/scene/towerBeam.ts');
const { createParkWalk } = loadTypescript('src/scene/parkPath.ts');
const { addTowerFacade } = loadTypescript('src/scene/towerFacade.ts');

test('both variants of every tower fit the original lot and end at the data height', () => {
  for (let archetypeId = 0; archetypeId < 6; archetypeId++) {
    const profiles = new Set();
    const envelope = [1, 1.18, 1, 1.16, 1.02, 1.12][archetypeId];
    for (let sequence = 1; sequence <= 32; sequence++) {
      for (const height of [2.8, 4, 17, 92]) {
        const tower = { sequence, archetypeId, height, footprintX: 1.2, footprintZ: 2.4,
          taper: 0.2, podiumRatio: 0.24, crownRatio: 0.075 };
        const segments = buildTowerSegments(tower);
        profiles.add(segments.map(s => s.id).join('/'));
        assert.ok(segments.length <= 4);
        assert.equal(segments.filter(s => s.isTop).length, 1);
        assert.ok(Math.abs(Math.max(...segments.map(s => s.y + s.height / 2)) - height) < 1e-8);
        for (const s of segments) {
          assert.ok(s.height > 0 && s.y >= s.height / 2 - 1e-8);
          assert.ok(Math.abs(s.ox ?? 0) * 2 + s.sx <= tower.footprintX * envelope + 1e-8);
          assert.ok(Math.abs(s.oz ?? 0) * 2 + s.sz <= tower.footprintZ * envelope + 1e-8);
        }
        const bands = towerBands(segments, sequence, height);
        assert.equal(bands.length, 4);
        for (const band of bands) {
          assert.ok(Object.values(band).every(Number.isFinite));
          const active = segments.filter(s => Math.abs(band.y - s.y) <= s.height / 2 + 1e-6);
          assert.ok(active.length > 0);
          for (const s of active) {
            assert.ok(2 * Math.abs(band.x - (s.ox ?? 0)) + s.sx < band.w);
            assert.ok(2 * Math.abs(band.z - (s.oz ?? 0)) + s.sz < band.d);
          }
        }
      }
    }
    assert.equal(profiles.size, 2);
  }
});

test('the installed standard shader has the injection points for the instanced facade', () => {
  const shader = { ...ShaderLib.standard };
  addTowerFacade(shader);
  assert.match(shader.vertexShader, /attribute vec4 facade;/);
  assert.match(shader.vertexShader, /vPanelUV = uv;/);
  assert.match(shader.fragmentShader, /vec3 facadeColor\(/);
  assert.match(shader.fragmentShader, /outgoingLight = facadeColor\(outgoingLight\);/);
});

test('traffic keeps trace direction, edge trim, phase and speed through both render levels', () => {
  const matrix = new Matrix4();
  for (const [dx, dz] of [[0, 9], [-4, 6], [0.2, -0.5], [0, 0]]) {
    const p = { ax: -2, az: 3, bx: -2 + dx, bz: 3 + dz, y: 0.012, yaw: Math.atan2(dx, dz),
      phase: 0.47, speed: 0.054, sizeX: 0.09, sizeY: 0.027, sizeZ: 0.22 };
    const length = Math.hypot(dx, dz), trim = Math.min(0.015, length * 0.01);
    for (const time of [0, 1, 60, 4000]) {
      const t = (p.phase + time * p.speed) % 1;
      const along = trim + (length - 2 * trim) * t;
      for (const visibility of [0, 1]) {
        positionVehicle(matrix, p, time, visibility, 1);
        const m = matrix.elements;
        assert.ok(Math.abs(m[12] - p.ax - along * Math.sin(p.yaw)) < 1e-9);
        assert.ok(Math.abs(m[14] - p.az - along * Math.cos(p.yaw)) < 1e-9);
        assert.ok(Math.abs(m[8] * dz - m[10] * dx) < 1e-9);
        if (length) assert.ok(m[8] * dx + m[10] * dz > 0);
      }
    }
  }
  const triangles = kind => buildVehicle(kind).attributes.position.count / 3;
  assert.ok(triangles('far') < triangles('near'));
  assert.ok(triangles('far') < 48);
});

test('the full beam rim clears the viewport during orbit, zoom, steep tilts and record entrances', () => {
  const anchor = new Vector3(3, 10.32, -4);
  const beam = new Object3D();
  for (const [x, y, z, aspect, fov] of [
    [0, 12, 72, 0.4, 50], [125, 70, 160, 16 / 9, 50], [-24, 17, 15, 1, 45],
    [0, 4, 28, 16 / 9, 65], [5, 85, -3, 1, 50], [-4, 14, -4, 0.55, 50]
  ]) {
    const camera = new PerspectiveCamera(fov, aspect, 0.15, 1200);
    camera.position.set(x, y, z);
    camera.lookAt(1, 9, -4);
    for (const progress of [0.2, 0.55, 1]) {
      fitTowerBeam(beam, camera, anchor.x, anchor.y, anchor.z, 0.62, progress);
      camera.updateMatrixWorld();
      beam.updateMatrixWorld();
      assert.equal(beam.visible, true);
      for (let i = 0; i < 36; i++) {
        const a = i * Math.PI / 18;
        const tip = new Vector3(0.62 * Math.sin(a), 0.5, 0.62 * Math.cos(a))
          .applyMatrix4(beam.matrixWorld).project(camera);
        assert.ok(tip.y >= 1 && Math.abs(tip.z) < 1);
      }
      const foot = new Vector3(0, -0.5, 0).applyMatrix4(beam.matrixWorld);
      if (progress === 1) assert.ok(foot.distanceTo(anchor) < 1e-8);
      else assert.ok(foot.y > anchor.y);
    }
  }
});

test('park walkers change routes independently, clear trunks and stay in the rotated park', () => {
  const trees = [{ x: 2, z: -5 }, { x: 2.3, z: -5.2 }, { x: 3, z: -6 }];
  const park = { x: 2, z: -5, w: 4, d: 5, yaw: 0.8, treeStart: 0, treeCount: trees.length, emittedAt: 12345 };
  for (const seed of [8, 205, 81001]) {
    const { walkers, advance } = createParkWalk({ ...park, seed }, trees);
    assert.equal(walkers.length, 2);
    assert.notEqual(walkers[0].speed, walkers[1].speed);
    const routes = [new Set(), new Set()];
    const start = JSON.stringify(walkers);
    advance(0);
    assert.equal(JSON.stringify(walkers), start);
    for (let step = 0; step < 2400; step++) {
      const previous = walkers.map(p => [p.x, p.z, p.yaw]);
      advance(0.1);
      assert.ok(Math.hypot(walkers[0].x - walkers[1].x, walkers[0].z - walkers[1].z) >= 0.159);
      for (const [i, p] of walkers.entries()) {
        const dx = p.x - park.x, dz = p.z - park.z;
        const localX = dx * Math.cos(park.yaw) + dz * Math.sin(park.yaw);
        const localZ = dz * Math.cos(park.yaw) - dx * Math.sin(park.yaw);
        assert.ok((localX / park.w) ** 2 + (localZ / park.d) ** 2 < 0.25);
        assert.ok(Math.hypot(p.x - previous[i][0], p.z - previous[i][1]) <= p.speed * 0.1 + 1e-8);
        const turn = p.yaw - previous[i][2];
        if (step > 0) assert.ok(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) <= 0.501);
        for (const tree of trees) assert.ok(Math.hypot(p.x - tree.x, p.z - tree.z) >= 0.159);
        routes[i].add(Math.round(p.heading * 8));
      }
    }
    for (const headings of routes) assert.ok(headings.size >= 6);
  }
  assert.equal(createParkWalk({ ...park, seed: 1, w: 1.3, d: 1.3 }, trees).walkers.length, 0);
});

test('ranges are repeatable, finite and less dense than the previous 54 mountain clusters', () => {
  const theme = getCryptoCityPreset('btc').theme;
  const layers = ['mid', 'far', 'peak'];
  let triangles = 0;
  for (const id of layers) {
    const a = buildRange(id, theme, 1), b = buildRange(id, theme, 1);
    assert.deepEqual(a.attributes.position.array, b.attributes.position.array);
    assert.equal(a.attributes.color.count, a.attributes.position.count);
    assert.ok(a.attributes.position.array.every(Number.isFinite));
    assert.ok(a.attributes.color.array.every(Number.isFinite));
    triangles += a.attributes.position.count / 3;
  }
  assert.ok(triangles < 54 * (174 + 2 * 122));
  assert.ok(buildRange('mid', theme, 0.58).attributes.position.count < buildRange('mid', theme, 1).attributes.position.count);
  for (const mode of ['btc', 'eth', 'sol', 'bnb', 'xrp', 'lunc']) {
    const { sky, stars } = buildSky(getCryptoCityPreset(mode).theme, 1);
    assert.ok(sky.attributes.color.array.every(Number.isFinite));
    assert.ok(stars.attributes.position.count <= 1100);
  }
});

test('one instanced flock bends paired wings independently of the body and tail', () => {
  const { createBirdFlock } = loadTypescript('src/scene/birds.ts');
  const flock = createBirdFlock(220);
  const { mesh } = flock;
  try {
    assert.equal(mesh.isInstancedMesh, true);
    assert.equal(mesh.count, 0);
    const shader = { vertexShader: ShaderLib.basic.vertexShader, fragmentShader: ShaderLib.basic.fragmentShader };
    mesh.material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader, /gl_FrontFacing/);
    assert.match(shader.vertexShader, /transformed.y \+= bend.y/);
    const { position, wingSpan, wingStroke } = mesh.geometry.attributes;
    assert.equal(wingSpan.count, position.count);
    assert.equal(wingStroke.count, 220);
    assert.ok(position.count / 3 <= 100);
    const tips = new Set();
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      if (Math.abs(x) > 0.49) {
        assert.ok(wingSpan.getX(i) > 0 && wingSpan.getY(i) > 0);
        tips.add(Math.sign(x));
      }
      if (Math.abs(position.getZ(i)) > 0.2) {
        assert.equal(wingSpan.getX(i), 0);
        assert.equal(wingSpan.getY(i), 0);
      }
    }
    assert.equal(tips.size, 2);
    flock.pose(0, 3, 5, 7, Math.PI / 2, 0, 0, 0.5, Math.PI / 2, 0.02);
    flock.pose(1, 3, 5, 7, Math.PI / 2, 0, 0, 0.5, 1.5 * Math.PI, 0.02);
    flock.update(2);
    assert.equal(mesh.count, 2);
    assert.ok(wingStroke.getY(0) > 0 && wingStroke.getY(1) < 0);
    assert.ok(wingStroke.getW(0) > 0 && wingStroke.getW(1) < 0);
    const up = new Matrix4(), down = new Matrix4();
    mesh.getMatrixAt(0, up);
    mesh.getMatrixAt(1, down);
    assert.ok(up.equals(down), 'wingbeats must not stretch the body');
    assert.ok(new Vector3(0, 0, 1).applyMatrix4(up).distanceTo(new Vector3(3.5, 5, 7)) < 1e-6);
  } finally {
    flock.dispose();
  }
});

test('badges respect priority, real radii, occupied corners and reopening clearance at both budgets', () => {
  const { arrangeDiscs } = loadTypescript('src/scene/discLayout.ts');
  for (const limit of [10, 50]) {
    const labels = Array.from({ length: limit }, (_, i) =>
      ({ x: 100 + 50 * i, y: 120, order: i, radius: 16, blocked: false }));
    const first = labels[0], second = labels[1];
    first.radius = 34;
    const panel = { left: 188, top: 0, right: 212, bottom: 112 };
    const solve = () => arrangeDiscs([...labels].reverse(), [panel]);
    solve();
    assert.deepEqual(labels.slice(0, 4).map(l => l.blocked), [false, true, true, false]);
    second.x = 155;
    solve();
    assert.ok(second.blocked);
    second.x = 160;
    solve();
    assert.ok(!second.blocked);
    second.order = -3;
    second.x = 142;
    solve();
    assert.ok(!second.blocked && first.blocked);
    first.x = 56;
    solve();
    assert.ok(!first.blocked);
  }
});

test('projected detail responds to perspective and a split roof stays attached throughout its rise', () => {
  const { setTowerRoof, projectedDetail, facadeStyle, districtMotif } = loadTypescript('src/scene/towerFacade.ts');
  const camera = new PerspectiveCamera(50, 16 / 9, 0.1, 1000);
  const position = new Vector3(3, 0.002, 5);
  const top = { y: 12, height: 4, ox: -0.75, oz: 0.42 };
  const roof = new Vector3();
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI / 2;
    camera.position.set(45 * Math.sin(angle), 23, 45 * Math.cos(angle));
    camera.lookAt(position);
    camera.updateMatrixWorld();
    assert.ok(projectedDetail(camera, 720, position, 0.2) < projectedDetail(camera, 720, position, 2));
    assert.equal(projectedDetail(camera, 720, position, 8), 1);
    for (const rise of [0.01, 0.4, 1.04, 1]) {
      setTowerRoof(roof, position, top, rise);
      const expected = new Vector3(-0.75, 14 * rise, 0.42).add(position);
      assert.ok(roof.clone().project(camera).distanceTo(expected.project(camera)) < 1e-8);
    }
  }
  const styles = new Set();
  for (const mode of ['top200', 'btc', 'eth', 'sol', 'bnb', 'xrp', 'lunc']) {
    for (const district of [0, 1, 2]) {
      const wall = facadeStyle(mode, district, top);
      const lobby = facadeStyle(mode, district, { y: 2, height: 4 });
      assert.equal(lobby - wall, 32);
      assert.equal(Math.floor(wall / 8), districtMotif(district));
      styles.add(wall);
      styles.add(lobby);
    }
  }
  assert.equal(styles.size, 42);
});

test('street thresholds trim only the endpoints and leave traffic and crossing positions alone', () => {
  const { streetSurfaces, addStreetEdges } = loadTypescript('src/scene/streets.ts');
  const towers = [{ sequence: 2, x: 0, z: 0, footprintX: 2, footprintZ: 2 },
    { sequence: 1, x: 0, z: 10, footprintX: 2, footprintZ: 4 }];
  const street = Object.freeze({ aSequence: 1, bSequence: 2, length: 10, yaw: 0, midX: 0, midZ: 5 });
  const result = streetSurfaces(towers, [street])[0];
  assert.ok(Math.abs(result.midZ - 4.5) < 1e-8);
  assert.ok(Math.abs(result.length - 7.16) < 1e-8);
  assert.equal(result.midX, street.midX);
  assert.deepEqual(streetSurfaces([], [street]), [street]);
  const shader = { ...ShaderLib.basic };
  addStreetEdges(shader);
  assert.match(shader.vertexShader, /vStreet = vec3/);
  assert.match(shader.fragmentShader, /distanceToWall/);
});

test('tree tips pick up light within the original canopy budget and the grove fades out at its edge', () => {
  const { buildCanopy, buildGroveFloor } = loadTypescript('src/scene/terrain.ts');
  const { position, color } = buildCanopy().attributes;
  assert.equal(position.count, new ConeGeometry(1, 1, 7).index.count);
  assert.equal(position.count, color.count);
  const tips = [], roots = [];
  for (let i = 0; i < position.count; i++) (position.getY(i) > 0 ? tips : roots).push(color.getX(i));
  assert.ok(Math.max(...tips) > Math.max(...roots));
  assert.ok(Math.max(...tips) > Math.min(...tips));
  const floor = buildGroveFloor();
  assert.ok(floor.attributes.color.array.slice(3).every(n => n === 0));
});
