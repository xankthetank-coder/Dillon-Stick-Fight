import { describe, expect, it } from 'vitest';
import { loadMap } from '../src/maps/loader';
import type { MapDef } from '../src/maps/types';
import { isCircleFree, moveCircle, resolveCircle } from '../src/systems/collision';

const box: MapDef = {
  id: 't',
  name: 't',
  width: 400,
  height: 400,
  wallColor: 0,
  outsideColor: 0,
  rooms: [],
  walls: [{ x: 190, y: 0, w: 20, h: 400 }],
  furniture: [{ kind: 'table', rect: { x: 40, y: 40, w: 40, h: 40 }, blocksVision: false }],
  playerSpawn: { x: 100, y: 200 },
  botSpawns: [],
  weaponSpawns: [],
  healthSpawns: [],
};

describe('collision', () => {
  const map = loadMap(box);

  it('stops a circle at a wall', () => {
    const p = { x: 100, y: 200 };
    moveCircle(map, p, 200, 0, 10);
    expect(p.x).toBeLessThanOrEqual(180 + 1e-6);
    expect(p.x).toBeGreaterThan(170);
  });

  it('does not tunnel through a thin wall with a huge step', () => {
    const p = { x: 100, y: 200 };
    moveCircle(map, p, 5000, 0, 10);
    expect(p.x).toBeLessThan(190);
  });

  it('pushes a circle out of furniture', () => {
    const p = { x: 60, y: 60 };
    resolveCircle(map, p, 10);
    expect(isCircleFree(map, p.x, p.y, 10 - 1e-6)).toBe(true);
  });

  it('slides along walls', () => {
    const p = { x: 175, y: 200 };
    moveCircle(map, p, 20, 20, 10);
    expect(p.x).toBeLessThanOrEqual(180 + 1e-6);
    expect(p.y).toBeCloseTo(220, 0);
  });

  it('keeps circles inside the map', () => {
    const p = { x: 20, y: 300 };
    moveCircle(map, p, -100, 500, 10);
    expect(p.x).toBeGreaterThanOrEqual(10);
    expect(p.y).toBeLessThanOrEqual(390);
  });
});
