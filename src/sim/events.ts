import type { WeaponId } from '../config/weapons';

/** Things that happened during a tick; the scene turns them into visuals, audio and stats. */
export type GameEvent =
  | { type: 'swing'; id: number; weapon: WeaponId; x: number; y: number; angle: number; arc: number; range: number }
  | { type: 'shot'; id: number; weapon: WeaponId; x: number; y: number; angle: number; shotId: number }
  | {
      type: 'hit';
      targetId: number;
      attackerId: number;
      x: number;
      y: number;
      damage: number;
      weapon: WeaponId;
      angle: number;
      shotId: number;
    }
  | {
      type: 'death';
      id: number;
      killerId: number;
      weapon: WeaponId;
      x: number;
      y: number;
      angle: number;
      force: number;
      explosive: boolean;
      color: number;
    }
  | { type: 'pickup'; id: number; weapon: WeaponId; x: number; y: number }
  | { type: 'empty'; id: number; weapon: WeaponId; x: number; y: number }
  | { type: 'impact'; x: number; y: number; angle: number; surface: 'wall' | 'body' }
  | { type: 'spawn'; id: number; x: number; y: number }
  | { type: 'activate' }
  | { type: 'explosion'; x: number; y: number; radius: number; ownerId: number }
  | { type: 'health'; id: number; x: number; y: number; amount: number }
  | { type: 'countdown'; n: number }
  | { type: 'multiKill'; count: number }
  | { type: 'roundClear' }
  | { type: 'playerDied'; killerId: number; weapon: WeaponId };
