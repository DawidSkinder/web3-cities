import { MathUtils, Vector3 } from 'three';

export type CinematicFlyoverSceneKind = 'crypto' | 'market';

export type CinematicFlyoverTarget = {
  sequence: number;
  x: number;
  z: number;
  height: number;
  radius?: number;
};

export type FlyoverTower = CinematicFlyoverTarget & {
  footprintX?: number;
  footprintZ?: number;
  usdNotional?: number;
  priceChangePercent?: number;
  quoteVolume24h?: number;
  isTopGainer?: boolean;
  isTopVolume?: boolean;
};

type Point = { x: number; z: number };
export type FlyoverPark = Point & { w: number; d: number };
type Shot = Point & {
  angle: number;
  distance: number;
  elevation: number;
  lookY: number;
};
type Obstacle = Required<CinematicFlyoverTarget>;

export type CinematicFlyoverPlan = {
  track: Shot[];
  totalDuration: number;
  secondsPerSpan: number;
  surveyed: number;
  ascent?: { first: number; frame: number; lead: Obstacle };
};

const { clamp, lerp } = MathUtils;
const origin = { x: 0, z: 0 };

function footprintRadius(tower: FlyoverTower) {
  // Include the widest podium and leave room for the near plane.
  return tower.radius ?? Math.max(1, Math.hypot(tower.footprintX ?? 2, tower.footprintZ ?? 2) * 0.6);
}

function asObstacle(tower: FlyoverTower): Obstacle {
  const { sequence, x, z, height } = tower;
  return { sequence, x, z, height, radius: footprintRadius(tower) };
}

/** The skyline lead and the activity the viewer sees on the way in, fixed at departure. */
export function pickCinematicFlyoverTargets(
  towers: readonly FlyoverTower[], { mode }: { mode: CinematicFlyoverSceneKind }
): CinematicFlyoverTarget[] {
  if (!towers.length) return [];
  const market = mode === 'market';
  const score = (t: FlyoverTower) => market ? t.priceChangePercent ?? t.height : t.height;
  const lead = (market && towers.find(t => t.isTopGainer)) ||
    towers.reduce((a, b) => score(b) >= score(a) ? b : a);
  const rest = towers.filter(t => t.sequence !== lead.sequence);
  if (!rest.length) return [asObstacle(lead)];
  const activity = (t: FlyoverTower) => market ? t.quoteVolume24h ?? 0 : t.usdNotional ?? t.height;
  const second = (market && rest.find(t => t.isTopVolume)) ||
    rest.reduce((a, b) => activity(b) > activity(a) ? b : a);
  return [asObstacle(lead), asObstacle(second)];
}

function shot(focus: Point, angle: number, distance: number, elevation: number, lookY: number): Shot {
  return { ...offset(focus, angle, distance), angle, distance, elevation, lookY };
}

function offset(from: Point, angle: number, along: number, across = 0): Point {
  const x = Math.sin(angle), z = Math.cos(angle);
  return { x: from.x + x * along + z * across, z: from.z + z * along - x * across };
}

// Travel shots specify the camera itself. The heading can lead the path through a bend.
function travel(eye: Point, angle: number, distance: number, elevation: number, lookY: number): Shot {
  return { ...eye, angle, distance, elevation, lookY };
}

function mix(a: Point, b: Point, weight: number): Point {
  return { x: lerp(a.x, b.x, weight), z: lerp(a.z, b.z, weight) };
}

// Uniform cubic B-spline. Adjacent spans share velocity and acceleration. Extrapolating
// the two outside controls makes the endpoints exact without braking at each shot.
function evaluate(track: Shot[], time: number, position: Vector3, target: Vector3) {
  const i = Math.min(Math.floor(time), track.length - 2);
  const t = time - i, u = 1 - t;
  const a = track[Math.max(i - 1, 0)], b = track[i], c = track[i + 1], d = track[Math.min(i + 2, track.length - 1)];
  let wa = u * u * u / 6, wd = t * t * t / 6;
  let wb = (4 - 6 * t * t + 3 * t * t * t) / 6;
  let wc = (4 - 6 * u * u + 3 * u * u * u) / 6;
  if (i === 0) { wb += 2 * wa; wc -= wa; wa = 0; }
  if (i === track.length - 2) { wc += 2 * wd; wb -= wd; wd = 0; }
  const x = wa * a.x + wb * b.x + wc * c.x + wd * d.x;
  const z = wa * a.z + wb * b.z + wc * c.z + wd * d.z;
  const height = wa * a.elevation + wb * b.elevation + wc * c.elevation + wd * d.elevation;
  const look = wa * a.lookY + wb * b.lookY + wc * c.lookY + wd * d.lookY;
  const angle = wa * a.angle + wb * b.angle + wc * c.angle + wd * d.angle;
  const distance = wa * a.distance + wb * b.distance + wc * c.distance + wd * d.distance;
  position.set(x, height, z);
  target.set(x - Math.sin(angle) * distance, look, z - Math.cos(angle) * distance);
}

