/**
 * Bot brains: a small state machine driven by perception (same line-of-sight rules as the player),
 * hearing (noise events), and A* navigation. No Phaser.
 */
import { AI, VISION } from '../config/game';
import { WEAPONS, weaponDef } from '../config/weapons';
import { currentWeapon } from '../sim/attacks';
import type { Character, Pickup } from '../sim/entities';
import { angleDiff, degToRad, rotateToward, type Vec2 } from '../sim/vec';
import type { World } from '../sim/world';
import { lineBlocked, lineHitFraction } from './geometry';
import { findPath } from './pathfinding';
import { canSeePoint } from './visibility';

export type BotState = 'passive' | 'wander' | 'seekWeapon' | 'seekHealth' | 'investigate' | 'chase' | 'attack' | 'retreat';

export interface BotSkill {
  reactionMs: number;
  aimErrorDeg: number;
  /** Chance to flank when starting a chase. */
  flankChance: number;
  /** Retreat below this HP fraction (0 = never). */
  retreatHpFrac: number;
  /** Look for health kits when hurt. */
  seekHealth: boolean;
  /** Knows every weapon/health spawn without seeing it. */
  mapKnowledge: boolean;
  turnSpeed: number;
}

export const DEFAULT_SKILL: BotSkill = {
  reactionMs: 500,
  aimErrorDeg: 10,
  flankChance: 0.25,
  retreatHpFrac: 0,
  seekHealth: false,
  mapKnowledge: false,
  turnSpeed: AI.turnSpeed,
};

export interface BotBrain {
  state: BotState;
  stateTime: number;
  passive: boolean;
  skill: BotSkill;
  perceiveTimer: number;
  /** Currently visible target (or -1) and the remembered one. */
  visibleTargetId: number;
  targetId: number;
  lastSeen: number;
  lastKnown: Vec2 | null;
  reaction: number;
  aimOffset: number;
  knownPickups: Set<number>;
  investigatePos: Vec2 | null;
  investigateUntil: number;
  lastNoiseTime: number;
  goal: Vec2 | null;
  path: Vec2[] | null;
  pathIdx: number;
  repathTimer: number;
  wanderGoal: Vec2 | null;
  seekPickupId: number;
  flankPoint: Vec2 | null;
  retreatPoint: Vec2 | null;
  retreatUntil: number;
  strafeDir: number;
  strafeTimer: number;
  stuckTimer: number;
  stuckRef: Vec2;
  nudge: Vec2 | null;
  nudgeTimer: number;
  lookAround: number;
}

export function createBrain(skill: BotSkill, passive: boolean, rand: () => number): BotBrain {
  return {
    state: passive ? 'passive' : 'wander',
    stateTime: 0,
    passive,
    skill,
    perceiveTimer: rand() * AI.perceiveInterval,
    visibleTargetId: -1,
    targetId: -1,
    lastSeen: -99,
    lastKnown: null,
    reaction: 0,
    aimOffset: 0,
    knownPickups: new Set(),
    investigatePos: null,
    investigateUntil: 0,
    lastNoiseTime: -1,
    goal: null,
    path: null,
    pathIdx: 0,
    repathTimer: 0,
    wanderGoal: null,
    seekPickupId: -1,
    flankPoint: null,
    retreatPoint: null,
    retreatUntil: 0,
    strafeDir: 1,
    strafeTimer: 0,
    stuckTimer: 0,
    stuckRef: { x: 0, y: 0 },
    nudge: null,
    nudgeTimer: 0,
    lookAround: 0,
  };
}

/** Clears memory after a respawn. */
export function resetBrain(b: BotBrain) {
  b.state = b.passive ? 'passive' : 'wander';
  b.stateTime = 0;
  b.visibleTargetId = -1;
  b.targetId = -1;
  b.lastKnown = null;
  b.investigatePos = null;
  b.investigateUntil = 0;
  b.path = null;
  b.goal = null;
  b.wanderGoal = null;
  b.seekPickupId = -1;
  b.flankPoint = null;
  b.retreatPoint = null;
}

