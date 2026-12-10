import type { Vec2 } from '../sim/vec';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type FloorPattern = 'wood' | 'tile' | 'carpet' | 'concrete' | 'checker' | 'plain' | 'stripes';

export interface RoomDef {
  name: string;
  rect: Rect;
  floor: number;
  floorAlt: number;
  pattern: FloorPattern;
  /** Optional label position; defaults to the room centre. */
  label?: Vec2;
}

export type FurnitureKind =
  | 'fridge'
  | 'shelf'
  | 'wardrobe'
  | 'bookcase'
  | 'car'
  | 'cabinet'
  | 'counter'
  | 'stove'
  | 'table'
  | 'bed'
  | 'couch'
  | 'chair'
  | 'tub'
  | 'toilet'
  | 'sink'
  | 'desk'
  | 'dresser'
  | 'tv'
  | 'washer'
  | 'workbench'
  | 'plant'
  | 'crate'
  | 'hedge'
  | 'rack'
  | 'bench';

export interface FurnitureDef {
  kind: FurnitureKind;
  rect: Rect;
  /** Tall furniture blocks sight and projectiles; low furniture only blocks movement. */
  blocksVision: boolean;
  color?: number;
}

export interface WeaponSpawnDef {
  x: number;
  y: number;
  /** Weapon tiers this spot may hold. Riskier spots allow higher tiers. */
  tiers: number[];
}

/** Raw data for one house. Adding a house = adding one file that exports a MapDef. */
export interface MapDef {
  id: string;
  name: string;
  width: number;
  height: number;
  wallColor: number;
  outsideColor: number;
  rooms: RoomDef[];
  walls: Rect[];
  furniture: FurnitureDef[];
  playerSpawn: Vec2;
  botSpawns: Vec2[];
  weaponSpawns: WeaponSpawnDef[];
  healthSpawns: Vec2[];
}
