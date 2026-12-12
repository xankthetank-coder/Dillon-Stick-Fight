import type Phaser from 'phaser';
import { WATCHDOG } from '../config/game';
import { getDpr } from './display';
import { qualityLevel } from './quality';

interface DiagHost {
  info: (() => string[]) | null;
  shown: boolean;
  show(reason: string): void;
  note(msg: string): void;
  portrait(): boolean;
}

/**
 * Keeps the game from ever sitting on a silent black screen. Counts rendered frames and checks the canvas
 * actually fills the window; on a stall or a mis-sized canvas it first tries to repair (re-fit and wake
 * the loop), and if that doesn't help, opens the diagnostics panel (defined inline in index.html).
 */
export function installWatchdog(game: Phaser.Game, refit: () => void) {
  const diag = (window as unknown as { __dsgDiag?: DiagHost }).__dsgDiag;
  if (!diag) return;
  let frames = 0;
  let lastFrames = 0;
  let lastChange = performance.now();
  let healedAt = 0;
  let healReason = '';
  game.events.on('postrender', () => frames++);

  diag.info = () => {
    const c = game.canvas;
    const r = c ? c.getBoundingClientRect() : null;
    const renderer = game.renderer as unknown as { gl?: WebGLRenderingContext; type?: number } | undefined;
    const gl = renderer?.gl;
    return [
      `renderer: ${game.config.renderType === 2 ? 'WebGL' : game.config.renderType === 1 ? 'Canvas' : game.config.renderType}`,
      `webgl context lost: ${gl ? gl.isContextLost() : 'n/a'}`,
      `canvas: ${c ? `${c.width}x${c.height}` : 'none'}, on screen ${r ? `${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}` : 'n/a'}`,
      `game size: ${game.scale.width}x${game.scale.height} zoom ${game.scale.zoom.toFixed(3)} dpr used ${getDpr()} quality ${qualityLevel()}`,
      `frames drawn: ${frames}, loop running: ${game.loop.running}`,
      `scenes: ${game.scene.getScenes(true).map((s) => s.scene.key).join(', ') || 'none'}`,
      `repair attempted: ${healReason || 'no'}`,
    ];
  };

  const heal = (reason: string) => {
    healReason = reason;
    healedAt = performance.now();
    diag.note(`watchdog: ${reason}; repairing`);
    try {
      refit();
      game.scale.refresh();
      if (!game.loop.running) game.loop.wake();
    } catch (err) {
      diag.note(`watchdog: repair failed: ${String(err)}`);
    }
  };

  window.setInterval(() => {
    const now = performance.now();
    if (frames !== lastFrames) {
      lastFrames = frames;
      lastChange = now;
    }
    // Only judge what the player can see: a visible, landscape page with no menu overlay on top.
    if (document.hidden || diag.shown || diag.portrait() || !(window as unknown as { __dsgReady?: boolean }).__dsgReady) {
      lastChange = now;
      healedAt = 0;
      return;
    }
    const c = game.canvas;
    const r = c?.getBoundingClientRect();
    const covered = !!r && r.width >= window.innerWidth * WATCHDOG.minCoverage && r.height >= window.innerHeight * WATCHDOG.minCoverage;
    const stalled = now - lastChange > WATCHDOG.stallSeconds * 1000;
    const renderer = game.renderer as unknown as { gl?: WebGLRenderingContext } | undefined;
    const lost = !!renderer?.gl && renderer.gl.isContextLost();
    const problem = lost ? 'graphics context lost' : stalled ? 'frames stopped' : !covered ? 'canvas does not fill the window' : '';
    if (!problem) {
      healedAt = 0;
      return;
    }
    if (!healedAt) heal(problem);
    else if (now - healedAt > WATCHDOG.healGraceSeconds * 1000) diag.show(problem);
  }, WATCHDOG.intervalMs);
}
