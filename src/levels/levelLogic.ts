// Pure, Phaser-free level metadata and progression for Órbita Cero (T9 / S5).
// No Phaser imports and no clock access: this module is unit-tested with
// `node --test`. levels.ts holds the declarative per-level layout data and
// LevelScene builds a level from it; this table is the single source for
// theme / mechanic flags, boss assignment and progression rules.

import { LEVEL_COUNT } from '../config/constants.ts';
import { getBossStats, isBossId, type BossId } from '../bosses/bossLogic.ts';
import type { GravityPresetName } from '../core/Physics';

export type { BossId, GravityPresetName };

export interface LevelMetadata {
  /** 1-based level id (1..10). */
  id: number;
  /** Spanish, user-facing name. */
  name: string;
  /** Background texture key, e.g. `bg-01-jungle` (assets/generated/). */
  backgroundKey: string;
  /** Boss guarding this level (one per level, S6). */
  bossId: BossId;
  /** World gravity preset applied via Physics.setWorldGravity. */
  gravity: GravityPresetName;
  /** Low-friction ice physics (level 6, gauntlet in 10). */
  slippery: boolean;
  /** Reduced friction on loose ground (level 5 sand, gauntlet in 10). */
  reducedFriction: boolean;
  /** Conveyor zones push the player horizontally (level 7, gauntlet in 10). */
  conveyor: boolean;
  /** Moving platforms over pits (level 3, gauntlet in 10). */
  movingPlatforms: boolean;
  /** Pressure-plate traps spawning mines / projectiles (level 4, gauntlet in 10). */
  traps: boolean;
  /** Acid damage zones (level 8, gauntlet in 10). */
  acidPools: boolean;
  /** Scrollable world width in pixels. */
  worldWidth: number;
  /** Number of checkpoints defined for this level in levels.ts. */
  checkpointCount: number;
}

export const LEVEL_METADATA: readonly LevelMetadata[] = [
  { id: 1, name: 'Selva', backgroundKey: 'bg-01-jungle', bossId: 'chinche-madre', gravity: 'normal', slippery: false, reducedFriction: false, conveyor: false, movingPlatforms: false, traps: false, acidPools: false, worldWidth: 3200, checkpointCount: 1 },
  { id: 2, name: 'Ciudad destruida', backgroundKey: 'bg-02-destroyed-city', bossId: 'destructor-techos', gravity: 'normal', slippery: false, reducedFriction: false, conveyor: false, movingPlatforms: false, traps: false, acidPools: false, worldWidth: 3600, checkpointCount: 2 },
  { id: 3, name: 'Cavernas', backgroundKey: 'bg-03-caverns', bossId: 'coloso-roca', gravity: 'normal', slippery: false, reducedFriction: false, conveyor: false, movingPlatforms: true, traps: false, acidPools: false, worldWidth: 3800, checkpointCount: 2 },
  { id: 4, name: 'Base militar', backgroundKey: 'bg-04-military-base', bossId: 'torreta-central', gravity: 'normal', slippery: false, reducedFriction: false, conveyor: false, movingPlatforms: false, traps: true, acidPools: false, worldWidth: 3800, checkpointCount: 2 },
  { id: 5, name: 'Desierto', backgroundKey: 'bg-05-desert', bossId: 'tanque-desierto', gravity: 'normal', slippery: false, reducedFriction: true, conveyor: false, movingPlatforms: false, traps: false, acidPools: false, worldWidth: 4000, checkpointCount: 2 },
  { id: 6, name: 'Montaña nevada', backgroundKey: 'bg-06-snow-mountain', bossId: 'glaciar-viviente', gravity: 'normal', slippery: true, reducedFriction: false, conveyor: false, movingPlatforms: false, traps: false, acidPools: false, worldWidth: 4000, checkpointCount: 2 },
  { id: 7, name: 'Fábrica', backgroundKey: 'bg-07-factory', bossId: 'brazo-hidraulico', gravity: 'normal', slippery: false, reducedFriction: false, conveyor: true, movingPlatforms: false, traps: false, acidPools: false, worldWidth: 4200, checkpointCount: 3 },
  { id: 8, name: 'Laboratorio', backgroundKey: 'bg-08-laboratory', bossId: 'mutante-alfa', gravity: 'normal', slippery: false, reducedFriction: false, conveyor: false, movingPlatforms: false, traps: false, acidPools: true, worldWidth: 4200, checkpointCount: 2 },
  { id: 9, name: 'Nave espacial', backgroundKey: 'bg-09-spaceship', bossId: 'centinela-orbital', gravity: 'lowGravity', slippery: false, reducedFriction: false, conveyor: false, movingPlatforms: false, traps: false, acidPools: false, worldWidth: 4400, checkpointCount: 2 },
  { id: 10, name: 'Fortaleza final', backgroundKey: 'bg-10-final-fortress', bossId: 'nucleo', gravity: 'normal', slippery: true, reducedFriction: true, conveyor: true, movingPlatforms: true, traps: true, acidPools: true, worldWidth: 5200, checkpointCount: 3 },
];