export function sampleCinematicFlyoverPlan(
  plan: CinematicFlyoverPlan, seconds: number, position: Vector3, target: Vector3
) {
  const time = clamp(seconds / plan.secondsPerSpan, 0, plan.track.length - 1);
  evaluate(plan.track, time, position, target);
  return { complete: seconds >= plan.totalDuration };
}

/** How much of the sightline to the subject is interrupted by nearer roofs? */
function obstructions(camera: Vector3, aim: Vector3, towers: readonly Obstacle[], subject?: number) {
  const dx = aim.x - camera.x, dz = aim.z - camera.z;
  const lengthSq = dx * dx + dz * dz;
  let cost = 0;
  for (const tower of towers) {
    if (tower.sequence === subject) continue;
    const x = tower.x - camera.x, z = tower.z - camera.z;
    const t = (x * dx + z * dz) / lengthSq;
    if (t < 0 || t >= 1) continue;
    const margin = tower.radius + 1;
    const side = x * dz - z * dx;
    if (side * side > margin * margin * lengthSq) continue;
    const clearance = lerp(camera.y, aim.y, t) - tower.height;
    if (clearance < 2) cost += (1.2 - t) * clamp((2 - clearance) / 4, 0, 1);
  }
  return cost;
}

// Prefer a grove with a clear view through the trees towards the skyline. Some
// early Crypto cities have no parks, or only an enclosed one behind a tall block.
function parkApproach(parks: readonly FlyoverPark[], towers: Obstacle[], angle: number, radius: number) {
  let best: { park: FlyoverPark; sweep: number; distance: number } | undefined;
  let bestCost = Infinity;
  for (const park of parks) {
    const bearing = Math.atan2(park.x, park.z);
    const sweep = MathUtils.euclideanModulo(bearing - angle, Math.PI * 2);
    if (sweep < 0.52 || sweep > 3.2 || Math.hypot(park.x, park.z) < radius * 0.58) continue;
    const distance = clamp(Math.max(park.w, park.d) * 1.45, 6, 12);
    const x = Math.sin(bearing), z = Math.cos(bearing);
    if (towers.some(t => {
      const dx = t.x - park.x, dz = t.z - park.z;
      const along = clamp(dx * x + dz * z, 0, distance * 1.8);
      return Math.hypot(dx - along * x, dz - along * z) < t.radius + 2;
    })) continue;
    const cost = Math.abs(sweep - 1.95) - distance * 0.06 + Math.hypot(park.x, park.z) / radius;
    if (cost < bestCost) {
      bestCost = cost;
      best = { park, sweep, distance };
    }
  }
  return best;
}

// Pick a corridor across the middle. A slightly off-axis crossing is often much
// lower and more interesting than a straight line through the tallest block.
function crossing(entry: Point, angle: number, radius: number, towers: Obstacle[], height: number) {
  let best = { direction: angle, shift: 0 }, bestCost = Infinity;
  for (let turn = -2; turn <= 2; turn++) {
    const direction = angle + turn * 0.14;
    const x = Math.sin(direction), z = Math.cos(direction);
    for (let lane = -3; lane <= 3; lane++) {
      const shift = lane * radius * 0.07;
      let cost = (turn * turn + lane * lane) * 0.35;
      // Penalise sharp sidesteps between the park and the avenue.
      cost += 12 * ((entry.x * z - entry.z * x - shift) / radius) ** 2;
      for (const t of towers) {
        const along = t.x * x + t.z * z;
        if (along < -0.36 * radius || along > radius) continue;
        const margin = Math.abs(t.x * z - t.z * x - shift) - t.radius;
        if (margin < 4) cost += (4 - margin) * Math.max(0, t.height + 3 - height);
      }
      if (cost < bestCost) {
        bestCost = cost;
        best = { direction, shift };
      }
    }
  }
  return best;
}

