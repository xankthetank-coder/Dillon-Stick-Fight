import { describe, expect, it } from 'vitest';
import { canShowUpdate } from '../src/render/updateBanner';

describe('update banner', () => {
  it('waits while a fight (or its pause menu) is on screen', () => {
    expect(canShowUpdate(['Game'])).toBe(false);
    expect(canShowUpdate(['Pause'])).toBe(false);
    expect(canShowUpdate(['Settings', 'Pause'])).toBe(false);
  });
  it('shows on menus', () => {
    expect(canShowUpdate(['Title'])).toBe(true);
    expect(canShowUpdate(['RoundClear'])).toBe(true);
    expect(canShowUpdate(['GameOver'])).toBe(true);
    expect(canShowUpdate([])).toBe(true);
  });
});

describe('first-weapon hint', async () => {
  const { nearestWeapon, shouldShowFirstWeaponHint } = await import('../src/systems/hints');
  const { HINTS } = await import('../src/config/game');
  const base = { round: 1, phase: 'passive', armed: false, elapsed: HINTS.delay + 1, lifetimeRuns: 0 };
  it('shows only in round 1, before the fight, while unarmed, after a delay, for new players', () => {
    expect(shouldShowFirstWeaponHint(base)).toBe(true);
    expect(shouldShowFirstWeaponHint({ ...base, round: 2 })).toBe(false);
    expect(shouldShowFirstWeaponHint({ ...base, phase: 'fight' })).toBe(false);
    expect(shouldShowFirstWeaponHint({ ...base, armed: true })).toBe(false);
    expect(shouldShowFirstWeaponHint({ ...base, elapsed: 0.5 })).toBe(false);
    expect(shouldShowFirstWeaponHint({ ...base, lifetimeRuns: HINTS.maxLifetimeRuns })).toBe(false);
  });
  it('finds the nearest active weapon pickup', () => {
    const mk = (id: number, x: number, y: number, over: object = {}) => ({ id, kind: 'weapon' as const, x, y, weapon: { id: 'pan' as const, ammo: Infinity }, spawnIndex: 0, active: true, timer: 0, age: 0, ...over });
    const items = [mk(1, 500, 0), mk(2, 100, 0, { active: false }), mk(3, 200, 0), mk(4, 50, 0, { kind: 'health', weapon: null })];
    expect(nearestWeapon(items, 0, 0)?.id).toBe(3);
    expect(nearestWeapon([], 0, 0)).toBeNull();
  });
});
