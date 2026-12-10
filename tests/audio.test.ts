import { describe, expect, it } from 'vitest';
import { AUDIO } from '../src/config/game';
import { RateLimiter, edgePoint, spatialize } from '../src/audio/spatial';

describe('spatial audio', () => {
  it('is full volume and centred at the listener', () => {
    const s = spatialize(100, 100, 100, 100);
    expect(s.gain).toBeCloseTo(1);
    expect(s.pan).toBe(0);
  });

  it('falls off with distance and is silent past the hearing range', () => {
    const near = spatialize(0, 0, 200, 0).gain;
    const mid = spatialize(0, 0, 600, 0).gain;
    const far = spatialize(0, 0, 1000, 0).gain;
    expect(near).toBeGreaterThan(mid);
    expect(mid).toBeGreaterThan(far);
    expect(far).toBeGreaterThan(0);
    expect(spatialize(0, 0, AUDIO.hearingRange + 1, 0).gain).toBe(0);
  });

  it('pans by horizontal offset, clamped to [-1, 1]', () => {
    expect(spatialize(0, 0, -100, 0).pan).toBeLessThan(0);
    expect(spatialize(0, 0, 100, 0).pan).toBeGreaterThan(0);
    expect(spatialize(0, 0, 0, 300).pan).toBe(0);
    expect(spatialize(0, 0, 5000, 0, 9000).pan).toBe(1);
    expect(spatialize(0, 0, -5000, 0, 9000).pan).toBe(-1);
  });

  it('rate limits repeats per id', () => {
    const r = new RateLimiter();
    expect(r.allow('a', 0, 0.1)).toBe(true);
    expect(r.allow('a', 0.05, 0.1)).toBe(false);
    expect(r.allow('b', 0.05, 0.1)).toBe(true);
    expect(r.allow('a', 0.11, 0.1)).toBe(true);
  });
});

describe('sound indicator placement', () => {
  const rect = [10, 20, 810, 370] as const;
  it('projects rays onto the screen edge', () => {
    expect(edgePoint(400, 200, 0, ...rect)).toEqual({ x: 810, y: 200 });
    const left = edgePoint(400, 200, Math.PI, ...rect);
    expect(left.x).toBeCloseTo(10);
    expect(left.y).toBeCloseTo(200);
    const up = edgePoint(400, 200, -Math.PI / 2, ...rect);
    expect(up.x).toBeCloseTo(400);
    expect(up.y).toBeCloseTo(20);
    const diag = edgePoint(400, 200, Math.PI / 4, ...rect);
    expect(diag.y).toBeCloseTo(370); // hits the bottom before the right side
    expect(diag.x).toBeCloseTo(570);
  });

  it('clamps an off-screen origin into the rectangle first', () => {
    const p = edgePoint(-500, 200, 0, ...rect);
    expect(p).toEqual({ x: 810, y: 200 });
  });
});

describe('auto quality monitor', async () => {
  const { FpsMonitor } = await import('../src/render/quality');
  const { PERF } = await import('../src/config/game');
  it('steps down only after sustained low fps, after warm-up', () => {
    const m = new FpsMonitor();
    let dropped = false;
    // warm-up at 20 fps never triggers
    for (let t = 0; t < PERF.warmupSeconds - 0.1; t += 0.05) dropped ||= m.sample(0.05);
    expect(dropped).toBe(false);
    for (let t = 0; t < PERF.sustainSeconds + 3; t += 0.05) dropped ||= m.sample(0.05);
    expect(dropped).toBe(true);
  });
  it('never steps down at a smooth 60 fps, and ignores hitches', () => {
    const m = new FpsMonitor();
    let dropped = false;
    for (let i = 0; i < 60 * 30; i++) dropped ||= m.sample(i % 300 === 0 ? 0.9 : 1 / 60);
    expect(dropped).toBe(false);
  });
});
