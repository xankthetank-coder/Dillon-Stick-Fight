import Phaser from 'phaser';
import { settings } from '../stats/settings';
import { isTouchDevice } from '../render/display';
import { KeyboardMouseInput } from './keyboardMouse';
import { TouchInput } from './touch';
import { emptyFrame, type InputFrame } from './types';

/** Merges touch and keyboard/mouse into one abstract InputFrame per tick. */
export class InputManager {
  readonly touch: TouchInput;
  readonly kbm: KeyboardMouseInput;
  private frame: InputFrame = emptyFrame();
  private queuedSwap = false;
  private queuedPause = false;

  constructor(scene: Phaser.Scene, uiLayer: Phaser.GameObjects.Layer) {
    this.kbm = new KeyboardMouseInput(scene);
    this.touch = new TouchInput(scene, uiLayer);
  }

  /** Whether on-screen touch controls should be shown. */
  touchControlsVisible(): boolean {
    const mode = settings().get().touchControls;
    if (mode === 'on') return true;
    if (mode === 'off') return false;
    return isTouchDevice() || this.touch.everTouched;
  }

  queueSwap() {
    this.queuedSwap = true;
  }

  queuePause() {
    this.queuedPause = true;
  }

  read(px: number, py: number, camera: Phaser.Cameras.Scene2D.Camera): InputFrame {
    const f = this.frame;
    f.moveX = f.moveY = f.aimX = f.aimY = f.aimDistance = 0;
    f.attack = f.swapPressed = f.pausePressed = f.touchAim = false;
    this.kbm.read(f, px, py, camera);
    if (this.touch.anyActive) {
      // Touch wins over a stale mouse aim.
      if (this.touch.right.active) {
        f.aimX = f.aimY = 0;
        f.attack = false;
      }
      this.touch.read(f);
      f.touchAim = this.touch.right.active && (f.aimX !== 0 || f.aimY !== 0);
    }
    if (this.queuedSwap) f.swapPressed = true;
    if (this.queuedPause) f.pausePressed = true;
    this.queuedSwap = this.queuedPause = false;
    return f;
  }

  destroy() {
    this.touch.destroy();
    this.kbm.destroy();
  }
}
