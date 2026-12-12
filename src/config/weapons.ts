/**
 * Every weapon's stats. Tiers decide spawn rarity (1 = common ... 4 = rare). Fists (tier 0) are the fallback.
 * Times are in seconds, distances in world pixels, damage in HP.
 */

export type WeaponId =
  | 'fists'
  | 'pan'
  | 'broom'
  | 'knife'
  | 'bat'
  | 'machete'
  | 'axe'
  | 'chainsaw'
  | 'nailgun'
  | 'pistol'
  | 'crossbow'
  | 'smg'
  | 'shotgun'
  | 'grenadeLauncher'
  | 'flamethrower';

export type WeaponType = 'melee' | 'ranged' | 'special';
/** How the stick figure holds it. */
export type HoldStyle = 'fists' | 'melee' | 'gun' | 'heavy';
export type ProjectileKind = 'bullet' | 'nail' | 'bolt' | 'pellet' | 'grenade';

export interface ProjectileSpec {
  kind: ProjectileKind;
  speed: number;
  spreadDeg: number;
  pellets: number;
  /** How many extra targets a projectile passes through. */
  pierce: number;
  radius: number;
  /** Damage falls off linearly to (1 - falloff) at max range. */
  falloff?: number;
}

/** Continuous melee (chainsaw): damage every tick while held. */
export interface ContinuousSpec {
  tickInterval: number;
  /** Fuel used per second while running. */
  fuelPerSecond: number;
}

export interface GrenadeSpec {
  fuse: number;
  blastRadius: number;
  /** Damage at the edge of the blast as a fraction of full damage. */
  edgeDamageFrac: number;
  /** Velocity decay per second (exponential drag). */
  drag: number;
  /** Fraction of speed kept after bouncing off a wall. */
  bounce: number;
  /** The shooter can't trigger their own grenade on contact for this long. */
  ownerGrace: number;
  minRange: number;
  maxRange: number;
}

