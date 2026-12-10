import Phaser from 'phaser';

type G = Phaser.GameObjects.Graphics;

/** Art box in world px around the grip point (0,0); weapons point along +x. */
export const ART_BOX = { minX: -16, minY: -20, w: 80, h: 40 } as const;
const BAKE_SCALE = 2;

/** Approximate drawn length of each weapon (for fitting icons). */
const ART_LENGTH: Record<string, number> = {
  pan: 37, broom: 62, knife: 25, bat: 41, machete: 43, axe: 40, chainsaw: 52, nailgun: 26, pistol: 23,
  crossbow: 38, smg: 32, shotgun: 51, grenadeLauncher: 34, flamethrower: 40,
};

/** Scale that makes a weapon's art about `targetLen` world px long (capped). */
export function fitScale(id: string, targetLen: number, max = 1.3): number {
  return Math.min(max, targetLen / (ART_LENGTH[id] ?? 40));
}

/** Left edge offset so a fitted icon can be centred: returns the art's centre x relative to the grip. */
export function artCenterX(id: string): number {
  return (ART_LENGTH[id] ?? 40) / 2 - 6;
}

export function weaponTextureKey(id: string) {
  return `w-${id}`;
}

/** Bakes every weapon silhouette into its own texture (origin = grip). */
export function bakeWeaponTextures(scene: Phaser.Scene, ids: readonly string[]) {
  for (const id of ids) {
    const key = weaponTextureKey(id);
    if (scene.textures.exists(key)) continue;
    const dt = scene.textures.addDynamicTexture(key, ART_BOX.w * BAKE_SCALE, ART_BOX.h * BAKE_SCALE);
    if (!dt) continue;
    const g = scene.make.graphics({}, false);
    g.setScale(BAKE_SCALE);
    drawWeaponArt(g, id);
    dt.draw(g, -ART_BOX.minX * BAKE_SCALE, -ART_BOX.minY * BAKE_SCALE);
    g.destroy();
  }
}

/** Configures an Image to show a weapon at world scale with its grip at the image position. */
export function setupWeaponImage(img: Phaser.GameObjects.Image, id: string, scale = 1) {
  img.setTexture(weaponTextureKey(id));
  img.setOrigin(-ART_BOX.minX / ART_BOX.w, -ART_BOX.minY / ART_BOX.h);
  img.setScale(scale / BAKE_SCALE);
}

function poly(g: G, color: number, pts: number[], outline = true) {
  g.fillStyle(color, 1);
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
  g.fillPath();
  if (outline) {
    g.lineStyle(1.2, 0x000000, 0.7);
    g.strokePath();
  }
}

function rect(g: G, color: number, x: number, y: number, w: number, h: number, r = 1.5) {
  g.fillStyle(color, 1);
  g.fillRoundedRect(x, y, w, h, r);
  g.lineStyle(1.2, 0x000000, 0.7);
  g.strokeRoundedRect(x, y, w, h, r);
}

