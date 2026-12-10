import Phaser from 'phaser';
import { DISPLAY } from '../config/game';
import { InputManager } from '../input/inputManager';
import { getMapDef } from '../maps';
import { loadMap, type GameMap } from '../maps/loader';
import { DebugOverlay, debugFlags } from '../render/debugOverlay';
import { getDpr, isPortrait, isTouchDevice, safeAreaGamePx } from '../render/display';
import { Hud } from '../render/hud';
import { createMapImage } from '../render/mapRenderer';
import { FogRenderer } from '../render/lighting';
import { WorldRenderer } from '../render/worldRenderer';
import { World, type PlayerCommand } from '../sim/world';
import { px } from '../render/ui';
import { SPAWNABLE_WEAPONS, WEAPONS } from '../config/weapons';
import { makeWeapon } from '../sim/pickups';
import { DEFAULT_SKILL } from '../systems/ai';

export interface GameSceneData {
  round?: number;
}

export class GameScene extends Phaser.Scene {
  private world!: World;
  private map!: GameMap;
  private worldLayer!: Phaser.GameObjects.Layer;
  private uiLayer!: Phaser.GameObjects.Layer;
  private uiCam!: Phaser.Cameras.Scene2D.Camera;
  private inputs!: InputManager;
  private hud!: Hud;
  private debug!: DebugOverlay;
  private fog!: FogRenderer;
  private worldRenderer!: WorldRenderer;
  private camX = 0;
  private camY = 0;
  private cmd: PlayerCommand = { moveX: 0, moveY: 0, aimAngle: null, aimDistance: 0, attack: false, swap: false };
  private lastMultiTouch = 0;
  private debugWeaponIdx = 0;

  constructor() {
    super('Game');
  }

