import { MathUtils, type Camera, type Vector3 } from 'three';
import type { CityMode } from '../lib/cityMode';

const cityStyle: Record<CityMode, number> = { top200: 0, btc: 1, eth: 2, sol: 3, bnb: 4, xrp: 5, lunc: 6 };
type Segment = { y: number; height: number; ox?: number; oz?: number };

export function districtMotif(districtId: number) {
  return districtId % 3;
}

// The integer identifies the building detail. The lower half of the fractional
// range holds the rise clock, leaving space before the next integer.
export function facadeStyle(mode: CityMode, districtId: number, segment: Segment) {
  return cityStyle[mode] + 8 * districtMotif(districtId) + (segment.y - segment.height / 2 < 0.0001 ? 32 : 0);
}

export function projectedDetail(camera: Camera, height: number, position: Vector3, width: number) {
  const view = camera.matrixWorldInverse.elements;
  const depth = -(view[2] * position.x + view[6] * position.y + view[10] * position.z + view[14]);
  const pixels = height * camera.projectionMatrix.elements[5] * 0.5 * width / Math.max(0.01, depth);
  return MathUtils.smoothstep(pixels, 8, 48);
}

export function setTowerRoof(roof: Pick<Vector3, 'x' | 'y' | 'z'>, position: Vector3, top: Segment, rise: number) {
  roof.x = position.x + (top.ox ?? 0);
  roof.y = position.y + (top.y + top.height / 2) * rise;
  roof.z = position.z + (top.oz ?? 0);
}

type Shader = { vertexShader: string; fragmentShader: string };

// All of the glass, mullions and window lights use the existing core draw.
// Use the final height for floor counts so windows don't reshuffle during growth.
export function addTowerFacade(shader: Shader) {
  const varyings = `
    varying vec2 vPanelUV;
    varying vec2 vBays;
    varying vec4 vFacade;
    flat varying vec4 vArchitecture;
  `;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec4 facade;\n' + varyings)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vPanelUV = uv;
      float span = abs(normal.x) > 0.5 ? length(instanceMatrix[2].xyz) : length(instanceMatrix[0].xyz);
      float style = mod(floor(facade.x), 4.0);
      float columns = max(2.0, floor(span * (style == 1.0 ? 2.45 : 3.6) + 0.5));
      float floors = max(1.0, floor(facade.y * (style == 3.0 ? 2.0 : 2.65) + 0.5));
      vBays = vec2(columns, floors);
      float code = floor(facade.w);
      vArchitecture = vec4(mod(code, 8.), mod(floor(code / 8.), 4.), step(32., code), fract(facade.w) * 2.);
      vFacade = vec4(facade.x + 0.2 + dot(normal.xz, vec2(12., 28.)), normal.y, facade.z, normal.x);
    `);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\n' + varyings + facadeFunctions)
    .replace('#include <opaque_fragment>', `
      outgoingLight = facadeColor(outgoingLight);
      #include <opaque_fragment>`);
}

