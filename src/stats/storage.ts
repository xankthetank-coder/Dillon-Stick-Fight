/**
 * Versioned, crash-proof localStorage helpers. Bad or missing data always falls back to defaults.
 */

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  getItem(key: string) {
    return this.map.has(key) ? (this.map.get(key) as string) : null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, String(value));
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
}

let cached: StorageLike | null = null;

/** localStorage when usable (private mode / disabled storage falls back to memory). */
export function getStorage(): StorageLike {
  if (cached) return cached;
  try {
    const ls = (globalThis as { localStorage?: StorageLike }).localStorage;
    if (ls) {
      const probe = '__dsg_probe__';
      ls.setItem(probe, '1');
      ls.removeItem(probe);
      cached = ls;
      return ls;
    }
  } catch {
    /* fall through */
  }
  cached = new MemoryStorage();
  return cached;
}

export function createMemoryStorage(): StorageLike {
  return new MemoryStorage();
}

interface Envelope {
  v: number;
  data: unknown;
}

/**
 * Loads `key`, checks the schema version, and runs `sanitize` on the payload.
 * Any failure (missing, corrupt JSON, wrong version, sanitize throwing) returns `defaults()`.
 */
export function loadVersioned<T>(
  key: string,
  version: number,
  sanitize: (raw: unknown) => T,
  defaults: () => T,
  storage: StorageLike = getStorage(),
): T {
  try {
    const text = storage.getItem(key);
    if (!text) return defaults();
    const env = JSON.parse(text) as Envelope;
    if (!env || typeof env !== 'object' || env.v !== version) return defaults();
    return sanitize(env.data);
  } catch {
    return defaults();
  }
}

export function saveVersioned<T>(key: string, version: number, data: T, storage: StorageLike = getStorage()): boolean {
  try {
    storage.setItem(key, JSON.stringify({ v: version, data }));
    return true;
  } catch {
    return false;
  }
}

// ---- small validators used by sanitizers ----

export function num(v: unknown, fallback: number, min = -Infinity, max = Infinity): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
}

export function int(v: unknown, fallback: number, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  return Math.round(num(v, fallback, min, max));
}

export function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

export function str(v: unknown, fallback: string, maxLen = 64): string {
  return typeof v === 'string' ? v.slice(0, maxLen) : fallback;
}

export function oneOf<T extends string>(v: unknown, options: readonly T[], fallback: T): T {
  return typeof v === 'string' && (options as readonly string[]).includes(v) ? (v as T) : fallback;
}

export function obj(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

/** A record of non-negative integer counters keyed by string. */
export function counterRecord(v: unknown, maxKeys = 64): Record<string, number> {
  const out: Record<string, number> = {};
  const o = obj(v);
  let n = 0;
  for (const k of Object.keys(o)) {
    if (n >= maxKeys) break;
    if (typeof k !== 'string' || k.length > 32) continue;
    const val = o[k];
    if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
      out[k] = Math.round(val);
      n++;
    }
  }
  return out;
}
