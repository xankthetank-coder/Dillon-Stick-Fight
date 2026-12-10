/**
 * Visibility polygons for vision cones.
 *
 * Rays are cast toward every segment endpoint inside the range (plus a ray a hair to each side, so the
 * polygon wraps around corners), toward the points where segments cross the range circle, along the cone's
 * two edges, and along the outer arc (so the curved edge stays round). Each ray stops at the nearest
 * segment. Sorting the hits by angle gives the visible region. No Phaser.
 */
import { VISION } from '../config/game';
import type { Vec2 } from '../sim/vec';
import { TAU, degToRad } from '../sim/vec';
import { SegmentIndex, lineBlocked, pointInPolygon, raySegment, type Segment } from './geometry';

export interface VisibilityOptions {
  /** Direction the cone points (radians). Ignored for a full circle. */
  facing: number;
  /** Field of view in radians; >= 2*PI means a full circle. */
  fov: number;
  range: number;
  rayEpsilon?: number;
  /** Max angle (radians) between rays along the outer arc. */
  arcStep?: number;
}

const segBuf: Segment[] = [];
const angleBuf: number[] = [];

/**
 * Returns the visible region as a polygon. For a cone the first point is the origin.
 * `segments` is a SegmentIndex (fast path) or a plain list.
 */
export function computeVisibility(
  ox: number,
  oy: number,
  segments: SegmentIndex | readonly Segment[],
  opts: VisibilityOptions,
): Vec2[] {
  const range = opts.range;
  const eps = opts.rayEpsilon ?? VISION.rayEpsilon;
  const arcStep = opts.arcStep ?? degToRad(VISION.arcStepDegrees);
  const full = opts.fov >= TAU - 1e-6;
  const span = full ? TAU : opts.fov;
  const start = full ? opts.facing : opts.facing - span / 2;

  // 1. Candidate segments near the origin.
  let segs: readonly Segment[];
  if (segments instanceof SegmentIndex) {
    segments.query(ox - range, oy - range, ox + range, oy + range, segBuf);
    segs = segBuf;
  } else segs = segments;

  // 2. Collect ray angles, stored relative to `start` in [0, span].
  const angles = angleBuf;
  angles.length = 0;
  const add = (a: number) => {
    let rel = (a - start) % TAU;
    if (rel < 0) rel += TAU;
    if (!full && rel > span) {
      // Allow tiny overshoot at the far edge caused by floating error.
      if (rel > TAU - 1e-9) rel = 0;
      else return;
    }
    angles.push(rel);
  };
  const r2 = range * range;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    for (let k = 0; k < 2; k++) {
      const px = k === 0 ? s.ax : s.bx;
      const py = k === 0 ? s.ay : s.by;
      const dx = px - ox;
      const dy = py - oy;
      if (dx * dx + dy * dy > r2 * 1.0001) continue;
      const a = Math.atan2(dy, dx);
      add(a - eps);
      add(a);
      add(a + eps);
    }
    // Where the segment crosses the range circle.
    const sx = s.bx - s.ax;
    const sy = s.by - s.ay;
    const fx = s.ax - ox;
    const fy = s.ay - oy;
    const A = sx * sx + sy * sy;
    if (A < 1e-12) continue;
    const B = 2 * (fx * sx + fy * sy);
    const C = fx * fx + fy * fy - r2;
    const disc = B * B - 4 * A * C;
    if (disc < 0) continue;
    const sq = Math.sqrt(disc);
    for (const u of [(-B - sq) / (2 * A), (-B + sq) / (2 * A)]) {
      if (u < 0 || u > 1) continue;
      const a = Math.atan2(fy + sy * u, fx + sx * u);
      add(a - eps);
      add(a);
      add(a + eps);
    }
  }
  const n = Math.max(2, Math.ceil(span / arcStep));
  for (let i = 0; i <= n; i++) angles.push((i / n) * span);
  if (full) {
    // Drop the duplicate 2*PI sample (same direction as 0).
    angles.pop();
  }
  angles.sort((a, b) => a - b);

  // 3. Cast.
  const pts: Vec2[] = [];
  if (!full) pts.push({ x: ox, y: oy });
  let last = -1;
  for (let i = 0; i < angles.length; i++) {
    const rel = angles[i];
    if (rel - last < 1e-10) continue;
    last = rel;
    const a = start + rel;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    let t = range;
    for (let j = 0; j < segs.length; j++) {
      const tt = raySegment(ox, oy, dx, dy, segs[j]);
      if (tt < t) t = tt;
    }
    pts.push({ x: ox + dx * t, y: oy + dy * t });
  }
  return pts;
}

/** The player's (or any viewer's) visible region: a cone plus a small all-around awareness circle. */
export interface VisionShape {
  originX: number;
  originY: number;
  cone: Vec2[];
  aware: Vec2[];
}

export function computeVision(
  ox: number,
  oy: number,
  facing: number,
  index: SegmentIndex | readonly Segment[],
  fovRad = degToRad(VISION.fovDegrees),
  range: number = VISION.range,
  awareRadius: number = VISION.awarenessRadius,
): VisionShape {
  return {
    originX: ox,
    originY: oy,
    cone: computeVisibility(ox, oy, index, { facing, fov: fovRad, range }),
    aware: computeVisibility(ox, oy, index, { facing, fov: TAU, range: awareRadius, arcStep: degToRad(15) }),
  };
}

export function pointInVision(v: VisionShape, x: number, y: number): boolean {
  const dx = x - v.originX;
  const dy = y - v.originY;
  if (dx * dx + dy * dy > VISION.range * VISION.range * 1.01) return false;
  return pointInPolygon(x, y, v.cone) || pointInPolygon(x, y, v.aware);
}

/**
 * Line-of-sight check used by bots (same rules as the player's cone, without building a polygon):
 * inside range, inside the field of view (or the awareness circle), and not blocked by walls/tall furniture.
 */
export function canSeePoint(
  index: SegmentIndex,
  ox: number,
  oy: number,
  facing: number,
  x: number,
  y: number,
  fovRad = degToRad(VISION.fovDegrees),
  range: number = VISION.range,
  awareRadius: number = VISION.awarenessRadius,
): boolean {
  const dx = x - ox;
  const dy = y - oy;
  const d2 = dx * dx + dy * dy;
  if (d2 > range * range) return false;
  if (d2 > awareRadius * awareRadius) {
    let diff = Math.atan2(dy, dx) - facing;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    if (Math.abs(diff) > fovRad / 2) return false;
  }
  return !lineBlocked(index, ox, oy, x, y);
}
