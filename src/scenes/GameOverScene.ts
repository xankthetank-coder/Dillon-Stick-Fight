import Phaser from 'phaser';
import { weaponDef, type WeaponId } from '../config/weapons';
import { formatPercent, formatTime } from '../render/format';
import { COLORS, makeButton, px, relayoutOnResize, textStyle } from '../render/ui';
import { safeAreaGamePx } from '../render/display';
import { accuracy, type RunStats } from '../stats/runStats';

export interface GameOverData {
  run: RunStats;
}

export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOver');
  }

  create(data: GameOverData) {
    const { width: w, height: h } = this.scale;
    const safe = safeAreaGamePx();
    const r = data.run;
    this.cameras.main.setBackgroundColor(0x1a0f12);
    const title = this.add.text(w / 2, safe.top + px(36), 'DEFEATED', textStyle(40, '#ff5a4f')).setOrigin(0.5);
    title.setStroke('#000', px(6));
    this.add
      .text(w / 2, title.y + px(36), `You reached round ${r.roundReached}`, textStyle(18, COLORS.accentText))
      .setOrigin(0.5);
    const fav = Object.entries(r.killsByWeapon).sort((a, b) => b[1] - a[1])[0];
    const rows: Array<[string, string]> = [
      ['Total kills', `${r.totalKills}`],
      ['Time survived', formatTime(r.timeSurvived)],
      ['Accuracy', r.shotsFired ? `${formatPercent(accuracy(r.shotsFired, r.shotsHit))} (${r.shotsHit}/${r.shotsFired})` : '—'],
      ['Damage dealt / taken', `${Math.round(r.damageDealt)} / ${Math.round(r.damageTaken)}`],
      ['Best multi-kill', r.bestMultiKill >= 2 ? `${r.bestMultiKill}x` : '—'],
      ['Top weapon', fav ? `${weaponDef(fav[0] as WeaponId).name} (${fav[1]})` : '—'],
      ['Killed by', r.killedBy ? `${r.killedByName ?? '?'} (${weaponDef(r.killedBy).name})` : '—'],
    ];
    const top = title.y + px(70);
    const lineH = px(23);
    const colW = Math.min(w * 0.82, px(440));
    rows.forEach(([k, v], i) => {
      const y = top + i * lineH;
      this.add.text(w / 2 - colW / 2, y, k, textStyle(15, COLORS.dim, false)).setOrigin(0, 0.5);
      this.add.text(w / 2 + colW / 2, y, v, textStyle(15)).setOrigin(1, 0.5);
    });
    const by = Math.min(h - safe.bottom - px(36), top + rows.length * lineH + px(32));
    makeButton(this, w / 2 + px(90), by, 'Play Again', () => this.scene.start('Game', { round: 1 }), {
      w: 170,
      h: 50,
      size: 19,
      bg: 0x2a2410,
    });
    makeButton(this, w / 2 - px(90), by, 'Main Menu', () => this.scene.start('Title'), { w: 160, h: 50, size: 18 });
    relayoutOnResize(this);
  }
}
