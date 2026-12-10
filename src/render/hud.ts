import Phaser from 'phaser';
import type { Insets } from './display';
import { COLORS, makeButton, px, textStyle, type Button } from './ui';

export interface HudCallbacks {
  onPause: () => void;
  onSwap: () => void;
}

/** Compact heads-up display drawn by the UI camera. */
export class Hud {
  private pauseBtn: Button;
  private roomText: Phaser.GameObjects.Text;

  constructor(
    scene: Phaser.Scene,
    private layer: Phaser.GameObjects.Layer,
    cb: HudCallbacks,
  ) {
    this.pauseBtn = makeButton(scene, 0, 0, 'II', cb.onPause, { w: 48, h: 48, size: 18, alpha: 0.7 });
    this.roomText = scene.add.text(0, 0, '', textStyle(13, COLORS.dim)).setOrigin(0.5, 0);
    this.roomText.setStroke('#000', px(3));
    layer.add([this.pauseBtn, this.roomText]);
  }

  layout(w: number, _h: number, safe: Insets) {
    this.pauseBtn.setPosition(w - safe.right - px(32), safe.top + px(32));
    this.roomText.setPosition(w / 2, safe.top + px(6));
  }

  setRoom(name: string) {
    if (this.roomText.text !== name) this.roomText.setText(name);
  }

  destroy() {
    this.layer.removeAll(true);
  }
}
