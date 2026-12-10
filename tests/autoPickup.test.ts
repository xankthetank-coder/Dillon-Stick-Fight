import { describe, expect, it } from 'vitest';
import { PICKUP, WEAPONS } from '../src/config/weapons';
import { isBetterWeapon, makeWeapon } from '../src/sim/pickups';
import { World, type PlayerCommand } from '../src/sim/world';
import { testMap } from './helpers/testMap';
import { DEFAULT_SKILL } from '../src/systems/ai';

const idle = (): PlayerCommand => ({ moveX: 0, moveY: 0, aimAngle: null, aimDistance: 0, attack: false, swap: false });
const tick = (w: World, cmd = idle(), n = 3) => {
  for (let i = 0; i < n; i++) w.update(1 / 60, cmd);
};
function setup() {
  const world = new World({ map: testMap(), seed: 5 });
  const p = world.player;
  p.x = 300;
  p.y = 300;
  return { world, p };
}
const floorWeapons = (w: World) => w.pickups.items.filter((it) => it.active && it.kind === 'weapon').map((it) => it.weapon!.id);

describe('better-weapon rule', () => {
  it('a higher tier is better; a lower tier never is', () => {
    expect(WEAPONS.shotgun.tier).toBeGreaterThan(WEAPONS.pan.tier);
    expect(isBetterWeapon(makeWeapon('shotgun'), makeWeapon('pan'))).toBe(true);
    expect(isBetterWeapon(makeWeapon('pan'), makeWeapon('shotgun'))).toBe(false);
  });

  it('the same tier is better only when the current one is nearly empty', () => {
    const max = WEAPONS.pistol.maxAmmo!;
    const low = { id: 'pistol' as const, ammo: Math.floor(max * PICKUP.lowAmmoFrac) - 1 };
    const fine = { id: 'pistol' as const, ammo: max - 1 };
    expect(isBetterWeapon(makeWeapon('pistol'), low)).toBe(true);
    expect(isBetterWeapon(makeWeapon('pistol'), fine)).toBe(false);
    expect(isBetterWeapon({ id: 'pistol', ammo: 0 }, low)).toBe(false); // the floor one has less
    expect(isBetterWeapon(makeWeapon('pan'), makeWeapon('pan'))).toBe(false); // melee never runs out
  });
});

describe('auto pickup', () => {
  it('swaps in a better weapon by walking over it, leaving the old one on the floor', () => {
    const { world, p } = setup();
    p.weapon = makeWeapon('pan');
    world.pickups.drop(makeWeapon('shotgun'), p.x, p.y);
    tick(world);
    expect(p.weapon?.id).toBe('shotgun');
    expect(floorWeapons(world)).toContain('pan');
    expect(world.drainEvents().some((e) => e.type === 'pickup' && e.weapon === 'shotgun')).toBe(true);
  });

  it('ignores a worse weapon underfoot (Swap still works)', () => {
    const { world, p } = setup();
    p.weapon = makeWeapon('shotgun');
    world.pickups.drop(makeWeapon('pan'), p.x, p.y);
    tick(world);
    expect(p.weapon?.id).toBe('shotgun');
    tick(world, { ...idle(), swap: true }, 1);
    expect(p.weapon?.id).toBe('pan');
  });

  it("doesn't grab back a weapon you just dropped until you step off it", () => {
    const { world, p } = setup();
    p.weapon = makeWeapon('shotgun');
    world.pickups.drop(makeWeapon('pan'), p.x, p.y);
    tick(world, { ...idle(), swap: true }, 1); // deliberately take the pan
    tick(world, idle(), 30);
    expect(p.weapon?.id).toBe('pan');
    p.x += 120; // walk away...
    tick(world);
    p.x -= 120; // ...and back
    tick(world);
    expect(p.weapon?.id).toBe('shotgun');
  });

  it('bots upgrade too', () => {
    const { world } = setup();
    const bot = world.addBot(0, 1, DEFAULT_SKILL, false);
    bot.x = 700;
    bot.y = 700;
    bot.weapon = makeWeapon('pan');
    world.pickups.drop(makeWeapon('shotgun'), bot.x, bot.y);
    tick(world);
    expect(bot.weapon?.id).toBe('shotgun');
  });
});
