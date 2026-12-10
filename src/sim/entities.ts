/** Plain-data game entities. No Phaser imports. */
import type { ProjectileKind, WeaponId } from '../config/weapons';
import type { BotBrain } from '../systems/ai';

export type CharacterKind = 'player' | 'bot' | 'dummy';

export interface WeaponInstance {
  id: WeaponId;
  /** Remaining ammo/fuel (Infinity for unlimited weapons). */
  ammo: number;
}

export interface Character {
  id: number;
  kind: CharacterKind;
  name: string;
  color: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Knockback velocity, decays over time. */
  kbx: number;
  kby: number;
  facing: number;
  radius: number;
  maxSpeed: number;
  accel: number;
  decel: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  /** Visual walk cycle. */
  walkPhase: number;
  moveFrac: number;
  /** null = fists. */
  weapon: WeaponInstance | null;
  attackCooldown: number;
  /** > 0 while a melee swing is winding up toward its impact. */
  swingTimer: number;
  /** Seconds since the last attack started (drives animation). */
  attackAnim: number;
  punchSide: number;
  /** True while a continuous weapon (chainsaw/flamethrower) is running this tick. */
  firing: boolean;
  /** 1 -> 0 white hit flash. */
  hitFlash: number;
  kills: number;
  deaths: number;
  respawnTimer: number;
  lastHitBy: number;
  lastHitWeapon: WeaponId;
  /** Burning status: seconds left, time to next tick, who set it. */
  burnTime: number;
  burnTick: number;
  burnSourceId: number;
  /** Per-target cooldown so flame particles only hurt at a fixed tick rate. */
  flameHitCd: number;
  /** Continuous melee (chainsaw) damage tick timer. */
  continuousTick: number;
  spawnX: number;
  spawnY: number;
  /** Last requested aim distance (grenade launcher range). */
  aimDistance: number;
  /** AI state for bots; null for the player and dummies. */
  brain: BotBrain | null;
}

export interface CharacterOptions {
  name: string;
  color: number;
  radius: number;
  maxSpeed: number;
  accel: number;
  decel: number;
  maxHp: number;
}

export function createCharacter(id: number, kind: CharacterKind, x: number, y: number, o: CharacterOptions): Character {
  return {
    id,
    kind,
    name: o.name,
    color: o.color,
    x,
    y,
    vx: 0,
    vy: 0,
    kbx: 0,
    kby: 0,
    facing: 0,
    radius: o.radius,
    maxSpeed: o.maxSpeed,
    accel: o.accel,
    decel: o.decel,
    hp: o.maxHp,
    maxHp: o.maxHp,
    alive: true,
    walkPhase: 0,
    moveFrac: 0,
    weapon: null,
    attackCooldown: 0,
    swingTimer: 0,
    attackAnim: 99,
    punchSide: 0,
    firing: false,
    hitFlash: 0,
    kills: 0,
    deaths: 0,
    respawnTimer: 0,
    lastHitBy: -1,
    lastHitWeapon: 'fists',
    burnTime: 0,
    burnTick: 0,
    burnSourceId: -1,
    flameHitCd: 0,
    continuousTick: 0,
    spawnX: x,
    spawnY: y,
    aimDistance: 200,
    brain: null,
  };
}

export interface Projectile {
  active: boolean;
  kind: ProjectileKind;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  ownerId: number;
  weapon: WeaponId;
  damage: number;
  knockback: number;
  ttl: number;
  pierce: number;
  hitIds: number[];
  shotId: number;
  radius: number;
  /** Grenades: seconds until detonation, and time alive (owner immunity window). */
  fuse: number;
  age: number;
  spin: number;
}

export function createProjectile(): Projectile {
  return {
    active: false,
    kind: 'bullet',
    x: 0,
    y: 0,
    prevX: 0,
    prevY: 0,
    vx: 0,
    vy: 0,
    ownerId: -1,
    weapon: 'pistol',
    damage: 0,
    knockback: 0,
    ttl: 0,
    pierce: 0,
    hitIds: [],
    shotId: 0,
    radius: 2,
    fuse: 0,
    age: 0,
    spin: 0,
  };
}

export interface Pickup {
  id: number;
  kind: 'weapon' | 'health';
  x: number;
  y: number;
  weapon: WeaponInstance | null;
  /** Index into the map's weapon/health spawn list, or -1 for a dropped weapon. */
  spawnIndex: number;
  active: boolean;
  /** Inactive spawn: seconds until respawn. Dropped weapon: seconds until it vanishes. */
  timer: number;
  /** Seconds since it appeared (pop-in animation). */
  age: number;
  /** Id of the character who just dropped it: they won't auto-grab it back until they step off it. */
  noAutoFor?: number;
}
