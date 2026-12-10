/** Formats seconds as m:ss. */
export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

export function formatPercent(frac: number): string {
  return `${Math.round(Math.max(0, Math.min(1, frac)) * 100)}%`;
}
