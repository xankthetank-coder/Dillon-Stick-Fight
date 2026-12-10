import Phaser from 'phaser';
import { safeAreaGamePx } from '../render/display';
import { formatTime } from '../render/format';
import { COLORS, menuHeader, px, relayoutOnResize, textStyle } from '../render/ui';
import { MAX_HIGH_SCORES, loadHighScores } from '../stats/highScores';

export interface HighScoresData {
  /** Row to highlight (a score just entered). */
  highlight?: number;
  from?: 'Title' | 'GameOver';
}

const MEDALS = ['#ffd447', '#d6dbe4', '#e0995a'];

export class HighScoresScene extends Phaser.Scene {
  constructor() {
    super('HighScores');
  }

  create(data: HighScoresData) {
    const { width: w, height: h } = this.scale;
    const safe = safeAreaGamePx();
    this.cameras.main.setBackgroundColor(COLORS.bg);
    const top = menuHeader(this, 'High Scores', () => this.scene.start('Title'), safe.top, safe.left);
    const list = loadHighScores();
    const tableW = Math.min(w - safe.left - safe.right - px(40), px(560));
    const x0 = w / 2 - tableW / 2;
    // Column anchors as fractions of the table width.
    const cols = { rank: 0.06, name: 0.13, round: 0.62, kills: 0.78, time: 1 };
    const lineH = Math.min(px(25), (h - top - safe.bottom - px(30)) / (MAX_HIGH_SCORES + 1));
    const headY = top + px(4);
    const head = (key: keyof typeof cols, t: string, origin: number) =>
      this.add.text(x0 + tableW * cols[key], headY, t, textStyle(12, COLORS.dim)).setOrigin(origin, 0.5);
    head('rank', '#', 1);
    head('name', 'NAME', 0);
    head('round', 'ROUND', 1);
    head('kills', 'KILLS', 1);
    head('time', 'TIME', 1);
    const g = this.add.graphics();
    g.lineStyle(px(1), 0xffffff, 0.15);
    g.lineBetween(x0, headY + lineH * 0.55, x0 + tableW, headY + lineH * 0.55);

    for (let i = 0; i < MAX_HIGH_SCORES; i++) {
      const y = headY + lineH * (i + 1.1);
      const s = list[i];
      const hl = data.highlight === i;
      if (hl) {
        g.fillStyle(COLORS.accent, 0.18);
        g.fillRoundedRect(x0 - px(8), y - lineH / 2, tableW + px(16), lineH, px(6));
      } else if (i % 2 === 0) {
        g.fillStyle(0xffffff, 0.035);
        g.fillRect(x0 - px(8), y - lineH / 2, tableW + px(16), lineH);
      }
      const color = hl ? COLORS.accentText : (MEDALS[i] ?? COLORS.text);
      this.add.text(x0 + tableW * cols.rank, y, `${i + 1}`, textStyle(15, s ? color : COLORS.dim)).setOrigin(1, 0.5);
      if (!s) {
        this.add.text(x0 + tableW * cols.name, y, '—', textStyle(15, '#4a4f5c', false)).setOrigin(0, 0.5);
        continue;
      }
      this.add.text(x0 + tableW * cols.name, y, s.name, textStyle(15, hl ? COLORS.accentText : COLORS.text)).setOrigin(0, 0.5);
      this.add.text(x0 + tableW * cols.round, y, `${s.round}`, textStyle(15, color)).setOrigin(1, 0.5);
      this.add.text(x0 + tableW * cols.kills, y, `${s.kills}`, textStyle(15, hl ? COLORS.accentText : COLORS.text, false)).setOrigin(1, 0.5);
      this.add.text(x0 + tableW * cols.time, y, formatTime(s.time), textStyle(15, COLORS.dim, false)).setOrigin(1, 0.5);
    }
    if (list.length === 0) {
      this.add
        .text(w / 2, headY + lineH * 5.5, 'No scores yet. Clear a round or take someone down!', textStyle(15, COLORS.dim, false))
        .setOrigin(0.5)
        .setBackgroundColor('#14161c')
        .setPadding(px(8), px(4));
    }
    relayoutOnResize(this);
  }
}
