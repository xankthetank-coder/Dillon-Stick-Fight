import { house1 } from './house1';
import { house2 } from './house2';
import type { MapDef } from './types';

/** Every playable house. Add a new map file and list it here. */
export const MAPS: readonly MapDef[] = [house1, house2];

export function getMapDef(id: string): MapDef {
  return MAPS.find((m) => m.id === id) ?? MAPS[0];
}
