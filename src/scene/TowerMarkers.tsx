import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { AdditiveBlending, DoubleSide, MathUtils, type Group, type Mesh } from 'three';
import { RUNTIME_QUALITY_CONFIG } from './runtimeQuality';
import { FOCUS_NON_HOVER_DIM, GROUND_GRAPHIC_Y } from './sceneMetrics';
import { fitTowerBeam } from './towerBeam';

const CEREMONY_RING_Y = GROUND_GRAPHIC_Y + 0.0023;

// Read the animated roof after tower updates (0) and before RenderBatches submits the scene (1).
const MARKER_PRIORITY = 0.5;
export type TowerRoof = { sequence: number; x: number; y: number; z: number };

export type RecordCeremonyDatum = {
  serial: number;
  active: boolean;
  towerSequence: number;
  x: number;
  z: number;
  towerHeight: number;
  startTimeMs: number;
  durationMs: number;
};

export function TallestBeacon({
  roof,
  outer,
  inner,
  halo = inner,
  focusMode,
  isHovered
}: {
  roof: TowerRoof;
  outer: string;
  inner: string;
  halo?: string;
  focusMode: boolean;
  isHovered: boolean;
}) {
  const rings = useRef<Group>(null);
  const column = useRef<Group>(null);
  const beamOuterRef = useRef<Mesh>(null);
  const beamInnerRef = useRef<Mesh>(null);
  const topHaloRef = useRef<Mesh>(null);
  const hoverMixRef = useRef(0);

  useFrame(({ clock, camera }, delta) => {
    if (rings.current) rings.current.position.set(roof.x, roof.y, roof.z);
    if (column.current) fitTowerBeam(column.current, camera, roof.x, roof.y + 0.32, roof.z, 0.62);
    hoverMixRef.current = MathUtils.damp(hoverMixRef.current, isHovered ? 1 : 0, 9, delta);
    const pulse = 0.85 + Math.sin(clock.getElapsedTime() * 1.8 + roof.sequence * 0.07) * 0.05;
    const dimScale = MathUtils.lerp(1, FOCUS_NON_HOVER_DIM, focusMode && !isHovered ? 1 : 0);
    const hoverBoost = MathUtils.lerp(1, 1.35, hoverMixRef.current);

    const outerMat = beamOuterRef.current?.material as { opacity?: number } | undefined;
    if (outerMat) outerMat.opacity = MathUtils.damp(outerMat.opacity ?? 0.16, 0.16 * pulse * dimScale * hoverBoost, 9, delta);
    const innerMat = beamInnerRef.current?.material as { opacity?: number } | undefined;
    if (innerMat) innerMat.opacity = MathUtils.damp(innerMat.opacity ?? 0.28, 0.28 * pulse * dimScale * hoverBoost, 9, delta);
    const haloMat = topHaloRef.current?.material as { opacity?: number } | undefined;
    if (haloMat) haloMat.opacity = MathUtils.damp(haloMat.opacity ?? 0.34, 0.34 * dimScale * hoverBoost, 9, delta);

    if (topHaloRef.current) {
      const s = MathUtils.lerp(1.0, 1.16, 0.5 + 0.5 * Math.sin(clock.getElapsedTime() * 1.35 + roof.sequence * 0.11));
      topHaloRef.current.scale.set(s, 1, s);
    }
  }, MARKER_PRIORITY);

  return (
    <group renderOrder={6.7}>
      <group ref={column} renderOrder={6.7}>
        <mesh ref={beamOuterRef} renderOrder={6.71}>
          <cylinderGeometry args={[0.62, 0.22, 1, 18, 1, true]} />
          <meshBasicMaterial
            color={outer}
            transparent
            opacity={0.16}
            toneMapped={false}
            depthTest
            depthWrite={false}
            side={DoubleSide}
            blending={AdditiveBlending}
          />
        </mesh>
        <mesh ref={beamInnerRef} renderOrder={6.72}>
          <cylinderGeometry args={[0.22, 0.08, 1, 14, 1, true]} />
          <meshBasicMaterial
            color={inner}
            transparent
            opacity={0.28}
            toneMapped={false}
            depthTest
            depthWrite={false}
            side={DoubleSide}
            blending={AdditiveBlending}
          />
        </mesh>
      </group>
      <group ref={rings} renderOrder={6.7}>
        <mesh position={[0, 0.2, 0]} renderOrder={6.73}>
          <cylinderGeometry args={[0.56, 0.56, 0.04, 24]} />
          <meshBasicMaterial
            color={outer}
            transparent
            opacity={0.22}
            toneMapped={false}
            depthTest
            depthWrite={false}
            blending={AdditiveBlending}
          />
        </mesh>
        <mesh ref={topHaloRef} position={[0, 0.32, 0]} renderOrder={6.74}>
          <cylinderGeometry args={[0.42, 0.42, 0.05, 20]} />
          <meshBasicMaterial
            color={halo}
            transparent
            opacity={0.34}
            toneMapped={false}
            depthTest
            depthWrite={false}
            blending={AdditiveBlending}
          />
        </mesh>
      </group>
    </group>
  );
}

