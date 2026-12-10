import { weaponDef } from '../config/weapons';
import { lineHitFraction } from '../systems/geometry';
import { applyDamage } from './combat';
import { createProjectile, type Character, type Projectile } from './entities';
import { Pool } from './pool';
import type { World } from './world';

export const MAX_PROJECTILES = 160;

export function createProjectilePool() {
  return new Pool<Projectile>(MAX_PROJECTILES, createProjectile);
}

/** First t in [0,1] where segment p0->p1 enters a circle, or -1. */
export function segmentCircleT(x0: number, y0: number, x1: number, y1: number, cx: number, cy: number, r: number): number {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const fx = x0 - cx;
  const fy = y0 - cy;
  const c = fx * fx + fy * fy - r * r;
  if (c <= 0) return 0; // starts inside
  const a = dx * dx + dy * dy;
  if (a < 1e-12) return -1;
  const b = 2 * (fx * dx + fy * dy);
  const disc = b * b - 4 * a * c;
  if (disc < 0) return -1;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  return t >= 0 && t <= 1 ? t : -1;
}

/** Moves bullets/nails/bolts/pellets, colliding with walls, tall furniture and characters. */
export function updateProjectiles(world: World, dt: number) {
  for (const p of world.projectiles.items) {
    if (!p.active) continue;
    if (p.kind === 'grenade') {
      world.updateGrenade(p, dt);
      continue;
    }
    p.ttl -= dt;
    p.prevX = p.x;
    p.prevY = p.y;
    const nx = p.x + p.vx * dt;
    const ny = p.y + p.vy * dt;
    const wallT = lineHitFraction(world.map.segmentIndex, p.x, p.y, nx, ny);
    // Find characters hit along the path, nearest first.
    let consumed = false;
    for (let guard = 0; guard < 4 && !consumed; guard++) {
      let best: Character | null = null;
      let bestT = wallT;
      for (const c of world.chars) {
        if (!c.alive || c.id === p.ownerId || p.hitIds.includes(c.id)) continue;
        const t = segmentCircleT(p.x, p.y, nx, ny, c.x, c.y, c.radius + p.radius);
        if (t >= 0 && t <= bestT) {
          bestT = t;
          best = c;
        }
      }
      if (!best) break;
      const owner = world.charById(p.ownerId);
      const angle = Math.atan2(p.vy, p.vx);
      const spec = weaponDef(p.weapon).projectile;
      let dmg = p.damage;
      if (spec?.falloff) {
        const travelled = 1 - Math.max(0, p.ttl) / (weaponDef(p.weapon).range / Math.hypot(p.vx, p.vy));
        dmg *= 1 - spec.falloff * Math.min(1, Math.max(0, travelled));
      }
      applyDamage(world, best, dmg, owner, p.weapon, angle, p.knockback, { shotId: p.shotId });
      world.emit({ type: 'impact', x: p.x + (nx - p.x) * bestT, y: p.y + (ny - p.y) * bestT, angle, surface: 'body' });
      p.hitIds.push(best.id);
      if (p.pierce > 0) {
        p.pierce--;
        p.damage *= 0.75;
      } else {
        p.x += (nx - p.x) * bestT;
        p.y += (ny - p.y) * bestT;
        p.active = false;
        consumed = true;
      }
    }
    if (consumed) continue;
    if (wallT < 1) {
      p.x += (nx - p.x) * wallT;
      p.y += (ny - p.y) * wallT;
      world.emit({ type: 'impact', x: p.x, y: p.y, angle: Math.atan2(p.vy, p.vx), surface: 'wall' });
      p.active = false;
      continue;
    }
    p.x = nx;
    p.y = ny;
    if (p.ttl <= 0) p.active = false;
  }
}

/** Spawns the projectile(s) for one trigger pull. */
export function fireProjectiles(world: World, shooter: Character, ox: number, oy: number, angle: number, spreadMul = 1) {
  const def = weaponDef(shooter.weapon ? shooter.weapon.id : 'fists');
  const spec = def.projectile;
  if (!spec) return;
  const shotId = world.nextShotId++;
  const spread = (spec.spreadDeg * Math.PI) / 180;
  for (let i = 0; i < spec.pellets; i++) {
    const p = world.projectiles.obtain();
    if (!p) break;
    let a = angle + (world.rng.next() - 0.5) * spread * spreadMul;
    if (spec.pellets > 1) a = angle + ((i / (spec.pellets - 1)) - 0.5) * spread + (world.rng.next() - 0.5) * spread * 0.2;
    const speed = spec.speed * (spec.pellets > 1 ? world.rng.range(0.85, 1.1) : 1);
    p.kind = spec.kind;
    p.x = p.prevX = ox;
    p.y = p.prevY = oy;
    p.vx = Math.cos(a) * speed;
    p.vy = Math.sin(a) * speed;
    p.ownerId = shooter.id;
    p.weapon = def.id;
    p.damage = def.damage;
    p.knockback = def.knockback;
    p.ttl = def.range / speed;
    p.pierce = spec.pierce;
    p.hitIds.length = 0;
    p.shotId = shotId;
    p.radius = spec.radius;
    p.age = 0;
    p.fuse = 0;
    p.spin = 0;
  }
  world.emit({ type: 'shot', id: shooter.id, weapon: def.id, x: ox, y: oy, angle, shotId });
}