function chooseAscent(routes: Shot[][], towers: Obstacle[], lead: CinematicFlyoverTarget) {
  const eye = new Vector3(), aim = new Vector3();
  let best = routes[0], bestCost = Infinity;
  for (const track of routes) {
    const turn = track[5].angle - track[0].angle;
    let cost = 1.5 * (turn - 2) ** 2;
    for (let time = 1; time <= 6.5; time += 0.5) {
      evaluate(track, time, eye, aim);
      if (time >= 3) {
        aim.set(lead.x, lead.height * 0.79, lead.z);
        cost += obstructions(eye, aim, towers, lead.sequence) * 3;
      }
      for (const t of towers) {
        if (eye.y > t.height + 5) continue;
        if ((eye.x - t.x) ** 2 + (eye.z - t.z) ** 2 < (t.radius + 5) ** 2) cost += 2;
      }
    }
    if (cost < bestCost) { best = track; bestCost = cost; }
  }
  return best;
}

// The two nearest controls contribute at least 5/6 of a cubic span. Give them
// enough lift to clear the roof even with both neighbours at their original height.
function clearRoofs(track: Shot[], towers: Obstacle[], first = 1) {
  const eye = new Vector3(), aim = new Vector3();
  const minimum = track.map(s => s.elevation);
  for (let i = first - 1; i < track.length - 1; i++) {
    // A spline stays inside its four controls. Discard distant blocks once per span.
    const support = track.slice(Math.max(0, i - 1), i + 3);
    const xs = support.map(s => s.x), zs = support.map(s => s.z);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
    const floor = Math.min(...support.map(s => s.elevation));
    const nearby = towers.filter(t => t.height + 3 > floor &&
      t.x + t.radius + 2.4 >= minX && t.x - t.radius - 2.4 <= maxX &&
      t.z + t.radius + 2.4 >= minZ && t.z - t.radius - 2.4 <= maxZ);
    if (!nearby.length) continue;
    const steps = Math.max(8, Math.ceil(Math.hypot(track[i + 1].x - track[i].x, track[i + 1].z - track[i].z)));
    for (let j = 0; j <= steps; j++) {
      evaluate(track, i + j / steps, eye, aim);
      for (const t of nearby) {
        if (eye.y > t.height + 3) continue;
        if ((eye.x - t.x) ** 2 + (eye.z - t.z) ** 2 > (t.radius + 2.4) ** 2) continue;
        const lift = (t.height + 3 - eye.y) * 1.2;
        for (let k = Math.max(first, i); k <= Math.min(track.length - 2, i + 1); k++) {
          minimum[k] = Math.max(minimum[k], track[k].elevation + lift);
        }
      }
    }
  }
  for (let i = first; i < track.length - 1; i++) {
    const s = track[i];
    s.elevation = minimum[i];
    s.lookY = Math.max(s.lookY, s.elevation - s.distance * 0.78);
  }
}

// A new Crypto block can arrive mid-shot. Only adjust controls that have not
// begun contributing yet. Never move the current camera or its active spline.
export function accountForNewTowers(plan: CinematicFlyoverPlan, seconds: number, towers: readonly FlyoverTower[]) {
  if (towers.length <= plan.surveyed) return;
  const first = Math.floor(seconds / plan.secondsPerSpan) + 3;
  const incoming = towers.slice(plan.surveyed).map(asObstacle);
  const ascent = plan.ascent;
  let obstacles = incoming;
  if (ascent && first <= ascent.first) {
    const next = incoming.reduce((a, b) => b.height >= a.height ? b : a, ascent.lead);
    if (next !== ascent.lead) {
      // The beacon moved before its close-up. Recompose only the unplayed arc.
      ascent.lead = next;
      obstacles = towers.map(asObstacle);
      const arc = landmarkArc(plan.track[ascent.first - 1], next, obstacles, ascent.frame, false,
        plan.track[plan.track.length - 1]);
      plan.track.splice(ascent.first, arc.length, ...arc);
    }
  }
  clearRoofs(plan.track, obstacles, first);
  plan.surveyed = towers.length;
}

