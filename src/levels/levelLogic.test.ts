import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, validateLevels } from './levels.ts';
import {
  LEVEL_METADATA,
  canAdvance,
  getLevelMetadata,
  isFinalLevel,
  isValidLevelId,
  nextLevel,
  validateLevelMetadata,
} from './levelLogic.ts';

const EXPECTED_NAMES: Record<number, string> = {
  1: 'Selva',
  2: 'Ciudad destruida',
  3: 'Cavernas',
  4: 'Base militar',
  5: 'Desierto',
  6: 'Montaña nevada',
  7: 'Fábrica',
  8: 'Laboratorio',
  9: 'Nave espacial',
  10: 'Fortaleza final',
};

const EXPECTED_BACKGROUNDS: Record<number, string> = {
  1: 'bg-01-jungle',
  2: 'bg-02-destroyed-city',
  3: 'bg-03-caverns',
  4: 'bg-04-military-base',
  5: 'bg-05-desert',
  6: 'bg-06-snow-mountain',
  7: 'bg-07-factory',
  8: 'bg-08-laboratory',
  9: 'bg-09-spaceship',
  10: 'bg-10-final-fortress',
};

const EXPECTED_BOSSES: Record<number, string> = {
  1: 'chinche-madre',
  2: 'destructor-techos',
  3: 'coloso-roca',
  4: 'torreta-central',
  5: 'tanque-desierto',
  6: 'glaciar-viviente',
  7: 'brazo-hidraulico',
  8: 'mutante-alfa',
  9: 'centinela-orbital',
  10: 'nucleo',
};

test('exactly 10 levels, ids 1..10, unique backgrounds and bosses', () => {
  assert.equal(LEVEL_METADATA.length, 10);
  assert.deepEqual(LEVEL_METADATA.map((level) => level.id), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.equal(new Set(LEVEL_METADATA.map((level) => level.backgroundKey)).size, 10);
  assert.equal(new Set(LEVEL_METADATA.map((level) => level.bossId)).size, 10);
  for (const level of LEVEL_METADATA) {
    assert.equal(level.name, EXPECTED_NAMES[level.id], `level ${level.id} name`);
    assert.equal(level.backgroundKey, EXPECTED_BACKGROUNDS[level.id], `level ${level.id} background`);
    assert.equal(level.bossId, EXPECTED_BOSSES[level.id], `level ${level.id} boss`);
    assert.match(level.backgroundKey, /^bg-\d{2}-[a-z-]+$/);
    assert.ok(level.worldWidth > 1280, `level ${level.id} worldWidth`);
    assert.ok(level.checkpointCount >= 1, `level ${level.id} checkpointCount`);
  }
  assert.equal(getLevelMetadata(1).checkpointCount, 1);
});

test('level 9 uses low gravity, level 6 is slippery, level 7 has conveyor, level 3 moving platforms', () => {
  assert.equal(getLevelMetadata(9).gravity, 'lowGravity');
  for (const id of [1, 2, 3, 4, 5, 6, 7, 8, 10]) {
    assert.equal(getLevelMetadata(id).gravity, 'normal', `level ${id} gravity`);
  }
  assert.equal(getLevelMetadata(6).slippery, true);
  assert.equal(getLevelMetadata(1).slippery, false);
  assert.equal(getLevelMetadata(7).conveyor, true);
  assert.equal(getLevelMetadata(1).conveyor, false);
  assert.equal(getLevelMetadata(3).movingPlatforms, true);
  assert.equal(getLevelMetadata(1).movingPlatforms, false);
  // New mechanic per level (S5): traps, sand friction, acid pools, final gauntlet.
  assert.equal(getLevelMetadata(4).traps, true);
  assert.equal(getLevelMetadata(5).reducedFriction, true);
  assert.equal(getLevelMetadata(8).acidPools, true);
  const finalLevel = getLevelMetadata(10);
  assert.equal(finalLevel.movingPlatforms, true);
  assert.equal(finalLevel.traps, true);
  assert.equal(finalLevel.acidPools, true);
  assert.equal(finalLevel.conveyor, true);
});

test('getLevelMetadata / isValidLevelId reject out-of-range ids', () => {
  assert.equal(isValidLevelId(1), true);
  assert.equal(isValidLevelId(10), true);
  assert.equal(isValidLevelId(0), false);
  assert.equal(isValidLevelId(11), false);
  assert.equal(isValidLevelId(1.5), false);
  assert.equal(isValidLevelId('1' as unknown as number), false);
  assert.throws(() => getLevelMetadata(0), RangeError);
  assert.throws(() => getLevelMetadata(11), RangeError);
  assert.throws(() => getLevelMetadata(1.5), RangeError);
});

test('validateLevelMetadata accepts the shipped table and rejects duplicates / gaps', () => {
  assert.equal(validateLevelMetadata(), true);
  assert.equal(validateLevelMetadata(LEVEL_METADATA), true);
  assert.throws(() => validateLevelMetadata(LEVEL_METADATA.slice(0, 9)), RangeError);
  assert.throws(() => validateLevelMetadata([...LEVEL_METADATA, LEVEL_METADATA[0]!]), RangeError);
  const duplicateBackground = LEVEL_METADATA.map((level) =>
    level.id === 2 ? { ...level, backgroundKey: LEVEL_METADATA[0]!.backgroundKey } : level,
  );
  assert.throws(() => validateLevelMetadata(duplicateBackground), RangeError);
  const duplicateBoss = LEVEL_METADATA.map((level) =>
    level.id === 2 ? { ...level, bossId: LEVEL_METADATA[0]!.bossId } : level,
  );
  assert.throws(() => validateLevelMetadata(duplicateBoss), RangeError);
  const wrongBossForLevel = LEVEL_METADATA.map((level) =>
    level.id === 3 ? { ...level, bossId: 'chinche-madre' as const } : level,
  );
  // Duplicate boss already covered; a boss from another level must also fail.
  assert.throws(() => validateLevelMetadata(wrongBossForLevel), RangeError);
});

test('shipped level definitions validate against metadata', () => {
  assert.equal(LEVELS.length, 10);
  assert.equal(validateLevels(), true);
  const mismatch = LEVELS.map((level) =>
    level.id === 1 ? { ...level, checkpoints: [] } : level,
  );
  assert.throws(() => validateLevels(mismatch), RangeError);
});

test('progression boundaries: nextLevel, isFinalLevel, canAdvance', () => {
  assert.equal(nextLevel(1), 2);
  assert.equal(nextLevel(9), 10);
  assert.equal(nextLevel(10), null);
  assert.equal(nextLevel(0), null);
  assert.equal(nextLevel(11), null);
  assert.equal(isFinalLevel(10), true);
  assert.equal(isFinalLevel(9), false);
  assert.equal(isFinalLevel(0), false);
  assert.equal(canAdvance(1), true);
  assert.equal(canAdvance(9), true);
  assert.equal(canAdvance(10), false);
  assert.equal(canAdvance(0), false);
  assert.equal(canAdvance(11), false);
});
