import { MathUtils } from 'three';

export const GROUND_DECK_Y = -0.02;
export const GROUND_GRAPHIC_Y = GROUND_DECK_Y + 0.006;
export const TREE_BASE_Y = GROUND_DECK_Y + 0.0108;
export const TRACE_BASE_Y = GROUND_DECK_Y + 0.012;
export const FOCUS_NON_HOVER_DIM = 0.22;
export const FOCUS_GROUND_DIM = 0.64;
export const BIRTH_RISE_MS = 900;
export const TOWER_VISUAL_MIN_HEIGHT = 2.8;

export function distanceVisibilityCurve(cameraDistance: number) {
  return Math.pow(MathUtils.smoothstep(cameraDistance, 34, 170), 0.82);
}

export function resolveClockNowForEmittedAt(emittedAt: number, perfNowMs: number, wallNowMs: number) {
  // Crypto City uses wall-clock timestamps, while the Market City intro uses animation time.
  return Number.isFinite(emittedAt) && emittedAt > 1_000_000_000_000 ? wallNowMs : perfNowMs;
}
