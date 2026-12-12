/** Global game constants. Every gameplay number lives in src/config. */

export const GAME_TITLE = "Dillon's Stick Game";
export const GAME_VERSION = '1.0.0';

export const DISPLAY = {
  /** devicePixelRatio is capped at this value for performance. */
  maxDevicePixelRatio: 2,
  /** World pixels of height we try to show on screen (camera zoom derives from it). */
  targetWorldViewHeight: 540,
  minCameraZoom: 0.62,
  maxCameraZoom: 1.45,
  /** How far (world px) the camera leans toward the aim direction. */
  cameraLookAhead: 110,
  cameraLerp: 0.14,
  /**
   * Darkness render texture resolution in fog pixels per CSS pixel (lower = faster, softer edges). It's
   * relative to CSS pixels, not device pixels, so high-DPR phones don't pay 4x for a soft-edged layer.
   */
  fogResolution: 0.6,
  /** Never render the fog at more than this fraction of the canvas resolution. */
  maxFogResolution: 0.5,
  /** Memory (fog of war) texture resolution relative to world pixels. */
  memoryResolution: 0.25,
  unexploredDarkness: 0.97,
  rememberedDarkness: 0.62,
  /** Baked map texture resolution multiplier (clamped so it never exceeds maxTextureSize). */
  mapTextureScale: 1.5,
  maxTextureSize: 4096,
} as const;

/**
 * Automatic quality: if the game runs below `minFps` for `sustainSeconds` during a fight, step down one
 * level. Level 1 lowers fog resolution and particle counts; level 2 also lowers the render resolution
 * (applied between rounds so the HUD can re-layout). Only ever steps down, and resets on reload.
 */
export const PERF = {
  minFps: 48,
  sustainSeconds: 4,
  /** Ignore the first seconds of a round (texture uploads, warm-up). */
  warmupSeconds: 2.5,
  fogScale: [1, 0.7, 0.6],
  particleScale: [1, 0.6, 0.5],
  /** Device-pixel-ratio cap per level. */
  dprCap: [2, 2, 1.5],
  /** Fog-of-war memory is repainted every N frames. */
  memoryEvery: [2, 3, 4],
  /** Turn off WebGL MSAA at this DPR and above (jaggies are invisible on dense screens). */
  noMsaaFromDpr: 2,
} as const;

export const PLAYER = {
  maxHp: 100,
  radius: 16,
  maxSpeed: 205,
  /** Units/sec^2. "Slight acceleration". */
  acceleration: 1500,
  deceleration: 1900,
  color: 0xffffff,
  ringColor: 0x4fd8ff,
} as const;

export const BOT = {
  radius: 16,
  maxSpeed: 190,
  acceleration: 1300,
  deceleration: 1700,
  colors: [0xff5a4f, 0xffa23a, 0x6fdc5a, 0xb07cff, 0xff6fcf, 0x3fd6c4, 0xd9e04a, 0xc9905a],
  names: ['Noodle', 'Twiggy', 'Scratch', 'Doodle', 'Squiggle', 'Matchstick', 'Crayon', 'Pencil'],
} as const;

export const VISION = {
  /** Field of view of the cone in degrees. */
  fovDegrees: 100,
  range: 450,
  /** Small all-around awareness circle. */
  awarenessRadius: 50,
  /** Angular offset (radians) for the extra rays cast on each side of an endpoint. */
  rayEpsilon: 0.0007,
  /** Max angle between rays along the outer arc of the cone (degrees). */
  arcStepDegrees: 4,
} as const;

export const PHYSICS = {
  /** Knockback velocity decays by this factor per second (exponential). */
  knockbackDecay: 7,
  /** Soft separation between overlapping characters. */
  separationStrength: 0.5,
  maxStepDt: 1 / 30,
} as const;

export const INPUT = {
  /** Joystick radius (CSS px) per joystick-size setting. */
  joystickRadius: { small: 48, medium: 62, large: 78 },
  deadZone: 0.14,
  /** Right stick must be pushed beyond this fraction to attack. */
  attackThreshold: 0.55,
  /** Aim distance (world px) mapped from right-stick push between threshold and full. */
  minAimDistance: 90,
  maxAimDistance: 460,
  /** Minimum on-screen touch target size (CSS px). */
  minTouchTarget: 48,
} as const;

export const DEBUG = {
  /** Number of fingers for the mobile debug toggle tap. */
  toggleFingers: 3,
} as const;

export const NAV = {
  /** Navigation grid cell size (world px). */
  cellSize: 16,
  /** Clearance radius used when marking cells walkable (a little under the body radius). */
  /** Must be at least the character radius, or paths go through gaps nobody fits through. */
  clearance: 16,
  /** A* gives up after expanding this many nodes. */
  maxExpansions: 12000,
} as const;

