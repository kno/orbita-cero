// Pure, dependency-free player logic for Órbita Cero (T5 / S2, S3).
// No Phaser imports and no clock access: every time-dependent function takes
// `now` (ms) as an injected parameter, so this module can be unit-tested
// with `node --test` (Node 26 native type-stripping). Player wraps these
// functions with Phaser bodies, textures and GameState calls.

import type { WeaponId } from '../config/constants.ts';
import type { CharacterStats } from './CharacterStats.ts';
import type { FireDirection } from '../weapons/weaponLogic.ts';

export type { FireDirection };

export type Pose = 'idle' | 'run1' | 'run2' | 'jump' | 'fall' | 'shoot' | 'hurt' | 'dead';

export interface PlayerHealthState {
  health: number;
  maxHealth: number;
  /** End of the invulnerability window (ms), or null when never hit. */
  invulnerableUntil: number | null;
  dead: boolean;
}

export type DamageOutcome = 'ignored' | 'shield' | 'hit' | 'dead';

export interface DamageResult {
  state: PlayerHealthState;
  outcome: DamageOutcome;
}

export function createPlayerHealth(maxHealth: number): PlayerHealthState {
  return { health: Math.max(1, maxHealth), maxHealth: Math.max(1, maxHealth), invulnerableUntil: null, dead: false };
}

export function isInvulnerable(state: PlayerHealthState, now: number): boolean {
  return state.invulnerableUntil !== null && now < state.invulnerableUntil;
}

/**
 * Apply one damage event. Dead or invulnerable players ignore it; an active
 * shield absorbs it (no health loss, but the invulnerability window still
 * starts); otherwise health drops by one and reaching zero is 'dead'.
 * Pure: returns a new state, never mutates the input.
 */
export function applyDamage(
  state: PlayerHealthState,
  now: number,
  options: { invulnerabilityMs: number; shieldActive: boolean },
): DamageResult {
  if (state.dead || isInvulnerable(state, now)) {
    return { state, outcome: 'ignored' };
  }
  const invulnerableUntil = now + options.invulnerabilityMs;
  if (options.shieldActive) {
    return { state: { ...state, invulnerableUntil }, outcome: 'shield' };
  }
  const health = Math.max(0, state.health - 1);
  return {
    state: { ...state, health, invulnerableUntil, dead: health === 0 },
    outcome: health === 0 ? 'dead' : 'hit',
  };
}

export function maxJumpsFor(stats: CharacterStats): number {
  return stats.doubleJump ? 2 : 1;
}

export interface JumpCheck {
  grounded: boolean;
  jumpsUsed: number;
  doubleJump: boolean;
  now: number;
  /** Last time the player was grounded (ms), or null if never. */
  lastGroundedAt: number | null;
  coyoteMs: number;
}

/**
 * First jump: grounded, or within the coyote grace after leaving the ground
 * (and no jump spent yet). Second jump: double-jump characters only, after
 * exactly one jump has been spent while airborne.
 */
export function canJump(check: JumpCheck): boolean {
  if (check.jumpsUsed === 0) {
    if (check.grounded) return true;
    return check.lastGroundedAt !== null && check.now - check.lastGroundedAt <= check.coyoteMs;
  }
  return check.doubleJump && check.jumpsUsed === 1 && !check.grounded;
}

export function resetJumpsOnLanding(): number {
  return 0;
}

export interface FireInput {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  shoot: boolean;
  facing: 1 | -1;
  grounded: boolean;
  ducking: boolean;
}

/**
 * Eight-way fire direction from the current input state, or null when not
 * shooting. Horizontal: left/right input, otherwise facing. Vertical: up
 * fires up; down fires down only while airborne or ducking (on the ground
 * while standing it falls back to horizontal). Left+right cancel to facing.
 */
export function computeFireDirection(input: FireInput): FireDirection | null {
  if (!input.shoot) return null;
  let x: -1 | 0 | 1 = 0;
  if (input.left && !input.right) x = -1;
  else if (input.right && !input.left) x = 1;
  else if (input.up || input.down) x = 0;
  else x = input.facing;
  let y: -1 | 0 | 1 = 0;
  if (input.up) y = -1;
  else if (input.down && (!input.grounded || input.ducking)) y = 1;
  if (x === 0 && y === 0) x = input.facing;
  return { x, y };
}

export interface PoseInput {
  grounded: boolean;
  vy: number;
  moving: boolean;
  shooting: boolean;
  hurt: boolean;
  dead: boolean;
  ducking: boolean;
  /** 0/1 run-cycle frame while moving on the ground. */
  runFrame: 0 | 1;
}

/** Priority: dead > hurt > shoot > duck (idle, squashed) > airborne > run > idle. */
export function selectPose(input: PoseInput): Pose {
  if (input.dead) return 'dead';
  if (input.hurt) return 'hurt';
  if (input.shooting) return 'shoot';
  if (input.ducking) return 'idle';
  if (!input.grounded) return input.vy < 0 ? 'jump' : 'fall';
  if (input.moving) return input.runFrame === 1 ? 'run2' : 'run1';
  return 'idle';
}

export interface CheckpointLike {
  level: number;
  x: number;
  y: number;
  score: number;
  lives: number;
  weaponId: string;
}

/** True for a finite, in-range checkpoint snapshot safe to store/restore. */
export function isCheckpointValid(checkpoint: CheckpointLike): boolean {
  const weapons: readonly string[] = ['conventional', 'multishot', 'laser', 'flamethrower', 'rocket'];
  return (
    Number.isInteger(checkpoint.level) && checkpoint.level >= 1 &&
    Number.isFinite(checkpoint.x) && Number.isFinite(checkpoint.y) &&
    Number.isFinite(checkpoint.score) && checkpoint.score >= 0 &&
    Number.isInteger(checkpoint.lives) && checkpoint.lives >= 0 &&
    weapons.includes(checkpoint.weaponId)
  );
}

/** True when the player has fallen `margin` (default 80px) below the world. */
export function fellBelowWorld(y: number, worldHeight: number, margin = 80): boolean {
  return y >= worldHeight + margin;
}

export type { WeaponId };
