/** Circle-vs-rectangle collision against the static map. No Phaser. */
import type { GameMap, Obstacle } from '../maps/loader';
import type { Vec2 } from '../sim/vec';

const tmp: Obstacle[] = [];

/** Pushes a circle out of every obstacle it overlaps. Returns true when anything was hit. */
export function resolveCircle(map: GameMap, pos: Vec2, r: number, iterations = 3): boolean {
  let hit = false;
  for (let it = 0; it < iterations; it++) {
    let moved = false;
    map.obstacleIndex.query(pos.x - r, pos.y - r, pos.x + r, pos.y + r, tmp);
    for (let i = 0; i < tmp.length; i++) {
      const rc = tmp[i].rect;
      const nx = pos.x < rc.x ? rc.x : pos.x > rc.x + rc.w ? rc.x + rc.w : pos.x;
      const ny = pos.y < rc.y ? rc.y : pos.y > rc.y + rc.h ? rc.y + rc.h : pos.y;
      const dx = pos.x - nx;
      const dy = pos.y - ny;
      const d2 = dx * dx + dy * dy;
      if (d2 >= r * r) continue;
      hit = moved = true;
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2);
        const push = r - d;
        pos.x += (dx / d) * push;
        pos.y += (dy / d) * push;
      } else {
        // Centre is inside the rectangle: leave along the shallowest side.
        const left = pos.x - rc.x;
        const right = rc.x + rc.w - pos.x;
        const top = pos.y - rc.y;
        const bottom = rc.y + rc.h - pos.y;
        const m = Math.min(left, right, top, bottom);
        if (m === left) pos.x = rc.x - r;
        else if (m === right) pos.x = rc.x + rc.w + r;
        else if (m === top) pos.y = rc.y - r;
        else pos.y = rc.y + rc.h + r;
      }
    }
    // Keep inside the map.
    if (pos.x < r) pos.x = r;
    if (pos.y < r) pos.y = r;
    if (pos.x > map.width - r) pos.x = map.width - r;
    if (pos.y > map.height - r) pos.y = map.height - r;
    if (!moved) break;
  }
  return hit;
}

/**
 * Moves a circle by (dx,dy) in sub-steps so fast movers can't tunnel through thin walls.
 * Returns true if it collided with anything.
 */
export function moveCircle(map: GameMap, pos: Vec2, dx: number, dy: number, r: number): boolean {
  const maxStep = r * 0.5;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / maxStep));
  const sx = dx / steps;
  const sy = dy / steps;
  let hit = false;
  for (let i = 0; i < steps; i++) {
    pos.x += sx;
    pos.y += sy;
    if (resolveCircle(map, pos, r)) hit = true;
  }
  return hit;
}

/** True when a circle at (x,y) overlaps no obstacle and lies inside the map. */
export function isCircleFree(map: GameMap, x: number, y: number, r: number): boolean {
  if (x < r || y < r || x > map.width - r || y > map.height - r) return false;
  map.obstacleIndex.query(x - r, y - r, x + r, y + r, tmp);
  for (let i = 0; i < tmp.length; i++) {
    const rc = tmp[i].rect;
    const nx = x < rc.x ? rc.x : x > rc.x + rc.w ? rc.x + rc.w : x;
    const ny = y < rc.y ? rc.y : y > rc.y + rc.h ? rc.y + rc.h : y;
    const ddx = x - nx;
    const ddy = y - ny;
    if (ddx * ddx + ddy * ddy < r * r) return false;
  }
  return true;
}

/** Returns the obstacle containing the point (used for bouncing grenades), or null. */
export function obstacleAt(map: GameMap, x: number, y: number, visionOnly = false): Obstacle | null {
  map.obstacleIndex.query(x, y, x, y, tmp);
  for (let i = 0; i < tmp.length; i++) {
    const o = tmp[i];
    if (visionOnly && !o.blocksVision) continue;
    const rc = o.rect;
    if (x >= rc.x && x <= rc.x + rc.w && y >= rc.y && y <= rc.y + rc.h) return o;
  }
  return null;
}
