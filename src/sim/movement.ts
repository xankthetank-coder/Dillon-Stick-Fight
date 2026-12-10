import { PHYSICS } from '../config/game';
import type { GameMap } from '../maps/loader';
import { moveCircle } from '../systems/collision';
import type { Character } from './entities';

/**
 * Accelerates a character toward the desired move vector (length <= 1), applies knockback,
 * and moves it with collision. `speedMul` scales the top speed (e.g. chainsaw slows you).
 */
export function stepMovement(c: Character, moveX: number, moveY: number, dt: number, map: GameMap, speedMul = 1) {
  const ml = Math.hypot(moveX, moveY);
  if (ml > 1) {
    moveX /= ml;
    moveY /= ml;
  }
  const tvx = moveX * c.maxSpeed * speedMul;
  const tvy = moveY * c.maxSpeed * speedMul;
  const dvx = tvx - c.vx;
  const dvy = tvy - c.vy;
  const dl = Math.hypot(dvx, dvy);
  const rate = (ml > 0.01 ? c.accel : c.decel) * dt;
  if (dl <= rate) {
    c.vx = tvx;
    c.vy = tvy;
  } else {
    c.vx += (dvx / dl) * rate;
    c.vy += (dvy / dl) * rate;
  }
  const decay = Math.exp(-PHYSICS.knockbackDecay * dt);
  const dx = (c.vx + c.kbx) * dt;
  const dy = (c.vy + c.kby) * dt;
  c.kbx *= decay;
  c.kby *= decay;
  if (Math.abs(c.kbx) < 1) c.kbx = 0;
  if (Math.abs(c.kby) < 1) c.kby = 0;
  const ox = c.x;
  const oy = c.y;
  moveCircle(map, c, dx, dy, c.radius);
  const moved = Math.hypot(c.x - ox, c.y - oy);
  // If a wall stopped us, bleed off the velocity into it so we don't "stick".
  if (dt > 0 && moved < Math.hypot(dx, dy) * 0.5) {
    c.vx *= 0.6;
    c.vy *= 0.6;
  }
  c.walkPhase += moved * 0.16;
  const speed = dt > 0 ? moved / dt : 0;
  c.moveFrac = Math.min(1, speed / Math.max(1, c.maxSpeed));
}
