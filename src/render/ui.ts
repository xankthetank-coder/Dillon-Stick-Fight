import Phaser from 'phaser';
import { INPUT } from '../config/game';
import { getDpr } from './display';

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
  c.setInteractive(new Phaser.Geom.Rectangle(-w / 2, -h / 2, w, h), Phaser.Geom.Rectangle.Contains);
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
