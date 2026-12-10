import Phaser from 'phaser';
import { TIER_COLORS, weaponDef } from '../config/weapons';
import type { Character } from '../sim/entities';
import type { Insets } from './display';
import { COLORS, makeButton, px, textStyle, type Button } from './ui';
import { setupWeaponImage } from './weaponArt';

export interface HudCallbacks {
  onPause: () => void;
  onSwap: () => void;
}

/** Compact heads-up display drawn by the UI camera. */
export class Hud {
  private pauseBtn: Button;
  private swapBtn: Button;
  private roomText: Phaser.GameObjects.Text;
  private bars: Phaser.GameObjects.Graphics;
  private hpText: Phaser.GameObjects.Text;
  private weaponText: Phaser.GameObjects.Text;
  private ammoText: Phaser.GameObjects.Text;
  private weaponIcon: Phaser.GameObjects.Image;
  private origin = { x: 0, y: 0 };
  private lastWeapon = '';
  private shownHp = 100;
  private bannerText: Phaser.GameObjects.Text;
  private bannerTween: Phaser.Tweens.Tween | null = null;
  private screen = { w: 0, h: 0 };

  constructor(
    private scene: Phaser.Scene,
    private layer: Phaser.GameObjects.Layer,
    cb: HudCallbacks,
  ) {
    this.bars = scene.add.graphics();
    this.hpText = scene.add.text(0, 0, '', textStyle(12)).setOrigin(0, 0.5);
    this.hpText.setStroke('#000', px(3));
    this.weaponIcon = scene.add.image(0, 0, '__DEFAULT').setVisible(false);
    this.weaponText = scene.add.text(0, 0, '', textStyle(14)).setOrigin(0, 0.5);
    this.weaponText.setStroke('#000', px(3));
    this.ammoText = scene.add.text(0, 0, '', textStyle(13, COLORS.accentText)).setOrigin(0, 0.5);
    this.ammoText.setStroke('#000', px(3));
    this.pauseBtn = makeButton(scene, 0, 0, 'II', cb.onPause, { w: 48, h: 48, size: 18, alpha: 0.7 });
    this.swapBtn = makeButton(scene, 0, 0, 'Swap', cb.onSwap, { w: 128, h: 52, size: 15, bg: 0x2a2410, alpha: 0.85 });
    this.swapBtn.setVisible(false);
    this.roomText = scene.add.text(0, 0, '', textStyle(12, COLORS.dim)).setOrigin(0.5, 0);
    this.roomText.setStroke('#000', px(3));
    this.bannerText = scene.add.text(0, 0, '', textStyle(54, COLORS.accentText)).setOrigin(0.5).setVisible(false);
    this.bannerText.setStroke('#000', px(8));
    layer.add([this.bannerText, this.bars, this.hpText, this.weaponIcon, this.weaponText, this.ammoText, this.pauseBtn, this.swapBtn, this.roomText]);
  }

  /** Big centred callout ("FIGHT!", countdown numbers, multi-kills). */
  banner(text: string, color: string = COLORS.accentText, duration = 1.1, size = 54) {
    const t = this.bannerText;
    this.bannerTween?.stop();
    t.setText(text).setColor(color).setFontSize(Math.round(px(size))).setVisible(true).setAlpha(1).setScale(1.6);
    t.setPosition(this.screen.w / 2, this.screen.h * 0.36);
    this.bannerTween = this.scene.tweens.add({
      targets: t,
      scale: 1,
      duration: 180,
      ease: 'Back.Out',
      onComplete: () => {
        this.bannerTween = this.scene.tweens.add({
          targets: t,
          alpha: 0,
          delay: duration * 1000,
          duration: 250,
          onComplete: () => t.setVisible(false),
        });
      },
    });
  }

  layout(w: number, h: number, safe: Insets) {
    this.screen.w = w;
    this.screen.h = h;
    this.bannerText.setPosition(w / 2, h * 0.36);
    this.origin.x = safe.left + px(10);
    this.origin.y = safe.top + px(10);
    this.pauseBtn.setPosition(w - safe.right - px(32), safe.top + px(32));
    this.swapBtn.setPosition(w - safe.right - px(96), h - safe.bottom - px(210));
    this.roomText.setPosition(w / 2, h - safe.bottom - px(20));
  }

  setRoom(name: string) {
    if (this.roomText.text !== name) this.roomText.setText(name);
  }

  setSwap(label: string | null) {
    this.swapBtn.setVisible(label !== null);
    if (label !== null) this.swapBtn.setLabel(label);
  }

  update(player: Character, dt: number) {
    const { x, y } = this.origin;
    const g = this.bars;
    g.clear();
    // HP bar
    const bw = px(150);
    const bh = px(14);
    this.shownHp += (player.hp - this.shownHp) * Math.min(1, dt * 6);
    const frac = Math.max(0, player.hp / player.maxHp);
    const lag = Math.max(0, this.shownHp / player.maxHp);
    g.fillStyle(0x000000, 0.55);
    g.fillRoundedRect(x - px(2), y - px(2), bw + px(4), bh + px(4), px(5));
    g.fillStyle(0xffffff, 0.35);
    g.fillRect(x, y, bw * Math.max(frac, lag), bh);
    g.fillStyle(frac > 0.5 ? 0x5ee36b : frac > 0.25 ? 0xffc93a : 0xff5a4f, 1);
    g.fillRect(x, y, bw * frac, bh);
    this.hpText.setPosition(x + px(6), y + bh / 2).setText(`${Math.ceil(Math.max(0, player.hp))}`);

    // Weapon panel
    const wy = y + bh + px(20);
    const id = player.weapon ? player.weapon.id : 'fists';
    const def = weaponDef(id);
    g.fillStyle(0x000000, 0.5);
    g.fillRoundedRect(x - px(2), wy - px(16), px(48), px(32), px(6));
    g.lineStyle(px(2), TIER_COLORS[def.tier], 0.9);
    g.strokeRoundedRect(x - px(2), wy - px(16), px(48), px(32), px(6));
    if (id !== this.lastWeapon) {
      this.lastWeapon = id;
      if (id === 'fists') this.weaponIcon.setVisible(false);
      else {
        setupWeaponImage(this.weaponIcon, id, px(0.62));
        this.weaponIcon.setVisible(true);
      }
      this.weaponText.setText(def.name);
    }
    if (id === 'fists') {
      g.fillStyle(0xffffff, 0.9);
      g.fillCircle(x + px(16), wy, px(5));
      g.fillCircle(x + px(28), wy, px(5));
    } else this.weaponIcon.setPosition(x + px(5), wy);
    this.weaponText.setPosition(x + px(54), wy - px(7));
    if (player.weapon && def.maxAmmo !== undefined) {
      const label = def.ammoLabel === 'fuel' ? 'Fuel' : 'Ammo';
      const val = def.ammoLabel === 'fuel' ? `${Math.ceil(player.weapon.ammo)}%` : `${player.weapon.ammo}/${def.maxAmmo}`;
      this.ammoText.setText(`${label} ${val}`);
    } else this.ammoText.setText(id === 'fists' ? 'Find a weapon!' : '');
    this.ammoText.setPosition(x + px(54), wy + px(9));
  }

  destroy() {
    this.layer.removeAll(true);
  }
}
