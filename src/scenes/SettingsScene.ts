import Phaser from 'phaser';
import { getDpr, safeAreaGamePx } from '../render/display';
import { COLORS, drawMeter, drawPanel, makeButton, makeStepper, menuHeader, px, relayoutOnResize, textStyle } from '../render/ui';
import { resetAllStats } from '../stats/highScores';
import { settings, type JoystickSize, type Settings, type TouchControlsMode } from '../stats/settings';

export interface SettingsData {
  /** Where Back returns to. Opened from Pause, the game stays paused underneath. */
  from?: 'Title' | 'Pause';
  confirmReset?: boolean;
  resetDone?: boolean;
}

const SIZES: JoystickSize[] = ['small', 'medium', 'large'];
const TOUCH: TouchControlsMode[] = ['auto', 'on', 'off'];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export class SettingsScene extends Phaser.Scene {
  constructor() {
    super('Settings');
  }

  create(data: SettingsData) {
    const from = data.from ?? 'Title';
    const { width: w, height: h } = this.scale;
    const safe = safeAreaGamePx();
    this.cameras.main.setBackgroundColor(from === 'Pause' ? 'rgba(0,0,0,0)' : COLORS.bg);
    if (from === 'Pause') {
      const g = this.add.graphics();
      g.fillStyle(COLORS.bg, 0.96);
      g.fillRect(0, 0, w, h);
    }
    const back = () => {
      if (from === 'Pause') {
        this.scene.stop();
        this.scene.launch('Pause');
      } else {
        this.scene.start('Title');
      }
    };
    const top = menuHeader(this, 'Settings', back, safe.top, safe.left);
    const s = settings();

    const colW = Math.min((w - safe.left - safe.right) / 2 - px(24), px(380));
    const leftX = w / 2 - colW / 2 - px(12);
    const rightX = w / 2 + colW / 2 + px(12);
    const rowH = Math.min(px(56), (h - top - safe.bottom - px(8)) / 4);
    const rowY = (i: number) => top + rowH * (i + 0.5);
    const ctrlW = Math.min(190, colW / getDpr() - 120);
    const meters = this.add.graphics();

    const row = (x: number, i: number, label: string) =>
      this.add.text(x - colW / 2, rowY(i), label, textStyle(16, COLORS.dim, false)).setOrigin(0, 0.5);
    const ctrlX = (x: number) => x + colW / 2 - px(ctrlW) / 2;

    const volume = (x: number, i: number, label: string, key: 'masterVolume' | 'sfxVolume') => {
      row(x, i, label);
      makeStepper(this, ctrlX(x), rowY(i), ctrlW, () => `${Math.round(s.get()[key] * 100)}%`, (dir) => {
        s.set(key, Math.round((s.get()[key] + dir * 0.1) * 10) / 10);
        paintMeters();
      });
    };
    const toggle = (x: number, i: number, label: string, key: 'screenShake' | 'vibration' | 'aimAssist') => {
      row(x, i, label);
      const b = makeButton(this, ctrlX(x), rowY(i), s.get()[key] ? 'On' : 'Off', () => {
        s.set(key, !s.get()[key]);
        b.setLabel(s.get()[key] ? 'On' : 'Off');
        if (key === 'vibration' && s.get().vibration) navigator.vibrate?.(30);
      }, { w: ctrlW, h: 48, size: 17 });
    };
    const choice = <K extends 'joystickSize' | 'touchControls'>(x: number, i: number, label: string, key: K, options: Settings[K][]) => {
      row(x, i, label);
      makeStepper(this, ctrlX(x), rowY(i), ctrlW, () => cap(String(s.get()[key])), (dir) => {
        const idx = options.indexOf(s.get()[key]);
        s.set(key, options[(idx + dir + options.length) % options.length]);
      });
    };
    const paintMeters = () => {
      meters.clear();
      drawMeter(meters, ctrlX(leftX), rowY(0) + px(17), ctrlW - 110, s.get().masterVolume);
      drawMeter(meters, ctrlX(leftX), rowY(1) + px(17), ctrlW - 110, s.get().sfxVolume);
    };

    volume(leftX, 0, 'Master volume', 'masterVolume');
    volume(leftX, 1, 'Sound effects', 'sfxVolume');
    toggle(leftX, 2, 'Screen shake', 'screenShake');
    toggle(leftX, 3, 'Vibration', 'vibration');
    choice(rightX, 0, 'Joystick size', 'joystickSize', SIZES);
    choice(rightX, 1, 'Touch controls', 'touchControls', TOUCH);
    this.add
      .text(rightX - colW / 2, rowY(1) + px(16), 'Auto = sticks on touch screens', textStyle(11, COLORS.dim, false))
      .setOrigin(0, 0.5);
    toggle(rightX, 2, 'Aim assist (touch)', 'aimAssist');
    paintMeters();

    const reset = makeButton(this, rightX, rowY(3), data.resetDone ? 'Stats reset' : 'Reset stats…', () => {
      this.scene.restart({ ...data, confirmReset: true, resetDone: false });
    }, { w: Math.min(220, colW / getDpr()), h: 48, size: 16, border: COLORS.danger });
    if (data.resetDone) reset.setEnabled(false);

    if (data.confirmReset) this.showConfirm(data);
    relayoutOnResize(this);
  }

  private showConfirm(data: SettingsData) {
    const { width: w, height: h } = this.scale;
    const pw = Math.min(w * 0.86, px(400));
    const ph = Math.min(h * 0.8, px(200));
    const blocker = this.add.zone(w / 2, h / 2, w, h).setInteractive(); // swallow taps behind the dialog
    blocker.setDepth(10);
    const g = drawPanel(this, w / 2, h / 2, pw, ph, 0.7).setDepth(10);
    g.lineStyle(px(2), COLORS.danger, 1);
    g.strokeRoundedRect(w / 2 - pw / 2, h / 2 - ph / 2, pw, ph, px(16));
    this.add.text(w / 2, h / 2 - ph / 2 + px(34), 'Reset all stats?', textStyle(22, '#ff8a80')).setOrigin(0.5).setDepth(11);
    this.add
      .text(w / 2, h / 2 - px(14), 'Lifetime stats and high scores will be erased.\nThis cannot be undone.', textStyle(14, COLORS.dim, false))
      .setOrigin(0.5)
      .setAlign('center')
      .setDepth(11);
    const by = h / 2 + ph / 2 - px(40);
    makeButton(this, w / 2 - px(85), by, 'Cancel', () => this.scene.restart({ ...data, confirmReset: false }), { w: 150, h: 48, size: 18 }).setDepth(11);
    makeButton(this, w / 2 + px(85), by, 'Reset', () => {
      resetAllStats();
      this.scene.restart({ ...data, confirmReset: false, resetDone: true });
    }, { w: 150, h: 48, size: 18, bg: 0x3a1512, border: COLORS.danger }).setDepth(11);
  }
}

