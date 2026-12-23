import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ENEMY_TYPES,
  cooldownReady,
  computeDamageTaken,
  computeMortarVelocity,
  facingTowards,
  getEnemyStats,
  inRange,
  isEnemyType,
  isKamikazeInProximity,
  mortarPositionAt,
  shouldAttack,
  type EnemyType,
} from './enemyLogic.ts';

const EXPECTED_SCORES: Record<EnemyType, number> = {
  grunt: 100,
  crawler: 80,
  turret: 150,
  drone: 120,
  sniper: 200,
  heavy: 300,
  kamikaze: 90,
  artillery: 180,
};

function close(actual: number, expected: number, message?: string): void {
  assert.ok(Math.abs(actual - expected) < 1e-9, message ?? `expected ${expected}, got ${actual}`);
}

test('stats table contains all 8 roster types with complete fields and prescribed scores', () => {
  assert.deepEqual([...ENEMY_TYPES].sort(), [
    'artillery',
    'crawler',
    'drone',
    'grunt',
    'heavy',
    'kamikaze',
    'sniper',
    'turret',
  ]);
  for (const type of ENEMY_TYPES) {
    const stats = getEnemyStats(type);
    assert.equal(stats.id, type);
    assert.ok(stats.displayName.length > 0, `${type} displayName`);
    assert.ok(stats.hp > 0, `${type} hp`);
    assert.ok(stats.speed >= 0, `${type} speed`);
    assert.ok(stats.damage > 0, `${type} damage`);
    assert.ok(stats.attackCooldownMs >= 0, `${type} attackCooldownMs`);
    assert.ok(stats.range > 0, `${type} range`);
    assert.ok(Number.isFinite(stats.projectileSpeed) && stats.projectileSpeed >= 0, `${type} projectileSpeed`);
    assert.equal(stats.scoreValue, EXPECTED_SCORES[type], `${type} scoreValue`);
  }
  assert.equal(isEnemyType('grunt'), true);
  assert.equal(isEnemyType('boss-01'), false);
  assert.equal(isEnemyType(42), false);
  assert.throws(() => getEnemyStats('nope' as EnemyType), RangeError);
});

test('stats distinguish the roster: heavy tank, fast crawler, long-range sniper, flying drone', () => {
  const hp = (t: EnemyType) => getEnemyStats(t).hp;
  const speed = (t: EnemyType) => getEnemyStats(t).speed;
  assert.equal(hp('heavy'), Math.max(...ENEMY_TYPES.map(hp)));
  assert.ok(speed('crawler') > speed('grunt'));
  assert.ok(speed('crawler') > speed('heavy'));
  assert.equal(getEnemyStats('sniper').range, Math.max(...ENEMY_TYPES.map((t) => getEnemyStats(t).range)));
  assert.equal(getEnemyStats('drone').flies, true);
  assert.equal(getEnemyStats('grunt').flies, false);
  assert.equal(getEnemyStats('turret').stationary, true);
  assert.equal(getEnemyStats('artillery').stationary, true);
  assert.equal(getEnemyStats('heavy').armoredFront, true);
  assert.equal(getEnemyStats('grunt').armoredFront, false);
  assert.ok(getEnemyStats('kamikaze').explosionRadius > 0);
  assert.equal(getEnemyStats('crawler').projectileSpeed, 0);
  assert.ok(getEnemyStats('sniper').damage > getEnemyStats('grunt').damage);
});

test('inRange is inclusive at exactly the range boundary', () => {
  assert.equal(inRange({ x: 0, y: 0 }, { x: 260, y: 0 }, 260), true);
  assert.equal(inRange({ x: 0, y: 0 }, { x: 261, y: 0 }, 260), false);
  assert.equal(inRange({ x: 0, y: 0 }, { x: 0, y: 260 }, 260), true);
  assert.equal(inRange({ x: 10, y: 10 }, { x: 10, y: 10 }, 0), true);
  assert.equal(inRange({ x: 0, y: 0 }, { x: 3, y: 4 }, 5), true);
  assert.equal(inRange({ x: 0, y: 0 }, { x: 3, y: 4 }, 4.9), false);
});

