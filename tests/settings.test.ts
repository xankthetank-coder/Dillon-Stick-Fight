import { describe, expect, it } from 'vitest';
import { SETTINGS_KEY, SETTINGS_VERSION, defaultSettings, sanitizeSettings } from '../src/stats/settings';
import { createMemoryStorage, loadVersioned, saveVersioned } from '../src/stats/storage';

describe('settings storage', () => {
  it('returns defaults for missing data', () => {
    const s = createMemoryStorage();
    expect(loadVersioned(SETTINGS_KEY, SETTINGS_VERSION, sanitizeSettings, defaultSettings, s)).toEqual(defaultSettings());
  });

  it('returns defaults for corrupt JSON and wrong versions', () => {
    const s = createMemoryStorage();
    s.setItem(SETTINGS_KEY, '{not json');
    expect(loadVersioned(SETTINGS_KEY, SETTINGS_VERSION, sanitizeSettings, defaultSettings, s)).toEqual(defaultSettings());
    s.setItem(SETTINGS_KEY, JSON.stringify({ v: 999, data: { masterVolume: 0.1 } }));
    expect(loadVersioned(SETTINGS_KEY, SETTINGS_VERSION, sanitizeSettings, defaultSettings, s)).toEqual(defaultSettings());
  });

  it('round-trips and clamps values', () => {
    const s = createMemoryStorage();
    saveVersioned(SETTINGS_KEY, SETTINGS_VERSION, { ...defaultSettings(), masterVolume: 7, joystickSize: 'huge' }, s);
    const loaded = loadVersioned(SETTINGS_KEY, SETTINGS_VERSION, sanitizeSettings, defaultSettings, s);
    expect(loaded.masterVolume).toBe(1);
    expect(loaded.joystickSize).toBe('medium');
  });

  it('sanitizes garbage', () => {
    expect(sanitizeSettings(null)).toEqual(defaultSettings());
    expect(sanitizeSettings([1, 2])).toEqual(defaultSettings());
    expect(sanitizeSettings({ vibration: 'yes', screenShake: false }).screenShake).toBe(false);
  });
});
