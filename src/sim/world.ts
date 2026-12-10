import { PHYSICS, PLAYER } from '../config/game';
import { weaponDef, type WeaponId } from '../config/weapons';
import type { GameMap } from '../maps/loader';
import { computeVision, pointInVision, type VisionShape } from '../systems/visibility';
import { currentWeapon, updateAttack } from './attacks';
import { createCharacter, type Character, type CharacterOptions, type Projectile, type WeaponInstance } from './entities';
import type { GameEvent } from './events';
import { stepMovement } from './movement';
import { PickupManager } from './pickups';
import type { Pool } from './pool';
import { createProjectilePool, updateProjectiles } from './projectiles';
import { Rng } from './rng';
import { rotateToward } from './vec';
import { resolveCircle } from '../systems/collision';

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
  seed?: number;
  /** Weapon the player starts with (round carry-over). */
  playerWeapon?: WeaponInstance | null;
  /** Spawn training dummies (testing). */
  dummies?: number;
}

export interface NoiseEvent {
  x: number;
  y: number;
  radius: number;
  sourceId: number;
  time: number;
}

/** The whole simulation for one round. Pure logic: the scene renders it. */
export class World {
  readonly map: GameMap;
  readonly chars: Character[] = [];
  readonly player: Character;
  readonly rng: Rng;
  readonly pickups: PickupManager;
  readonly projectiles: Pool<Projectile>;
  events: GameEvent[] = [];
  /** Recent noises (debug display + AI hearing). */
  noises: NoiseEvent[] = [];
  time = 0;
  /** What the player can see this tick (cone + awareness circle). */
  vision: VisionShape;
  godMode = false;
  attacksEnabled = true;
  /** Relative spawn weight per weapon tier (index = tier). */
  tierWeights: number[] = [0, 6, 3, 1.2, 0.4];
  nextShotId = 1;
  private nextId = 1;

  constructor(opts: WorldOptions) {
    this.map = opts.map;
    this.rng = new Rng(opts.seed);
    this.projectiles = createProjectilePool();
    this.pickups = new PickupManager(this);
    const sp = this.map.def.playerSpawn;
    this.player = this.addCharacter('player', sp.x, sp.y, {
      name: 'You',
      color: PLAYER.color,
      radius: PLAYER.radius,
      maxSpeed: PLAYER.maxSpeed,
      accel: PLAYER.acceleration,
      decel: PLAYER.deceleration,
      maxHp: PLAYER.maxHp,
    });
    this.player.facing = -Math.PI / 2;
    if (opts.playerWeapon) this.player.weapon = { ...opts.playerWeapon };
    this.pickups.initWeaponSpawns();
    for (let i = 0; i < (opts.dummies ?? 0); i++) this.addDummy(sp.x - 120 + i * 120, sp.y + 150);
    this.vision = computeVision(sp.x, sp.y, this.player.facing, this.map.segmentIndex);
  }

  addCharacter(kind: Character['kind'], x: number, y: number, o: CharacterOptions): Character {
    const c = createCharacter(this.nextId++, kind, x, y, o);
    this.chars.push(c);
    return c;
  }

  addDummy(x: number, y: number): Character {
    const d = this.addCharacter('dummy', x, y, {
      name: 'Dummy',
      color: 0xc8a165,
      radius: PLAYER.radius,
      maxSpeed: 0,
      accel: 0,
      decel: 3000,
      maxHp: 100,
    });
    d.facing = Math.PI / 2;
    resolveCircle(this.map, d, d.radius);
    d.spawnX = d.x;
    d.spawnY = d.y;
    return d;
  }

  charById(id: number): Character | null {
    for (const c of this.chars) if (c.id === id) return c;
    return null;
  }

  emit(e: GameEvent) {
    this.events.push(e);
  }

  /** Returns and clears the events produced since the last call. */
  drainEvents(): GameEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  makeNoise(x: number, y: number, radius: number, sourceId: number) {
    if (radius <= 0) return;
    this.noises.push({ x, y, radius, sourceId, time: this.time });
  }

