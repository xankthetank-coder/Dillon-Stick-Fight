import Phaser from 'phaser';
import { PLAYER } from '../config/game';
import type { Character } from '../sim/entities';
import type { World } from '../sim/world';
import { drawStickFigure } from './stickFigure';

/** Draws dynamic world entities each frame. */
export class WorldRenderer {
  private charGfx: Phaser.GameObjects.Graphics;

  constructor(
    scene: Phaser.Scene,
    layer: Phaser.GameObjects.Layer,
    private world: World,
  ) {
    this.charGfx = scene.add.graphics();
    layer.add(this.charGfx);
  }

  render() {
    const g = this.charGfx;
    g.clear();
    for (const c of this.world.chars) {
      if (!c.alive) continue;
      this.drawCharacter(g, c);
    }
  }

  private drawCharacter(g: Phaser.GameObjects.Graphics, c: Character) {
    if (c.kind === 'player') {
      g.lineStyle(2, PLAYER.ringColor, 0.55);
      g.strokeCircle(c.x, c.y, c.radius + 5);
    }
    drawStickFigure(g, {
      x: c.x,
      y: c.y,
      facing: c.facing,
      radius: c.radius,
      color: c.color,
      walkPhase: c.walkPhase,
      moveFrac: c.moveFrac,
      armStyle: 'fists',
      attackT: -1,
      swingArc: 0,
      punchSide: 0,
      flash: 0,
      alpha: 1,
    });
  }
}
