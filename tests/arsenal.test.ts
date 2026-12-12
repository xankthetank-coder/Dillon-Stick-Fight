import { describe, expect, it } from 'vitest';
import { HEALTH_KIT, WEAPONS, WEAPON_IDS } from '../src/config/weapons';
import { updateAttack } from '../src/sim/attacks';
import { explode, launchGrenade } from '../src/sim/explosives';
import { makeWeapon } from '../src/sim/pickups';
import { World, type PlayerCommand } from '../src/sim/world';
import { DEFAULT_SKILL } from '../src/systems/ai';
import { testMap, testMapDef } from './helpers/testMap';
import { loadMap } from '../src/maps/loader';

const idle = (): PlayerCommand => ({ moveX: 0, moveY: 0, aimAngle: null, aimDistance: 0, attack: false, swap: false });
function run(world: World, seconds: number, cmd = idle()) {
  for (let i = 0; i < Math.ceil(seconds * 60); i++) world.update(1 / 60, cmd);
}
function setup(divider = false) {
  const world = new World({ map: testMap({ divider }), seed: 11 });
  world.player.facing = 0;
  return { world, p: world.player };
}

describe('weapon table', () => {
  it('every weapon has the required stats', () => {
    for (const id of WEAPON_IDS) {
      const w = WEAPONS[id];
      expect(w.id).toBe(id);
      expect(w.name.length).toBeGreaterThan(0);
      for (const k of ['damage', 'range', 'cooldown', 'knockback', 'noiseRadius'] as const) {
        expect(Number.isFinite(w[k]), `${id}.${k}`).toBe(true);
        expect(w[k]).toBeGreaterThanOrEqual(0);
      }
      if (w.type === 'ranged') expect(w.projectile && w.maxAmmo).toBeTruthy();
      if (w.type === 'melee' && !w.continuous) expect(w.arcDeg && w.windup).toBeTruthy();
    }
  });

  it('every tier 1-4 has weapons and melee is quieter than guns', () => {
    for (const t of [1, 2, 3, 4]) expect(WEAPON_IDS.some((id) => WEAPONS[id].tier === t)).toBe(true);
    expect(WEAPONS.pan.noiseRadius).toBeLessThan(WEAPONS.pistol.noiseRadius);
    expect(WEAPONS.chainsaw.noiseRadius).toBeGreaterThan(WEAPONS.pistol.noiseRadius);
  });
});

describe('grenade launcher', () => {
  it('comes to rest near the aimed distance and explodes on its fuse', () => {
    const { world, p } = setup();
    p.x = 150;
    p.y = 500;
    launchGrenade(world, p, p.x, p.y, 0, 300);
    const g = world.projectiles.items.find((it) => it.active)!;
    run(world, 1.2);
    expect(g.x - 150).toBeGreaterThan(240);
    expect(g.x - 150).toBeLessThan(330);
    run(world, 0.3);
    expect(g.active).toBe(false);
    expect(world.drainEvents().some((e) => e.type === 'explosion')).toBe(true);
  });

  it('explodes on contact with a character', () => {
    const { world, p } = setup();
    const d = world.addDummy(p.x + 120, p.y);
    launchGrenade(world, p, p.x + 20, p.y, 0, 400);
    run(world, 0.4);
    expect(d.hp).toBeLessThan(60);
  });

  it('a direct hit takes about half health, not a one-shot KO', () => {
    const { world, p } = setup();
    const d = world.addDummy(p.x + 120, p.y);
    launchGrenade(world, p, p.x + 20, p.y, 0, 400);
    run(world, 0.4);
    expect(d.alive).toBe(true);
    expect(d.hp).toBeGreaterThanOrEqual(40);
    expect(d.hp).toBeLessThanOrEqual(60);
    // Even point-blank (blast centred on the target) it can't KO from full health.
    const d2 = world.addDummy(p.x + 300, p.y + 200);
    explode(world, d2.x, d2.y, p, 'grenadeLauncher', 2);
    expect(d2.alive).toBe(true);
    expect(d2.hp).toBeGreaterThanOrEqual(40);
  });

  it('area damage falls off, hurts the user, and walls block it', () => {
    const world = new World({ map: testMap({ divider: true }), seed: 1 });
    const p = world.player;
    p.x = 560;
    p.y = 200;
    const near = world.addDummy(520, 200);
    const far = world.addDummy(500, 290);
    const behindWall = world.addDummy(640, 200);
    explode(world, 570, 200, p, 'grenadeLauncher', 1);
    expect(near.hp).toBeLessThan(far.hp);
    expect(far.hp).toBeLessThan(100);
    expect(behindWall.hp).toBe(100);
    expect(p.hp).toBeLessThan(100);
  });

  it('bounces off walls', () => {
    const world = new World({ map: testMap({ divider: true }), seed: 1 });
    const p = world.player;
    p.x = 450;
    p.y = 200;
    launchGrenade(world, p, 470, 200, 0, 460);
    const g = world.projectiles.items.find((it) => it.active)!;
    run(world, 0.5);
    expect(g.x).toBeLessThan(592);
    expect(g.vx).toBeLessThan(0);
  });
});