export function orbitDimensions(boundsRadius: number, maxY: number, aspect = 16 / 9) {
  const size = Math.max(18, boundsRadius), height = Math.max(8, maxY);
  // Move closer and lower the aim with the eye. Keep room on narrow screens
  // and when a tall first block dominates a small footprint.
  const close = MathUtils.smoothstep(aspect, 1, 1.5) * (1 - MathUtils.smoothstep(height / size, 1, 1.8));
  return {
    distance: clamp((18 + size * 1.65 + height * 0.55) * (1 - 0.18 * close), 24, 170),
    elevation: clamp((8 + height * 0.9 + size * 0.22) * (1 - 0.22 * close), 10, 72),
    lookY: clamp((1.5 + height * 0.45) * (1 - 0.32 * close), 2, 30)
  };
}

function cityRadius(buildings: Obstacle[]) {
  return buildings.reduce((r, t) => Math.max(r, Math.hypot(t.x, t.z) + t.radius), 10);
}

function landmarkArc(
  turn: Shot, lead: CinematicFlyoverTarget, buildings: Obstacle[], frame: number, market: boolean,
  wide: ReturnType<typeof orbitDimensions>
) {
  // Turn above the far district, climb beside the landmark, then release the
  // close-up into a wide orbit. Give Market's floating ticker its own headroom.
  const radius = cityRadius(buildings);
  const skyline = buildings.reduce((h, t) => Math.max(h, t.height), 6);
  const approach = Math.max(radius + 14, skyline * 1.32);
  const home = (yaw: number) => shot(origin, yaw, wide.distance, wide.elevation, wide.lookY);
  const close = Math.max(16, lead.height * (market ? 0.91 : 0.79), (lead.radius ?? 2) * 5) * frame;
  const routes: Shot[][] = [];
  for (let step = 0; step <= 12; step++) {
    const arc = 1.36 + step * 0.1;
    const pan = (fraction: number) => turn.angle + arc * fraction;
    const crown = lead.height * (market ? 0.88 : 0.78);
    routes.push([
      turn,
      travel(offset(turn, turn.angle, 0, -radius * 0.14), pan(0.17), turn.distance * 1.15, skyline * 0.74, skyline * 0.43),
      shot(mix(origin, lead, 0.15), pan(0.38), approach * 0.67, skyline + 6, skyline * 0.38),
      shot(mix(origin, lead, 0.74), pan(0.6), close * 1.46, skyline * 0.91, crown * 0.88),
      shot(lead, pan(0.8), close, lead.height * 0.7 + 2, crown * 0.96),
      shot(lead, pan(1), close * 0.94, lead.height * 0.94 + 3, crown),
      shot(lead, pan(1) + 0.44, close * 1.16, lead.height * 1.17 + 5, crown),
      shot(mix(origin, lead, 0.62), pan(1) + 0.82, approach * 1.17, skyline + 11, skyline * 0.56),
      home(pan(1) + 1.16),
      home(pan(1) + 1.42)
    ]);
  }
  return chooseAscent(routes, buildings, lead).slice(1);
}

