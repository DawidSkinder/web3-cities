import { BIRTH_RISE_MS, FOCUS_GROUND_DIM, TREE_BASE_Y, resolveClockNowForEmittedAt } from './sceneMetrics';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, MathUtils, Matrix4, Vector3, type MeshBasicMaterial, type InstancedMesh } from 'three';
import { createParkWalk, type Park, type Tree } from './parkPath';
import { RUNTIME_QUALITY_CONFIG as quality } from './runtimeQuality';

const coat = new Color('#efd9b7');
const trousers = new Color('#836d65');
const hair = new Color('#583c36');
const face = new Color('#edbb91');
const lightHair = new Color('#806753');
const boxesPerWalk = 2 * 7;

function makeWalk(park: Park, trees: Tree[]) {
  const tint = new Color(park.edgeColor);
  const contrast = 0.26 + 0.12 * Math.sin(park.seed);
  return { ...createParkWalk(park, trees), coats: [
    tint.clone().lerp(coat, contrast).multiplyScalar(0.76), coat.clone().lerp(tint, contrast)
  ] };
}

export function ParkWalks({ parks, trees, focusMode }: { parks: Park[]; trees: Tree[]; focusMode: boolean }) {
  const mesh = useRef<InstancedMesh>(null);
  const focus = useRef(0);
  const matrices = useMemo(() => ({ scale: new Vector3(), pose: new Matrix4(), part: new Matrix4() }), []);
  const walks = useRef(new Map<string, ReturnType<typeof makeWalk>>());
  useLayoutEffect(() => {
    const next = new Map<string, ReturnType<typeof makeWalk>>();
    for (const park of parks) {
      // New towers can append parks or refresh the arrays. Keep walkers in place on unchanged lots.
      const prev = walks.current.get(park.id);
      const sameLot = prev && prev.park.x === park.x && prev.park.z === park.z && prev.park.yaw === park.yaw
        && prev.park.w === park.w && prev.park.d === park.d && prev.trunks.length === park.treeCount
        && prev.trunks.every((tree, i) => tree.x === trees[park.treeStart + i].x && tree.z === trees[park.treeStart + i].z);
      next.set(park.id, sameLot ? prev : makeWalk(park, trees));
    }
    walks.current = next;
  }, [parks, parks.length, trees, trees.length]);

  useFrame(({ camera, size }, delta) => {
    if (!mesh.current) return;
    const batch = mesh.current;
    focus.current = MathUtils.damp(focus.current, focusMode ? 1 : 0, 7.5, delta);
    const { scale, pose, part } = matrices;
    const perf = performance.now(), wall = Date.now();
    const distance = size.height * 0.08 * quality.detailDensityScale;
    let count = 0;
    function box(x: number, y: number, z: number, w: number, h: number, d: number, color: Color, tilt = 0) {
      part.makeRotationX(tilt);
      part.setPosition(x, y, z);
      part.scale(scale.set(w, h, d));
      part.premultiply(pose);
      batch.setMatrixAt(count, part);
      batch.setColorAt(count++, color);
    }
    for (const { park, coats, walkers, advance } of walks.current.values()) {
      const age = resolveClockNowForEmittedAt(park.emittedAt, perf, wall) - park.emittedAt;
      if (age <= 0) continue;
      if (!quality.reducedMotion) advance(Math.min(delta, 0.1));
      if ((park.x - camera.position.x) ** 2 + (park.z - camera.position.z) ** 2 + camera.position.y ** 2 > distance ** 2) continue;
      const rise = MathUtils.smoothstep(age, 0, BIRTH_RISE_MS);
      for (let i = 0; i < walkers.length; i++) {
        const { x, z, yaw, swing } = walkers[i];
        pose.makeRotationY(yaw).setPosition(x, TREE_BASE_Y, z).scale(scale.set(1, rise, 1));
        const jacket = coats[i % coats.length];
        box(0, 0.134, 0.002, 0.025, 0.027, 0.025, face);
        box(0, 0.147, -0.002, 0.029, 0.013, 0.03, i ? hair : lightHair);
        box(0, 0.094, 0, 0.038, 0.053, 0.029, jacket);
        for (const side of [-1, 1]) {
          const angle = swing * side;
          box(side * 0.011, 0.035, -Math.sin(angle) * 0.033, 0.014, 0.069, 0.016, trousers, angle);
          box(side * 0.025, 0.09, Math.sin(angle) * 0.024, 0.011, 0.05, 0.014, jacket, -angle);
        }
      }
    }
    batch.count = count;
    batch.instanceMatrix.needsUpdate = true;
    if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
    (batch.material as MeshBasicMaterial).color.setScalar(MathUtils.lerp(1, FOCUS_GROUND_DIM, focus.current));
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, Math.max(1, parks.length * boxesPerWalk)]} renderOrder={2.6} frustumCulled={false}>
      <boxGeometry />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}
