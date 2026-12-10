/** Round structure rules. */
export const ROUNDS = {
  /** Refill the carried weapon's ammo/fuel at the start of the next round. */
  refillCarriedWeapon: true,
  countdownSeconds: 3,
  /** Slow motion after the round's final kill (time scale, real seconds). */
  finalKillSlowMo: { scale: 0.25, duration: 1.5 },
  /** Slow motion when the player dies. */
  deathSlowMo: { scale: 0.3, duration: 1.4 },
  /** Rounds per house before rotating to the next one. */
  mapRotationEvery: 3,
  /** Kills within this many seconds chain into a multi-kill. */
  multiKillWindow: 3,
} as const;

/** Map id for a round: houses rotate every `mapRotationEvery` rounds. */
export function mapIdForRound(round: number, mapIds: readonly string[]): string {
  if (mapIds.length === 0) throw new Error('no maps');
  const r = Math.max(1, Math.floor(round));
  return mapIds[Math.floor((r - 1) / ROUNDS.mapRotationEvery) % mapIds.length];
}
