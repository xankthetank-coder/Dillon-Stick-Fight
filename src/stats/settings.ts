import { bool, getStorage, loadVersioned, num, obj, oneOf, saveVersioned, type StorageLike } from './storage';

export type JoystickSize = 'small' | 'medium' | 'large';
export type TouchControlsMode = 'auto' | 'on' | 'off';

export interface Settings {
  masterVolume: number;
  sfxVolume: number;
  screenShake: boolean;
  vibration: boolean;
  joystickSize: JoystickSize;
  touchControls: TouchControlsMode;
  aimAssist: boolean;
}

export const SETTINGS_KEY = 'dsg.settings';
export const SETTINGS_VERSION = 1;

export function defaultSettings(): Settings {
  return {
    masterVolume: 0.8,
    sfxVolume: 0.9,
    screenShake: true,
    vibration: true,
    joystickSize: 'medium',
    touchControls: 'auto',
    aimAssist: true,
  };
}

export function sanitizeSettings(raw: unknown): Settings {
  const d = defaultSettings();
  const o = obj(raw);
  return {
    masterVolume: num(o.masterVolume, d.masterVolume, 0, 1),
    sfxVolume: num(o.sfxVolume, d.sfxVolume, 0, 1),
    screenShake: bool(o.screenShake, d.screenShake),
    vibration: bool(o.vibration, d.vibration),
    joystickSize: oneOf(o.joystickSize, ['small', 'medium', 'large'] as const, d.joystickSize),
    touchControls: oneOf(o.touchControls, ['auto', 'on', 'off'] as const, d.touchControls),
    aimAssist: bool(o.aimAssist, d.aimAssist),
  };
}

type Listener = (s: Settings) => void;

class SettingsStore {
  private current: Settings;
  private listeners = new Set<Listener>();
  constructor(private storage: StorageLike) {
    this.current = loadVersioned(SETTINGS_KEY, SETTINGS_VERSION, sanitizeSettings, defaultSettings, storage);
  }
  get(): Readonly<Settings> {
    return this.current;
  }
  set<K extends keyof Settings>(key: K, value: Settings[K]) {
    this.current = sanitizeSettings({ ...this.current, [key]: value });
    saveVersioned(SETTINGS_KEY, SETTINGS_VERSION, this.current, this.storage);
    for (const l of this.listeners) l(this.current);
  }
  subscribe(l: Listener): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
}

let store: SettingsStore | null = null;
export function settings(): SettingsStore {
  if (!store) store = new SettingsStore(getStorage());
  return store;
}
