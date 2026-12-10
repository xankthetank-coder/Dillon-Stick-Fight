/**
 * Per-round difficulty: a pure function of the round number. Every number is in DIFFICULTY and capped.
 * Round 1 is meant to be easy; round 10 hard but fair.
 */
import type { BotSkill } from '../systems/ai';

export const DIFFICULTY = {
  killTarget: { start: 5, perRound: 1, max: 15 },
  botCount: { start: 3, perRound: 1, max: 8 },
  /** Bot HP as a fraction of player HP. */
  botHpMul: { start: 0.6, perRound: 0.1, max: 1.5 },
  /** Values that ease from `start` (round 1) to `end` (round `fullAt`), then stay there. */
  reactionMs: { start: 700, end: 150, fullAt: 10 },
  aimErrorDeg: { start: 20, end: 3, fullAt: 10 },
  turnSpeed: { start: 5.5, end: 11, fullAt: 10 },
  flankChance: { start: 0.05, end: 0.6, fullAt: 10 },
  /** Retreat when HP drops below this fraction; 0 before `fromRound`. */
  retreat: { fromRound: 4, start: 0.2, end: 0.35, fullAt: 10 },
  seekHealthFromRound: 4,
  mapKnowledgeFromRound: 8,
  /** Bots may spawn holding a weapon of this tier from the given round on. */
  startingWeapons: [
    { fromRound: 4, tier: 1, chance: 0.45 },
    { fromRound: 7, tier: 2, chance: 0.5 },
    { fromRound: 10, tier: 3, chance: 0.55 },
  ],
  /** Weapon spawn tier weights (index = tier) at round 1 and at `fullAt`; interpolated between. */
  tierWeights: { start: [0, 8, 2.5, 0.6, 0.15], end: [0, 2, 4, 3, 1.4], fullAt: 10 },
} as const;

export interface Difficulty {
  round: number;
  killTarget: number;
  botCount: number;
  botHpMul: number;
  skill: BotSkill;
  /** 0 = bots spawn unarmed. */
  startingWeaponTier: number;
  startingWeaponChance: number;
  tierWeights: number[];
}

function ease(spec: { start: number; end: number; fullAt: number }, round: number, from = 1): number {
  const t = Math.min(1, Math.max(0, (round - from) / Math.max(1, spec.fullAt - from)));
  return spec.start + (spec.end - spec.start) * t;
}

function linearCapped(spec: { start: number; perRound: number; max: number }, round: number): number {
  return Math.min(spec.max, spec.start + spec.perRound * (round - 1));
}

export function getDifficulty(roundIn: number): Difficulty {
  const round = Math.max(1, Math.floor(Number.isFinite(roundIn) ? roundIn : 1));
  const D = DIFFICULTY;
  let startingWeaponTier = 0;
  let startingWeaponChance = 0;
  for (const s of D.startingWeapons) {
    if (round >= s.fromRound) {
      startingWeaponTier = s.tier;
      startingWeaponChance = s.chance;
    }
  }
  const tw = D.tierWeights;
  const t = Math.min(1, (round - 1) / (tw.fullAt - 1));
  return {
    round,
    killTarget: linearCapped(D.killTarget, round),
    botCount: linearCapped(D.botCount, round),
    botHpMul: Math.round(linearCapped(D.botHpMul, round) * 100) / 100,
    skill: {
      reactionMs: Math.round(ease(D.reactionMs, round)),
      aimErrorDeg: Math.round(ease(D.aimErrorDeg, round) * 10) / 10,
      flankChance: ease(D.flankChance, round),
      retreatHpFrac: round >= D.retreat.fromRound ? ease(D.retreat, round, D.retreat.fromRound) : 0,
      seekHealth: round >= D.seekHealthFromRound,
      mapKnowledge: round >= D.mapKnowledgeFromRound,
      turnSpeed: ease(D.turnSpeed, round),
    },
    startingWeaponTier,
    startingWeaponChance,
    tierWeights: tw.start.map((s, i) => s + (tw.end[i] - s) * t),
  };
}
