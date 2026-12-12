import { describe, expect, it } from 'vitest';
import { MAPS } from '../src/maps';
import { loadMap } from '../src/maps/loader';
import { isCircleFree } from '../src/systems/collision';
import { PLAYER } from '../src/config/game';
import { NavGrid, getNavGrid } from '../src/systems/navgrid';
import { findPath } from '../src/systems/pathfinding';
import { mapIdForRound } from '../src/config/rounds';
import { doorBlockage, findDoors } from '../src/maps/doors';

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

  it('every spawn can be reached on foot from the player spawn', () => {
    const nav = getNavGrid(map);
    const from = def.playerSpawn;
    for (const s of [...def.botSpawns, ...def.weaponSpawns, ...def.healthSpawns]) {
      expect(findPath(nav, from.x, from.y, s.x, s.y), `${s.x},${s.y}`).not.toBeNull();
    }
  });

  it('every doorway is wide enough to walk through directly (no furniture in the way)', () => {
    const doors = findDoors(def);
    expect(doors.length).toBeGreaterThanOrEqual(def.rooms.length - 1);
    const grid = new NavGrid(map, 8, R + 1);
    for (const d of doors) {
      expect(doorBlockage(map, d, R, grid), `${d.a} -> ${d.b} at ${Math.round(d.x)},${Math.round(d.y)}`).toBeNull();
    }
  });

  it('every room is entered by at least one path', () => {
    const nav = getNavGrid(map);
    for (const r of def.rooms) {
      // A walkable point near the room centre (furniture can sit on the exact centre).
      const pts = [0.5, 0.3, 0.7].flatMap((fx) => [0.5, 0.3, 0.7].map((fy) => ({ x: r.rect.x + r.rect.w * fx, y: r.rect.y + r.rect.h * fy })));
      const ok = pts.some((p) => isCircleFree(map, p.x, p.y, R) && findPath(nav, def.playerSpawn.x, def.playerSpawn.y, p.x, p.y) !== null);
      expect(ok, r.name).toBe(true);
    }
  });

  it('every spawn is inside a named room', () => {
    for (const s of [def.playerSpawn, ...def.botSpawns, ...def.weaponSpawns, ...def.healthSpawns])
      expect(map.roomAt(s.x, s.y), `${s.x},${s.y}`).not.toBeNull();
  });
});

describe('map rotation', () => {
  it('rotates houses every 3 rounds', () => {
    const ids = MAPS.map((m) => m.id);
    expect(ids.length).toBeGreaterThanOrEqual(2);
    expect([1, 2, 3].map((r) => mapIdForRound(r, ids))).toEqual([ids[0], ids[0], ids[0]]);
    expect([4, 5, 6].map((r) => mapIdForRound(r, ids))).toEqual([ids[1], ids[1], ids[1]]);
    expect(mapIdForRound(7, ids)).toBe(ids[2 % ids.length]);
  });
});
