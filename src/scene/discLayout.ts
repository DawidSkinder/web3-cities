export type Disc = { x: number; y: number; radius: number; order: number; blocked: boolean };
type Panel = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>;

// Resolve only projected, eligible discs. Require extra daylight to reopen a
// blocked label so tiny camera movements cannot keep swapping the decision.
export function arrangeDiscs(discs: Disc[], panels: readonly Panel[]) {
  discs.sort((a, b) => a.order - b.order);
  let accepted = 0;
  for (const disc of discs) {
    const clearance = disc.radius + (disc.blocked ? 9 : 3);
    disc.blocked = false;
    for (const panel of panels) {
      const dx = Math.max(0, panel.left - disc.x, disc.x - panel.right);
      const dy = Math.max(0, panel.top - disc.y, disc.y - panel.bottom);
      if (dx * dx + dy * dy < clearance * clearance) {
        disc.blocked = true;
        break;
      }
    }
    for (let i = 0; !disc.blocked && i < accepted; i++) {
      const other = discs[i];
      const dx = disc.x - other.x, dy = disc.y - other.y;
      disc.blocked = dx * dx + dy * dy < (clearance + other.radius) ** 2;
    }
    if (!disc.blocked) discs[accepted++] = disc;
  }
  discs.length = 0;
}
