import Phaser from 'phaser';
import { qualityLevel } from './quality';
import { getDpr } from './display';
import { COLORS, makeButton, px, textStyle, type Button } from './ui';

/** Runtime debug switches (module singleton so they survive scene restarts). */
export const debugFlags = {
  enabled: false,
  hitboxes: true,
  vision: true,
  botStates: true,
  navGrid: false,
  paths: true,
  noise: true,
  seeAll: false,
  invincible: false,
  slowMo: false,
};

export type DebugFlagKey = Exclude<keyof typeof debugFlags, 'enabled'>;

export interface DebugAction {
  label: () => string;
  onClick: () => void;
}

/** Debug overlay: FPS counter, world-space drawings and a panel of toggles/actions. */
export class DebugOverlay {
  readonly gfx: Phaser.GameObjects.Graphics;
  private fpsText: Phaser.GameObjects.Text;
  private panel: Phaser.GameObjects.Container;
  private buttons: Array<{ btn: Button; label: () => string }> = [];
  private labels: Phaser.GameObjects.Text[] = [];
  private labelsUsed = 0;
  private fpsAcc = 0;
  private fpsFrames = 0;

  constructor(
    private scene: Phaser.Scene,
    private worldLayer: Phaser.GameObjects.Layer,
    private uiLayer: Phaser.GameObjects.Layer,
    private actions: DebugAction[],
  ) {
    this.gfx = scene.add.graphics();
    this.gfx.setDepth(1000);
    worldLayer.add(this.gfx);
    this.fpsText = scene.add.text(0, 0, 'FPS --', textStyle(13, '#7CFC00')).setOrigin(0, 0);
    this.fpsText.setStroke('#000', px(3));
    uiLayer.add(this.fpsText);
    this.panel = scene.add.container(0, 0);
    uiLayer.add(this.panel);
    this.buildPanel();
    this.applyVisibility();
  }

  static flagToggle(key: DebugFlagKey, name: string, after?: () => void): DebugAction {
    return {
      label: () => `${name}: ${debugFlags[key] ? 'ON' : 'off'}`,
      onClick: () => {
        debugFlags[key] = !debugFlags[key];
        after?.();
      },
    };
  }

  private buildPanel() {
    this.panel.removeAll(true);
    this.buttons = [];
    const cols = 3;
    const bw = 104;
    const bh = 40;
    this.actions.forEach((a, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const btn = makeButton(
        this.scene,
        px(bw / 2 + col * (bw + 4)),
        px(bh / 2 + row * (bh + 4)),
        a.label(),
        () => {
          a.onClick();
          this.refreshLabels();
        },
        { w: bw, h: bh, size: 11, bg: 0x101218, border: 0x7cfc00, alpha: 0.85 },
      );
      this.panel.add(btn);
      this.buttons.push({ btn, label: a.label });
    });
  }

  refreshLabels() {
    for (const b of this.buttons) b.btn.setLabel(b.label());
  }

  layout(safeLeft: number, safeTop: number) {
    this.fpsText.setPosition(safeLeft + px(8), safeTop + px(54));
    this.panel.setPosition(safeLeft + px(8), safeTop + px(76));
  }

  toggle() {
    debugFlags.enabled = !debugFlags.enabled;
    this.applyVisibility();
    this.refreshLabels();
  }

  private applyVisibility() {
    this.fpsText.setVisible(debugFlags.enabled);
    this.panel.setVisible(debugFlags.enabled);
    this.gfx.setVisible(debugFlags.enabled);
    if (!debugFlags.enabled) for (const l of this.labels) l.setVisible(false);
  }

  update(deltaMs: number) {
    this.fpsAcc += deltaMs;
    this.fpsFrames++;
    if (this.fpsAcc >= 500) {
      const fps = (this.fpsFrames * 1000) / this.fpsAcc;
      this.fpsText.setText(`FPS ${fps.toFixed(0)}  Q${qualityLevel()}  DPR ${getDpr()}`);
      this.fpsText.setColor(fps >= 55 ? '#7CFC00' : fps >= 40 ? COLORS.accentText : '#ff5a4f');
      this.fpsAcc = 0;
      this.fpsFrames = 0;
    }
    this.gfx.clear();
    for (let i = this.labelsUsed; i < this.labels.length; i++) this.labels[i].setVisible(false);
    this.labelsUsed = 0;
  }

  /** World-space debug text (call after update() each frame). */
  label(x: number, y: number, text: string, color = '#ffffff') {
    let t = this.labels[this.labelsUsed];
    if (!t) {
      t = this.scene.add.text(0, 0, '', { fontFamily: 'monospace', fontSize: '11px', color: '#fff' }).setOrigin(0.5, 1);
      t.setStroke('#000', 3);
      t.setDepth(1001);
      this.worldLayer.add(t);
      this.labels.push(t);
    }
    this.labelsUsed++;
    t.setVisible(true).setPosition(x, y).setText(text).setColor(color);
  }

  endFrame() {
    for (let i = this.labelsUsed; i < this.labels.length; i++) this.labels[i].setVisible(false);
  }

  destroy() {
    this.gfx.destroy();
    this.fpsText.destroy();
    this.panel.destroy(true);
    void this.uiLayer;
  }
}