const facadeFunctions = `
  float occupancy(vec2 bay) {
    float seed = floor(vFacade.x * 8.0);
    vec3 p = fract(vec3(bay.x, bay.y, seed) * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  vec3 facadeColor(vec3 base) {
    vec2 uv = vPanelUV;
    vec2 margin = min(uv, 1.0 - uv);
    vec2 grid = uv * vBays;
    vec2 pixel = max(fwidth(grid), vec2(0.0001));
    float detail = 1.0 - smoothstep(0.24, 0.70, max(pixel.x, pixel.y));
    float city = vArchitecture.x, motif = vArchitecture.y;
    float rise = vArchitecture.w;
    float settle = smoothstep(0.13, 0.78, rise);
    float strength = city == 0. ? 0.32 : 1.;
    base *= 1. - strength * (1. - settle) * (0.82 + 0.15 * uv.y);
    vec3 metal = vec3(1., 0.48, 0.14);
    if (city == 2.) metal = vec3(0.67, 0.78, 1.);
    if (city == 3.) metal = vec3(0.18, 1., 0.76);
    if (city == 4.) metal = vec3(1., 0.69, 0.13);
    if (city == 5.) metal = vec3(0.82, 0.90, 1.);
    if (city == 6.) metal = vec3(0.21, 0.79, 1.);
    metal *= vFacade.z;

    if (vFacade.y > 0.5) {
      float edge = min(margin.x, margin.y);
      vec2 roofPixel = pixel / vBays;
      float aa = max(roofPixel.x, roofPixel.y);
      float inset = city == 4. ? 0.10 : 0.16;
      float well = smoothstep(inset - aa, inset + aa, edge);
      vec2 d = abs(uv - 0.5);
      float slot = vBays.x >= 6. ? abs(d.x - 0.13) : d.x;
      float width = vBays.x <= 2. ? 0.035 : (vBays.x < 6. ? 0.11 : 0.045);
      float vent = 1. - smoothstep(-aa, aa, max(slot - width, d.y - 0.18));
      float trim = 1. - smoothstep(0.02, 0.035 + aa, abs(edge - 0.07));
      vec3 deck = base * (0.83 - 0.70 * well) + metal * (0.14 * trim + vent * well * (city == 1. ? 0.55 : 0.30));
      return mix(base * 0.76, deck, 1. - smoothstep(0.045, 0.18, aa));
    }
    if (vFacade.y < -0.5) return base;

    bool ground = vArchitecture.z > 0.5;
    if (ground && rise < 0.38) {
      // Short opposing corner strokes trace the lot before the rooms appear.
      float corner = (1. - smoothstep(0.16, 0.19, abs(vFacade.w) > 0.5 ? uv.x : 1. - uv.x)) * (1. - smoothstep(0.07, 0.15, grid.y));
      base += metal * strength * corner * (1. - smoothstep(0.12, 0.38, rise));
    }
    if (detail <= 0.) return base;
    float style = mod(floor(vFacade.x), 4.0);
    float x = abs(uv.x - 0.5);
    float px = pixel.x / vBays.x;
    float lobby = vBays.x >= 6. && vBays.y >= 4. ? 2. : 1.;
    if (ground && grid.y < lobby) {
      float y = grid.y / lobby;
      float dy = pixel.y / lobby;
      float halfWidth = lobby == 2. ? (style == 1. ? 0.34 : style == 2. ? 0.18 : 0.25) : 0.14;
      float entrance = abs(vFacade.w) == mod(style, 2.) ? 1. : 0.42;
      float opening = 1. - smoothstep(halfWidth - px, halfWidth + px, x);
      float glass = opening * (1. - smoothstep(0.67 - dy, 0.67 + dy, y));
      float pier = 1. - smoothstep(0.014, 0.022 + px, abs(x - halfWidth));
      if (motif == 0.) pier += 1. - smoothstep(0.008, 0.014 + px, abs(x - halfWidth - 0.055));
      if (lobby == 2.) glass *= smoothstep(0.012, 0.019 + px, min(x, abs(x - halfWidth * 0.52)));
      float lintel = abs(y - 0.77);
      if (city == 4. || motif == 1.) lintel = abs(lintel - 0.075);
      float cap = (1. - smoothstep(0.026, 0.044 + dy, lintel)) * (1. - smoothstep(halfWidth + 0.06, halfWidth + 0.08 + px, x));
      vec3 stone = base * (0.29 + 0.27 * smoothstep(0.87, 0.95, y));
      vec3 entry = metal * (0.16 * pier + 0.44 * cap) + vec3(1., 0.59, 0.28) * glass * (0.25 - y * 0.26) * vFacade.z;
      entry *= entrance;
      if (lobby == 2. && y > 0.46 && y < 0.52) entry *= 0.48;
      float arrival = smoothstep(0.5, 0.84, rise) * (1. + 0.38 * strength * (1. - smoothstep(0.84, 1., rise)));
      return mix(base, stone + entry * arrival, detail);
    }
    vec2 bay = floor(grid);
    vec2 local = fract(grid);
    vec2 halfPane = vec2(0.335, 0.29);
    if (style == 1.0) halfPane = vec2(0.46, 0.215);
    if (style == 2.0) halfPane = vec2(0.235, 0.40);
    if (style == 3.0) halfPane = vec2(0.385, 0.355);
    if (city == 2. || city == 3.) halfPane = vec2(0.32, 0.41);
    vec2 aa = pixel * 0.48;
    vec2 glass = 1.0 - smoothstep(halfPane - aa, halfPane + aa, abs(local - 0.5));
    float trim = smoothstep(0.03, 0.105, min(margin.x, margin.y * vBays.y));
    float pane = glass.x * glass.y * trim;

    // Neighboring rooms sometimes share a lit floor, with darker service levels.
    float room = occupancy(bay);
    float floorLight = occupancy(vec2(-1.0, bay.y));
    float lit = smoothstep(0.70, 0.79, room * 0.7 + floorLight * 0.42);
    float service = 1.0 - step(0.5, mod(bay.y + 1.0, 9.0));
    // A continuous clerestory on the ribbon-window family.
    if (style == 1. && floorLight > 0.89) {
      pane = glass.y * trim;
      lit = 0.52;
    }
    float rooms = smoothstep(0.48, 0.85, rise - 0.14 * floorLight);
    lit *= rooms;
    vec3 light = mix(vec3(1., 0.52, 0.21), vec3(1., 0.88, 0.65), floorLight);
    vec3 glazing = base * (0.25 + 0.4 * room);
    glazing += light * (0.013 + lit * (0.20 + 0.32 * room)) * (1.0 - 0.97 * service) * vFacade.z;
    float sill = 1.0 - smoothstep(0.018, 0.04 + aa.y, abs(local.y - 0.08));
    vec3 wall = base * (0.82 + 0.22 * uv.y);
    wall += light * (0.007 * sill * (1.0 - smoothstep(0.055, 0.20, pixel.y))) * vFacade.z;
    float mullion = 1. - smoothstep(0.022, 0.035 + aa.x, abs(local.x - 0.1));
    float fine = 1. - smoothstep(0.08, 0.32, max(pixel.x, pixel.y));
    if (city == 3.) glazing += vec3(0.038, 0.008, 0.064);
    if (city == 5.) wall *= 0.62;
    vec3 face = mix(wall, glazing, pane);
    if (city == 2. || city == 3. || city == 5.) {
      face += metal * (city == 5. ? 0.08 : 0.14) * mullion * fine;
    }
    if (city == 6.) service = 1. - step(0.5, mod(bay.y + 1., 5.));
    if (motif == 2. && bay.y == vBays.y - 1.) service = 1.;
    if (service > 0.) {
      float slat = 1. - smoothstep(0.036, 0.056 + aa.y, abs(abs(local.y - 0.5) - 0.16));
      face = base * 0.32 + metal * (city == 6. ? 0.32 : 0.10) * slat * fine;
    }
    return mix(base, face, detail * settle);
  }
`;
