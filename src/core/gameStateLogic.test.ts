import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addPowerup,
  addScore,
  createRunState,
  hasPowerup,
  loadBestScore,
  loseLife,
  removePowerup,
  resetRun,
  restoreCheckpoint,
  saveBestScore,
  setCheckpoint,
  setWeapon,
} from './gameStateLogic.ts';

function makeMemoryStorage(): { getItem: (key: string) => string | null; setItem: (key: string, value: string) => void; data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem(key: string): string | null {
      return data.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      data.set(key, value);
    },
  };
}

test('createRunState starts with 3 lives, level 1, conventional weapon, empty score', () => {
  const state = createRunState('vega');
  assert.equal(state.characterId, 'vega');
  assert.equal(state.lives, 3);
  assert.equal(state.score, 0);
  assert.equal(state.level, 1);
  assert.equal(state.weaponId, 'conventional');
  assert.deepEqual(state.powerups, []);
  assert.deepEqual(state.checkpoints, {});
  assert.equal(state.lastCheckpoint, null);
  assert.equal(state.gameOver, false);
});

test('addScore accumulates and ignores non-positive points', () => {
  let state = createRunState('vega');
  state = addScore(state, 100);
  state = addScore(state, 250);
  assert.equal(state.score, 350);
  state = addScore(state, -50);
  state = addScore(state, 0);
  assert.equal(state.score, 350);
});

test('loseLife decrements, floors at zero and sets gameOver at zero', () => {
  let state = createRunState('torvo');
  state = loseLife(state);
  assert.equal(state.lives, 2);
  assert.equal(state.gameOver, false);
  state = loseLife(state);
  state = loseLife(state);
  assert.equal(state.lives, 0);
  assert.equal(state.gameOver, true);
  state = loseLife(state);
  assert.equal(state.lives, 0);
  assert.equal(state.gameOver, true);
});

test('setWeapon changes the active weapon', () => {
  const state = setWeapon(createRunState('vega'), 'laser');
  assert.equal(state.weaponId, 'laser');
});

test('powerups are deduplicated and removable', () => {
  let state = createRunState('farero');
  state = addPowerup(state, 'speed');
  state = addPowerup(state, 'speed');
  state = addPowerup(state, 'shield');
  assert.deepEqual(state.powerups, ['speed', 'shield']);
  assert.equal(hasPowerup(state, 'speed'), true);
  assert.equal(hasPowerup(state, 'extra-life'), false);
  state = removePowerup(state, 'speed');
  assert.deepEqual(state.powerups, ['shield']);
});

test('extra-life powerup grants a life instead of being stored', () => {
  let state = loseLife(createRunState('vega'));
  assert.equal(state.lives, 2);
  state = addPowerup(state, 'extra-life');
  assert.equal(state.lives, 3);
  assert.deepEqual(state.powerups, []);
});

test('setCheckpoint stores by level and restoreCheckpoint restores score/lives/level/weapon/position', () => {
  let state = addScore(createRunState('vega'), 900);
  state = loseLife(state);
  state = setCheckpoint(state, { level: 2, x: 400, y: 200, score: 900, lives: 2, weaponId: 'multishot' });
  assert.equal(state.lastCheckpoint?.level, 2);
  // Make progress that should be rolled back.
  state = addScore(state, 10000);
  state = loseLife(state);
  const restored = restoreCheckpoint(state, 2);
  assert.equal(restored.level, 2);
  assert.equal(restored.score, 900);
  assert.equal(restored.lives, 2);
  assert.equal(restored.weaponId, 'multishot');
  assert.deepEqual(restored.position, { x: 400, y: 200 });
  assert.equal(restored.gameOver, false);
});

test('restoreCheckpoint without a matching checkpoint returns state unchanged', () => {
  const state = createRunState('vega');
  assert.equal(restoreCheckpoint(state, 99), state);
  assert.equal(restoreCheckpoint(state), state);
});

test('resetRun returns a fresh run preserving the character', () => {
  let state = addScore(loseLife(createRunState('torvo')), 1234);
  state = resetRun(state);
  assert.equal(state.characterId, 'torvo');
  assert.equal(state.lives, 3);
  assert.equal(state.score, 0);
  assert.equal(state.level, 1);
  assert.deepEqual(state.powerups, []);
  assert.equal(state.gameOver, false);
});

test('best score persists through injected storage and keeps the maximum', () => {
  const storage = makeMemoryStorage();
  assert.equal(loadBestScore(storage, 'best'), 0);
  assert.equal(saveBestScore(storage, 500, 'best'), 500);
  assert.equal(saveBestScore(storage, 200, 'best'), 500);
  assert.equal(saveBestScore(storage, 800, 'best'), 800);
  assert.equal(loadBestScore(storage, 'best'), 800);
});

test('best score load tolerates corrupt stored values and throwing storage', () => {
  const storage = makeMemoryStorage();
  storage.setItem('best', 'not-a-number');
  assert.equal(loadBestScore(storage, 'best'), 0);
  const throwing = {
    getItem(): string | null {
      throw new Error('boom');
    },
    setItem(): void {
      throw new Error('boom');
    },
  };
  assert.equal(loadBestScore(throwing, 'best'), 0);
  assert.equal(saveBestScore(throwing, 42, 'best'), 42);
});