describe('flamethrower', () => {
  it('damages, sets targets burning, and drains fuel', () => {
    const { world, p } = setup();
    p.weapon = makeWeapon('flamethrower');
    const d = world.addDummy(p.x + 110, p.y);
    const cmd = idle();
    cmd.attack = true;
    run(world, 0.8, cmd);
    expect(d.hp).toBeLessThan(100);
    expect(d.burnTime).toBeGreaterThan(0);
    expect(p.weapon!.ammo).toBeLessThan(100);
    const hpAfterStream = d.hp;
    run(world, 1.5);
    expect(d.hp).toBeLessThan(hpAfterStream); // burning damage over time
  });

  it('flames do not pass through walls and are capped', () => {
    const world = new World({ map: testMap({ divider: true }), seed: 1 });
    const p = world.player;
    p.x = 520;
    p.y = 200;
    p.facing = 0;
    p.weapon = makeWeapon('flamethrower');
    const d = world.addDummy(650, 200);
    const cmd = idle();
    cmd.attack = true;
    run(world, 1.5, cmd);
    expect(d.hp).toBe(100);
    expect(world.flames.countActive()).toBeLessThanOrEqual(world.flames.items.length);
    for (const f of world.flames.items) if (f.active) expect(f.x).toBeLessThan(600);
  });
});

describe('other weapons', () => {
  it('chainsaw deals continuous damage, slows its user and uses fuel', () => {
    const { world, p } = setup();
    p.weapon = makeWeapon('chainsaw');
    const d = world.addDummy(p.x + 40, p.y);
    const cmd = idle();
    cmd.attack = true;
    run(world, 0.5, cmd);
    expect(d.hp).toBeLessThan(60);
    expect(p.weapon!.ammo).toBeLessThan(100);
    expect(WEAPONS.chainsaw.moveSpeedMul).toBeLessThan(1);
  });

  it('shotgun is devastating up close and weak far away', () => {
    const close = setup();
    close.p.weapon = makeWeapon('shotgun');
    const d1 = close.world.addDummy(close.p.x + 50, close.p.y);
    updateAttack(close.world, close.p, true, 1 / 60);
    run(close.world, 0.3);
    const far = setup();
    far.p.weapon = makeWeapon('shotgun');
    const d2 = far.world.addDummy(far.p.x + 300, far.p.y);
    updateAttack(far.world, far.p, true, 1 / 60);
    run(far.world, 0.6);
    expect(100 - d1.hp).toBeGreaterThan(60);
    expect(100 - d1.hp).toBeGreaterThan((100 - d2.hp) * 2);
  });

  it('crossbow bolts pierce one target', () => {
    const { world, p } = setup();
    p.weapon = makeWeapon('crossbow');
    const a = world.addDummy(p.x + 100, p.y);
    const b = world.addDummy(p.x + 200, p.y);
    const c = world.addDummy(p.x + 300, p.y);
    updateAttack(world, p, true, 1 / 60);
    run(world, 0.6);
    expect(a.hp).toBeLessThan(100);
    expect(b.hp).toBeLessThan(100);
    expect(c.hp).toBe(100);
  });
});

describe('health kits', () => {
  it('heal +40 and respawn after 30 seconds', () => {
    const def = { ...testMapDef(), healthSpawns: [{ x: 300, y: 300 }] };
    const world = new World({ map: loadMap(def), seed: 2 });
    const kit = world.pickups.items.find((it) => it.kind === 'health')!;
    expect(kit.active).toBe(false); // appears after an initial delay
    run(world, HEALTH_KIT.initialDelay[1] + 0.1);
    expect(kit.active).toBe(true);
    world.player.hp = 30;
    run(world, 0.05);
    expect(world.player.hp).toBe(70);
    expect(kit.active).toBe(false);
    world.player.x = 800; // step away so the hurt player doesn't grab the respawned kit
    run(world, HEALTH_KIT.respawn + 0.1);
    expect(kit.active).toBe(true);
  });
});

describe('noise', () => {
  it('gunfire alerts distant bots; quiet melee does not', () => {
    for (const [weapon, expectAlert] of [
      ['pistol', true],
      ['knife', false],
    ] as const) {
      const world = new World({ map: testMap(), seed: 3 });
      const p = world.player;
      p.x = 200;
      p.y = 200;
      p.facing = Math.PI;
      p.weapon = makeWeapon(weapon);
      const bot = world.addBot(0, 1, { ...DEFAULT_SKILL, reactionMs: 0 }, false);
      bot.x = 550;
      bot.y = 550;
      bot.facing = Math.PI / 4; // looking away
      updateAttack(world, p, true, 1 / 60);
      run(world, 0.2);
      expect(bot.brain!.state === 'investigate', weapon).toBe(expectAlert);
    }
  });
});
