import { describe, expect, it } from 'vitest';
import { DIFFICULTY, getDifficulty } from '../src/config/difficulty';
import { mapIdForRound } from '../src/config/rounds';

describe('getDifficulty', () => {
  it('round 1 matches the spec starting points', () => {
    const d = getDifficulty(1);
    expect(d.killTarget).toBe(5);
    expect(d.botCount).toBe(3);
    expect(d.botHpMul).toBeCloseTo(0.6);
    expect(d.skill.reactionMs).toBe(700);
    expect(d.skill.aimErrorDeg).toBe(20);
    expect(d.startingWeaponTier).toBe(0);
    expect(d.skill.seekHealth).toBe(false);
  });

  it('scales up each round', () => {
    const d2 = getDifficulty(2);
    expect(d2.killTarget).toBe(6);
    expect(d2.botCount).toBe(4);
    expect(d2.botHpMul).toBeCloseTo(0.7);
  });

  it('round 10 is hard: fast reactions, accurate aim, tier-3 starting weapons', () => {
    const d = getDifficulty(10);
    expect(d.skill.reactionMs).toBe(150);
    expect(d.skill.aimErrorDeg).toBe(3);
    expect(d.startingWeaponTier).toBe(3);
    expect(d.skill.mapKnowledge).toBe(true);
    expect(d.skill.retreatHpFrac).toBeGreaterThan(0);
  });

  it('is monotonic and capped', () => {
    let prev = getDifficulty(1);
    for (let r = 2; r <= 40; r++) {
      const d = getDifficulty(r);
      expect(d.killTarget).toBeGreaterThanOrEqual(prev.killTarget);
      expect(d.botCount).toBeGreaterThanOrEqual(prev.botCount);
      expect(d.botHpMul).toBeGreaterThanOrEqual(prev.botHpMul);
      expect(d.skill.reactionMs).toBeLessThanOrEqual(prev.skill.reactionMs);
      expect(d.skill.aimErrorDeg).toBeLessThanOrEqual(prev.skill.aimErrorDeg);
      prev = d;
    }
    const d = getDifficulty(100);
    expect(d.killTarget).toBe(DIFFICULTY.killTarget.max);
    expect(d.botCount).toBe(DIFFICULTY.botCount.max);
    expect(d.botHpMul).toBe(DIFFICULTY.botHpMul.max);
    expect(d.skill.reactionMs).toBe(DIFFICULTY.reactionMs.end);
  });

  it('starting weapons unlock at rounds 4, 7 and 10', () => {
    expect(getDifficulty(3).startingWeaponTier).toBe(0);
    expect(getDifficulty(4).startingWeaponTier).toBe(1);
    expect(getDifficulty(6).startingWeaponTier).toBe(1);
    expect(getDifficulty(7).startingWeaponTier).toBe(2);
    expect(getDifficulty(10).startingWeaponTier).toBe(3);
  });

  it('weapon spawn pools shift toward higher tiers', () => {
    const share = (r: number) => {
      const w = getDifficulty(r).tierWeights;
      const total = w.reduce((a, b) => a + b, 0);
      return (w[3] + w[4]) / total;
    };
    expect(share(10)).toBeGreaterThan(share(5));
    expect(share(5)).toBeGreaterThan(share(1));
  });

  it('survives bad input', () => {
    expect(getDifficulty(0).round).toBe(1);
    expect(getDifficulty(NaN).round).toBe(1);
    expect(getDifficulty(-5).killTarget).toBe(5);
  });
});

describe('mapIdForRound', () => {
  it('rotates houses every 3 rounds', () => {
    const ids = ['a', 'b'];
    expect([1, 2, 3, 4, 5, 6, 7].map((r) => mapIdForRound(r, ids))).toEqual(['a', 'a', 'a', 'b', 'b', 'b', 'a']);
    expect(mapIdForRound(5, ['only'])).toBe('only');
  });
});
