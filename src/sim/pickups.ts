import { HEALTH_KIT, PICKUP, SPAWNABLE_WEAPONS, WEAPONS, weaponDef, type WeaponId } from '../config/weapons';
import type { Character, Pickup, WeaponInstance } from './entities';
import type { Rng } from './rng';
import type { World } from './world';

/** A fresh, full weapon. */
/**
 * Pure: is `candidate` better than `current`? A higher tier always is. The same tier is when the current
 * weapon is nearly empty (below PICKUP.lowAmmoFrac of its max) and the candidate holds more.
 */
export function isBetterWeapon(candidate: WeaponInstance, current: WeaponInstance): boolean {
  const a = weaponDef(candidate.id);
  const b = weaponDef(current.id);
  if (a.tier !== b.tier) return a.tier > b.tier;
  if (b.maxAmmo === undefined || !Number.isFinite(current.ammo)) return false;
  return current.ammo < b.maxAmmo * PICKUP.lowAmmoFrac && candidate.ammo > current.ammo;
}

export function makeWeapon(id: WeaponId): WeaponInstance {
  const def = weaponDef(id);
  return { id, ammo: def.maxAmmo ?? Infinity };
}

/**
 * Chooses a weapon for a spawn point: a tier is picked from the point's allowed tiers using the round's
 * tier weights, then a weapon of that tier. Falls back to the best available lower tier.
 */
export function rollWeaponForSpawn(rng: Rng, allowedTiers: readonly number[], tierWeights: readonly number[]): WeaponId {
  const weights = allowedTiers.map((t) => tierWeights[t] ?? 0);
  let idx = rng.weighted(weights);
  if (idx < 0) idx = 0;
  let tier = allowedTiers[idx];
  for (; tier >= 1; tier--) {
    const options = SPAWNABLE_WEAPONS.filter((id) => WEAPONS[id].tier === tier);
    if (options.length) return rng.pick(options);
  }
  return rng.pick(SPAWNABLE_WEAPONS);
}

/** Weapon + health pickups: spawn points, respawn timers, dropped weapons, auto pickup and swap. */
export class PickupManager {
  readonly items: Pickup[] = [];
  private nextId = 1;

  constructor(private world: World) {}

  initWeaponSpawns() {
    const spawns = this.world.map.def.weaponSpawns;
    spawns.forEach((s, i) => {
      this.items.push({
        id: this.nextId++,
        kind: 'weapon',
        x: s.x,
        y: s.y,
        weapon: makeWeapon(this.roll(i)),
        spawnIndex: i,
        active: true,
        timer: 0,
        age: 0,
      });
    });
  }

  initHealthSpawns() {
    const [lo, hi] = HEALTH_KIT.initialDelay;
    this.world.map.def.healthSpawns.forEach((s, i) => {
      this.items.push({
        id: this.nextId++,
        kind: 'health',
        x: s.x,
        y: s.y,
        weapon: null,
        spawnIndex: i,
        active: false,
        timer: this.world.rng.range(lo, hi),
        age: 0,
      });
    });
  }

  /** Hurt characters heal by walking over an active health kit. */
  tryHeal(c: Character): boolean {
    if (!c.alive || c.hp >= c.maxHp) return false;
    for (const p of this.items) {
      if (!p.active || p.kind !== 'health') continue;
      if ((p.x - c.x) ** 2 + (p.y - c.y) ** 2 > (PICKUP.radius + c.radius * 0.5) ** 2) continue;
      const before = c.hp;
      c.hp = Math.min(c.maxHp, c.hp + HEALTH_KIT.amount);
      c.burnTime = 0;
      p.active = false;
      p.timer = HEALTH_KIT.respawn;
      this.world.emit({ type: 'health', id: c.id, x: p.x, y: p.y, amount: c.hp - before });
      return true;
    }
    return false;
  }

  private roll(spawnIndex: number): WeaponId {
    const s = this.world.map.def.weaponSpawns[spawnIndex];
    return rollWeaponForSpawn(this.world.rng, s.tiers, this.world.tierWeights);
  }