export interface BotOutput {
  moveX: number;
  moveY: number;
  speedMul: number;
  attack: boolean;
}

const OUT: BotOutput = { moveX: 0, moveY: 0, speedMul: 1, attack: false };

function weaponScore(id: string | null, ammoFrac: number): number {
  if (!id) return 0;
  const def = WEAPONS[id as keyof typeof WEAPONS];
  return def.tier * 10 + (ammoFrac < AI.lowAmmoFrac ? -8 : 0);
}

function ammoFrac(c: Character): number {
  if (!c.weapon) return 1;
  const max = weaponDef(c.weapon.id).maxAmmo;
  return max ? c.weapon.ammo / max : 1;
}

/** Called when a bot is hurt: it turns toward the attacker and investigates. */
export function brainOnDamaged(world: World, b: BotBrain, attacker: Character | null) {
  if (!attacker || b.passive) return;
  b.investigatePos = { x: attacker.x, y: attacker.y };
  b.investigateUntil = world.time + AI.investigateDuration;
  b.lookAround = 0;
}

/** Bots in round 1 wake up together: they race to the nearest weapons. */
export function brainActivate(world: World, b: BotBrain) {
  b.passive = false;
  b.state = 'seekWeapon';
  for (const p of world.pickups.items) if (p.active && p.kind === 'weapon') b.knownPickups.add(p.id);
}

function perceive(world: World, bot: Character, b: BotBrain) {
  const idx = world.map.segmentIndex;
  b.visibleTargetId = -1;
  if (!b.passive) {
    let best: Character | null = null;
    let bestScore = Infinity;
    for (const c of world.chars) {
      if (c === bot || !c.alive || c.kind === 'dummy') continue;
      if (!canSeePoint(idx, bot.x, bot.y, bot.facing, c.x, c.y)) continue;
      const d = Math.hypot(c.x - bot.x, c.y - bot.y) * (c.kind === 'player' ? 0.8 : 1);
      if (d < bestScore) {
        bestScore = d;
        best = c;
      }
    }
    if (best) {
      if (b.targetId !== best.id || world.time - b.lastSeen > 1.2) {
        b.reaction = b.skill.reactionMs / 1000;
        b.aimOffset = (Math.random() * 2 - 1) * degToRad(b.skill.aimErrorDeg);
        if (Math.random() < b.skill.flankChance && bestScore > 200) {
          const ang = Math.atan2(bot.y - best.y, bot.x - best.x) + (Math.random() < 0.5 ? 1.2 : -1.2);
          const fp = world.nav.nearestWalkable(best.x + Math.cos(ang) * AI.flankDistance, best.y + Math.sin(ang) * AI.flankDistance);
          b.flankPoint = fp;
        } else b.flankPoint = null;
      }
      b.targetId = best.id;
      b.visibleTargetId = best.id;
      b.lastSeen = world.time;
      b.lastKnown = { x: best.x, y: best.y };
    }
  }
  // Remember weapons/health kits we can see (or everything, with map knowledge).
  for (const p of world.pickups.items) {
    if (!p.active || b.knownPickups.has(p.id)) continue;
    if (
      b.skill.mapKnowledge ||
      Math.hypot(p.x - bot.x, p.y - bot.y) < VISION.awarenessRadius + 20 ||
      canSeePoint(idx, bot.x, bot.y, bot.facing, p.x, p.y)
    )
      b.knownPickups.add(p.id);
  }
}

function hear(world: World, bot: Character, b: BotBrain) {
  if (b.passive) return;
  for (const n of world.noises) {
    if (n.time <= b.lastNoiseTime || n.sourceId === bot.id) continue;
    const d = Math.hypot(n.x - bot.x, n.y - bot.y);
    if (d > n.radius) continue;
    b.lastNoiseTime = n.time;
    if (b.visibleTargetId >= 0) continue;
    const e = AI.hearingError;
    b.investigatePos = { x: n.x + (Math.random() - 0.5) * e * 2, y: n.y + (Math.random() - 0.5) * e * 2 };
    b.investigateUntil = world.time + AI.investigateDuration;
    b.lookAround = 0;
  }
}

