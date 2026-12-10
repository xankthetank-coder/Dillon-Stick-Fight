import { weaponDef, type WeaponId } from '../config/weapons';
import { firstSegmentHit, lineBlocked } from '../systems/geometry';
import { applyDamage } from './combat';
import type { Character, Projectile } from './entities';
import type { World } from './world';

/**
 * Launches a grenade toward `distance` px ahead: initial speed is chosen so that, with exponential drag,
 * it comes to rest near the aimed point by the time the fuse runs out.
 */
export function launchGrenade(world: World, shooter: Character, ox: number, oy: number, angle: number, distance: number) {
  const def = weaponDef('grenadeLauncher');
  const g = def.grenade!;
  const d = Math.max(g.minRange, Math.min(g.maxRange, distance));
  const k = g.drag;
  const v0 = (d * k) / (1 - Math.exp(-k * g.fuse));
  const p = world.projectiles.obtain();
  if (!p) return;
  const shotId = world.nextShotId++;
  p.kind = 'grenade';
  p.x = p.prevX = ox;
  p.y = p.prevY = oy;
  p.vx = Math.cos(angle) * v0;
  p.vy = Math.sin(angle) * v0;
  p.ownerId = shooter.id;
  p.weapon = 'grenadeLauncher';
  p.damage = def.damage;
  p.knockback = def.knockback;
  p.ttl = g.fuse + 1;
  p.fuse = g.fuse;
  p.age = 0;
  p.pierce = 0;
  p.hitIds.length = 0;
  p.shotId = shotId;
  p.radius = 6;
  p.spin = 0;
  world.emit({ type: 'shot', id: shooter.id, weapon: 'grenadeLauncher', x: ox, y: oy, angle, shotId });
}

/** Moves a grenade: drag, bouncing off walls/tall furniture, detonating on fuse or on hitting a character. */
export function updateGrenade(world: World, p: Projectile, dt: number) {
  const g = weaponDef('grenadeLauncher').grenade!;
  p.age += dt;
  p.fuse -= dt;
  p.prevX = p.x;
  p.prevY = p.y;
  const decay = Math.exp(-g.drag * dt);
  p.vx *= decay;
  p.vy *= decay;
  p.spin += Math.hypot(p.vx, p.vy) * dt * 0.05;
  let nx = p.x + p.vx * dt;
  let ny = p.y + p.vy * dt;
  const hit = firstSegmentHit(world.map.segmentIndex, p.x, p.y, nx, ny);
  if (hit) {
    // Reflect off the wall's surface.
    const sx = hit.seg.bx - hit.seg.ax;
    const sy = hit.seg.by - hit.seg.ay;
    const sl = Math.hypot(sx, sy) || 1;
    let nnx = -sy / sl;
    let nny = sx / sl;
    if (nnx * p.vx + nny * p.vy > 0) {
      nnx = -nnx;
      nny = -nny;
    }
    const hx = p.x + (nx - p.x) * hit.t;
    const hy = p.y + (ny - p.y) * hit.t;
    const dot = p.vx * nnx + p.vy * nny;
    p.vx = (p.vx - 2 * dot * nnx) * g.bounce;
    p.vy = (p.vy - 2 * dot * nny) * g.bounce;
    nx = hx + nnx * 1.5;
    ny = hy + nny * 1.5;
    world.emit({ type: 'impact', x: hx, y: hy, angle: Math.atan2(p.vy, p.vx), surface: 'wall' });
  }
  p.x = nx;
  p.y = ny;
  for (const c of world.chars) {
    if (!c.alive) continue;
    if (c.id === p.ownerId && p.age < g.ownerGrace) continue;
    if ((c.x - p.x) ** 2 + (c.y - p.y) ** 2 <= (c.radius + p.radius) ** 2) {
      explode(world, p.x, p.y, world.charById(p.ownerId), p.weapon, p.shotId);
      p.active = false;
      return;
    }
  }
  if (p.fuse <= 0) {
    explode(world, p.x, p.y, world.charById(p.ownerId), p.weapon, p.shotId);
    p.active = false;
  }
}

/**
 * Area damage with linear falloff. Walls block the blast: a character only takes damage when there is
 * line of sight from the blast centre. Damages the user too.
 */
export function explode(world: World, x: number, y: number, owner: Character | null, weapon: WeaponId, shotId: number) {
  const def = weaponDef(weapon);
  const g = def.grenade!;
  const R = g.blastRadius;
  for (const c of world.chars) {
    if (!c.alive) continue;
    const dx = c.x - x;
    const dy = c.y - y;
    const d = Math.max(0, Math.hypot(dx, dy) - c.radius * 0.5);
    if (d > R) continue;
    if (lineBlocked(world.map.segmentIndex, x, y, c.x, c.y)) continue;
    const t = d / R;
    const dmg = def.damage * (1 - (1 - g.edgeDamageFrac) * t);
    const angle = Math.atan2(dy, dx);
    applyDamage(world, c, dmg, owner, weapon, angle, def.knockback * (1 - t * 0.5), { shotId, explosive: true });
  }
  world.emit({ type: 'explosion', x, y, radius: R, ownerId: owner ? owner.id : -1 });
  world.makeNoise(x, y, def.noiseRadius, owner ? owner.id : -1);
}
