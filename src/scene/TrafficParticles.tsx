import { distanceVisibilityCurve, resolveClockNowForEmittedAt } from './sceneMetrics';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { AdditiveBlending, DynamicDrawUsage, InstancedBufferAttribute, DoubleSide, MathUtils, Matrix4, Vector3, type InstancedMesh, type MeshBasicMaterial } from 'three';
import { type FrameValue, readFrameValue } from './frameValue';
import { buildVehicle, positionVehicle, type Vehicle } from './vehicles';
import { RUNTIME_QUALITY_CONFIG } from './runtimeQuality';

const MAX_TRAFFIC_INSTANCES = 4096;
const TRAFFIC_BIRTH_FADE_MS = 220;

type Fleet = InstancedMesh<ReturnType<typeof buildVehicle>, MeshBasicMaterial>;

function addPaint(shader: { vertexShader: string }) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float paint;')
    .replace('#include <color_vertex>', `#include <color_vertex>
      // Body panels and glass have separate vertices from the lamps.
      if (position.y >= 0.93) {
        vColor.rgb *= color.r < 0.25 ? 0.52 + paint * 0.8 : 0.52 + paint * 0.54;
      }`);
}

function uploadFleet(mesh: Fleet, count: number) {
  mesh.count = count;
  if (!count) return;
  mesh.instanceMatrix.clearUpdateRanges();
  mesh.instanceMatrix.addUpdateRange(0, count * 16);
  mesh.instanceMatrix.needsUpdate = true;
}

export function TrafficParticles({
  particles, focusMode, introLifeAlpha, clutter
}: {
  particles: Vehicle[];
  focusMode: boolean;
  introLifeAlpha: FrameValue;
  clutter: FrameValue;
}) {
  const near = useRef<Fleet>(null);
  const far = useRef<Fleet>(null);
  const lights = useRef<Fleet>(null);
  const focus = useRef(0);
  const vehicles = useMemo(() => {
    const near = buildVehicle('near');
    const paint = new InstancedBufferAttribute(new Float32Array(MAX_TRAFFIC_INSTANCES), 1).setUsage(DynamicDrawUsage);
    near.setAttribute('paint', paint);
    return { near, paint, far: buildVehicle('far'), lights: buildVehicle('lights'),
      matrix: new Matrix4(), scale: new Vector3() };
  }, []);
  useEffect(() => () => {
    vehicles.near.dispose();
    vehicles.far.dispose();
    vehicles.lights.dispose();
  }, [vehicles]);

  useFrame(({ camera, clock, size }, delta) => {
    const close = near.current, distant = far.current, beam = lights.current;
    if (!close || !distant || !beam) return;
    focus.current = MathUtils.damp(focus.current, focusMode ? 1 : 0, 7.5, delta);
    const alpha = MathUtils.clamp(readFrameValue(introLifeAlpha), 0, 1);
    const dim = MathUtils.lerp(1, 0.24, focus.current);
    const fade = alpha * MathUtils.lerp(1, 0.88, MathUtils.clamp(readFrameValue(clutter), 0, 1));
    const visibility = distanceVisibilityCurve(camera.position.length());
    const time = clock.getElapsedTime(), now = performance.now(), wall = Date.now();
    const { matrix, scale } = vehicles;
    const count = alpha > 0.01 ? Math.min(particles.length, MAX_TRAFFIC_INSTANCES) : 0;
    const detailRadius = size.height * 0.032 * RUNTIME_QUALITY_CONFIG.detailDensityScale;
    let paintChanged = false;
    let nearCount = 0, farCount = 0;
    for (let i = 0; i < count; i++) {
      const p = particles[i];
      const at = p.emittedAt;
      const elapsed = at == null ? TRAFFIC_BIRTH_FADE_MS : resolveClockNowForEmittedAt(at, now, wall) - at;
      if (elapsed <= 0) continue;
      const birth = 1 - (1 - Math.min(1, elapsed / TRAFFIC_BIRTH_FADE_MS)) ** 3;
      positionVehicle(matrix, p, time, visibility, birth);
      const x = matrix.elements[12] - camera.position.x;
      const z = matrix.elements[14] - camera.position.z;
      const distanceSq = x * x + z * z + camera.position.y ** 2;
      if (distanceSq < detailRadius ** 2) {
        const tint = Math.fround(p.phase % 1);
        if (vehicles.paint.array[nearCount] !== tint) {
          vehicles.paint.setX(nearCount, tint);
          paintChanged = true;
        }
        close.setMatrixAt(nearCount++, matrix);
      } else {
        // Keep a moving flash visible once the roof becomes smaller than a pixel.
        // Use the existing light cones and stay inside the old wide-view glow.
        const glint = MathUtils.smoothstep(Math.sqrt(distanceSq), detailRadius, size.height * 0.11);
        matrix.scale(scale.set(1 + 0.82 * glint, 1 + 0.55 * glint, 1 + 0.33 * glint));
        distant.setMatrixAt(farCount++, matrix);
      }
      beam.setMatrixAt(nearCount + farCount - 1, matrix);
    }
    if (paintChanged) vehicles.paint.needsUpdate = true;
    uploadFleet(close, nearCount);
    uploadFleet(beam, nearCount + farCount);
    uploadFleet(distant, farCount);
    close.material.color.setScalar(dim * fade);
    distant.material.color.setScalar(dim * fade * (1.3 + 4 * visibility));
    beam.material.opacity = (0.52 + 0.48 * visibility) * dim * fade;
  });

  return (
    <group>
      <instancedMesh ref={near} args={[vehicles.near, undefined, MAX_TRAFFIC_INSTANCES]} renderOrder={5.2} frustumCulled={false}>
        <meshBasicMaterial vertexColors toneMapped={false} side={DoubleSide} onBeforeCompile={addPaint} />
      </instancedMesh>
      <instancedMesh ref={far} args={[vehicles.far, undefined, MAX_TRAFFIC_INSTANCES]} renderOrder={5.2} frustumCulled={false}>
        <meshBasicMaterial vertexColors toneMapped={false} side={DoubleSide} />
      </instancedMesh>
      <instancedMesh ref={lights} args={[vehicles.lights, undefined, MAX_TRAFFIC_INSTANCES]} renderOrder={5.3} frustumCulled={false}>
        <meshBasicMaterial vertexColors toneMapped={false} side={DoubleSide} transparent forceSinglePass
          depthWrite={false} blending={AdditiveBlending} />
      </instancedMesh>
    </group>
  );
}
