import { describe, expect, it } from 'vitest';
import { MAPS } from '../../src/maps';
import { loadMap } from '../../src/maps/loader';
import { createRoundWorld } from '../../src/sim/round';
import type { PlayerCommand } from '../../src/sim/world';

/**
 * Headless "soak" of whole rounds: the player stands still in god mode while the bots fight each other.
 * Guards against regressions that make rounds stall (bots stuck, never arming, never fighting) and keeps an
 * eye on simulation cost with a full house of bots. Run with BALANCE_LOG=1 to print the numbers.
 */
const idle: PlayerCommand = { moveX: 0, moveY: 0, aimAngle: null, aimDistance: 0, attack: false, swap: false };

function soak(mapIdx: number, round: number, seconds: number) {
  const map = loadMap(MAPS[mapIdx]);
  const { world } = createRoundWorld(map, round, null, 1234 + round);
  world.godMode = true;
  world.activateBots();
  let deaths = 0;
  let pickups = 0;
  let shots = 0;
  const dt = 1 / 60;
  const t0 = performance.now();
  const stuck = new Map<number, { x: number; y: number; t: number }>();
  let maxStill = 0;
  for (let i = 0; i < seconds * 60; i++) {
    world.update(dt, idle);
    for (const e of world.drainEvents()) {
      if (e.type === 'death') deaths++;
      else if (e.type === 'pickup') pickups++;
      else if (e.type === 'shot' || e.type === 'swing') shots++;
    }
    if (i % 30 === 0) {
      for (const c of world.chars) {
        if (c.kind !== 'bot' || !c.alive) continue;
        const s = stuck.get(c.id);
        if (!s || Math.hypot(c.x - s.x, c.y - s.y) > 24) stuck.set(c.id, { x: c.x, y: c.y, t: world.time });
        else maxStill = Math.max(maxStill, world.time - s.t);
      }
    }
  }
  const msPerTick = (performance.now() - t0) / (seconds * 60);
  return { deaths, pickups, shots, msPerTick, maxStill, bots: world.chars.filter((c) => c.kind === 'bot').length };
}

describe('round soak', () => {
  for (const [mapIdx, round] of [
    [0, 1],
    [0, 5],
    [1, 5],
    [1, 10],
  ] as const) {
    it(`map ${MAPS[mapIdx].id} round ${round}: bots arm up and fight`, () => {
      const r = soak(mapIdx, round, 60);
      if (process.env.BALANCE_LOG) console.log(MAPS[mapIdx].id, round, JSON.stringify(r));
      expect(r.pickups).toBeGreaterThanOrEqual(2);
      expect(r.shots).toBeGreaterThan(20);
      expect(r.deaths).toBeGreaterThanOrEqual(2);
      // Generous budget: a phone frame is 16.7ms and the sim should be a small slice of it.
      expect(r.msPerTick).toBeLessThan(4);
    }, 30_000);
  }
});
