import Phaser from 'phaser';
import { SOUND_INDICATORS } from '../config/game';
import { edgePoint } from '../audio/spatial';
import type { Insets } from './display';
import { px } from './ui';

export type IndicatorKind = 'attack' | 'shot' | 'pickup' | 'explosion' | 'step';

interface Indicator {
  active: boolean;
  /** World position of the sound. */
  x: number;
  y: number;
  age: number;
  kind: IndicatorKind;
  size: number;
}

/**
 * Chevrons at the screen edge pointing toward sounds you heard but can't see. They track the source
 * position as you move, pop in, then fade.
 */
export class SoundIndicators {
  readonly gfx: Phaser.GameObjects.Graphics;
  private items: Indicator[] = [];

  constructor(scene: Phaser.Scene, layer: Phaser.GameObjects.Layer) {
    this.gfx = scene.add.graphics();
    layer.add(this.gfx);
    for (let i = 0; i < SOUND_INDICATORS.maxActive; i++) this.items.push({ active: false, x: 0, y: 0, age: 0, kind: 'shot', size: 1 });
  }

  /** Adds (or refreshes a nearby matching) indicator for a sound at world (x, y). */
  add(x: number, y: number, kind: IndicatorKind, size = 1) {
    let slot: Indicator | null = null;
    for (const it of this.items) {
      if (it.active && it.kind === kind && (it.x - x) ** 2 + (it.y - y) ** 2 < 90 * 90) {
        slot = it;
        break;
      }
    }
    if (!slot) slot = this.items.find((it) => !it.active) ?? this.items.reduce((a, b) => (a.age > b.age ? a : b));
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.age = 0;
    slot.kind = kind;
    slot.size = size;
  }

  clear() {
    for (const it of this.items) it.active = false;
    this.gfx.clear();
  }

  /** `sx, sy` is the listener's screen position; `toScreen` maps world -> screen. */
  update(dt: number, sx: number, sy: number, toScreen: (x: number, y: number) => { x: number; y: number }, w: number, h: number, safe: Insets) {
    const g = this.gfx;
    g.clear();
    const inset = px(SOUND_INDICATORS.edgeInset);
    const left = safe.left + inset;
    const right = w - safe.right - inset;
    const top = safe.top + inset;
    const bottom = h - safe.bottom - inset;
    for (const it of this.items) {
      if (!it.active) continue;
      it.age += dt;
      const life = SOUND_INDICATORS.duration * (it.kind === 'explosion' ? 1.4 : 1);
      if (it.age >= life) {
        it.active = false;
        continue;
      }
      const s = toScreen(it.x, it.y);
      const angle = Math.atan2(s.y - sy, s.x - sx);
      const pt = edgePoint(sx, sy, angle, left, top, right, bottom);
      const t = it.age / life;
      const pop = it.age < 0.12 ? 1 + (1 - it.age / 0.12) * 0.5 : 1;
      const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      const color = SOUND_INDICATORS.colors[it.kind] ?? 0xffffff;
      const r = px(13) * it.size * pop;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      // soft glow
      g.fillStyle(color, 0.18 * alpha);
      g.fillCircle(pt.x, pt.y, r * 1.5);
      // chevron pointing outward
      const tipX = pt.x + cos * r;
      const tipY = pt.y + sin * r;
      const bx = pt.x - cos * r * 0.4;
      const by = pt.y - sin * r * 0.4;
      const nx = -sin * r * 0.85;
      const ny = cos * r * 0.85;
      g.fillStyle(color, 0.95 * alpha);
      g.fillTriangle(tipX, tipY, bx + nx, by + ny, bx - nx, by - ny);
      g.lineStyle(px(1.5), 0x000000, 0.6 * alpha);
      g.strokeTriangle(tipX, tipY, bx + nx, by + ny, bx - nx, by - ny);
      // a second, smaller chevron for loud things
      if (it.kind === 'shot' || it.kind === 'explosion') {
        const b2x = bx - cos * r * 0.75;
        const b2y = by - sin * r * 0.75;
        g.fillStyle(color, 0.55 * alpha);
        g.fillTriangle(bx - cos * r * 0.15, by - sin * r * 0.15, b2x + nx * 0.7, b2y + ny * 0.7, b2x - nx * 0.7, b2y - ny * 0.7);
      }
    }
  }
}
