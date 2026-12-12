type Shader = { vertexShader: string; fragmentShader: string };

// All of the glass, mullions and window lights use the existing core draw.
// Use the final height for floor counts so windows don't reshuffle during growth.
export function addTowerFacade(shader: Shader) {
  const varyings = `
    varying vec2 vPanelUV;
    varying vec2 vBays;
    varying vec3 vFacade;
  `;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec3 facade;\n' + varyings)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vPanelUV = uv;
      float span = abs(normal.x) > 0.5 ? length(instanceMatrix[2].xyz) : length(instanceMatrix[0].xyz);
      float style = mod(floor(facade.x), 4.0);
      float columns = max(2.0, floor(span * (style == 1.0 ? 2.45 : 3.6) + 0.5));
      float floors = max(1.0, floor(facade.y * (style == 3.0 ? 2.0 : 2.65) + 0.5));
      vBays = vec2(columns, floors);
      vFacade = vec3(facade.x + 0.2 + dot(normal.xz, vec2(12., 28.)), normal.y, facade.z);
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
    if (vFacade.y > 0.5) {
      // Recessed mechanical deck and a narrow perimeter parapet.
      float border = min(margin.x, margin.y);
      float roof = smoothstep(0.05, 0.09, border) - smoothstep(0.24, 0.27, border);
      return base * (1.0 - 0.68 * roof);
    }
    if (detail <= 0.0 || vFacade.y < -0.5) return base;

    float style = mod(floor(vFacade.x), 4.0);
    vec2 bay = floor(grid);
    vec2 local = fract(grid);
    vec2 halfPane = vec2(0.335, 0.29);
    if (style == 1.0) halfPane = vec2(0.46, 0.215);
    if (style == 2.0) halfPane = vec2(0.235, 0.40);
    if (style == 3.0) halfPane = vec2(0.385, 0.355);
    vec2 aa = pixel * 0.48;
    vec2 glass = 1.0 - smoothstep(halfPane - aa, halfPane + aa, abs(local - 0.5));
    float trim = smoothstep(0.03, 0.105, min(margin.x, margin.y * vBays.y));
    float pane = glass.x * glass.y * trim;

    // Neighboring rooms sometimes share a lit floor, with darker service levels.
    float room = occupancy(bay);
    float floorLight = occupancy(vec2(-1.0, bay.y));
    float lit = smoothstep(0.70, 0.79, room * 0.7 + floorLight * 0.42);
    float service = 1.0 - step(0.5, mod(bay.y + 1.0, 9.0));
    vec3 light = mix(vec3(1., 0.52, 0.21), vec3(1., 0.88, 0.65), floorLight);
    vec3 glazing = base * (0.25 + 0.4 * room);
    glazing += light * (0.013 + lit * (0.20 + 0.32 * room)) * (1.0 - 0.97 * service) * vFacade.z;
    float sill = 1.0 - smoothstep(0.018, 0.04 + aa.y, abs(local.y - 0.08));
    vec3 wall = base * (0.82 + 0.22 * uv.y);
    wall += light * (0.007 * sill * (1.0 - smoothstep(0.055, 0.20, pixel.y))) * vFacade.z;
    return mix(base, mix(wall, glazing, pane), detail);
  }
`;
