import Phaser from 'phaser';
import type { InputFrame } from './types';

/** WASD/arrows to move, mouse to aim, left click to attack, E to swap, Esc to pause. */
export class KeyboardMouseInput {
  private keys: Record<string, Phaser.Input.Keyboard.Key> = {};
  private swapQueued = false;
  private pauseQueued = false;
  private mouseActive = false;
  private mouseDownForGame = false;

  constructor(private scene: Phaser.Scene) {
    const kb = scene.input.keyboard;
    if (kb) {
      const K = Phaser.Input.Keyboard.KeyCodes;
      this.keys = kb.addKeys(
        { w: K.W, a: K.A, s: K.S, d: K.D, up: K.UP, down: K.DOWN, left: K.LEFT, right: K.RIGHT, e: K.E, esc: K.ESC, p: K.P },
        false,
      ) as Record<string, Phaser.Input.Keyboard.Key>;
      this.keys.e.on('down', () => (this.swapQueued = true));
      this.keys.esc.on('down', () => (this.pauseQueued = true));
      this.keys.p.on('down', () => (this.pauseQueued = true));
    }
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!p.wasTouch) this.mouseActive = true;
    });
    scene.input.on('pointerdown', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (p.wasTouch) {
        this.mouseActive = false;
        return;
      }
      this.mouseActive = true;
      if (p.leftButtonDown() && over.length === 0) this.mouseDownForGame = true;
    });
    scene.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (!p.wasTouch && !p.leftButtonDown()) this.mouseDownForGame = false;
    });
    scene.game.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  get usingMouse(): boolean {
    return this.mouseActive;
  }

  /** Fills keyboard/mouse fields into `out`. `px,py` is the player's world position. */
  read(out: InputFrame, px: number, py: number, camera: Phaser.Cameras.Scene2D.Camera): void {
    const k = this.keys;
    let mx = 0;
    let my = 0;
    if (k.a?.isDown || k.left?.isDown) mx -= 1;
    if (k.d?.isDown || k.right?.isDown) mx += 1;
    if (k.w?.isDown || k.up?.isDown) my -= 1;
    if (k.s?.isDown || k.down?.isDown) my += 1;
    const ml = Math.hypot(mx, my);
    if (ml > 0) {
      out.moveX = mx / ml;
      out.moveY = my / ml;
    }
    if (this.mouseActive) {
      const p = this.scene.input.mousePointer;
      if (p) {
        const wp = camera.getWorldPoint(p.x, p.y);
        const dx = wp.x - px;
        const dy = wp.y - py;
        const d = Math.hypot(dx, dy);
        if (d > 1) {
          out.aimX = dx / d;
          out.aimY = dy / d;
          out.aimDistance = d;
        }
        if (!p.leftButtonDown()) this.mouseDownForGame = false;
        out.attack = out.attack || this.mouseDownForGame;
      }
    }
    if (this.swapQueued) out.swapPressed = true;
    if (this.pauseQueued) out.pausePressed = true;
    this.swapQueued = false;
    this.pauseQueued = false;
  }

  destroy() {
    for (const key of Object.values(this.keys)) key.removeAllListeners();
  }
}
