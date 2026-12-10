import { PLAYER } from '../config/game';
import type { GameMap } from '../maps/loader';
import { createCharacter, type Character } from './entities';
import { stepMovement } from './movement';
import { rotateToward } from './vec';
import { computeVision, pointInVision, type VisionShape } from '../systems/visibility';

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
  /** What the player can see this tick (cone + awareness circle). */
  vision: VisionShape;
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
    this.vision = computeVision(sp.x, sp.y, 0, this.map.segmentIndex);
  }

  /** True when any part of a circle at (x,y) is inside the player's visible region. */
  isVisibleToPlayer(x: number, y: number, r = 0): boolean {
    const v = this.vision;
    if (pointInVision(v, x, y)) return true;
    if (r <= 0) return false;
    // Also test the two edge points perpendicular to the line of sight, so half-hidden bodies show.
    const dx = x - v.originX;
    const dy = y - v.originY;
    const d = Math.hypot(dx, dy) || 1;
    const nx = (-dy / d) * r * 0.8;
    const ny = (dx / d) * r * 0.8;
    return pointInVision(v, x + nx, y + ny) || pointInVision(v, x - nx, y - ny);
  }

  update(dt: number, cmd: PlayerCommand) {
    this.time += dt;
    const p = this.player;
    if (p.alive) {
      if (cmd.aimAngle !== null) p.facing = rotateToward(p.facing, cmd.aimAngle, 28 * dt);
      stepMovement(p, cmd.moveX, cmd.moveY, dt, this.map);
    }
    this.vision = computeVision(p.x, p.y, p.facing, this.map.segmentIndex);
  }
}
