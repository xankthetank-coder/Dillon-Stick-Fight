import type { WeaponId } from '../config/weapons';
import { ROUNDS } from '../config/rounds';
import type { GameEvent } from '../sim/events';

/** Everything tracked for one run (persists across rounds). */
export interface RunStats {
  roundReached: number;
  roundsCleared: number;
  totalKills: number;
  killsByWeapon: Record<string, number>;
  damageDealt: number;
  damageTaken: number;
  shotsFired: number;
  shotsHit: number;
  /** Seconds survived (all rounds). */
  timeSurvived: number;
  bestMultiKill: number;
  killedBy: WeaponId | null;
  killedByName: string | null;
}

export function newRunStats(): RunStats {
  return {
    roundReached: 1,
    roundsCleared: 0,
    totalKills: 0,
    killsByWeapon: {},
    damageDealt: 0,
    damageTaken: 0,
    shotsFired: 0,
    shotsHit: 0,
    timeSurvived: 0,
    bestMultiKill: 0,
    killedBy: null,
    killedByName: null,
  };
}

export function accuracy(shotsFired: number, shotsHit: number): number {
  return shotsFired > 0 ? Math.min(1, shotsHit / shotsFired) : 0;
}

/** Turns world events into run stats. One tracker per round (shot ids restart every round). */
export class RunStatsTracker {
  private hitShots = new Set<number>();
  private killTimes: number[] = [];

  constructor(
    readonly stats: RunStats,
    private playerId: number,
    private nameOf: (id: number) => string | null = () => null,
  ) {}

  addTime(dt: number) {
    this.stats.timeSurvived += dt;
  }

  consume(e: GameEvent, time: number) {
    const s = this.stats;
    switch (e.type) {
      case 'shot':
        if (e.id === this.playerId) s.shotsFired++;
        break;
      case 'hit':
        if (e.attackerId === this.playerId && e.targetId !== this.playerId) {
          s.damageDealt += e.damage;
          if (e.shotId > 0 && !this.hitShots.has(e.shotId)) {
            this.hitShots.add(e.shotId);
            s.shotsHit++;
          }
        }
        if (e.targetId === this.playerId) s.damageTaken += e.damage;
        break;
      case 'death':
        if (e.id === this.playerId) {
          s.killedBy = e.weapon;
          s.killedByName = e.killerId === this.playerId ? 'yourself' : this.nameOf(e.killerId);
        } else if (e.killerId === this.playerId) {
          s.totalKills++;
          s.killsByWeapon[e.weapon] = (s.killsByWeapon[e.weapon] ?? 0) + 1;
          this.killTimes = this.killTimes.filter((t) => time - t <= ROUNDS.multiKillWindow);
          this.killTimes.push(time);
          s.bestMultiKill = Math.max(s.bestMultiKill, this.killTimes.length);
        }
        break;
      default:
        break;
    }
  }
}
