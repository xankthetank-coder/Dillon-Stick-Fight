/**
 * Every weapon's stats. Tiers decide spawn rarity (1 = common ... 4 = rare). Fists (tier 0) are the fallback.
 * Times are in seconds, distances in world pixels, damage in HP.
 */

export type WeaponId = 'fists' | 'pan' | 'bat' | 'pistol';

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
} as const;

/** Colour of the floor glow per tier. */
export const TIER_COLORS = [0xbbbbbb, 0x9be36b, 0x4fb4ff, 0xc77dff, 0xffa53a] as const;

export function weaponDef(id: WeaponId): WeaponDef {
  return WEAPONS[id];
}
