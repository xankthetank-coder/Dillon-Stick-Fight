import { LIFETIME_KEY } from './lifetime';
import type { RunStats } from './runStats';
import { getStorage, int, loadVersioned, num, obj, saveVersioned, str, type StorageLike } from './storage';

export interface HighScore {
  name: string;
  round: number;
  kills: number;
  /** Seconds survived. */
  time: number;
  /** Epoch ms. */
  date: number;
}

export const HIGH_SCORES_KEY = 'dsg.highscores';
export const HIGH_SCORES_VERSION = 1;
export const LAST_NAME_KEY = 'dsg.lastName';
export const MAX_HIGH_SCORES = 10;
export const MAX_NAME_LENGTH = 12;
export const DEFAULT_NAME = 'Player';

/** Trims, strips control characters and collapses spaces; empty names become the default. */
export function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_NAME;
  // eslint-disable-next-line no-control-regex
  const clean = raw.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim();
  const chars = Array.from(clean).slice(0, MAX_NAME_LENGTH).join('').trim();
  return chars.length > 0 ? chars : DEFAULT_NAME;
}

/** Ranking: higher round, then more kills, then shorter time, then older entry first. */
export function compareScores(a: HighScore, b: HighScore): number {
  return b.round - a.round || b.kills - a.kills || a.time - b.time || a.date - b.date;
}

export function scoreFromRun(name: string, run: RunStats, date = Date.now()): HighScore {
  return {
    name: sanitizeName(name),
    round: run.roundReached,
    kills: run.totalKills,
    time: Math.round(run.timeSurvived * 10) / 10,
    date,
  };
}

export function sanitizeHighScores(raw: unknown): HighScore[] {
  if (!Array.isArray(raw)) return [];
  const out: HighScore[] = [];
  for (const item of raw.slice(0, 50)) {
    const o = obj(item);
    if (typeof o.round !== 'number' || typeof o.kills !== 'number') continue;
    out.push({
      name: sanitizeName(str(o.name, DEFAULT_NAME, 64)),
      round: int(o.round, 1, 1, 9999),
      kills: int(o.kills, 0, 0, 999999),
      time: num(o.time, 0, 0, 1e7),
      date: num(o.date, 0, 0),
    });
  }
  return out.sort(compareScores).slice(0, MAX_HIGH_SCORES);
}

/** The rank (0-based) this score would get, or -1 if it would not make the table. */
export function rankFor(list: readonly HighScore[], score: HighScore): number {
  const idx = list.findIndex((s) => compareScores(score, s) < 0);
  const rank = idx === -1 ? list.length : idx;
  return rank < MAX_HIGH_SCORES ? rank : -1;
}

export function qualifies(list: readonly HighScore[], score: HighScore): boolean {
  return score.kills > 0 || score.round > 1 ? rankFor(list, score) >= 0 : false;
}

/** Pure: returns the new table and the rank the score landed at (-1 if it didn't make it). */
export function insertScore(list: readonly HighScore[], score: HighScore): { list: HighScore[]; rank: number } {
  const rank = rankFor(list, score);
  if (rank < 0) return { list: [...list], rank };
  const next = [...list];
  next.splice(rank, 0, score);
  return { list: next.slice(0, MAX_HIGH_SCORES), rank };
}

export function loadHighScores(storage: StorageLike = getStorage()): HighScore[] {
  return loadVersioned(HIGH_SCORES_KEY, HIGH_SCORES_VERSION, sanitizeHighScores, () => [], storage);
}

export function saveHighScores(list: readonly HighScore[], storage: StorageLike = getStorage()): boolean {
  return saveVersioned(HIGH_SCORES_KEY, HIGH_SCORES_VERSION, list, storage);
}

export function loadLastName(storage: StorageLike = getStorage()): string {
  try {
    const n = storage.getItem(LAST_NAME_KEY);
    return n ? sanitizeName(n) : '';
  } catch {
    return '';
  }
}

export function saveLastName(name: string, storage: StorageLike = getStorage()) {
  try {
    storage.setItem(LAST_NAME_KEY, sanitizeName(name));
  } catch {
    /* ignore */
  }
}

/** Wipes lifetime stats and high scores (Settings > Reset stats). Settings and last name are kept. */
export function resetAllStats(storage: StorageLike = getStorage()) {
  for (const k of [HIGH_SCORES_KEY, LIFETIME_KEY]) {
    try {
      storage.removeItem(k);
    } catch {
      /* ignore */
    }
  }
}
