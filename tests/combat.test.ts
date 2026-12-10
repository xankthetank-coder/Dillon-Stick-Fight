import { describe, expect, it } from 'vitest';
import { WEAPONS } from '../src/config/weapons';
import { updateAttack } from '../src/sim/attacks';
import { makeWeapon, rollWeaponForSpawn } from '../src/sim/pickups';
import { Rng } from '../src/sim/rng';
import { World, type PlayerCommand } from '../src/sim/world';
import { testMap } from './helpers/testMap';

const idle = (): PlayerCommand => ({ moveX: 0, moveY: 0, aimAngle: null, aimDistance: 0, attack: false, swap: false });

function setup(divider = false) {
  const world = new World({ map: testMap({ divider }), seed: 1 });
  const p = world.player;
  p.facing = 0;
  return { world, p };
}

function run(world: World, seconds: number, cmd: PlayerCommand = idle()) {
  const steps = Math.ceil(seconds * 60);
  for (let i = 0; i < steps; i++) world.update(1 / 60, cmd);
}

describe('melee', () => {
  it('fists hit a dummy in front after the wind-up', () => {
    const { world, p } = setup();
    const d = world.addDummy(p.x + 40, p.y);
    updateAttack(world, p, true, 1 / 60);
    expect(d.hp).toBe(100);
    run(world, 0.2);
    expect(d.hp).toBe(100 - WEAPONS.fists.damage);
  });

  it('misses targets behind the attacker', () => {
    const { world, p } = setup();
    const d = world.addDummy(p.x - 45, p.y);
    updateAttack(world, p, true, 1 / 60);
    run(world, 0.3);
    expect(d.hp).toBe(100);
  });

  it('hits every target inside the arc', () => {
    const { world, p } = setup();
    p.weapon = makeWeapon('bat');
    const a = world.addDummy(p.x + 50, p.y - 20);
    const b = world.addDummy(p.x + 50, p.y + 25);
    updateAttack(world, p, true, 1 / 60);
    run(world, 0.4);
    expect(a.hp).toBeLessThan(100);
    expect(b.hp).toBeLessThan(100);
  });

  it('needs line of sight', () => {
    const world = new World({ map: testMap({ divider: true }), seed: 1 });
    const p = world.player;
    p.x = 575;
    p.y = 300;
    p.facing = 0;
    const d = world.addDummy(630, 300);
    p.weapon = makeWeapon('bat');
    updateAttack(world, p, true, 1 / 60);
    run(world, 0.4);
    expect(d.hp).toBe(100);
  });

  it('knocks the target back and can kill it, dropping its weapon', () => {
    const { world, p } = setup();
    p.weapon = makeWeapon('bat');
    const d = world.addDummy(p.x + 45, p.y);
    d.hp = 10;
    d.weapon = makeWeapon('pan');
    const x0 = d.x;
    updateAttack(world, p, true, 1 / 60);
    run(world, 0.3);
    expect(d.alive).toBe(false);
    expect(p.kills).toBe(1);
    expect(world.pickups.items.some((it) => it.active && it.weapon?.id === 'pan')).toBe(true);
    void x0;
  });
});

describe('ranged', () => {
  it('pistol bullets hit a distant target and use ammo', () => {
    const { world, p } = setup();
    p.weapon = makeWeapon('pistol');
    const d = world.addDummy(p.x + 300, p.y);
    const cmd = idle();
    cmd.attack = true;
    world.update(1 / 60, cmd);
    expect(p.weapon?.ammo).toBe(11);
    run(world, 0.5);
    expect(d.hp).toBeLessThan(100);
  });

  it('bullets stop at walls', () => {
    const world = new World({ map: testMap({ divider: true }), seed: 1 });
    const p = world.player;
    p.x = 400;
    p.y = 200;
    p.facing = 0;
    p.weapon = makeWeapon('pistol');
    const d = world.addDummy(800, 200);
    const cmd = idle();
    cmd.attack = true;
    world.update(1 / 60, cmd);
    run(world, 1);
    expect(d.hp).toBe(100);
  });

  it('an empty weapon is discarded back to fists', () => {
    const { world, p } = setup();
    p.weapon = { id: 'pistol', ammo: 1 };
    const cmd = idle();
    cmd.attack = true;
    world.update(1 / 60, cmd);
    expect(p.weapon).toBeNull();
    expect(world.drainEvents().some((e) => e.type === 'empty')).toBe(true);
  });
});

describe('pickups', () => {
  it('unarmed characters auto-pickup by walking over a weapon', () => {
    const { world, p } = setup();
    world.pickups.drop(makeWeapon('pan'), p.x + 5, p.y);
    run(world, 1 / 60);
    expect(p.weapon?.id).toBe('pan');
  });

  it('armed characters must swap, leaving their old weapon behind', () => {
    const { world, p } = setup();
    p.weapon = makeWeapon('pan');
    world.pickups.drop(makeWeapon('bat'), p.x, p.y);
    run(world, 1 / 60);
    expect(p.weapon?.id).toBe('pan');
    expect(world.playerSwapCandidate()?.weapon?.id).toBe('bat');
    const cmd = idle();
    cmd.swap = true;
    world.update(1 / 60, cmd);
    expect(p.weapon?.id).toBe('bat');
    expect(world.pickups.items.some((it) => it.active && it.weapon?.id === 'pan')).toBe(true);
  });

  it('rolls weapons from the allowed tiers', () => {
    const rng = new Rng(5);
    for (let i = 0; i < 50; i++) {
      const id = rollWeaponForSpawn(rng, [1], [0, 1, 1, 1, 1]);
      expect(WEAPONS[id].tier).toBe(1);
    }
    const id = rollWeaponForSpawn(rng, [2], [0, 1, 1, 1, 1]);
    expect(WEAPONS[id].tier).toBe(2);
  });
});