  create(_data: GameSceneData) {
    this.map = loadMap(getMapDef('house1'));
    this.world = new World({ map: this.map });
    this.world.botsActive = false;
    this.world.activateOnPlayerPickup = true;
    for (let i = 0; i < 3; i++) this.world.addBot(i, 0.6, DEFAULT_SKILL, true);

    this.worldLayer = this.add.layer();
    this.uiLayer = this.add.layer();
    const mapImg = createMapImage(this, this.map);
    this.worldLayer.add(mapImg);
    this.worldRenderer = new WorldRenderer(this, this.worldLayer, this.world);

    this.uiCam = this.cameras.add(0, 0, this.scale.width, this.scale.height, false, 'ui');
    this.cameras.main.ignore(this.uiLayer);
    this.uiCam.ignore(this.worldLayer);
    this.cameras.main.setBackgroundColor(0x0b0c10);

    this.fog = new FogRenderer(this, this.uiLayer, this.map);
    this.inputs = new InputManager(this, this.uiLayer);
    this.hud = new Hud(this, this.uiLayer, {
      onPause: () => this.inputs.queuePause(),
      onSwap: () => this.inputs.queueSwap(),
    });
    this.debug = new DebugOverlay(this, this.worldLayer, this.uiLayer, [
      DebugOverlay.flagToggle('hitboxes', 'Hitbox'),
      DebugOverlay.flagToggle('vision', 'Vision'),
      DebugOverlay.flagToggle('seeAll', 'See all'),
      DebugOverlay.flagToggle('botStates', 'Bot AI'),
      DebugOverlay.flagToggle('navGrid', 'Nav grid'),
      DebugOverlay.flagToggle('paths', 'Paths'),
      DebugOverlay.flagToggle('noise', 'Noise'),
      DebugOverlay.flagToggle('invincible', 'God', () => (this.world.godMode = debugFlags.invincible)),
      DebugOverlay.flagToggle('slowMo', 'Slow-mo'),
      {
        label: () => `Weapon: ${WEAPONS[SPAWNABLE_WEAPONS[this.debugWeaponIdx % SPAWNABLE_WEAPONS.length]].name}`,
        onClick: () => this.debugWeaponIdx++,
      },
      {
        label: () => 'Give weapon',
        onClick: () => {
          const id = SPAWNABLE_WEAPONS[this.debugWeaponIdx % SPAWNABLE_WEAPONS.length];
          const p = this.world.player;
          if (p.weapon) this.world.pickups.drop(p.weapon, p.x, p.y);
          p.weapon = makeWeapon(id);
          this.world.onPickup(p);
        },
      },
      {
        label: () => 'Add dummy',
        onClick: () => {
          const p = this.world.player;
          this.world.addDummy(p.x + Math.cos(p.facing) * 70, p.y + Math.sin(p.facing) * 70);
        },
      },
    ]);
    this.world.godMode = debugFlags.invincible;

    this.input.keyboard?.on('keydown-BACKTICK', () => this.debug.toggle());
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!p.wasTouch) return;
      const down = this.input.manager.pointers.filter((q) => q.isDown && q.wasTouch).length;
      if (down >= 3 && this.time.now - this.lastMultiTouch > 600) {
        this.lastMultiTouch = this.time.now;
        this.inputs.touch.releaseAll();
        this.debug.toggle();
      }
    });

    this.camX = this.world.player.x;
    this.camY = this.world.player.y;
    this.layout();
    this.scale.on('resize', this.layout, this);
    this.events.once('shutdown', () => this.cleanup());
    this.events.on('resume', () => this.inputs.touch.releaseAll());
  }

  private cleanup() {
    this.scale.off('resize', this.layout, this);
    this.inputs.destroy();
    this.debug.destroy();
    this.fog.destroy();
    this.worldRenderer.destroy();
  }

  private layout() {
    const w = this.scale.width;
    const h = this.scale.height;
    const cssH = h / getDpr();
    const zoom = Phaser.Math.Clamp(cssH / DISPLAY.targetWorldViewHeight, DISPLAY.minCameraZoom, DISPLAY.maxCameraZoom) * getDpr();
    this.cameras.main.setSize(w, h);
    this.cameras.main.setZoom(zoom);
    this.uiCam.setSize(w, h);
    this.fog.resize();
    const safe = safeAreaGamePx();
    this.hud.layout(w, h, safe);
    this.debug.layout(safe.left, safe.top);
  }

  private openPause() {
    this.inputs.touch.releaseAll();
    this.scene.pause();
    this.scene.launch('Pause');
  }

  override update(_time: number, deltaMs: number) {
    if (isPortrait() && isTouchDevice()) {
      this.openPause();
      return;
    }
    const dt = Math.min(deltaMs / 1000, 1 / 20) * (debugFlags.slowMo ? 0.3 : 1);
    const p = this.world.player;
    const frame = this.inputs.read(p.x, p.y, this.cameras.main);
    if (frame.pausePressed) {
      this.openPause();
      return;
    }
    const cmd = this.cmd;
    cmd.moveX = frame.moveX;
    cmd.moveY = frame.moveY;
    cmd.attack = frame.attack;
    cmd.swap = frame.swapPressed;
    cmd.aimDistance = frame.aimDistance;
    if (frame.aimX !== 0 || frame.aimY !== 0) cmd.aimAngle = Math.atan2(frame.aimY, frame.aimX);
    else if (frame.moveX !== 0 || frame.moveY !== 0) cmd.aimAngle = Math.atan2(frame.moveY, frame.moveX);
    else cmd.aimAngle = null;

    this.world.update(dt, cmd);
    for (const e of this.world.drainEvents()) {
      this.worldRenderer.effects.handle(e);
      if (e.type === 'activate') this.hud.banner('FIGHT!', '#ff5a4f', 0.9, 64);
    }
    this.worldRenderer.effects.update(dt);

    this.updateCamera();
    this.cameras.main.preRender();
    this.worldRenderer.seeAll = debugFlags.enabled && debugFlags.seeAll;
    this.worldRenderer.render(this.time.now / 1000);
    this.hud.update(p, dt);
    const cand = this.world.playerSwapCandidate();
    this.hud.setSwap(cand && cand.weapon ? `Swap: ${WEAPONS[cand.weapon.id].name}` : null);
    this.fog.enabled = !(debugFlags.enabled && debugFlags.seeAll);
    this.fog.remember(this.world.vision);
    this.fog.render(this.cameras.main, [this.world.vision], []);
    const room = this.map.roomAt(p.x, p.y);
    this.hud.setRoom(room ? room.name : '');
    const w = this.scale.width;
    const h = this.scale.height;
    this.inputs.touch.draw(this.inputs.touchControlsVisible(), { x: px(110), y: h - px(100) }, { x: w - px(110), y: h - px(100) });

    this.debug.update(deltaMs);
    if (debugFlags.enabled && debugFlags.hitboxes) {
      const g = this.debug.gfx;
      g.lineStyle(1, 0xff00ff, 0.8);
      for (const o of this.map.obstacles) g.strokeRect(o.rect.x, o.rect.y, o.rect.w, o.rect.h);
      g.lineStyle(1, 0x00ffff, 1);
      for (const c of this.world.chars) if (c.alive) g.strokeCircle(c.x, c.y, c.radius);
    }
    if (debugFlags.enabled) this.drawAiDebug();
    if (debugFlags.enabled && debugFlags.vision) {
      const g = this.debug.gfx;
      const v = this.world.vision;
      g.lineStyle(1.5, 0xffff00, 0.9);
      g.strokePoints(v.cone, true);
      g.lineStyle(1, 0x00ff88, 0.9);
      g.strokePoints(v.aware, true);
    }
  }

  private drawAiDebug() {
    const g = this.debug.gfx;
    const w = this.world;
    if (debugFlags.navGrid) {
      const nav = w.nav;
      const view = this.cameras.main.worldView;
      g.fillStyle(0xff0000, 0.25);
      const [c0, r0] = nav.cellOf(view.x, view.y);
      const [c1, r1] = nav.cellOf(view.right, view.bottom);
      for (let r = r0; r <= r1; r++)
        for (let c = c0; c <= c1; c++) if (!nav.isWalkableCell(c, r)) g.fillRect(c * nav.cell, r * nav.cell, nav.cell, nav.cell);
    }
    if (debugFlags.noise) {
      for (const n of w.noises) {
        g.lineStyle(1.5, 0xff8800, Math.max(0, 1 - (w.time - n.time) / 0.6));
        g.strokeCircle(n.x, n.y, n.radius);
      }
    }
    for (const c of w.chars) {
      if (!c.alive || !c.brain) continue;
      const b = c.brain;
      if (debugFlags.paths && b.path) {
        g.lineStyle(1.5, c.color, 0.9);
        g.beginPath();
        g.moveTo(c.x, c.y);
        for (let i = b.pathIdx; i < b.path.length; i++) g.lineTo(b.path[i].x, b.path[i].y);
        g.strokePath();
      }
      if (debugFlags.botStates) {
        const tgt = b.visibleTargetId >= 0 ? ` >${w.charById(b.visibleTargetId)?.name ?? '?'}` : '';
        this.debug.label(c.x, c.y - c.radius - 16, `${c.name}: ${b.state}${tgt}`);
      }
    }
    this.debug.endFrame();
  }

  private updateCamera() {
    const p = this.world.player;
    const look = DISPLAY.cameraLookAhead;
    const tx = p.x + Math.cos(p.facing) * look;
    const ty = p.y + Math.sin(p.facing) * look;
    this.camX += (tx - this.camX) * DISPLAY.cameraLerp;
    this.camY += (ty - this.camY) * DISPLAY.cameraLerp;
    this.cameras.main.centerOn(this.camX, this.camY);
  }
}
