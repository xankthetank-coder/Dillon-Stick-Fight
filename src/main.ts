import Phaser from 'phaser';
import { GAME_TITLE, PERF } from './config/game';
import { getDpr } from './render/display';
import { audio, installAudioUnlock } from './audio/engine';
import { installErrorScreen, watchContextLoss, webglUsable } from './render/fatal';
import { installUpdateWatcher } from './render/updateBanner';
import { installWatchdog } from './render/watchdog';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { PauseScene } from './scenes/PauseScene';
import { TitleScene } from './scenes/TitleScene';
import { RoundClearScene } from './scenes/RoundClearScene';
import { GameOverScene } from './scenes/GameOverScene';
import { SettingsScene } from './scenes/SettingsScene';
import { StatsScene } from './scenes/StatsScene';
import { HighScoresScene } from './scenes/HighScoresScene';
import { HowToPlayScene } from './scenes/HowToPlayScene';

document.title = GAME_TITLE;
installErrorScreen();
installAudioUnlock();

// Block browser gestures that fight with the game: scrolling, pinch/double-tap zoom, long-press menus.
const prevent = (e: Event) => e.preventDefault();
document.addEventListener('gesturestart', prevent, { passive: false });
document.addEventListener('gesturechange', prevent, { passive: false });
document.addEventListener('dblclick', prevent, { passive: false });
document.addEventListener('contextmenu', prevent);
document.addEventListener('selectstart', (e) => {
  if (!(e.target instanceof HTMLInputElement)) e.preventDefault();
});
document.addEventListener(
  'touchmove',
  (e) => {
    if (!(e.target instanceof HTMLInputElement)) e.preventDefault();
  },
  { passive: false },
);
let lastTouchEnd = 0;
document.addEventListener(
  'touchend',
  (e) => {
    const now = Date.now();
    if (now - lastTouchEnd < 300 && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLButtonElement)) e.preventDefault();
    lastTouchEnd = now;
  },
  { passive: false },
);

const dpr = getDpr();
const useWebGL = webglUsable();
if (!useWebGL) console.info('[render] WebGL unavailable; using the Canvas renderer');
const game = new Phaser.Game({
  type: useWebGL ? Phaser.WEBGL : Phaser.CANVAS,
  parent: 'game',
  title: GAME_TITLE,
  backgroundColor: '#0b0c10',
  width: Math.round(window.innerWidth * dpr),
  height: Math.round(window.innerHeight * dpr),
  scale: { mode: Phaser.Scale.NONE, zoom: 1 / dpr },
  input: { activePointers: 4 },
  // MSAA costs a lot of fill rate on phones and is invisible on dense screens.
  render: { antialias: true, antialiasGL: dpr < PERF.noMsaaFromDpr, powerPreference: 'high-performance' },
  fps: { target: 60 },
  disableContextMenu: true,
  // A sandboxed preview frame refuses programmatic focus; a tap on the game focuses it anyway.
  autoFocus: import.meta.env.MODE !== 'artifact',
  scene: [BootScene, TitleScene, GameScene, PauseScene, RoundClearScene, GameOverScene, SettingsScene, StatsScene, HighScoresScene, HowToPlayScene],
});

function fitToWindow() {
  // Mid-rotation, some phones briefly report a zero or tiny window. Resizing the canvas to that can
  // break rendering, so wait for a real size (the follow-up checks below will catch it).
  if (window.innerWidth < 100 || window.innerHeight < 100) return;
  const d = getDpr();
  const w = Math.round(window.innerWidth * d);
  const h = Math.round(window.innerHeight * d);
  if (game.scale.zoom !== 1 / d) game.scale.setZoom(1 / d);
  if (w !== game.scale.width || h !== game.scale.height) game.scale.resize(w, h);
}
let resizeTimer = 0;
const scheduleFit = () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(fitToWindow, 60);
};
window.addEventListener('resize', scheduleFit);
window.addEventListener('orientationchange', () => {
  scheduleFit();
  // Android and iOS can settle on the final size after the last resize event; check again once it has.
  for (const ms of [300, 800, 1500]) window.setTimeout(fitToWindow, ms);
});
// Some browsers rotate without a usable orientationchange event; screen.orientation covers them.
screen.orientation?.addEventListener?.('change', () => {
  for (const ms of [60, 300, 800, 1500]) window.setTimeout(fitToWindow, ms);
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) window.setTimeout(fitToWindow, 100);
});
window.visualViewport?.addEventListener('resize', scheduleFit);

(window as unknown as { __dsgGame?: Phaser.Game }).__dsgGame = game;
game.events.once(Phaser.Core.Events.READY, () => {
  if (game.canvas) watchContextLoss(game.canvas);
});
installWatchdog(game, fitToWindow);
(window as unknown as { __dsgAudio?: unknown }).__dsgAudio = audio(); // for tests/debugging

// No service worker in the artifact preview build (its sandboxed page doesn't allow one).
if (import.meta.env.PROD && import.meta.env.MODE !== 'artifact' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    // Some sandboxed or insecure contexts throw on access instead of rejecting; offline support is optional.
    try {
      registerServiceWorker();
    } catch {
      /* ignore */
    }
  });
}

function registerServiceWorker() {
  navigator.serviceWorker
    .register('./sw.js')
    .then((reg) => installUpdateWatcher(reg, () => game.scene.getScenes(true).map((s) => s.scene.key)))
    .catch(() => {
      /* offline support is best-effort */
    });
}
