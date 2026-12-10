import Phaser from 'phaser';
import type { GameEvent } from '../sim/events';
import { Pool } from '../sim/pool';
import { weaponDef } from '../config/weapons';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  grow: number;
  color: number;
  drag: number;
  additive: boolean;
  alwaysVisible: boolean;
}

interface Limb {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  len: number;
  head: boolean;
  color: number;
  life: number;
  maxLife: number;
}

interface Trail {
  active: boolean;
  id: number;
  x: number;
  y: number;
  angle: number;
  arc: number;
  range: number;
  life: number;
  maxLife: number;
  color: number;
}

interface Flash {
  active: boolean;
  x: number;
  y: number;
  angle: number;
  life: number;
  size: number;
}

export interface EffectsContext {
  isVisible(x: number, y: number): boolean;
  charPos(id: number): { x: number; y: number } | null;
}

/** Pooled visual effects: particles, swing trails, muzzle flashes, limb scatter. */
export class Effects {
  private gfx: Phaser.GameObjects.Graphics;
  private add: Phaser.GameObjects.Graphics;
  readonly particles = new Pool<Particle>(420, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    life: 0,
    maxLife: 1,
    size: 2,
    grow: 0,
    color: 0xffffff,
    drag: 0,
    additive: false,
    alwaysVisible: false,
  }));
  private limbs = new Pool<Limb>(96, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    angle: 0,
    spin: 0,
    len: 10,
    head: false,
    color: 0xffffff,
    life: 0,
    maxLife: 1,
  }));
  private trails = new Pool<Trail>(32, () => ({
    active: false,
    id: 0,
    x: 0,
    y: 0,
    angle: 0,
    arc: 1,
    range: 30,
    life: 0,
    maxLife: 0.15,
    color: 0xffffff,
  }));
  private flashes = new Pool<Flash>(32, () => ({ active: false, x: 0, y: 0, angle: 0, life: 0, size: 10 }));

  constructor(
    scene: Phaser.Scene,
    layerBelow: Phaser.GameObjects.Layer,
    layerAbove: Phaser.GameObjects.Layer,
    private ctx: EffectsContext,
  ) {
    this.gfx = scene.add.graphics();
    layerBelow.add(this.gfx);
    this.add = scene.add.graphics();
    this.add.setBlendMode(Phaser.BlendModes.ADD);
    layerAbove.add(this.add);
  }

  /** Limb pieces are drawn below characters; flashes/sparks above. */
  get belowGraphics() {
    return this.gfx;
  }

  spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    life: number,
    size: number,
    color: number,
    o: { drag?: number; additive?: boolean; grow?: number; alwaysVisible?: boolean } = {},
  ) {
    const p = this.particles.obtain();
    if (!p) return;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.life = p.maxLife = life;
    p.size = size;
    p.grow = o.grow ?? 0;
    p.color = color;
    p.drag = o.drag ?? 3;
    p.additive = o.additive ?? false;
    p.alwaysVisible = o.alwaysVisible ?? false;
  }

  burst(x: number, y: number, n: number, speed: number, color: number, life = 0.35, size = 2.2, angle?: number, spread = Math.PI * 2) {
    for (let i = 0; i < n; i++) {
      const a = angle === undefined ? Math.random() * Math.PI * 2 : angle + (Math.random() - 0.5) * spread;
      const s = speed * (0.4 + Math.random() * 0.8);
      this.spawnParticle(x, y, Math.cos(a) * s, Math.sin(a) * s, life * (0.6 + Math.random() * 0.6), size, color, { additive: true, drag: 5 });
    }
  }

  /** Breaks a stick figure into tumbling limb segments. */
  scatterLimbs(x: number, y: number, angle: number, force: number, color: number, explosive: boolean) {
    const base = explosive ? 520 : 120 + Math.min(force, 600) * 0.45;
    const pieces: Array<[number, boolean]> = [
      [7, true],
      [12, false],
      [11, false],
      [11, false],
      [12, false],
      [12, false],
    ];
    for (const [len, head] of pieces) {
      const l = this.limbs.obtain();
      if (!l) return;
      const a = angle + (Math.random() - 0.5) * (explosive ? Math.PI * 2 : 1.6);
      const s = base * (0.5 + Math.random() * 0.8);
      l.x = x + (Math.random() - 0.5) * 10;
      l.y = y + (Math.random() - 0.5) * 10;
      l.vx = Math.cos(a) * s;
      l.vy = Math.sin(a) * s;
      l.angle = Math.random() * Math.PI * 2;
      l.spin = (Math.random() - 0.5) * (explosive ? 30 : 16);
      l.len = len;
      l.head = head;
      l.color = color;
      l.life = l.maxLife = explosive ? 2.2 : 1.8;
    }
  }

  handle(e: GameEvent) {
    const vis = (x: number, y: number) => this.ctx.isVisible(x, y);
    switch (e.type) {
      case 'swing': {
        if (!vis(e.x, e.y)) break;
        const t = this.trails.obtain();
        if (!t) break;
        t.id = e.id;
        t.x = e.x;
        t.y = e.y;
        t.angle = e.angle;
        t.arc = e.arc;
        t.range = e.range;
        t.life = t.maxLife = Math.max(0.12, (weaponDef(e.weapon).windup ?? 0.1) + 0.1);
        t.color = e.weapon === 'fists' ? 0xffffff : 0xfff2b0;
        break;
      }
      case 'shot': {
        if (!vis(e.x, e.y)) break;
        const f = this.flashes.obtain();
        if (f) {
          f.x = e.x;
          f.y = e.y;
          f.angle = e.angle;
          f.life = 0.06;
          f.size = e.weapon === 'pistol' ? 12 : 16;
        }
        this.burst(e.x, e.y, 3, 160, 0xffd27a, 0.15, 1.6, e.angle, 0.6);
        break;
      }
      case 'hit':
        if (!vis(e.x, e.y)) break;
        this.burst(e.x, e.y, 7, 240, 0xffffff, 0.25, 2.2, e.angle, 1.4);
        break;
      case 'impact':
        if (!vis(e.x, e.y)) break;
        if (e.surface === 'wall') this.burst(e.x, e.y, 5, 150, 0xffd27a, 0.2, 1.6, e.angle + Math.PI, 1.8);
        break;
      case 'death':
        if (!vis(e.x, e.y)) break;
        this.scatterLimbs(e.x, e.y, e.angle, e.force, e.color, e.explosive);
        this.burst(e.x, e.y, 10, 200, 0xffffff, 0.35, 2.5);
        break;
      case 'pickup':
        if (!vis(e.x, e.y)) break;
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          this.spawnParticle(e.x, e.y, Math.cos(a) * 90, Math.sin(a) * 90, 0.35, 2, 0xfff2b0, { additive: true, drag: 4 });
        }
        break;
      default:
        break;
    }
  }

  update(dt: number) {
    for (const p of this.particles.items) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vy *= k;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.size += p.grow * dt;
    }
    for (const l of this.limbs.items) {
      if (!l.active) continue;
      l.life -= dt;
      if (l.life <= 0) {
        l.active = false;
        continue;
      }
      const k = Math.exp(-3.2 * dt);
      l.vx *= k;
      l.vy *= k;
      l.spin *= k;
      l.x += l.vx * dt;
      l.y += l.vy * dt;
      l.angle += l.spin * dt;
    }
    for (const t of this.trails.items) if (t.active && (t.life -= dt) <= 0) t.active = false;
    for (const f of this.flashes.items) if (f.active && (f.life -= dt) <= 0) f.active = false;
  }

  render() {
    const g = this.gfx;
    const a = this.add;
    g.clear();
    a.clear();
    const vis = (x: number, y: number) => this.ctx.isVisible(x, y);
    for (const l of this.limbs.items) {
      if (!l.active || !vis(l.x, l.y)) continue;
      const alpha = Math.min(1, l.life / 0.6);
      if (l.head) {
        g.fillStyle(l.color, alpha);
        g.fillCircle(l.x, l.y, l.len * 0.95);
        g.lineStyle(1.5, 0x000000, 0.5 * alpha);
        g.strokeCircle(l.x, l.y, l.len * 0.95);
      } else {
        const dx = Math.cos(l.angle) * l.len * 0.5;
        const dy = Math.sin(l.angle) * l.len * 0.5;
        g.lineStyle(3.5, l.color, alpha);
        g.lineBetween(l.x - dx, l.y - dy, l.x + dx, l.y + dy);
      }
    }
    for (const t of this.trails.items) {
      if (!t.active) continue;
      const pos = this.ctx.charPos(t.id);
      const x = pos ? pos.x : t.x;
      const y = pos ? pos.y : t.y;
      const k = t.life / t.maxLife;
      a.fillStyle(t.color, 0.28 * k);
      a.slice(x, y, t.range + 14, t.angle - t.arc / 2, t.angle + t.arc / 2, false);
      a.fillPath();
      a.lineStyle(3, t.color, 0.6 * k);
      a.beginPath();
      a.arc(x, y, t.range + 12, t.angle - t.arc / 2, t.angle + t.arc / 2, false);
      a.strokePath();
    }
    for (const f of this.flashes.items) {
      if (!f.active) continue;
      const c = Math.cos(f.angle);
      const s = Math.sin(f.angle);
      a.fillStyle(0xffe08a, 0.9);
      a.fillTriangle(
        f.x - s * f.size * 0.4,
        f.y + c * f.size * 0.4,
        f.x + s * f.size * 0.4,
        f.y - c * f.size * 0.4,
        f.x + c * f.size * 1.6,
        f.y + s * f.size * 1.6,
      );
      a.fillStyle(0xffffff, 0.9);
      a.fillCircle(f.x, f.y, f.size * 0.45);
    }
    for (const p of this.particles.items) {
      if (!p.active) continue;
      if (!p.alwaysVisible && !vis(p.x, p.y)) continue;
      const alpha = Math.min(1, p.life / (p.maxLife * 0.5));
      const target = p.additive ? a : g;
      target.fillStyle(p.color, alpha);
      target.fillCircle(p.x, p.y, Math.max(0.5, p.size));
    }
  }

  destroy() {
    this.gfx.destroy();
    this.add.destroy();
  }
}
