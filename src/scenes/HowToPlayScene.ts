import Phaser from 'phaser';
import { BOT, PLAYER } from '../config/game';
import { TIER_COLORS, weaponDef, type WeaponId } from '../config/weapons';
import { isTouchDevice, safeAreaGamePx } from '../render/display';
import { drawStickFigure, type FigurePose } from '../render/stickFigure';
import { COLORS, menuHeader, px, relayoutOnResize, textStyle } from '../render/ui';
import { fitScale, setupWeaponImage } from '../render/weaponArt';

const pose = (x: number, y: number, facing: number, radius: number, color: number, over: Partial<FigurePose> = {}): FigurePose => ({
  x,
  y,
  facing,
  radius,
  color,
  walkPhase: 0.8,
  moveFrac: 0.6,
  armStyle: 'fists',
  attackT: -1,
  swingArc: 0,
  punchSide: 0,
  flash: 0,
  alpha: 1,
  ...over,
});

/** Four illustrated cards: controls, vision, weapons, rounds. */
export class HowToPlayScene extends Phaser.Scene {
  constructor() {
    super('HowToPlay');
  }

  create() {
    const { width: w, height: h } = this.scale;
    const safe = safeAreaGamePx();
    this.cameras.main.setBackgroundColor(COLORS.bg);
    const top = menuHeader(this, 'How to Play', () => this.scene.start('Title'), safe.top, safe.left);
    const gap = px(10);
    const areaW = w - safe.left - safe.right - px(24);
    const cardW = (areaW - gap * 3) / 4;
    const cardH = h - top - safe.bottom - px(14);
    const x0 = safe.left + px(12);
    const picH = Math.min(cardH * 0.48, cardW * 0.8);
    const cards: Array<[string, string, (g: Phaser.GameObjects.Graphics, cx: number, cy: number, s: number) => void]> = [
      [
        'Move & attack',
        isTouchDevice()
          ? 'Left thumb moves. Right thumb aims; push past the ring to attack. Push farther to lob grenades farther.'
          : 'WASD to move, mouse to aim, click (hold) to attack. E swaps weapons, Esc pauses.',
        (g, cx, cy, s) => this.drawControls(g, cx, cy, s),
      ],
      [
        'Stay hidden',
        'You only see inside your cone (and right around you). Bots play by the same rules: sneak up behind them. Guns are loud; knives are quiet.',
        (g, cx, cy, s) => this.drawVision(g, cx, cy, s),
      ],
      [
        'Grab weapons',
        'Walk over a weapon to grab it; better ones swap in by themselves. Want a weaker one? Tap Swap (or E). Riskier rooms hold better gear. Health kits give +40.',
        (g, cx, cy, s) => this.drawWeapons(cx, cy, s, g),
      ],
      [
        'Clear the round',
        'Round 1 starts calm; the fight begins when you grab a weapon. Only your kills count. Hit the target to clear the round and keep your weapon.',
        (g, cx, cy, s) => this.drawRound(g, cx, cy, s),
      ],
    ];
    cards.forEach(([title, body, art], i) => {
      const cx = x0 + cardW * i + gap * i + cardW / 2;
      const g = this.add.graphics();
      g.fillStyle(COLORS.panel, 1);
      g.fillRoundedRect(cx - cardW / 2, top, cardW, cardH, px(12));
      g.fillStyle(0x0f1116, 1);
      g.fillRoundedRect(cx - cardW / 2 + px(6), top + px(6), cardW - px(12), picH, px(9));
      const art2 = this.add.graphics();
      const clip = this.make.graphics({}, false);
      clip.fillStyle(0xffffff, 1);
      clip.fillRoundedRect(cx - cardW / 2 + px(6), top + px(6), cardW - px(12), picH, px(9));
      art2.setMask(clip.createGeometryMask());
      art(art2, cx, top + px(6) + picH / 2, Math.min(cardW / px(190), picH / px(120)));
      this.add.text(cx, top + picH + px(22), title, textStyle(16, COLORS.accentText)).setOrigin(0.5);
      this.add
        .text(cx, top + picH + px(38), body, textStyle(12, COLORS.text, false))
        .setOrigin(0.5, 0)
        .setAlign('center')
        .setWordWrapWidth(cardW - px(16), true)
        .setLineSpacing(px(1));
    });
    relayoutOnResize(this);
  }

