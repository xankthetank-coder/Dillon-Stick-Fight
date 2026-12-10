import { AUDIO } from '../config/game';
import { weaponDef, type WeaponId } from '../config/weapons';
import type { Character } from '../sim/entities';
import type { GameEvent } from '../sim/events';
import type { World } from '../sim/world';
import { audio } from './engine';
import { playUi, SFX, startLoop, type Loop, type SfxId } from './sfx';
import { spatialize } from './spatial';

const SHOT_SOUND: Partial<Record<WeaponId, SfxId>> = {
  pistol: 'pistol',
  smg: 'smg',
  shotgun: 'shotgun',
  nailgun: 'nailgun',
  crossbow: 'crossbow',
  grenadeLauncher: 'launch',
};
const BLADES = new Set<WeaponId>(['knife', 'machete', 'axe', 'chainsaw']);

/** Turns world events and per-frame state into positioned sounds. One per Game scene. */
export class GameAudio {
  private stepDist = new Map<number, number>();
  private lastPos = new Map<number, { x: number; y: number }>();
  private loops = new Map<string, Loop>();

  constructor(private world: World) {}

  private at(id: SfxId, x: number, y: number, gain = 1, group?: string): void {
    const e = audio();
    if (!e.ready) return;
    const p = this.world.player;
    const s = spatialize(p.x, p.y, x, y);
    if (s.gain * gain < 0.01) return;
    if (group && !e.allow(`${group}:${id}`, group)) return;
    e.play((out, t) => SFX[id](e, out, t), s.gain * gain, s.pan);
  }

  handle(ev: GameEvent) {
    const w = this.world;
    const isPlayer = (id: number) => id === w.player.id;
    switch (ev.type) {
      case 'swing': {
        const def = weaponDef(ev.weapon);
        this.at(def.hold === 'heavy' || def.damage >= 30 ? 'swingHeavy' : 'swing', ev.x, ev.y, isPlayer(ev.id) ? 0.8 : 0.7, 'swing');
        break;
      }
      case 'shot': {
        const id = SHOT_SOUND[ev.weapon];
        if (id) this.at(id, ev.x, ev.y, isPlayer(ev.id) ? 0.75 : 0.9, 'shot');
        break;
      }
      case 'hit': {
        if (ev.weapon === 'flamethrower') {
          this.at('sizzle', ev.x, ev.y, 0.8, 'burn');
          break;
        }
        const id: SfxId = ev.weapon === 'pan' ? 'hitPan' : BLADES.has(ev.weapon) ? 'hitBlade' : 'hitFlesh';
        const loud = isPlayer(ev.attackerId) || isPlayer(ev.targetId) ? 1 : 0.75;
        this.at(id, ev.x, ev.y, loud, 'hit');
        break;
      }
      case 'impact':
        if (ev.surface === 'wall') this.at('impactWall', ev.x, ev.y, 0.7, 'impact');
        break;
      case 'explosion':
        this.at('explosion', ev.x, ev.y, 1);
        break;
      case 'pickup':
        this.at('pickup', ev.x, ev.y, isPlayer(ev.id) ? 0.9 : 0.6);
        break;
      case 'health':
        this.at('health', ev.x, ev.y, isPlayer(ev.id) ? 0.9 : 0.5);
        break;
      case 'empty':
        if (isPlayer(ev.id)) this.at('empty', ev.x, ev.y, 0.8);
        break;
      case 'death':
        if (isPlayer(ev.id)) playUi(audio(), 'playerDeath', 0.9);
        else this.at('death', ev.x, ev.y, 0.85);
        break;
      case 'countdown':
        playUi(audio(), 'countdown', 0.8);
        break;
      case 'activate':
        playUi(audio(), 'fight', 0.85);
        break;
      case 'multiKill':
        playUi(audio(), 'multiKill', 0.8);
        break;
      default:
        break;
    }
  }

  /** Footsteps and weapon loops. Call once per frame after the world update. */
  update() {
    const w = this.world;
    const p = w.player;
    const e = audio();
    if (!e.ready) return;
    const firing: Array<{ c: Character; kind: 'chainsaw' | 'flame'; d: number }> = [];
    for (const c of w.chars) {
      if (!c.alive) {
        this.lastPos.delete(c.id);
        continue;
      }
      // Footsteps from distance walked.
      const last = this.lastPos.get(c.id);
      this.lastPos.set(c.id, { x: c.x, y: c.y });
      if (last) {
        const moved = Math.hypot(c.x - last.x, c.y - last.y);
        if (moved > 0 && moved < 40) {
          const acc = (this.stepDist.get(c.id) ?? 0) + moved;
          if (acc >= AUDIO.footstepStride) {
            this.stepDist.set(c.id, 0);
            const d = Math.hypot(c.x - p.x, c.y - p.y);
            if (c === p) this.at('footstep', c.x, c.y, 0.35);
            else if (d < AUDIO.botFootstepRange) this.at('footstep', c.x, c.y, 0.5 * (1 - d / AUDIO.botFootstepRange) + 0.15, 'footstep');
          } else this.stepDist.set(c.id, acc);
        }
      }
      const wid = c.weapon?.id;
      if (c.firing && (wid === 'chainsaw' || wid === 'flamethrower')) {
        firing.push({ c, kind: wid === 'chainsaw' ? 'chainsaw' : 'flame', d: Math.hypot(c.x - p.x, c.y - p.y) });
      }
    }
    // Weapon loops: the nearest few.
    firing.sort((a, b) => a.d - b.d);
    const keep = new Set<string>();
    for (const f of firing.slice(0, AUDIO.maxLoops)) {
      const key = `${f.c.id}:${f.kind}`;
      const s = spatialize(p.x, p.y, f.c.x, f.c.y);
      if (s.gain < 0.01) continue;
      keep.add(key);
      let loop = this.loops.get(key);
      if (!loop) {
        const created = startLoop(e, f.kind);
        if (!created) continue;
        loop = created;
        this.loops.set(key, loop);
      }
      const t = e.now();
      loop.out.gain.setTargetAtTime(s.gain * (f.kind === 'chainsaw' ? 0.5 : 0.65), t, 0.03);
      loop.pan?.pan.setTargetAtTime(s.pan, t, 0.03);
    }
    for (const [key, loop] of this.loops) {
      if (!keep.has(key)) {
        loop.stop();
        this.loops.delete(key);
      }
    }
  }

  stopAll() {
    for (const loop of this.loops.values()) loop.stop();
    this.loops.clear();
  }
}
