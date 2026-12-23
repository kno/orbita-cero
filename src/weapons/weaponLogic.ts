// Pure, dependency-free weapon/powerup logic for Órbita Cero (T6 / S4).
// No Phaser imports and no clock access: every time-dependent function takes
// `now` (ms) as an injected parameter, so this module can be unit-tested
// with `node --test` (Node 26 native type-stripping). WeaponSystem and
// PowerupSystem wrap these functions with Phaser/GameState calls.

import type { PowerupId, WeaponId } from '../config/constants.ts';

export type { PowerupId, WeaponId };

export interface FireDirection {
  x: -1 | 0 | 1;
  y: -1 | 0 | 1;
}

export interface UnitVector {
  x: number;
  y: number;
}

export interface Point {
  x: number;
  y: number;
}

/** Multiplier applied to movement speed while the speed powerup is active. */
export const SPEED_POWERUP_MULTIPLIER = 1.5;

/** True when every component is -1, 0 or 1 and at least one is non-zero. */
export function isValidFireDirection(direction: { x: number; y: number }): boolean {
  return (
    Number.isFinite(direction.x) &&
    Number.isFinite(direction.y) &&
    (direction.x === -1 || direction.x === 0 || direction.x === 1) &&
    (direction.y === -1 || direction.y === 0 || direction.y === 1) &&
    (direction.x !== 0 || direction.y !== 0)
  );
}

/** Unit vector for a fire direction, or null when the direction is invalid. */
export function normalizeFireDirection(direction: { x: number; y: number }): UnitVector | null {
  if (!isValidFireDirection(direction)) {
    return null;
  }
  const magnitude = Math.hypot(direction.x, direction.y);
  return { x: direction.x / magnitude, y: direction.y / magnitude };
}

/** Velocity for a fire direction whose magnitude is exactly `speed`. */
export function directionToVelocity(direction: { x: number; y: number }, speed: number): UnitVector {
  const unit = normalizeFireDirection(direction) ?? { x: 0, y: 0 };
  return { x: unit.x * speed, y: unit.y * speed };
}

/** True when no shot has been fired yet, or the cooldown has fully elapsed. */
export function isCooldownReady(lastFiredAt: number | null, now: number, cooldownMs: number): boolean {
  return lastFiredAt === null || now - lastFiredAt >= cooldownMs;
}

/** Milliseconds left on the cooldown (0 when ready). */
export function cooldownRemainingMs(lastFiredAt: number | null, now: number, cooldownMs: number): number {
  if (lastFiredAt === null) {
    return 0;
  }
  return Math.max(0, cooldownMs - (now - lastFiredAt));
}

/**
 * Unit vectors for `count` projectiles centred on `direction`, spread over
 * `spreadDegrees` in total (count 1 ignores the spread). Returns [] for an
 * invalid direction or a non-positive count.
 */
export function computeSpreadDirections(
  direction: FireDirection,
  count: number,
  spreadDegrees: number,
): UnitVector[] {
  const base = normalizeFireDirection(direction);
  if (!base || count <= 0) {
    return [];
  }
  if (count === 1) {
    return [base];
  }
  const baseAngle = Math.atan2(base.y, base.x);
  const halfSpread = (spreadDegrees / 2) * (Math.PI / 180);
  const step = count > 1 ? (2 * halfSpread) / (count - 1) : 0;
  return Array.from({ length: count }, (_, index) => {
    const angle = baseAngle - halfSpread + step * index;
    return { x: Math.cos(angle), y: Math.sin(angle) };
  });
}

/** True when `target` lies inside the explosion circle (edge inclusive). */
export function isWithinExplosionRadius(center: Point, target: Point, radius: number): boolean {
  if (radius <= 0) {
    return false;
  }
  return Math.hypot(target.x - center.x, target.y - center.y) <= radius;
}

/** True when a point lies outside the axis-aligned world rectangle. */
export function isOutsideWorld(x: number, y: number, width: number, height: number): boolean {
  return x < 0 || y < 0 || x > width || y > height;
}

/** True when a projectile has travelled past its weapon range. */
export function hasExceededRange(travelled: number, range: number): boolean {
  return travelled > range;
}

/** True while a timed effect applied at `appliedAt` has not yet expired. */
export function isEffectActive(appliedAt: number | null, now: number, durationMs: number): boolean {
  return appliedAt !== null && durationMs > 0 && now >= appliedAt && now - appliedAt < durationMs;
}

/** Milliseconds left on a timed effect (0 when inactive or expired). */
export function remainingPowerupMs(appliedAt: number | null, now: number, durationMs: number): number {
  if (appliedAt === null || durationMs <= 0) {
    return 0;
  }
  return Math.max(0, durationMs - (now - appliedAt));
}

/** Speed multiplier for the current clock, 1 when the effect is inactive. */
export function speedMultiplierAt(appliedAt: number | null, now: number, durationMs: number): number {
  return isEffectActive(appliedAt, now, durationMs) ? SPEED_POWERUP_MULTIPLIER : 1;
}

/** Shield flag for the current clock. */
export function shieldActiveAt(appliedAt: number | null, now: number, durationMs: number): boolean {
  return isEffectActive(appliedAt, now, durationMs);
}
