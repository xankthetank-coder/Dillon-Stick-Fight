import { NAV } from '../config/game';
import type { GameMap } from '../maps/loader';
import type { Vec2 } from '../sim/vec';
import { isCircleFree } from './collision';

/** Walkability grid generated from the map (cells whose centre fits a character are walkable). */
export class NavGrid {
  readonly cols: number;
  readonly rows: number;
  readonly cell: number;
  readonly walkable: Uint8Array;

  constructor(
    readonly map: GameMap,
    cell: number = NAV.cellSize,
    clearance: number = NAV.clearance,
  ) {
    this.cell = cell;
    this.cols = Math.ceil(map.width / cell);
    this.rows = Math.ceil(map.height / cell);
    this.walkable = new Uint8Array(this.cols * this.rows);
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const x = (c + 0.5) * cell;
        const y = (r + 0.5) * cell;
        this.walkable[r * this.cols + c] = isCircleFree(map, x, y, clearance) ? 1 : 0;
      }
    }
  }

  index(c: number, r: number) {
    return r * this.cols + c;
  }

  cellOf(x: number, y: number): [number, number] {
    return [
      Math.max(0, Math.min(this.cols - 1, Math.floor(x / this.cell))),
      Math.max(0, Math.min(this.rows - 1, Math.floor(y / this.cell))),
    ];
  }

  center(c: number, r: number): Vec2 {
    return { x: (c + 0.5) * this.cell, y: (r + 0.5) * this.cell };
  }

  isWalkableCell(c: number, r: number): boolean {
    return c >= 0 && r >= 0 && c < this.cols && r < this.rows && this.walkable[r * this.cols + c] === 1;
  }

  isWalkableAt(x: number, y: number): boolean {
    const [c, r] = this.cellOf(x, y);
    return this.walkable[r * this.cols + c] === 1;
  }

  /** Nearest walkable cell centre to a point (spiral search), or null. */
  nearestWalkable(x: number, y: number, maxRadiusCells = 12): Vec2 | null {
    const [c0, r0] = this.cellOf(x, y);
    if (this.isWalkableCell(c0, r0)) return this.center(c0, r0);
    for (let rad = 1; rad <= maxRadiusCells; rad++) {
      let best: Vec2 | null = null;
      let bestD = Infinity;
      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          if (Math.max(Math.abs(dr), Math.abs(dc)) !== rad) continue;
          const c = c0 + dc;
          const r = r0 + dr;
          if (!this.isWalkableCell(c, r)) continue;
          const p = this.center(c, r);
          const d = (p.x - x) ** 2 + (p.y - y) ** 2;
          if (d < bestD) {
            bestD = d;
            best = p;
          }
        }
      }
      if (best) return best;
    }
    return null;
  }

  /** True when every cell along the straight line is walkable. */
  lineWalkable(x0: number, y0: number, x1: number, y1: number): boolean {
    const d = Math.hypot(x1 - x0, y1 - y0);
    const step = this.cell * 0.4;
    const n = Math.max(1, Math.ceil(d / step));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      if (!this.isWalkableAt(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false;
    }
    return true;
  }

  /** A random walkable point (uniform over cells). */
  randomWalkable(rand: () => number): Vec2 {
    for (let i = 0; i < 200; i++) {
      const c = Math.floor(rand() * this.cols);
      const r = Math.floor(rand() * this.rows);
      if (this.isWalkableCell(c, r)) return this.center(c, r);
    }
    return { x: this.map.def.playerSpawn.x, y: this.map.def.playerSpawn.y };
  }
}

const cache = new WeakMap<GameMap, NavGrid>();

/** Nav grids are built once per map and reused across rounds. */
export function getNavGrid(map: GameMap): NavGrid {
  let g = cache.get(map);
  if (!g) {
    g = new NavGrid(map);
    cache.set(map, g);
  }
  return g;
}
