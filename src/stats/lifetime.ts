import { WEAPON_IDS, type WeaponId } from '../config/weapons';
import { accuracy, type RunStats } from './runStats';
import { counterRecord, getStorage, int, loadVersioned, num, obj, saveVersioned, type StorageLike } from './storage';

/** Stats accumulated over every run on this device. */
export interface LifetimeStats {
  runs: number;
  totalKills: number;
  bestRound: number;
  mostKillsInRun: number;
  bestMultiKill: number;
  /** Seconds. */
  playTime: number;
  shotsFired: number;
  shotsHit: number;
  damageDealt: number;
  damageTaken: number;
  killsByWeapon: Record<string, number>;
  /** Weapons that killed the player, by count. */
  deathsByWeapon: Record<string, number>;
}

export const LIFETIME_KEY = 'dsg.lifetime';
export const LIFETIME_VERSION = 1;

export function defaultLifetime(): LifetimeStats {
  return {
    runs: 0,
    totalKills: 0,
    bestRound: 0,
    mostKillsInRun: 0,
    bestMultiKill: 0,
    playTime: 0,
    shotsFired: 0,
    shotsHit: 0,
    damageDealt: 0,
    damageTaken: 0,
    killsByWeapon: {},
    deathsByWeapon: {},
  };
}

const knownWeapon = (rec: Record<string, number>) => {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(rec)) if ((WEAPON_IDS as readonly string[]).includes(k) || k === 'burn') out[k] = v;
  return out;
};

export function sanitizeLifetime(raw: unknown): LifetimeStats {
  const o = obj(raw);
  const shotsFired = int(o.shotsFired, 0);
  return {
    runs: int(o.runs, 0),
    totalKills: int(o.totalKills, 0),
    bestRound: int(o.bestRound, 0, 0, 9999),
    mostKillsInRun: int(o.mostKillsInRun, 0),
    bestMultiKill: int(o.bestMultiKill, 0, 0, 999),
    playTime: num(o.playTime, 0, 0),
    shotsFired,
    shotsHit: int(o.shotsHit, 0, 0, shotsFired),
    damageDealt: num(o.damageDealt, 0, 0),
    damageTaken: num(o.damageTaken, 0, 0),
    killsByWeapon: knownWeapon(counterRecord(o.killsByWeapon)),
    deathsByWeapon: knownWeapon(counterRecord(o.deathsByWeapon)),
  };
}

const addCounts = (a: Record<string, number>, b: Record<string, number>) => {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = (out[k] ?? 0) + v;
  return out;
};

/** Pure: folds one finished (or abandoned) run into the lifetime totals. */
export function recordRun(life: LifetimeStats, run: RunStats): LifetimeStats {
  const deaths = { ...life.deathsByWeapon };
  if (run.killedBy) deaths[run.killedBy] = (deaths[run.killedBy] ?? 0) + 1;
  return {
    runs: life.runs + 1,
    totalKills: life.totalKills + run.totalKills,
    bestRound: Math.max(life.bestRound, run.roundReached),
    mostKillsInRun: Math.max(life.mostKillsInRun, run.totalKills),
    bestMultiKill: Math.max(life.bestMultiKill, run.bestMultiKill),
    playTime: life.playTime + run.timeSurvived,
    shotsFired: life.shotsFired + run.shotsFired,
    shotsHit: life.shotsHit + run.shotsHit,
    damageDealt: life.damageDealt + run.damageDealt,
    damageTaken: life.damageTaken + run.damageTaken,
    killsByWeapon: addCounts(life.killsByWeapon, run.killsByWeapon),
    deathsByWeapon: deaths,
  };
}

/** The key with the highest count (ties go to the first one seen); null if empty. */
export function topKey(rec: Record<string, number>): string | null {
  let best: string | null = null;
  let bestN = 0;
  for (const [k, v] of Object.entries(rec)) {
    if (v > bestN) {
      best = k;
      bestN = v;
    }
  }
  return best;
}

/** The weapon the player has the most kills with. */
export function favoriteWeapon(life: LifetimeStats): WeaponId | null {
  return topKey(life.killsByWeapon) as WeaponId | null;
}

/** The weapon that has killed the player most often. */
export function nemesisWeapon(life: LifetimeStats): WeaponId | null {
  return topKey(life.deathsByWeapon) as WeaponId | null;
}

export function lifetimeAccuracy(life: LifetimeStats): number {
  return accuracy(life.shotsFired, life.shotsHit);
}

export function loadLifetime(storage: StorageLike = getStorage()): LifetimeStats {
  return loadVersioned(LIFETIME_KEY, LIFETIME_VERSION, sanitizeLifetime, defaultLifetime, storage);
}

export function saveLifetime(life: LifetimeStats, storage: StorageLike = getStorage()): boolean {
  return saveVersioned(LIFETIME_KEY, LIFETIME_VERSION, life, storage);
}

/** Loads, records and saves in one step; returns the new totals. */
export function commitRun(run: RunStats, storage: StorageLike = getStorage()): LifetimeStats {
  const next = recordRun(loadLifetime(storage), run);
  saveLifetime(next, storage);
  return next;
}
