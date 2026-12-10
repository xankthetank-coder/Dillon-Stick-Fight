import Phaser from 'phaser';
import { GAME_TITLE, PERF } from './config/game';
import { getDpr } from './render/display';
import { audio, installAudioUnlock } from './audio/engine';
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
const game = new Phaser.Game({
  type: Phaser.AUTO,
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
  scene: [BootScene, TitleScene, GameScene, PauseScene, RoundClearScene, GameOverScene, SettingsScene, StatsScene, HighScoresScene, HowToPlayScene],
});

function fitToWindow() {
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
window.addEventListener('orientationchange', scheduleFit);
window.visualViewport?.addEventListener('resize', scheduleFit);

(window as unknown as { __dsgGame?: Phaser.Game }).__dsgGame = game;
(window as unknown as { __dsgAudio?: unknown }).__dsgAudio = audio(); // for tests/debugging

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* offline support is best-effort */
    });
  });
}
