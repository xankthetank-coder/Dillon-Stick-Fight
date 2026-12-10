import { PERF } from '../config/game';

/**
 * Automatic quality level (0 = full). Session-only: a reload starts at full quality again.
 * Level 2's lower DPR is "pending" until a non-game screen applies it, so the HUD is never resized mid-fight.
 */
let level = 0;
let appliedDprLevel = 0;
const listeners = new Set<() => void>();

export function qualityLevel(): number {
  return level;
}

/** The DPR cap currently in effect (level 2's lower cap only once applied). */
export function qualityDprCap(): number {
  return PERF.dprCap[appliedDprLevel];
}

export function stepDownQuality(): boolean {
  if (level >= PERF.fogScale.length - 1) return false;
  level++;
  for (const l of listeners) l();
  return true;
}

/** Applies a pending render-resolution change; returns true if the canvas size should be refreshed. */
export function applyPendingResolution(): boolean {
  if (PERF.dprCap[level] === PERF.dprCap[appliedDprLevel]) {
    appliedDprLevel = level;
    return false;
  }
  appliedDprLevel = level;
  return true;
}

export function onQualityChange(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Watches frame times and decides when to step down. Pure apart from the clock values it's fed. */
export class FpsMonitor {
  private slowFor = 0;
  private elapsed = 0;
  private ema = 60;

  /** Feed real frame time (seconds) while gameplay is running. Returns true when quality should drop. */
  sample(dt: number): boolean {
    this.elapsed += dt;
    if (dt <= 0 || dt > 0.5) return false; // tab switches, breakpoints
    this.ema += (1 / dt - this.ema) * 0.05;
    if (this.elapsed < PERF.warmupSeconds) return false;
    if (this.ema < PERF.minFps) this.slowFor += dt;
    else this.slowFor = Math.max(0, this.slowFor - dt * 2);
    if (this.slowFor >= PERF.sustainSeconds) {
      this.slowFor = 0;
      this.elapsed = 0;
      this.ema = 60;
      return true;
    }
    return false;
  }

  get fps(): number {
    return this.ema;
  }
}
