import { getDifficulty, type Difficulty } from '../config/difficulty';
import { ROUNDS } from '../config/rounds';
import { SPAWNABLE_WEAPONS, WEAPONS, type WeaponId } from '../config/weapons';
import type { GameMap } from '../maps/loader';
import type { Character, WeaponInstance } from './entities';
import { makeWeapon } from './pickups';
import { World } from './world';

export type RoundPhase = 'passive' | 'countdown' | 'fight' | 'cleared' | 'dead';

export interface RoundSummary {
  round: number;
  kills: number;
  killTarget: number;
  /** Seconds from FIGHT! to the final kill. */
  time: number;
  damageTaken: number;
  damageDealt: number;
  /** Weapon held at the end of the round (null = fists). */
  weapon: WeaponInstance | null;
  /** Weapon with the most kills this round. */
  topWeapon: WeaponId | null;
}

/** Round rules: phases, kill target (player kills only), multi-kills, clear/defeat. */
export class RoundRules {
  phase: RoundPhase = 'fight';
  countdown = 0;
  playerKills = 0;
  fightTime = 0;
  damageTaken = 0;
  damageDealt = 0;
  killsByWeapon: Partial<Record<WeaponId, number>> = {};
  private recentKills: number[] = [];
  private lastCount = 0;

  constructor(
    readonly world: World,
    readonly difficulty: Difficulty,
  ) {}

  get round() {
    return this.difficulty.round;
  }

  get killTarget() {
    return this.difficulty.killTarget;
  }

  start() {
    const w = this.world;
    w.botsActive = false;
    if (this.round === 1) {
      // Round 1: everyone is unarmed and the bots are passive until the player grabs a weapon.
      this.phase = 'passive';
      w.activateOnPlayerPickup = true;
    } else {
      this.phase = 'countdown';
      this.countdown = ROUNDS.countdownSeconds;
      this.lastCount = ROUNDS.countdownSeconds + 1;
      w.attacksEnabled = false;
      w.activateOnPlayerPickup = false;
    }
  }

  update(dt: number) {
    const w = this.world;
    if (this.phase === 'countdown') {
      this.countdown -= dt;
      const n = Math.ceil(this.countdown);
      if (n < this.lastCount && n > 0) {
        this.lastCount = n;
        w.emit({ type: 'countdown', n });
      }
      if (this.countdown <= 0) {
        w.attacksEnabled = true;
        w.activateBots();
        this.phase = 'fight';
      }
    } else if (this.phase === 'passive') {
      if (w.botsActive) this.phase = 'fight';
    } else if (this.phase === 'fight') {
      this.fightTime += dt;
    }
  }

  onDamage(target: Character, attacker: Character | null, amount: number) {
    if (this.phase === 'cleared' || this.phase === 'dead') return;
    if (target === this.world.player) this.damageTaken += amount;
    else if (attacker === this.world.player) this.damageDealt += amount;
  }

  onKill(victim: Character, killer: Character | null, weapon: WeaponId) {
    const w = this.world;
    if (this.phase === 'cleared' || this.phase === 'dead') return;
    if (victim === w.player) {
      this.phase = 'dead';
      w.emit({ type: 'playerDied', killerId: killer ? killer.id : -1, weapon });
      return;
    }
    if (killer !== w.player) return;
    this.playerKills++;
    this.killsByWeapon[weapon] = (this.killsByWeapon[weapon] ?? 0) + 1;
    this.recentKills = this.recentKills.filter((t) => w.time - t <= ROUNDS.multiKillWindow);
    this.recentKills.push(w.time);
    if (this.recentKills.length >= 2) w.emit({ type: 'multiKill', count: this.recentKills.length });
    if (this.playerKills >= this.killTarget) {
      this.phase = 'cleared';
      w.playerInvulnerable = true;
      w.emit({ type: 'roundClear' });
    }
  }

  summary(): RoundSummary {
    let top: WeaponId | null = null;
    let best = 0;
    for (const [id, n] of Object.entries(this.killsByWeapon) as Array<[WeaponId, number]>) {
      if (n > best) {
        best = n;
        top = id;
      }
    }
    const p = this.world.player;
    return {
      round: this.round,
      kills: this.playerKills,
      killTarget: this.killTarget,
      time: this.fightTime,
      damageTaken: Math.round(this.damageTaken),
      damageDealt: Math.round(this.damageDealt),
      weapon: p.weapon ? { ...p.weapon } : null,
      topWeapon: top,
    };
  }
}

/** A bot's starting weapon for this round's difficulty (or null). */
export function rollBotStartingWeapon(world: World, d: Difficulty): WeaponInstance | null {
  if (d.startingWeaponTier <= 0 || !world.rng.chance(d.startingWeaponChance)) return null;
  const tier = world.rng.chance(0.6) ? d.startingWeaponTier : world.rng.int(1, d.startingWeaponTier);
  const options = SPAWNABLE_WEAPONS.filter((id) => WEAPONS[id].tier === tier);
  const pool = options.length ? options : SPAWNABLE_WEAPONS.filter((id) => WEAPONS[id].tier <= tier);
  return pool.length ? makeWeapon(world.rng.pick(pool)) : null;
}

/** Builds the world for a round: difficulty, bots, carried weapon, rules. */
export function createRoundWorld(map: GameMap, round: number, carry: WeaponInstance | null, seed?: number) {
  const difficulty = getDifficulty(round);
  let weapon: WeaponInstance | null = null;
  if (carry) weapon = ROUNDS.refillCarriedWeapon ? makeWeapon(carry.id) : { ...carry };
  const world = new World({ map, seed, playerWeapon: weapon, tierWeights: difficulty.tierWeights });
  world.botStartingWeapon = () => rollBotStartingWeapon(world, difficulty);
  for (let i = 0; i < difficulty.botCount; i++) {
    world.addBot(i, difficulty.botHpMul, difficulty.skill, true, rollBotStartingWeapon(world, difficulty));
  }
  const rules = new RoundRules(world, difficulty);
  world.rules = rules;
  rules.start();
  return { world, rules, difficulty };
}
