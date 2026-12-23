// Pure, dependency-free run-state logic for Órbita Cero.
// No Phaser imports and no DOM access: storage is injected, so this module
// can be unit-tested with `node --test` (Node 26 native type-stripping).
// `GameState` (./GameState.ts) wraps these functions with events/persistence.

export type WeaponId = 'conventional' | 'multishot' | 'laser' | 'flamethrower' | 'rocket';

export type PowerupId = 'speed' | 'shield' | 'extra-life';

export interface Checkpoint {
  level: number;
  x: number;
  y: number;
  score: number;
  lives: number;
  weaponId: WeaponId;
}

export interface RunState {
  characterId: string;
  lives: number;
  score: number;
  level: number;
  weaponId: WeaponId;
  powerups: PowerupId[];
  checkpoints: Record<number, Checkpoint>;
  lastCheckpoint: Checkpoint | null;
  position: { x: number; y: number };
  gameOver: boolean;
}

export interface CreateRunOptions {
  lives?: number;
  score?: number;
  level?: number;
  weaponId?: WeaponId;
}

export const DEFAULT_LIVES = 3;
export const DEFAULT_LEVEL = 1;
export const DEFAULT_WEAPON: WeaponId = 'conventional';

export function createRunState(characterId: string, options: CreateRunOptions = {}): RunState {
  return {
    characterId,
    lives: options.lives ?? DEFAULT_LIVES,
    score: options.score ?? 0,
    level: options.level ?? DEFAULT_LEVEL,
    weaponId: options.weaponId ?? DEFAULT_WEAPON,
    powerups: [],
    checkpoints: {},
    lastCheckpoint: null,
    position: { x: 0, y: 0 },
    gameOver: false,
  };
}

export function addScore(state: RunState, points: number): RunState {
  if (points <= 0) {
    return state;
  }
  return { ...state, score: state.score + points };
}

export function loseLife(state: RunState): RunState {
  const lives = Math.max(0, state.lives - 1);
  return { ...state, lives, gameOver: lives === 0 };
}

export function gainLife(state: RunState): RunState {
  return { ...state, lives: state.lives + 1, gameOver: false };
}

export function setWeapon(state: RunState, weaponId: WeaponId): RunState {
  return { ...state, weaponId };
}

export function hasPowerup(state: RunState, powerupId: PowerupId): boolean {
  return state.powerups.includes(powerupId);
}

export function addPowerup(state: RunState, powerupId: PowerupId): RunState {
  // extra-life is consumable: it restores a life immediately and is not stored.
  if (powerupId === 'extra-life') {
    return gainLife(state);
  }
  if (state.powerups.includes(powerupId)) {
    return state;
  }
  return { ...state, powerups: [...state.powerups, powerupId] };
}

export function removePowerup(state: RunState, powerupId: PowerupId): RunState {
  if (!state.powerups.includes(powerupId)) {
    return state;
  }
  return { ...state, powerups: state.powerups.filter((id) => id !== powerupId) };
}

export function setCheckpoint(state: RunState, checkpoint: Checkpoint): RunState {
  return {
    ...state,
    checkpoints: { ...state.checkpoints, [checkpoint.level]: { ...checkpoint } },
    lastCheckpoint: { ...checkpoint },
  };
}

export function restoreCheckpoint(state: RunState, level?: number): RunState {
  const checkpoint = level === undefined ? state.lastCheckpoint : state.checkpoints[level];
  if (!checkpoint) {
    return state;
  }
  return {
    ...state,
    level: checkpoint.level,
    score: checkpoint.score,
    lives: checkpoint.lives,
    weaponId: checkpoint.weaponId,
    position: { x: checkpoint.x, y: checkpoint.y },
    gameOver: false,
  };
}

export function resetRun(state: RunState): RunState {
  return createRunState(state.characterId);
}

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function loadBestScore(storage: KeyValueStorage, key: string): number {
  try {
    const raw = storage.getItem(key);
    if (raw === null) {
      return 0;
    }
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveBestScore(storage: KeyValueStorage, score: number, key: string): number {
  const best = Math.max(loadBestScore(storage, key), score);
  try {
    storage.setItem(key, String(best));
  } catch {
    // Persistence is best-effort; callers still receive the computed best.
  }
  return best;
}
