import Phaser from 'phaser';
import { PLAYER } from '../config/game';
import { TIER_COLORS, weaponDef } from '../config/weapons';
import type { Character, Pickup, Projectile } from '../sim/entities';
import type { World } from '../sim/world';
import { Effects } from './effects';
import { drawStickFigure } from './stickFigure';
import { drawWeaponArt, setupWeaponImage } from './weaponArt';

/** Draws dynamic world entities each frame (only what the player can currently see). */
export class WorldRenderer {
  private pickupGfx: Phaser.GameObjects.Graphics;
  private pickupLayer: Phaser.GameObjects.Layer;
  private pickupImages = new Map<number, Phaser.GameObjects.Image>();
  private charGfx: Phaser.GameObjects.Graphics;
  private projGfx: Phaser.GameObjects.Graphics;
  readonly effects: Effects;
  private fxAbove: Phaser.GameObjects.Layer;
  seeAll = false;

  constructor(
    private scene: Phaser.Scene,
    layer: Phaser.GameObjects.Layer,
    private world: World,
  ) {
    const below = scene.add.layer();
    layer.add(below);
    this.pickupGfx = scene.add.graphics();
    layer.add(this.pickupGfx);
    this.pickupLayer = scene.add.layer();
    layer.add(this.pickupLayer);
    this.charGfx = scene.add.graphics();
    layer.add(this.charGfx);
    this.projGfx = scene.add.graphics();
    layer.add(this.projGfx);
    this.fxAbove = scene.add.layer();
    layer.add(this.fxAbove);
    this.effects = new Effects(scene, below, this.fxAbove, {
      isVisible: (x, y) => this.isVisible(x, y, 0),
      charPos: (id) => this.world.charById(id),
    });
  }

  /** Extra layer drawn above characters (flames, glows). */
  get aboveLayer() {
    return this.fxAbove;
  }

  isVisible(x: number, y: number, r: number): boolean {
    return this.seeAll || this.world.isVisibleToPlayer(x, y, r);
  }

  render(time: number) {
    this.renderPickups(time);
    const g = this.charGfx;
    g.clear();
    for (const c of this.world.chars) {
      if (!c.alive) continue;
      if (c !== this.world.player && !this.isVisible(c.x, c.y, c.radius)) continue;
      this.drawCharacter(g, c);
    }
    this.renderProjectiles();
    this.effects.render();
  }

  private renderPickups(time: number) {
    const g = this.pickupGfx;
    g.clear();
    const seen = new Set<number>();
    for (const p of this.world.pickups.items) {
      const show = p.active && this.isVisible(p.x, p.y, 8);
      if (!show) continue;
      seen.add(p.id);
      this.drawPickup(g, p, time);
    }
    for (const [id, img] of this.pickupImages) if (!seen.has(id)) img.setVisible(false);
  }

  private drawPickup(g: Phaser.GameObjects.Graphics, p: Pickup, time: number) {
    const pop = Math.min(1, p.age * 4);
    if (p.kind === 'weapon' && p.weapon) {
      const def = weaponDef(p.weapon.id);
      const color = TIER_COLORS[def.tier];
      const pulse = 0.5 + 0.5 * Math.sin(time * 4 + p.id);
      g.fillStyle(color, 0.16 + 0.1 * pulse);
      g.fillCircle(p.x, p.y, 22 * pop);
      g.lineStyle(2, color, 0.75);
      g.strokeCircle(p.x, p.y, 20 * pop);
      let img = this.pickupImages.get(p.id);
      if (!img) {
        img = this.scene.add.image(0, 0, '__DEFAULT');
        this.pickupLayer.add(img);
        this.pickupImages.set(p.id, img);
      }
      if (img.getData('w') !== p.weapon.id) {
        setupWeaponImage(img, p.weapon.id, 1);
        img.setData('w', p.weapon.id);
      }
      // Centre the art on the pickup: shift by half the weapon length along its angle.
      const ang = -0.5 + Math.sin(time * 1.5 + p.id) * 0.15;
      const half = 18;
      img.setPosition(p.x - Math.cos(ang) * half, p.y - Math.sin(ang) * half);
      img.setRotation(ang);
      img.setScale((pop * 1.35) / 2);
      img.setVisible(true);
    } else if (p.kind === 'health') {
      const bob = Math.sin(time * 3 + p.id) * 2;
      g.fillStyle(0x3fe07a, 0.18);
      g.fillCircle(p.x, p.y, 20 * pop);
      g.fillStyle(0xffffff, 1);
      g.fillRoundedRect(p.x - 12 * pop, p.y - 10 * pop + bob, 24 * pop, 20 * pop, 4);
      g.lineStyle(1.5, 0x000000, 0.6);
      g.strokeRoundedRect(p.x - 12 * pop, p.y - 10 * pop + bob, 24 * pop, 20 * pop, 4);
      g.fillStyle(0xe74c3c, 1);
      g.fillRect(p.x - 2.5 * pop, p.y - 7 * pop + bob, 5 * pop, 14 * pop);
      g.fillRect(p.x - 7 * pop, p.y - 2.5 * pop + bob, 14 * pop, 5 * pop);
    }
  }

