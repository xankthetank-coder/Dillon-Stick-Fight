import Phaser from 'phaser';
import { COLORS, drawPanel, makeButton, px, relayoutOnResize, textStyle } from '../render/ui';

/** Pause overlay shown on top of the paused Game scene. */
export class PauseScene extends Phaser.Scene {
  constructor() {
    super('Pause');
  }

  create() {
    const { width: w, height: h } = this.scale;
    const pw = Math.min(w * 0.8, px(360));
    const ph = Math.min(h * 0.86, px(300));
    drawPanel(this, w / 2, h / 2, pw, ph);
    this.add.text(w / 2, h / 2 - ph / 2 + px(34), 'Paused', textStyle(30, COLORS.accentText)).setOrigin(0.5);
    const resume = () => {
      this.scene.stop();
      this.scene.resume('Game');
    };
    makeButton(this, w / 2, h / 2 - px(10), 'Resume', resume, { w: 220 });
    makeButton(this, w / 2, h / 2 + px(56), 'Main Menu', () => {
      this.scene.stop('Game');
      this.scene.stop();
      this.scene.start('Title');
    }, { w: 220 });
    this.input.keyboard?.once('keydown-ESC', resume);
    relayoutOnResize(this);
  }
}
