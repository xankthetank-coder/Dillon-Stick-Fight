import Phaser from 'phaser';
import { AUDIO, DISPLAY, JUICE, SOUND_INDICATORS } from '../config/game';
import { ROUNDS, mapIdForRound } from '../config/rounds';
import { SPAWNABLE_WEAPONS, WEAPONS } from '../config/weapons';
import { InputManager } from '../input/inputManager';
import { MAPS, getMapDef } from '../maps';
import { loadMap, type GameMap } from '../maps/loader';
import { DebugOverlay, debugFlags } from '../render/debugOverlay';
import { getDpr, isPortrait, isTouchDevice, safeAreaGamePx } from '../render/display';
import { Hud } from '../render/hud';
import { FogRenderer } from '../render/lighting';
import { createMapImage } from '../render/mapRenderer';
import { px } from '../render/ui';
import { WorldRenderer } from '../render/worldRenderer';
import type { WeaponInstance } from '../sim/entities';
import type { GameEvent } from '../sim/events';
import { makeWeapon } from '../sim/pickups';
import { commitRun, loadLifetime } from '../stats/lifetime';
import { FirstWeaponHint, nearestWeapon, shouldShowFirstWeaponHint } from '../render/hints';
import { GameAudio } from '../audio/gameAudio';
import { SoundIndicators, type IndicatorKind } from '../render/soundIndicators';
import { vibrate } from '../input/haptics';
import { assistAim } from '../systems/aimAssist';
import { FpsMonitor, qualityLevel, stepDownQuality } from '../render/quality';
import { killCharacter } from '../sim/combat';
import { createRoundWorld, type RoundRules } from '../sim/round';
import type { PlayerCommand, World } from '../sim/world';
import { RunStatsTracker, newRunStats, type RunStats } from '../stats/runStats';
import { settings } from '../stats/settings';

export interface GameSceneData {
  round?: number;
  run?: RunStats;
  carry?: WeaponInstance | null;
}

const MULTI_KILL_NAMES = ['', '', 'DOUBLE KILL!', 'TRIPLE KILL!', 'QUAD KILL!', 'RAMPAGE!'];

export class GameScene extends Phaser.Scene {
  private world!: World;
  private rules!: RoundRules;
  private map!: GameMap;
  private run!: RunStats;
  private tracker!: RunStatsTracker;
  private worldLayer!: Phaser.GameObjects.Layer;
  private uiLayer!: Phaser.GameObjects.Layer;
  private uiCam!: Phaser.Cameras.Scene2D.Camera;
  private inputs!: InputManager;
  private hud!: Hud;
  private debug!: DebugOverlay;
  private hint!: FirstWeaponHint;
  private aimTargetBuf: Array<{ x: number; y: number }> = [];
  private lifetimeRuns = 0;
  private fog!: FogRenderer;
  private worldRenderer!: WorldRenderer;
  private camX = 0;
  private camY = 0;
  private cmd: PlayerCommand = { moveX: 0, moveY: 0, aimAngle: null, aimDistance: 0, attack: false, swap: false };
  private lastMultiTouch = 0;
  private debugWeaponIdx = 0;
  private debugRound = 1;
  /** Real-time slow motion: remaining seconds and scale. */
  private slowMo = 0;
  private slowMoScale = 1;
  private endAction: (() => void) | null = null;
  private gameAudio!: GameAudio;
  private indicators!: SoundIndicators;
  private hitstop = 0;
  private fpsMonitor = new FpsMonitor();
  private frameLights: Array<{ x: number; y: number; radius: number; intensity: number }> = [];

  constructor() {
    super('Game');
  }

  /** Quitting mid-run still counts toward lifetime stats (but not high scores). */
  abandonRun() {
    if (this.run && this.run.timeSurvived > 0) commitRun(this.run);
  }

