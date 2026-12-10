import { RectIndex, SegmentIndex, rectToSegments, type Segment } from '../systems/geometry';
import type { FurnitureKind, MapDef, Rect, RoomDef } from './types';

export interface Obstacle {
  rect: Rect;
  blocksVision: boolean;
  kind: 'wall' | FurnitureKind;
  color?: number;
}

/** A map ready for play: derived geometry and spatial indexes are cached once. */
export interface GameMap {
  def: MapDef;
  width: number;
  height: number;
  /** Everything that blocks movement (walls + all furniture). */
  obstacles: Obstacle[];
  obstacleIndex: RectIndex<Obstacle>;
  /** Edges of walls and tall furniture: they block sight, projectiles, blasts and flames. */
  visionSegments: Segment[];
  segmentIndex: SegmentIndex;
  roomAt(x: number, y: number): RoomDef | null;
}

export function loadMap(def: MapDef): GameMap {
  const obstacles: Obstacle[] = [
    ...def.walls.map((rect) => ({ rect, blocksVision: true, kind: 'wall' as const })),
    ...def.furniture.map((f) => ({ rect: f.rect, blocksVision: f.blocksVision, kind: f.kind, color: f.color })),
  ];
  const visionSegments: Segment[] = [];
  for (const o of obstacles) if (o.blocksVision) visionSegments.push(...rectToSegments(o.rect));
  // Map bounds also stop rays.
  visionSegments.push(...rectToSegments({ x: 0, y: 0, w: def.width, h: def.height }));

  const rooms = def.rooms;
  return {
    def,
    width: def.width,
    height: def.height,
    obstacles,
    obstacleIndex: new RectIndex(obstacles, def.width, def.height),
    visionSegments,
    segmentIndex: new SegmentIndex(visionSegments, def.width, def.height),
    roomAt(x, y) {
      // Later rooms take priority (e.g. a closet inside a bedroom).
      for (let i = rooms.length - 1; i >= 0; i--) {
        const r = rooms[i].rect;
        if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return rooms[i];
      }
      return null;
    },
  };
}
