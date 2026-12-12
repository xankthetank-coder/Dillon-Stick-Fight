import { hWall, rect, vWall } from './builders';
import type { MapDef } from './types';

/**
 * "Birch Lane" — a bigger house built around an open-air courtyard. The courtyard is the risky middle
 * (long sightlines, best loot); the library's bookcase aisles are for sneaking.
 *
 *  +----------+-------------+--------+-----------+
 *  | Workshop |   Kitchen   |  Den   |  Office   |
 *  |          +--D----------+---D----+-----D-----+
 *  |          D       Courtyard      D           |
 *  +---D------+   (hedges, patio)    | Library   |
 *  | Gym      D                      D (aisles)  |
 *  +------D---+-----DD--------DD-----+------D----+
 *  | Bunk     D      Great Room      D Sunroom   |
 *  +----------+----------------------+-----------+
 */
const D = 88;

export const house2: MapDef = {
  id: 'house2',
  name: 'Birch Lane',
  width: 2000,
  height: 1360,
  wallColor: 0x33302c,
  outsideColor: 0x1d261a,
  rooms: [
    { name: 'Workshop', rect: rect(8, 8, 512, 560), floor: 0x66625b, floorAlt: 0x5c5851, pattern: 'concrete' },
    { name: 'Kitchen', rect: rect(520, 8, 560, 412), floor: 0xe2dccd, floorAlt: 0x9fb6c9, pattern: 'checker' },
    { name: 'Den', rect: rect(1080, 8, 400, 412), floor: 0x9a5b4f, floorAlt: 0x8d5247, pattern: 'carpet' },
    { name: 'Office', rect: rect(1480, 8, 512, 412), floor: 0x8a6a4a, floorAlt: 0x7c5f42, pattern: 'wood' },
    { name: 'Courtyard', rect: rect(520, 420, 960, 440), floor: 0x5f8f4e, floorAlt: 0x588746, pattern: 'stripes' },
    { name: 'Gym', rect: rect(8, 568, 512, 384), floor: 0x3e4552, floorAlt: 0x363c48, pattern: 'tile' },
    { name: 'Library', rect: rect(1480, 420, 512, 532), floor: 0x6b4a35, floorAlt: 0x5f412e, pattern: 'wood' },
    { name: 'Bunk Room', rect: rect(8, 952, 512, 400), floor: 0x6f9fc0, floorAlt: 0x6493b3, pattern: 'carpet' },
    { name: 'Great Room', rect: rect(520, 860, 960, 492), floor: 0xc49a6c, floorAlt: 0xb38b5f, pattern: 'wood' },
    { name: 'Sunroom', rect: rect(1480, 952, 512, 400), floor: 0xeee2c4, floorAlt: 0xd9cba8, pattern: 'tile' },
  ],
  walls: [
    // Outer walls
    ...hWall(8, 8, 1992),
    ...hWall(1352, 8, 1992),
    ...vWall(8, 8, 1352),
    ...vWall(1992, 8, 1352),
    // West wing | middle
    ...vWall(520, 8, 1352, [
      [200, D],
      [490, D],
      [720, D],
      [1150, D],
    ]),
    // Middle | east wing
    ...vWall(1480, 8, 1352, [
      [210, D],
      [640, D],
      [1100, D],
    ]),
    // Top row | courtyard / library
    ...hWall(420, 520, 1992, [
      [700, D],
      [1280, 110],
      [1740, D],
    ]),
    // Kitchen | Den
    ...vWall(1080, 8, 420, [[300, 100]]),
    // Workshop | Gym, Gym | Bunk
    ...hWall(568, 8, 520, [[300, D]]),
    ...hWall(952, 8, 520, [[410, D]]), // between the gym crate and the rack, clear of the bunk beds
    // Courtyard | Great Room (two wide patio doors)
    ...hWall(860, 520, 1480, [
      [760, 120],
      [1240, 120],
    ]),
    // Library | Sunroom
    ...hWall(952, 1480, 1992, [[1860, D]]),
  ],
  furniture: [
    // Workshop
    { kind: 'car', rect: rect(70, 230, 150, 280), blocksVision: true, color: 0xb6453d },
    { kind: 'workbench', rect: rect(300, 24, 200, 50), blocksVision: false },
    { kind: 'shelf', rect: rect(24, 24, 160, 40), blocksVision: true },
    { kind: 'shelf', rect: rect(460, 262, 40, 160), blocksVision: true }, // below the kitchen doorway
    { kind: 'crate', rect: rect(330, 380, 56, 56), blocksVision: false },
    { kind: 'crate', rect: rect(390, 400, 50, 50), blocksVision: false },
    // Kitchen
    { kind: 'counter', rect: rect(540, 24, 320, 44), blocksVision: false },
    { kind: 'stove', rect: rect(860, 24, 64, 44), blocksVision: false },
    { kind: 'fridge', rect: rect(1000, 24, 64, 64), blocksVision: true },
    { kind: 'counter', rect: rect(700, 200, 220, 70), blocksVision: false },
    { kind: 'cabinet', rect: rect(540, 300, 44, 100), blocksVision: true },
    // Den
    { kind: 'couch', rect: rect(1150, 210, 220, 70), blocksVision: false, color: 0x3d5a7a },
    { kind: 'tv', rect: rect(1170, 24, 180, 30), blocksVision: false },
    { kind: 'chair', rect: rect(1390, 60, 66, 66), blocksVision: false, color: 0x3d5a7a }, // clear of the office doorway
    { kind: 'bookcase', rect: rect(1096, 24, 40, 150), blocksVision: true },
    // Office
    { kind: 'desk', rect: rect(1600, 150, 160, 70), blocksVision: false },
    { kind: 'chair', rect: rect(1650, 230, 50, 50), blocksVision: false },
    { kind: 'bookcase', rect: rect(1940, 40, 40, 200), blocksVision: true },
    { kind: 'cabinet', rect: rect(1500, 24, 90, 44), blocksVision: true },
    { kind: 'plant', rect: rect(1500, 360, 40, 40), blocksVision: false },
    // Courtyard: tall hedges break up the long sightlines, low patio furniture in the middle
    { kind: 'hedge', rect: rect(640, 520, 140, 36), blocksVision: true },
    { kind: 'hedge', rect: rect(1220, 520, 140, 36), blocksVision: true },
    { kind: 'hedge', rect: rect(640, 730, 140, 36), blocksVision: true },
    { kind: 'hedge', rect: rect(1220, 730, 140, 36), blocksVision: true },
    { kind: 'table', rect: rect(930, 600, 140, 80), blocksVision: false, color: 0xd0d0c8 },
    { kind: 'chair', rect: rect(880, 615, 44, 44), blocksVision: false, color: 0xd0d0c8 },
    { kind: 'chair', rect: rect(1076, 615, 44, 44), blocksVision: false, color: 0xd0d0c8 },
    { kind: 'plant', rect: rect(860, 436, 44, 44), blocksVision: false }, // clear of the workshop doorway
    { kind: 'plant', rect: rect(1416, 796, 44, 44), blocksVision: false },
    // Gym
    { kind: 'bench', rect: rect(100, 660, 180, 44), blocksVision: false },
    { kind: 'bench', rect: rect(100, 800, 180, 44), blocksVision: false, color: 0x1f3f8a },
    { kind: 'rack', rect: rect(460, 776, 40, 160), blocksVision: true }, // below the courtyard doorway
    { kind: 'crate', rect: rect(300, 880, 56, 56), blocksVision: false },
    // Library: bookcase aisles
    { kind: 'bookcase', rect: rect(1560, 470, 40, 190), blocksVision: true },
    { kind: 'bookcase', rect: rect(1680, 470, 40, 190), blocksVision: true },
    { kind: 'bookcase', rect: rect(1800, 470, 40, 190), blocksVision: true },
    { kind: 'bookcase', rect: rect(1560, 740, 40, 160), blocksVision: true },
    { kind: 'bookcase', rect: rect(1680, 740, 40, 160), blocksVision: true },
    { kind: 'bookcase', rect: rect(1800, 740, 40, 160), blocksVision: true },
    { kind: 'chair', rect: rect(1910, 680, 60, 60), blocksVision: false, color: 0x6b2f2f },
    // Bunk room
    { kind: 'bed', rect: rect(30, 980, 100, 180), blocksVision: false, color: 0xd6a04f },
    { kind: 'bed', rect: rect(170, 980, 100, 180), blocksVision: false, color: 0x4fa0d6 },
    { kind: 'bed', rect: rect(30, 1150, 180, 100), blocksVision: false, color: 0x8fd64f },
    { kind: 'wardrobe', rect: rect(456, 1220, 50, 100), blocksVision: true },
    { kind: 'dresser', rect: rect(320, 1290, 120, 44), blocksVision: false },
    // Great room
    { kind: 'couch', rect: rect(700, 1080, 240, 70), blocksVision: false, color: 0x5a6e3d },
    { kind: 'couch', rect: rect(1060, 1080, 70, 200), blocksVision: false, color: 0x5a6e3d },
    { kind: 'table', rect: rect(760, 1180, 140, 60), blocksVision: false },
    { kind: 'tv', rect: rect(720, 1310, 200, 28), blocksVision: false },
    { kind: 'bookcase', rect: rect(540, 900, 40, 160), blocksVision: true },
    { kind: 'bookcase', rect: rect(1400, 1150, 44, 170), blocksVision: true },
    { kind: 'cabinet', rect: rect(940, 876, 120, 44), blocksVision: true }, // between the two patio doors
    { kind: 'plant', rect: rect(1420, 880, 40, 40), blocksVision: false },
    // Sunroom
    { kind: 'plant', rect: rect(1500, 1290, 44, 44), blocksVision: false },
    { kind: 'plant', rect: rect(1930, 1290, 44, 44), blocksVision: false },
    { kind: 'plant', rect: rect(1930, 970, 44, 44), blocksVision: false },
    { kind: 'table', rect: rect(1680, 1120, 120, 120), blocksVision: false, color: 0xf0f0f0 },
    { kind: 'chair', rect: rect(1620, 1150, 50, 50), blocksVision: false },
    { kind: 'chair', rect: rect(1810, 1150, 50, 50), blocksVision: false },
    { kind: 'cabinet', rect: rect(1580, 968, 120, 44), blocksVision: true }, // clear of the great room doorway
  ],
  playerSpawn: { x: 1000, y: 1000 },
  botSpawns: [
    { x: 260, y: 140 },
    { x: 250, y: 460 },
    { x: 640, y: 140 },
    { x: 1250, y: 330 },
    { x: 1780, y: 300 },
    { x: 1620, y: 700 },
    { x: 1900, y: 860 },
    { x: 300, y: 740 },
    { x: 360, y: 1150 },
    { x: 1620, y: 1050 },
    { x: 1880, y: 1220 },
    { x: 620, y: 1250 },
  ],
  weaponSpawns: [
    { x: 760, y: 130, tiers: [1] },
    { x: 960, y: 330, tiers: [1, 2] },
    { x: 1400, y: 300, tiers: [1, 2] },
    { x: 1850, y: 330, tiers: [2, 3] },
    { x: 400, y: 250, tiers: [2, 3] },
    { x: 1000, y: 560, tiers: [3, 4] },
    { x: 1000, y: 780, tiers: [2, 3] },
    { x: 1740, y: 700, tiers: [2, 3, 4] },
    { x: 1940, y: 480, tiers: [3, 4] },
    { x: 200, y: 900, tiers: [1, 2] },
    { x: 440, y: 1080, tiers: [1, 2, 3] },
    { x: 620, y: 960, tiers: [1, 2] },
    { x: 1300, y: 1250, tiers: [2, 3] },
    { x: 1900, y: 1060, tiers: [2, 3] },
  ],
  healthSpawns: [
    { x: 580, y: 800 },
    { x: 1420, y: 480 },
    { x: 120, y: 520 },
    { x: 1560, y: 1300 },
    { x: 260, y: 1300 },
  ],
};
