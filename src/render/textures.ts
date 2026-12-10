import Phaser from 'phaser';
import { WEAPON_IDS } from '../config/weapons';
import { bakeWeaponTextures } from './weaponArt';

/** Procedurally generated textures shared by every scene (no image files). */
export function generateSharedTextures(scene: Phaser.Scene) {
  bakeWeaponTextures(scene, WEAPON_IDS.filter((id) => id !== 'fists'));
  // Soft radial light used to cut light into the darkness and for glows.
  if (!scene.textures.exists('light')) {
    const size = 256;
    const tex = scene.textures.createCanvas('light', size, size);
    if (tex) {
      const ctx = tex.getContext();
      const grd = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      grd.addColorStop(0, 'rgba(255,255,255,1)');
      grd.addColorStop(0.35, 'rgba(255,255,255,0.75)');
      grd.addColorStop(0.7, 'rgba(255,255,255,0.25)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, size, size);
      tex.refresh();
    }
  }
  // Red screen-edge vignette for the "you got hurt" flash (stretched to the screen).
  if (!scene.textures.exists('vignette')) {
    const size = 256;
    const tex = scene.textures.createCanvas('vignette', size, size);
    if (tex) {
      const ctx = tex.getContext();
      const grd = ctx.createRadialGradient(size / 2, size / 2, size * 0.28, size / 2, size / 2, size * 0.72);
      grd.addColorStop(0, 'rgba(255,40,30,0)');
      grd.addColorStop(0.6, 'rgba(255,40,30,0.35)');
      grd.addColorStop(1, 'rgba(200,0,0,0.85)');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, size, size);
      tex.refresh();
    }
  }
}
