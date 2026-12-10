import Phaser from 'phaser';
import { generateSharedTextures } from '../render/textures';

/** Generates procedural textures, then shows the title screen. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create() {
    generateSharedTextures(this);
    this.scene.start('Title');
  }
}
