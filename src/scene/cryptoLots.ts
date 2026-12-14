export const MAX_CRYPTO_TOWERS = 200;

type Tower = {
  sequence: number;
  lotSequence?: number;
  usdNotional: number;
  x: number;
  z: number;
  baseW: number;
  baseD: number;
  footprintX: number;
  footprintZ: number;
  districtId: number;
  districtAccentColor: string;
};

// The oldest lot keeps its footprint, roads and district. The new block
// gets its own identity, time, height and trading data.
export function commitTower<T extends Tower>(
  state: { towers: T[]; total: number; largest: T | null },
  tower: T
) {
  if (state.towers.length >= MAX_CRYPTO_TOWERS) {
    const oldest = state.towers[0];
    tower.lotSequence = oldest.lotSequence ?? oldest.sequence;
    tower.x = oldest.x;
    tower.z = oldest.z;
    tower.baseW = oldest.baseW;
    tower.baseD = oldest.baseD;
    tower.footprintX = oldest.footprintX;
    tower.footprintZ = oldest.footprintZ;
    tower.districtId = oldest.districtId;
    tower.districtAccentColor = oldest.districtAccentColor;
    state.towers = state.towers.slice(1);
  }
  state.towers.push(tower);
  state.total += tower.usdNotional;
  if (!state.largest || tower.usdNotional > state.largest.usdNotional) state.largest = tower;
}

export function nextBirth(last: number, now: number, pace: number) {
  return Math.min(now + pace, Math.max(last + pace, now));
}
