import { MathUtils, Vector3, type Camera, type Object3D } from 'three';

const vertical = new Vector3(0, 1, 0);
const axis = new Vector3();
const topNormal = new Vector3();

// The beam is a unit-height cylinder centred at the origin. Its parent is in world space.
export function fitTowerBeam(
  beam: Object3D, camera: Camera, x: number, y: number, z: number, radius: number, progress = 1
) {
  // At the upper edge clip.y == clip.w. Rotate that plane's normal into the scene
  // using the current pose, before the renderer updates the camera's world matrix.
  const projection = camera.projectionMatrix.elements;
  topNormal.set(0, projection[5], projection[9] + 1).normalize().applyQuaternion(camera.quaternion);
  axis.copy(vertical).applyQuaternion(camera.quaternion);
  // Stay vertical in normal views. Near overhead, lean towards screen up so
  // the cylinder cannot run straight into the lens.
  axis.lerp(vertical, MathUtils.smoothstep(axis.y, 0.35, 0.72)).normalize();
  beam.position.set(x, y, z);
  const gap = topNormal.dot(camera.position) - topNormal.dot(beam.position);
  const length = (gap + radius) / topNormal.dot(axis);
  beam.visible = length > 0;
  if (!beam.visible) return;
  // Keep the entire upper rim outside the frame, including during a record flash.
  beam.quaternion.setFromUnitVectors(vertical, axis);
  beam.scale.y = length * progress;
  beam.position.addScaledVector(axis, length - beam.scale.y / 2);
}
