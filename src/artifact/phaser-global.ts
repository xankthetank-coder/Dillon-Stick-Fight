/**
 * Used only by the `artifact` build (npm run build:artifact): Phaser is loaded from a CDN <script> as the
 * global `Phaser` instead of being bundled, and `import Phaser from 'phaser'` resolves here.
 */
type PhaserNS = typeof import('phaser');
const PhaserGlobal = (globalThis as unknown as { Phaser: PhaserNS }).Phaser;
export default PhaserGlobal;
