import Phaser from 'phaser';
import { INPUT } from '../config/game';
import { settings } from '../stats/settings';
import { getDpr } from '../render/display';
import { Joystick, aimDistanceFromPush } from './joystick';
import type { InputFrame } from './types';

/**
 * Floating twin sticks: the left half of the screen moves, the right half aims.
 * The right stick attacks while pushed past INPUT.attackThreshold.
 */
export class TouchInput {
  readonly left: Joystick;
  readonly right: Joystick;
  private gfx: Phaser.GameObjects.Graphics;
  everTouched = false;
  /** Raw (pre-deadzone) push of the right stick, used for aim distance + attack threshold. */
  private rightPush = 0;

  constructor(
    private scene: Phaser.Scene,
    layer: Phaser.GameObjects.Layer,
  ) {
    const r = this.radiusPx();
    this.left = new Joystick(r, INPUT.deadZone);
    this.right = new Joystick(r, INPUT.deadZone);
    this.gfx = scene.add.graphics();
    layer.add(this.gfx);

    scene.input.on('pointerdown', this.onDown, this);
    scene.input.on('pointermove', this.onMove, this);
    scene.input.on('pointerup', this.onUp, this);
    scene.input.on('pointerupoutside', this.onUp, this);
    scene.input.on('gameout', this.releaseAll, this);
    scene.game.events.on(Phaser.Core.Events.BLUR, this.releaseAll, this);
  }

  private radiusPx(): number {
    return INPUT.joystickRadius[settings().get().joystickSize] * getDpr();
  }

  private onDown(p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) {
    if (!p.wasTouch) return;
    this.everTouched = true;
    if (over.length > 0) return; // touching a button
    const r = this.radiusPx();
    this.left.radius = this.right.radius = r;
    const w = this.scene.scale.width;
    if (p.x < w / 2) {
      if (!this.left.active) this.left.begin(p.id, p.x, p.y);
    } else if (!this.right.active) {
      this.right.begin(p.id, p.x, p.y);
    }
  }

  private onMove(p: Phaser.Input.Pointer) {
    if (!p.wasTouch) return;
    if (this.left.active && p.id === this.left.pointerId) this.left.move(p.x, p.y);
    if (this.right.active && p.id === this.right.pointerId) this.right.move(p.x, p.y);
  }

  private onUp(p: Phaser.Input.Pointer) {
    if (this.left.active && p.id === this.left.pointerId) this.left.end();
    if (this.right.active && p.id === this.right.pointerId) this.right.end();
  }

  releaseAll() {
    this.left.end();
    this.right.end();
  }

  get anyActive(): boolean {
    return this.left.active || this.right.active;
  }

  read(out: InputFrame): void {
    const l = this.left.value();
    if (l.mag > 0) {
      out.moveX = l.x;
      out.moveY = l.y;
    }
    this.rightPush = this.right.magnitude();
    const rv = this.right.value();
    if (rv.mag > 0) {
      const d = Math.hypot(rv.x, rv.y) || 1;
      out.aimX = rv.x / d;
      out.aimY = rv.y / d;
      out.aimDistance = aimDistanceFromPush(this.rightPush, INPUT.attackThreshold, INPUT.minAimDistance, INPUT.maxAimDistance);
      if (this.rightPush >= INPUT.attackThreshold) out.attack = true;
    }
  }

  /** Draws the sticks. `visible` hides everything (touch controls off). */
  draw(visible: boolean, hintLeft: { x: number; y: number }, hintRight: { x: number; y: number }) {
    const g = this.gfx;
    g.clear();
    if (!visible) return;
    const dpr = getDpr();
    const r = this.radiusPx();
    const drawStick = (s: Joystick, hint: { x: number; y: number }, isAim: boolean) => {
      if (!s.active) {
        g.lineStyle(2 * dpr, 0xffffff, 0.16);
        g.strokeCircle(hint.x, hint.y, r);
        g.fillStyle(0xffffff, 0.1);
        g.fillCircle(hint.x, hint.y, r * 0.42);
        return;
      }
      g.fillStyle(0x000000, 0.22);
      g.fillCircle(s.baseX, s.baseY, r);
      g.lineStyle(2.5 * dpr, 0xffffff, 0.45);
      g.strokeCircle(s.baseX, s.baseY, r);
      let knobColor = 0xffffff;
      if (isAim) {
        g.lineStyle(1.5 * dpr, 0xff6655, 0.5);
        g.strokeCircle(s.baseX, s.baseY, r * INPUT.attackThreshold);
        if (this.rightPush >= INPUT.attackThreshold) knobColor = 0xff5544;
      }
      g.fillStyle(knobColor, 0.7);
      g.fillCircle(s.knobX, s.knobY, r * 0.42);
    };
    drawStick(this.left, hintLeft, false);
    drawStick(this.right, hintRight, true);
  }

  destroy() {
    this.scene.input.off('pointerdown', this.onDown, this);
    this.scene.input.off('pointermove', this.onMove, this);
    this.scene.input.off('pointerup', this.onUp, this);
    this.scene.input.off('pointerupoutside', this.onUp, this);
    this.scene.input.off('gameout', this.releaseAll, this);
    this.scene.game.events.off(Phaser.Core.Events.BLUR, this.releaseAll, this);
    this.gfx.destroy();
  }
}
