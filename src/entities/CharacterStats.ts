// Character data table for Órbita Cero (T5 / S2). Pure data: user-facing
// names/traits are Spanish; identifiers and fields are English. No Phaser
// imports, so it is importable from node:test and from Player.

import type { WeaponId } from '../config/constants.ts';

export interface CharacterStats {
  /** Stable id, also the sprite key prefix: `${id}-idle`, `${id}-run1`, ... */
  id: string;
  /** Spanish display name. */
  displayName: string;
  /** Spanish trait label (Equilibrado / Tanque / Veloz). */
  trait: string;
  /** Multiplier applied to PHYSICS.MOVE_SPEED. */
  speedMultiplier: number;
  /** Health pool in hits before a life is lost. */
  maxHealth: number;
  /** True when the character may jump once more while airborne. */
  doubleJump: boolean;
  /** Multiplier applied to PHYSICS.JUMP_VELOCITY (< 1 = lower jump). */
  jumpVelocityMultiplier: number;
  /** Weapon equipped at run start. */
  startingWeapon: WeaponId;
  /** Sprite key prefix; pose textures are `${spritePrefix}-${pose}`. */
  spritePrefix: string;
}

export const CHARACTER_STATS: Record<string, CharacterStats> = {
  vega: {
    id: 'vega',
    displayName: 'Vega',
    trait: 'Equilibrado',
    speedMultiplier: 1.0,
    maxHealth: 3,
    doubleJump: false,
    jumpVelocityMultiplier: 1.0,
    startingWeapon: 'conventional',
    spritePrefix: 'vega',
  },
  torvo: {
    id: 'torvo',
    displayName: 'Torvo',
    trait: 'Tanque',
    speedMultiplier: 0.85,
    maxHealth: 5,
    doubleJump: false,
    jumpVelocityMultiplier: 0.9,
    startingWeapon: 'rocket',
    spritePrefix: 'torvo',
  },
  farero: {
    id: 'farero',
    displayName: 'Farero',
    trait: 'Veloz',
    speedMultiplier: 1.2,
    maxHealth: 2,
    doubleJump: true,
    jumpVelocityMultiplier: 1.0,
    startingWeapon: 'multishot',
    spritePrefix: 'farero',
  },
};

export const CHARACTER_IDS = Object.keys(CHARACTER_STATS) as readonly string[];

/** Stats for `id`, falling back to Vega for unknown ids (never throws). */
export function getCharacterStats(id: string): CharacterStats {
  return CHARACTER_STATS[id] ?? CHARACTER_STATS.vega;
}

export function isCharacterId(id: string): boolean {
  return id in CHARACTER_STATS;
}
