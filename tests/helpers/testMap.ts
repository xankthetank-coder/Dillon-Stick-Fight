import { loadMap } from '../../src/maps/loader';
import type { MapDef } from '../../src/maps/types';

/** A simple 1000x1000 room with an optional divider wall at x=600 (door gap y 460-540). */
export function testMapDef(opts: { divider?: boolean } = {}): MapDef {
  const walls = opts.divider
    ? [
        { x: 592, y: 0, w: 16, h: 460 },
        { x: 592, y: 540, w: 16, h: 460 },
      ]
    : [];
  return {
    id: 'test',
    name: 'Test',
    width: 1000,
    height: 1000,
    wallColor: 0,
    outsideColor: 0,
    rooms: [{ name: 'Room', rect: { x: 0, y: 0, w: 1000, h: 1000 }, floor: 0, floorAlt: 0, pattern: 'plain' }],
    walls,
    furniture: [],
    playerSpawn: { x: 300, y: 300 },
    botSpawns: [
      { x: 800, y: 800 },
      { x: 800, y: 200 },
      { x: 200, y: 800 },
    ],
    weaponSpawns: [],
    healthSpawns: [],
  };
}

export function testMap(opts: { divider?: boolean } = {}) {
  return loadMap(testMapDef(opts));
}
