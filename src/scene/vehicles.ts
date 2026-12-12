import { TRACE_BASE_Y } from './sceneMetrics';
import { BufferGeometry, Color, Float32BufferAttribute, MathUtils, type Matrix4 } from 'three';

export type Vehicle = {
  ax: number; az: number; bx: number; bz: number;
  phase: number; speed: number; yaw: number; y: number;
  sizeX: number; sizeY: number; sizeZ: number;
  emittedAt?: number;
};

export function positionVehicle(
  matrix: Matrix4, p: Vehicle, t: number, visibility: number, birth: number
) {
  const dx = p.bx - p.ax, dz = p.bz - p.az;
  const length = Math.hypot(dx, dz);
  const trim = length > 1e-6 ? Math.min(0.015 / length, 0.01) : 0;
  const u = MathUtils.lerp(trim, 1 - trim, (p.phase + t * p.speed) % 1);
  const yaw = length > 1e-6 && Number.isFinite(p.yaw) ? p.yaw : 0;
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const scale = MathUtils.lerp(0.56, 1, birth);
  const w = Math.max(0.096, p.sizeX * 0.98) * (1 + 0.05 * visibility) * scale;
  const h = Math.max(0.034, p.sizeY * 1.34) * (1 + 0.07 * visibility) * scale;
  const l = Math.max(0.26, p.sizeZ * 1.05) * (1 + 0.35 * visibility) * scale;
  // Local +Z follows the trace. Keep the tyres on the old body base plane.
  matrix.set(
    cos * w, 0, sin * l, p.ax + dx * u,
    0, h, 0, Math.max(TRACE_BASE_Y + 0.0118, p.y + 0.003),
    -sin * w, 0, cos * l, p.az + dz * u,
    0, 0, 0, 1
  );
}

type Point = [number, number, number];

export function buildVehicle(detail: 'near' | 'far' | 'lights') {
  const vertices: number[] = [], colors: number[] = [];
  const color = new Color();
  function quad(a: Point, b: Point, c: Point, d: Point, tint: string, endTint = tint) {
    for (const point of [a, b, c, a, c, d]) {
      vertices.push(...point);
      color.set(point === c || point === d ? endTint : tint);
      colors.push(color.r, color.g, color.b);
    }
  }
  if (detail === 'lights') {
    quad([-0.42, 0.06, 0.45], [0.42, 0.06, 0.45], [0.92, 0.06, 1.12], [-0.92, 0.06, 1.12], '#ffeac2', '#000000');
    quad([-0.4, 0.06, -0.46], [0.4, 0.06, -0.46], [0.62, 0.06, -0.76], [-0.62, 0.06, -0.76], '#ff562c', '#000000');
  } else {
    // Cross-sections from the rear bumper to the nose. The two levels share
    // the same contour so switching at a distance doesn't change the silhouette.
    const profile = [
      [-0.5, 0.83, 0.46], [-0.36, 0.98, 0.5], [-0.2, 1.64, 0.38],
      [0.08, 1.64, 0.38], [0.28, 0.93, 0.5], [0.5, 0.71, 0.43]
    ];
    const roof = ['#d4ad80', '#364051', '#fff4da', '#516378', '#fff7e2'];
    const section = (i: number, sign: number): Point => {
      const [z, y, x] = profile[i];
      return [sign * x, y, z];
    };
    for (let i = 0; i < roof.length; i++) {
      quad(section(i, -1), section(i, 1), section(i + 1, 1), section(i + 1, -1), roof[i], i === 3 ? '#1e2732' : roof[i]);
    }
    for (const side of [-1, 1]) {
      const a = section(1, side), b = section(4, side);
      const rear: Point = [side * 0.46, 0.18, -0.5], front: Point = [side * 0.43, 0.18, 0.5];
      quad(section(0, side), a, b, section(5, side), '#fbe8c7');
      quad(section(0, side), section(5, side), front, rear, '#e1c49b', '#645148');
      quad(a, section(2, side), section(3, side), b, '#29303d');
      if (detail === 'far') continue;
      const x = side * 0.505;
      quad([x, 0.96, -0.105], [x, 0.96, -0.077], [side * 0.39, 1.64, -0.077], [side * 0.39, 1.64, -0.105], '#ebd1aa');
      for (const z of [-0.31, 0.305]) {
        const tyre = '#19171b';
        const rim = (y: number, dz: number): Point => [x, y, z + dz];
        quad(rim(0, -0.022), rim(0, 0.022), rim(0.21, 0.05), rim(0.21, -0.05), tyre);
        quad(rim(0.21, -0.05), rim(0.21, 0.05), rim(0.53, 0.05), rim(0.53, -0.05), tyre);
        quad(rim(0.53, -0.05), rim(0.53, 0.05), rim(0.74, 0.022), rim(0.74, -0.022), tyre);
        const hub = x * 1.015;
        quad([hub, 0.15, z], [hub, 0.39, z + 0.036], [hub, 0.63, z], [hub, 0.39, z - 0.036], '#b8a693');
      }
    }
    for (const dir of [-1, 1]) {
      const i = dir > 0 ? 5 : 0, z = dir * 0.5, width = profile[i][2];
      quad(section(i, -1), section(i, 1), [width, 0.18, z], [-width, 0.18, z], '#443839');
      for (const side of [-1, 1]) {
        const x = side * width, y = profile[i][1];
        const lampZ = z * 1.01;
        quad([x, y, lampZ], [x * 0.28, y, lampZ], [x * 0.28, 0.39, lampZ], [x, 0.39, lampZ],
          dir > 0 ? '#fffef3' : '#ff5933');
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return geometry;
}
