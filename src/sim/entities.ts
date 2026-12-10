/** Plain-data game entities. No Phaser imports. */

export type CharacterKind = 'player' | 'bot' | 'dummy';

export interface Character {
  id: number;
  kind: CharacterKind;
  name: string;
  color: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Knockback velocity, decays over time. */
  kbx: number;
  kby: number;
  facing: number;
  radius: number;
  maxSpeed: number;
  accel: number;
  decel: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  /** Visual walk cycle. */
  walkPhase: number;
  moveFrac: number;
}

export function createCharacter(
  id: number,
  kind: CharacterKind,
  x: number,
  y: number,
  o: { name: string; color: number; radius: number; maxSpeed: number; accel: number; decel: number; maxHp: number },
): Character {
  return {
    id,
    kind,
    name: o.name,
    color: o.color,
    x,
    y,
    vx: 0,
    vy: 0,
    kbx: 0,
    kby: 0,
    facing: 0,
    radius: o.radius,
    maxSpeed: o.maxSpeed,
    accel: o.accel,
    decel: o.decel,
    hp: o.maxHp,
    maxHp: o.maxHp,
    alive: true,
    walkPhase: 0,
    moveFrac: 0,
  };
}
