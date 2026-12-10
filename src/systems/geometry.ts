/** Geometry primitives and static spatial indexes (no Phaser). */
import type { Rect } from '../maps/types';
import type { Vec2 } from '../sim/vec';

export interface Segment {
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

export function rectToSegments(r: Rect): Segment[] {
  const x2 = r.x + r.w;
  const y2 = r.y + r.h;
  return [
    { ax: r.x, ay: r.y, bx: x2, by: r.y },
    { ax: x2, ay: r.y, bx: x2, by: y2 },
    { ax: x2, ay: y2, bx: r.x, by: y2 },
    { ax: r.x, ay: y2, bx: r.x, by: r.y },
  ];
}

const U_EPS = 1e-7;

/**
 * Distance along a ray (origin ox,oy, unit direction dx,dy) to segment s, or Infinity.
 * Segment endpoints are inclusive so rays can't slip through touching corners.
 */
export function raySegment(ox: number, oy: number, dx: number, dy: number, s: Segment): number {
  const sx = s.bx - s.ax;
  const sy = s.by - s.ay;
  const denom = dx * sy - dy * sx;
  if (denom > -1e-12 && denom < 1e-12) return Infinity;
  const px = s.ax - ox;
  const py = s.ay - oy;
  const t = (px * sy - py * sx) / denom;
  if (t < 0) return Infinity;
  const u = (px * dy - py * dx) / denom;
  if (u < -U_EPS || u > 1 + U_EPS) return Infinity;
  return t;
}

/**
 * Parameter t in [0,1] along segment p0->p1 where it first hits segment s, or -1 when it doesn't.
 */
export function segmentHitT(x0: number, y0: number, x1: number, y1: number, s: Segment): number {
  const rx = x1 - x0;
  const ry = y1 - y0;
  const sx = s.bx - s.ax;
  const sy = s.by - s.ay;
  const denom = rx * sy - ry * sx;
  if (denom > -1e-12 && denom < 1e-12) return -1;
  const px = s.ax - x0;
  const py = s.ay - y0;
  const t = (px * sy - py * sx) / denom;
  if (t < 0 || t > 1) return -1;
  const u = (px * ry - py * rx) / denom;
  if (u < -U_EPS || u > 1 + U_EPS) return -1;
  return t;
}

export function pointInPolygon(x: number, y: number, poly: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

export function pointInRect(x: number, y: number, r: Rect, pad = 0): boolean {
  return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
}

/** Uniform grid over items with bounding boxes; queries return de-duplicated items. */
class GridIndex<T> {
  private cells: number[][];
  private cols: number;
  private rows: number;
  private stamp: Uint32Array;
  private stampId = 1;
  constructor(
    readonly items: T[],
    bounds: (t: T) => [number, number, number, number],
    width: number,
    height: number,
    readonly cellSize = 128,
  ) {
    this.cols = Math.max(1, Math.ceil(width / cellSize));
    this.rows = Math.max(1, Math.ceil(height / cellSize));
    this.cells = Array.from({ length: this.cols * this.rows }, () => []);
    this.stamp = new Uint32Array(items.length);
    items.forEach((it, i) => {
      const [x0, y0, x1, y1] = bounds(it);
      this.forCells(x0, y0, x1, y1, (c) => this.cells[c].push(i));
    });
  }
  private forCells(x0: number, y0: number, x1: number, y1: number, fn: (c: number) => void) {
    const c0 = Math.max(0, Math.floor(x0 / this.cellSize));
    const r0 = Math.max(0, Math.floor(y0 / this.cellSize));
    const c1 = Math.min(this.cols - 1, Math.floor(x1 / this.cellSize));
    const r1 = Math.min(this.rows - 1, Math.floor(y1 / this.cellSize));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) fn(r * this.cols + c);
  }
  query(x0: number, y0: number, x1: number, y1: number, out: T[]): T[] {
    out.length = 0;
    const id = ++this.stampId;
    if (id === 0xffffffff) {
      this.stamp.fill(0);
      this.stampId = 1;
    }
    this.forCells(x0, y0, x1, y1, (c) => {
      const cell = this.cells[c];
      for (let k = 0; k < cell.length; k++) {
        const i = cell[k];
        if (this.stamp[i] !== this.stampId) {
          this.stamp[i] = this.stampId;
          out.push(this.items[i]);
        }
      }
    });
    return out;
  }
}

export class SegmentIndex extends GridIndex<Segment> {
  constructor(segments: Segment[], width: number, height: number, cellSize = 128) {
    super(
      segments,
      (s) => [Math.min(s.ax, s.bx), Math.min(s.ay, s.by), Math.max(s.ax, s.bx), Math.max(s.ay, s.by)],
      width,
      height,
      cellSize,
    );
  }
}

export class RectIndex<T extends { rect: Rect }> extends GridIndex<T> {
  constructor(items: T[], width: number, height: number, cellSize = 96) {
    super(items, (o) => [o.rect.x, o.rect.y, o.rect.x + o.rect.w, o.rect.y + o.rect.h], width, height, cellSize);
  }
}

const tmpSegs: Segment[] = [];

/** True when the straight line between two points crosses any indexed segment. */
export function lineBlocked(index: SegmentIndex, x0: number, y0: number, x1: number, y1: number): boolean {
  index.query(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1), tmpSegs);
  for (let i = 0; i < tmpSegs.length; i++) {
    if (segmentHitT(x0, y0, x1, y1, tmpSegs[i]) >= 0) return true;
  }
  return false;
}

/** Fraction [0,1] along p0->p1 of the first blocking segment, or 1 if clear. */
export function lineHitFraction(index: SegmentIndex, x0: number, y0: number, x1: number, y1: number): number {
  index.query(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1), tmpSegs);
  let best = 1;
  for (let i = 0; i < tmpSegs.length; i++) {
    const t = segmentHitT(x0, y0, x1, y1, tmpSegs[i]);
    if (t >= 0 && t < best) best = t;
  }
  return best;
}

export interface SegmentHit {
  t: number;
  seg: Segment;
}

/** Nearest blocking segment along p0->p1 (with which segment it was), or null when clear. */
export function firstSegmentHit(index: SegmentIndex, x0: number, y0: number, x1: number, y1: number): SegmentHit | null {
  index.query(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1), tmpSegs);
  let best: SegmentHit | null = null;
  for (let i = 0; i < tmpSegs.length; i++) {
    const t = segmentHitT(x0, y0, x1, y1, tmpSegs[i]);
    if (t >= 0 && (!best || t < best.t)) best = { t, seg: tmpSegs[i] };
  }
  return best;
}