  /** Drops a weapon on the floor. `droppedBy` won't auto-grab it back until they step away from it. */
  drop(weapon: WeaponInstance, x: number, y: number, droppedBy?: number) {
    // Reuse an old dropped slot if possible.
    let p = this.items.find((it) => it.spawnIndex === -1 && it.kind === 'weapon' && !it.active);
    if (!p) {
      p = { id: this.nextId++, kind: 'weapon', x, y, weapon: null, spawnIndex: -1, active: false, timer: 0, age: 0 };
      this.items.push(p);
    }
    p.x = x;
    p.y = y;
    p.weapon = { ...weapon };
    p.active = true;
    p.timer = PICKUP.droppedLifetime;
    p.age = 0;
    p.noAutoFor = droppedBy;
  }

  update(dt: number) {
    for (const p of this.items) {
      p.age += dt;
      if (p.spawnIndex >= 0) {
        if (!p.active) {
          p.timer -= dt;
          if (p.timer <= 0) {
            if (p.kind === 'weapon') p.weapon = makeWeapon(this.roll(p.spawnIndex));
            p.active = true;
            p.age = 0;
          }
        }
      } else if (p.spawnIndex === -1 && p.active) {
        p.timer -= dt;
        if (p.timer <= 0) p.active = false;
      }
    }
  }

  /** Nearest weapon pickup the character is standing on (excluding `exclude`). */
  weaponUnder(c: Character, exclude: Pickup | null = null): Pickup | null {
    let best: Pickup | null = null;
    let bestD = (PICKUP.radius + c.radius * 0.5) ** 2;
    for (const p of this.items) {
      if (!p.active || p.kind !== 'weapon' || p === exclude) continue;
      const d = (p.x - c.x) ** 2 + (p.y - c.y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  private take(c: Character, p: Pickup) {
    if (!p.weapon) return;
    c.weapon = p.weapon;
    p.weapon = null;
    p.active = false;
    if (p.spawnIndex >= 0) p.timer = PICKUP.weaponRespawn;
    c.attackCooldown = Math.max(c.attackCooldown, 0.15);
    c.swingTimer = 0;
    this.world.emit({ type: 'pickup', id: c.id, weapon: c.weapon.id, x: p.x, y: p.y });
    this.world.onPickup(c);
  }

  /**
   * Walking over a weapon picks it up automatically when your hands are empty, or swaps it in when it's
   * better than what you hold (see PICKUP.autoUpgrade). A weapon you just dropped is skipped until you
   * step off it, so a deliberate swap to a weaker weapon sticks.
   */
  tryAutoPickup(c: Character): boolean {
    if (!c.alive) return false;
    const reach = (PICKUP.radius + c.radius * 0.5) ** 2;
    let best: Pickup | null = null;
    let bestD = Infinity;
    for (const p of this.items) {
      if (p.kind !== 'weapon') continue;
      const d = (p.x - c.x) ** 2 + (p.y - c.y) ** 2;
      if (p.noAutoFor === c.id) {
        if (d > reach) p.noAutoFor = undefined; // stepped off: it's fair game again
        continue;
      }
      if (!p.active || !p.weapon || d >= reach || d >= bestD) continue;
      if (c.weapon && !(PICKUP.autoUpgrade && isBetterWeapon(p.weapon, c.weapon))) continue;
      best = p;
      bestD = d;
    }
    if (!best) return false;
    const old = c.weapon;
    this.take(c, best);
    if (old) this.drop(old, c.x, c.y, c.id);
    return true;
  }

  /** Armed characters swap: drop the current weapon here and take the one underneath. */
  swap(c: Character): boolean {
    if (!c.alive) return false;
    const p = this.weaponUnder(c);
    if (!p) return false;
    const old = c.weapon;
    this.take(c, p);
    if (old) this.drop(old, c.x, c.y, c.id);
    return true;
  }
}
