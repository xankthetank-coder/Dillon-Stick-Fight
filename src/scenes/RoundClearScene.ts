import Phaser from 'phaser';
import { applyPendingResolution } from '../render/quality';
import { weaponDef } from '../config/weapons';
import { formatTime } from '../render/format';
import { COLORS, makeButton, px, relayoutOnResize, textStyle } from '../render/ui';
import { safeAreaGamePx } from '../render/display';
import type { RoundSummary } from '../sim/round';
import type { RunStats } from '../stats/runStats';
import { commitRun } from '../stats/lifetime';
import { audio } from '../audio/engine';
import { playUi } from '../audio/sfx';

export interface RoundClearData {
  summary: RoundSummary;
  run: RunStats;
  stung?: boolean;
}

export class RoundClearScene extends Phaser.Scene {
  constructor() {
    super('RoundClear');
  }

  create(data: RoundClearData) {
    if (applyPendingResolution()) window.dispatchEvent(new Event('resize')); // auto-quality DPR change
    const { width: w, height: h } = this.scale;
    const safe = safeAreaGamePx();
    const s = data.summary;
    if (!data.stung) {
      data.stung = true;
      playUi(audio(), 'roundClear', 0.9);
    }
    this.cameras.main.setBackgroundColor(COLORS.bg);
    const title = this.add.text(w / 2, safe.top + px(40), `ROUND ${s.round} CLEAR!`, textStyle(36, COLORS.accentText)).setOrigin(0.5);
    title.setStroke('#000', px(6));
    this.tweens.add({ targets: title, scale: { from: 1.4, to: 1 }, duration: 300, ease: 'Back.Out' });

    const weaponName = s.weapon ? weaponDef(s.weapon.id).name : 'Fists';
    const rows: Array<[string, string]> = [
      ['Kills', `${s.kills} / ${s.killTarget}`],
      ['Time', formatTime(s.time)],
      ['Damage taken', `${s.damageTaken}`],
      ['Damage dealt', `${s.damageDealt}`],
      ['Weapon used', s.topWeapon ? weaponDef(s.topWeapon).name : weaponName],
      ['Carrying into next round', weaponName],
    ];
    const top = title.y + px(46);
    const lineH = px(26);
    const colW = Math.min(w * 0.8, px(420));
    rows.forEach(([k, v], i) => {
      const y = top + i * lineH;
      this.add.text(w / 2 - colW / 2, y, k, textStyle(17, COLORS.dim, false)).setOrigin(0, 0.5);
      this.add.text(w / 2 + colW / 2, y, v, textStyle(17)).setOrigin(1, 0.5);
    });
    const by = Math.min(h - safe.bottom - px(40), top + rows.length * lineH + px(36));
    const next = () => this.scene.start('Game', { round: s.round + 1, run: data.run, carry: s.weapon });
    makeButton(this, w / 2 + px(90), by, `Round ${s.round + 1} >`, next, { w: 170, h: 52, size: 20, bg: 0x2a2410 });
    makeButton(this, w / 2 - px(90), by, 'Main Menu', () => {
      commitRun(data.run);
      this.scene.start('Title');
    }, { w: 160, h: 52, size: 18 });
    this.input.keyboard?.once('keydown-ENTER', next);
    this.input.keyboard?.once('keydown-SPACE', next);
    relayoutOnResize(this);
  }
}
