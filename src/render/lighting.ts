import Phaser from 'phaser';
import { DISPLAY, PERF } from '../config/game';
import { getDpr } from './display';
import { qualityLevel } from './quality';
import type { GameMap } from '../maps/loader';
import type { Vec2 } from '../sim/vec';
import type { VisionShape } from '../systems/visibility';

export interface LightSource {
  x: number;
  y: number;
  radius: number;
  intensity: number; // 0..1
}

/**
 * Darkness + fog-of-war.
 *
 * - `memory` is a low-res world-space texture: every frame the visible polygons are painted into it, so the
 *   layout the player has seen this round stays faintly visible.
 * - `dark` is a half-res screen-space texture filled black, then: memory is partially erased (remembered
 *   areas become dim instead of black), the current visible polygons are fully erased, and light sources
 *   erase soft circles (so fire and explosions glow outside the cone).
 */
export class FogRenderer {
  private dark: Phaser.GameObjects.RenderTexture;
  private memory: Phaser.GameObjects.RenderTexture;
  private memImage: Phaser.GameObjects.Image;
  private memGfx: Phaser.GameObjects.Graphics;
  private polyGfx: Phaser.GameObjects.Graphics;
  private lightImg: Phaser.GameObjects.Image;
  private tmp: Vec2[] = [];
  enabled = true;

  constructor(
    private scene: Phaser.Scene,
    uiLayer: Phaser.GameObjects.Layer,
    private map: GameMap,
  ) {
    const mr = DISPLAY.memoryResolution;
    this.memory = scene.make.renderTexture({ width: Math.ceil(map.width * mr), height: Math.ceil(map.height * mr) }, false);
    this.memory.clear();
    this.memImage = scene.make.image({ key: this.memory.texture.key }, false).setOrigin(0, 0);
    this.memGfx = scene.make.graphics({}, false);
    this.polyGfx = scene.make.graphics({}, false);
    this.lightImg = scene.make.image({ key: 'light' }, false);
    const { w, h } = this.fogSize();
    this.dark = scene.add.renderTexture(0, 0, w, h).setOrigin(0, 0);
    this.dark.setScale(1 / this.fr);
    uiLayer.add(this.dark);
  }

  /** Fog pixels per canvas pixel: CSS-relative, scaled down by the quality level. */
  private fr = 0.5;
  private frame = 0;
  private lastMem = { x: NaN, y: NaN, cx: NaN, cy: NaN };

  private fogSize() {
    this.fr = Math.min(DISPLAY.maxFogResolution, DISPLAY.fogResolution / getDpr()) * PERF.fogScale[qualityLevel()];
    return {
      w: Math.max(2, Math.ceil(this.scene.scale.width * this.fr)),
      h: Math.max(2, Math.ceil(this.scene.scale.height * this.fr)),
    };
  }

  resize() {
    const { w, h } = this.fogSize();
    this.dark.resize(w, h);
    this.dark.setScale(1 / this.fr);
  }

  /** Adds the visible region to the fog-of-war memory (throttled; skipped while standing still). */
  remember(vision: VisionShape) {
    this.frame++;
    const m = this.lastMem;
    // The cone's middle vertex moves when the player turns, so origin + that point detect any change of view.
    const mid = vision.cone[vision.cone.length >> 1] ?? { x: 0, y: 0 };
    const still = Math.abs(vision.originX - m.x) < 2 && Math.abs(vision.originY - m.y) < 2 && Math.abs(mid.x - m.cx) < 3 && Math.abs(mid.y - m.cy) < 3;
    if (still || this.frame % PERF.memoryEvery[qualityLevel()] !== 0) return;
    m.x = vision.originX;
    m.y = vision.originY;
    m.cx = mid.x;
    m.cy = mid.y;
    const g = this.memGfx;
    const mr = DISPLAY.memoryResolution;
    g.clear();
    g.fillStyle(0xffffff, 1);
    this.fillScaled(g, vision.cone, mr, 0, 0);
    this.fillScaled(g, vision.aware, mr, 0, 0);
    this.memory.draw(g);
  }

  private fillScaled(g: Phaser.GameObjects.Graphics, poly: Vec2[], s: number, offX: number, offY: number) {
    if (poly.length < 3) return;
    const tmp = this.tmp;
    while (tmp.length < poly.length) tmp.push({ x: 0, y: 0 });
    for (let i = 0; i < poly.length; i++) {
      tmp[i].x = (poly[i].x - offX) * s;
      tmp[i].y = (poly[i].y - offY) * s;
    }
    g.beginPath();
    g.moveTo(tmp[0].x, tmp[0].y);
    for (let i = 1; i < poly.length; i++) g.lineTo(tmp[i].x, tmp[i].y);
    g.closePath();
    g.fillPath();
  }

  render(cam: Phaser.Cameras.Scene2D.Camera, visions: VisionShape[], lights: readonly LightSource[]) {
    this.dark.setVisible(this.enabled);
    if (!this.enabled) return;
    const fr = this.fr;
    const k = cam.zoom * fr; // world px -> fog px
    const vx = cam.worldView.x;
    const vy = cam.worldView.y;
    const rt = this.dark;
    rt.clear();
    rt.fill(0x000000, DISPLAY.unexploredDarkness);

    // Remembered areas: remove part of the darkness.
    const mr = DISPLAY.memoryResolution;
    this.memImage.setScale(k / mr);
    this.memImage.setAlpha(1 - DISPLAY.rememberedDarkness / DISPLAY.unexploredDarkness);
    rt.erase(this.memImage, -vx * k, -vy * k);

    // Currently visible: remove all of it.
    const g = this.polyGfx;
    g.clear();
    g.fillStyle(0xffffff, 1);
    for (const v of visions) {
      this.fillScaled(g, v.cone, k, vx, vy);
      this.fillScaled(g, v.aware, k, vx, vy);
    }
    rt.erase(g);

    // Light sources glow through the dark.
    const img = this.lightImg;
    for (const l of lights) {
      if (l.intensity <= 0.01) continue;
      const size = (l.radius * 2 * k) / 256;
      img.setScale(size);
      img.setAlpha(Math.min(1, l.intensity));
      rt.erase(img, (l.x - vx) * k, (l.y - vy) * k);
    }
  }

  destroy() {
    this.dark.destroy();
    this.memImage.destroy();
    this.memory.destroy();
    this.memGfx.destroy();
    this.polyGfx.destroy();
    this.lightImg.destroy();
    void this.map;
  }
}