export function buildCinematicFlyoverPlan({
  targets, obstacles = targets, parks = [], startPosition, startTarget, boundsRadius, maxY,
  sceneKind = 'crypto', reducedMotion = false, aspect = 16 / 9
}: {
  targets: readonly CinematicFlyoverTarget[];
  obstacles?: readonly FlyoverTower[];
  parks?: readonly FlyoverPark[];
  startPosition: Vector3;
  startTarget: Vector3;
  boundsRadius: number;
  maxY: number;
  sceneKind?: CinematicFlyoverSceneKind;
  reducedMotion?: boolean;
  aspect?: number;
}): CinematicFlyoverPlan | null {
  if (!targets.length) return null;
  const lead = targets[0];
  const activity = targets[1] ?? lead;
  const market = sceneKind === 'market';
  const buildings = obstacles.map(asObstacle);
  const radius = cityRadius(buildings);
  const skyline = buildings.reduce((h, t) => Math.max(h, t.height), Math.max(6, lead.height));
  const dx = startPosition.x - startTarget.x, dz = startPosition.z - startTarget.z;
  const angle = Math.atan2(dx, dz);
  const start = shot(startTarget, angle, Math.max(0.01, Math.hypot(dx, dz)), startPosition.y, startTarget.y);
  const wide = orbitDimensions(boundsRadius, maxY, aspect);
  const frame = clamp(1.55 / aspect, 1, 1.48);
  const secondsPerSpan = reducedMotion ? 4 : market ? 3.2 : 3.1;
  let track: Shot[];
  let ascent: CinematicFlyoverPlan['ascent'];
  if (reducedMotion) {
    // Stay outside the city and use only a shallow change of altitude.
    const distance = Math.max(radius * 1.46, wide.distance * 0.82);
    track = [
      start, shot(mix(startTarget, origin, 0.5), angle + 0.16, lerp(start.distance, distance, 0.4),
        lerp(start.elevation, wide.elevation, 0.5), lerp(start.lookY, wide.lookY, 0.5)),
      shot(origin, angle + 0.38, distance, wide.elevation * 0.92, wide.lookY),
      shot(mix(origin, lead, 0.16), angle + 0.62, distance, wide.elevation * 0.84, wide.lookY),
      shot(origin, angle + 0.88, wide.distance, wide.elevation, wide.lookY),
      shot(origin, angle + 1.15, wide.distance, wide.elevation, wide.lookY)
    ];
  } else {
    // Establish the skyline, then drop to a low, lateral view of the outer blocks.
    const visit = parkApproach(parks, buildings, angle, radius);
    const sweep = visit?.sweep ?? 1.9;
    const yaw = (t: number) => angle + sweep * t;
    const approach = Math.max(radius + 14, skyline * 1.32);
    const street = radius + (market ? 11 : Math.max(16, skyline * 0.66));
    const district = mix(origin, activity, market ? 0.72 : 0.4);
    const low = market ? clamp(skyline * 0.12, 4, 8) : clamp(skyline * 0.19, 4, 11);
    const entry = visit?.park ?? offset(origin, yaw(1), radius * 0.92);
    const clearance = market ? 9 : clamp(skyline * 0.48, 7, 24);
    const { direction, shift } = crossing(entry, yaw(1), radius, buildings, clearance);
    const lane = (along: number) => offset(origin, direction, radius * along, shift);
    track = [
      start,
      shot(mix(startTarget, origin, 0.14), angle + Math.min(0.44, sweep * 0.32),
        lerp(start.distance, wide.distance, 0.12), lerp(start.elevation, wide.elevation, 0.16),
        lerp(start.lookY, wide.lookY, 0.16)),
      shot(mix(origin, district, 0.55), yaw(0.46), approach * 1.28 * frame, skyline * 0.96 + 6, skyline * 0.32),
      shot(district, yaw(0.66), approach * frame, skyline * 0.69 + 3, skyline * 0.22),
      travel(offset(origin, yaw(0.82), street + 3), yaw(0.82), street * 0.62, low * 1.95, low * 0.65),
      travel(offset(origin, yaw(0.93), street), yaw(0.93), street * 0.54, low, low * 0.86)
    ];
    if (visit) {
      // Slow down over the grove, keeping the walkers below the tree line in frame.
      const { park, distance } = visit;
      track.push(
        shot(park, yaw(1) - 0.14, distance * 1.56, low * 0.84, 1.3),
        shot(park, yaw(1), distance, distance * 0.48, 0.62),
        shot(park, yaw(1) + 0.12, distance * 0.66, distance * 0.4, 0.8)
      );
    }
    // Move the eye through the city centre, alternating a view down the streets
    // with level views between the roofs. Small cities have less ground to cover.
    const reach = clamp(radius * 0.37, 13, 30);
    track.push(
      travel(mix(entry, lane(0.78), 0.42), yaw(1), reach * 0.75, clearance * 0.86, 2.8),
      travel(lane(0.68), direction - 0.08, reach, clearance * 1.2, clearance * 0.62)
    );
    if (radius > 30) track.push(travel(lane(0.49), direction, reach, clearance, clearance * 0.9));
    track.push(
      travel(lane(0.29), direction + 0.08, reach, clearance * 0.88, clearance * 0.82),
      travel(lane(0.08), direction + 0.16, reach, clearance * 1.15, clearance * 0.48),
      travel(lane(-0.15), direction + 0.28, reach, clearance * 1.42, clearance * 0.45),
      travel(lane(-0.32), direction + 0.53, reach, Math.max(clearance * 1.7, skyline * 0.53), clearance)
    );

    if (!market) ascent = { first: track.length, frame, lead: asObstacle(lead) };
    track.push(...landmarkArc(track[track.length - 1], lead, buildings, frame, market, wide));
  }
  clearRoofs(track, buildings);
  return { track, secondsPerSpan, totalDuration: (track.length - 1) * secondsPerSpan, surveyed: obstacles.length, ascent };
}