  create(data: GameSceneData) {
    const round = Math.max(1, data.round ?? 1);
    this.run = data.run ?? newRunStats();
    this.run.roundReached = round;
    this.debugRound = round;
    this.slowMo = 0;
    this.slowMoScale = 1;
    this.endAction = null;

    this.map = loadMap(getMapDef(mapIdForRound(round, MAPS.map((m) => m.id))));
    const created = createRoundWorld(this.map, round, data.carry ?? null);
    this.world = created.world;
    this.rules = created.rules;
    this.world.godMode = debugFlags.invincible;
    this.tracker = new RunStatsTracker(this.run, this.world.player.id, (id) => this.world.charById(id)?.name ?? null);

    this.worldLayer = this.add.layer();
    this.uiLayer = this.add.layer();
    this.worldLayer.add(createMapImage(this, this.map));
    this.worldRenderer = new WorldRenderer(this, this.worldLayer, this.world);

    this.uiCam = this.cameras.add(0, 0, this.scale.width, this.scale.height, false, 'ui');
    this.cameras.main.ignore(this.uiLayer);
    this.uiCam.ignore(this.worldLayer);
    this.cameras.main.setBackgroundColor(0x0b0c10);

    this.fog = new FogRenderer(this, this.uiLayer, this.map);
    this.inputs = new InputManager(this, this.uiLayer);
    this.indicators = new SoundIndicators(this, this.uiLayer);
    this.gameAudio = new GameAudio(this.world);
    this.hitstop = 0;
    this.fpsMonitor = new FpsMonitor();
    this.events.on('pause', () => this.gameAudio.stopAll());
    this.hud = new Hud(this, this.uiLayer, {
      onPause: () => this.inputs.queuePause(),
      onSwap: () => this.inputs.queueSwap(),
    });
    this.hint = new FirstWeaponHint(this, this.worldLayer, this.uiLayer);
    this.lifetimeRuns = loadLifetime().runs;
    this.debug = new DebugOverlay(this, this.worldLayer, this.uiLayer, this.debugActions());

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

    if (round === 1) this.hud.banner('Grab a weapon!', '#ffffff', 1.6, 30);
  }

  private debugActions() {
    return [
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
      { label: () => 'Kill a bot', onClick: () => this.debugKillBot() },
      { label: () => `Round: ${this.debugRound}  (+)`, onClick: () => this.debugRound++ },
      { label: () => 'Round (-)', onClick: () => (this.debugRound = Math.max(1, this.debugRound - 1)) },
      {
        label: () => `Go to round ${this.debugRound}`,
        onClick: () => this.scene.restart({ round: this.debugRound, run: this.run, carry: this.world.player.weapon }),
      },
    ];
  }

  /** Debug: kill a random living bot, credited to the player. */
  debugKillBot() {
    const b = this.world.chars.find((c) => c.kind === 'bot' && c.alive);
    if (b) killCharacter(this.world, b, this.world.player, this.world.player.weapon?.id ?? 'fists', this.world.player.facing, 300, false);
  }

  private cleanup() {
    this.hint.destroy();
    this.gameAudio.stopAll();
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
    this.hint.layout(w, safe.top);
    this.debug.layout(safe.left, safe.top);
  }

  private openPause() {
    if (this.endAction) return;
    this.inputs.touch.releaseAll();
    this.scene.pause();
    this.scene.launch('Pause');
  }

  /** Enemies the player can currently see (aim assist never pulls toward someone hidden). */
  private aimTargets(): Array<{ x: number; y: number }> {
    const out = this.aimTargetBuf;
    out.length = 0;
    const w = this.world;
    for (const c of w.chars) {
      if (c === w.player || !c.alive || c.kind === 'dummy') continue;
      if (w.isVisibleToPlayer(c.x, c.y, c.radius)) out.push(c);
    }
    return out;
  }

  private shake(ms: number, intensity: number) {
    if (settings().get().screenShake && intensity > 0) this.cameras.main.shake(ms, intensity);
  }

  /** Screen-edge arrow for a sound made by someone the player can't currently see. */
  private indicate(sourceId: number, x: number, y: number, kind: IndicatorKind, hearDist: number, size = 1) {
    const w = this.world;
    const p = w.player;
    if (sourceId === p.id || !p.alive) return;
    const d = Math.hypot(x - p.x, y - p.y);
    if (d < SOUND_INDICATORS.minDistance || d > hearDist) return;
    const src = sourceId >= 0 ? w.charById(sourceId) : null;
    const sx = src ? src.x : x;
    const sy = src ? src.y : y;
    if (w.isVisibleToPlayer(sx, sy, src ? src.radius : 0)) return;
    this.indicators.add(sx, sy, kind, size);
  }

