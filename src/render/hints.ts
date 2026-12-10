import Phaser from 'phaser';
import { HINTS } from '../config/game';
import type { Pickup } from '../sim/entities';
export { nearestWeapon, shouldShowFirstWeaponHint } from '../systems/hints';
import { isTouchDevice } from './display';
import { COLORS, px, textStyle } from './ui';

/**
 * Round-1 help for new players: a pulsing arrow orbiting the player that points at the nearest weapon,
 * and a one-line tip under the round counter.
 */
export class FirstWeaponHint {
  private arrow: Phaser.GameObjects.Graphics;
  private tip: Phaser.GameObjects.Text;
  private alpha = 0;

  constructor(scene: Phaser.Scene, worldLayer: Phaser.GameObjects.Layer, uiLayer: Phaser.GameObjects.Layer) {
    this.arrow = scene.add.graphics();
    worldLayer.add(this.arrow);
    const text = isTouchDevice() ? 'Walk over a weapon to grab it — the fight starts when you do' : 'Walk over a weapon to grab it (WASD) — the fight starts when you do';
    this.tip = scene.add.text(0, 0, text, textStyle(14, COLORS.accentText)).setOrigin(0.5, 0).setAlpha(0);
    this.tip.setStroke('#000', px(4));
    uiLayer.add(this.tip);
  }

  layout(w: number, safeTop: number) {
    this.tip.setPosition(w / 2, safeTop + px(34));
    this.tip.setWordWrapWidth(w * 0.8);
  }

  update(dt: number, show: boolean, px0: number, py0: number, target: Pickup | null, time: number) {
    const on = show && target !== null;
    this.alpha = Phaser.Math.Clamp(this.alpha + (on ? dt * 3 : -dt * 5), 0, 1);
    this.tip.setAlpha(this.alpha);
    const g = this.arrow;
    g.clear();
    if (this.alpha <= 0.01 || !target) return;
    const a = Math.atan2(target.y - py0, target.x - px0);
    const pulse = 1 + Math.sin(time * 6) * 0.12;
    const d = HINTS.arrowDistance + Math.sin(time * 6) * 4;
    const cx = px0 + Math.cos(a) * d;
    const cy = py0 + Math.sin(a) * d;
    const s = 12 * pulse;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const tipX = cx + cos * s;
    const tipY = cy + sin * s;
    const bx = cx - cos * s * 0.6;
    const by = cy - sin * s * 0.6;
    g.fillStyle(0x000000, 0.45 * this.alpha);
    g.fillTriangle(tipX + 1.5, tipY + 2, bx - sin * s + 1.5, by + cos * s + 2, bx + sin * s + 1.5, by - cos * s + 2);
    g.fillStyle(HINTS.color, 0.95 * this.alpha);
    g.fillTriangle(tipX, tipY, bx - sin * s, by + cos * s, bx + sin * s, by - cos * s);
  }

  destroy() {
    this.arrow.destroy();
    this.tip.destroy();
  }
}
