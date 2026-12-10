import { describe, expect, it } from 'vitest';
import {
  DEFAULT_NAME,
  HIGH_SCORES_KEY,
  MAX_HIGH_SCORES,
  compareScores,
  insertScore,
  loadHighScores,
  loadLastName,
  qualifies,
  rankFor,
  resetAllStats,
  sanitizeHighScores,
  sanitizeName,
  saveHighScores,
  saveLastName,
  scoreFromRun,
  type HighScore,
} from '../src/stats/highScores';
import {
  LIFETIME_KEY,
  commitRun,
  defaultLifetime,
  favoriteWeapon,
  lifetimeAccuracy,
  loadLifetime,
  nemesisWeapon,
  recordRun,
  sanitizeLifetime,
} from '../src/stats/lifetime';
import { RunStatsTracker, newRunStats, type RunStats } from '../src/stats/runStats';
import { createMemoryStorage } from '../src/stats/storage';

function run(over: Partial<RunStats> = {}): RunStats {
  return { ...newRunStats(), ...over };
}
const score = (round: number, kills: number, time: number, name = 'A', date = 0): HighScore => ({ name, round, kills, time, date });

describe('run stats tracker', () => {
  it('counts kills by weapon, accuracy, damage and multi-kills', () => {
    const s = newRunStats();
    const t = new RunStatsTracker(s, 1, (id) => `bot${id}`);
    t.consume({ type: 'shot', id: 1, weapon: 'pistol', x: 0, y: 0, angle: 0 } as never, 0);
    t.consume({ type: 'shot', id: 1, weapon: 'pistol', x: 0, y: 0, angle: 0 } as never, 0);
    t.consume({ type: 'hit', attackerId: 1, targetId: 2, damage: 30, shotId: 5 } as never, 0);
    t.consume({ type: 'hit', attackerId: 1, targetId: 3, damage: 30, shotId: 5 } as never, 0); // same shot pierced
    t.consume({ type: 'hit', attackerId: 2, targetId: 1, damage: 12, shotId: 0 } as never, 0);
    t.consume({ type: 'death', id: 2, killerId: 1, weapon: 'pistol' } as never, 1);
    t.consume({ type: 'death', id: 3, killerId: 1, weapon: 'bat' } as never, 2);
    t.consume({ type: 'death', id: 4, killerId: 1, weapon: 'bat' } as never, 9);
    t.consume({ type: 'death', id: 1, killerId: 5, weapon: 'axe' } as never, 10);
    expect(s.totalKills).toBe(3);
    expect(s.killsByWeapon).toEqual({ pistol: 1, bat: 2 });
    expect(s.shotsFired).toBe(2);
    expect(s.shotsHit).toBe(1);
    expect(s.damageDealt).toBe(60);
    expect(s.damageTaken).toBe(12);
    expect(s.bestMultiKill).toBe(2);
    expect(s.killedBy).toBe('axe');
    expect(s.killedByName).toBe('bot5');
  });
});

describe('lifetime stats', () => {
  it('accumulates runs', () => {
    let life = defaultLifetime();
    life = recordRun(life, run({ roundReached: 3, totalKills: 9, killsByWeapon: { bat: 5, pistol: 4 }, timeSurvived: 100, shotsFired: 10, shotsHit: 5, killedBy: 'shotgun' }));
    life = recordRun(life, run({ roundReached: 2, totalKills: 4, killsByWeapon: { pistol: 4 }, timeSurvived: 50, shotsFired: 10, shotsHit: 7, killedBy: 'shotgun', bestMultiKill: 3 }));
    life = recordRun(life, run({ roundReached: 1, totalKills: 0, killedBy: 'knife' }));
    expect(life.runs).toBe(3);
    expect(life.totalKills).toBe(13);
    expect(life.bestRound).toBe(3);
    expect(life.mostKillsInRun).toBe(9);
    expect(life.bestMultiKill).toBe(3);
    expect(life.playTime).toBe(150);
    expect(favoriteWeapon(life)).toBe('pistol');
    expect(nemesisWeapon(life)).toBe('shotgun');
    expect(lifetimeAccuracy(life)).toBeCloseTo(0.6);
  });

  it('has no favorite or nemesis when empty, and accuracy 0', () => {
    const life = defaultLifetime();
    expect(favoriteWeapon(life)).toBeNull();
    expect(nemesisWeapon(life)).toBeNull();
    expect(lifetimeAccuracy(life)).toBe(0);
  });

  it('persists and survives corrupt or hostile data', () => {
    const st = createMemoryStorage();
    expect(loadLifetime(st)).toEqual(defaultLifetime());
    commitRun(run({ totalKills: 2, roundReached: 2 }), st);
    commitRun(run({ totalKills: 3 }), st);
    expect(loadLifetime(st).totalKills).toBe(5);
    expect(loadLifetime(st).runs).toBe(2);

    st.setItem(LIFETIME_KEY, 'garbage{');
    expect(loadLifetime(st)).toEqual(defaultLifetime());
    st.setItem(LIFETIME_KEY, JSON.stringify({ v: 1, data: { runs: -5, totalKills: 'lots', shotsFired: 3, shotsHit: 99, killsByWeapon: { bat: 2, __proto__x: 1, evil: 4, pistol: -1 } } }));
    const s = loadLifetime(st);
    expect(s.runs).toBe(0);
    expect(s.totalKills).toBe(0);
    expect(s.shotsHit).toBe(3);
    expect(s.killsByWeapon).toEqual({ bat: 2 });
    expect(sanitizeLifetime(null)).toEqual(defaultLifetime());
  });
});

