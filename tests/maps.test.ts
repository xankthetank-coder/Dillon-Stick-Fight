import { describe, expect, it } from 'vitest';
import { MAPS } from '../src/maps';
import { loadMap } from '../src/maps/loader';
import { isCircleFree } from '../src/systems/collision';
import { PLAYER } from '../src/config/game';

describe.each(MAPS.map((m) => [m.id, m] as const))('map %s', (_id, def) => {
  const map = loadMap(def);
  const R = PLAYER.radius;

  it('has 8+ rooms and enough spawns', () => {
    expect(def.rooms.length).toBeGreaterThanOrEqual(8);
    expect(def.botSpawns.length).toBeGreaterThanOrEqual(8);
    expect(def.weaponSpawns.length).toBeGreaterThanOrEqual(8);
    expect(def.healthSpawns.length).toBeGreaterThanOrEqual(2);
  });

  it('player spawn is free', () => {
    expect(isCircleFree(map, def.playerSpawn.x, def.playerSpawn.y, R)).toBe(true);
  });

  it('every bot spawn is free', () => {
    for (const s of def.botSpawns) expect(isCircleFree(map, s.x, s.y, R), `${s.x},${s.y}`).toBe(true);
  });

  it('every pickup spawn is free', () => {
    for (const s of [...def.weaponSpawns, ...def.healthSpawns])
      expect(isCircleFree(map, s.x, s.y, 10), `${s.x},${s.y}`).toBe(true);
  });

  it('weapon spawns use valid tiers', () => {
    for (const s of def.weaponSpawns) {
      expect(s.tiers.length).toBeGreaterThan(0);
      for (const t of s.tiers) expect([1, 2, 3, 4]).toContain(t);
    }
  });

  it('every spawn is inside a named room', () => {
    for (const s of [def.playerSpawn, ...def.botSpawns, ...def.weaponSpawns, ...def.healthSpawns])
      expect(map.roomAt(s.x, s.y), `${s.x},${s.y}`).not.toBeNull();
  });
});
