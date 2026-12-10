import { describe, expect, it } from 'vitest';
import { getMapDef } from '../src/maps';
import { loadMap } from '../src/maps/loader';
import { killCharacter } from '../src/sim/combat';
import { makeWeapon } from '../src/sim/pickups';
import { createRoundWorld } from '../src/sim/round';
import type { PlayerCommand, World } from '../src/sim/world';
import { RunStatsTracker, newRunStats } from '../src/stats/runStats';

const map = loadMap(getMapDef('house1'));
const idle = (): PlayerCommand => ({ moveX: 0, moveY: 0, aimAngle: null, aimDistance: 0, attack: false, swap: false });
function run(world: World, seconds: number) {
  for (let i = 0; i < Math.ceil(seconds * 60); i++) world.update(1 / 60, idle());
}
const bots = (w: World) => w.chars.filter((c) => c.kind === 'bot');

describe('round rules', () => {
  it('round 1: player unarmed, 3 passive unarmed bots, FIGHT on first pickup', () => {
    const { world, rules } = createRoundWorld(map, 1, null, 1);
    expect(world.player.weapon).toBeNull();
    expect(bots(world).length).toBe(3);
    expect(bots(world).every((b) => b.weapon === null && b.brain!.passive)).toBe(true);
    expect(rules.phase).toBe('passive');
    world.pickups.drop(makeWeapon('pan'), world.player.x, world.player.y);
    run(world, 0.05);
    expect(rules.phase).toBe('fight');
  });

  it('round 2+: carried weapon is refilled and bots activate after a 3-2-1 countdown', () => {
    const { world, rules } = createRoundWorld(map, 2, { id: 'pistol', ammo: 2 }, 2);
    expect(world.player.weapon).toEqual({ id: 'pistol', ammo: 12 });
    expect(world.player.hp).toBe(100);
    expect(bots(world).length).toBe(4);
    expect(rules.phase).toBe('countdown');
    expect(world.attacksEnabled).toBe(false);
    run(world, 1.5);
    const counts = world.drainEvents().filter((e) => e.type === 'countdown').map((e) => (e as { n: number }).n);
    expect(counts).toEqual([3, 2]);
    run(world, 1.6);
    expect(rules.phase).toBe('fight');
    expect(world.attacksEnabled).toBe(true);
    expect(bots(world).every((b) => !b.brain!.passive)).toBe(true);
  });

  it('only player kills count, and reaching the target clears the round', () => {
    const { world, rules } = createRoundWorld(map, 1, null, 3);
    world.activateBots();
    run(world, 0.05);
    const [a, b] = bots(world);
    killCharacter(world, a, b, 'fists', 0, 0, false);
    expect(rules.playerKills).toBe(0);
    for (let i = 0; i < rules.killTarget; i++) {
      const victim = bots(world).find((c) => c.alive)!;
      killCharacter(world, victim, world.player, 'pan', 0, 0, false);
      victim.alive = true; // reuse bots for the test
      victim.hp = victim.maxHp;
    }
    expect(rules.phase).toBe('cleared');
    expect(world.playerInvulnerable).toBe(true);
    const evs = world.drainEvents();
    expect(evs.some((e) => e.type === 'roundClear')).toBe(true);
    expect(evs.some((e) => e.type === 'multiKill')).toBe(true);
    expect(rules.summary().kills).toBe(rules.killTarget);
    expect(rules.summary().topWeapon).toBe('pan');
  });

  it('the player has one life: dying ends the run', () => {
    const { world, rules } = createRoundWorld(map, 3, null, 4);
    killCharacter(world, world.player, bots(world)[0], 'bat', 0, 0, false);
    expect(rules.phase).toBe('dead');
    expect(world.drainEvents().some((e) => e.type === 'playerDied')).toBe(true);
  });

  it('bots start with weapons from round 4', () => {
    let armed = 0;
    for (let seed = 1; seed <= 10; seed++) armed += bots(createRoundWorld(map, 7, null, seed).world).filter((b) => b.weapon).length;
    expect(armed).toBeGreaterThan(0);
    for (let seed = 1; seed <= 5; seed++) expect(bots(createRoundWorld(map, 3, null, seed).world).every((b) => !b.weapon)).toBe(true);
  });
});

describe('run stats', () => {
  it('tracks kills, accuracy, damage and multi-kills', () => {
    const s = newRunStats();
    const t = new RunStatsTracker(s, 1, (id) => `Bot${id}`);
    t.consume({ type: 'shot', id: 1, weapon: 'pistol', x: 0, y: 0, angle: 0, shotId: 1 }, 0);
    t.consume({ type: 'shot', id: 1, weapon: 'pistol', x: 0, y: 0, angle: 0, shotId: 2 }, 0);
    t.consume({ type: 'shot', id: 2, weapon: 'pistol', x: 0, y: 0, angle: 0, shotId: 3 }, 0);
    t.consume({ type: 'hit', targetId: 5, attackerId: 1, x: 0, y: 0, damage: 20, weapon: 'pistol', angle: 0, shotId: 1 }, 0);
    t.consume({ type: 'hit', targetId: 6, attackerId: 1, x: 0, y: 0, damage: 20, weapon: 'pistol', angle: 0, shotId: 1 }, 0);
    t.consume({ type: 'hit', targetId: 1, attackerId: 5, x: 0, y: 0, damage: 15, weapon: 'bat', angle: 0, shotId: -1 }, 0);
    const death = (id: number, killerId: number, time: number) =>
      t.consume({ type: 'death', id, killerId, weapon: 'pistol', x: 0, y: 0, angle: 0, force: 0, explosive: false, color: 0 }, time);
    death(5, 1, 1);
    death(6, 1, 2.5);
    death(7, 1, 10);
    death(1, 7, 11);
    expect(s.shotsFired).toBe(2);
    expect(s.shotsHit).toBe(1);
    expect(s.damageDealt).toBe(40);
    expect(s.damageTaken).toBe(15);
    expect(s.totalKills).toBe(3);
    expect(s.killsByWeapon.pistol).toBe(3);
    expect(s.bestMultiKill).toBe(2);
    expect(s.killedBy).toBe('pistol');
    expect(s.killedByName).toBe('Bot7');
  });
});