export interface FlameSpec {
  /** Flame particles emitted per second. */
  rate: number;
  speed: number;
  spreadDeg: number;
  /** Particle lifetime (range ~= speed * life). */
  life: number;
  fuelPerSecond: number;
  /** Seconds between flame damage ticks on the same target. */
  tickInterval: number;
  burnDuration: number;
  burnDps: number;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  tier: 0 | 1 | 2 | 3 | 4;
  type: WeaponType;
  hold: HoldStyle;
  damage: number;
  /** Melee reach, or projectile travel distance. */
  range: number;
  /** Seconds between attacks (rate of fire = 1 / cooldown). */
  cooldown: number;
  knockback: number;
  /** Bots within this radius hear the attack and investigate. Melee is quiet. */
  noiseRadius: number;
  /** Ammo (or fuel) when full; undefined = unlimited. */
  maxAmmo?: number;
  ammoLabel?: 'ammo' | 'fuel';
  /** Melee swing arc (degrees) and time from swing start to impact. */
  arcDeg?: number;
  windup?: number;
  projectile?: ProjectileSpec;
  continuous?: ContinuousSpec;
  grenade?: GrenadeSpec;
  flame?: FlameSpec;
  /** Movement speed multiplier while holding it. */
  moveSpeedMul?: number;
  /** Seconds of hit-stop when this weapon lands a hit. */
  hitstop: number;
  /** Screen shake intensity on hit (0..1). */
  shake: number;
  /** Distance a bot tries to keep from its target with this weapon. */
  preferredRange: number;
  /** Accent colour used for the HUD and pickup glow. */
  color: number;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  fists: {
    id: 'fists',
    name: 'Fists',
    tier: 0,
    type: 'melee',
    hold: 'fists',
    damage: 9,
    range: 30,
    cooldown: 0.32,
    knockback: 120,
    noiseRadius: 90,
    arcDeg: 80,
    windup: 0.07,
    hitstop: 0.03,
    shake: 0.1,
    preferredRange: 22,
    color: 0xdddddd,
  },
  pan: {
    id: 'pan',
    name: 'Frying Pan',
    tier: 1,
    type: 'melee',
    hold: 'melee',
    damage: 26,
    range: 44,
    cooldown: 0.55,
    knockback: 260,
    noiseRadius: 140,
    arcDeg: 100,
    windup: 0.13,
    hitstop: 0.06,
    shake: 0.25,
    preferredRange: 32,
    color: 0x9aa3ab,
  },
  broom: {
    id: 'broom',
    name: 'Broom',
    tier: 1,
    type: 'melee',
    hold: 'melee',
    damage: 14,
    range: 72,
    cooldown: 0.6,
    knockback: 300,
    noiseRadius: 120,
    arcDeg: 95,
    windup: 0.15,
    hitstop: 0.04,
    shake: 0.15,
    preferredRange: 52,
    color: 0xe0c060,
  },
  knife: {
    id: 'knife',
    name: 'Kitchen Knife',
    tier: 1,
    type: 'melee',
    hold: 'melee',
    damage: 15,
    range: 32,
    cooldown: 0.2,
    knockback: 60,
    noiseRadius: 70,
    arcDeg: 70,
    windup: 0.05,
    hitstop: 0.025,
    shake: 0.08,
    preferredRange: 22,
    color: 0xdfe6ea,
  },
  bat: {
    id: 'bat',
    name: 'Baseball Bat',
    tier: 1,
    type: 'melee',
    hold: 'melee',
    damage: 32,
    range: 52,
    cooldown: 0.85,
    knockback: 520,
    noiseRadius: 140,
    arcDeg: 110,
    windup: 0.22,
    hitstop: 0.08,
    shake: 0.35,
    preferredRange: 38,
    color: 0xd9b27c,
  },
  machete: {
    id: 'machete',
    name: 'Machete',
    tier: 2,
    type: 'melee',
    hold: 'melee',
    damage: 30,
    range: 50,
    cooldown: 0.42,
    knockback: 200,
    noiseRadius: 120,
    arcDeg: 145,
    windup: 0.1,
    hitstop: 0.05,
    shake: 0.2,
    preferredRange: 34,
    color: 0xc9d1d6,
  },
  axe: {
    id: 'axe',
    name: 'Fire Axe',
    tier: 3,
    type: 'melee',
    hold: 'melee',
    damage: 62,
    range: 56,
    cooldown: 1.05,
    knockback: 440,
    noiseRadius: 150,
    arcDeg: 110,
    windup: 0.3,
    hitstop: 0.1,
    shake: 0.45,
    preferredRange: 38,
    color: 0xd23b30,
  },
  chainsaw: {
    id: 'chainsaw',
    name: 'Chainsaw',
    tier: 4,
    type: 'melee',
    hold: 'heavy',
    damage: 8,
    range: 50,
    cooldown: 0.08,
    knockback: 18,
    noiseRadius: 650,
    maxAmmo: 100,
    ammoLabel: 'fuel',
    arcDeg: 75,
    windup: 0.01,
    continuous: { tickInterval: 0.08, fuelPerSecond: 7 },
    moveSpeedMul: 0.65,
    hitstop: 0,
    shake: 0.06,
    preferredRange: 30,
    color: 0xf07a1a,
  },
  nailgun: {
    id: 'nailgun',
    name: 'Nail Gun',
    tier: 2,
    type: 'ranged',
    hold: 'gun',
    damage: 9,
    range: 520,
    cooldown: 0.11,
    knockback: 50,
    noiseRadius: 380,
    maxAmmo: 25,
    ammoLabel: 'ammo',
    projectile: { kind: 'nail', speed: 950, spreadDeg: 6, pellets: 1, pierce: 0, radius: 2 },
    hitstop: 0.015,
    shake: 0.06,
    preferredRange: 220,
    color: 0xf2c230,
  },
  pistol: {
    id: 'pistol',
    name: 'Pistol',
    tier: 2,
    type: 'ranged',
    hold: 'gun',
    damage: 21,
    range: 720,
    cooldown: 0.3,
    knockback: 110,
    noiseRadius: 520,
    maxAmmo: 12,
    ammoLabel: 'ammo',
    projectile: { kind: 'bullet', speed: 1150, spreadDeg: 1.5, pellets: 1, pierce: 0, radius: 2 },
    hitstop: 0.03,
    shake: 0.15,
    preferredRange: 260,
    color: 0x5a6070,
  },
  crossbow: {
    id: 'crossbow',
    name: 'Crossbow',
    tier: 3,
    type: 'ranged',
    hold: 'gun',
    damage: 70,
    range: 900,
    cooldown: 1.1,
    knockback: 320,
    noiseRadius: 200,
    maxAmmo: 6,
    ammoLabel: 'ammo',
    projectile: { kind: 'bolt', speed: 1050, spreadDeg: 0.5, pellets: 1, pierce: 1, radius: 3 },
    hitstop: 0.08,
    shake: 0.25,
    preferredRange: 340,
    color: 0x7a4f2a,
  },
  smg: {
    id: 'smg',
    name: 'SMG',
    tier: 3,
    type: 'ranged',
    hold: 'gun',
    damage: 11,
    range: 620,
    cooldown: 0.075,
    knockback: 70,
    noiseRadius: 620,
    maxAmmo: 40,
    ammoLabel: 'ammo',
    projectile: { kind: 'bullet', speed: 1150, spreadDeg: 12, pellets: 1, pierce: 0, radius: 2 },
    hitstop: 0.015,
    shake: 0.08,
    preferredRange: 230,
    color: 0x1e2024,
  },
  shotgun: {
    id: 'shotgun',
    name: 'Shotgun',
    tier: 3,
    type: 'ranged',
    hold: 'gun',
    damage: 13,
    range: 340,
    cooldown: 0.85,
    knockback: 120,
    noiseRadius: 720,
    maxAmmo: 8,
    ammoLabel: 'ammo',
    projectile: { kind: 'pellet', speed: 900, spreadDeg: 26, pellets: 8, pierce: 0, radius: 2.5, falloff: 0.6 },
    hitstop: 0.07,
    shake: 0.35,
    preferredRange: 140,
    color: 0x7a4f2a,
  },
  grenadeLauncher: {
    id: 'grenadeLauncher',
    name: 'Grenade Launcher',
    tier: 4,
    type: 'special',
    hold: 'heavy',
    // A direct hit takes about half of a full-health player's HP (~50); the blast edge does ~14.
    damage: 55,
    range: 460,
    cooldown: 0.9,
    knockback: 720,
    noiseRadius: 800,
    maxAmmo: 5,
    ammoLabel: 'ammo',
    grenade: {
      fuse: 1.3,
      blastRadius: 135,
      edgeDamageFrac: 0.25,
      drag: 3,
      bounce: 0.55,
      ownerGrace: 0.25,
      minRange: 90,
      maxRange: 460,
    },
    hitstop: 0.1,
    shake: 1,
    preferredRange: 300,
    color: 0x5a6b3a,
  },
  flamethrower: {
    id: 'flamethrower',
    name: 'Flamethrower',
    tier: 4,
    type: 'special',
    hold: 'heavy',
    damage: 5,
    range: 180,
    cooldown: 0,
    knockback: 25,
    noiseRadius: 450,
    maxAmmo: 100,
    ammoLabel: 'fuel',
    flame: {
      rate: 42,
      speed: 380,
      spreadDeg: 16,
      life: 0.47,
      fuelPerSecond: 14,
      tickInterval: 0.12,
      burnDuration: 3,
      burnDps: 8,
    },
    hitstop: 0,
    shake: 0.04,
    preferredRange: 120,
    color: 0xc0392b,
  },
};

