import { BufferGeometry, Color, Float32BufferAttribute, MathUtils, SphereGeometry, Vector3 } from 'three';
import type { CryptoCityTheme } from '../data/cryptoCity/presets';

export type RangeLayer = 'mid' | 'far' | 'peak';
const ranges = {
  mid:  { seed: 211, radius: 0.84, height: 0.54, peaks: 23 },
  far:  { seed: 101, radius: 1.01, height: 1.04, peaks: 18 },
  peak: { seed: 307, radius: 1.18, height: 1.48, peaks: 14 }
};

function localRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function buildSky(theme: CryptoCityTheme, density: number) {
  const random = localRandom(58031);
  const sky = new SphereGeometry(800, 32, 48);
  const position = sky.getAttribute('position');
  const top = new Color('#030305');
  const horizon = new Color(theme.mountainPeakCore).multiplyScalar(0.088);
  const color = new Color();
  const colors = new Float32BufferAttribute(new Float32Array(position.count * 3), 3);
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i) / 800;
    const glow = Math.exp(-Math.abs(y - 0.035) * 13) * (0.76 + 0.24 * position.getX(i) / 800);
    color.copy(top).lerp(horizon, glow);
    colors.setXYZ(i, color.r, color.g, color.b);
  }
  sky.setAttribute('color', colors);

  const stars = new BufferGeometry();
  const positions: number[] = [], lights: number[] = [];
  for (let i = 0; i < 1100 * density; i++) {
    const angle = random() * Math.PI * 2;
    const y = 0.085 + random() * 0.88;
    const radius = Math.sqrt(1 - y * y);
    const brightness = 0.025 + 0.33 * random() ** 5;
    positions.push(790 * Math.sin(angle) * radius, 790 * y, 790 * Math.cos(angle) * radius);
    lights.push(brightness, brightness * 0.87, brightness * 0.74);
  }
  stars.setAttribute('position', new Float32BufferAttribute(positions, 3));
  stars.setAttribute('color', new Float32BufferAttribute(lights, 3));
  return { sky, stars };
}

// Bake the lighting and small details into the three moving ridges. Distances
// are fractions of the mountain ring, heights fractions of its vertical scale.
export function buildRange(layer: RangeLayer, theme: CryptoCityTheme, density: number) {
  const { seed, radius, height, peaks } = ranges[layer];
  const random = localRandom(seed);
  const [foot, rock, summit] = (layer === 'mid'
    ? [theme.mountainMidFoothill, theme.mountainMidShoulder, theme.mountainMidCore]
    : layer === 'far'
      ? [theme.mountainFarFoothill, theme.mountainFarShoulder, theme.mountainFarCore]
      : [theme.mountainPeakFoothill, theme.mountainPeakShoulder, theme.mountainPeakCore]
  ).map(hex => new Color(hex));
  const rim = new Color(theme.pale);
  const positions: number[] = [];
  const colors: number[] = [];
  const point = (angle: number, distance: number, y: number) =>
    new Vector3(Math.sin(angle) * distance, y, Math.cos(angle) * distance);
  const vertex = (p: Vector3, color: Color) => {
    positions.push(p.x, p.y, p.z);
    colors.push(color.r, color.g, color.b);
  };
  const n = new Vector3(), edge = new Vector3(), shade = new Color();
  function facet(a: Vector3, b: Vector3, c: Vector3) {
    // Correct the normal for the typical ratio between radius and height.
    n.subVectors(b, a).cross(edge.subVectors(c, a));
    n.y *= 7;
    n.normalize();
    if (n.y < 0) n.negate();
    const sun = Math.max(0, n.x * 0.84 + n.y * 0.34 - n.z * 0.4);
    const light = (layer === 'mid' ? 0.55 : 1) * (0.29 + sun * 1.10) * (0.88 + random() * 0.2);
    const crest = Math.min(a.y, b.y, c.y) / height;
    const glint = MathUtils.smoothstep(crest, 0.52, 0.92) * sun * (layer === 'peak' ? 0.32 : 0.12);
    for (const p of [a, b, c]) {
      const t = Math.max(0, p.y / height);
      shade.copy(foot).lerp(rock, Math.min(1, t * 2)).lerp(summit, t)
        .multiplyScalar(light * (0.13 + 0.96 * Math.sqrt(t))).lerp(rim, glint);
      vertex(p, shade);
    }
  }

  // Vary both the spacing and the steep side of each peak. Keep the same
  // ridgeline at every quality level so lowering detail never removes a peak.
  const spines: Vector3[][] = [];
  const steps = 14;
  for (let i = 0; i < peaks; i++) {
    const apex = 0.24 + 0.52 * random();
    const amplitude = 0.28 + 0.55 * random();
    const bend = (random() - 0.5) * 0.085;
    for (let j = 0; j < steps; j++) {
      const f = j / steps;
      const t = f < apex ? f / apex : (1 - f) / (1 - apex);
      const angle = (i + f + (random() - 0.5) * 0.046) / peaks * Math.PI * 2;
      const spine = 0.23 + t * amplitude + 0.085 * Math.sin(angle * 7) + (random() - 0.5) * 0.12;
      const fold = random() - 0.5;
      const r = radius + Math.sin(angle * 11) * 0.026 + fold * 0.04;
      const h = spine * height;
      spines.push([
        point(angle, r - 0.19, -0.035),
        point(angle + bend * t, r - 0.14, h * (0.11 + 0.09 * random())),
        point(angle + bend * t * 0.7, r - 0.093 - fold * 0.052, h * (0.33 + 0.19 * random())),
        point(angle + bend * t * 0.42, r - 0.048 - fold * 0.03, h * (0.64 + 0.13 * random())),
        point(angle, r, h),
        point(angle, r + 0.093, -0.04)
      ]);
    }
  }
  for (let i = 0; i < spines.length; i++) {
    const a = spines[i], b = spines[(i + 1) % spines.length];
    for (let j = 0; j < a.length - 1; j++) {
      if (random() < 0.5) {
        facet(a[j], b[j], a[j + 1]);
        facet(b[j], b[j + 1], a[j + 1]);
      } else {
        facet(a[j], b[j], b[j + 1]);
        facet(a[j], b[j + 1], a[j + 1]);
      }
    }
  }

  if (layer === 'mid') {
    // Clusters on the lower slopes break up the contact line with the deck.
    const dark = foot.clone().multiplyScalar(0.13);
    const lit = rock.clone().multiplyScalar(0.38);
    for (let i = 0; i < spines.length; i++) {
      const a = spines[i], b = spines[(i + 1) % spines.length];
      const count = Math.floor(density * (3 + 2.8 * Math.sin(i * 0.32) + 3 * random()));
      for (let j = 0; j < count; j++) {
        const f = random();
        const base = a[0].clone().lerp(b[0], f).lerp(a[1].clone().lerp(b[1], f), 0.38 + random() * 0.57);
        const size = 0.025 + random() * 0.068;
        const tip = base.clone();
        tip.y += size;
        base.y -= 0.014;
        const angle = Math.atan2(base.x, base.z);
        const l = point(angle - Math.PI / 2, size * 0.053, 0).add(base);
        const r = point(angle + Math.PI / 2, size * 0.053, 0).add(base);
        const front = point(angle, -size * 0.04, 0).add(base);
        vertex(l, dark); vertex(tip, lit); vertex(front, dark);
        vertex(front, dark); vertex(tip, dark); vertex(r, dark);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return geometry;
}