describe('high scores', () => {
  it('ranks by round, then kills, then shortest time', () => {
    const list = [score(2, 5, 90), score(3, 1, 300), score(2, 5, 60), score(2, 8, 500)].sort(compareScores);
    expect(list.map((s) => [s.round, s.kills, s.time])).toEqual([
      [3, 1, 300],
      [2, 8, 500],
      [2, 5, 60],
      [2, 5, 90],
    ]);
  });

  it('keeps only the top 10 and reports the rank', () => {
    let list: HighScore[] = [];
    for (let i = 1; i <= 12; i++) list = insertScore(list, score(i, i, 10, `p${i}`)).list;
    expect(list).toHaveLength(MAX_HIGH_SCORES);
    expect(list[0].round).toBe(12);
    expect(list[9].round).toBe(3);
    expect(rankFor(list, score(1, 0, 5))).toBe(-1);
    expect(qualifies(list, score(1, 0, 5))).toBe(false);
    const r = insertScore(list, score(5, 99, 1, 'new'));
    expect(r.rank).toBe(7);
    expect(r.list[7].name).toBe('new');
    expect(r.list).toHaveLength(10);
  });

  it('ties go to the earlier entry', () => {
    const first = score(2, 3, 50, 'first', 1);
    const { list } = insertScore([first], score(2, 3, 50, 'second', 2));
    expect(list.map((s) => s.name)).toEqual(['first', 'second']);
  });

  it('an empty run (round 1, 0 kills) does not qualify', () => {
    expect(qualifies([], score(1, 0, 20))).toBe(false);
    expect(qualifies([], score(1, 1, 20))).toBe(true);
  });

  it('sanitizes names', () => {
    expect(sanitizeName('  Dillon  ')).toBe('Dillon');
    expect(sanitizeName('ABCDEFGHIJKLMNOP')).toBe('ABCDEFGHIJKL');
    expect(sanitizeName('a\u0000b<script>')).toBe('abscript');
    expect(sanitizeName('   ')).toBe(DEFAULT_NAME);
    expect(sanitizeName(42)).toBe(DEFAULT_NAME);
    expect(Array.from(sanitizeName('😀😀😀😀😀😀😀😀😀😀😀😀😀😀')).length).toBe(12);
  });

  it('builds a score from a run', () => {
    const s = scoreFromRun('  Zed ', run({ roundReached: 4, totalKills: 17, timeSurvived: 123.456 }), 99);
    expect(s).toEqual({ name: 'Zed', round: 4, kills: 17, time: 123.5, date: 99 });
  });

  it('persists safely', () => {
    const st = createMemoryStorage();
    expect(loadHighScores(st)).toEqual([]);
    saveHighScores([score(2, 3, 40, 'x')], st);
    expect(loadHighScores(st)).toHaveLength(1);
    st.setItem(HIGH_SCORES_KEY, '[[[');
    expect(loadHighScores(st)).toEqual([]);
    st.setItem(HIGH_SCORES_KEY, JSON.stringify({ v: 1, data: [{ round: 'x' }, null, { round: 3, kills: 2, name: 'ok', time: -4 }, ...Array(30).fill({ round: 1, kills: 1 })] }));
    const loaded = loadHighScores(st);
    expect(loaded).toHaveLength(10);
    expect(loaded[0]).toMatchObject({ name: 'ok', round: 3, time: 0 });
    expect(sanitizeHighScores({})).toEqual([]);
  });

  it('remembers the last name and reset wipes stats only', () => {
    const st = createMemoryStorage();
    expect(loadLastName(st)).toBe('');
    saveLastName('  Dill  ', st);
    expect(loadLastName(st)).toBe('Dill');
    saveHighScores([score(2, 3, 40)], st);
    commitRun(run({ totalKills: 3 }), st);
    resetAllStats(st);
    expect(loadHighScores(st)).toEqual([]);
    expect(loadLifetime(st)).toEqual(defaultLifetime());
    expect(loadLastName(st)).toBe('Dill');
  });
});
