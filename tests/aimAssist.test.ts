import { describe, expect, it } from 'vitest';
import { AIM_ASSIST } from '../src/config/game';
import { assistAim } from '../src/systems/aimAssist';
import { sanitizeSettings } from '../src/stats/settings';

const deg = (d: number) => (d * Math.PI) / 180;

describe('aim assist', () => {
  it('leaves aim alone with no targets, or targets outside the cone or range', () => {
    expect(assistAim(0, 0, 0, [])).toBe(0);
    expect(assistAim(0, 0, 0, [{ x: 100, y: 100 }])).toBe(0); // 45° off
    expect(assistAim(0, 0, 0, [{ x: AIM_ASSIST.range + 50, y: 0 }])).toBe(0);
    expect(assistAim(0, 0, 0, [{ x: -200, y: 0 }])).toBe(0); // behind
  });

  it('bends toward a nearby target but never past it', () => {
    const t = { x: 300, y: Math.tan(deg(6)) * 300 }; // 6° below the aim line
    const a = assistAim(0, 0, 0, [t]);
    expect(a).toBeGreaterThan(0);
    expect(a).toBeLessThan(deg(6));
  });

  it('pulls less near the edge of the cone than near the centre (fraction of the gap)', () => {
    const near = { x: 300, y: Math.tan(deg(3)) * 300 };
    const edge = { x: 300, y: Math.tan(deg(13)) * 300 };
    const fracNear = assistAim(0, 0, 0, [near]) / deg(3);
    const fracEdge = assistAim(0, 0, 0, [edge]) / deg(13);
    expect(fracNear).toBeGreaterThan(fracEdge);
    expect(fracEdge).toBeGreaterThan(0);
  });

  it('prefers the target closest to the aim line', () => {
    const a = assistAim(0, 0, 0, [
      { x: 300, y: Math.tan(deg(-10)) * 300 },
      { x: 300, y: Math.tan(deg(2)) * 300 },
    ]);
    expect(a).toBeGreaterThan(0);
  });

  it('works across the ±180° wrap', () => {
    const a = assistAim(Math.PI - deg(1), 0, 0, [{ x: -300, y: -Math.tan(deg(4)) * 300 }]);
    expect(Math.abs(a)).toBeGreaterThan(Math.PI - deg(1) - 1e-9);
  });

  it('is a setting that defaults on and survives bad data', () => {
    expect(sanitizeSettings({}).aimAssist).toBe(true);
    expect(sanitizeSettings({ aimAssist: false }).aimAssist).toBe(false);
    expect(sanitizeSettings({ aimAssist: 'nope' }).aimAssist).toBe(true);
  });
});
