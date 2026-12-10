import { describe, expect, it } from 'vitest';
import { getMapDef } from '../src/maps';
import { loadMap } from '../src/maps/loader';
import { makeWeapon } from '../src/sim/pickups';
import { World, type PlayerCommand } from '../src/sim/world';
import { DEFAULT_SKILL, type BotSkill } from '../src/systems/ai';
import { testMap } from './helpers/testMap';

const idle = (): PlayerCommand => ({ moveX: 0, moveY: 0, aimAngle: null, aimDistance: 0, attack: false, swap: false });
const fast: BotSkill = { ...DEFAULT_SKILL, reactionMs: 0, aimErrorDeg: 0, turnSpeed: 30 };

function run(world: World, seconds: number, cmd = idle()) {
  for (let i = 0; i < Math.ceil(seconds * 60); i++) world.update(1 / 60, cmd);
}

describe('bot AI', () => {
  it('passive bots wander, ignore everyone, and never pick up weapons', () => {
    const world = new World({ map: loadMap(getMapDef('house1')), seed: 3 });
    world.botsActive = false;
    world.activateOnPlayerPickup = true;
    world.godMode = true;
    const bots = [0, 1, 2].map((i) => world.addBot(i, 0.6, fast, true));
    const starts = bots.map((b) => ({ x: b.x, y: b.y }));
    run(world, 8);
    for (const b of bots) {
      expect(b.weapon).toBeNull();
      expect(b.brain!.state).toBe('passive');
    }
    expect(bots.some((b, i) => Math.hypot(b.x - starts[i].x, b.y - starts[i].y) > 40)).toBe(true);
    expect(world.player.hp).toBe(world.player.maxHp);
  });

  it("the player's first weapon wakes the bots, who race for weapons", () => {
    const world = new World({ map: loadMap(getMapDef('house1')), seed: 4 });
    world.botsActive = false;
    world.activateOnPlayerPickup = true;
    world.godMode = true;
    const bots = [0, 1, 2].map((i) => world.addBot(i, 0.6, fast, true));
    const p = world.player;
    world.pickups.drop(makeWeapon('pan'), p.x, p.y);
    run(world, 1 / 60);
    expect(world.botsActive).toBe(true);
    expect(world.drainEvents().some((e) => e.type === 'activate')).toBe(true);
    for (const b of bots) expect(b.brain!.passive).toBe(false);
    const grabbed = new Set<number>();
    for (let i = 0; i < 15 * 60; i++) {
      world.update(1 / 60, idle());
      for (const e of world.drainEvents()) if (e.type === 'pickup' && e.id !== p.id) grabbed.add(e.id);
    }
    expect(grabbed.size).toBeGreaterThanOrEqual(2);
  });

  it('a bot with line of sight attacks the player', () => {
    const world = new World({ map: testMap(), seed: 5 });
    const p = world.player;
    const bot = world.addBot(0, 1, fast, false, makeWeapon('pistol'));
    bot.x = p.x + 250;
    bot.y = p.y;
    bot.facing = Math.PI;
    run(world, 2);
    expect(p.hp).toBeLessThan(p.maxHp);
  });

  it('bots never see through walls', () => {
    const world = new World({ map: testMap({ divider: true }), seed: 6 });
    const p = world.player;
    p.x = 400;
    p.y = 150;
    const bot = world.addBot(0, 1, fast, false, makeWeapon('pistol'));
    bot.x = 800;
    bot.y = 150;
    bot.facing = Math.PI;
    run(world, 0.5);
    expect(bot.brain!.visibleTargetId).toBe(-1);
    expect(p.hp).toBe(p.maxHp);
  });

  it('a noise sends a bot to investigate', () => {
    const world = new World({ map: testMap({ divider: true }), seed: 7 });
    const bot = world.addBot(0, 1, fast, false, makeWeapon('pan'));
    bot.x = 800;
    bot.y = 800;
    bot.facing = 0;
    world.player.x = 100;
    world.player.y = 100;
    world.makeNoise(700, 300, 800, world.player.id);
    run(world, 0.2);
    expect(bot.brain!.state).toBe('investigate');
  });

  it('dead bots respawn after the delay, away from the player view', () => {
    const world = new World({ map: loadMap(getMapDef('house1')), seed: 8 });
    const bot = world.addBot(0, 0.6, fast, false);
    bot.alive = false;
    bot.hp = 0;
    run(world, 3.2);
    expect(bot.alive).toBe(true);
    expect(world.isVisibleToPlayer(bot.x, bot.y)).toBe(false);
  });
});
