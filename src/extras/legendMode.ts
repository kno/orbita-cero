// "Modo Leyenda" buff state for Órbita Cero (T12 / S10).
// Pure, Phaser-free and clock-injected: LevelScene owns the visual trail
// and the score hook, this module owns only expiry / multiplier rules.
// Unit-tested in legendModeLogic.test.ts.
//
// Note on infinite ammo: weapons in this build use cooldowns, not a
// magazine/ammo counter (see WeaponSystem), so there is no ammo pool to
// exhaust. The flag below records the intent for T13 / any future ammo
// system; LevelScene does not fake it by bypassing cooldowns.

/** Duration of one legend-mode activation, in milliseconds. */
export const LEGEND_DURATION_MS = 30_000;

/** Score multiplier applied while legend mode is active. */
export const LEGEND_SCORE_MULTIPLIER = 2;

/** Mutable buff state, held by LevelScene for the current level run. */
export interface LegendModeState {
  /** Scene-clock ms at which the buff expires, or null when never activated. */
  activeUntil: number | null;
}

/** Create an inactive legend-mode state. */
export function createLegendModeState(): LegendModeState {
  return { activeUntil: null };
}

/**
 * Activate (or extend) legend mode from `now` for `durationMs`.
 * Mutates and returns the same state object for call-site convenience.
 */
export function activateLegendMode(
  state: LegendModeState,
  now: number,
  durationMs: number = LEGEND_DURATION_MS,
): LegendModeState {
  state.activeUntil = now + durationMs;
  return state;
}

/** True while `now` is strictly before the expiry instant. */
export function isLegendModeActive(state: LegendModeState, now: number): boolean {
  return state.activeUntil !== null && now < state.activeUntil;
}

/** Milliseconds of legend mode remaining at `now` (0 when inactive). */
export function legendModeRemainingMs(state: LegendModeState, now: number): number {
  return state.activeUntil === null ? 0 : Math.max(0, state.activeUntil - now);
}

/** Score multiplier at `now`: double while active, single otherwise. */
export function legendScoreMultiplier(state: LegendModeState, now: number): number {
  return isLegendModeActive(state, now) ? LEGEND_SCORE_MULTIPLIER : 1;
}

/** Infinite-ammo flag at `now` (see module note: no ammo pool exists yet). */
export function isLegendInfiniteAmmo(state: LegendModeState, now: number): boolean {
  return isLegendModeActive(state, now);
}
