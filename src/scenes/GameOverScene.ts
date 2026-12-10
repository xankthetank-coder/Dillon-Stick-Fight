import Phaser from 'phaser';
import { applyPendingResolution } from '../render/quality';
import { weaponDef, type WeaponId } from '../config/weapons';
import { formatPercent, formatTime } from '../render/format';
import { COLORS, makeButton, px, relayoutOnResize, textStyle } from '../render/ui';
import { safeAreaGamePx } from '../render/display';
import { accuracy, type RunStats } from '../stats/runStats';
import { commitRun } from '../stats/lifetime';
import { audio } from '../audio/engine';
import { playUi } from '../audio/sfx';
import { DEFAULT_NAME, insertScore, loadHighScores, loadLastName, qualifies, saveHighScores, saveLastName, scoreFromRun } from '../stats/highScores';
import { isNameEntryOpen, promptName } from '../render/nameEntry';

export interface GameOverData {
  run: RunStats;
  /** Set once lifetime stats have been saved, so a resize/restart never double-counts. */
  committed?: boolean;
  /** 'pending' while the name prompt is open, then the rank it landed at (or -1). */
  entry?: 'pending' | number;
}

export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOver');
  }

  create(data: GameOverData) {
    if (applyPendingResolution()) window.dispatchEvent(new Event('resize')); // auto-quality DPR change
    const { width: w, height: h } = this.scale;
    const safe = safeAreaGamePx();
    const r = data.run;
    if (!data.committed) {
      data.committed = true;
      commitRun(r);
      playUi(audio(), 'gameOver', 0.9);
      const list = loadHighScores();
      if (qualifies(list, scoreFromRun(DEFAULT_NAME, r))) data.entry = 'pending';
    }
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
    const play = () => this.scene.start('Game', { round: 1 });
    makeButton(this, w / 2 + px(175), by, 'Play Again', play, { w: 160, h: 50, size: 19, bg: 0x2a2410 });
    makeButton(this, w / 2, by, 'High Scores', () => {
      this.scene.start('HighScores', { highlight: typeof data.entry === 'number' && data.entry >= 0 ? data.entry : undefined });
    }, { w: 160, h: 50, size: 17 });
    makeButton(this, w / 2 - px(175), by, 'Main Menu', () => this.scene.start('Title'), { w: 160, h: 50, size: 18 });

    if (typeof data.entry === 'number' && data.entry >= 0) {
      const badge = this.add
        .text(w - safe.right - px(16), safe.top + px(16), `NEW HIGH SCORE  #${data.entry + 1}`, textStyle(16, '#14161c'))
        .setOrigin(1, 0)
        .setBackgroundColor('#ffd447')
        .setPadding(px(10), px(5));
      this.tweens.add({ targets: badge, scale: { from: 1.25, to: 1 }, duration: 350, ease: 'Back.Out' });
    }
    if (data.entry === 'pending') {
      // Wait a beat so the defeat screen registers before the keyboard pops up.
      this.time.delayedCall(450, () => {
        if (isNameEntryOpen()) return;
        void promptName('New high score!', `Round ${r.roundReached} · ${r.totalKills} kills`, loadLastName()).then((name) => {
          saveLastName(name);
          const res = insertScore(loadHighScores(), scoreFromRun(name, r));
          saveHighScores(res.list);
          data.entry = res.rank;
          if (this.scene.isActive()) this.scene.restart(data);
        });
      });
    } else {
      this.input.keyboard?.once('keydown-ENTER', play);
    }
    relayoutOnResize(this);
  }
}
