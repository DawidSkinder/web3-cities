type Lot = { sequence: number; lotSequence?: number; x: number; z: number; footprintX: number; footprintZ: number };
type Street = { aSequence: number; bSequence: number; length: number; midX: number; midZ: number; yaw: number };

// Paint up to each lot entrance. The source endpoints and traffic stay unchanged.
// aSequence and bSequence are sorted by ID, not necessarily by travel direction.
export function streetSurfaces<T extends Street>(towers: Lot[], streets: T[]) {
  const lots = new Map(towers.map(t => [t.lotSequence ?? t.sequence, t]));
  return streets.map(street => {
    const a = lots.get(street.aSequence), b = lots.get(street.bSequence);
    if (!a || !b) return street;
    const dx = Math.sin(street.yaw), dz = Math.cos(street.yaw);
    const along = (t: Lot) => (t.x - street.midX) * dx + (t.z - street.midZ) * dz;
    const wall = (t: Lot) => Math.min(t.footprintX / Math.abs(dx), t.footprintZ / Math.abs(dz)) * 0.5;
    const [start, end] = along(a) < along(b) ? [a, b] : [b, a];
    const left = Math.max(-street.length / 2, along(start) + wall(start) - 0.08);
    const right = Math.min(street.length / 2, along(end) - wall(end) + 0.08);
    if (right - left < 0.4) return street;
    const offset = (left + right) / 2;
    return { ...street, length: right - left, midX: street.midX + dx * offset, midZ: street.midZ + dz * offset };
  });
}

export function addStreetEdges(shader: { vertexShader: string; fragmentShader: string }) {
  const declaration = '#include <common>\nvarying vec3 vStreet;';
  shader.vertexShader = shader.vertexShader.replace('#include <common>', declaration)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vStreet = vec3(position.x, position.z, length(instanceMatrix[2].xyz));`);
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', declaration)
    .replace('#include <opaque_fragment>', `
      float pixel = fwidth(vStreet.x);
      float distanceToWall = (0.5 - abs(vStreet.y)) * vStreet.z;
      float detail = 1. - smoothstep(0.13, 0.48, pixel);
      float edge = smoothstep(0.26 - pixel, 0.39 + pixel, abs(vStreet.x));
      float threshold = smoothstep(0.12, 0.46, distanceToWall);
      float reflection = 1. - smoothstep(0.015, 0.06, abs(distanceToWall - 0.20));
      diffuseColor.a *= mix(0.90, (0.22 + 0.78 * edge) * threshold + 0.38 * reflection, detail);
      #include <opaque_fragment>`);
}