test('cooldown is ready at exactly the cooldown boundary, not one ms before', () => {
  assert.equal(cooldownReady(null, 0, 1200), true);
  assert.equal(cooldownReady(1000, 2200, 1200), true);
  assert.equal(cooldownReady(1000, 2199, 1200), false);
  assert.equal(cooldownReady(1000, 1000, 0), true);
});

test('shouldAttack requires both range and cooldown (injectable clock)', () => {
  assert.equal(shouldAttack({ distance: 260, range: 260, now: 2200, lastAttackedAt: 1000, cooldownMs: 1200 }), true);
  assert.equal(shouldAttack({ distance: 261, range: 260, now: 2200, lastAttackedAt: 1000, cooldownMs: 1200 }), false);
  assert.equal(shouldAttack({ distance: 100, range: 260, now: 2199, lastAttackedAt: 1000, cooldownMs: 1200 }), false);
  assert.equal(shouldAttack({ distance: 100, range: 260, now: 0, lastAttackedAt: null, cooldownMs: 1200 }), true);
});

test('mortar velocity lands exactly on the target after the flight time', () => {
  const from = { x: 100, y: 200 };
  const to = { x: 400, y: 400 };
  const gravity = 1400;
  const flightMs = 900;
  const velocity = computeMortarVelocity(from, to, gravity, flightMs);
  const landed = mortarPositionAt(from, velocity, gravity, flightMs);
  close(landed.x, to.x);
  close(landed.y, to.y);
  // Horizontal component covers dx over the flight time.
  close(velocity.x, (to.x - from.x) / (flightMs / 1000));
  // Target is below the launcher: launch still goes upward first (arc).
  assert.ok(velocity.y < 0, `expected upward launch, got vy=${velocity.y}`);
  // A target to the left launches leftward.
  assert.ok(computeMortarVelocity(to, from, gravity, flightMs).x < 0);
});

test('mortar velocity rejects non-positive gravity and flight time', () => {
  assert.throws(() => computeMortarVelocity({ x: 0, y: 0 }, { x: 10, y: 10 }, 0, 900), RangeError);
  assert.throws(() => computeMortarVelocity({ x: 0, y: 0 }, { x: 10, y: 10 }, 1400, 0), RangeError);
  assert.throws(() => computeMortarVelocity({ x: 0, y: 0 }, { x: 10, y: 10 }, -1400, 900), RangeError);
});

test('kamikaze proximity is inclusive at exactly the detonation radius', () => {
  assert.equal(isKamikazeInProximity({ x: 0, y: 0 }, { x: 36, y: 0 }, 36), true);
  assert.equal(isKamikazeInProximity({ x: 0, y: 0 }, { x: 36.01, y: 0 }, 36), false);
  assert.equal(isKamikazeInProximity({ x: 5, y: 5 }, { x: 5, y: 5 }, 36), true);
  assert.equal(isKamikazeInProximity({ x: 0, y: 0 }, { x: 24, y: 18 }, 30), true);
});

test('heavy armored front halves damage (min 1); back hits and other types take full damage', () => {
  assert.equal(computeDamageTaken('heavy', 4, 1, 1), 2);
  assert.equal(computeDamageTaken('heavy', 4, -1, 1), 4);
  assert.equal(computeDamageTaken('heavy', 3, 1, 1), 1);
  assert.equal(computeDamageTaken('heavy', 1, 1, 1), 1);
  assert.equal(computeDamageTaken('grunt', 4, 1, 1), 4);
  assert.equal(computeDamageTaken('heavy', 4, 1, -1), 4);
});

test('facingTowards points at the player, ties face right', () => {
  assert.equal(facingTowards(100, 200), 1);
  assert.equal(facingTowards(200, 100), -1);
  assert.equal(facingTowards(100, 100), 1);
});
