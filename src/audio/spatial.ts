import { AUDIO } from '../config/game';

export interface Spatial {
  /** 0..1 */
  gain: number;
  /** -1 (left) .. 1 (right) */
  pan: number;
}

/**
 * Distance falloff + stereo pan for a sound at (x, y) heard by a listener at (lx, ly).
 * Top-down game, so only the horizontal offset pans. Pure, so it can be unit tested.
 */
export function spatialize(lx: number, ly: number, x: number, y: number, range: number = AUDIO.hearingRange, panDistance: number = AUDIO.panDistance): Spatial {
  const dx = x - lx;
  const dy = y - ly;
  const d = Math.hypot(dx, dy);
  if (d >= range) return { gain: 0, pan: Math.sign(dx) };
  const t = d / range;
  const gain = (1 - t) * (1 - t) * 0.85 + (1 - t) * 0.15;
  const pan = Math.max(-1, Math.min(1, dx / panDistance));
  return { gain, pan };
}

/** Allows an id at most once per `interval` seconds. */
export class RateLimiter {
  private last = new Map<string, number>();
  allow(id: string, now: number, interval: number): boolean {
    const prev = this.last.get(id);
    if (prev !== undefined && now - prev < interval) return false;
    this.last.set(id, now);
    return true;
  }
}

/**
 * Where an off-screen indicator goes: the point where a ray from (ox, oy) at `angle` leaves the rectangle
 * [left, top, right, bottom]. The origin is clamped into the rectangle first.
 */
export function edgePoint(ox: number, oy: number, angle: number, left: number, top: number, right: number, bottom: number) {
  const x0 = Math.min(right, Math.max(left, ox));
  const y0 = Math.min(bottom, Math.max(top, oy));
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let t = Infinity;
  if (dx > 1e-9) t = Math.min(t, (right - x0) / dx);
  else if (dx < -1e-9) t = Math.min(t, (left - x0) / dx);
  if (dy > 1e-9) t = Math.min(t, (bottom - y0) / dy);
  else if (dy < -1e-9) t = Math.min(t, (top - y0) / dy);
  if (!Number.isFinite(t)) t = 0;
  return { x: x0 + dx * t, y: y0 + dy * t };
}
