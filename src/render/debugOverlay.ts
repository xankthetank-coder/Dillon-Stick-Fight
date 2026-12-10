import Phaser from 'phaser';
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
  private fpsAcc = 0;
  private fpsFrames = 0;

  constructor(
    private scene: Phaser.Scene,
    worldLayer: Phaser.GameObjects.Layer,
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
  }

  update(deltaMs: number) {
    this.fpsAcc += deltaMs;
    this.fpsFrames++;
    if (this.fpsAcc >= 500) {
      const fps = (this.fpsFrames * 1000) / this.fpsAcc;
      this.fpsText.setText(`FPS ${fps.toFixed(0)}`);
      this.fpsText.setColor(fps >= 55 ? '#7CFC00' : fps >= 40 ? COLORS.accentText : '#ff5a4f');
      this.fpsAcc = 0;
      this.fpsFrames = 0;
    }
    this.gfx.clear();
  }

  destroy() {
    this.gfx.destroy();
    this.fpsText.destroy();
    this.panel.destroy(true);
    void this.uiLayer;
  }
}
