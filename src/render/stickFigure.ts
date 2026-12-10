import Phaser from 'phaser';

export type ArmStyle = 'fists' | 'melee' | 'gun' | 'heavy';

export interface FigurePose {
  x: number;
  y: number;
  facing: number;
  radius: number;
  color: number;
  /** Walk cycle phase in radians. */
  walkPhase: number;
  /** 0..1 how fast the figure is moving (scales the leg swing). */
  moveFrac: number;
  armStyle: ArmStyle;
  /** Attack animation progress 0..1, or <0 when idle. */
  attackT: number;
  /** Melee swing arc in radians (for the swing sweep). */
  swingArc: number;
  /** Alternating punch hand (0 or 1). */
  punchSide: number;
  /** 0..1 white hit flash. */
  flash: number;
  alpha: number;
}

export interface WeaponAnchor {
  x: number;
  y: number;
  angle: number;
}

const OUT: WeaponAnchor = { x: 0, y: 0, angle: 0 };

/**
 * Draws a top-down stick figure: head in front, a body line along the facing direction,
 * arms posed for the weapon type and legs that swing while walking.
 * Returns where (and at what angle) the held weapon should be drawn.
 */
export function drawStickFigure(g: Phaser.GameObjects.Graphics, p: FigurePose): WeaponAnchor {
  const s = p.radius / 13;
  const cos = Math.cos(p.facing);
  const sin = Math.sin(p.facing);
  // local (forward, right) -> world
  const wx = (lx: number, ly: number) => p.x + (lx * cos - ly * sin) * s;
  const wy = (lx: number, ly: number) => p.y + (lx * sin + ly * cos) * s;
  const color = p.flash > 0.01 ? lerpColor(p.color, 0xffffff, Math.min(1, p.flash * 1.4)) : p.color;
  const lw = 3.2 * s;

  // shadow
  g.fillStyle(0x000000, 0.22 * p.alpha);
  g.fillEllipse(p.x + 2 * s, p.y + 3 * s, 30 * s, 24 * s);

  // legs
  const swing = Math.sin(p.walkPhase) * 7 * p.moveFrac;
  g.lineStyle(lw, color, p.alpha);
  line(g, wx(-8, 0), wy(-8, 0), wx(-17 + swing, -6), wy(-17 + swing, -6));
  line(g, wx(-8, 0), wy(-8, 0), wx(-17 - swing, 6), wy(-17 - swing, 6));

  // torso
  line(g, wx(-8, 0), wy(-8, 0), wx(3, 0), wy(3, 0));

  // arms
  const sx = 1;
  const armSwing = -swing * 0.45;
  let hand1x = 0,
    hand1y = 0,
    hand2x = 0,
    hand2y = 0;
  let anchorLx = 0,
    anchorLy = 0,
    anchorAngle = 0;
  const t = p.attackT;
  switch (p.armStyle) {
    case 'fists': {
      hand1x = 10 + armSwing;
      hand1y = -7;
      hand2x = 10 - armSwing;
      hand2y = 7;
      if (t >= 0) {
        const ext = Math.sin(Math.min(1, t) * Math.PI) * 11;
        if (p.punchSide === 0) {
          hand1x += ext;
          hand1y += ext * 0.45;
        } else {
          hand2x += ext;
          hand2y -= ext * 0.45;
        }
      }
      anchorLx = hand2x;
      anchorLy = hand2y;
      break;
    }
    case 'melee': {
      // Weapon sweeps from one side of the arc to the other during the swing.
      const rest = 0.95;
      let a = rest;
      if (t >= 0) {
        const half = p.swingArc / 2;
        const k = easeOut(Math.min(1, t));
        a = half - k * p.swingArc * 1.05;
        if (t > 1) a = -half;
      }
      const reach = 13;
      hand1x = Math.cos(a) * reach + 1;
      hand1y = Math.sin(a) * reach;
      hand2x = hand1x - Math.cos(a) * 3;
      hand2y = hand1y - Math.sin(a) * 3;
      anchorLx = hand1x;
      anchorLy = hand1y;
      anchorAngle = t >= 0 ? a : a - 0.55;
      break;
    }
    case 'gun': {
      const recoil = t >= 0 ? Math.sin(Math.min(1, t) * Math.PI) * 3 : 0;
      hand1x = 15 - recoil;
      hand1y = 1;
      hand2x = 11 - recoil;
      hand2y = 4;
      anchorLx = 13 - recoil;
      anchorLy = 2;
      anchorAngle = 0;
      break;
    }
    case 'heavy': {
      const shake = t >= 0 ? Math.sin(t * 40) * 0.8 : 0;
      hand1x = 9;
      hand1y = 7 + shake;
      hand2x = 15;
      hand2y = 0 + shake;
      anchorLx = 11;
      anchorLy = 4 + shake;
      anchorAngle = 0;
      break;
    }
  }
  line(g, wx(sx, -1), wy(sx, -1), wx(hand1x, hand1y), wy(hand1x, hand1y));
  line(g, wx(sx, 1), wy(sx, 1), wx(hand2x, hand2y), wy(hand2x, hand2y));
  g.fillStyle(color, p.alpha);
  g.fillCircle(wx(hand1x, hand1y), wy(hand1x, hand1y), 2.4 * s);
  g.fillCircle(wx(hand2x, hand2y), wy(hand2x, hand2y), 2.4 * s);

  // head
  g.fillStyle(color, p.alpha);
  g.fillCircle(wx(6, 0), wy(6, 0), 6.6 * s);
  g.lineStyle(1.6 * s, 0x000000, 0.55 * p.alpha);
  g.strokeCircle(wx(6, 0), wy(6, 0), 6.6 * s);
  // eyes hint the facing direction
  g.fillStyle(0x111111, 0.85 * p.alpha);
  g.fillCircle(wx(9.5, -2.6), wy(9.5, -2.6), 1.2 * s);
  g.fillCircle(wx(9.5, 2.6), wy(9.5, 2.6), 1.2 * s);

  OUT.x = wx(anchorLx, anchorLy);
  OUT.y = wy(anchorLx, anchorLy);
  OUT.angle = p.facing + anchorAngle;
  return OUT;
}

function line(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number) {
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.strokePath();
}

function easeOut(t: number) {
  return 1 - (1 - t) * (1 - t);
}

export function lerpColor(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 255,
    ag = (a >> 8) & 255,
    ab = a & 255;
  const br = (b >> 16) & 255,
    bg = (b >> 8) & 255,
    bb = b & 255;
  return (
    (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t)
  );
}
