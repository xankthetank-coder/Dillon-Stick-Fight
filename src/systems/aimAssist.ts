import { AIM_ASSIST } from '../config/game';

export interface AimTarget {
  x: number;
  y: number;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Pure: bends `aim` (radians) from (px, py) toward the best target inside a narrow cone.
 * The best target is the one closest to the aim line (angle), with nearer targets slightly preferred.
 * The pull is strongest for targets near the line and fades to nothing at the cone's edge, so it nudges
 * rather than snaps, and never steers toward someone you aren't already roughly aiming at.
 */
export function assistAim(aim: number, px: number, py: number, targets: readonly AimTarget[], cfg = AIM_ASSIST): number {
  const max = (cfg.maxAngleDeg * Math.PI) / 180;
  let best = 0;
  let bestScore = Infinity;
  let found = false;
  for (const t of targets) {
    const dx = t.x - px;
    const dy = t.y - py;
    const d = Math.hypot(dx, dy);
    if (d < 1 || d > cfg.range) continue;
    const diff = wrap(Math.atan2(dy, dx) - aim);
    if (Math.abs(diff) > max) continue;
    const score = Math.abs(diff) / max + (d / cfg.range) * 0.25;
    if (score < bestScore) {
      bestScore = score;
      best = diff;
      found = true;
    }
  }
  if (!found) return aim;
  const falloff = 1 - Math.abs(best) / max;
  return wrap(aim + best * cfg.strength * falloff);
}
