import type { GameMap } from './loader';
import type { MapDef, Rect } from './types';
import { NavGrid } from '../systems/navgrid';
import { findPath } from '../systems/pathfinding';
import type { Vec2 } from '../sim/vec';

/** A doorway: an opening in the wall line between two rooms. */
export interface Door {
  a: string;
  b: string;
  /** Centre of the opening. */
  x: number;
  y: number;
  /** Opening width along the wall. */
  width: number;
  /** Unit normal pointing from room a into room b. */
  nx: number;
  ny: number;
}

const inside = (r: Rect, x: number, y: number) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

/**
 * Finds every doorway in a map from its data: where two rooms share an edge, the stretches of that edge not
 * covered by a wall are openings. Pure; used by the map tests to check each doorway is usable.
 */
export function findDoors(def: MapDef, minWidth = 24): Door[] {
  const doors: Door[] = [];
  const walled = (x: number, y: number) => def.walls.some((w) => inside(w, x, y));
  const scan = (a: string, b: string, fixed: number, lo: number, hi: number, vertical: boolean, nx: number, ny: number) => {
    let start = -1;
    for (let t = lo; t <= hi + 2; t += 2) {
      const open = t <= hi && !(vertical ? walled(fixed, t) : walled(t, fixed));
      if (open && start < 0) start = t;
      if (!open && start >= 0) {
        const w = t - start;
        if (w >= minWidth) {
          const c = (start + t - 2) / 2;
          doors.push(vertical ? { a, b, x: fixed, y: c, width: w, nx, ny } : { a, b, x: c, y: fixed, width: w, nx, ny });
        }
        start = -1;
      }
    }
  };
  const rs = def.rooms;
  for (let i = 0; i < rs.length; i++) {
    for (let j = 0; j < rs.length; j++) {
      if (i === j) continue;
      const A = rs[i].rect;
      const B = rs[j].rect;
      // A's right edge touches B's left edge -> vertical shared boundary.
      if (Math.abs(A.x + A.w - B.x) < 1) {
        const lo = Math.max(A.y, B.y) + 8;
        const hi = Math.min(A.y + A.h, B.y + B.h) - 8;
        if (hi > lo) scan(rs[i].name, rs[j].name, B.x, lo, hi, true, 1, 0);
      }
      // A's bottom edge touches B's top edge -> horizontal shared boundary.
      if (Math.abs(A.y + A.h - B.y) < 1) {
        const lo = Math.max(A.x, B.x) + 8;
        const hi = Math.min(A.x + A.w, B.x + B.w) - 8;
        if (hi > lo) scan(rs[i].name, rs[j].name, B.y, lo, hi, false, 0, 1);
      }
    }
  }
  return doors;
}

/**
 * Can a character of `radius` walk through this doorway directly (not by going around through other rooms)?
 * Plans a path on a fine grid built for that radius between points just inside each room; the door counts as
 * usable if such a path exists and is short. Returns null when usable, else a reason.
 */
export function doorBlockage(map: GameMap, door: Door, radius: number, grid?: NavGrid): string | null {
  const g = grid ?? new NavGrid(map, 8, radius + 1);
  const side = (dir: number): Vec2 | null => {
    for (const d of [40, 56, 72, 96]) {
      const p = g.nearestWalkable(door.x + door.nx * d * dir, door.y + door.ny * d * dir, 3);
      if (p) return p;
    }
    return null;
  };
  const from = side(-1);
  const to = side(1);
  if (!from || !to) return `no room to stand next to the doorway on the ${from ? door.b : door.a} side`;
  const path = findPath(g, from.x, from.y, to.x, to.y);
  if (!path) return 'no path through';
  let len = 0;
  let px = from.x;
  let py = from.y;
  for (const p of path) {
    len += Math.hypot(p.x - px, p.y - py);
    px = p.x;
    py = p.y;
  }
  const direct = Math.hypot(to.x - from.x, to.y - from.y);
  if (len > direct + 220) return `only reachable the long way round (${Math.round(len)}px instead of ~${Math.round(direct)}px)`;
  return null;
}
