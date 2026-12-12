type Panel = { left: number; right: number; top: number; bottom: number };

const edge = 12;
const gap = 32;
const clearance = 8;

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}

/** Prefer a clear view of the facade. When space is tight the roof takes priority over corner panels. */
export function placeTowerCard(
  x: number, y: number, width: number, height: number,
  viewportWidth: number, viewportHeight: number, panels: Panel[],
  preferRight = x < viewportWidth / 2
) {
  const maxLeft = viewportWidth - width - edge;
  const maxTop = viewportHeight - height - edge;
  const centered = clamp(x - width / 2, edge, maxLeft);

  function roomAt(left: number) {
    let top = edge;
    let bottom = maxTop;
    for (const panel of panels) {
      if (panel.right + clearance <= left || panel.left - clearance >= left + width) continue;
      if (panel.bottom < viewportHeight / 2) top = Math.max(top, panel.bottom + clearance);
      else bottom = Math.min(bottom, panel.top - height - clearance);
    }
    return { top, bottom };
  }

  function vertical(top: number, above: boolean) {
    return {
      left: centered, top,
      startX: clamp(x, centered + 20, centered + width - 20),
      startY: above ? top + height : top
    };
  }

  const room = roomAt(centered);
  const highest = Math.max(edge, room.top - 4);
  if (y - height - edge >= highest && room.bottom >= highest) {
    const top = Math.min(room.top, room.bottom, y - height - edge);
    return vertical(clamp(y - height - gap, top, room.bottom), true);
  }

  // Keep the side chosen on hover while the orbit slowly crosses the screen centre.
  let beside;
  for (const right of [preferRight, !preferRight]) {
    const left = right ? Math.min(x + gap, maxLeft) : Math.max(x - width - gap, edge);
    if (right ? left - x < edge : x - left - width < edge) continue;
    const space = roomAt(left);
    const top = clamp(y - height * 0.75, Math.min(space.top, maxTop), space.bottom);
    const candidate = {
      left, top,
      startX: right ? left : left + width,
      startY: clamp(y, top + 20, top + height - 20)
    };
    if (space.bottom >= space.top) return candidate;
    beside ??= candidate;
  }

  if (y + edge <= room.bottom && room.bottom >= room.top) {
    return vertical(clamp(y + gap, room.top, room.bottom), false);
  }
  if (beside) return beside;
  const above = y >= viewportHeight / 2;
  return vertical(clamp(above ? y - gap - height : y + gap, edge, maxTop), above);
}
