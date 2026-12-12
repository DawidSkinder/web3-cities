import { MathUtils } from 'three';

export type Park = {
  id: string; x: number; z: number; w: number; d: number; yaw: number; seed: number;
  treeStart: number; treeCount: number; emittedAt: number; edgeColor: string;
};
export type Tree = { x: number; z: number };

type Point = { x: number; z: number };
type Walker = Point & {
  target: Point;
  speed: number;
  yaw: number;
  heading: number;
  travelled: number;
  swing: number;
  wait: number;
};

const clearance = 0.16;

function nearSegment(point: Point, a: Point, b: Point) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const lengthSq = dx * dx + dz * dz;
  const px = point.x - a.x, pz = point.z - a.z;
  const t = lengthSq ? MathUtils.clamp((px * dx + pz * dz) / lengthSq, 0, 1) : 0;
  return (px - t * dx) ** 2 + (pz - t * dz) ** 2 < clearance ** 2;
}

function side(a: Point, b: Point, p: Point) {
  return (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);
}

// Reserve only the unfinished part of the other person's walk.
function pathsConflict(a: Point, b: Point, c: Point, d: Point) {
  return nearSegment(a, c, d) || nearSegment(b, c, d) || nearSegment(c, a, b) || nearSegment(d, a, b)
    || (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0);
}

export function createParkWalk(park: Park, trees: Tree[]) {
  const walkers: Walker[] = [];
  const trunks = trees.slice(park.treeStart, park.treeStart + park.treeCount);
  const cos = Math.cos(park.yaw), sin = Math.sin(park.yaw);
  // A new visit gets a different walk. Sampling only at turns keeps it steady between frames.
  let seed = park.seed ^ Math.floor(park.emittedAt);
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function destination() {
    // The rotated ellipse is convex, so whole segments stay within the planted lot.
    const angle = random() * Math.PI * 2;
    const r = Math.sqrt(random()) * 0.46;
    const x = Math.cos(angle) * r * park.w, z = Math.sin(angle) * r * park.d;
    return { x: park.x + x * cos - z * sin, z: park.z + x * sin + z * cos };
  }

  if (Math.min(park.w, park.d) >= 1.5) {
    for (let attempt = 0; attempt < 32 && walkers.length < 2; attempt++) {
      const start = destination();
      if (trunks.some(tree => nearSegment(tree, start, start))) continue;
      if (walkers.length && Math.hypot(walkers[0].x - start.x, walkers[0].z - start.z) < 0.65) continue;
      walkers.push({ ...start, target: start, speed: 0.115 + random() * 0.05, yaw: 0, heading: 0,
        travelled: 0, swing: 0, wait: 0 });
    }
  }

  function chooseLeg(walker: Walker, other: Walker | undefined) {
    for (let attempt = 0; attempt < 32; attempt++) {
      const next = destination();
      const dx = next.x - walker.x, dz = next.z - walker.z;
      if (dx * dx + dz * dz < 0.45 ** 2) continue;
      const heading = Math.atan2(dx, dz);
      if (walker.travelled && Math.abs(Math.sin(heading - walker.yaw)) < 0.22) continue;
      if (other && pathsConflict(walker, next, other, other.target)) continue;
      if (trunks.some(tree => nearSegment(tree, walker, next))) continue;
      walker.target = next;
      walker.heading = heading;
      if (!walker.travelled) walker.yaw = heading;
      return;
    }
    // A crowded patch can open up as the companion moves on.
    walker.wait = 0.5;
  }

  function advance(delta: number) {
    if (delta <= 0) return;
    for (let i = 0; i < walkers.length; i++) {
      const walker = walkers[i];
      if (walker.wait > 0) {
        walker.wait -= delta;
        continue;
      }
      if (walker.x === walker.target.x && walker.z === walker.target.z) {
        chooseLeg(walker, walkers[1 - i]);
        if (walker.wait > 0) continue;
      }
      let pace = 1;
      if (walker.heading !== walker.yaw) {
        const angle = walker.heading - walker.yaw;
        const turn = Math.atan2(Math.sin(angle), Math.cos(angle));
        const limit = 5 * delta;
        if (Math.abs(turn) <= limit) walker.yaw = walker.heading;
        else walker.yaw += Math.sign(turn) * limit;
        pace = Math.max(0, Math.cos(turn));
      }
      const dx = walker.target.x - walker.x, dz = walker.target.z - walker.z;
      const remaining = Math.hypot(dx, dz);
      const step = Math.min(remaining, walker.speed * delta * pace);
      if (step === remaining) {
        walker.x = walker.target.x;
        walker.z = walker.target.z;
      } else {
        walker.x += dx * step / remaining;
        walker.z += dz * step / remaining;
      }
      walker.travelled += step;
      walker.swing = Math.sin(walker.travelled * 46) * 0.42 * pace * MathUtils.smoothstep(remaining - step, 0, 0.06);
    }
  }
  return { park, trunks, walkers, advance };
}
