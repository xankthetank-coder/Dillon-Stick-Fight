import Phaser from 'phaser';
import { INPUT } from '../config/game';
import { getDpr } from './display';
import { audio } from '../audio/engine';
import { playUi } from '../audio/sfx';

export const FONT = '"Trebuchet MS", "Segoe UI", Roboto, system-ui, sans-serif';
export const COLORS = {
  bg: 0x14161c,
  panel: 0x1d2029,
  accent: 0xffd447,
  accentText: '#ffd447',
  danger: 0xff5a4f,
  text: '#f4f4f4',
  dim: '#9aa0ad',
} as const;

/** CSS px -> game px. */
export function px(n: number): number {
  return n * getDpr();
}

export function textStyle(sizeCss: number, color: string = COLORS.text, bold = true): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: FONT,
    fontSize: `${Math.round(px(sizeCss))}px`,
    color,
    fontStyle: bold ? 'bold' : 'normal',
  };
}

export interface ButtonOptions {
  w?: number; // CSS px
  h?: number; // CSS px
  size?: number; // font size CSS px
  bg?: number;
  fg?: string;
  border?: number;
  alpha?: number;
}

export type Button = Phaser.GameObjects.Container & { setLabel(t: string): void; setEnabled(e: boolean): void };

/** A rounded button with a large hit area (>= 48 CSS px) that fires on release. */
export function makeButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  onClick: () => void,
  opts: ButtonOptions = {},
): Button {
  const w = px(Math.max(opts.w ?? 200, INPUT.minTouchTarget));
  const h = px(Math.max(opts.h ?? 52, INPUT.minTouchTarget));
  const bg = opts.bg ?? COLORS.panel;
  const border = opts.border ?? COLORS.accent;
  const gfx = scene.add.graphics();
  const txt = scene.add.text(0, 0, label, textStyle(opts.size ?? 20, opts.fg ?? COLORS.text)).setOrigin(0.5);
  const c = scene.add.container(x, y, [gfx, txt]) as Button;
  let enabled = true;
  const paint = (pressed: boolean) => {
    gfx.clear();
    gfx.fillStyle(pressed ? border : bg, enabled ? (opts.alpha ?? 0.92) : 0.4);
    gfx.fillRoundedRect(-w / 2, -h / 2, w, h, px(10));
    gfx.lineStyle(px(2), border, enabled ? 1 : 0.35);
    gfx.strokeRoundedRect(-w / 2, -h / 2, w, h, px(10));
    txt.setColor(pressed ? '#14161c' : (opts.fg ?? COLORS.text));
    txt.setAlpha(enabled ? 1 : 0.45);
  };
  paint(false);
  c.setSize(w, h);
  // Container hit areas are measured from the top-left of its size box (its display origin is the centre),
  // so the rectangle starts at 0,0, not -w/2,-h/2. A centred rectangle only covers the top-left quarter.
  c.setInteractive(new Phaser.Geom.Rectangle(0, 0, w, h), Phaser.Geom.Rectangle.Contains);
  if (c.input) c.input.cursor = 'pointer';
  let down = false;
  c.on('pointerdown', () => {
    if (!enabled) return;
    down = true;
    paint(true);
  });
  c.on('pointerout', () => {
    down = false;
    paint(false);
  });
  c.on('pointerup', () => {
    if (!enabled || !down) return;
    down = false;
    paint(false);
    playUi(audio(), 'ui', 0.55);
    onClick();
  });
  c.setLabel = (t: string) => txt.setText(t);
  c.setEnabled = (e: boolean) => {
    enabled = e;
    paint(false);
  };
  return c;
}

/** Draws a full-screen dim backdrop + rounded panel; returns the graphics. */
export function drawPanel(scene: Phaser.Scene, cx: number, cy: number, w: number, h: number, dim = 0.6) {
  const g = scene.add.graphics();
  g.fillStyle(0x000000, dim);
  g.fillRect(0, 0, scene.scale.width, scene.scale.height);
  g.fillStyle(COLORS.panel, 0.96);
  g.fillRoundedRect(cx - w / 2, cy - h / 2, w, h, px(16));
  g.lineStyle(px(2), COLORS.accent, 1);
  g.strokeRoundedRect(cx - w / 2, cy - h / 2, w, h, px(16));
  return g;
}

/** Restarts a menu scene when the canvas is resized so its layout stays correct. */
export function relayoutOnResize(scene: Phaser.Scene) {
  const handler = () => scene.scene.restart(scene.scene.settings.data);
  scene.scale.once('resize', handler);
  scene.events.once('shutdown', () => scene.scale.off('resize', handler));
}

/**
 * Standard menu screen header: title centred at the top and a "‹ Back" button at the top-left
 * (Esc also goes back). Returns the y (game px) where content can start.
 */
export function menuHeader(scene: Phaser.Scene, title: string, onBack: () => void, safeTop = 0, safeLeft = 0): number {
  const { width: w } = scene.scale;
  const y = safeTop + px(34);
  scene.add.text(w / 2, y, title, textStyle(28, COLORS.accentText)).setOrigin(0.5).setStroke('#000', px(5));
  makeButton(scene, safeLeft + px(16 + 50), y, '‹ Back', onBack, { w: 100, h: 48, size: 18 });
  scene.input.keyboard?.once('keydown-ESC', onBack);
  return y + px(36);
}

/**
 * A "< value >" selector: two 48px arrow buttons around a value label. Used for options and volume.
 * `render` returns the label for the current value; `step(dir)` changes it.
 */
export function makeStepper(
  scene: Phaser.Scene,
  x: number,
  y: number,
  widthCss: number,
  render: () => string,
  step: (dir: -1 | 1) => void,
) {
  const w = px(widthCss);
  const label = scene.add.text(x, y, render(), textStyle(17)).setOrigin(0.5);
  const refresh = () => label.setText(render());
  const arrow = (dir: -1 | 1) =>
    makeButton(scene, x + (dir * (w - px(48))) / 2, y, dir < 0 ? '‹' : '›', () => {
      step(dir);
      refresh();
    }, { w: 48, h: 48, size: 24 });
  arrow(-1);
  arrow(1);
  return { label, refresh };
}

/** Draws a small horizontal meter (e.g. volume) centred at x,y. */
export function drawMeter(g: Phaser.GameObjects.Graphics, x: number, y: number, widthCss: number, frac: number) {
  const w = px(widthCss);
  const h = px(6);
  g.fillStyle(0x000000, 0.5);
  g.fillRoundedRect(x - w / 2, y - h / 2, w, h, h / 2);
  g.fillStyle(COLORS.accent, 1);
  if (frac > 0) g.fillRoundedRect(x - w / 2, y - h / 2, Math.max(h, w * frac), h, h / 2);
}