/** Distinct top-down silhouette per weapon. */
export function drawWeaponArt(g: G, id: string) {
  switch (id) {
    case 'pan':
      rect(g, 0x3b2a1e, -2, -2, 18, 4);
      g.fillStyle(0x2d2f33, 1);
      g.fillCircle(26, 0, 11);
      g.lineStyle(1.5, 0x000000, 0.8);
      g.strokeCircle(26, 0, 11);
      g.fillStyle(0x50545a, 1);
      g.fillCircle(26, 0, 8);
      break;
    case 'broom':
      rect(g, 0x9b6b3a, -4, -1.5, 46, 3, 1);
      poly(g, 0xe0c060, [42, -3, 42, 3, 58, 9, 58, -9]);
      g.lineStyle(1, 0xa88a30, 1);
      for (let k = -6; k <= 6; k += 3) g.lineBetween(46, k * 0.5, 57, k);
      break;
    case 'knife':
      rect(g, 0x1c1c1c, -3, -2.5, 10, 5);
      poly(g, 0xdfe6ea, [7, -3, 22, 0, 7, 3]);
      break;
    case 'bat':
      poly(g, 0xd9b27c, [-3, -2, 30, -4.5, 36, -3, 37, 0, 36, 3, 30, 4.5, -3, 2]);
      rect(g, 0x333333, -4, -2.5, 6, 5, 1);
      break;
    case 'machete':
      rect(g, 0x222222, -3, -2.5, 11, 5);
      poly(g, 0xc9d1d6, [8, -3.5, 34, -5, 40, -1, 36, 3.5, 8, 3.5]);
      break;
    case 'axe':
      rect(g, 0x8a5a2b, -4, -2, 40, 4, 1);
      poly(g, 0xd23b30, [26, -2, 34, -2, 36, -12, 24, -11]);
      poly(g, 0xd9dee2, [24, -11, 36, -12, 37, -15, 23, -14], false);
      break;
    case 'chainsaw':
      rect(g, 0xf07a1a, -6, -7, 22, 14, 3);
      rect(g, 0x333333, -2, -3, 8, 6, 1);
      rect(g, 0x8a9096, 16, -3.5, 30, 7, 3.5);
      g.fillStyle(0x222222, 1);
      for (let x = 18; x < 46; x += 3.5) {
        g.fillRect(x, -5, 1.6, 1.6);
        g.fillRect(x, 3.4, 1.6, 1.6);
      }
      break;
    case 'nailgun':
      rect(g, 0xf2c230, -2, -6, 20, 12, 2);
      rect(g, 0x222222, 18, -2.5, 6, 5, 1);
      rect(g, 0x666666, 2, 6, 12, 4, 1);
      break;
    case 'pistol':
      rect(g, 0x2c2f36, -3, -3, 8, 6, 1);
      rect(g, 0x4a4f59, 2, -2.2, 18, 4.4, 1);
      break;
    case 'crossbow':
      rect(g, 0x7a4f2a, -6, -2.5, 30, 5, 1.5);
      g.lineStyle(3, 0x4a3018, 1);
      g.beginPath();
      g.arc(14, 0, 15, -1.2, 1.2, false);
      g.strokePath();
      g.lineStyle(1, 0xeeeeee, 0.9);
      g.lineBetween(14 + Math.cos(-1.2) * 15, Math.sin(-1.2) * 15, 8, 0);
      g.lineBetween(14 + Math.cos(1.2) * 15, Math.sin(1.2) * 15, 8, 0);
      rect(g, 0xcfd6db, 8, -1, 24, 2, 0.5);
      break;
    case 'smg':
      rect(g, 0x1e2024, -4, -4, 24, 8, 1.5);
      rect(g, 0x111111, 6, 4, 5, 9, 1);
      rect(g, 0x3a3e45, 20, -1.8, 8, 3.6, 1);
      break;
    case 'shotgun':
      rect(g, 0x7a4f2a, -10, -3.5, 16, 7, 2);
      rect(g, 0x4a4f59, 5, -3.5, 36, 3.2, 1);
      rect(g, 0x4a4f59, 5, 0.3, 36, 3.2, 1);
      break;
    case 'grenadeLauncher':
      rect(g, 0x5a6b3a, -4, -5.5, 34, 11, 3);
      g.fillStyle(0x3d4a26, 1);
      g.fillCircle(8, 0, 9);
      g.lineStyle(1.2, 0x000000, 0.8);
      g.strokeCircle(8, 0, 9);
      g.fillStyle(0x222222, 1);
      g.fillCircle(30, 0, 4);
      break;
    case 'flamethrower':
      g.fillStyle(0xc0392b, 1);
      g.fillCircle(2, 9, 8);
      g.lineStyle(1.2, 0x000000, 0.8);
      g.strokeCircle(2, 9, 8);
      rect(g, 0x7f8790, -4, -3, 38, 6, 2);
      g.fillStyle(0x4fb4ff, 1);
      g.fillCircle(35, 0, 2.2);
      break;
    default:
      g.fillStyle(0xffffff, 1);
      g.fillCircle(0, 0, 4);
  }
}
