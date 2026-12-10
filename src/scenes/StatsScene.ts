import Phaser from 'phaser';
import { weaponDef, type WeaponId } from '../config/weapons';
import { safeAreaGamePx } from '../render/display';
import { formatPercent, formatTime } from '../render/format';
import { COLORS, menuHeader, px, relayoutOnResize, textStyle } from '../render/ui';
import { fitScale, setupWeaponImage } from '../render/weaponArt';
import { favoriteWeapon, lifetimeAccuracy, loadLifetime, nemesisWeapon } from '../stats/lifetime';

/** Lifetime stats across every run on this device. */
export class StatsScene extends Phaser.Scene {
  constructor() {
    super('Stats');
  }

  create() {
    const { width: w, height: h } = this.scale;
    const safe = safeAreaGamePx();
    this.cameras.main.setBackgroundColor(COLORS.bg);
    const top = menuHeader(this, 'Stats', () => this.scene.start('Title'), safe.top, safe.left);
    const life = loadLifetime();

    if (life.runs === 0) {
      this.add
        .text(w / 2, h / 2, 'No runs yet.\nPlay a game and your stats will show up here.', textStyle(17, COLORS.dim, false))
        .setOrigin(0.5)
        .setAlign('center');
      relayoutOnResize(this);
      return;
    }

    const fav = favoriteWeapon(life);
    const nem = nemesisWeapon(life);
    const left: Array<[string, string]> = [
      ['Runs played', `${life.runs}`],
      ['Total kills', `${life.totalKills}`],
      ['Best round', `${life.bestRound}`],
      ['Most kills in a run', `${life.mostKillsInRun}`],
      ['Best multi-kill', life.bestMultiKill >= 2 ? `${life.bestMultiKill}x` : '—'],
    ];
    const right: Array<[string, string]> = [
      ['Play time', formatTime(life.playTime)],
      ['Accuracy', life.shotsFired ? formatPercent(lifetimeAccuracy(life)) : '—'],
      ['Damage dealt', `${Math.round(life.damageDealt)}`],
      ['Damage taken', `${Math.round(life.damageTaken)}`],
      ['Kills per run', (life.totalKills / life.runs).toFixed(1)],
    ];
    const colW = Math.min((w - safe.left - safe.right) / 2 - px(30), px(330));
    const lineH = Math.min(px(26), (h - top - safe.bottom - px(96)) / 5);
    const draw = (rows: Array<[string, string]>, cx: number) =>
      rows.forEach(([k, v], i) => {
        const y = top + px(8) + i * lineH;
        this.add.text(cx - colW / 2, y, k, textStyle(15, COLORS.dim, false)).setOrigin(0, 0.5);
        this.add.text(cx + colW / 2, y, v, textStyle(16)).setOrigin(1, 0.5);
      });
    const lx = w / 2 - colW / 2 - px(15);
    const rx = w / 2 + colW / 2 + px(15);
    draw(left, lx);
    draw(right, rx);

    // Favorite / nemesis weapon cards with their art.
    const cardY = Math.min(h - safe.bottom - px(40), top + px(8) + 5 * lineH + px(34));
    this.weaponCard(lx, cardY, colW, 'Favorite weapon', fav, fav ? `${life.killsByWeapon[fav]} kills` : 'No kills yet', 0x2f6b3a);
    this.weaponCard(rx, cardY, colW, 'Nemesis weapon', nem, nem ? `killed you ${life.deathsByWeapon[nem]}x` : 'Never been killed', 0x6b2f2f);
    relayoutOnResize(this);
  }

  private weaponCard(cx: number, cy: number, colW: number, title: string, id: WeaponId | null, detail: string, tint: number) {
    const ch = px(56);
    const g = this.add.graphics();
    g.fillStyle(tint, 0.35);
    g.fillRoundedRect(cx - colW / 2, cy - ch / 2, colW, ch, px(10));
    g.lineStyle(px(1.5), tint, 1);
    g.strokeRoundedRect(cx - colW / 2, cy - ch / 2, colW, ch, px(10));
    this.add.text(cx - colW / 2 + px(12), cy - px(12), title, textStyle(13, COLORS.dim, false)).setOrigin(0, 0.5);
    this.add
      .text(cx - colW / 2 + px(12), cy + px(11), id ? weaponDef(id).name : '—', textStyle(17))
      .setOrigin(0, 0.5);
    this.add.text(cx + colW / 2 - px(12), cy + px(14), detail, textStyle(12, COLORS.dim, false)).setOrigin(1, 0.5);
    if (id && id !== ('burn' as WeaponId)) {
      const img = this.add.image(cx + colW / 2 - px(70), cy - px(6), '__DEFAULT');
      setupWeaponImage(img, id, px(fitScale(id, 46)));
    }
  }
}