  private handleEvent(e: GameEvent) {
    this.worldRenderer.effects.handle(e);
    this.tracker.consume(e, this.world.time);
    this.gameAudio.handle(e);
    const w = this.world;
    const pid = w.player.id;
    switch (e.type) {
      case 'swing':
        this.indicate(e.id, e.x, e.y, 'attack', Math.max(240, WEAPONS[e.weapon].noiseRadius));
        break;
      case 'shot':
        this.indicate(e.id, e.x, e.y, 'shot', Math.max(300, WEAPONS[e.weapon].noiseRadius * 1.2));
        break;
      case 'pickup':
        this.indicate(e.id, e.x, e.y, 'pickup', 520);
        break;
      case 'hit': {
        if ((e.attackerId !== pid && e.targetId !== pid) || e.damage <= 0) break;
        const def = WEAPONS[e.weapon];
        if (e.weapon !== 'flamethrower') this.hitstop = Math.min(JUICE.maxHitstop, Math.max(this.hitstop, def.hitstop));
        if (e.targetId === pid) {
          this.hud.hurt(e.damage / 40);
          this.shake(JUICE.hitShakeMs, JUICE.hurtShakeIntensity * Math.min(1.5, 0.4 + e.damage / 30));
          vibrate(JUICE.vibrate.hurt);
        } else {
          this.shake(JUICE.hitShakeMs, JUICE.hitShakeIntensity * def.shake);
        }
        break;
      }
      case 'activate':
        this.hud.banner('FIGHT!', '#ff5a4f', 0.8, 66);
        break;
      case 'countdown':
        this.hud.banner(String(e.n), '#ffffff', 0.45, 72);
        break;
      case 'multiKill':
        this.hud.banner(MULTI_KILL_NAMES[Math.min(e.count, MULTI_KILL_NAMES.length - 1)], '#ffd447', 0.9, 40);
        break;
      case 'death': {
        const victim = w.charById(e.id);
        const killer = w.charById(e.killerId);
        if (e.killerId === pid && e.id !== pid) {
          this.hitstop = Math.min(JUICE.maxHitstop, this.hitstop + JUICE.killHitstopBonus);
          vibrate(JUICE.vibrate.kill);
        }
        if (e.id === pid) vibrate(JUICE.vibrate.death);
        if (victim && victim.kind !== 'dummy') {
          const kName = killer ? (killer === victim ? '' : killer.name) : '';
          this.hud.addKill(kName, killer ? killer.color : 0xffffff, e.weapon, victim.name, victim.color);
        }
        break;
      }
      case 'explosion': {
        const d = Math.hypot(e.x - w.player.x, e.y - w.player.y);
        const k = Math.max(0.25, 1 - d / JUICE.explosionShakeFalloff);
        this.shake(JUICE.explosionShakeMs, JUICE.explosionShakeIntensity * k);
        if (d < e.radius * 2.5) vibrate(JUICE.vibrate.explosion);
        this.indicate(-1, e.x, e.y, 'explosion', AUDIO.hearingRange, 1.4);
        break;
      }
      case 'roundClear':
        this.startSlowMo(ROUNDS.finalKillSlowMo.scale, ROUNDS.finalKillSlowMo.duration, () => {
          this.run.roundsCleared = Math.max(this.run.roundsCleared, this.rules.round);
          this.scene.start('RoundClear', { summary: this.rules.summary(), run: this.run });
        });
        break;
      case 'playerDied':
        this.startSlowMo(ROUNDS.deathSlowMo.scale, ROUNDS.deathSlowMo.duration, () => {
          this.scene.start('GameOver', { run: this.run });
        });
        break;
      default:
        break;
    }
  }

  private startSlowMo(scale: number, duration: number, then: () => void) {
    if (this.endAction) return;
    this.slowMo = duration;
    this.slowMoScale = scale;
    this.endAction = then;
    this.inputs.touch.releaseAll();
  }

