import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { MathUtils, Vector3 } from 'three';
import type { createFrameStore } from './frameStore';
import { placeTowerCard } from '../ui/tower-hover-card/placement';

export type HoverHudSnapshot = {
  visible: boolean;
  towerSequence: number | null;
  anchorX: number;
  anchorY: number;
};

export const HOVER_HUD_HIDDEN: HoverHudSnapshot = {
  visible: false, towerSequence: null, anchorX: 0, anchorY: 0
};

const projected = new Vector3();

export function HoverProjectionTracker({ tower, onHudUpdate }: {
  tower: { sequence: number; x: number; z: number; height: number } | null;
  onHudUpdate?: (snapshot: HoverHudSnapshot) => void;
}) {
  const previous = useRef(HOVER_HUD_HIDDEN);
  const sequence = tower?.sequence;
  useLayoutEffect(() => () => {
    previous.current = HOVER_HUD_HIDDEN;
    onHudUpdate?.(HOVER_HUD_HIDDEN);
  }, [sequence, onHudUpdate]);

  useFrame(({ camera, size }) => {
    if (!tower || !onHudUpdate) return;
    projected.set(tower.x, tower.height + 0.4, tower.z).project(camera);
    const prev = previous.current;
    if (!Number.isFinite(projected.x) || !Number.isFinite(projected.y) || projected.z > 1.1) {
      if (prev.visible) {
        previous.current = HOVER_HUD_HIDDEN;
        onHudUpdate(HOVER_HUD_HIDDEN);
      }
      return;
    }
    const x = MathUtils.clamp((0.5 + projected.x * 0.5) * size.width, 0, size.width);
    const y = MathUtils.clamp((0.5 - projected.y * 0.5) * size.height, 0, size.height);
    if (prev.visible && Math.abs(x - prev.anchorX) <= 0.25 && Math.abs(y - prev.anchorY) <= 0.25) return;
    previous.current = {
      visible: true,
      towerSequence: tower.sequence,
      anchorX: prev.visible ? MathUtils.lerp(prev.anchorX, x, 0.22) : x,
      anchorY: prev.visible ? MathUtils.lerp(prev.anchorY, y, 0.22) : y
    };
    onHudUpdate(previous.current);
  });
  return null;
}

type HoverHudOverlayProps = {
  sequence: number;
  store: ReturnType<typeof createFrameStore<HoverHudSnapshot>>;
  accent: string;
  children: ReactNode;
};

export function HoverHudOverlay({ sequence, store, accent, children }: HoverHudOverlayProps) {
  const root = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLDivElement>(null);
  const leader = useRef<SVGLineElement>(null);
  const anchor = useRef<SVGCircleElement>(null);

  useLayoutEffect(() => {
    const overlay = root.current!;
    const card = label.current!;
    const line = leader.current!;
    const dot = anchor.current!;
    const corners = overlay.parentElement!.querySelectorAll<HTMLElement>('.web3-ui__corner');
    let bounds: DOMRect, box: DOMRect, panels: DOMRect[];
    let preferRight: boolean | undefined;

    // Projection changes only write transforms and SVG coordinates. Read layout on resize.
    function move() {
      const hud = store.getSnapshot();
      const visible = hud.visible && hud.towerSequence === sequence;
      overlay.style.visibility = visible ? 'visible' : 'hidden';
      if (!visible) return;
      const { anchorX: x, anchorY: y } = hud;
      preferRight ??= x < bounds.width / 2;
      const { left, top, startX, startY } = placeTowerCard(x, y, box.width, box.height,
        bounds.width, bounds.height, panels, preferRight);
      card.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
      line.setAttribute('x1', String(startX));
      line.setAttribute('y1', String(startY));
      line.setAttribute('x2', String(x));
      line.setAttribute('y2', String(y));
      dot.setAttribute('cx', String(x));
      dot.setAttribute('cy', String(y));
    }

    function measure() {
      bounds = overlay.getBoundingClientRect();
      box = card.getBoundingClientRect();
      panels = Array.from(corners, el => el.getBoundingClientRect()).filter(rect => rect.width > 0);
      move();
    }
    const observer = new ResizeObserver(measure);
    observer.observe(overlay);
    observer.observe(card);
    corners.forEach(el => observer.observe(el));
    measure();
    const unsubscribe = store.subscribe(move);
    return () => { unsubscribe(); observer.disconnect(); };
  }, [sequence, store]);

  return (
    <div ref={root} className="tower-hud" style={{ color: accent }}>
      <svg width="100%" height="100%" aria-hidden="true">
        <line ref={leader} stroke="currentColor" strokeOpacity="0.84" />
        <circle ref={anchor} r="4" fill="currentColor" stroke="white" />
      </svg>
      <div ref={label} className="tower-hud__label">{children}</div>
    </div>
  );
}