/** True when `id` is an integer level id in 1..LEVEL_COUNT. */
export function isValidLevelId(id: unknown): id is number {
  return typeof id === 'number' && Number.isInteger(id) && id >= 1 && id <= LEVEL_COUNT;
}

/** Metadata for `id`; throws RangeError for unknown ids so callers fail fast. */
export function getLevelMetadata(id: number): LevelMetadata {
  if (!isValidLevelId(id)) {
    throw new RangeError(`Unknown level id: ${String(id)}`);
  }
  const metadata = LEVEL_METADATA[id - 1];
  if (!metadata || metadata.id !== id) {
    throw new RangeError(`Unknown level id: ${String(id)}`);
  }
  return metadata;
}

/**
 * Validate a metadata table (defaults to the shipped LEVEL_METADATA):
 * exactly LEVEL_COUNT entries, ids 1..LEVEL_COUNT in order, unique
 * backgrounds and bosses, each boss belonging to its own level, positive
 * world widths and at least one checkpoint per level. Throws RangeError on
 * the first violation; returns true when valid. Injectable for tests.
 */
export function validateLevelMetadata(metadata: readonly LevelMetadata[] = LEVEL_METADATA): true {
  if (metadata.length !== LEVEL_COUNT) {
    throw new RangeError(`Expected exactly ${LEVEL_COUNT} levels, got ${metadata.length}`);
  }
  const backgrounds = new Set<string>();
  const bosses = new Set<BossId>();
  for (const level of metadata) {
    if (!isValidLevelId(level.id)) {
      throw new RangeError(`Invalid level id: ${String(level.id)}`);
    }
    if (level.id !== metadata.indexOf(level) + 1) {
      throw new RangeError(`Level ids must be 1..${LEVEL_COUNT} in order, got ${level.id} at position ${metadata.indexOf(level) + 1}`);
    }
    if (!level.name || !level.backgroundKey) {
      throw new RangeError(`Level ${level.id} needs a name and a backgroundKey`);
    }
    if (backgrounds.has(level.backgroundKey)) {
      throw new RangeError(`Duplicate backgroundKey: ${level.backgroundKey}`);
    }
    backgrounds.add(level.backgroundKey);
    if (!isBossId(level.bossId)) {
      throw new RangeError(`Level ${level.id} has unknown bossId: ${String(level.bossId)}`);
    }
    if (bosses.has(level.bossId)) {
      throw new RangeError(`Duplicate bossId: ${level.bossId}`);
    }
    bosses.add(level.bossId);
    if (getBossStats(level.bossId).level !== level.id) {
      throw new RangeError(`Boss ${level.bossId} belongs to level ${getBossStats(level.bossId).level}, not ${level.id}`);
    }
    if (!(level.worldWidth > 0)) {
      throw new RangeError(`Level ${level.id} needs a positive worldWidth`);
    }
    if (!(level.checkpointCount >= 1)) {
      throw new RangeError(`Level ${level.id} needs at least one checkpoint`);
    }
  }
  return true;
}

/** Next level id after `current`, or null when `current` is final / invalid. */
export function nextLevel(current: number): number | null {
  return isValidLevelId(current) && current < LEVEL_COUNT ? current + 1 : null;
}

/** True only for the final level (id === LEVEL_COUNT). */
export function isFinalLevel(id: number): boolean {
  return id === LEVEL_COUNT;
}

/** True when a valid, non-final level may advance to the next one. */
export function canAdvance(id: number): boolean {
  return nextLevel(id) !== null;
}