  override update(_time: number, deltaMs: number) {
    if (isPortrait() && isTouchDevice()) {
      this.openPause();
      return;
    }
    const realDt = Math.min(deltaMs / 1000, 1 / 20);
    if (this.rules.phase === 'fight' && !this.endAction && this.fpsMonitor.sample(deltaMs / 1000) && stepDownQuality()) {
      this.fog.resize(); // lower fog resolution now; a lower render resolution waits for the next menu screen
      console.info(`[quality] stepped down to level ${qualityLevel()}`);
    }
    let scale = debugFlags.slowMo ? 0.3 : 1;
    if (this.endAction) {
      this.slowMo -= realDt;
      scale *= this.slowMoScale;
      if (this.slowMo <= 0) {
        const action = this.endAction;
        this.endAction = null;
        action();
        return;
      }
    }
    let dt = realDt * scale;
    if (this.hitstop > 0) {
      this.hitstop -= realDt;
      dt = 0; // freeze-frame: everything holds for a beat on big hits
    }
    const p = this.world.player;
    const frame = this.inputs.read(p.x, p.y, this.cameras.main);
    if (frame.pausePressed) {
      this.openPause();
      return;
    }
    const cmd = this.cmd;
    const locked = this.endAction !== null;
    cmd.moveX = locked ? 0 : frame.moveX;
    cmd.moveY = locked ? 0 : frame.moveY;
    cmd.attack = !locked && frame.attack;
    cmd.swap = !locked && frame.swapPressed;
    cmd.aimDistance = frame.aimDistance;
    if (locked) cmd.aimAngle = null;
    else if (frame.aimX !== 0 || frame.aimY !== 0) {
      cmd.aimAngle = Math.atan2(frame.aimY, frame.aimX);
      if (frame.touchAim && settings().get().aimAssist) cmd.aimAngle = assistAim(cmd.aimAngle, p.x, p.y, this.aimTargets());
    }
    else if (frame.moveX !== 0 || frame.moveY !== 0) cmd.aimAngle = Math.atan2(frame.moveY, frame.moveX);
    else cmd.aimAngle = null;

    if (dt > 0) {
      this.world.update(dt, cmd);
      if (this.rules.phase === 'fight') this.tracker.addTime(dt);
      for (const e of this.world.drainEvents()) this.handleEvent(e);
      this.worldRenderer.effects.update(dt);
      this.gameAudio.update();
    }

    this.updateCamera();
    const cam = this.cameras.main;
    cam.preRender();
    const toScreen = (x: number, y: number) => ({ x: (x - cam.worldView.x) * cam.zoom, y: (y - cam.worldView.y) * cam.zoom });
    const ps = toScreen(p.x, p.y);
    this.indicators.update(realDt, ps.x, ps.y, toScreen, this.scale.width, this.scale.height, safeAreaGamePx());
    this.worldRenderer.seeAll = debugFlags.enabled && debugFlags.seeAll;
    this.worldRenderer.render(this.time.now / 1000);
    const showHint = shouldShowFirstWeaponHint({
      round: this.rules.round,
      phase: this.rules.phase,
      armed: p.weapon !== null,
      elapsed: this.world.time,
      lifetimeRuns: this.lifetimeRuns,
    });
    this.hint.update(realDt, showHint, p.x, p.y, showHint ? nearestWeapon(this.world.pickups.items, p.x, p.y) : null, this.time.now / 1000);
    this.hud.update(p, realDt);
    this.hud.setRound(this.rules.round, this.rules.playerKills, this.rules.killTarget);
    const cand = this.world.playerSwapCandidate();
    this.hud.setSwap(cand && cand.weapon && !locked ? `Swap: ${WEAPONS[cand.weapon.id].name}` : null);
    const room = this.map.roomAt(p.x, p.y);
    this.hud.setRoom(room ? room.name : '');
    this.fog.enabled = !(debugFlags.enabled && debugFlags.seeAll);
    this.fog.remember(this.world.vision);
    const lights = this.frameLights;
    lights.length = 0;
    for (const l of this.worldRenderer.effects.lights) lights.push(l);
    this.worldRenderer.collectFireLights(lights, this.time.now / 1000);
    this.fog.render(this.cameras.main, [this.world.vision], lights);
    const w = this.scale.width;
    const h = this.scale.height;
    this.inputs.touch.draw(this.inputs.touchControlsVisible() && !locked, { x: px(110), y: h - px(100) }, { x: w - px(110), y: h - px(100) });

    this.debug.update(deltaMs);
    if (debugFlags.enabled) this.drawDebug();
  }

  private drawDebug() {
    const g = this.debug.gfx;
    const w = this.world;
    if (debugFlags.hitboxes) {
      g.lineStyle(1, 0xff00ff, 0.8);
      for (const o of this.map.obstacles) g.strokeRect(o.rect.x, o.rect.y, o.rect.w, o.rect.h);
      g.lineStyle(1, 0x00ffff, 1);
      for (const c of w.chars) if (c.alive) g.strokeCircle(c.x, c.y, c.radius);
    }
    if (debugFlags.vision) {
      g.lineStyle(1.5, 0xffff00, 0.9);
      g.strokePoints(w.vision.cone, true);
      g.lineStyle(1, 0x00ff88, 0.9);
      g.strokePoints(w.vision.aware, true);
    }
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
