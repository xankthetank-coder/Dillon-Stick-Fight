import type { GameMap } from './loader';
import type { MapDef, Rect } from './types';
import { NavGrid } from '../systems/navgrid';
import { findPath } from '../systems/pathfinding';
import { isCircleFree } from '../systems/collision';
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

/**
 * Finds every doorway in a map from its wall data: walls built with hWall/vWall are runs of 16px-thick
 * rectangles along a line, and each gap between consecutive pieces of the same line is an opening. This
 * catches every door however the rooms are drawn (including a room nested inside another). Pure; used by
 * the map tests to check each doorway is usable.
 */
export function findDoors(def: MapDef, minWidth = 24, maxWidth = 260): Door[] {
  const doors: Door[] = [];
  const roomName = (x: number, y: number) => {
    // The smallest room containing the point (a nested room such as a closet wins over its parent).
    let best: { name: string; area: number } | null = null;
    for (const r of def.rooms) {
      const q = r.rect;
      if (x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h && (!best || q.w * q.h < best.area)) best = { name: r.name, area: q.w * q.h };
    }
    return best ? best.name : 'outside';
  };
  const lines = new Map<string, Rect[]>();
  for (const w of def.walls) {
    const horizontal = w.w > w.h;
    const key = horizontal ? `h:${w.y}:${w.h}` : `v:${w.x}:${w.w}`;
    const list = lines.get(key) ?? [];
    list.push(w);
    lines.set(key, list);
  }
  for (const [key, list] of lines) {
    const horizontal = key.startsWith('h');
    list.sort((p, q) => (horizontal ? p.x - q.x : p.y - q.y));
    for (let i = 0; i + 1 < list.length; i++) {
      const a = list[i];
      const b = list[i + 1];
      const gapStart = horizontal ? a.x + a.w : a.y + a.h;
      const gapEnd = horizontal ? b.x : b.y;
      const width = gapEnd - gapStart;
      if (width < minWidth || width > maxWidth) continue;
      const mid = (gapStart + gapEnd) / 2;
      const x = horizontal ? mid : a.x + a.w / 2;
      const y = horizontal ? a.y + a.h / 2 : mid;
      const nx = horizontal ? 0 : 1;
      const ny = horizontal ? 1 : 0;
      doors.push({ a: roomName(x - nx * 30, y - ny * 30), b: roomName(x + nx * 30, y + ny * 30), x, y, width, nx, ny });
    }
  }
  return doors;
}

/**
 * Can a character of `radius` walk through this doorway directly (not by going around through other rooms)?
 * Plans a path on a fine grid built for that radius between points just inside each room; the door counts as
 * usable if such a path exists and is short. Returns null when usable, else a reason.
 */
export function doorBlockage(
  map: GameMap,
  door: Door,
  radius: number,
  grid?: NavGrid,
  opts: { straightRadius?: number } = {},
): string | null {
  const g = grid ?? new NavGrid(map, 8, radius + 1);
  // A standing spot must be clearly on its own side of the wall: past the wall face (half of the 16px wall)
  // by at least a body radius. Otherwise a spot inside the doorway itself could "pass" a blocked door.
  const clear = 8 + radius + 2;
  const side = (dir: number): Vec2 | null => {
    for (const d of [40, 56, 72, 96, 128]) {
      const p = g.nearestWalkable(door.x + door.nx * d * dir, door.y + door.ny * d * dir, 3);
      if (!p) continue;
      const along = ((p.x - door.x) * door.nx + (p.y - door.y) * door.ny) * dir;
      if (along >= clear) return p;
    }
    return null;
  };
  // Walking straight through the middle of the doorway must work, so furniture can't crowd the opening.
  // `straightRadius` lets a caller demand a roomy path (radius) while checking the straight walk with a
  // more realistic body: a wide opening with a table well inside the room is fine to walk through.
  const sr = opts.straightRadius ?? radius;
  const reach = 8 + sr + 14;
  for (let t = -reach; t <= reach; t += 4) {
    if (!isCircleFree(map, door.x + door.nx * t, door.y + door.ny * t, sr)) {
      return `can't walk straight through the middle (blocked ${Math.abs(Math.round(t))}px ${t < 0 ? `into ${door.a}` : `into ${door.b}`})`;
    }
  }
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
