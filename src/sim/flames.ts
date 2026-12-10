import { MAX_FLAMES, weaponDef } from '../config/weapons';
import { firstSegmentHit } from '../systems/geometry';
import { applyDamage } from './combat';
import type { Character } from './entities';
import { Pool } from './pool';
import type { World } from './world';

export interface Flame {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  ownerId: number;
  /** Stopped by a wall (no longer travelling). */
  stuck: boolean;
  seed: number;
}

export function createFlamePool() {
  return new Pool<Flame>(MAX_FLAMES, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    life: 0,
    maxLife: 1,
    ownerId: -1,
    stuck: false,
    seed: 0,
  }));
}

/** Current visual/damage radius of a flame particle (grows as it travels). */
export function flameRadius(f: Flame): number {
  const age = 1 - f.life / f.maxLife;
  return 7 + age * 15;
}

/** Emits flame particles from a firing flamethrower. `acc` carries fractional particles between ticks. */
export function emitFlames(world: World, c: Character, ox: number, oy: number, dt: number) {
  const spec = weaponDef('flamethrower').flame!;
  c.continuousTick += spec.rate * dt;
  const spread = (spec.spreadDeg * Math.PI) / 180;
  while (c.continuousTick >= 1) {
    c.continuousTick -= 1;
    const f = world.flames.obtain();
    if (!f) {
      c.continuousTick = 0;
      return;
    }
    const a = c.facing + (world.rng.next() - 0.5) * spread;
    const sp = spec.speed * world.rng.range(0.8, 1.1);
    f.x = ox;
    f.y = oy;
    // Inherit some of the shooter's velocity so the stream doesn't lag behind when running.
    f.vx = Math.cos(a) * sp + c.vx * 0.5;
    f.vy = Math.sin(a) * sp + c.vy * 0.5;
    f.life = f.maxLife = spec.life * world.rng.range(0.85, 1.1);
    f.ownerId = c.id;
    f.stuck = false;
    f.seed = world.rng.next() * 100;
  }
}

/** Moves flames (walls stop them) and applies damage + Burning to characters they touch. */
export function updateFlames(world: World, dt: number) {
  const spec = weaponDef('flamethrower').flame!;
  const def = weaponDef('flamethrower');
  for (const f of world.flames.items) {
    if (!f.active) continue;
    f.life -= dt;
    if (f.life <= 0) {
      f.active = false;
      continue;
    }
    if (!f.stuck) {
      const drag = Math.exp(-1.6 * dt);
      f.vx *= drag;
      f.vy *= drag;
      const nx = f.x + f.vx * dt;
      const ny = f.y + f.vy * dt;
      const hit = firstSegmentHit(world.map.segmentIndex, f.x, f.y, nx, ny);
      if (hit) {
        f.x += (nx - f.x) * Math.max(0, hit.t - 0.05);
        f.y += (ny - f.y) * Math.max(0, hit.t - 0.05);
        f.stuck = true;
        f.vx = f.vy = 0;
        f.life = Math.min(f.life, 0.2);
      } else {
        f.x = nx;
        f.y = ny;
      }
    }
    const r = flameRadius(f);
    for (const c of world.chars) {
      if (!c.alive || c.id === f.ownerId || c.flameHitCd > 0) continue;
      if ((c.x - f.x) ** 2 + (c.y - f.y) ** 2 > (r + c.radius) ** 2) continue;
      c.flameHitCd = spec.tickInterval;
      const owner = world.charById(f.ownerId);
      ignite(c, f.ownerId, spec.burnDuration);
      applyDamage(world, c, def.damage, owner, 'flamethrower', Math.atan2(f.vy, f.vx), def.knockback);
    }
  }
}

export function ignite(c: Character, sourceId: number, duration: number) {
  if (c.burnTime <= 0) c.burnTick = 0.25;
  c.burnTime = Math.max(c.burnTime, duration);
  c.burnSourceId = sourceId;
}

/** Burning: damage over time, credited to whoever set the fire. */
export function updateStatus(world: World, dt: number) {
  const spec = weaponDef('flamethrower').flame!;
  for (const c of world.chars) {
    if (c.flameHitCd > 0) c.flameHitCd -= dt;
    if (!c.alive || c.burnTime <= 0) continue;
    c.burnTime -= dt;
    c.burnTick -= dt;
    if (c.burnTick <= 0) {
      c.burnTick += 0.25;
      const src = world.charById(c.burnSourceId);
      applyDamage(world, c, spec.burnDps * 0.25, src, 'flamethrower', 0, 0);
    }
  }
}