export function RecordCeremonyLayer({
  ceremonies,
  tallestRoof,
  focusMode = false
}: {
  ceremonies: RecordCeremonyDatum[];
  tallestRoof: TowerRoof | null;
  focusMode?: boolean;
}) {
  const groupRefs = useRef<Array<Group | null>>([]);
  const baseRingRefs = useRef<Array<Mesh | null>>([]);
  const flareRefs = useRef<Array<Mesh | null>>([]);
  const beamRefs = useRef<Array<Mesh | null>>([]);
  const focusMixRef = useRef(0);

  useEffect(() => {
    groupRefs.current.length = ceremonies.length;
    baseRingRefs.current.length = ceremonies.length;
    flareRefs.current.length = ceremonies.length;
    beamRefs.current.length = ceremonies.length;
  }, [ceremonies.length]);

  useFrame(({ camera }, delta) => {
    focusMixRef.current = MathUtils.damp(focusMixRef.current, focusMode ? 1 : 0, 7.5, delta);
    const dimScale = MathUtils.lerp(1, FOCUS_NON_HOVER_DIM, focusMixRef.current * 0.35);
    const now = performance.now();
    for (let i = 0; i < ceremonies.length; i++) {
      const event = ceremonies[i];
      const g = groupRefs.current[i];
      const ring = baseRingRefs.current[i];
      const flare = flareRefs.current[i];
      const beam = beamRefs.current[i];
      if (!g || !event?.active) {
        if (g) g.visible = false;
        continue;
      }
      const age = now - event.startTimeMs;
      const t = event.durationMs > 0 ? MathUtils.clamp(age / event.durationMs, 0, 1) : 1;
      if (t >= 1) {
        g.visible = false;
        event.active = false;
        continue;
      }
      g.visible = true;
      const inT = MathUtils.smoothstep(t * 2.2, 0, 1);
      const outT = MathUtils.smoothstep(t, 0.15, 1);
      const fade = 1 - outT;
      if (ring) {
        ring.position.set(event.x, CEREMONY_RING_Y, event.z);
        const s = MathUtils.lerp(1, RUNTIME_QUALITY_CONFIG.reducedMotion ? 3.4 : 4.4, 1 - (1 - t) ** 3);
        ring.scale.set(s, 1, s);
        const m = ring.material as { opacity?: number } | undefined;
        if (m) m.opacity = MathUtils.clamp(0.18 * fade * dimScale, 0, 0.18);
      }
      const roof = tallestRoof?.sequence === event.towerSequence ? tallestRoof : null;
      const x = roof?.x ?? event.x, y = (roof?.y ?? event.towerHeight) + 0.18, z = roof?.z ?? event.z;
      if (flare) {
        flare.position.set(x, y, z);
        const s = MathUtils.lerp(0.9, 1.42, inT) * MathUtils.lerp(1, 0.92, outT);
        flare.scale.set(s, 1, s);
        const m = flare.material as { opacity?: number } | undefined;
        if (m) m.opacity = MathUtils.clamp(0.34 * fade * dimScale, 0, 0.34);
      }
      if (beam) {
        fitTowerBeam(beam, camera, x, y, z, 0.16, MathUtils.lerp(0.2, 1, inT));
        const m = beam.material as { opacity?: number } | undefined;
        if (m) m.opacity = MathUtils.clamp(0.2 * fade * dimScale, 0, 0.2);
      }
    }
  }, MARKER_PRIORITY);

  if (ceremonies.length === 0) return null;
  return (
    <group renderOrder={6.82}>
      {ceremonies.map((event, i) => (
        <group
          key={`record-ceremony-${i}`}
          ref={(el) => {
            groupRefs.current[i] = el;
          }}
          visible={false}
        >
          <mesh
            ref={(el) => {
              baseRingRefs.current[i] = el;
            }}
            position={[event.x, CEREMONY_RING_Y, event.z]}
            rotation={[Math.PI / 2, 0, 0]}
            renderOrder={3.52}
          >
            <torusGeometry args={[0.85, 0.04, 8, 40]} />
            <meshBasicMaterial
              color="#f6b15a"
              transparent
              opacity={0}
              toneMapped={false}
              depthTest
              depthWrite={false}
              blending={AdditiveBlending}
              polygonOffset
              polygonOffsetFactor={-2}
              polygonOffsetUnits={-3}
            />
          </mesh>
          <mesh
            ref={(el) => {
              flareRefs.current[i] = el;
            }}
            position={[event.x, event.towerHeight + 0.18, event.z]}
            renderOrder={6.84}
          >
            <boxGeometry args={[0.62, 0.08, 0.62]} />
            <meshBasicMaterial
              color="#ffe9c4"
              transparent
              opacity={0}
              toneMapped={false}
              depthTest
              depthWrite={false}
              blending={AdditiveBlending}
              polygonOffset
              polygonOffsetFactor={-2}
              polygonOffsetUnits={-3}
            />
          </mesh>
          <mesh
            ref={(el) => {
              beamRefs.current[i] = el;
            }}
            renderOrder={6.83}
          >
            <cylinderGeometry args={[0.08, 0.16, 1, 12, 1, true]} />
            <meshBasicMaterial
              color="#f5cc95"
              transparent
              opacity={0}
              toneMapped={false}
              depthTest
              depthWrite={false}
              side={DoubleSide}
              blending={AdditiveBlending}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
