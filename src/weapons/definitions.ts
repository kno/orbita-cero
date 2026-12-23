// Weapon and powerup definitions for Órbita Cero (T6 / S4).
// Pure data: display names and effect descriptions are Spanish (user-facing
// strings); identifiers and field names are English. No Phaser imports, so
// this module is importable from weaponLogic.test.ts.

import type { PowerupId, WeaponId } from '../config/constants.ts';

export type { PowerupId, WeaponId };

export interface WeaponDefinition {
  id: WeaponId;
  /** Spanish, user-facing name. */
  displayName: string;
  /** Damage dealt per projectile hit. */
  damage: number;
  /** Minimum milliseconds between successful shots. */
  cooldownMs: number;
  /** Projectile speed in pixels per second. */
  projectileSpeed: number;
  /** Number of projectiles spawned per shot. */
  count: number;
  /** Total cone width in degrees for multi-projectile shots (0 = single). */
  spreadDegrees: number;
  /** Maximum travel distance in pixels before the projectile is culled. */
  range: number;
  /** True when the projectile keeps flying after a hit. */
  pierces: boolean;
  /** Area-damage radius in pixels on hit (0 = no explosion). */
  explosionRadius: number;
  /** Lifetime in milliseconds (0 = no lifetime limit, range culls instead). */
  lifetimeMs: number;
  /** Texture key, e.g. `weapon-conventional` (assets/generated/). */
  textureKey: string;
}

export interface PowerupDefinition {
  id: PowerupId;
  /** Spanish, user-facing name. */
  displayName: string;
  /** Duration of timed effects in milliseconds (0 = instant effect). */
  durationMs: number;
  /** Spanish description of the effect. */
  effect: string;
}

export const WEAPON_DEFINITIONS: Record<WeaponId, WeaponDefinition> = {
  conventional: {
    id: 'conventional',
    displayName: 'Convencional',
    damage: 1,
    cooldownMs: 200,
    projectileSpeed: 620,
    count: 1,
    spreadDegrees: 0,
    range: 640,
    pierces: false,
    explosionRadius: 0,
    lifetimeMs: 0,
    textureKey: 'weapon-conventional',
  },
  multishot: {
    id: 'multishot',
    displayName: 'Disparo múltiple',
    damage: 1,
    cooldownMs: 280,
    projectileSpeed: 560,
    count: 3,
    spreadDegrees: 30,
    range: 560,
    pierces: false,
    explosionRadius: 0,
    lifetimeMs: 0,
    textureKey: 'weapon-multishot',
  },
  laser: {
    id: 'laser',
    displayName: 'Láser',
    damage: 3,
    cooldownMs: 650,
    projectileSpeed: 900,
    count: 1,
    spreadDegrees: 0,
    range: 900,
    pierces: true,
    explosionRadius: 0,
    lifetimeMs: 0,
    textureKey: 'weapon-laser',
  },
  flamethrower: {
    id: 'flamethrower',
    displayName: 'Lanzallamas',
    damage: 1,
    cooldownMs: 60,
    projectileSpeed: 340,
    count: 3,
    spreadDegrees: 40,
    range: 150,
    pierces: false,
    explosionRadius: 0,
    lifetimeMs: 200,
    textureKey: 'weapon-flamethrower',
  },
  rocket: {
    id: 'rocket',
    displayName: 'Lanzacohetes',
    damage: 4,
    cooldownMs: 900,
    projectileSpeed: 420,
    count: 1,
    spreadDegrees: 0,
    range: 560,
    pierces: false,
    explosionRadius: 90,
    lifetimeMs: 0,
    textureKey: 'weapon-rocket',
  },
};

export const POWERUP_DEFINITIONS: Record<PowerupId, PowerupDefinition> = {
  speed: {
    id: 'speed',
    displayName: 'Velocidad',
    durationMs: 8000,
    effect: 'Aumenta la velocidad de movimiento un 50 % durante 8 segundos.',
  },
  shield: {
    id: 'shield',
    displayName: 'Protección',
    durationMs: 10000,
    effect: 'Crea un escudo que absorbe daño durante 10 segundos.',
  },
  'extra-life': {
    id: 'extra-life',
    displayName: 'Vida adicional',
    durationMs: 0,
    effect: 'Concede una vida extra de inmediato.',
  },
};
