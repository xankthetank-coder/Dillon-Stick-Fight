import { settings } from '../stats/settings';

/** navigator.vibrate, respecting the Vibration setting. Silently does nothing where unsupported (e.g. iOS). */
export function vibrate(pattern: number | number[]) {
  if (!settings().get().vibration) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* ignore */
  }
}
