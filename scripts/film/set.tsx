import * as BTC from './src/scene/BtcSpotBuysSandbox';
import * as Market from './src/scene/TopCoinsSkylineSandbox';
import * as Legacy from './legacy/src/scene/BtcSpotBuysSandbox';
import { CRYPTO_CITY_PRESETS } from './src/data/cryptoCity/presets';
import {
  buildCinematicFlyoverPlan,
  pickCinematicFlyoverTargets,
  orbitDimensions
} from './src/scene/cinematicFlyover';
import { Vector3 } from 'three';
import buys from './buys.json';
import market from './market.json';

// Replay a single spatial score in each theme. No numbers from the BTC feed are
// displayed for the other assets. Gaps in the source are lots reserved for parks.
export function build(mode, shot) {
  const marketMode = mode === 'top200';
  const preset = CRYPTO_CITY_PRESETS[mode] || CRYPTO_CITY_PRESETS.btc;
  const source = marketMode ? Market : shot === 'old' ? Legacy : BTC;
  const city = source.createEmptyAccum(preset);
  const props = {
    mode,
    preset,
    selectedTowerSequence: null,
    hoveredTowerSequence: null,
    marketMoodTarget: 0.45,
    cameraInteractionLocked: false
  };
  const started = shot === 'birth';
  const map = new Map(buys.map((row) => [row[0], row]));
  if (marketMode) {
    Object.assign(props, {
      topFx: {
        introBootAlpha: 1,
        introLifeAlpha: 1,
        introProgress: 1,
        introActive: false,
        storyBeatUntilMs: 0,
        clutter: 0,
        transitionLoad: 0
      }
    });
  }
  for (let i = 1; i <= (marketMode ? market.length : buys.at(-1)[0]); i++) {
    let tower;
    if (marketMode) {
      tower = { ...market[i - 1], emittedAt: 1, discRevealAt: 1, sparkUntilMs: 0, discOcclusion: 0 };
    } else {
      const row = map.get(i);
      const [, totalVolume, averagePrice, tradeCount, intensity, imbalance] = row || [
        i,
        0.02,
        62500,
        2,
        0.25,
        1
      ];
      const event = {
        sequence: i,
        hasTrades: true,
        windowStart: i * 3000,
        windowEnd: (i + 1) * 3000,
        emittedAt: 1,
        metrics: { totalVolume, averagePrice, tradeCount, intensity, imbalance }
      };
      tower = source.mapEventToTower(event, city, preset);
      if (!row) {
        source.appendParkAtTowerSlot(city, tower, i, preset);
        continue;
      }
      source.ensureDistrictForNextTower(city, tower, preset);
    }
    city.towers.push(tower);
    city.towerIndex?.add(tower, tower.x, tower.z);
    source.appendTracesForNewTower(city, tower, preset);
    source.appendArteriesForNewTower(city, tower, preset);
  }
  const towers = city.towers;
  if (marketMode) {
    towers
      .filter((t) => t.priceChangePercent > 0)
      .sort((a, b) => b.priceChangePercent - a.priceChangePercent)
      .forEach((t, index) => {
        t.discOrder = index;
        t.isDiscPriority = true;
      });
    if (shot === 'hover') props.cameraInteractionLocked = true;
  }
  const hero = towers.reduce((a, b) => (a.height > b.height ? a : b));
  city.tallestTowerSequence = hero.sequence;
  city.bounds = { radius: Math.max(...towers.map((t) => Math.hypot(t.x, t.z))) + 8, maxY: hero.height + 2.5 };
  if (started) {
    for (const t of towers)
      t.emittedAt = 100000 + (t === hero ? -116 : 3000 + Math.hypot(t.x - hero.x, t.z - hero.z) * 34);
    const times = new Map(towers.map((t) => [t.sequence, t.emittedAt]));
    for (const s of [...city.traces, ...city.arterialTraces])
      s.emittedAt = Math.max(times.get(s.aSequence) || 0, times.get(s.bSequence) || 0);
    for (const v of [...city.trafficParticles, ...city.arterialTrafficParticles]) v.emittedAt = 103500;
    for (const p of city.parks) p.emittedAt = 103900;
  } else {
    for (const collection of [
      city.parks,
      city.traces,
      city.trafficParticles,
      city.arterialTraces,
      city.arterialTrafficParticles
    ])
      for (const entry of collection) entry.emittedAt = 1;
  }
  const sceneKind = marketMode ? 'market' : 'crypto';
  const wide = orbitDimensions(city.bounds.radius, city.bounds.maxY);
  const plan = buildCinematicFlyoverPlan({
    sceneKind,
    targets: pickCinematicFlyoverTargets(towers, { mode: sceneKind }),
    obstacles: towers,
    parks: city.parks,
    boundsRadius: city.bounds.radius,
    maxY: city.bounds.maxY,
    startPosition: new Vector3(0, wide.elevation, wide.distance),
    startTarget: new Vector3(0, wide.lookY, 0)
  });
  return { Scene: source.SandboxScene, props: { ...city, ...props }, hero, plan };
}
