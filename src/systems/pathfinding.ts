import { NAV } from '../config/game';
import type { Vec2 } from '../sim/vec';
import type { NavGrid } from './navgrid';

/** Binary min-heap of node indices keyed by f-score. */
class Heap {
  private data: number[] = [];
  constructor(private f: Float32Array) {}
  get size() {
    return this.data.length;
  }
  push(i: number) {
    const d = this.data;
    d.push(i);
    let k = d.length - 1;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (this.f[d[p]] <= this.f[d[k]]) break;
      [d[p], d[k]] = [d[k], d[p]];
      k = p;
    }
  }
  pop(): number {
    const d = this.data;
    const top = d[0];
    const last = d.pop() as number;
    if (d.length > 0) {
      d[0] = last;
      let k = 0;
      for (;;) {
        const l = k * 2 + 1;
        const r = l + 1;
        let m = k;
        if (l < d.length && this.f[d[l]] < this.f[d[m]]) m = l;
        if (r < d.length && this.f[d[r]] < this.f[d[m]]) m = r;
        if (m === k) break;
        [d[m], d[k]] = [d[k], d[m]];
        k = m;
      }
    }
    return top;
  }
}

const SQRT2 = Math.SQRT2;
let gScore = new Float32Array(0);
let fScore = new Float32Array(0);
let came = new Int32Array(0);
let state = new Uint8Array(0); // 0 = unseen, 1 = open, 2 = closed

/**
 * A* over the nav grid (8 directions, no corner cutting) followed by line-of-walk smoothing.
 * Returns world-space waypoints (excluding the start) or null when unreachable.
 */
export function findPath(grid: NavGrid, sx: number, sy: number, gx: number, gy: number): Vec2[] | null {
  const start = grid.nearestWalkable(sx, sy, 4);
  const goal = grid.nearestWalkable(gx, gy, 8);
  if (!start || !goal) return null;
  const [sc, sr] = grid.cellOf(start.x, start.y);
  const [gc, gr] = grid.cellOf(goal.x, goal.y);
  const n = grid.cols * grid.rows;
  if (gScore.length !== n) {
    gScore = new Float32Array(n);
    fScore = new Float32Array(n);
    came = new Int32Array(n);
    state = new Uint8Array(n);
  } else state.fill(0);
  const si = grid.index(sc, sr);
  const gi = grid.index(gc, gr);
  const h = (c: number, r: number) => {
    const dx = Math.abs(c - gc);
    const dy = Math.abs(r - gr);
    return dx + dy + (SQRT2 - 2) * Math.min(dx, dy);
  };
  gScore[si] = 0;
  fScore[si] = h(sc, sr);
  came[si] = -1;
  state[si] = 1;
  const open = new Heap(fScore);
  open.push(si);
  let expansions = 0;
  let found = si === gi;
  while (open.size > 0 && !found) {
    const cur = open.pop();
    if (state[cur] === 2) continue;
    state[cur] = 2;
    if (cur === gi) {
      found = true;
      break;
    }
    if (++expansions > NAV.maxExpansions) break;
    const cc = cur % grid.cols;
    const cr = (cur - cc) / grid.cols;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dc === 0 && dr === 0) continue;
        const nc = cc + dc;
        const nr = cr + dr;
        if (!grid.isWalkableCell(nc, nr)) continue;
        if (dc !== 0 && dr !== 0 && (!grid.isWalkableCell(cc + dc, cr) || !grid.isWalkableCell(cc, cr + dr))) continue;
        const ni = grid.index(nc, nr);
        if (state[ni] === 2) continue;
        const g = gScore[cur] + (dc !== 0 && dr !== 0 ? SQRT2 : 1);
        if (state[ni] === 1 && g >= gScore[ni]) continue;
        gScore[ni] = g;
        fScore[ni] = g + h(nc, nr);
        came[ni] = cur;
        state[ni] = 1;
        open.push(ni);
      }
    }
  }
  if (!found) return null;
  const cells: Vec2[] = [];
  for (let i = gi; i !== -1; i = came[i]) {
    const c = i % grid.cols;
    cells.push(grid.center(c, (i - c) / grid.cols));
    if (i === si) break;
  }
  cells.reverse();
  cells[cells.length - 1] = grid.isWalkableAt(gx, gy) ? { x: gx, y: gy } : goal;
  return smoothPath(grid, { x: sx, y: sy }, cells);
}

/** Greedy string-pulling: skip waypoints while a straight walkable line exists. */
export function smoothPath(grid: NavGrid, start: Vec2, pts: Vec2[]): Vec2[] {
  if (pts.length <= 1) return pts.slice();
  const out: Vec2[] = [];
  let anchor = start;
  let i = 0;
  while (i < pts.length) {
    let j = pts.length - 1;
    while (j > i && !grid.lineWalkable(anchor.x, anchor.y, pts[j].x, pts[j].y)) j--;
    out.push(pts[j]);
    anchor = pts[j];
    i = j + 1;
  }
  return out;
}
