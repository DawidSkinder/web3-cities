import { GROUND_DECK_Y } from './sceneMetrics';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { BackSide, DoubleSide, MathUtils, type Mesh } from 'three';
import { getCryptoCityPreset, type CryptoCityPreset } from '../data/cryptoCity/presets';
import { readFrameValue, type FrameValue } from './frameValue';
import { RUNTIME_QUALITY_CONFIG as quality } from './runtimeQuality';
import { buildRange, buildSky } from './terrain';

const layers = [
  { id: 'far', delay: 0, drop: 0.24, swell: 1.035, drift: 0.00018 },
  { id: 'mid', delay: 0.34, drop: 0.3, swell: 1.05, drift: -0.00013 },
  { id: 'peak', delay: 0.66, drop: 0.36, swell: 1.06, drift: 0.00009 }
] as const;

export function MountainsBackdrop({
  cityRadius, cityScaleMetric, introBootAlpha, preset = getCryptoCityPreset('btc')
}: {
  cityRadius: number;
  cityScaleMetric: number;
  introBootAlpha: FrameValue;
  preset?: CryptoCityPreset;
}) {
  const { theme } = preset;
  const geometry = useMemo(() => ({
    ...buildSky(theme, quality.detailDensityScale),
    ranges: layers.map(layer => buildRange(layer.id, theme, quality.detailDensityScale))
  }), [theme]);
  useEffect(() => () => {
    geometry.sky.dispose();
    geometry.stars.dispose();
    geometry.ranges.forEach(range => range.dispose());
  }, [geometry]);

  const meshes = useRef<Array<Mesh | null>>([]);
  const radius = MathUtils.clamp(cityRadius * 4.4, 320, 520);
  const height = MathUtils.clamp(cityScaleMetric * 1.1 + cityRadius * 0.16, 46, 86);
  const motion = useRef({ radius, height, elapsed: 0 });
  useFrame((_, delta) => {
    const state = motion.current;
    state.radius = MathUtils.damp(state.radius, radius, 0.92, delta);
    state.height = MathUtils.damp(state.height, height, 0.95, delta);
    const gate = MathUtils.smoothstep(readFrameValue(introBootAlpha), 0.82, 0.995);
    state.elapsed = gate > 0.001 ? state.elapsed + delta * MathUtils.lerp(0.45, 1, gate) : 0;
    const duration = quality.reducedMotion ? 0.95 * 0.7 : 1.05;
    for (let i = 0; i < layers.length; i++) {
      const mesh = meshes.current[i];
      if (!mesh) continue;
      const { delay, drop, swell, drift } = layers[i];
      const reveal = MathUtils.smoothstep(state.elapsed, delay, delay + duration);
      const remaining = (1 - reveal) ** 3;
      const r = state.radius * MathUtils.lerp(1, swell, remaining);
      mesh.visible = reveal > 0.001;
      mesh.rotation.y += delta * drift;
      mesh.position.y = GROUND_DECK_Y - drop * state.height * remaining;
      mesh.scale.set(r, state.height * (1 - 0.28 * remaining), r);
    }
  });

  return (
    <group>
      <mesh geometry={geometry.sky} renderOrder={-10} frustumCulled={false}>
        <meshBasicMaterial vertexColors side={BackSide} toneMapped={false} depthWrite={false} depthTest={false} />
      </mesh>
      <points geometry={geometry.stars} renderOrder={-9} frustumCulled={false}>
        <pointsMaterial vertexColors size={1} sizeAttenuation={false} toneMapped={false} depthWrite={false} />
      </points>
      {layers.map(({ id }, i) => (
        <mesh key={id} ref={mesh => { meshes.current[i] = mesh; }} geometry={geometry.ranges[i]}
          renderOrder={1.3} frustumCulled={false}>
          <meshBasicMaterial vertexColors toneMapped={false} side={DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}