function nearestKnown(world: World, bot: Character, b: BotBrain, kind: 'weapon' | 'health', maxDist: number, better: boolean): Pickup | null {
  let best: Pickup | null = null;
  let bestD = maxDist;
  const curScore = weaponScore(bot.weapon ? bot.weapon.id : null, ammoFrac(bot));
  for (const p of world.pickups.items) {
    if (!p.active || p.kind !== kind || !b.knownPickups.has(p.id)) continue;
    if (kind === 'weapon' && better && p.weapon) {
      const def = weaponDef(p.weapon.id);
      const pf = def.maxAmmo ? p.weapon.ammo / def.maxAmmo : 1;
      if (weaponScore(p.weapon.id, pf) <= curScore) continue;
    }
    const d = Math.hypot(p.x - bot.x, p.y - bot.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function setState(b: BotBrain, s: BotState) {
  if (b.state !== s) {
    b.state = s;
    b.stateTime = 0;
  }
}

function decide(world: World, bot: Character, b: BotBrain): Character | null {
  const target = b.visibleTargetId >= 0 ? world.charById(b.visibleTargetId) : null;
  if (b.passive) {
    setState(b, 'passive');
    return null;
  }
  const hpFrac = bot.hp / bot.maxHp;
  const hurt = b.skill.retreatHpFrac > 0 && hpFrac < b.skill.retreatHpFrac;
  if (b.state === 'retreat' && world.time < b.retreatUntil && hurt) return target;
  if (hurt && b.skill.seekHealth) {
    const hk = nearestKnown(world, bot, b, 'health', 1400, false);
    if (hk) {
      b.seekPickupId = hk.id;
      setState(b, 'seekHealth');
      return target;
    }
  }
  if (hurt && target) {
    const rp = pickRetreatPoint(world, bot, target);
    if (rp) {
      b.retreatPoint = rp;
      b.retreatUntil = world.time + AI.retreatDuration;
      b.path = null;
      setState(b, 'retreat');
      return target;
    }
  }
  if (target) {
    const d = Math.hypot(target.x - bot.x, target.y - bot.y);
    if (!bot.weapon) {
      const w = nearestKnown(world, bot, b, 'weapon', Math.min(350, d * 0.9), true);
      if (w) {
        b.seekPickupId = w.id;
        setState(b, 'seekWeapon');
        return target;
      }
    }
    const def = currentWeapon(bot);
    const engage = def.type === 'melee' ? 260 : def.range * 0.85;
    setState(b, d <= engage && !b.flankPoint ? 'attack' : 'chase');
    return target;
  }
  if (b.targetId >= 0 && b.lastKnown && world.time - b.lastSeen < AI.targetMemory) {
    setState(b, 'chase');
    return null;
  }
  if (b.investigatePos && world.time < b.investigateUntil) {
    setState(b, 'investigate');
    return null;
  }
  const w = nearestKnown(world, bot, b, 'weapon', AI.weaponSearchRadius, true);
  if (w) {
    b.seekPickupId = w.id;
    setState(b, 'seekWeapon');
    return null;
  }
  if (b.skill.seekHealth && hpFrac < 0.7) {
    const hk = nearestKnown(world, bot, b, 'health', 1000, false);
    if (hk) {
      b.seekPickupId = hk.id;
      setState(b, 'seekHealth');
      return null;
    }
  }
  setState(b, 'wander');
  return null;
}

function pickRetreatPoint(world: World, bot: Character, threat: Character): Vec2 | null {
  let best: Vec2 | null = null;
  let bestScore = -Infinity;
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 140 + Math.random() * (AI.retreatSearchRadius - 140);
    const p = world.nav.nearestWalkable(bot.x + Math.cos(a) * r, bot.y + Math.sin(a) * r, 4);
    if (!p) continue;
    const hidden = lineBlocked(world.map.segmentIndex, threat.x, threat.y, p.x, p.y);
    const score = Math.hypot(p.x - threat.x, p.y - threat.y) + (hidden ? 400 : 0) - Math.hypot(p.x - bot.x, p.y - bot.y) * 0.3;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

/** Steers along an A* path toward `goal`, writing the move vector into OUT. Returns distance to goal. */
function navigate(world: World, bot: Character, b: BotBrain, goal: Vec2, dt: number): number {
  const dGoal = Math.hypot(goal.x - bot.x, goal.y - bot.y);
  b.repathTimer -= dt;
  const goalMoved = !b.goal || Math.hypot(goal.x - b.goal.x, goal.y - b.goal.y) > 40;
  const needPath = !b.path || b.pathIdx >= b.path.length || goalMoved || b.repathTimer <= 0;
  if (needPath) {
    if (world.nav.lineWalkable(bot.x, bot.y, goal.x, goal.y)) {
      b.path = [goal];
      b.pathIdx = 0;
      b.goal = { x: goal.x, y: goal.y };
      b.repathTimer = AI.repathInterval * 0.5;
    } else if (world.pathBudget > 0) {
      world.pathBudget--;
      b.path = findPath(world.nav, bot.x, bot.y, goal.x, goal.y);
      b.pathIdx = 0;
      b.goal = { x: goal.x, y: goal.y };
      b.repathTimer = AI.repathInterval + Math.random() * 0.4;
    }
  }
  if (b.nudge && b.nudgeTimer > 0) {
    b.nudgeTimer -= dt;
    OUT.moveX = b.nudge.x;
    OUT.moveY = b.nudge.y;
    return dGoal;
  }
  if (!b.path || b.pathIdx >= b.path.length) return dGoal;
  let wp = b.path[b.pathIdx];
  while (Math.hypot(wp.x - bot.x, wp.y - bot.y) < 12 && b.pathIdx < b.path.length - 1) wp = b.path[++b.pathIdx];
  const dx = wp.x - bot.x;
  const dy = wp.y - bot.y;
  const d = Math.hypot(dx, dy);
  if (d > 4) {
    OUT.moveX = dx / d;
    OUT.moveY = dy / d;
  } else if (b.pathIdx >= b.path.length - 1) b.pathIdx = b.path.length;
  return dGoal;
}

function grenadeThreat(world: World, bot: Character): Vec2 | null {
  const R = (weaponDef('grenadeLauncher').grenade?.blastRadius ?? 130) + 30;
  let fx = 0;
  let fy = 0;
  for (const p of world.projectiles.items) {
    if (!p.active || p.kind !== 'grenade') continue;
    const dx = bot.x - p.x;
    const dy = bot.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > R) continue;
    if (lineBlocked(world.map.segmentIndex, p.x, p.y, bot.x, bot.y)) continue;
    fx += dx / (d || 1);
    fy += dy / (d || 1);
  }
  const l = Math.hypot(fx, fy);
  return l > 0 ? { x: fx / l, y: fy / l } : null;
}

/** One tick of AI for a bot: perception, decision, steering and the attack trigger. */
export function updateBot(world: World, bot: Character, b: BotBrain, dt: number): BotOutput {
  OUT.moveX = OUT.moveY = 0;
  OUT.speedMul = 1;
  OUT.attack = false;
  b.stateTime += dt;
  b.perceiveTimer -= dt;
  if (b.perceiveTimer <= 0) {
    b.perceiveTimer += AI.perceiveInterval;
    perceive(world, bot, b);
  } else if (b.visibleTargetId >= 0) {
    // Keep tracking a visible target between perception ticks.
    const t = world.charById(b.visibleTargetId);
    if (!t || !t.alive) b.visibleTargetId = -1;
    else b.lastKnown = { x: t.x, y: t.y };
  }
  hear(world, bot, b);
  if (b.targetId >= 0) {
    const t = world.charById(b.targetId);
    if (!t || !t.alive) {
      b.targetId = -1;
      b.visibleTargetId = -1;
      b.lastKnown = null;
    }
  }
  const target = decide(world, bot, b);
  if (target) b.reaction -= dt;

  const def = currentWeapon(bot);
  let faceAngle: number | null = null;

  switch (b.state) {
    case 'passive':
    case 'wander': {
      if (!b.wanderGoal || Math.hypot(b.wanderGoal.x - bot.x, b.wanderGoal.y - bot.y) < 30 || b.stateTime > 12) {
        for (let i = 0; i < 6; i++) {
          const p = world.nav.randomWalkable(() => world.rng.next());
          b.wanderGoal = p;
          if (Math.hypot(p.x - bot.x, p.y - bot.y) > 300) break;
        }
        b.stateTime = 0;
      }
      if (b.wanderGoal) navigate(world, bot, b, b.wanderGoal, dt);
      OUT.speedMul = b.state === 'passive' ? AI.passiveSpeedMul : AI.wanderSpeedMul;
      break;
    }
    case 'seekWeapon':
    case 'seekHealth': {
      const p = world.pickups.items.find((it) => it.id === b.seekPickupId);
      if (!p || !p.active) {
        if (p) b.knownPickups.delete(p.id);
        b.seekPickupId = -1;
        setState(b, 'wander');
        break;
      }
      const d = navigate(world, bot, b, p, dt);
      if (d < 18 && p.kind === 'weapon' && bot.weapon) world.pickups.swap(bot);
      break;
    }
    case 'investigate': {
      const pos = b.investigatePos;
      if (!pos) break;
      const d = navigate(world, bot, b, pos, dt);
      if (d < 40) {
        b.lookAround += dt;
        faceAngle = bot.facing + 2.5 * dt * 3;
        if (b.lookAround > 1.6) {
          b.investigatePos = null;
          b.investigateUntil = 0;
        }
      } else faceAngle = Math.atan2(pos.y - bot.y, pos.x - bot.x);
      break;
    }
    case 'chase': {
      let goal = b.lastKnown;
      if (b.flankPoint) {
        if (Math.hypot(b.flankPoint.x - bot.x, b.flankPoint.y - bot.y) < 40 || b.stateTime > 5) b.flankPoint = null;
        else goal = b.flankPoint;
      }
      if (!goal) break;
      const d = navigate(world, bot, b, goal, dt);
      if (!target && d < 30 && goal === b.lastKnown) {
        // Lost them: look around here.
        b.investigatePos = { x: goal.x, y: goal.y };
        b.investigateUntil = world.time + 2;
        b.targetId = -1;
        b.lastKnown = null;
      }
      if (target) faceAngle = Math.atan2(target.y - bot.y, target.x - bot.x);
      break;
    }
    case 'attack': {
      if (!target) break;
      const dx = target.x - bot.x;
      const dy = target.y - bot.y;
      const d = Math.hypot(dx, dy);
      const toward = { x: dx / (d || 1), y: dy / (d || 1) };
      const direct = world.nav.lineWalkable(bot.x, bot.y, target.x, target.y);
      if (def.type === 'melee') {
        const reach = def.range + target.radius + bot.radius * 0.3;
        if (d > reach * 0.8) {
          if (direct) {
            OUT.moveX = toward.x;
            OUT.moveY = toward.y;
          } else navigate(world, bot, b, target, dt);
        }
      } else {
        const pref = def.preferredRange;
        b.strafeTimer -= dt;
        if (b.strafeTimer <= 0) {
          b.strafeDir = Math.random() < 0.5 ? -1 : 1;
          b.strafeTimer = 0.6 + Math.random() * 1.0;
        }
        let mx = -toward.y * b.strafeDir * 0.7;
        let my = toward.x * b.strafeDir * 0.7;
        if (d > pref * AI.rangeBandMax) {
          if (direct) {
            mx += toward.x;
            my += toward.y;
          } else {
            navigate(world, bot, b, target, dt);
            mx = OUT.moveX;
            my = OUT.moveY;
          }
        } else if (d < pref * AI.rangeBandMin) {
          mx -= toward.x;
          my -= toward.y;
        }
        // Don't strafe into walls.
        const ahead = { x: bot.x + mx * 30, y: bot.y + my * 30 };
        if (!world.nav.isWalkableAt(ahead.x, ahead.y)) {
          b.strafeDir *= -1;
          mx = -toward.y * b.strafeDir * 0.5;
          my = toward.x * b.strafeDir * 0.5;
        }
        OUT.moveX = mx;
        OUT.moveY = my;
      }
      const desired = Math.atan2(dy, dx) + b.aimOffset;
      faceAngle = desired;
      bot.aimDistance = d;
      if (b.reaction <= 0) {
        const off = Math.abs(angleDiff(bot.facing, desired));
        const clear = !lineBlocked(world.map.segmentIndex, bot.x, bot.y, target.x, target.y);
        if (def.type === 'melee') {
          OUT.attack = d <= def.range + target.radius + bot.radius * 0.5 && off < degToRad(def.arcDeg ?? 90) * 0.4;
        } else if (def.flame) {
          OUT.attack = d < def.range * 0.9 && off < 0.3 && clear;
        } else if (def.grenade) {
          // Never lob a grenade that would land inside our own blast radius.
          const safe = def.grenade.blastRadius + 35;
          const ax = bot.x + Math.cos(bot.facing) * d;
          const ay = bot.y + Math.sin(bot.facing) * d;
          const wallDist = lineHitFraction(world.map.segmentIndex, bot.x, bot.y, ax, ay) * d;
          OUT.attack = off < 0.15 && d > safe && wallDist > safe;
        } else {
          OUT.attack = off < 0.12 && clear;
        }
        // Re-roll the aim error after each shot.
        if (OUT.attack && bot.attackCooldown <= 0) b.aimOffset = (Math.random() * 2 - 1) * degToRad(b.skill.aimErrorDeg);
      }
      break;
    }
    case 'retreat': {
      if (!b.retreatPoint) break;
      const d = navigate(world, bot, b, b.retreatPoint, dt);
      if (d < 30) b.retreatUntil = 0;
      break;
    }
  }

  // Get out of the blast radius of any live grenade (bots avoid their own grenades too).
  const flee = grenadeThreat(world, bot);
  if (flee) {
    OUT.moveX = flee.x;
    OUT.moveY = flee.y;
    OUT.speedMul = 1;
  }

  // Facing: target/point of interest, else the movement direction.
  if (faceAngle === null && (OUT.moveX !== 0 || OUT.moveY !== 0)) faceAngle = Math.atan2(OUT.moveY, OUT.moveX);
  if (faceAngle !== null) bot.facing = rotateToward(bot.facing, faceAngle, b.skill.turnSpeed * dt);

  // Stuck detection: wanted to move but barely did.
  const wantsMove = OUT.moveX !== 0 || OUT.moveY !== 0;
  b.stuckTimer += dt;
  if (b.stuckTimer > 1) {
    const moved = Math.hypot(bot.x - b.stuckRef.x, bot.y - b.stuckRef.y);
    if (wantsMove && moved < 12) {
      b.path = null;
      const a = Math.random() * Math.PI * 2;
      b.nudge = { x: Math.cos(a), y: Math.sin(a) };
      b.nudgeTimer = 0.3;
      if (b.state === 'wander' || b.state === 'passive') b.wanderGoal = null;
    }
    b.stuckTimer = 0;
    b.stuckRef.x = bot.x;
    b.stuckRef.y = bot.y;
  }
  return OUT;
}
