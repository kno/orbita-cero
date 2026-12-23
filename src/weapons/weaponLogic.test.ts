import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cooldownRemainingMs,
  computeSpreadDirections,
  directionToVelocity,
  hasExceededRange,
  isCooldownReady,
  isEffectActive,
  isOutsideWorld,
  isValidFireDirection,
  isWithinExplosionRadius,
  normalizeFireDirection,
  remainingPowerupMs,
  shieldActiveAt,
  speedMultiplierAt,
} from './weaponLogic.ts';
import { POWERUP_DEFINITIONS, WEAPON_DEFINITIONS } from './definitions.ts';

function close(actual: number, expected: number, message?: string): void {
  assert.ok(Math.abs(actual - expected) < 1e-9, message ?? `expected ${expected}, got ${actual}`);
}

test('isValidFireDirection accepts the eight directions and rejects zero and non-unit components', () => {
  for (const direction of [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
    { x: 1, y: 1 },
    { x: 1, y: -1 },
    { x: -1, y: 1 },
    { x: -1, y: -1 },
  ] as const) {
    assert.equal(isValidFireDirection(direction), true);
  }
  assert.equal(isValidFireDirection({ x: 0, y: 0 }), false);
  assert.equal(isValidFireDirection({ x: 2, y: 0 }), false);
  assert.equal(isValidFireDirection({ x: 0.5, y: 0 }), false);
  assert.equal(isValidFireDirection({ x: 1, y: 2 }), false);
  assert.equal(isValidFireDirection({ x: Number.NaN, y: 0 }), false);
});

test('normalizeFireDirection returns a unit vector or null for invalid input', () => {
  assert.deepEqual(normalizeFireDirection({ x: 1, y: 0 }), { x: 1, y: 0 });
  const diagonal = normalizeFireDirection({ x: 1, y: 1 });
  assert.ok(diagonal);
  close(diagonal.x, Math.SQRT1_2);
  close(diagonal.y, Math.SQRT1_2);
  assert.equal(normalizeFireDirection({ x: 0, y: 0 }), null);
});

test('directionToVelocity keeps magnitude equal to the speed, including diagonals', () => {
  assert.deepEqual(directionToVelocity({ x: 1, y: 0 }, 100), { x: 100, y: 0 });
  assert.deepEqual(directionToVelocity({ x: 0, y: -1 }, 100), { x: 0, y: -100 });
  const diagonal = directionToVelocity({ x: 1, y: 1 }, 100);
  close(diagonal.x, 100 * Math.SQRT1_2);
  close(diagonal.y, 100 * Math.SQRT1_2);
});

test('cooldown math blocks until the full cooldown elapses and reports remaining time', () => {
  assert.equal(isCooldownReady(null, 0, 200), true);
  assert.equal(isCooldownReady(1000, 1199, 200), false);
  assert.equal(isCooldownReady(1000, 1200, 200), true);
  assert.equal(isCooldownReady(1000, 1500, 200), true);
  assert.equal(cooldownRemainingMs(null, 1000, 200), 0);
  assert.equal(cooldownRemainingMs(1000, 1100, 200), 100);
  assert.equal(cooldownRemainingMs(1000, 1200, 200), 0);
});

test('computeSpreadDirections centres the base direction and spreads symmetrically', () => {
  const single = computeSpreadDirections({ x: 1, y: 0 }, 1, 0);
  assert.deepEqual(single, [{ x: 1, y: 0 }]);

  const spread = computeSpreadDirections({ x: 1, y: 0 }, 3, 30);
  assert.equal(spread.length, 3);
  const toDeg = (v: { x: number; y: number }): number => (Math.atan2(v.y, v.x) * 180) / Math.PI;
  close(toDeg(spread[0]), -15);
  close(toDeg(spread[1]), 0);
  close(toDeg(spread[2]), 15);
  for (const vector of spread) {
    close(Math.hypot(vector.x, vector.y), 1);
  }

  const vertical = computeSpreadDirections({ x: 0, y: -1 }, 3, 30);
  close(toDeg(vertical[0]), -105);
  close(toDeg(vertical[1]), -90);
  close(toDeg(vertical[2]), -75);

  assert.deepEqual(computeSpreadDirections({ x: 1, y: 0 }, 0, 30), []);
  assert.deepEqual(computeSpreadDirections({ x: 0, y: 0 }, 3, 30), []);
});

