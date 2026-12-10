import { house1 } from './house1';
import type { MapDef } from './types';

/** Every playable house. Add a new map file and list it here. */
export const MAPS: readonly MapDef[] = [house1];

export function getMapDef(id: string): MapDef {
  return MAPS.find((m) => m.id === id) ?? MAPS[0];
}
