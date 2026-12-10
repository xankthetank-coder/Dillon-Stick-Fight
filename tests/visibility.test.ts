import { describe, expect, it } from 'vitest';
import { SegmentIndex, pointInPolygon, rectToSegments, type Segment } from '../src/systems/geometry';
import { canSeePoint, computeVision, computeVisibility, pointInVision } from '../src/systems/visibility';
import type { Rect } from '../src/maps/types';

const deg = (d: number) => (d * Math.PI) / 180;
const room = (w = 1000, h = 1000): Segment[] => rectToSegments({ x: 0, y: 0, w, h });
const walls = (...rects: Rect[]) => rects.flatMap(rectToSegments);
const cone = { facing: 0, fov: deg(100), range: 400 };

function visible(segs: Segment[], ox: number, oy: number, x: number, y: number, opts = cone) {
  const poly = computeVisibility(ox, oy, segs, opts);
  return pointInPolygon(x, y, poly);
}

describe('visibility polygon', () => {
  it('open room: sees everything inside the cone and nothing outside it', () => {
    const segs = room();
    const poly = computeVisibility(500, 500, segs, cone);
    expect(poly[0]).toEqual({ x: 500, y: 500 });
    // All non-origin points lie on the range circle (nothing blocks).
    for (const p of poly.slice(1)) expect(Math.hypot(p.x - 500, p.y - 500)).toBeCloseTo(400, 5);
    expect(pointInPolygon(800, 500, poly)).toBe(true); // straight ahead
    expect(pointInPolygon(700, 650, poly)).toBe(true); // ~37 deg off-axis
    expect(pointInPolygon(200, 500, poly)).toBe(false); // behind
    expect(pointInPolygon(500, 800, poly)).toBe(false); // 90 deg to the side (outside 100deg fov)
    expect(pointInPolygon(950, 500, poly)).toBe(false); // beyond range
  });

  it('open room: the outer arc is round (not a fixed-count fan)', () => {
    const poly = computeVisibility(500, 500, room(), cone);
    for (let i = 2; i < poly.length; i++) {
      const a0 = Math.atan2(poly[i - 1].y - 500, poly[i - 1].x - 500);
      const a1 = Math.atan2(poly[i].y - 500, poly[i].x - 500);
      expect(Math.abs(a1 - a0)).toBeLessThanOrEqual(deg(4) + 1e-9);
    }
  });

  it('single wall: hides what is behind it, but not what is beside it', () => {
    const segs = [...room(), ...walls({ x: 650, y: 450, w: 20, h: 100 })];
    expect(visible(segs, 500, 500, 800, 500)).toBe(false); // directly behind the wall
    expect(visible(segs, 500, 500, 600, 500)).toBe(true); // in front of the wall
    expect(visible(segs, 500, 500, 800, 640)).toBe(true); // past the wall's end
  });

  it('corner: cannot see around an L-shaped corner', () => {
    // Viewer in a corridor going right; a wall forms a corner to the north-east.
    const segs = [...room(), ...walls({ x: 600, y: 300, w: 20, h: 170 }, { x: 600, y: 300, w: 300, h: 20 })];
    expect(visible(segs, 500, 500, 700, 380, { facing: deg(-30), fov: deg(100), range: 400 })).toBe(false); // inside the L
    expect(visible(segs, 500, 500, 700, 520, { facing: deg(-30), fov: deg(100), range: 400 })).toBe(true); // below the corner
  });

  it('doorway: sees through the gap, not through the wall around it', () => {
    // A vertical wall at x=700 with a doorway from y=470 to y=530.
    const segs = [...room(), ...walls({ x: 700, y: 0, w: 16, h: 470 }, { x: 700, y: 530, w: 16, h: 470 })];
    expect(visible(segs, 500, 500, 850, 500)).toBe(true); // straight through the door
    expect(visible(segs, 500, 500, 850, 620)).toBe(false); // behind the lower wall
    expect(visible(segs, 500, 500, 850, 380)).toBe(false); // behind the upper wall
    // The visible wedge widens past the door.
    expect(visible(segs, 500, 500, 880, 540)).toBe(true);
  });

  it('narrow gap: a 4px slit still lets a thin sliver of vision through', () => {
    const segs = [...room(), ...walls({ x: 700, y: 0, w: 10, h: 498 }, { x: 700, y: 502, w: 10, h: 498 })];
    expect(visible(segs, 500, 500, 850, 500)).toBe(true); // straight through the slit
    expect(visible(segs, 500, 500, 850, 530)).toBe(false); // slightly off-axis is blocked
    expect(visible(segs, 500, 500, 850, 470)).toBe(false);
  });

  it('works with a SegmentIndex the same as with a list', () => {
    const segs = [...room(), ...walls({ x: 650, y: 450, w: 20, h: 100 })];
    const idx = new SegmentIndex(segs, 1000, 1000);
    const a = computeVisibility(500, 500, segs, cone);
    const b = computeVisibility(500, 500, idx, cone);
    expect(b.length).toBe(a.length);
  });

  it('awareness circle reveals things right behind the viewer', () => {
    const idx = new SegmentIndex(room(), 1000, 1000);
    const v = computeVision(500, 500, 0, idx);
    expect(pointInVision(v, 470, 500)).toBe(true); // 30px behind
    expect(pointInVision(v, 420, 500)).toBe(false); // 80px behind
  });

  it('canSeePoint agrees with the polygon', () => {
    const segs = [...room(), ...walls({ x: 700, y: 0, w: 16, h: 470 }, { x: 700, y: 530, w: 16, h: 470 })];
    const idx = new SegmentIndex(segs, 1000, 1000);
    const v = computeVision(500, 500, 0, idx);
    for (const [x, y] of [
      [850, 500],
      [850, 620],
      [600, 560],
      [300, 500],
      [480, 510],
    ]) {
      expect(canSeePoint(idx, 500, 500, 0, x, y), `${x},${y}`).toBe(pointInVision(v, x, y));
    }
  });
});
