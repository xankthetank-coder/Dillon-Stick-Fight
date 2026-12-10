import { weaponDef, type WeaponDef } from '../config/weapons';
import { lineHitFraction } from '../systems/geometry';
import { resolveMelee } from './combat';
import type { Character } from './entities';
import { fireProjectiles } from './projectiles';
import { launchGrenade } from './explosives';
import { emitFlames } from './flames';
import type { World } from './world';

export function currentWeapon(c: Character): WeaponDef {
  return weaponDef(c.weapon ? c.weapon.id : 'fists');
}

/** Muzzle position: in front of the character, pulled back if a wall is in the way. */
export function muzzlePoint(world: World, c: Character, extra = 10): { x: number; y: number } {
  const reach = c.radius + extra;
  const tx = c.x + Math.cos(c.facing) * reach;
  const ty = c.y + Math.sin(c.facing) * reach;
  const f = lineHitFraction(world.map.segmentIndex, c.x, c.y, tx, ty);
  if (f >= 1) return { x: tx, y: ty };
  const k = Math.max(0, f - 0.05);
  return { x: c.x + (tx - c.x) * k, y: c.y + (ty - c.y) * k };
}

/**
 * Per-tick attack logic for any character. `want` = attack held.
 * Melee: start a swing, damage lands when the wind-up ends. Ranged: fire at the weapon's rate.
 */
export function updateAttack(world: World, c: Character, want: boolean, dt: number, aimSpread = 1) {
  c.attackCooldown -= dt;
  c.attackAnim += dt;
  c.firing = false;
  const def = currentWeapon(c);

  if (c.swingTimer > 0) {
    c.swingTimer -= dt;
    if (c.swingTimer <= 0) {
      c.swingTimer = 0;
      resolveMelee(world, c, def.id);
    }
  }

  // Continuous weapons run every tick while held (no cooldown gate).
  if (want && world.attacksEnabled && c.weapon && (def.continuous || def.flame)) {
    if (c.weapon.ammo <= 0) {
      discardEmpty(world, c);
      return;
    }
    c.firing = true;
    if (c.attackAnim > 0.12) c.attackAnim = 0;
    const fuelRate = def.continuous ? def.continuous.fuelPerSecond : def.flame!.fuelPerSecond;
    c.weapon.ammo = Math.max(0, c.weapon.ammo - fuelRate * dt);
    if (def.continuous) {
      c.continuousTick -= dt;
      if (c.continuousTick <= 0) {
        c.continuousTick += def.continuous.tickInterval;
        resolveMelee(world, c, def.id);
      }
    } else {
      const m = muzzlePoint(world, c, 22);
      emitFlames(world, c, m.x, m.y, dt);
    }
    world.noiseTimer(c, def.noiseRadius, 0.3);
    if (c.weapon.ammo <= 0) discardEmpty(world, c);
    return;
  }

  if (!want || !world.attacksEnabled || c.swingTimer > 0 || c.attackCooldown > 0) return;

  if (def.grenade && c.weapon) {
    if (c.weapon.ammo <= 0) return;
    c.weapon.ammo--;
    c.attackCooldown = def.cooldown;
    c.attackAnim = 0;
    const m = muzzlePoint(world, c, 18);
    launchGrenade(world, c, m.x, m.y, c.facing, c.aimDistance);
    world.makeNoise(c.x, c.y, def.noiseRadius * 0.6, c.id);
    if (c.weapon.ammo <= 0) discardEmpty(world, c);
    return;
  }

  if (def.type === 'melee') {
    c.swingTimer = Math.max(0.001, def.windup ?? 0.1);
    c.attackCooldown = def.cooldown;
    c.attackAnim = 0;
    c.punchSide = 1 - c.punchSide;
    world.emit({
      type: 'swing',
      id: c.id,
      weapon: def.id,
      x: c.x,
      y: c.y,
      angle: c.facing,
      arc: ((def.arcDeg ?? 90) * Math.PI) / 180,
      range: def.range,
    });
    world.makeNoise(c.x, c.y, def.noiseRadius, c.id);
    return;
  }

  if (def.projectile && c.weapon) {
    if (c.weapon.ammo <= 0) return;
    c.weapon.ammo--;
    c.attackCooldown = def.cooldown;
    c.attackAnim = 0;
    const m = muzzlePoint(world, c, 14);
    fireProjectiles(world, c, m.x, m.y, c.facing, aimSpread);
    world.makeNoise(c.x, c.y, def.noiseRadius, c.id);
    if (c.weapon.ammo <= 0) discardEmpty(world, c);
  }
}

/** An empty weapon is thrown away; the holder drops back to fists. */
export function discardEmpty(world: World, c: Character) {
  if (!c.weapon) return;
  world.emit({ type: 'empty', id: c.id, weapon: c.weapon.id, x: c.x, y: c.y });
  c.weapon = null;
  c.attackCooldown = Math.max(c.attackCooldown, 0.25);
}
