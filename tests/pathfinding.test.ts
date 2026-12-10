import { describe, expect, it } from 'vitest';
import { MAPS } from '../src/maps';
import { loadMap } from '../src/maps/loader';
import { NavGrid } from '../src/systems/navgrid';
import { findPath } from '../src/systems/pathfinding';
import { testMap } from './helpers/testMap';

describe('nav grid + A*', () => {
  it('walks straight across an open room in one smoothed step', () => {
    const grid = new NavGrid(testMap());
    const path = findPath(grid, 100, 100, 900, 900);
    expect(path).not.toBeNull();
    expect(path!.length).toBe(1);
    expect(path![0]).toEqual({ x: 900, y: 900 });
  });

  it('routes through the doorway of a divided room', () => {
    const grid = new NavGrid(testMap({ divider: true }));
    const path = findPath(grid, 300, 100, 900, 100)!;
    expect(path).not.toBeNull();
    // Some waypoint must pass the door gap (y 460-540) near the wall at x=600.
    const viaDoor = path.some((p) => Math.abs(p.x - 600) < 60 && p.y > 440 && p.y < 560);
    expect(viaDoor).toBe(true);
    // Every leg is walkable.
    let prev = { x: 300, y: 100 };
    for (const p of path) {
      expect(grid.lineWalkable(prev.x, prev.y, p.x, p.y)).toBe(true);
      prev = p;
    }
  });

  it('marks wall cells unwalkable', () => {
    const grid = new NavGrid(testMap({ divider: true }));
    expect(grid.isWalkableAt(600, 200)).toBe(false);
    expect(grid.isWalkableAt(600, 500)).toBe(true);
  });

  it('every bot spawn on every map can reach the player spawn', () => {
    for (const def of MAPS) {
      const map = loadMap(def);
      const grid = new NavGrid(map);
      for (const s of [...def.botSpawns, ...def.weaponSpawns, ...def.healthSpawns]) {
        const path = findPath(grid, s.x, s.y, def.playerSpawn.x, def.playerSpawn.y);
        expect(path, `${def.id} ${s.x},${s.y}`).not.toBeNull();
      }
    }
  });
});