  private drawCharacter(g: Phaser.GameObjects.Graphics, c: Character) {
    if (c.kind === 'player') {
      g.lineStyle(2, PLAYER.ringColor, 0.55);
      g.strokeCircle(c.x, c.y, c.radius + 6);
    }
    const def = weaponDef(c.weapon ? c.weapon.id : 'fists');
    const animDur = def.type === 'melee' ? (def.windup ?? 0.1) + 0.12 : Math.min(0.12, def.cooldown);
    const attackT = c.attackAnim < animDur ? c.attackAnim / animDur : c.firing ? (c.attackAnim % 0.1) / 0.1 : -1;
    const anchor = drawStickFigure(g, {
      x: c.x,
      y: c.y,
      facing: c.facing,
      radius: c.radius,
      color: c.kind === 'dummy' ? 0xc8a165 : c.color,
      walkPhase: c.walkPhase,
      moveFrac: c.moveFrac,
      armStyle: def.hold,
      attackT,
      swingArc: ((def.arcDeg ?? 90) * Math.PI) / 180,
      punchSide: c.punchSide,
      flash: c.hitFlash,
      alpha: 1,
    });
    if (c.weapon) {
      g.save();
      g.translateCanvas(anchor.x, anchor.y);
      g.rotateCanvas(anchor.angle);
      const s = c.radius / 16;
      g.scaleCanvas(s, s);
      drawWeaponArt(g, c.weapon.id);
      g.restore();
    }
    if (c.kind === 'dummy') {
      g.lineStyle(2, 0x7a5a30, 1);
      g.strokeCircle(c.x, c.y, c.radius + 2);
    }
    // Small health bar over damaged non-player characters.
    if (c.kind !== 'player' && c.hp < c.maxHp) {
      const w = 30;
      const frac = Math.max(0, c.hp / c.maxHp);
      g.fillStyle(0x000000, 0.6);
      g.fillRect(c.x - w / 2 - 1, c.y - c.radius - 14, w + 2, 6);
      g.fillStyle(frac > 0.5 ? 0x5ee36b : frac > 0.25 ? 0xffc93a : 0xff5a4f, 1);
      g.fillRect(c.x - w / 2, c.y - c.radius - 13, w * frac, 4);
    }
  }

  private renderProjectiles() {
    const g = this.projGfx;
    g.clear();
    for (const p of this.world.projectiles.items) {
      if (!p.active || !this.isVisible(p.x, p.y, 0)) continue;
      this.drawProjectile(g, p);
    }
  }

  private drawProjectile(g: Phaser.GameObjects.Graphics, p: Projectile) {
    const sp = Math.hypot(p.vx, p.vy) || 1;
    const dx = p.vx / sp;
    const dy = p.vy / sp;
    switch (p.kind) {
      case 'bullet':
      case 'pellet': {
        const len = p.kind === 'bullet' ? 18 : 10;
        g.lineStyle(2.5, 0xfff3b0, 0.95);
        g.lineBetween(p.x - dx * len, p.y - dy * len, p.x, p.y);
        g.fillStyle(0xffffff, 1);
        g.fillCircle(p.x, p.y, 1.8);
        break;
      }
      case 'nail':
        g.lineStyle(2, 0xc0c8d0, 1);
        g.lineBetween(p.x - dx * 9, p.y - dy * 9, p.x, p.y);
        break;
      case 'bolt':
        g.lineStyle(3, 0x8a5a2b, 1);
        g.lineBetween(p.x - dx * 22, p.y - dy * 22, p.x, p.y);
        g.fillStyle(0xdfe6ea, 1);
        g.fillTriangle(p.x + dx * 5, p.y + dy * 5, p.x - dy * 3, p.y + dx * 3, p.x + dy * 3, p.y - dx * 3);
        break;
      case 'grenade':
        g.fillStyle(0x3d4a26, 1);
        g.fillCircle(p.x, p.y, 6);
        g.lineStyle(1.5, 0x000000, 0.8);
        g.strokeCircle(p.x, p.y, 6);
        g.fillStyle(p.fuse % 0.25 < 0.12 ? 0xff3b30 : 0x550000, 1);
        g.fillCircle(p.x, p.y, 2);
        break;
    }
  }

  destroy() {
    this.effects.destroy();
  }
}
