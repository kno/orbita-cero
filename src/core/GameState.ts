// Typed, dependency-free game-state store for Órbita Cero (T4 / S3).
// Pure TypeScript: no Phaser imports. All mutation math lives in
// ./gameStateLogic.ts; this class adds subscribe/emit and guarded
// localStorage persistence of the best score.
//
// Downstream tasks (T5-T12) should use `getSharedGameState()` from scenes
// (exposed via BaseScene) instead of creating their own instances.

import { BEST_SCORE_KEY } from '../config/constants';
import {
  addPowerup as addPowerupLogic,
  addScore as addScoreLogic,
  createRunState,
  gainLife as gainLifeLogic,
  hasPowerup as hasPowerupLogic,
  loadBestScore,
  loseLife as loseLifeLogic,
  removePowerup as removePowerupLogic,
  resetRun as resetRunLogic,
  restoreCheckpoint as restoreCheckpointLogic,
  saveBestScore,
  setCheckpoint as setCheckpointLogic,
  setWeapon as setWeaponLogic,
  type Checkpoint,
  type KeyValueStorage,
  type PowerupId,
  type RunState,
  type WeaponId,
} from './gameStateLogic';

export type { Checkpoint, PowerupId, RunState, WeaponId };

export type GameStateEventType =
  | 'score'
  | 'life'
  | 'weapon'
  | 'powerup'
  | 'checkpoint'
  | 'reset'
  | 'gameover';

export type GameStateListener = (type: GameStateEventType, state: Readonly<RunState>) => void;

function defaultStorage(): KeyValueStorage | null {
  try {
    const candidate = (globalThis as { localStorage?: KeyValueStorage }).localStorage;
    return candidate ?? null;
  } catch {
    return null;
  }
}

export class GameState {
  private _state: RunState;
  private readonly _listeners = new Set<GameStateListener>();
  private readonly _storage: KeyValueStorage | null;
  private _bestScore: number;

  constructor(characterId = 'vega', storage: KeyValueStorage | null = defaultStorage()) {
    this._state = createRunState(characterId);
    this._storage = storage;
    this._bestScore = storage ? loadBestScore(storage, BEST_SCORE_KEY) : 0;
  }

  // Read-only accessors -------------------------------------------------------

  get state(): Readonly<RunState> {
    return this._state;
  }

  get characterId(): string {
    return this._state.characterId;
  }

  get lives(): number {
    return this._state.lives;
  }

  get score(): number {
    return this._state.score;
  }

  get level(): number {
    return this._state.level;
  }

  get weaponId(): WeaponId {
    return this._state.weaponId;
  }

  get powerups(): readonly PowerupId[] {
    return this._state.powerups;
  }

  get checkpoints(): Readonly<Record<number, Checkpoint>> {
    return this._state.checkpoints;
  }

  get lastCheckpoint(): Checkpoint | null {
    return this._state.lastCheckpoint;
  }

  get position(): Readonly<{ x: number; y: number }> {
    return this._state.position;
  }

  get isGameOver(): boolean {
    return this._state.gameOver;
  }

  get bestScore(): number {
    return this._bestScore;
  }

  // Subscription --------------------------------------------------------------

  subscribe(listener: GameStateListener): () => void {
    this._listeners.add(listener);
    return () => {
      this._listeners.delete(listener);
    };
  }

  private emit(type: GameStateEventType): void {
    for (const listener of this._listeners) {
      listener(type, this._state);
    }
  }

  private persistBestScore(): void {
    if (!this._storage) {
      return;
    }
    this._bestScore = saveBestScore(this._storage, this._state.score, BEST_SCORE_KEY);
  }

  // Actions -------------------------------------------------------------------

  addScore(points: number): void {
    this._state = addScoreLogic(this._state, points);
    this.persistBestScore();
    this.emit('score');
  }

  loseLife(): void {
    this._state = loseLifeLogic(this._state);
    this.emit(this._state.gameOver ? 'gameover' : 'life');
  }

  gainLife(): void {
    this._state = gainLifeLogic(this._state);
    this.emit('life');
  }

  setWeapon(weaponId: WeaponId): void {
    this._state = setWeaponLogic(this._state, weaponId);
    this.emit('weapon');
  }

  addPowerup(powerupId: PowerupId): void {
    this._state = addPowerupLogic(this._state, powerupId);
    this.emit('powerup');
  }

  removePowerup(powerupId: PowerupId): void {
    this._state = removePowerupLogic(this._state, powerupId);
    this.emit('powerup');
  }

  hasPowerup(powerupId: PowerupId): boolean {
    return hasPowerupLogic(this._state, powerupId);
  }

  setCheckpoint(checkpoint: Checkpoint): void {
    this._state = setCheckpointLogic(this._state, checkpoint);
    this.emit('checkpoint');
  }

  restoreCheckpoint(level?: number): void {
    this._state = restoreCheckpointLogic(this._state, level);
    this.emit('checkpoint');
  }

  resetRun(): void {
    this._state = resetRunLogic(this._state);
    this.persistBestScore();
    this.emit('reset');
  }
}

let sharedInstance: GameState | null = null;

/** Process-wide run store shared by every scene (HUD, player, audio). */
export function getSharedGameState(characterId?: string): GameState {
  if (!sharedInstance) {
    sharedInstance = new GameState(characterId ?? 'vega');
  }
  return sharedInstance;
}
