// Declarative level layout data for Órbita Cero (T9 / S5). Pure data:
// every level is an array/object literal — no per-level code. LevelScene
// builds platforms, enemies, checkpoints, pickups, traps, acid pools,
// conveyors and moving platforms from these definitions; levelLogic.ts
// holds the theme / mechanic metadata they are validated against.

import { GAME_HEIGHT } from '../config/constants.ts';
import type { PowerupId, WeaponId } from '../config/constants.ts';
import type { SpawnSpec } from '../enemies/EnemySpawner.ts';
import { getLevelMetadata, type LevelMetadata } from './levelLogic.ts';

/** Top surface of the ground: ground rectangles are centred at GROUND_Y + 32. */
export const GROUND_Y = GAME_HEIGHT - 64;

export interface PlatformRect {
  /** Centre x in world units. */
  x: number;
  /** Centre y in world units. */
  y: number;
  width: number;
  height: number;
}

export interface CheckpointPlacement {
  x: number;
  y: number;
}

export interface WeaponPickup {
  kind: 'weapon';
  weaponId: WeaponId;
  x: number;
  y: number;
}

export interface PowerupPickup {
  kind: 'powerup';
  powerupId: PowerupId;
  x: number;
  y: number;
}

export type PickupPlacement = WeaponPickup | PowerupPickup;

export interface MovingPlatformSpec {
  x: number;
  y: number;
  width: number;
  height: number;
  axis: 'horizontal' | 'vertical';
  /** Distance from the origin position to the far end (pixels). */
  range: number;
  /** Travel speed in pixels per second. */
  speed: number;
}

export interface TrapSpec {
  x: number;
  y: number;
  /** Player distance (pixels) that fires the trap. */
  triggerRadius: number;
  /** Minimum milliseconds between firings. */
  intervalMs: number;
  kind: 'mine' | 'projectile';
  /** Launch direction for projectile traps (1 = right, -1 = left). */
  direction: 1 | -1;
}

