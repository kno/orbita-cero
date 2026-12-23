// Pure Konami-code sequence matching for Órbita Cero (T12 / S10).
// No Phaser imports, so this module is unit-tested with `node --test`
// (konamiLogic.test.ts). KonamiCode.ts adapts keyboard/gamepad events to
// these key names; user-facing text lives in LevelScene only.

/** Key names accepted by the sequence matcher (keyboard or gamepad). */
export type KonamiKey = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT' | 'B' | 'A';

/** The classic Konami code, in order. */
export const KONAMI_SEQUENCE: readonly KonamiKey[] = [
  'UP', 'UP', 'DOWN', 'DOWN', 'LEFT', 'RIGHT', 'LEFT', 'RIGHT', 'B', 'A',
] as const;

const KONAMI_KEYS: ReadonlySet<string> = new Set(KONAMI_SEQUENCE);

/** True when `value` is one of the six sequence key names. */
export function isKonamiKey(value: unknown): value is KonamiKey {
  return typeof value === 'string' && KONAMI_KEYS.has(value);
}

/**
 * Sequence state machine. `feed()` advances on the expected next key and
 * returns true exactly once, on the key that completes the sequence.
 * A wrong key resets progress, except when the wrong key is itself the
 * first key of the sequence (e.g. an extra UP after UP, UP): then the
 * new attempt starts at progress 1 instead of being lost.
 */
export class KonamiTracker {
  private _progress = 0;

  /** Number of sequence keys matched so far (0..sequence length - 1). */
  get progress(): number {
    return this._progress;
  }

  /** Feed one key. Returns true only on the completing key. */
  feed(key: KonamiKey): boolean {
    if (key === KONAMI_SEQUENCE[this._progress]) {
      this._progress += 1;
    } else if (key === KONAMI_SEQUENCE[0]) {
      this._progress = 1;
    } else {
      this._progress = 0;
    }
    if (this._progress >= KONAMI_SEQUENCE.length) {
      this._progress = 0;
      return true;
    }
    return false;
  }

  /** Clear partial progress. */
  reset(): void {
    this._progress = 0;
  }
}

/** Create a fresh tracker (equivalent to `new KonamiTracker()`). */
export function createKonamiTracker(): KonamiTracker {
  return new KonamiTracker();
}
