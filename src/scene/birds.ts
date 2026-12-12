import {
  BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Euler, Float32BufferAttribute,
  InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, MeshBasicMaterial, Quaternion, Vector3
} from 'three';

type Point = [number, number, number];
const shoulder = 0.036;
const wrist = 0.23;

// Local +Z points along the flight path. Only the wings are skinned. Each vertex
// stores the span contributed by the upper wing and the outer flight feathers.
function birdGeometry() {
  const positions: number[] = [], colors: number[] = [], spans: number[] = [];
  const color = new Color();
  function face(a: Point, b: Point, c: Point, tint: number, wing = false) {
    // Keep both mirrored wings facing upwards, including the individual primaries.
    if (wing && (b[2] - a[2]) * (c[0] - a[0]) < (b[0] - a[0]) * (c[2] - a[2])) [b, c] = [c, b];
    color.setHex(tint);
    for (const point of [a, b, c]) {
      positions.push(...point);
      colors.push(color.r, color.g, color.b);
      const x = wing ? Math.abs(point[0]) : shoulder;
      spans.push(Math.min(x, wrist) - shoulder, Math.max(0, x - wrist));
    }
  }

  // Cross sections from the rump through the breast, throat and crown to the bill.
  function ring(z: number, y: number, width: number, height: number): Point[] {
    return [[0, y + height, z], [width, y, z], [0, y - height, z], [-width, y, z]];
  }
  const body = [
    ring(-0.15, 0.006, 0.022, 0.018), ring(-0.04, 0, 0.054, 0.052),
    ring(0.06, -0.003, 0.052, 0.056), ring(0.119, 0.014, 0.032, 0.033),
    ring(0.157, 0.029, 0.039, 0.042), ring(0.192, 0.026, 0.026, 0.024)
  ];
  for (let i = 0; i < body.length - 1; i++) {
    const back = body[i], front = body[i + 1];
    for (let j = 0; j < 4; j++) {
      const k = (j + 1) % 4;
      const upper = j === 0 || j === 3;
      face(back[j], front[j], back[k], upper ? (i < 2 ? 0xb9a893 : 0xfff3d9) : 0xd0bda6);
      face(front[j], front[k], back[k], upper ? (i < 2 ? 0xd6c6b0 : 0xfff9ea) : 0xe9dbc6);
    }
  }
  face(body[0][0], body[0][1], body[0][2], 0xb9a893);
  face(body[0][0], body[0][2], body[0][3], 0xb9a893);
  for (const [j, point] of body[5].entries()) {
    face(point, body[5][(j + 1) % 4], [0, 0.019, 0.263], j === 0 || j === 3 ? 0xffba57 : 0xca7635);
  }
  for (const side of [-1, 1]) {
    const p = (x: number, y: number, z: number): Point => [side * x, y, z];
    face(p(0.036, 0.035, 0.151), p(0.04, 0.028, 0.158), p(0.034, 0.036, 0.167), 0x281e17);
    // Fanned tail with a small notch in the centre.
    face(p(0, 0.02, -0.1), p(0.083, 0.006, -0.252), p(0, 0.018, -0.225), 0xf0dfc7);
    face(p(0, 0.02, -0.1), p(0.039, 0, -0.096), p(0.083, 0.006, -0.252), 0xb6a48f);

    const root = p(shoulder, 0.01, 0.079), rear = p(shoulder, 0.01, -0.102);
    const elbow = p(0.15, 0.031, 0.024), trailing = p(0.151, 0.002, -0.126);
    const joint = p(wrist, 0.016, 0.104), fold = p(wrist, 0.014, -0.029);
    const leading = p(0.379, 0.011, 0.035);
    face(root, joint, elbow, 0xf6e9d5, true);
    face(root, elbow, rear, 0xd5c4af, true);
    face(rear, elbow, trailing, 0xb4a591, true);
    face(elbow, joint, fold, 0xe5d7c6, true);
    face(elbow, fold, trailing, 0xc3b29f, true);
    face(joint, leading, fold, 0xf0dfc7, true);
    // Swept, separated primaries remain recognisable from overhead.
    const feathers = [
      leading, p(0.507, 0, -0.099), p(0.42, 0, -0.057), p(0.473, -0.005, -0.127),
      p(0.373, 0, -0.076), p(0.414, -0.006, -0.141), p(0.32, 0, -0.085),
      p(0.343, -0.006, -0.143), p(0.243, -0.004, -0.106), trailing
    ];
    const plumage = [0x968577, 0x675b55, 0x84746b, 0x6a5d53, 0xa59585, 0x8c7c70, 0xc3b3a0, 0xb3a38e, 0xcebfac];
    for (let j = 0; j < plumage.length; j++) face(fold, feathers[j], feathers[j + 1], plumage[j], true);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setAttribute('wingSpan', new Float32BufferAttribute(spans, 2));
  return geometry;
}

export function createBirdFlock(capacity: number) {
  const geometry = birdGeometry();
  const stroke = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(DynamicDrawUsage);
  geometry.setAttribute('wingStroke', stroke);
  const material = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false });
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vWing;')
      .replace('#include <opaque_fragment>', `
        outgoingLight *= mix(1., gl_FrontFacing ? 0.72 : 1.42, vWing);
        #include <opaque_fragment>`);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 wingSpan;\nattribute vec4 wingStroke; varying float vWing;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vWing = smoothstep(0., 0.08, wingSpan.x);
        vec2 bend = wingSpan.x * wingStroke.xy + wingSpan.y * wingStroke.zw;
        transformed.x += sign(position.x) * bend.x;
        transformed.y += bend.y;`);
  };
  const mesh = new InstancedMesh(geometry, material, capacity);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  const tint = new Color();
  mesh.setColorAt(0, tint);
  mesh.instanceColor!.setUsage(DynamicDrawUsage);
  const matrix = new Matrix4(), position = new Vector3(), scale = new Vector3();
  const rotation = new Euler(0, 0, 0, 'YXZ'), quaternion = new Quaternion();

  function pose(i: number, x: number, y: number, z: number, yaw: number, climb: number,
    turn: number, size: number, phase: number, worldPerPixel: number) {
    // The wrist trails the shoulder. A slower cycle
    // alternates active beats and a shallow gull-wing glide.
    const effort = MathUtils.smoothstep(Math.sin(phase * 0.23), -0.6, 0.45);
    const inner = 0.21 + effort * Math.sin(phase) * 0.64;
    const outer = -0.25 + effort * Math.sin(phase - 0.78) * 0.85;
    stroke.setXYZW(i, Math.cos(inner) - 1, Math.sin(inner), Math.cos(outer) - 1, Math.sin(outer));
    rotation.set(-MathUtils.clamp(climb, -0.32, 0.32), yaw, turn * 1.15);
    position.set(x, y, z);
    matrix.compose(position, quaternion.setFromEuler(rotation), scale.setScalar(size));
    mesh.setMatrixAt(i, matrix);
    // Preserve the quiet, distant silhouettes without washing out overlapping wings.
    mesh.setColorAt(i, tint.setScalar(0.38 + 0.62 * MathUtils.smoothstep(size / worldPerPixel, 4, 28)));
  }

  function update(count: number) {
    mesh.count = count;
    if (!count) return;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
    stroke.needsUpdate = true;
  }
  function dispose() {
    mesh.dispose();
    geometry.dispose();
    material.dispose();
  }
  return { mesh, pose, update, dispose };
}