export interface AcidPoolSpec {
  /** Centre of the damage zone. */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ConveyorSpec {
  /** Centre of the belt zone (ground top). */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Horizontal push applied to the player in pixels per second. */
  speed: number;
}

export interface LevelDefinition {
  id: number;
  /** Spanish, user-facing name (must match levelLogic). */
  name: string;
  /** Background texture key (must match levelLogic). */
  backgroundKey: string;
  bossId: LevelMetadata['bossId'];
  /** Scrollable world width (must match levelLogic). */
  worldWidth: number;
  spawnPoint: { x: number; y: number };
  /** Player x at/after which the boss spawns (boss spawns 360 px right). */
  bossArenaX: number;
  platforms: PlatformRect[];
  movingPlatforms: MovingPlatformSpec[];
  enemySpawns: SpawnSpec[];
  checkpoints: CheckpointPlacement[];
  pickups: PickupPlacement[];
  traps: TrapSpec[];
  acidPools: AcidPoolSpec[];
  conveyors: ConveyorSpec[];
}

export const LEVELS: readonly LevelDefinition[] = [
  {
    id: 1, name: 'Selva', backgroundKey: 'bg-01-jungle', bossId: 'chinche-madre', worldWidth: 3200,
    spawnPoint: { x: 120, y: GROUND_Y - 80 }, bossArenaX: 2700,
    platforms: [
      { x: 1600, y: GROUND_Y + 32, width: 3200, height: 64 },
      { x: 800, y: 480, width: 260, height: 24 },
      { x: 1500, y: 480, width: 260, height: 24 },
      { x: 2200, y: 440, width: 260, height: 24 },
    ],
    movingPlatforms: [],
    enemySpawns: [
      { type: 'grunt', x: 600, y: GROUND_Y - 32 },
      { type: 'crawler', x: 900, y: GROUND_Y - 16 },
      { type: 'grunt', x: 1300, y: GROUND_Y - 32 },
      { type: 'crawler', x: 1600, y: GROUND_Y - 16 },
      { type: 'grunt', x: 1900, y: GROUND_Y - 32 },
      { type: 'drone', x: 1400, y: 400 },
    ],
    checkpoints: [{ x: 1500, y: GROUND_Y - 40 }],
    pickups: [
      { kind: 'weapon', weaponId: 'multishot', x: 800, y: 440 },
      { kind: 'powerup', powerupId: 'speed', x: 1900, y: GROUND_Y - 40 },
      { kind: 'powerup', powerupId: 'shield', x: 2300, y: GROUND_Y - 40 },
    ],
    traps: [], acidPools: [], conveyors: [],
  },
  {
    id: 2, name: 'Ciudad destruida', backgroundKey: 'bg-02-destroyed-city', bossId: 'destructor-techos', worldWidth: 3600,
    spawnPoint: { x: 120, y: GROUND_Y - 80 }, bossArenaX: 3100,
    platforms: [
      { x: 1800, y: GROUND_Y + 32, width: 3600, height: 64 },
      { x: 500, y: 500, width: 220, height: 24 },
      { x: 700, y: 380, width: 220, height: 24 },
      { x: 1100, y: 520, width: 220, height: 24 },
      { x: 1400, y: 400, width: 220, height: 24 },
      { x: 1800, y: 500, width: 220, height: 24 },
      { x: 2200, y: 380, width: 220, height: 24 },
      { x: 2600, y: 500, width: 220, height: 24 },
    ],
    movingPlatforms: [],
    enemySpawns: [
      { type: 'sniper', x: 700, y: 348 },
      { type: 'grunt', x: 900, y: GROUND_Y - 32 },
      { type: 'turret', x: 1100, y: 488 },
      { type: 'drone', x: 1200, y: 360 },
      { type: 'sniper', x: 1400, y: 368 },
      { type: 'turret', x: 2200, y: 348 },
      { type: 'grunt', x: 2500, y: GROUND_Y - 32 },
      { type: 'sniper', x: 2600, y: 468 },
    ],
    checkpoints: [{ x: 1200, y: GROUND_Y - 40 }, { x: 2400, y: GROUND_Y - 40 }],
    pickups: [
      { kind: 'weapon', weaponId: 'laser', x: 700, y: 340 },
      { kind: 'powerup', powerupId: 'shield', x: 1800, y: 460 },
      { kind: 'powerup', powerupId: 'speed', x: 2600, y: 460 },
    ],
    traps: [], acidPools: [], conveyors: [],
  },
  {
    id: 3, name: 'Cavernas', backgroundKey: 'bg-03-caverns', bossId: 'coloso-roca', worldWidth: 3800,
    spawnPoint: { x: 120, y: GROUND_Y - 80 }, bossArenaX: 3300,
    platforms: [
      { x: 450, y: GROUND_Y + 32, width: 900, height: 64 },
      { x: 1700, y: GROUND_Y + 32, width: 800, height: 64 },
      { x: 3150, y: GROUND_Y + 32, width: 1300, height: 64 },
      { x: 600, y: 470, width: 220, height: 24 },
      { x: 1700, y: 460, width: 240, height: 24 },
      { x: 3000, y: 470, width: 240, height: 24 },
    ],
    movingPlatforms: [
      { x: 1100, y: 520, width: 160, height: 24, axis: 'horizontal', range: 90, speed: 90 },
      { x: 2300, y: 440, width: 160, height: 24, axis: 'vertical', range: 90, speed: 80 },
      { x: 1800, y: 440, width: 160, height: 24, axis: 'horizontal', range: 120, speed: 70 },
    ],
    enemySpawns: [
      { type: 'grunt', x: 500, y: GROUND_Y - 32 },
      { type: 'crawler', x: 800, y: GROUND_Y - 16 },
      { type: 'drone', x: 1500, y: 360 },
      { type: 'grunt', x: 1800, y: GROUND_Y - 32 },
      { type: 'crawler', x: 2800, y: GROUND_Y - 16 },
      { type: 'heavy', x: 3200, y: GROUND_Y - 36 },
    ],
    checkpoints: [{ x: 600, y: GROUND_Y - 40 }, { x: 2800, y: GROUND_Y - 40 }],
    pickups: [
      { kind: 'weapon', weaponId: 'flamethrower', x: 600, y: 430 },
      { kind: 'powerup', powerupId: 'shield', x: 1700, y: 420 },
      { kind: 'powerup', powerupId: 'speed', x: 3000, y: 430 },
    ],
    traps: [], acidPools: [], conveyors: [],
  },
  {
    id: 4, name: 'Base militar', backgroundKey: 'bg-04-military-base', bossId: 'torreta-central', worldWidth: 3800,
    spawnPoint: { x: 120, y: GROUND_Y - 80 }, bossArenaX: 3300,
    platforms: [
      { x: 1900, y: GROUND_Y + 32, width: 3800, height: 64 },
      { x: 700, y: 480, width: 260, height: 24 },
      { x: 1400, y: 460, width: 260, height: 24 },
      { x: 2200, y: 480, width: 260, height: 24 },
      { x: 2900, y: 460, width: 260, height: 24 },
    ],
    movingPlatforms: [],
    enemySpawns: [
      { type: 'turret', x: 700, y: 448 },
      { type: 'grunt', x: 900, y: GROUND_Y - 32 },
      { type: 'turret', x: 1400, y: 428 },
      { type: 'drone', x: 1700, y: 360 },
      { type: 'heavy', x: 2100, y: GROUND_Y - 36 },
      { type: 'turret', x: 2900, y: 428 },
      { type: 'sniper', x: 3100, y: GROUND_Y - 32 },
    ],
    checkpoints: [{ x: 1200, y: GROUND_Y - 40 }, { x: 2400, y: GROUND_Y - 40 }],
    pickups: [
      { kind: 'weapon', weaponId: 'rocket', x: 700, y: 440 },
      { kind: 'powerup', powerupId: 'speed', x: 2200, y: 440 },
      { kind: 'powerup', powerupId: 'shield', x: 2900, y: 420 },
    ],
    traps: [
      { x: 1000, y: GROUND_Y - 40, triggerRadius: 90, intervalMs: 1800, kind: 'projectile', direction: 1 },
      { x: 2000, y: GROUND_Y - 40, triggerRadius: 90, intervalMs: 2000, kind: 'mine', direction: 1 },
      { x: 2600, y: GROUND_Y - 40, triggerRadius: 90, intervalMs: 1800, kind: 'projectile', direction: -1 },
    ],
    acidPools: [], conveyors: [],
  },
  {
    id: 5, name: 'Desierto', backgroundKey: 'bg-05-desert', bossId: 'tanque-desierto', worldWidth: 4000,
    spawnPoint: { x: 120, y: GROUND_Y - 80 }, bossArenaX: 3500,
    platforms: [
      { x: 2000, y: GROUND_Y + 32, width: 4000, height: 64 },
      { x: 600, y: 600, width: 300, height: 24 },
      { x: 700, y: 560, width: 200, height: 24 },
      { x: 1400, y: 480, width: 260, height: 24 },
      { x: 2400, y: 480, width: 260, height: 24 },
      { x: 3200, y: 460, width: 260, height: 24 },
    ],
    movingPlatforms: [],
    enemySpawns: [
      { type: 'heavy', x: 700, y: GROUND_Y - 36 },
      { type: 'artillery', x: 1200, y: GROUND_Y - 28 },
      { type: 'heavy', x: 1800, y: GROUND_Y - 36 },
      { type: 'artillery', x: 2400, y: GROUND_Y - 28 },
      { type: 'drone', x: 1600, y: 380 },
      { type: 'grunt', x: 2800, y: GROUND_Y - 32 },
      { type: 'artillery', x: 3200, y: GROUND_Y - 28 },
    ],
    checkpoints: [{ x: 1200, y: GROUND_Y - 40 }, { x: 2400, y: GROUND_Y - 40 }],
    pickups: [
      { kind: 'weapon', weaponId: 'rocket', x: 1000, y: GROUND_Y - 40 },
      { kind: 'powerup', powerupId: 'shield', x: 1800, y: GROUND_Y - 40 },
      { kind: 'powerup', powerupId: 'speed', x: 2800, y: GROUND_Y - 40 },
      { kind: 'weapon', weaponId: 'multishot', x: 3200, y: 420 },
    ],
    traps: [], acidPools: [], conveyors: [],
  },
  {
    id: 6, name: 'Montaña nevada', backgroundKey: 'bg-06-snow-mountain', bossId: 'glaciar-viviente', worldWidth: 4000,
    spawnPoint: { x: 120, y: GROUND_Y - 80 }, bossArenaX: 3500,
    platforms: [
      { x: 2000, y: GROUND_Y + 32, width: 4000, height: 64 },
      { x: 800, y: 480, width: 260, height: 24 },
      { x: 1600, y: 460, width: 260, height: 24 },
      { x: 2400, y: 480, width: 260, height: 24 },
      { x: 3200, y: 460, width: 260, height: 24 },
    ],
    movingPlatforms: [],
    enemySpawns: [
      { type: 'crawler', x: 600, y: GROUND_Y - 16 },
      { type: 'grunt', x: 1000, y: GROUND_Y - 32 },
      { type: 'drone', x: 1500, y: 360 },
      { type: 'crawler', x: 2000, y: GROUND_Y - 16 },
      { type: 'heavy', x: 2600, y: GROUND_Y - 36 },
      { type: 'drone', x: 3000, y: 360 },
      { type: 'grunt', x: 3400, y: GROUND_Y - 32 },
    ],
    checkpoints: [{ x: 1400, y: GROUND_Y - 40 }, { x: 2800, y: GROUND_Y - 40 }],
    pickups: [
      { kind: 'weapon', weaponId: 'laser', x: 800, y: 440 },
      { kind: 'powerup', powerupId: 'shield', x: 1600, y: 420 },
      { kind: 'powerup', powerupId: 'speed', x: 2400, y: 440 },
      { kind: 'powerup', powerupId: 'extra-life', x: 3200, y: 420 },
    ],
    traps: [], acidPools: [], conveyors: [],
  },
  {
    id: 7, name: 'Fábrica', backgroundKey: 'bg-07-factory', bossId: 'brazo-hidraulico', worldWidth: 4200,
    spawnPoint: { x: 120, y: GROUND_Y - 80 }, bossArenaX: 3700,
    platforms: [
      { x: 2100, y: GROUND_Y + 32, width: 4200, height: 64 },
      { x: 700, y: 480, width: 260, height: 24 },
      { x: 1500, y: 460, width: 260, height: 24 },
      { x: 2300, y: 480, width: 260, height: 24 },
      { x: 3100, y: 460, width: 260, height: 24 },
    ],
    movingPlatforms: [],
    enemySpawns: [
      { type: 'grunt', x: 600, y: GROUND_Y - 32 },
      { type: 'drone', x: 1200, y: 360 },
      { type: 'turret', x: 1500, y: 428 },
      { type: 'heavy', x: 2000, y: GROUND_Y - 36 },
      { type: 'drone', x: 2600, y: 360 },
      { type: 'grunt', x: 3300, y: GROUND_Y - 32 },
      { type: 'grunt', x: 3600, y: GROUND_Y - 32 },
    ],
    checkpoints: [{ x: 1300, y: GROUND_Y - 40 }, { x: 2300, y: GROUND_Y - 40 }, { x: 3300, y: GROUND_Y - 40 }],
    pickups: [
      { kind: 'weapon', weaponId: 'multishot', x: 700, y: 440 },
      { kind: 'powerup', powerupId: 'speed', x: 1500, y: 420 },
      { kind: 'powerup', powerupId: 'shield', x: 2300, y: 440 },
      { kind: 'powerup', powerupId: 'extra-life', x: 3100, y: 420 },
    ],
    traps: [], acidPools: [],
    conveyors: [
      { x: 1000, y: GROUND_Y, width: 700, height: 48, speed: 180 },
      { x: 2100, y: GROUND_Y, width: 700, height: 48, speed: -180 },
      { x: 3200, y: GROUND_Y, width: 600, height: 48, speed: 200 },
    ],
  },
  {
    id: 8, name: 'Laboratorio', backgroundKey: 'bg-08-laboratory', bossId: 'mutante-alfa', worldWidth: 4200,
    spawnPoint: { x: 120, y: GROUND_Y - 80 }, bossArenaX: 3700,
    platforms: [
      { x: 2100, y: GROUND_Y + 32, width: 4200, height: 64 },
      { x: 1100, y: 460, width: 260, height: 24 },
      { x: 1800, y: 480, width: 260, height: 24 },
      { x: 2300, y: 460, width: 260, height: 24 },
      { x: 3000, y: 470, width: 260, height: 24 },
    ],
    movingPlatforms: [],
    enemySpawns: [
      { type: 'kamikaze', x: 600, y: GROUND_Y - 24 },
      { type: 'heavy', x: 1000, y: GROUND_Y - 36 },
      { type: 'kamikaze', x: 1400, y: GROUND_Y - 24 },
      { type: 'drone', x: 1700, y: 360 },
      { type: 'heavy', x: 2100, y: GROUND_Y - 36 },
      { type: 'kamikaze', x: 2600, y: GROUND_Y - 24 },
      { type: 'drone', x: 2900, y: 360 },
      { type: 'heavy', x: 3400, y: GROUND_Y - 36 },
    ],
    checkpoints: [{ x: 1700, y: GROUND_Y - 40 }, { x: 2900, y: GROUND_Y - 40 }],
    pickups: [
      { kind: 'weapon', weaponId: 'laser', x: 1100, y: 420 },
      { kind: 'powerup', powerupId: 'shield', x: 1800, y: 440 },
      { kind: 'weapon', weaponId: 'rocket', x: 2300, y: 420 },
      { kind: 'powerup', powerupId: 'speed', x: 3000, y: 430 },
    ],
    traps: [],
    acidPools: [
      { x: 1100, y: GROUND_Y + 8, width: 320, height: 28 },
      { x: 2300, y: GROUND_Y + 8, width: 320, height: 28 },
    ],
    conveyors: [],
  },
  {
    id: 9, name: 'Nave espacial', backgroundKey: 'bg-09-spaceship', bossId: 'centinela-orbital', worldWidth: 4400,
    spawnPoint: { x: 120, y: GROUND_Y - 80 }, bossArenaX: 3900,
    platforms: [
      { x: 2200, y: GROUND_Y + 32, width: 4400, height: 64 },
      { x: 700, y: 480, width: 260, height: 24 },
      { x: 1400, y: 380, width: 260, height: 24 },
      { x: 2100, y: 480, width: 260, height: 24 },
      { x: 2800, y: 380, width: 260, height: 24 },
      { x: 3500, y: 480, width: 260, height: 24 },
    ],
    movingPlatforms: [],
    enemySpawns: [
      { type: 'drone', x: 600, y: 360 },
      { type: 'grunt', x: 1000, y: GROUND_Y - 32 },
      { type: 'drone', x: 1600, y: 340 },
      { type: 'turret', x: 2100, y: 448 },
      { type: 'drone', x: 2500, y: 340 },
      { type: 'grunt', x: 3200, y: GROUND_Y - 32 },
      { type: 'drone', x: 3700, y: 340 },
    ],
    checkpoints: [{ x: 1800, y: GROUND_Y - 40 }, { x: 3200, y: GROUND_Y - 40 }],
    pickups: [
      { kind: 'weapon', weaponId: 'rocket', x: 700, y: 440 },
      { kind: 'powerup', powerupId: 'shield', x: 1400, y: 340 },
      { kind: 'powerup', powerupId: 'speed', x: 2800, y: 340 },
      { kind: 'weapon', weaponId: 'laser', x: 3500, y: 440 },
    ],
    traps: [], acidPools: [], conveyors: [],
  },
  {
    id: 10, name: 'Fortaleza final', backgroundKey: 'bg-10-final-fortress', bossId: 'nucleo', worldWidth: 5200,
    spawnPoint: { x: 120, y: GROUND_Y - 80 }, bossArenaX: 4600,
    platforms: [
      { x: 700, y: GROUND_Y + 32, width: 1400, height: 64 },
      { x: 2600, y: GROUND_Y + 32, width: 1600, height: 64 },
      { x: 4500, y: GROUND_Y + 32, width: 1400, height: 64 },
      { x: 600, y: 480, width: 260, height: 24 },
      { x: 2200, y: 460, width: 260, height: 24 },
      { x: 4000, y: 470, width: 260, height: 24 },
      { x: 4700, y: 470, width: 260, height: 24 },
    ],
    movingPlatforms: [
      { x: 1600, y: 520, width: 160, height: 24, axis: 'horizontal', range: 90, speed: 100 },
      { x: 3600, y: 520, width: 160, height: 24, axis: 'horizontal', range: 90, speed: 110 },
    ],
    enemySpawns: [
      { type: 'grunt', x: 500, y: GROUND_Y - 32 },
      { type: 'kamikaze', x: 800, y: GROUND_Y - 24 },
      { type: 'drone', x: 1000, y: 360 },
      { type: 'heavy', x: 2000, y: GROUND_Y - 36 },
      { type: 'artillery', x: 2600, y: GROUND_Y - 28 },
      { type: 'kamikaze', x: 3200, y: GROUND_Y - 24 },
      { type: 'drone', x: 3800, y: 360 },
      { type: 'heavy', x: 4200, y: GROUND_Y - 36 },
      { type: 'sniper', x: 4400, y: GROUND_Y - 32 },
    ],
    checkpoints: [{ x: 1300, y: GROUND_Y - 40 }, { x: 2800, y: GROUND_Y - 40 }, { x: 4400, y: GROUND_Y - 40 }],
    pickups: [
      { kind: 'weapon', weaponId: 'laser', x: 600, y: 440 },
      { kind: 'weapon', weaponId: 'rocket', x: 2200, y: 420 },
      { kind: 'powerup', powerupId: 'shield', x: 4000, y: 430 },
      { kind: 'powerup', powerupId: 'speed', x: 4700, y: 430 },
      { kind: 'powerup', powerupId: 'extra-life', x: 2800, y: GROUND_Y - 40 },
    ],
    traps: [
      { x: 2000, y: GROUND_Y - 40, triggerRadius: 90, intervalMs: 1800, kind: 'projectile', direction: 1 },
      { x: 3000, y: GROUND_Y - 40, triggerRadius: 90, intervalMs: 2000, kind: 'mine', direction: 1 },
    ],
    acidPools: [
      { x: 1200, y: GROUND_Y + 8, width: 280, height: 28 },
      { x: 3200, y: GROUND_Y + 8, width: 280, height: 28 },
    ],
    conveyors: [
      { x: 900, y: GROUND_Y, width: 500, height: 48, speed: 180 },
      { x: 2600, y: GROUND_Y, width: 600, height: 48, speed: -180 },
    ],
  },
];

/** Definition for `id`; throws RangeError for unknown ids. */
export function getLevelDefinition(id: number): LevelDefinition {
  const definition = LEVELS[id - 1];
  if (!definition || definition.id !== id) {
    throw new RangeError(`Unknown level id: ${String(id)}`);
  }
  return definition;
}

/**
 * Validate level definitions (defaults to the shipped LEVELS) against
 * levelLogic metadata: 10 entries in id order, matching name / background /
 * boss / worldWidth, checkpoint count, non-empty platforms, enemies and
 * pickups, and a boss arena that leaves room for the boss spawn. Throws
 * RangeError on the first violation; returns true when valid.
 */
export function validateLevels(definitions: readonly LevelDefinition[] = LEVELS): true {
  if (definitions.length !== 10) {
    throw new RangeError(`Expected exactly 10 level definitions, got ${definitions.length}`);
  }
  for (const definition of definitions) {
    const metadata = getLevelMetadata(definition.id);
    if (definition.id !== definitions.indexOf(definition) + 1) {
      throw new RangeError(`Level definition ids must be 1..10 in order, got ${definition.id}`);
    }
    if (definition.name !== metadata.name) {
      throw new RangeError(`Level ${definition.id} name ${definition.name} does not match metadata ${metadata.name}`);
    }
    if (definition.backgroundKey !== metadata.backgroundKey) {
      throw new RangeError(`Level ${definition.id} backgroundKey does not match metadata`);
    }
    if (definition.bossId !== metadata.bossId) {
      throw new RangeError(`Level ${definition.id} bossId does not match metadata`);
    }
    if (definition.worldWidth !== metadata.worldWidth) {
      throw new RangeError(`Level ${definition.id} worldWidth does not match metadata`);
    }
    if (definition.checkpoints.length !== metadata.checkpointCount) {
      throw new RangeError(`Level ${definition.id} has ${definition.checkpoints.length} checkpoints, metadata expects ${metadata.checkpointCount}`);
    }
    if (definition.platforms.length === 0 || definition.enemySpawns.length === 0 || definition.pickups.length === 0) {
      throw new RangeError(`Level ${definition.id} needs platforms, enemy spawns and pickups`);
    }
    if (!(definition.bossArenaX > definition.spawnPoint.x && definition.bossArenaX + 360 <= definition.worldWidth)) {
      throw new RangeError(`Level ${definition.id} bossArenaX ${definition.bossArenaX} leaves no room for the boss spawn`);
    }
  }
  return true;
}
