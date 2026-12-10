import { describe, expect, it } from 'vitest';
import { Joystick, aimDistanceFromPush } from '../src/input/joystick';

describe('Joystick', () => {
  it('is zero inside the dead zone', () => {
    const j = new Joystick(100, 0.15);
    j.begin(1, 50, 50);
    j.move(60, 50);
    expect(j.value().mag).toBe(0);
  });

  it('reports direction and full push at the edge', () => {
    const j = new Joystick(100, 0.1);
    j.begin(1, 0, 0);
    j.move(0, 100);
    const v = j.value();
    expect(v.mag).toBeCloseTo(1);
    expect(v.y).toBeCloseTo(1);
    expect(v.x).toBeCloseTo(0);
  });

  it('clamps the knob and trails the base when overshooting', () => {
    const j = new Joystick(100, 0.1);
    j.begin(1, 0, 0);
    j.move(300, 0);
    expect(j.magnitude()).toBeCloseTo(1);
    expect(j.baseX).toBeGreaterThan(0);
  });

  it('resets on end', () => {
    const j = new Joystick(100, 0.1);
    j.begin(1, 0, 0);
    j.move(80, 0);
    j.end();
    expect(j.magnitude()).toBe(0);
    expect(j.active).toBe(false);
  });

  it('maps push past the threshold to aim distance', () => {
    expect(aimDistanceFromPush(0.5, 0.55, 100, 500)).toBe(100);
    expect(aimDistanceFromPush(1, 0.55, 100, 500)).toBe(500);
    expect(aimDistanceFromPush(0.775, 0.55, 100, 500)).toBeCloseTo(300);
  });
});
