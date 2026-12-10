import Phaser from 'phaser';
import type { GameScene } from './GameScene';
import { COLORS, drawPanel, makeButton, px, relayoutOnResize, textStyle } from '../render/ui';

/** Pause overlay shown on top of the paused Game scene. */
export class PauseScene extends Phaser.Scene {
  constructor() {
    super('Pause');
  }

  create() {
    const { width: w, height: h } = this.scale;
    const pw = Math.min(w * 0.8, px(360));
    const ph = Math.min(h * 0.9, px(266));
    drawPanel(this, w / 2, h / 2, pw, ph);
    this.add.text(w / 2, h / 2 - ph / 2 + px(34), 'Paused', textStyle(30, COLORS.accentText)).setOrigin(0.5);
    const resume = () => {
      this.scene.stop();
      this.scene.resume('Game');
    };
    const top = h / 2 - ph / 2 + px(34);
    const avail = h / 2 + ph / 2 - top - px(24);
    const step = Math.min(px(60), avail / 3);
    makeButton(this, w / 2, top + step * 1, 'Resume', resume, { w: 220 });
    makeButton(this, w / 2, top + step * 2, 'Settings', () => {
      this.scene.stop();
      this.scene.launch('Settings', { from: 'Pause' });
    }, { w: 220 });
    makeButton(this, w / 2, top + step * 3, 'Main Menu', () => {
      const game = this.scene.get('Game') as GameScene;
      game.abandonRun();
      this.scene.stop('Game');
      this.scene.stop();
      this.scene.start('Title');
    }, { w: 220 });
    this.input.keyboard?.once('keydown-ESC', resume);
    relayoutOnResize(this);
  }
}