export const AI = {
  /** Seconds between perception updates (staggered across bots). */
  perceiveInterval: 0.12,
  /** Base turn speed (rad/s); difficulty can raise it. */
  turnSpeed: 7,
  repathInterval: 0.8,
  /** Max A* searches per simulation tick across all bots. */
  pathBudgetPerTick: 3,
  passiveSpeedMul: 0.5,
  wanderSpeedMul: 0.75,
  /** How long a bot remembers where it last saw its target. */
  targetMemory: 4,
  investigateDuration: 6,
  /** Random error added to heard noise positions. */
  hearingError: 50,
  /** Health fraction below which a weapon on the floor is "better" just for having more ammo. */
  lowAmmoFrac: 0.3,
  weaponSearchRadius: 650,
  flankDistance: 190,
  retreatSearchRadius: 420,
  retreatDuration: 3.5,
  /** Ranged bots keep between these multiples of the weapon's preferred range. */
  rangeBandMin: 0.6,
  rangeBandMax: 1.25,
  botRespawnDelay: 3,
} as const;

/** Feel: hitstop, shake, vibration and the hurt vignette. */
export const JUICE = {
  /** Hitstop (freeze-frame) only for hits the player deals or takes; capped. */
  maxHitstop: 0.12,
  killHitstopBonus: 0.03,
  /** Camera shake duration (ms) and intensity per 1.0 of a weapon's `shake`. */
  hitShakeMs: 140,
  hitShakeIntensity: 0.006,
  hurtShakeIntensity: 0.008,
  explosionShakeMs: 320,
  explosionShakeIntensity: 0.014,
  explosionShakeFalloff: 900,
  /** Red screen-edge flash when the player is hurt. */
  hurtVignetteTime: 0.35,
  /** navigator.vibrate patterns in ms (only when the Vibration setting is on). */
  vibrate: { hurt: 35, kill: 18, explosion: 70, death: [80, 40, 160] as number[] },
} as const;

export const AUDIO = {
  /** Sounds fade out linearly (with a curve) to silence at this distance from the player. */
  hearingRange: 1150,
  /** Distance at which a sound is panned fully to one side. */
  panDistance: 520,
  /** Hard cap on simultaneous one-shot voices; extra sounds are dropped. */
  maxVoices: 26,
  /** Max running chainsaw/flamethrower loops (the nearest win). */
  maxLoops: 3,
  /** Player footstep every N px walked; bots' footsteps are only heard within botFootstepRange. */
  footstepStride: 46,
  botFootstepRange: 320,
  /** Minimum seconds between repeats of the same sound id (prevents machine-gun stacking). */
  minRepeat: { footstep: 0.05, hit: 0.03, impact: 0.04, shot: 0.025, swing: 0.03, burn: 0.15 } as Record<string, number>,
} as const;

/** Screen-edge arrows pointing at things you heard but can't see. */
export const SOUND_INDICATORS = {
  duration: 1.3,
  maxActive: 10,
  /** Ignore sounds closer than this (you're basically on top of them). */
  minDistance: 60,
  /** Inset from the screen edge, CSS px. */
  edgeInset: 34,
  colors: { attack: 0xff5a4f, shot: 0xffa53a, pickup: 0xffd447, explosion: 0xff8a3a, step: 0xcfd6e6 } as Record<string, number>,
} as const;

/** Checking for new deployed versions (service worker updates). */
export const UPDATES = {
  /** How often an open tab asks the server for a newer version. */
  checkEveryMinutes: 30,
  /** While a fight is on, the "update ready" banner waits; re-check this often (ms). */
  retryMs: 2000,
  /** Scenes during which the banner is held back (it would cover the HUD and a refresh ends the run). */
  quietScenes: ['Game', 'Pause'] as string[],
} as const;

/** First-run help in round 1: an arrow to the nearest weapon and a tip, until the first pickup. */
export const HINTS = {
  /** Only for players with fewer completed/abandoned runs than this (lifetime stats). */
  maxLifetimeRuns: 3,
  /** Seconds into round 1 before the hint appears (let players look around first). */
  delay: 3,
  /** Distance of the orbiting arrow from the player's centre (world px; inside the awareness circle). */
  arrowDistance: 40,
  color: 0xffd447,
} as const;

/** Touch-only aim assist: the right stick's aim bends gently toward a visible enemy near the aim line. */
export const AIM_ASSIST = {
  /** Enemies within this angle of the stick direction are candidates. */
  maxAngleDeg: 14,
  /** Fraction of the angle gap closed toward the target; fades to 0 at the edge of the cone. */
  strength: 0.55,
  /** World px. */
  range: 520,
} as const;

/** Black-screen watchdog (see src/render/watchdog.ts and the inline script in index.html). */
export const WATCHDOG = {
  /** Check interval (ms). */
  intervalMs: 1000,
  /** No new frame for this long while visible → try to repair, then report. */
  stallSeconds: 3,
  /** After a repair attempt, wait this long before showing the diagnostics panel. */
  healGraceSeconds: 3,
  /** The canvas must cover at least this fraction of the window in each direction. */
  minCoverage: 0.9,
} as const;
