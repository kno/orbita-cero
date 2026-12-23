// Local top-10 ranking logic for Órbita Cero (T10 / S7).
// Pure TypeScript: no Phaser imports and no direct DOM access — storage is
// injected, so this module is unit-tested with `node --test`.

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface RankingEntry {
  /** Exactly three uppercase A-Z letters. */
  initials: string;
  /** Character id, e.g. `vega` / `torvo` / `farero`. */
  characterId: string;
  /** Final score for the run. */
  score: number;
  /** Highest level reached (1..10). */
  level: number;
  /** ISO-8601 timestamp of the run. */
  date: string;
}

export const RANKING_STORAGE_KEY = 'orbita-cero-ranking-v1';
export const MAX_RANKING_ENTRIES = 10;

const INITIALS_PATTERN = /^[A-Z]{3}$/;

/** True when `initials` is exactly three uppercase A-Z letters. */
export function isValidInitials(initials: unknown): initials is string {
  return typeof initials === 'string' && INITIALS_PATTERN.test(initials);
}

/** Trim + uppercase, returning the normalized initials or null when invalid. */
export function normalizeInitials(initials: unknown): string | null {
  if (typeof initials !== 'string') {
    return null;
  }
  const normalized = initials.trim().toUpperCase();
  return INITIALS_PATTERN.test(normalized) ? normalized : null;
}

/** True when an entry has valid initials, ranges and required fields. */
export function validateEntry(entry: unknown): entry is RankingEntry {
  if (!entry || typeof entry !== 'object') {
    return false;
  }
  const candidate = entry as Partial<RankingEntry>;
  return (
    isValidInitials(candidate.initials) &&
    typeof candidate.characterId === 'string' &&
    candidate.characterId.length > 0 &&
    typeof candidate.score === 'number' &&
    Number.isFinite(candidate.score) &&
    candidate.score >= 0 &&
    typeof candidate.level === 'number' &&
    Number.isInteger(candidate.level) &&
    candidate.level >= 1 &&
    candidate.level <= 10 &&
    typeof candidate.date === 'string' &&
    candidate.date.length > 0
  );
}

/** Descending by score (stable for ties); returns a new array. */
export function sortRanking(entries: readonly RankingEntry[]): RankingEntry[] {
  return [...entries].sort((a, b) => b.score - a.score);
}

function capRanking(entries: readonly RankingEntry[]): RankingEntry[] {
  return sortRanking(entries).slice(0, MAX_RANKING_ENTRIES);
}

/**
 * Append `entry` and return the sorted, capped list. Appending never
 * dedupes: identical initials + score entries are kept. Invalid entries
 * are rejected and the input list is returned unchanged.
 */
export function addScore(
  entries: readonly RankingEntry[],
  entry: RankingEntry,
): RankingEntry[] {
  if (!validateEntry(entry)) {
    return [...entries];
  }
  return capRanking([...entries, { ...entry }]);
}

/** Load, validate, sort and cap the stored ranking; corrupt data yields []. */
export function loadRanking(
  storage: KeyValueStorage,
  key = RANKING_STORAGE_KEY,
): RankingEntry[] {
  try {
    const raw = storage.getItem(key);
    if (raw === null || raw === undefined) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return capRanking(parsed.filter(validateEntry));
  } catch {
    return [];
  }
}

/** Sort, cap and persist `entries`; returns the list actually stored. */
export function saveRanking(
  storage: KeyValueStorage,
  entries: readonly RankingEntry[],
  key = RANKING_STORAGE_KEY,
): RankingEntry[] {
  const capped = capRanking(entries.filter(validateEntry));
  try {
    storage.setItem(key, JSON.stringify(capped));
  } catch {
    // Persistence is best-effort; callers still receive the computed list.
  }
  return capped;
}

/** Load, append, persist and return the updated ranking. */
export function addRankingScore(
  storage: KeyValueStorage,
  entry: RankingEntry,
  key = RANKING_STORAGE_KEY,
): RankingEntry[] {
  return saveRanking(storage, addScore(loadRanking(storage, key), entry), key);
}

/** `localStorage` when the host provides it, otherwise null (no DOM crash). */
export function defaultStorage(): KeyValueStorage | null {
  try {
    const candidate = (globalThis as { localStorage?: KeyValueStorage }).localStorage;
    return candidate ?? null;
  } catch {
    return null;
  }
}