test('isWithinExplosionRadius is inclusive at the radius and treats a zero radius as no explosion', () => {
  assert.equal(isWithinExplosionRadius({ x: 0, y: 0 }, { x: 0, y: 0 }, 90), true);
  assert.equal(isWithinExplosionRadius({ x: 0, y: 0 }, { x: 90, y: 0 }, 90), true);
  assert.equal(isWithinExplosionRadius({ x: 0, y: 0 }, { x: 91, y: 0 }, 90), false);
  assert.equal(isWithinExplosionRadius({ x: 0, y: 0 }, { x: 63, y: 63 }, 90), true);
  assert.equal(isWithinExplosionRadius({ x: 0, y: 0 }, { x: 64, y: 64 }, 90), false);
  assert.equal(isWithinExplosionRadius({ x: 0, y: 0 }, { x: 0, y: 0 }, 0), false);
});

test('isOutsideWorld and hasExceededRange cull projectiles at their bounds', () => {
  assert.equal(isOutsideWorld(10, 10, 1280, 720), false);
  assert.equal(isOutsideWorld(1280, 720, 1280, 720), false);
  assert.equal(isOutsideWorld(-1, 10, 1280, 720), true);
  assert.equal(isOutsideWorld(10, -1, 1280, 720), true);
  assert.equal(isOutsideWorld(1281, 10, 1280, 720), true);
  assert.equal(isOutsideWorld(10, 721, 1280, 720), true);
  assert.equal(hasExceededRange(100, 640), false);
  assert.equal(hasExceededRange(640, 640), false);
  assert.equal(hasExceededRange(641, 640), true);
});

test('timed powerup effects are active until the duration boundary and then expire', () => {
  assert.equal(isEffectActive(1000, 1000, 8000), true);
  assert.equal(isEffectActive(1000, 8999, 8000), true);
  assert.equal(isEffectActive(1000, 9000, 8000), false);
  assert.equal(isEffectActive(1000, 999, 8000), false);
  assert.equal(isEffectActive(null, 1000, 8000), false);
  assert.equal(isEffectActive(1000, 1000, 0), false);
  assert.equal(remainingPowerupMs(1000, 1000, 8000), 8000);
  assert.equal(remainingPowerupMs(1000, 5000, 8000), 4000);
  assert.equal(remainingPowerupMs(1000, 9000, 8000), 0);
  assert.equal(remainingPowerupMs(null, 1000, 8000), 0);
});

test('speedMultiplierAt and shieldActiveAt derive from the injected clock', () => {
  assert.equal(speedMultiplierAt(1000, 5000, 8000), 1.5);
  assert.equal(speedMultiplierAt(1000, 9000, 8000), 1);
  assert.equal(speedMultiplierAt(null, 1000, 8000), 1);
  assert.equal(shieldActiveAt(1000, 5000, 10000), true);
  assert.equal(shieldActiveAt(1000, 11000, 10000), false);
  assert.equal(shieldActiveAt(null, 1000, 10000), false);
});

test('weapon and powerup definitions declare exactly the S4 set with required fields', () => {
  assert.deepEqual(Object.keys(WEAPON_DEFINITIONS).sort(), [
    'conventional',
    'flamethrower',
    'laser',
    'multishot',
    'rocket',
  ]);
  assert.deepEqual(Object.keys(POWERUP_DEFINITIONS).sort(), ['extra-life', 'shield', 'speed']);

  for (const definition of Object.values(WEAPON_DEFINITIONS)) {
    assert.equal(typeof definition.displayName, 'string');
    assert.ok(definition.damage >= 1);
    assert.ok(definition.cooldownMs > 0);
    assert.ok(definition.projectileSpeed > 0);
    assert.ok(definition.count >= 1);
    assert.ok(definition.range > 0);
    assert.equal(typeof definition.pierces, 'boolean');
    assert.ok(definition.explosionRadius >= 0);
  }
  assert.equal(WEAPON_DEFINITIONS.multishot.count, 3);
  assert.equal(WEAPON_DEFINITIONS.laser.pierces, true);
  assert.equal(WEAPON_DEFINITIONS.laser.damage, 3);
  assert.ok(WEAPON_DEFINITIONS.flamethrower.range < WEAPON_DEFINITIONS.conventional.range);
  assert.ok(WEAPON_DEFINITIONS.rocket.explosionRadius > 0);

  assert.ok(POWERUP_DEFINITIONS.speed.durationMs > 0);
  assert.ok(POWERUP_DEFINITIONS.shield.durationMs > 0);
  assert.equal(POWERUP_DEFINITIONS['extra-life'].durationMs, 0);
  for (const definition of Object.values(POWERUP_DEFINITIONS)) {
    assert.equal(typeof definition.displayName, 'string');
    assert.equal(typeof definition.effect, 'string');
  }
});
