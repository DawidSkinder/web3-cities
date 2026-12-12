import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { MathUtils, Vector3 } from 'three';
import {
  accountForNewTowers, buildCinematicFlyoverPlan, orbitDimensions, sampleCinematicFlyoverPlan,
  type CinematicFlyoverPlan, type CinematicFlyoverSceneKind, type CinematicFlyoverTarget, type FlyoverPark, type FlyoverTower
} from './cinematicFlyover';
import { RUNTIME_QUALITY_CONFIG } from './runtimeQuality';
import { distanceVisibilityCurve } from './sceneMetrics';

export type CameraDebugSnapshot = {
  camDist: number;
  visCurve: number;
};

type CameraMode = 'auto' | 'user' | 'focus' | 'flyover';

export type CameraFocusTarget = {
  sequence: number;
  x: number;
  z: number;
  height: number;
};

type OrbitState = {
  angle: number;
  distance: number;
  elevation: number;
  lookY: number;
};

function wrapAngleRad(value: number) {
  const twoPi = Math.PI * 2;
  let a = (value + Math.PI) % twoPi;
  if (a < 0) a += twoPi;
  return a - Math.PI;
}

function dampAngleRad(current: number, target: number, lambda: number, delta: number) {
  const diff = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + diff * (1 - Math.exp(-lambda * delta));
}

const autoPositionDamp = 1.8;
const autoOrbitDamp = 1.6;

