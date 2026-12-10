/** A floating virtual joystick (pure logic, unit tested). */
export class Joystick {
  active = false;
  pointerId = -1;
  baseX = 0;
  baseY = 0;
  knobX = 0;
  knobY = 0;

  constructor(
    public radius: number,
    public deadZone: number,
  ) {}

  begin(id: number, x: number, y: number) {
    this.active = true;
    this.pointerId = id;
    this.baseX = this.knobX = x;
    this.baseY = this.knobY = y;
  }

  move(x: number, y: number) {
    if (!this.active) return;
    let dx = x - this.baseX;
    let dy = y - this.baseY;
    const d = Math.hypot(dx, dy);
    if (d > this.radius) {
      // Let the base trail the thumb a little when it overshoots, so it never feels stuck.
      const over = d - this.radius;
      const trail = Math.min(over, this.radius * 0.6);
      this.baseX += (dx / d) * trail;
      this.baseY += (dy / d) * trail;
      dx = x - this.baseX;
      dy = y - this.baseY;
      const d2 = Math.hypot(dx, dy);
      if (d2 > this.radius) {
        dx = (dx / d2) * this.radius;
        dy = (dy / d2) * this.radius;
      }
    }
    this.knobX = this.baseX + dx;
    this.knobY = this.baseY + dy;
  }

  end() {
    this.active = false;
    this.pointerId = -1;
  }

  /** Raw push in [0,1]. */
  magnitude(): number {
    if (!this.active) return 0;
    return Math.min(1, Math.hypot(this.knobX - this.baseX, this.knobY - this.baseY) / this.radius);
  }

  /** Direction vector scaled by push, with the dead zone removed and rescaled to [0,1]. */
  value(): { x: number; y: number; mag: number } {
    const m = this.magnitude();
    if (m <= this.deadZone) return { x: 0, y: 0, mag: 0 };
    const dx = this.knobX - this.baseX;
    const dy = this.knobY - this.baseY;
    const d = Math.hypot(dx, dy) || 1;
    const scaled = (m - this.deadZone) / (1 - this.deadZone);
    return { x: (dx / d) * scaled, y: (dy / d) * scaled, mag: scaled };
  }
}

/** Maps a right-stick push past the attack threshold onto an aim distance. */
export function aimDistanceFromPush(push: number, threshold: number, minD: number, maxD: number): number {
  const t = Math.max(0, Math.min(1, (push - threshold) / Math.max(1e-6, 1 - threshold)));
  return minD + (maxD - minD) * t;
}
