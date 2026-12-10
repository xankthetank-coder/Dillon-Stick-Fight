import type { Rect } from './types';

/** A doorway gap along a wall: centre position along the wall and its width. */
export type Door = [center: number, width: number];

export const WALL_T = 16;

function splitWithDoors(a: number, b: number, doors: Door[]): Array<[number, number]> {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const gaps = doors
    .map(([c, w]) => [c - w / 2, c + w / 2] as [number, number])
    .sort((p, q) => p[0] - q[0]);
  const parts: Array<[number, number]> = [];
  let cur = lo;
  for (const [g0, g1] of gaps) {
    if (g0 > cur) parts.push([cur, g0]);
    cur = Math.max(cur, g1);
  }
  if (cur < hi) parts.push([cur, hi]);
  return parts;
}

/**
 * Horizontal wall along y (centre line) from x1 to x2 with optional doorways.
 * Wall pieces extend half a thickness past the ends so corners overlap cleanly.
 */
export function hWall(y: number, x1: number, x2: number, doors: Door[] = [], t = WALL_T): Rect[] {
  const half = t / 2;
  return splitWithDoors(x1 - half, x2 + half, doors).map(([a, b]) => ({ x: a, y: y - half, w: b - a, h: t }));
}

/** Vertical wall along x (centre line) from y1 to y2 with optional doorways. */
export function vWall(x: number, y1: number, y2: number, doors: Door[] = [], t = WALL_T): Rect[] {
  const half = t / 2;
  return splitWithDoors(y1 - half, y2 + half, doors).map(([a, b]) => ({ x: x - half, y: a, w: t, h: b - a }));
}

export function rect(x: number, y: number, w: number, h: number): Rect {
  return { x, y, w, h };
}