export function CityCamera({
  sceneKind,
  bounds,
  focusTarget,
  onClearFocusTarget,
  onCameraDebug,
  flyoverTargets,
  flyoverObstacles,
  flyoverParks,
  flyoverSignal = 0,
  onFlyoverActiveChange,
  storyBeatUntilMs = 0,
  cancelFlyoverSignal = 0,
  resetSignal = 0,
  zoomInSignal = 0,
  zoomOutSignal = 0
}: {
  sceneKind: CinematicFlyoverSceneKind;
  bounds: { radius: number; maxY: number };
  focusTarget?: CameraFocusTarget | null;
  onClearFocusTarget?: () => void;
  onCameraDebug?: (snapshot: CameraDebugSnapshot) => void;
  flyoverTargets?: readonly CinematicFlyoverTarget[];
  flyoverObstacles?: readonly FlyoverTower[];
  flyoverParks?: readonly FlyoverPark[];
  flyoverSignal?: number;
  onFlyoverActiveChange?: (active: boolean) => void;
  storyBeatUntilMs?: number;
  cancelFlyoverSignal?: number;
  resetSignal?: number;
  zoomInSignal?: number;
  zoomOutSignal?: number;
}) {
  const { camera, gl, size } = useThree();
  const { desiredPosition, desiredTarget, smoothPosition, smoothTarget, tempDir } = useMemo(() => ({
    desiredPosition: new Vector3(), desiredTarget: new Vector3(),
    smoothPosition: new Vector3(), smoothTarget: new Vector3(), tempDir: new Vector3()
  }), []);
  const initializedRef = useRef(false);
  const modeRef = useRef<CameraMode>('auto');
  const clearFocusTargetRef = useRef(onClearFocusTarget);

  const actualRef = useRef<OrbitState>({ angle: 0, distance: 28, elevation: 12, lookY: 4 });
  const controlRef = useRef<OrbitState>({ angle: 0, distance: 28, elevation: 12, lookY: 4 });
  const autoRef = useRef<OrbitState>({ angle: 0, distance: 28, elevation: 12, lookY: 4 });

  const centerActualRef = useRef({ x: 0, z: 0 });
  const centerTargetRef = useRef({ x: 0, z: 0 });
  const focusOrbitRef = useRef({
    sequence: null as number | null,
    centerX: 0,
    centerZ: 0,
    topY: 0,
    radius: 14,
    elevation: 16,
    lookY: 6,
    angularSpeed: 0.18
  });
  const keysRef = useRef<Record<string, boolean>>({});
  const dragRef = useRef({ dragging: false, pointerId: -1, lastX: 0, lastY: 0 });
  const debugEmitAtRef = useRef(0);
  const flyoverPlanRef = useRef<CinematicFlyoverPlan | null>(null);
  const flyoverElapsedRef = useRef(0);
  const lastFlyoverSignalRef = useRef(flyoverSignal);
  const lastCancelFlyoverSignalRef = useRef(cancelFlyoverSignal);
  const lastZoomInSignalRef = useRef(zoomInSignal);
  const lastZoomOutSignalRef = useRef(zoomOutSignal);
  const flyoverActiveChangeRef = useRef(onFlyoverActiveChange);
  const orbitOffsetRef = useRef(0);

  useEffect(() => {
    clearFocusTargetRef.current = onClearFocusTarget;
  }, [onClearFocusTarget]);

  useEffect(() => {
    flyoverActiveChangeRef.current = onFlyoverActiveChange;
  }, [onFlyoverActiveChange]);

  const syncControlFromCurrentView = () => {
    const control = controlRef.current;
    const actual = actualRef.current;
    const px = smoothPosition.lengthSq() > 0 ? smoothPosition.x : camera.position.x;
    const pz = smoothPosition.lengthSq() > 0 ? smoothPosition.z : camera.position.z;
    const py = smoothPosition.lengthSq() > 0 ? smoothPosition.y : camera.position.y;
    const lookY = smoothTarget.lengthSq() > 0 ? smoothTarget.y : 4;
    const dx = px - centerActualRef.current.x;
    const dz = pz - centerActualRef.current.z;
    const angle = Math.atan2(dx, dz);
    const distance = Math.max(0.001, Math.hypot(dx, dz));

    control.angle = angle;
    control.distance = distance;
    control.elevation = py;
    control.lookY = lookY;

    actual.angle = angle;
    actual.distance = distance;
    actual.elevation = py;
    actual.lookY = lookY;
  };

  const clearFlyoverState = () => {
    const wasActive = modeRef.current === 'flyover' || flyoverPlanRef.current != null;
    flyoverPlanRef.current = null;
    flyoverElapsedRef.current = 0;
    if (wasActive) {
      centerActualRef.current.x = smoothTarget.x;
      centerActualRef.current.z = smoothTarget.z;
      centerTargetRef.current.x = smoothTarget.x;
      centerTargetRef.current.z = smoothTarget.z;
      flyoverActiveChangeRef.current?.(false);
    }
  };

  const aspect = size.width / size.height;
  const orbit = useMemo(() => orbitDimensions(bounds.radius, bounds.maxY, aspect), [bounds.radius, bounds.maxY, aspect]);

  useLayoutEffect(() => {
    if (initializedRef.current) return;

    const autoAngle = 0;
    const { distance: autoDistance, elevation: autoElevation, lookY: autoLookY } = orbit;

    const auto = autoRef.current;
    auto.angle = autoAngle;
    auto.distance = autoDistance;
    auto.elevation = autoElevation;
    auto.lookY = autoLookY;

    const control = controlRef.current;
    control.angle = autoAngle;
    control.distance = autoDistance;
    control.elevation = autoElevation;
    control.lookY = autoLookY;

    const actual = actualRef.current;
    actual.angle = autoAngle;
    actual.distance = autoDistance;
    actual.elevation = autoElevation;
    actual.lookY = autoLookY;

    centerActualRef.current.x = 0;
    centerActualRef.current.z = 0;
    centerTargetRef.current.x = 0;
    centerTargetRef.current.z = 0;

    tempDir.set(Math.sin(autoAngle), 0, Math.cos(autoAngle));
    desiredPosition.copy(tempDir).multiplyScalar(autoDistance);
    desiredPosition.y = autoElevation;
    desiredTarget.set(0, autoLookY, 0);
    smoothPosition.copy(desiredPosition);
    smoothTarget.copy(desiredTarget);
    camera.position.copy(smoothPosition);
    camera.lookAt(smoothTarget);
    initializedRef.current = true;
  }, [camera, orbit]);

  useEffect(() => {
    const canvas = gl.domElement;

    const markUserInteraction = () => {
      if (modeRef.current === 'flyover') {
        clearFlyoverState();
        syncControlFromCurrentView();
      }
      if (modeRef.current === 'focus') {
        centerTargetRef.current.x = 0;
        centerTargetRef.current.z = 0;
        onClearFocusTarget?.();
        syncControlFromCurrentView();
      }
      modeRef.current = 'user';
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      dragRef.current.dragging = true;
      dragRef.current.pointerId = event.pointerId;
      dragRef.current.lastX = event.clientX;
      dragRef.current.lastY = event.clientY;
      canvas.setPointerCapture?.(event.pointerId);
    };

    const onPointerMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag.dragging || drag.pointerId !== event.pointerId) return;
      const movedEnough = Math.abs(event.clientX - drag.lastX) > 1 || Math.abs(event.clientY - drag.lastY) > 1;
      if (movedEnough && (modeRef.current === 'focus' || modeRef.current === 'flyover')) {
        markUserInteraction();
      }
      const dx = event.clientX - drag.lastX;
      const dy = event.clientY - drag.lastY;
      drag.lastX = event.clientX;
      drag.lastY = event.clientY;
      const control = controlRef.current;
      const precision = keysRef.current.ShiftLeft || keysRef.current.ShiftRight ? 0.45 : 1;
      control.angle = control.angle - dx * 0.0042 * precision;
      control.elevation += dy * -0.035 * precision;
      control.lookY += dy * -0.016 * precision;
      markUserInteraction();
      event.preventDefault();
    };

    const onPointerUp = (event: PointerEvent) => {
      if (dragRef.current.pointerId !== event.pointerId) return;
      dragRef.current.dragging = false;
      dragRef.current.pointerId = -1;
      canvas.releasePointerCapture?.(event.pointerId);
    };

    const onWheel = (event: WheelEvent) => {
      if (modeRef.current === 'focus' || modeRef.current === 'flyover') {
        markUserInteraction();
      }
      const control = controlRef.current;
      const precision = keysRef.current.ShiftLeft || keysRef.current.ShiftRight ? 0.55 : 1;
      control.distance += event.deltaY * 0.016 * precision;
      markUserInteraction();
      event.preventDefault();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      keysRef.current[event.code] = true;
      if (event.code === 'Escape' && modeRef.current === 'flyover') {
        markUserInteraction();
        event.preventDefault();
        return;
      }
      if (event.code === 'KeyR') {
        clearFlyoverState();
        syncControlFromCurrentView();
        modeRef.current = 'auto';
        clearFocusTargetRef.current?.();
        event.preventDefault();
        return;
      }
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE'].includes(event.code)) {
        markUserInteraction();
        event.preventDefault();
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      keysRef.current[event.code] = false;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('pointerleave', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    return () => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('pointerleave', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [camera, gl, onClearFocusTarget]);

  useEffect(() => {
    if (!focusTarget) return;
    if (modeRef.current === 'flyover') return;
    const focus = focusOrbitRef.current;
    focus.sequence = focusTarget.sequence;
    focus.centerX = focusTarget.x;
    focus.centerZ = focusTarget.z;
    focus.topY = focusTarget.height;
    focus.radius = MathUtils.clamp(6.5 + focusTarget.height * 0.34 + bounds.radius * 0.018, 7.5, 42);
    focus.elevation = MathUtils.clamp(focusTarget.height + Math.max(6, focusTarget.height * 0.38), 9, 86);
    focus.lookY = Math.max(1.2, focusTarget.height * 0.5 + 0.2);
    focus.angularSpeed =
      (RUNTIME_QUALITY_CONFIG.reducedMotion ? 0.11 : 0.18) * Math.max(0.65, RUNTIME_QUALITY_CONFIG.cameraOrbitSpeedScale);

    const px = smoothPosition.lengthSq() > 0 ? smoothPosition.x : camera.position.x;
    const pz = smoothPosition.lengthSq() > 0 ? smoothPosition.z : camera.position.z;
    const dx = px - focus.centerX;
    const dz = pz - focus.centerZ;

    const control = controlRef.current;
    control.angle = Math.atan2(dx, dz);
    control.distance = Math.max(8, Math.hypot(dx, dz));
    control.elevation = smoothPosition.lengthSq() > 0 ? smoothPosition.y : camera.position.y;
    control.lookY = smoothTarget.lengthSq() > 0 ? smoothTarget.y : focus.lookY;

    centerTargetRef.current.x = focus.centerX;
    centerTargetRef.current.z = focus.centerZ;
    modeRef.current = 'focus';
  }, [bounds.radius, camera, focusTarget]);

  useEffect(() => {
    if (resetSignal <= 0) return;
    clearFlyoverState();
    syncControlFromCurrentView();
    modeRef.current = 'auto';
    clearFocusTargetRef.current?.();
  }, [resetSignal]);

  useEffect(() => {
    const flyoverDelta = Math.max(0, flyoverSignal - lastFlyoverSignalRef.current);
    lastFlyoverSignalRef.current = flyoverSignal;
    if (flyoverDelta <= 0 || !flyoverTargets || flyoverTargets.length === 0) return;

    clearFocusTargetRef.current?.();
    const startPosition = smoothPosition.lengthSq() > 0 ? smoothPosition : camera.position;
    const startTarget = smoothTarget.lengthSq() > 0 ? smoothTarget : desiredTarget.set(0, 4, 0);
    const plan = buildCinematicFlyoverPlan({
      targets: flyoverTargets,
      obstacles: flyoverObstacles,
      parks: flyoverParks,
      startPosition,
      startTarget,
      boundsRadius: bounds.radius,
      maxY: bounds.maxY,
      reducedMotion: RUNTIME_QUALITY_CONFIG.reducedMotion,
      sceneKind,
      aspect
    });

    if (!plan) return;

    flyoverPlanRef.current = plan;
    flyoverElapsedRef.current = 0;
    modeRef.current = 'flyover';
    flyoverActiveChangeRef.current?.(true);
  }, [aspect, bounds.maxY, bounds.radius, camera, flyoverObstacles, flyoverParks, flyoverSignal, flyoverTargets, sceneKind]);

  useEffect(() => {
    const cancelDelta = Math.max(0, cancelFlyoverSignal - lastCancelFlyoverSignalRef.current);
    lastCancelFlyoverSignalRef.current = cancelFlyoverSignal;
    if (cancelDelta <= 0 || modeRef.current !== 'flyover') return;

    clearFlyoverState();
    syncControlFromCurrentView();
    modeRef.current = 'user';
  }, [cancelFlyoverSignal]);

  useEffect(() => {
    const zoomInDelta = Math.max(0, zoomInSignal - lastZoomInSignalRef.current);
    const zoomOutDelta = Math.max(0, zoomOutSignal - lastZoomOutSignalRef.current);
    lastZoomInSignalRef.current = zoomInSignal;
    lastZoomOutSignalRef.current = zoomOutSignal;
    if (zoomInDelta <= 0 && zoomOutDelta <= 0) return;

    const control = controlRef.current;
    const px = smoothPosition.lengthSq() > 0 ? smoothPosition.x : camera.position.x;
    const pz = smoothPosition.lengthSq() > 0 ? smoothPosition.z : camera.position.z;
    control.angle = Math.atan2(px, pz);
    control.distance = Math.max(0.001, Math.hypot(px, pz));
    control.elevation = smoothPosition.lengthSq() > 0 ? smoothPosition.y : camera.position.y;
    control.lookY = smoothTarget.lengthSq() > 0 ? smoothTarget.y : 4;

    clearFlyoverState();
    if (focusTarget) {
      centerTargetRef.current.x = 0;
      centerTargetRef.current.z = 0;
      clearFocusTargetRef.current?.();
    }
    modeRef.current = 'user';

    if (zoomInDelta > 0) {
      control.distance -= 8 * zoomInDelta;
    }
    if (zoomOutDelta > 0) {
      control.distance += 8 * zoomOutDelta;
    }
  }, [camera, focusTarget, zoomInSignal, zoomOutSignal]);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const storyBeatActive = storyBeatUntilMs > Date.now();
    const radius = Math.max(18, bounds.radius);
    const maxY = Math.max(8, bounds.maxY);
    const orbitScale = RUNTIME_QUALITY_CONFIG.cameraOrbitSpeedScale;
    const driftScale = RUNTIME_QUALITY_CONFIG.cameraDriftScale;
    const storyOrbitMul = storyBeatActive ? 0.62 : 1;

    const auto = autoRef.current;
    auto.angle = wrapAngleRad(orbitOffsetRef.current + t * 0.18 * orbitScale * storyOrbitMul + Math.sin(t * 0.1 * orbitScale) * (0.06 * driftScale));
    auto.distance = Math.min(170, orbit.distance + (storyBeatActive ? 8 : 0));
    auto.elevation = Math.min(72, orbit.elevation + (storyBeatActive ? 2.2 : 0));
    auto.lookY = orbit.lookY;

    const keys = keysRef.current;
    const anyMovementKey = keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD || keys.KeyQ || keys.KeyE;
    if (anyMovementKey) {
      if (modeRef.current === 'flyover') {
        clearFlyoverState();
        syncControlFromCurrentView();
      }
      modeRef.current = 'user';
      if (focusTarget) onClearFocusTarget?.();
    }

    const control = controlRef.current;
    const actual = actualRef.current;
    if (modeRef.current === 'flyover') {
      const plan = flyoverPlanRef.current;
      if (!plan) {
        clearFlyoverState();
        syncControlFromCurrentView();
        modeRef.current = 'auto';
      } else {
        // A sleeping tab or a stalled renderer should not skip through a shot.
        const dt = Math.min(delta, 0.08);
        flyoverElapsedRef.current += dt;
        if (flyoverObstacles) accountForNewTowers(plan, flyoverElapsedRef.current, flyoverObstacles);
        // Approach the current city dimensions during the pullback. Blocks can
        // arrive during a tour, particularly in a newly opened Crypto City.
        for (let i = plan.track.length - 2; i < plan.track.length; i++) {
          const end = plan.track[i];
          end.distance = MathUtils.damp(end.distance, auto.distance, 1.2, dt);
          end.x = Math.sin(end.angle) * end.distance;
          end.z = Math.cos(end.angle) * end.distance;
          end.elevation = MathUtils.damp(end.elevation, auto.elevation, 1.2, dt);
          end.lookY = MathUtils.damp(end.lookY, auto.lookY, 1.2, dt);
        }
        const sample = sampleCinematicFlyoverPlan(plan, flyoverElapsedRef.current, smoothPosition, smoothTarget);
        camera.position.copy(smoothPosition);
        camera.lookAt(smoothTarget);
        if (sample.complete) {
          clearFlyoverState();
          syncControlFromCurrentView();
          // Seed both orbit dampers with the outgoing angular velocity. Otherwise
          // their first frame has zero speed and the pullback briefly hesitates.
          const last = plan.track.length - 1;
          const speed = (plan.track[last].angle - plan.track[last - 1].angle) / plan.secondsPerSpan;
          actual.angle += speed / autoPositionDamp;
          orbitOffsetRef.current = wrapAngleRad(orbitOffsetRef.current + actual.angle - auto.angle + speed / autoOrbitDamp);
          modeRef.current = 'auto';
        }

        if (onCameraDebug) {
          const nowMs = performance.now();
          if (nowMs - debugEmitAtRef.current > 160) {
            debugEmitAtRef.current = nowMs;
            const camDist = camera.position.length();
            onCameraDebug({
              camDist,
              visCurve: distanceVisibilityCurve(camDist)
            });
          }
        }

        return;
      }
    }

    if (modeRef.current === 'auto') {
      centerTargetRef.current.x = 0;
      centerTargetRef.current.z = 0;
      control.angle = auto.angle;
      control.distance = auto.distance;
      control.elevation = auto.elevation;
      control.lookY = auto.lookY;
    }

    if (modeRef.current === 'focus') {
      const focus = focusOrbitRef.current;
      centerTargetRef.current.x = focus.centerX;
      centerTargetRef.current.z = focus.centerZ;
      control.angle += delta * focus.angularSpeed;
      control.distance = MathUtils.damp(control.distance, focus.radius, 2.2, delta);
      control.elevation = MathUtils.damp(control.elevation, focus.elevation, 2.3, delta);
      control.lookY = MathUtils.damp(control.lookY, focus.lookY, 2.3, delta);
    }

    if (modeRef.current === 'user') {
      // Keep the pivot from the last shot so leaving a close-up holds that view.
      const precision = keys.ShiftLeft || keys.ShiftRight ? 0.45 : 1;
      const orbitSpeed = 0.95 * precision * Math.max(0.7, orbitScale);
      const tiltSpeed = 7 * precision;
      const zoomSpeed = 12 * precision;
      if (keys.KeyA) control.angle += delta * orbitSpeed;
      if (keys.KeyD) control.angle -= delta * orbitSpeed;
      if (keys.KeyW) {
        control.elevation += delta * tiltSpeed;
        control.lookY += delta * tiltSpeed * 0.68;
      }
      if (keys.KeyS) {
        control.elevation -= delta * tiltSpeed;
        control.lookY -= delta * tiltSpeed * 0.68;
      }
      if (keys.KeyQ) control.distance -= delta * zoomSpeed;
      if (keys.KeyE) control.distance += delta * zoomSpeed;
    }

    control.angle = wrapAngleRad(control.angle);

    if (modeRef.current === 'focus') {
      const focus = focusOrbitRef.current;
      control.distance = MathUtils.clamp(control.distance, 6, 72);
      control.elevation = MathUtils.clamp(control.elevation, focus.topY + 3.5, focus.topY + 96);
      control.lookY = MathUtils.clamp(control.lookY, Math.max(1, focus.topY * 0.25), focus.topY + 26);
    } else {
      control.distance = MathUtils.clamp(control.distance, 8, Math.max(34, radius * 3 + 24));
      control.elevation = MathUtils.clamp(control.elevation, 4, Math.max(18, maxY + radius * 0.45 + 10));
      control.lookY = MathUtils.clamp(control.lookY, 0.8, Math.max(26, maxY + 8));
    }

    const orbitDamp = modeRef.current === 'auto' ? autoOrbitDamp : modeRef.current === 'focus' ? 2.4 : 2.2;
    const radiusDamp = modeRef.current === 'auto' ? 1.5 : modeRef.current === 'focus' ? 2.3 : 2.1;
    const verticalDamp = modeRef.current === 'auto' ? 1.45 : modeRef.current === 'focus' ? 2.2 : 2.0;
    const lookDamp = modeRef.current === 'auto' ? 1.4 : modeRef.current === 'focus' ? 2.25 : 1.9;
    actual.angle = dampAngleRad(actual.angle, control.angle, orbitDamp, delta);
    actual.distance = MathUtils.damp(actual.distance, control.distance, radiusDamp, delta);
    actual.elevation = MathUtils.damp(actual.elevation, control.elevation, verticalDamp, delta);
    actual.lookY = MathUtils.damp(actual.lookY, control.lookY, lookDamp, delta);
    actual.angle = wrapAngleRad(actual.angle);

    centerActualRef.current.x = MathUtils.damp(centerActualRef.current.x, centerTargetRef.current.x, 2.4, delta);
    centerActualRef.current.z = MathUtils.damp(centerActualRef.current.z, centerTargetRef.current.z, 2.4, delta);

    tempDir.set(Math.sin(actual.angle), 0, Math.cos(actual.angle));
    desiredPosition.copy(tempDir).multiplyScalar(actual.distance);
    desiredPosition.x += centerActualRef.current.x;
    desiredPosition.z += centerActualRef.current.z;
    desiredPosition.y = actual.elevation;
    desiredTarget.set(centerActualRef.current.x, actual.lookY, centerActualRef.current.z);

    if (smoothPosition.lengthSq() === 0 && smoothTarget.lengthSq() === 0) {
      smoothPosition.copy(desiredPosition);
      smoothTarget.copy(desiredTarget);
    }

    const autoTargetDamp = 1.75;
    smoothPosition.x = MathUtils.damp(smoothPosition.x, desiredPosition.x, modeRef.current === 'auto' ? autoPositionDamp : 2.4, delta);
    smoothPosition.y = MathUtils.damp(smoothPosition.y, desiredPosition.y, modeRef.current === 'auto' ? autoPositionDamp : 2.4, delta);
    smoothPosition.z = MathUtils.damp(smoothPosition.z, desiredPosition.z, modeRef.current === 'auto' ? autoPositionDamp : 2.4, delta);

    smoothTarget.x = MathUtils.damp(smoothTarget.x, desiredTarget.x, modeRef.current === 'auto' ? autoTargetDamp : 2.2, delta);
    smoothTarget.y = MathUtils.damp(smoothTarget.y, desiredTarget.y, modeRef.current === 'auto' ? autoTargetDamp : 2.2, delta);
    smoothTarget.z = MathUtils.damp(smoothTarget.z, desiredTarget.z, modeRef.current === 'auto' ? autoTargetDamp : 2.2, delta);

    camera.position.copy(smoothPosition);
    camera.lookAt(smoothTarget);

    if (onCameraDebug) {
      const nowMs = performance.now();
      if (nowMs - debugEmitAtRef.current > 160) {
        debugEmitAtRef.current = nowMs;
        const camDist = camera.position.length();
        onCameraDebug({
          camDist,
          visCurve: distanceVisibilityCurve(camDist)
        });
      }
    }
  });

  return null;
}
