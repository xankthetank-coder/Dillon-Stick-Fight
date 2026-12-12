/** One abstract input frame, produced by touch or keyboard/mouse and consumed by the game. */
export interface InputFrame {
  /** Movement vector, length <= 1. */
  moveX: number;
  moveY: number;
  /** Unit aim direction; both zero when there is no aim input. */
  aimX: number;
  aimY: number;
  /** World-pixel distance to the aim target (grenade launcher range). */
  aimDistance: number;
  /** Attack is held this frame. */
  attack: boolean;
  /** Edge-triggered swap/pickup request. */
  swapPressed: boolean;
  /** Edge-triggered pause request. */
  pausePressed: boolean;
  /** The aim came from the touch right stick (aim assist applies only then). */
  touchAim: boolean;
}

export function emptyFrame(): InputFrame {
  return { moveX: 0, moveY: 0, aimX: 0, aimY: 0, aimDistance: 0, attack: false, swapPressed: false, pausePressed: false, touchAim: false };
}
