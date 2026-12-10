import Phaser from 'phaser';
import { GAME_TITLE } from '../config/game';
import { COLORS, makeButton, px, relayoutOnResize, textStyle } from '../render/ui';
import { safeAreaGamePx } from '../render/display';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create() {
    const { width: w, height: h } = this.scale;
    const safe = safeAreaGamePx();
    this.cameras.main.setBackgroundColor(COLORS.bg);
    this.drawBackdrop(w, h);
    const title = this.add.text(w / 2, safe.top + h * 0.17, GAME_TITLE, textStyle(40, COLORS.accentText)).setOrigin(0.5);
    title.setStroke('#000000', px(6));
    this.add
      .text(w / 2, title.y + px(36), 'Grab a weapon. Watch your back. Survive.', textStyle(15, COLORS.dim, false))
      .setOrigin(0.5);

    const items: Array<[string, () => void]> = [['Play', () => this.scene.start('Game', { round: 1 })]];
    const bw = 220;
    const bh = 52;
    const startY = h * 0.5;
    items.forEach(([label, fn], i) => {
      makeButton(this, w / 2, startY + i * px(bh + 10), label, fn, { w: bw, h: bh, size: 22 });
    });
    relayoutOnResize(this);
    (window as unknown as { __dsgReady?: boolean }).__dsgReady = true;
  }

  private drawBackdrop(w: number, h: number) {
    const g = this.add.graphics();
    g.fillStyle(0x1b1e27, 1);
    const cell = px(48);
    for (let y = 0; y < h; y += cell) for (let x = (y / cell) % 2 === 0 ? 0 : cell; x < w; x += cell * 2) g.fillRect(x, y, cell, cell);
    // A faint vision cone sweeping from the corner.
    g.fillStyle(0xffd447, 0.06);
    g.slice(w * 0.12, h * 0.85, Math.max(w, h) * 0.9, -0.95, -0.05, false);
    g.fillPath();
  }
}
