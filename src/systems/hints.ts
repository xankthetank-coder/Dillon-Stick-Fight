import { HINTS } from '../config/game';
import type { Pickup } from '../sim/entities';

/** Pure: the nearest active weapon pickup to (x, y), or null. */
export function nearestWeapon(items: readonly Pickup[], x: number, y: number): Pickup | null {
  let best: Pickup | null = null;
  let bestD = Infinity;
  for (const p of items) {
    if (!p.active || p.kind !== 'weapon' || !p.weapon) continue;
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** Pure: should the first-weapon hint show right now? */
export function shouldShowFirstWeaponHint(o: { round: number; phase: string; armed: boolean; elapsed: number; lifetimeRuns: number }): boolean {
  return o.round === 1 && o.phase === 'passive' && !o.armed && o.elapsed >= HINTS.delay && o.lifetimeRuns < HINTS.maxLifetimeRuns;
}