  private drawControls(g: Phaser.GameObjects.Graphics, cx: number, cy: number, s: number) {
    const r = px(26) * s;
    const stick = (x: number, kx: number, ky: number, ring: boolean) => {
      g.lineStyle(px(2), 0xffffff, 0.35);
      g.strokeCircle(x, cy, r);
      if (ring) {
        g.lineStyle(px(1.5), 0xff5a4f, 0.5);
        g.strokeCircle(x, cy, r * 0.55);
      }
      g.fillStyle(0xffffff, 0.75);
      g.fillCircle(x + kx * r, cy + ky * r, r * 0.42);
    };
    stick(cx - px(48) * s, 0.45, -0.35, false);
    stick(cx + px(48) * s, 0.75, 0.1, true);
    g.fillStyle(0xffffff, 0.6);
    // little arrows hinting at direction
    g.fillTriangle(cx - px(48) * s, cy - r - px(10) * s, cx - px(54) * s, cy - r - px(2) * s, cx - px(42) * s, cy - r - px(2) * s);
    g.fillStyle(0xff5a4f, 0.85);
    g.fillTriangle(cx + px(48) * s + r + px(10) * s, cy, cx + px(48) * s + r + px(2) * s, cy - px(6) * s, cx + px(48) * s + r + px(2) * s, cy + px(6) * s);
  }

  private drawVision(g: Phaser.GameObjects.Graphics, cx: number, cy: number, s: number) {
    const ox = cx - px(62) * s;
    const range = px(118) * s;
    g.fillStyle(0x1a1c22, 1);
    g.fillRect(cx - px(88) * s, cy - px(52) * s, px(176) * s, px(104) * s);
    g.fillStyle(0xd9b98a, 0.85);
    g.slice(ox, cy, range, -0.87, 0.87, false);
    g.fillPath();
    g.fillCircle(ox, cy, px(16) * s);
    // a bot inside the cone (visible) and one outside (hidden, just a faint outline)
    drawStickFigure(g, pose(ox + px(92) * s, cy + px(14) * s, Math.PI, px(11) * s, BOT.colors[0]));
    g.lineStyle(px(1.5), 0xffffff, 0.25);
    g.strokeCircle(ox + px(20) * s, cy - px(42) * s, px(10) * s);
    g.fillStyle(0xffffff, 0.35);
    g.fillCircle(ox + px(20) * s, cy - px(42) * s, px(2) * s);
    drawStickFigure(g, pose(ox, cy, 0, px(11) * s, PLAYER.color));
  }

  private drawWeapons(cx: number, cy: number, s: number, g: Phaser.GameObjects.Graphics) {
    const ids: WeaponId[] = ['pan', 'pistol', 'shotgun', 'flamethrower'];
    ids.forEach((id, i) => {
      const x = cx + (i - 1.5) * px(42) * s;
      const y = cy + (i % 2 === 0 ? -px(10) : px(12)) * s;
      const tier = weaponDef(id).tier;
      g.fillStyle(TIER_COLORS[tier], 0.22);
      g.fillCircle(x, y, px(19) * s);
      g.lineStyle(px(1.5), TIER_COLORS[tier], 0.9);
      g.strokeCircle(x, y, px(19) * s);
      const img = this.add.image(x, y, '__DEFAULT').setRotation(-0.5);
      setupWeaponImage(img, id, px(fitScale(id, 30)) * s);
      img.setOrigin(0.5, 0.5);
    });
    // health kit
    const hx = cx;
    const hy = cy + px(40) * s;
    g.fillStyle(0xffffff, 1);
    g.fillRoundedRect(hx - px(11) * s, hy - px(8) * s, px(22) * s, px(16) * s, px(3) * s);
    g.fillStyle(0xe53935, 1);
    g.fillRect(hx - px(2.5) * s, hy - px(6) * s, px(5) * s, px(12) * s);
    g.fillRect(hx - px(6) * s, hy - px(2.5) * s, px(12) * s, px(5) * s);
  }

  private drawRound(g: Phaser.GameObjects.Graphics, cx: number, cy: number, s: number) {
    const t = this.add.text(cx, cy - px(34) * s, 'Kills 4/5', textStyle(18 * s, COLORS.text)).setOrigin(0.5);
    t.setStroke('#000', px(4));
    drawStickFigure(g, pose(cx - px(28) * s, cy + px(18) * s, 0.2, px(13) * s, PLAYER.color, { armStyle: 'melee', attackT: 0.55, swingArc: 1.6 }));
    // a fallen bot, limbs scattered
    const bx = cx + px(34) * s;
    const by = cy + px(24) * s;
    g.lineStyle(px(3) * s, BOT.colors[2], 0.9);
    g.lineBetween(bx - px(12) * s, by, bx + px(8) * s, by + px(4) * s);
    g.lineBetween(bx + px(14) * s, by - px(12) * s, bx + px(22) * s, by - px(4) * s);
    g.lineBetween(bx - px(4) * s, by + px(12) * s, bx + px(6) * s, by + px(16) * s);
    g.fillStyle(BOT.colors[2], 0.9);
    g.fillCircle(bx + px(16) * s, by + px(2) * s, px(5) * s);
  }
}
