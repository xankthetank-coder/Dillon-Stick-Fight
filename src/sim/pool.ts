/** Fixed-capacity object pool: no allocations during play. */
export class Pool<T extends { active: boolean }> {
  readonly items: T[];
  constructor(
    capacity: number,
    factory: () => T,
  ) {
    this.items = Array.from({ length: capacity }, factory);
  }
  /** Returns an inactive item (marked active), or null when the pool is exhausted. */
  obtain(): T | null {
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      if (!it.active) {
        it.active = true;
        return it;
      }
    }
    return null;
  }
  countActive(): number {
    let n = 0;
    for (let i = 0; i < this.items.length; i++) if (this.items[i].active) n++;
    return n;
  }
  clear() {
    for (const it of this.items) it.active = false;
  }
}