  // ---- hooks for round rules / AI (overridden by later systems) ----
  onDamage(_target: Character, _attacker: Character | null, _amount: number, _weapon: WeaponId) {}
  onKill(_victim: Character, _killer: Character | null, _weapon: WeaponId) {}
  onPickup(_c: Character) {}
  updateGrenade(p: Projectile, _dt: number) {
    p.active = false;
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

  /** The weapon the player could swap to right now (only when already armed). */
  playerSwapCandidate() {
    if (!this.player.alive || !this.player.weapon) return null;
    return this.pickups.weaponUnder(this.player);
  }

  update(dt: number, cmd: PlayerCommand) {
    this.time += dt;
    const p = this.player;
    if (p.alive) {
      if (cmd.aimAngle !== null) p.facing = rotateToward(p.facing, cmd.aimAngle, 28 * dt);
      p.aimDistance = cmd.aimDistance;
      const def = currentWeapon(p);
      stepMovement(p, cmd.moveX, cmd.moveY, dt, this.map, def.moveSpeedMul ?? 1);
      if (cmd.swap && p.weapon) this.pickups.swap(p);
      updateAttack(this, p, cmd.attack, dt);
    }
    this.updateOthers(dt);
    this.separate();
    updateProjectiles(this, dt);
    this.pickups.update(dt);
    for (const c of this.chars) {
      if (c.alive) this.pickups.tryAutoPickup(c);
      c.hitFlash = Math.max(0, c.hitFlash - dt * 6);
    }
    this.updateRespawns(dt);
    this.noises = this.noises.filter((n) => this.time - n.time < 0.6);
    this.vision = computeVision(p.x, p.y, p.facing, this.map.segmentIndex);
  }

  /** Non-player characters (dummies now, bots later). */
  protected updateOthers(dt: number) {
    for (const c of this.chars) {
      if (c.kind !== 'dummy' || !c.alive) continue;
      stepMovement(c, 0, 0, dt, this.map);
    }
  }

  protected updateRespawns(dt: number) {
    for (const c of this.chars) {
      if (c.alive || c.kind !== 'dummy') continue;
      c.respawnTimer += dt;
      if (c.respawnTimer >= 2) this.respawn(c, c.spawnX, c.spawnY);
    }
  }

  respawn(c: Character, x: number, y: number) {
    c.alive = true;
    c.hp = c.maxHp;
    c.x = x;
    c.y = y;
    c.vx = c.vy = c.kbx = c.kby = 0;
    c.respawnTimer = 0;
    c.hitFlash = 0;
    c.burnTime = 0;
    c.swingTimer = 0;
    c.attackCooldown = 0.3;
    this.emit({ type: 'spawn', id: c.id, x, y });
  }

  /** Soft push-apart so characters don't overlap. */
  private separate() {
    const cs = this.chars;
    for (let i = 0; i < cs.length; i++) {
      const a = cs[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < cs.length; j++) {
        const b = cs[j];
        if (!b.alive) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.radius + b.radius;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min) continue;
        const d = Math.sqrt(d2) || 0.01;
        const push = (min - d) * PHYSICS.separationStrength;
        const nx = d2 > 0 ? dx / d : 1;
        const ny = d2 > 0 ? dy / d : 0;
        const aw = a.maxSpeed === 0 ? 0 : b.maxSpeed === 0 ? 1 : 0.5;
        const bw = 1 - aw;
        a.x -= nx * push * aw * 2;
        a.y -= ny * push * aw * 2;
        b.x += nx * push * bw * 2;
        b.y += ny * push * bw * 2;
        resolveCircle(this.map, a, a.radius, 1);
        resolveCircle(this.map, b, b.radius, 1);
      }
    }
  }

  weaponName(id: WeaponId) {
    return weaponDef(id).name;
  }
}