export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];

/** Weapons that can appear on the floor (everything but fists). */
export const SPAWNABLE_WEAPONS: WeaponId[] = WEAPON_IDS.filter((id) => WEAPONS[id].tier > 0);

export const PICKUP = {
  /** Radius within which a character is "standing on" a pickup. */
  radius: 22,
  /** A taken weapon respawns at its spawn point after this many seconds. */
  weaponRespawn: 20,
  /** Dropped weapons disappear after this long so the floor doesn't clutter. */
  droppedLifetime: 35,
  /**
   * Walking over a better weapon swaps it in automatically (players and bots). "Better" means a higher
   * tier, or the same tier when your weapon's ammo/fuel is below `lowAmmoFrac` and the floor one has more.
   */
  autoUpgrade: true,
  lowAmmoFrac: 0.2,
} as const;

export const HEALTH_KIT = {
  amount: 40,
  /** Seconds before a taken kit comes back. */
  respawn: 30,
  /** Kits first appear after a random delay in this range (seconds), so they "spawn occasionally". */
  initialDelay: [6, 24] as [number, number],
} as const;

/** Max simultaneous flame particles across all flamethrowers (performance cap). */
export const MAX_FLAMES = 110;

/** Colour of the floor glow per tier. */
export const TIER_COLORS = [0xbbbbbb, 0x9be36b, 0x4fb4ff, 0xc77dff, 0xffa53a] as const;

export function weaponDef(id: WeaponId): WeaponDef {
  return WEAPONS[id];
}
