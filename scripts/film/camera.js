import { Vector3 } from 'three';
import { sampleCinematicFlyoverPlan } from './src/scene/cinematicFlyover';

const v = (x, y, z) => new Vector3(x, y, z);
export const unit = (x) => Math.min(1, Math.max(0, x));
export const smooth = (x) => unit(x) ** 2 * (3 - 2 * unit(x));
export const lerp = (a, b, p) => a + (b - a) * p;

export function frame(camera, set, shot, t, progress, vertical) {
  let eye,
    aim,
    fov = 42,
    shift = 0,
    roll = 0;
  const { hero: h, plan, props } = set;
  function orbit(x, z, y, d, e, a, offset = 0) {
    eye = v(x + Math.sin(a) * d, e, z + Math.cos(a) * d);
    aim = v(x, y, z);
    shift = offset;
  }
  switch (shot) {
    case 'birth': {
      const p = smooth((t - 2.8) / 2.86),
        angle = 1.38 + 0.112 * t - 0.42 * p;
      orbit(
        h.x * (1 - p),
        h.z * (1 - p),
        lerp(25.6 - 5.6 * smooth((t - 0.18) / 1.53), 12, p),
        lerp(26 + 40 * smooth((t + 0.05) / 2.3) + t, 108, p),
        lerp(23 + 2 * t, 47, p),
        angle,
        0.211 * (1 - p)
      );
      break;
    }
    case 'old':
    case 'new': {
      const glide = smooth((t - 2.67) / 1.82);
      const yaw = 0.56 + 0.122 * t - 0.04 * Math.max(0, t - 3.72);
      orbit(0, 0, lerp(18, 16, glide), lerp(107 - 6 * t, 113, glide), lerp(30 - 2.8 * t, 44, glide), yaw);
      fov = 42 + glide * 6;
      break;
    }
    case 'market':
      orbit(0, 0, 16, 138 - 3 * t, 51 - 2 * t, 1.05 + 0.096 * t);
      fov = 47;
      break;
    case 'hover':
      orbit(h.x, h.z, 27, 71 - 1.2 * t, 40 - 1.3 * t, 1.69 + 0.128 * t, -0.205);
      break;
    case 'choose':
      orbit(0, 0, 12, 148, 72, 0.19 + t * 0.12, -0.13);
      break;
    case 'coin':
      orbit(h.x, h.z, 24.8, 23 - 0.68 * t, 27.2 - 1.1 * t, 1.18 + 0.118 * t, 0.172);
      break;
    case 'press':
      orbit(0, 0, 16, 113 - 3 * t, 44 - 1.6 * t, 1.73 + 0.119 * t);
      fov = 48;
      break;
    case 'street': {
      const c = props.trafficParticles[8];
      const u = (c.phase + (9 + t) * c.speed) % 1;
      const x = lerp(c.ax, c.bx, u),
        z = lerp(c.az, c.bz, u);
      const a = c.yaw + 2.64 - 0.95 * progress;
      const dist = 1.48 - 0.6 * progress;
      eye = v(x + Math.sin(a) * dist, 0.38 - 0.22 * progress, z + Math.cos(a) * dist);
      aim = v(x, 0.132, z);
      fov = 52;
      break;
    }
    case 'flight':
      sampleCinematicFlyoverPlan(plan, t, (eye = v()), (aim = v()));
      fov = 50;
      break;
    case 'end':
      orbit(0, 0, 18, 123 + 3 * t, 38 + t, 0.55 + 0.102 * t, 0.225);
      break;
    case 'dive':
      orbit(0, 0, 7, 24 + 16 * progress, 39 + 43 * progress, 2.4 + 1.05 * progress);
      roll = 0.25 * (1 - progress);
      fov = 56;
      break;
  }
  let w = 1920,
    height = 1080,
    drop = 0;
  if (vertical) {
    w = 1080;
    height = 1920;
    shift = 0;
    switch (shot) {
      case 'birth': {
        const p = smooth((t - 2.8) / 2.86);
        eye.lerp(aim, -0.31 - 0.05 * p);
        fov = 49 + p * 7;
        drop = 0.115 - 0.083 * p;
        break;
      }
      case 'old':
      case 'new': {
        const p = smooth((t - 2.67) / 1.82);
        eye.lerp(aim, -0.64 * p);
        fov = 54 + p * 2;
        drop = 0.044 - 0.079 * p;
        break;
      }
      case 'market':
        orbit(0, 0, 13, 225 - 5 * t, 84, 1.05 + 0.096 * t);
        fov = 56;
        drop = -0.042;
        break;
      case 'hover':
        orbit(h.x, h.z, 27, 90 - 1.6 * t, 37 - 1.6 * t, 1.69 + 0.128 * t, -0.04);
        fov = 50;
        drop = -0.024;
        break;
      case 'choose':
        fov = 50;
        break;
      case 'press':
        eye.lerp(aim, -0.64);
        fov = 56;
        drop = -0.035 + 0.14 * smooth((progress - 0.35) / 0.38) * (1 - smooth((progress - 0.88) / 0.16));
        break;
      case 'coin':
        fov = 49;
        drop = -0.04;
        break;
      case 'street':
        fov = 68;
        break;
      case 'flight':
        fov = 67;
        break;
      case 'dive':
        fov = 72;
        break;
      case 'end':
        orbit(0, 0, 16, 146 + 3 * t, 46, 0.55 + 0.102 * t);
        fov = 56;
        drop = 0.103;
        break;
    }
  }
  camera.fov = fov;
  camera.near = 0.04;
  camera.clearViewOffset();
  camera.position.copy(eye);
  camera.lookAt(aim);
  camera.rotateZ(roll);
  camera.setViewOffset(w, height, -shift * w, -drop * height, w, height);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
