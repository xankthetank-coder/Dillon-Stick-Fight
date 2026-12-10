import Phaser from 'phaser';
import { applyPendingResolution } from '../render/quality';
import { GAME_TITLE } from '../config/game';
import { COLORS, makeButton, px, relayoutOnResize, textStyle } from '../render/ui';
import { getDpr, safeAreaGamePx } from '../render/display';
import { loadLifetime } from '../stats/lifetime';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create() {
    if (applyPendingResolution()) window.dispatchEvent(new Event('resize')); // auto-quality DPR change
    const { width: w, height: h } = this.scale;
    const safe = safeAreaGamePx();
    this.cameras.main.setBackgroundColor(COLORS.bg);
    this.drawBackdrop(w, h);
    const title = this.add.text(w / 2, safe.top + h * 0.17, GAME_TITLE, textStyle(40, COLORS.accentText)).setOrigin(0.5);
    title.setStroke('#000000', px(6));
    this.add
      .text(w / 2, title.y + px(36), 'Grab a weapon. Watch your back. Survive.', textStyle(15, COLORS.dim, false))
      .setOrigin(0.5);

    const play = () => this.scene.start('Game', { round: 1 });
    makeButton(this, w / 2, h * 0.5, 'Play', play, { w: 240, h: 60, size: 26, bg: 0x2a2410 });
    this.input.keyboard?.once('keydown-ENTER', play);

    const items: Array<[string, string]> = [
      ['Stats', 'Stats'],
      ['High Scores', 'HighScores'],
      ['How to Play', 'HowToPlay'],
      ['Settings', 'Settings'],
    ];
    const cssW = (w - safe.left - safe.right) / getDpr();
    const bw = Math.min(170, (cssW - 40) / items.length - 10);
    const rowY = Math.min(h - safe.bottom - px(40), h * 0.5 + px(78));
    items.forEach(([label, key], i) => {
      const x = w / 2 + (i - (items.length - 1) / 2) * px(bw + 10);
      makeButton(this, x, rowY, label, () => this.scene.start(key, { from: 'Title' }), { w: bw, h: 50, size: bw < 140 ? 15 : 17 });
    });

    const life = loadLifetime();
    if (life.bestRound > 0) {
      this.add
        .text(w - safe.right - px(14), safe.top + px(14), `Best: round ${life.bestRound} · ${life.totalKills} kills`, textStyle(13, COLORS.dim, false))
        .setOrigin(1, 0);
    }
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
