import { hWall, rect, vWall } from './builders';
import type { MapDef } from './types';

/**
 * "Maple Street" — a single-storey family house.
 *
 *  +---------+----------+---------+------------+
 *  | Garage  | Kitchen  | Dining  |  Laundry   |
 *  |         +--D-------+---------+---D--------+
 *  |         D            Hallway              |
 *  +---D-----+---DD-----+--D--+--D-------------+
 *  | Kids    | Living   | Bath| Master         |
 *  |  Room   |  Room    +-----+                |
 *  |         D          D Bed2 D       +-Closet|
 *  +---------+----------+-----+--------+-------+
 */
const D = 88;

export const house1: MapDef = {
  id: 'house1',
  name: 'Maple Street',
  width: 1920,
  height: 1280,
  wallColor: 0x2b2f3a,
  outsideColor: 0x1a2a1a,
  rooms: [
    { name: 'Garage', rect: rect(8, 8, 552, 712), floor: 0x5d6066, floorAlt: 0x55585e, pattern: 'concrete' },
    { name: 'Kitchen', rect: rect(560, 8, 480, 440), floor: 0xd8d2c4, floorAlt: 0xb9b2a2, pattern: 'checker' },
    { name: 'Dining Room', rect: rect(1040, 8, 360, 440), floor: 0x9c6b43, floorAlt: 0x8a5d39, pattern: 'wood' },
    { name: 'Laundry', rect: rect(1400, 8, 512, 440), floor: 0x8fb3c4, floorAlt: 0x7fa2b2, pattern: 'tile' },
    { name: 'Hallway', rect: rect(560, 448, 1352, 128), floor: 0xa98a63, floorAlt: 0x977a56, pattern: 'wood' },
    { name: 'Kids Room', rect: rect(8, 720, 552, 552), floor: 0x7fbf8f, floorAlt: 0x73b183, pattern: 'carpet' },
    { name: 'Living Room', rect: rect(560, 576, 600, 696), floor: 0xb8875a, floorAlt: 0xa5784e, pattern: 'wood' },
    { name: 'Bathroom', rect: rect(1160, 576, 280, 284), floor: 0xe6eef2, floorAlt: 0xc8d6de, pattern: 'tile' },
    { name: 'Guest Bedroom', rect: rect(1160, 860, 280, 412), floor: 0xb59ac8, floorAlt: 0xa98dbd, pattern: 'carpet' },
    { name: 'Master Bedroom', rect: rect(1440, 576, 472, 696), floor: 0x7d90b8, floorAlt: 0x7184ab, pattern: 'carpet', label: { x: 1600, y: 1160 } },
    { name: 'Closet', rect: rect(1760, 1040, 152, 232), floor: 0x6b5a4a, floorAlt: 0x5f5042, pattern: 'stripes' },
  ],
  walls: [
    // Outer walls
    ...hWall(8, 8, 1912),
    ...hWall(1272, 8, 1912),
    ...vWall(8, 8, 1272),
    ...vWall(1912, 8, 1272),
    // Garage | Kitchen / Hallway | Living / Kids
    ...vWall(560, 8, 1272, [
      [220, D],
      [512, D],
      [1150, D],
    ]),
    // Garage | Kids
    ...hWall(720, 8, 560, [[420, D]]),
    // Row A | Hallway
    ...hWall(448, 560, 1912, [
      [800, D],
      [1500, D],
    ]),
    // Kitchen | Dining (wide opening)
    ...vWall(1040, 8, 448, [[225, 150]]),
    // Dining | Laundry
    ...vWall(1400, 8, 448, [[360, D]]),
    // Hallway | Row B
    ...hWall(576, 560, 1912, [
      [860, 120],
      [1300, D],
      [1520, D],
    ]),
    // Living | Bath / Guest
    ...vWall(1160, 576, 1272, [[1070, D]]),
    // Bath | Guest
    ...hWall(860, 1160, 1440),
    // Bath / Guest | Master
    ...vWall(1440, 576, 1272, [[980, D]]),
    // Walk-in closet
    ...vWall(1760, 1040, 1272, [[1200, D]]),
    ...hWall(1040, 1760, 1912),
  ],
  furniture: [
    // Garage
    { kind: 'car', rect: rect(110, 120, 160, 300), blocksVision: true, color: 0x3d6fb6 },
    { kind: 'workbench', rect: rect(420, 20, 120, 50), blocksVision: false },
    { kind: 'shelf', rect: rect(20, 540, 40, 160), blocksVision: true },
    { kind: 'shelf', rect: rect(130, 664, 140, 40), blocksVision: true }, // west of the kids room doorway, not in front of it
    { kind: 'crate', rect: rect(380, 420, 60, 60), blocksVision: false },
    // Kitchen
    { kind: 'counter', rect: rect(580, 20, 300, 44), blocksVision: false },
    { kind: 'stove', rect: rect(880, 20, 64, 44), blocksVision: false },
    { kind: 'fridge', rect: rect(960, 20, 64, 64), blocksVision: true },
    { kind: 'table', rect: rect(700, 200, 170, 80), blocksVision: false },
    // Dining
    { kind: 'table', rect: rect(1120, 150, 190, 110), blocksVision: false, color: 0x6e4528 },
    { kind: 'cabinet', rect: rect(1300, 20, 84, 40), blocksVision: true },
    { kind: 'plant', rect: rect(1056, 384, 40, 40), blocksVision: false },
    // Laundry
    { kind: 'washer', rect: rect(1420, 20, 60, 60), blocksVision: false },
    { kind: 'washer', rect: rect(1490, 20, 60, 60), blocksVision: false },
    { kind: 'shelf', rect: rect(1690, 110, 40, 210), blocksVision: true },
    { kind: 'shelf', rect: rect(1800, 20, 96, 40), blocksVision: true },
    { kind: 'crate', rect: rect(1560, 300, 56, 56), blocksVision: false },
    // Hallway
    { kind: 'bookcase', rect: rect(1866, 462, 36, 100), blocksVision: true },
    { kind: 'plant', rect: rect(1110, 466, 36, 36), blocksVision: false },
    // Kids room
    { kind: 'bed', rect: rect(30, 750, 110, 190), blocksVision: false, color: 0x4f7fd6 },
    { kind: 'wardrobe', rect: rect(160, 736, 110, 50), blocksVision: true }, // beside the bed, clear of the garage doorway
    { kind: 'bookcase', rect: rect(20, 1050, 40, 140), blocksVision: true },
    { kind: 'desk', rect: rect(280, 1200, 140, 56), blocksVision: false },
    { kind: 'crate', rect: rect(250, 900, 50, 50), blocksVision: false },
    // Living room
    { kind: 'couch', rect: rect(680, 880, 230, 70), blocksVision: false, color: 0x7a4a6b },
    { kind: 'table', rect: rect(730, 990, 130, 60), blocksVision: false },
    { kind: 'tv', rect: rect(700, 1230, 190, 30), blocksVision: false },
    { kind: 'chair', rect: rect(990, 800, 70, 70), blocksVision: false, color: 0x7a4a6b },
    { kind: 'bookcase', rect: rect(576, 620, 40, 160), blocksVision: true },
    { kind: 'bookcase', rect: rect(970, 1060, 44, 170), blocksVision: true },
    // Bathroom
    { kind: 'tub', rect: rect(1360, 590, 68, 170), blocksVision: false },
    { kind: 'toilet', rect: rect(1176, 790, 44, 56), blocksVision: false },
    { kind: 'cabinet', rect: rect(1176, 592, 60, 40), blocksVision: true },
    { kind: 'sink', rect: rect(1176, 650, 36, 56), blocksVision: false }, // west wall, clear of the hallway door
    // Guest bedroom
    { kind: 'bed', rect: rect(1250, 1110, 150, 150), blocksVision: false, color: 0xb05050 },
    { kind: 'wardrobe', rect: rect(1176, 876, 96, 44), blocksVision: true },
    { kind: 'desk', rect: rect(1330, 876, 96, 50), blocksVision: false },
    // Master bedroom
    { kind: 'bed', rect: rect(1590, 720, 190, 210), blocksVision: false, color: 0xe0d6c0 },
    { kind: 'wardrobe', rect: rect(1800, 592, 96, 56), blocksVision: true },
    { kind: 'dresser', rect: rect(1460, 1200, 110, 50), blocksVision: false },
    { kind: 'plant', rect: rect(1456, 594, 40, 40), blocksVision: false },
    // Closet
    { kind: 'shelf', rect: rect(1784, 1056, 112, 32), blocksVision: true },
  ],
  playerSpawn: { x: 860, y: 760 },
  botSpawns: [
    { x: 300, y: 300 },
    { x: 440, y: 560 },
    { x: 700, y: 360 },
    { x: 1200, y: 330 },
    { x: 1640, y: 220 },
    { x: 1780, y: 520 },
    { x: 300, y: 820 },
    { x: 180, y: 1180 },
    { x: 1060, y: 1180 },
    { x: 1300, y: 990 },
    { x: 1700, y: 1050 },
    { x: 1830, y: 760 },
  ],
  weaponSpawns: [
    { x: 760, y: 120, tiers: [1] },
    { x: 990, y: 360, tiers: [1, 2] },
    { x: 470, y: 300, tiers: [1, 2, 3] },
    { x: 80, y: 650, tiers: [2, 3] },
    { x: 200, y: 1000, tiers: [1, 2] },
    { x: 800, y: 680, tiers: [1, 2] },
    { x: 620, y: 1220, tiers: [2, 3] },
    { x: 1210, y: 360, tiers: [1, 2] },
    { x: 1860, y: 380, tiers: [3, 4] },
    { x: 1280, y: 700, tiers: [2, 3] },
    { x: 1360, y: 1000, tiers: [1, 2, 3] },
    { x: 1560, y: 1100, tiers: [2, 3] },
    { x: 1840, y: 1200, tiers: [3, 4] },
    { x: 1800, y: 520, tiers: [2, 3, 4] },
  ],
  healthSpawns: [
    { x: 640, y: 380 },
    { x: 1240, y: 820 },
    { x: 1700, y: 1000 },
    { x: 480, y: 1100 },
    { x: 300, y: 520 },
  ],
};
