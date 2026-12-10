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
  /** Darkness render texture resolution relative to the canvas (lower = faster, softer edges). */
  fogResolution: 0.5,
  /** Memory (fog of war) texture resolution relative to world pixels. */
  memoryResolution: 0.25,
  unexploredDarkness: 0.97,
  rememberedDarkness: 0.62,
  /** Baked map texture resolution multiplier (clamped so it never exceeds maxTextureSize). */
  mapTextureScale: 1.5,
  maxTextureSize: 4096,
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
  clearance: 14,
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
