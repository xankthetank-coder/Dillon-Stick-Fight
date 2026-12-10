import { PLAYER } from '../config/game';
import type { GameMap } from '../maps/loader';
import { createCharacter, type Character } from './entities';
import { stepMovement } from './movement';
import { rotateToward } from './vec';

/** Abstract per-tick command for the player (built from InputFrame by the scene). */
export interface PlayerCommand {
  moveX: number;
  moveY: number;
  /** Desired facing, or null to keep the current one. */
  aimAngle: number | null;
  aimDistance: number;
  attack: boolean;
  swap: boolean;
}

export interface WorldOptions {
  map: GameMap;
}

/** The whole simulation for one round. Pure logic: the scene renders it. */
export class World {
  readonly map: GameMap;
  readonly chars: Character[] = [];
  readonly player: Character;
  time = 0;
  private nextId = 1;

  constructor(opts: WorldOptions) {
    this.map = opts.map;
    const sp = this.map.def.playerSpawn;
    this.player = createCharacter(this.nextId++, 'player', sp.x, sp.y, {
      name: 'You',
      color: PLAYER.color,
      radius: PLAYER.radius,
      maxSpeed: PLAYER.maxSpeed,
      accel: PLAYER.acceleration,
      decel: PLAYER.deceleration,
      maxHp: PLAYER.maxHp,
    });
    this.chars.push(this.player);
  }

  update(dt: number, cmd: PlayerCommand) {
    this.time += dt;
    const p = this.player;
    if (p.alive) {
      if (cmd.aimAngle !== null) p.facing = rotateToward(p.facing, cmd.aimAngle, 28 * dt);
      stepMovement(p, cmd.moveX, cmd.moveY, dt, this.map);
    }
  }
}
