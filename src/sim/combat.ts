import type { WeaponId } from '../config/weapons';
import { weaponDef } from '../config/weapons';
import { lineBlocked } from '../systems/geometry';
import type { Character } from './entities';
import { angleDiff, degToRad } from './vec';
import type { World } from './world';

export interface DamageOptions {
  shotId?: number;
  explosive?: boolean;
}

/** Applies damage + knockback to a character, killing it at 0 HP. Returns damage actually dealt. */
export function applyDamage(
  world: World,
  target: Character,
  amount: number,
  attacker: Character | null,
  weapon: WeaponId,
  angle: number,
  knockback: number,
  opts: DamageOptions = {},
): number {
  if (!target.alive || amount <= 0) return 0;
  const immune = target.kind === 'player' && (world.godMode || world.playerInvulnerable);
  const dealt = immune ? 0 : Math.min(target.hp, amount);
  if (!immune) target.hp -= amount;
  target.hitFlash = 1;
  target.kbx += Math.cos(angle) * knockback;
  target.kby += Math.sin(angle) * knockback;
  target.lastHitBy = attacker ? attacker.id : -1;
  target.lastHitWeapon = weapon;
  world.emit({
    type: 'hit',
    targetId: target.id,
    attackerId: attacker ? attacker.id : -1,
    x: target.x,
    y: target.y,
    damage: dealt,
    weapon,
    angle,
    shotId: opts.shotId ?? -1,
  });
  world.onDamage(target, attacker, dealt, weapon);
  if (target.hp <= 0) killCharacter(world, target, attacker, weapon, angle, knockback, !!opts.explosive);
  return dealt;
}

export function killCharacter(
  world: World,
  victim: Character,
  killer: Character | null,
  weapon: WeaponId,
  angle: number,
  force: number,
  explosive: boolean,
) {
  if (!victim.alive) return;
  victim.alive = false;
  victim.hp = 0;
  victim.deaths++;
  victim.burnTime = 0;
  victim.swingTimer = 0;
  victim.firing = false;
  if (victim.weapon) {
    world.pickups.drop(victim.weapon, victim.x, victim.y);
    victim.weapon = null;
  }
  world.emit({
    type: 'death',
    id: victim.id,
    killerId: killer ? killer.id : -1,
    weapon,
    x: victim.x,
    y: victim.y,
    angle,
    force,
    explosive,
    color: victim.color,
  });
  if (killer && killer !== victim) killer.kills++;
  world.onKill(victim, killer, weapon);
}

/**
 * Resolves a melee swing at the moment of impact: everything inside the arc and reach,
 * with line of sight from the attacker, is hit.
 */
export function resolveMelee(world: World, attacker: Character, weapon: WeaponId, damageMul = 1): number {
  const def = weaponDef(weapon);
  const halfArc = degToRad(def.arcDeg ?? 90) / 2;
  let hits = 0;
  for (const t of world.chars) {
    if (t === attacker || !t.alive) continue;
    const dx = t.x - attacker.x;
    const dy = t.y - attacker.y;
    const d = Math.hypot(dx, dy);
    if (d > def.range + attacker.radius * 0.5 + t.radius) continue;
    const a = Math.atan2(dy, dx);
    // Point-blank targets are always inside the arc.
    if (d > attacker.radius + t.radius * 0.6 && Math.abs(angleDiff(attacker.facing, a)) > halfArc) continue;
    if (lineBlocked(world.map.segmentIndex, attacker.x, attacker.y, t.x, t.y)) continue;
    applyDamage(world, t, def.damage * damageMul, attacker, weapon, a, def.knockback);
    hits++;
  }
  return hits;
}
