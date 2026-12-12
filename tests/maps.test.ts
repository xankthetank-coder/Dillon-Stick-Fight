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

  // A fine 4px grid: on an 8px grid a gap narrower than the body could slip between cell centres and pass.
  // Doorways must take a body twice the player's radius, so walking through never needs lining up.
  it('every doorway is wide enough to walk through directly with room to spare (no furniture in the way)', () => {
    const doors = findDoors(def);
    expect(doors.length).toBeGreaterThanOrEqual(def.rooms.length - 1);
    const roomy = R * 2;
    const grid = new NavGrid(map, 4, roomy + 1);
    for (const d of doors) {
      expect(d.width, `${d.a} -> ${d.b} width`).toBeGreaterThanOrEqual(84);
      // Roomy path through (double-size body), and a straight walk through the middle with the real body + 4px.
      expect(doorBlockage(map, d, roomy, grid, { straightRadius: R + 4 }), `${d.a} -> ${d.b} at ${Math.round(d.x)},${Math.round(d.y)}`).toBeNull();
    }
  });

  it('every room and spawn is reachable with half a body of clearance to spare (no tight squeezes)', () => {
    const g = new NavGrid(map, 4, R * 1.5);
    const start = g.nearestWalkable(def.playerSpawn.x, def.playerSpawn.y, 6);
    expect(start).not.toBeNull();
    // Flood fill (A* has an expansion cap that a 4px grid can hit on a long route).
    const seen = new Uint8Array(g.cols * g.rows);
    const [c0, r0] = g.cellOf(start!.x, start!.y);
    const stack = [g.index(c0, r0)];
    seen[stack[0]] = 1;
    while (stack.length) {
      const i = stack.pop()!;
      const c = i % g.cols;
      const r = (i - c) / g.cols;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = g.index(c + dc, r + dr);
        if (g.isWalkableCell(c + dc, r + dr) && !seen[n]) {
          seen[n] = 1;
          stack.push(n);
        }
      }
    }
    const reached = (x: number, y: number) => {
      const [c, r] = g.cellOf(x, y);
      return seen[g.index(c, r)] === 1;
    };
    const fr = [0.5, 0.3, 0.7, 0.2, 0.8];
    for (const room of def.rooms) {
      const ok = fr.some((fx) =>
        fr.some((fy) => {
          const x = room.rect.x + room.rect.w * fx;
          const y = room.rect.y + room.rect.h * fy;
          return map.roomAt(x, y) === room && reached(x, y);
        }),
      );
      expect(ok, room.name).toBe(true);
    }
    for (const s of [...def.botSpawns, ...def.weaponSpawns, ...def.healthSpawns]) {
      const p = g.nearestWalkable(s.x, s.y, 3);
      expect(p !== null && reached(p.x, p.y), `${s.x},${s.y}`).toBe(true);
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
