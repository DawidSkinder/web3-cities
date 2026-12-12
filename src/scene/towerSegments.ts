import { TOWER_VISUAL_MIN_HEIGHT } from './sceneMetrics';
import { MathUtils } from 'three';

type TowerShape = {
  sequence: number;
  archetypeId: 0 | 1 | 2 | 3 | 4 | 5;
  height: number;
  footprintX: number;
  footprintZ: number;
  taper: number;
  podiumRatio: number;
  crownRatio: number;
};

type TowerSegmentSpec = {
  id: string;
  y: number;
  height: number;
  sx: number;
  sz: number;
  ox?: number;
  oz?: number;
  isTop: boolean;
};

export function buildTowerSegments(tower: TowerShape): TowerSegmentSpec[] {
  const h = Math.max(TOWER_VISUAL_MIN_HEIGHT, tower.height);
  const fx = tower.footprintX;
  const fz = tower.footprintZ;
  const taperAmt = MathUtils.clamp(tower.taper, 0, 0.22);
  const segments: TowerSegmentSpec[] = [];
  let cursor = 0;

  const pushSegment = (id: string, segH: number, sx: number, sz: number) => {
    const height = Math.max(0.12, segH);
    segments.push({
      id,
      y: cursor + height * 0.5,
      height,
      sx: Math.max(0.14, sx),
      sz: Math.max(0.14, sz),
      isTop: false
    });
    cursor += height;
  };

  // Half of the lots keep their classic silhouette. On the others, split
  // or recess volumes within the original lot, independent of price changes.
  const variant = Math.imul(tower.sequence, 0x9e3779b1) >>> 0;
  if (variant & 0x80000000) {
    const turn = Boolean(variant & 0x40000000);
    const side = variant & 0x20000000 ? 1 : -1;
    function block(id: string, bottom: number, top: number, w: number, d: number, offset = 0) {
      segments.push({
        id, height: h * (top - bottom), y: h * (bottom + top) / 2,
        sx: fx * (turn ? d : w), sz: fz * (turn ? w : d),
        ox: turn ? 0 : fx * offset * side, oz: turn ? fz * offset * side : 0,
        isTop: top === 1
      });
    }
    switch (tower.archetypeId) {
      case 0:
        block('slab', 0, 0.91, 1, 1);
        block('penthouse', 0.91, 1, 0.58, 0.8, 0.14);
        break;
      case 1:
        block('lobby', 0, 0.16, 1.18, 1.18);
        block('wing', 0.16, 0.66, 0.32, 0.78, -0.34);
        block('blade', 0.16, 1, 0.61, 0.94, 0.195);
        break;
      case 2:
        block('plinth', 0, 0.28, 1, 1);
        block('terrace', 0.28, 0.57, 0.83, 0.96, 0.085);
        block('garden', 0.57, 0.81, 0.66, 0.87, 0.17);
        block('loft', 0.81, 1, 0.49, 0.74, 0.255);
        break;
      case 3:
        block('base', 0, 0.15, 1.16, 1.16);
        block('west', 0.15, 0.88, 0.4, 0.8, -0.32);
        block('east', 0.15, 0.88, 0.4, 0.8, 0.32);
        block('skybridge', 0.88, 1, 1.04, 0.8);
        break;
      case 4:
        block('lower', 0, 0.52, 1.02, 0.81);
        block('recess', 0.52, 0.59, 0.66, 0.62);
        block('upper', 0.59, 0.94, 0.79, 0.93);
        block('lantern', 0.94, 1, 0.57, 0.63);
        break;
      case 5:
        block('hall', 0, 0.14, 1.12, 1.12);
        block('gallery', 0.14, 0.78, 0.59, 0.96, -0.215);
        block('fin', 0.14, 1, 0.37, 0.62, 0.315);
        break;
    }
    return segments;
  }

  if (tower.archetypeId === 0) {
    pushSegment('shaft', h, fx, fz);
  } else if (tower.archetypeId === 1) {
    const podiumH = MathUtils.clamp(h * tower.podiumRatio, 0.35, h * 0.28);
    const shaftH = Math.max(0.4, h - podiumH);
    pushSegment('podium', podiumH, fx * 1.18, fz * 1.18);
    pushSegment('shaft', shaftH, fx * (0.84 - taperAmt * 0.25), fz * (0.84 - taperAmt * 0.25));
  } else if (tower.archetypeId === 2) {
    const h1 = h * 0.42;
    const h2 = h * 0.34;
    const h3 = Math.max(0.35, h - h1 - h2);
    pushSegment('taper-a', h1, fx, fz);
    pushSegment('taper-b', h2, fx * (1 - taperAmt * 0.55), fz * (1 - taperAmt * 0.55));
    pushSegment('taper-c', h3, fx * (1 - taperAmt), fz * (1 - taperAmt));
  } else if (tower.archetypeId === 3) {
    const h1 = Math.max(0.34, h * 0.26);
    const h2 = Math.max(0.34, h * 0.28);
    const h3 = Math.max(0.34, h * 0.24);
    const h4 = Math.max(0.34, h - h1 - h2 - h3);
    pushSegment('setback-base', h1, fx * 1.16, fz * 1.16);
    pushSegment('setback-low', h2, fx * 0.98, fz * 0.98);
    pushSegment('setback-mid', h3, fx * (0.84 - taperAmt * 0.28), fz * (0.84 - taperAmt * 0.28));
    pushSegment('setback-top', h4, fx * (0.72 - taperAmt * 0.45), fz * (0.72 - taperAmt * 0.45));
  } else if (tower.archetypeId === 4) {
    const crownH = MathUtils.clamp(h * tower.crownRatio, 0.35, h * 0.18);
    const shaftH = Math.max(0.6, h - crownH);
    const lowerH = shaftH * 0.62;
    const upperH = Math.max(0.4, shaftH - lowerH);
    pushSegment('crown-lower', lowerH, fx * 1.02, fz * 1.02);
    pushSegment('crown-upper', upperH, fx * (0.86 - taperAmt * 0.35), fz * (0.86 - taperAmt * 0.35));
    const lanternH = Math.max(0.18, crownH * 0.26);
    pushSegment('crown-cap', crownH - lanternH, fx * (0.68 - taperAmt * 0.16), fz * (0.68 - taperAmt * 0.16));
    pushSegment('crown-lantern', lanternH, fx * 0.36, fz * 0.36);
  } else {
    const podiumH = MathUtils.clamp(h * (tower.podiumRatio * 0.8), 0.28, h * 0.16);
    const spireBaseH = Math.max(0.26, h * 0.08);
    const shaftH = Math.min(h * 0.74, h - podiumH - spireBaseH - 0.24);
    const spireH = h - podiumH - shaftH - spireBaseH;
    pushSegment('spire-podium', podiumH, fx * 1.12, fz * 1.12);
    pushSegment('spire-shaft', shaftH, fx * (0.78 - taperAmt * 0.24), fz * (0.78 - taperAmt * 0.24));
    pushSegment('spire-base', spireBaseH, fx * 0.46, fz * 0.46);
    pushSegment('spire-tip', spireH, fx * 0.18, fz * 0.18);
  }

  if (segments.length > 0) {
    segments[segments.length - 1].isTop = true;
  }

  return segments;
}

// A band can cross two wings. Wrap their combined extent at its original elevation.
export function towerBands(segments: TowerSegmentSpec[], sequence: number, height: number) {
  const wobble = ((sequence % 17) - 8) * 0.0025;
  return [0.2, 0.42, 0.66, 0.86].map((fraction, i) => {
    const y = height * MathUtils.clamp(fraction + wobble * (i + 1), 0.12, 0.92);
    let left = Infinity, right = -Infinity, front = Infinity, back = -Infinity;
    for (const segment of segments) {
      if (Math.abs(segment.y - y) > segment.height / 2 + 0.0001) continue;
      const x = segment.ox ?? 0, z = segment.oz ?? 0;
      left = Math.min(left, x - segment.sx / 2);
      right = Math.max(right, x + segment.sx / 2);
      front = Math.min(front, z - segment.sz / 2);
      back = Math.max(back, z + segment.sz / 2);
    }
    return { x: (left + right) / 2, y, z: (front + back) / 2, w: (right - left) * 1.04, d: (back - front) * 1.04 };
  });
}
