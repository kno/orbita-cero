export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;

export interface CharacterDefinition {
  id: string;
  displayName: string;
  trait: string;
}

export const CHARACTER_ROSTER: readonly CharacterDefinition[] = [
  { id: 'vega', displayName: 'Vega', trait: 'Equilibrado' },
  { id: 'torvo', displayName: 'Torvo', trait: 'Tanque' },
  { id: 'farero', displayName: 'Farero', trait: 'Veloz' },
];

/** Shared run rules (T4 / S3). */
export const LEVEL_COUNT = 10;
export const START_LIVES = 3;
export const INVULNERABILITY_MS = 1500;
export const BEST_SCORE_KEY = 'orbita-cero:best-score';

/** Arcade-physics tuning. Level 9 (spaceship) uses the low-gravity preset. */
export const PHYSICS = {
  GRAVITY_Y: 1400,
  LOW_GRAVITY_Y: 600,
  JUMP_VELOCITY: -560,
  LOW_GRAVITY_JUMP_VELOCITY: -420,
  MOVE_SPEED: 280,
  MAX_FALL_VELOCITY: 900,
  LOW_GRAVITY_MAX_FALL_VELOCITY: 500,
  // Demo / default level width used by GameScene until T9 defines real levels.
  DEMO_LEVEL_WIDTH: 2560,
  DEMO_GROUND_Y: GAME_HEIGHT - 64,
} as const;

export const WEAPON_IDS = {
  CONVENTIONAL: 'conventional',
  MULTISHOT: 'multishot',
  LASER: 'laser',
  FLAMETHROWER: 'flamethrower',
  ROCKET: 'rocket',
} as const;

export type WeaponId = (typeof WEAPON_IDS)[keyof typeof WEAPON_IDS];

export const POWERUP_IDS = {
  SPEED: 'speed',
  SHIELD: 'shield',
  EXTRA_LIFE: 'extra-life',
} as const;

export type PowerupId = (typeof POWERUP_IDS)[keyof typeof POWERUP_IDS];

/** Texture/audio keys used by the BootScene validation batch (T3). */
export const ASSET_KEYS = {
  VEGA_IDLE: 'vega-idle',
  BG_01_JUNGLE: 'bg-01-jungle',
  SFX_SHOOT: 'sfx-shoot',
  MUSIC_MAIN: 'music-main',
} as const;
