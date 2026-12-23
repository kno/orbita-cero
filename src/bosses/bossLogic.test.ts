import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BOSS_IDS,
  advancePatternState,
  bossDamageTaken,
  bossTextureKey,
  bossTextureKeys,
  computeBossDamageTaken,
  determineNucleusPhase,
  determineNucleusPhaseByHp,
  generateFan,
  generateRing,
  generateSpiral,
  getBossStats,
  getNextAttackInterval,
  hpFraction,
  isAttackDue,
  isBossId,
  nextAttackAt,
  nucleusDamageMultiplier,
  BossAttackScheduler,
  selectNextAttack,
  shouldSplitMutante,
  spiralAngle,
  sweepAngleAt,
  sweepAnglePingPong,
  timeUntilNextAttack,
  type BossId,
} from './bossLogic.ts';

const EXPECTED: Record<BossId, { level: number; displayName: string; scoreValue: number }> = {
  'chinche-madre': { level: 1, displayName: 'Chinche Madre', scoreValue: 1000 },
  'destructor-techos': { level: 2, displayName: 'Destructor de Techos', scoreValue: 1000 },
  'coloso-roca': { level: 3, displayName: 'Coloso de Roca', scoreValue: 1000 },
  'torreta-central': { level: 4, displayName: 'Torreta Central', scoreValue: 1000 },
  'tanque-desierto': { level: 5, displayName: 'Tanque Desierto', scoreValue: 1000 },
  'glaciar-viviente': { level: 6, displayName: 'Glaciar Viviente', scoreValue: 1000 },
  'brazo-hidraulico': { level: 7, displayName: 'Brazo Hidráulico', scoreValue: 1000 },
  'mutante-alfa': { level: 8, displayName: 'Mutante Alfa', scoreValue: 1000 },
  'centinela-orbital': { level: 9, displayName: 'Centinela Orbital', scoreValue: 1000 },
  nucleo: { level: 10, displayName: 'Núcleo', scoreValue: 5000 },
};

function close(actual: number, expected: number, message?: string): void {
  assert.ok(Math.abs(actual - expected) < 1e-9, message ?? `expected ${expected}, got ${actual}`);
}

test('roster contains all 10 bosses, one per level, with Spanish names and prescribed scores', () => {
  assert.equal(BOSS_IDS.length, 10);
  assert.deepEqual([...BOSS_IDS].sort(), Object.keys(EXPECTED).sort());
  const levels = BOSS_IDS.map((id) => getBossStats(id).level).sort((a, b) => a - b);
  assert.deepEqual(levels, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  for (const id of BOSS_IDS) {
    const stats = getBossStats(id);
    assert.equal(stats.id, id);
    assert.equal(stats.level, EXPECTED[id].level, `${id} level`);
    assert.equal(stats.displayName, EXPECTED[id].displayName, `${id} displayName`);
    assert.equal(stats.scoreValue, EXPECTED[id].scoreValue, `${id} scoreValue`);
    assert.ok(stats.hp > 0, `${id} hp`);
    assert.ok(stats.attackIntervalMs > 0, `${id} attackIntervalMs`);
    assert.ok(stats.projectileSpeed >= 0, `${id} projectileSpeed`);
    assert.ok(stats.displayWidth > 0 && stats.displayHeight > 0, `${id} display size`);
    assert.ok(stats.attacks.length >= 2, `${id} should define at least two distinct attacks`);
    for (const attack of stats.attacks) {
      assert.ok(attack.kind.length > 0, `${id} attack kind`);
      assert.ok(attack.intervalMs > 0, `${id}/${attack.kind} intervalMs`);
      assert.ok(attack.telegraphMs >= 0, `${id}/${attack.kind} telegraphMs`);
    }
    assert.equal(isBossId(id), true);
  }
  assert.equal(isBossId('boss-01'), false);
  assert.equal(isBossId(42), false);
  assert.throws(() => getBossStats('nope' as BossId), RangeError);
});

test('bosses grow in difficulty and only the final boss carries phase thresholds', () => {
  const hp = (id: BossId) => getBossStats(id).hp;
  assert.ok(hp('nucleo') > hp('centinela-orbital'));
  assert.ok(hp('centinela-orbital') > hp('chinche-madre'));
  assert.equal(getBossStats('nucleo').phaseThresholds?.phase2AtFraction, 0.67);
  assert.equal(getBossStats('nucleo').phaseThresholds?.phase3AtFraction, 0.34);
  assert.equal(getBossStats('chinche-madre').phaseThresholds, undefined);
  assert.equal(getBossStats('centinela-orbital').flies, true);
  assert.equal(getBossStats('nucleo').flies, true);
  assert.equal(getBossStats('torreta-central').stationary, true);
  assert.equal(getBossStats('destructor-techos').stationary, true);
});

test('texture keys cover the manifest ids and the nucleus-phaseN convention', () => {
  assert.equal(bossTextureKey('chinche-madre'), 'boss-01-jungle');
  assert.ok(bossTextureKeys('nucleo', 1).includes('nucleus-phase1'));
  assert.ok(bossTextureKeys('nucleo', 1).includes('boss-10-nucleus-phase1'));
  assert.ok(bossTextureKeys('nucleo', 2).includes('nucleus-phase2'));
  assert.ok(bossTextureKeys('nucleo', 3).includes('nucleus-phase3'));
  assert.equal(bossTextureKey('nucleo', 3), 'nucleus-phase3');
  assert.ok(bossTextureKeys('destructor-techos').includes('boss-02-city'));
  assert.ok(bossTextureKeys('coloso-roca').includes('boss-03-cavern'));
  assert.ok(bossTextureKeys('torreta-central').includes('boss-04-military'));
  assert.ok(bossTextureKeys('tanque-desierto').includes('boss-05-desert'));
  assert.ok(bossTextureKeys('glaciar-viviente').includes('boss-06-snow'));
  assert.ok(bossTextureKeys('brazo-hidraulico').includes('boss-07-factory'));
  assert.ok(bossTextureKeys('mutante-alfa').includes('boss-08-laboratory'));
  assert.ok(bossTextureKeys('centinela-orbital').includes('boss-09-spaceship'));
});

test('final-boss phase boundaries: exactly 67% is phase 2, exactly 34% is phase 3', () => {
  assert.equal(determineNucleusPhase(1), 1);
  assert.equal(determineNucleusPhase(0.99), 1);
  assert.equal(determineNucleusPhase(0.671), 1);
  assert.equal(determineNucleusPhase(0.67), 2);
  assert.equal(determineNucleusPhase(0.5), 2);
  assert.equal(determineNucleusPhase(0.341), 2);
  assert.equal(determineNucleusPhase(0.34), 3);
  assert.equal(determineNucleusPhase(0.1), 3);
  assert.equal(determineNucleusPhase(0), 3);
  // By HP: 67/100 and 34/100 hit the boundaries exactly.
  assert.equal(determineNucleusPhaseByHp(100, 100), 1);
  assert.equal(determineNucleusPhaseByHp(67, 100), 2);
  assert.equal(determineNucleusPhaseByHp(66, 100), 2);
  assert.equal(determineNucleusPhaseByHp(34, 100), 3);
  assert.equal(determineNucleusPhaseByHp(0, 100), 3);
  assert.equal(determineNucleusPhaseByHp(150, 100), 1, 'over-healed clamps to phase 1');
  assert.equal(determineNucleusPhaseByHp(-5, 100), 3, 'negative clamps to phase 3');
});

test('hpFraction clamps to 0..1 and rejects non-positive max HP', () => {
  assert.equal(hpFraction(50, 100), 0.5);
  assert.equal(hpFraction(100, 100), 1);
  assert.equal(hpFraction(0, 100), 0);
  assert.equal(hpFraction(120, 100), 1);
  assert.equal(hpFraction(-1, 100), 0);
  assert.throws(() => hpFraction(1, 0), RangeError);
});

test('core-exposed double damage applies only in phase 3 while exposed', () => {
  assert.equal(nucleusDamageMultiplier(1, true), 1);
  assert.equal(nucleusDamageMultiplier(2, true), 1);
  assert.equal(nucleusDamageMultiplier(3, false), 1);
  assert.equal(nucleusDamageMultiplier(3, true), 2);
  assert.equal(bossDamageTaken('nucleo', 5, 30, 100, true), 10);
  assert.equal(bossDamageTaken('nucleo', 5, 30, 100, false), 5);
  assert.equal(bossDamageTaken('nucleo', 5, 50, 100, true), 5, 'phase 2: no core window');
  assert.equal(bossDamageTaken('nucleo', 5, 90, 100, true), 5, 'phase 1: no core window');
  assert.equal(bossDamageTaken('chinche-madre', 5, 10, 100, true), 5, 'non-final boss never doubles');
  assert.equal(bossDamageTaken('nucleo', 0, 30, 100, true), 0);
  assert.equal(bossDamageTaken('nucleo', -3, 30, 100, true), 0);
});

test('computeBossDamageTaken delegates to the core-exposure rule', () => {
  assert.equal(computeBossDamageTaken('nucleo', 4, 30, 100, true), 8);
  assert.equal(computeBossDamageTaken('mutante-alfa', 4, 30, 100, true), 4);
});

test('mutante splits at exactly 50% HP, not above it', () => {
  assert.equal(shouldSplitMutante(51, 100), false);
  assert.equal(shouldSplitMutante(50, 100), true);
  assert.equal(shouldSplitMutante(49, 100), true);
  assert.equal(shouldSplitMutante(0, 100), false, 'dead boss does not split');
  assert.throws(() => shouldSplitMutante(1, 0), RangeError);
});

test('attack scheduling is inclusive at the interval boundary (injectable clock)', () => {
  assert.equal(isAttackDue(null, 0, 2000), true);
  assert.equal(isAttackDue(1000, 3000, 2000), true);
  assert.equal(isAttackDue(1000, 2999, 2000), false);
  assert.equal(nextAttackAt(null, 2000), null);
  assert.equal(nextAttackAt(1000, 2000), 3000);
  assert.equal(timeUntilNextAttack('chinche-madre', null, 500), 0);
  assert.ok(timeUntilNextAttack('chinche-madre', 0, 0) > 0);
  assert.equal(timeUntilNextAttack('chinche-madre', 0, 10_000), 0);
  // Nucleus attacks get faster as phases advance.
  assert.ok(getNextAttackInterval('nucleo', 2) < getNextAttackInterval('nucleo', 1));
  assert.ok(getNextAttackInterval('nucleo', 3) < getNextAttackInterval('nucleo', 2));
  assert.equal(getNextAttackInterval('chinche-madre', 3), getBossStats('chinche-madre').attackIntervalMs);
});

test('selectNextAttack returns the first attack whose interval has elapsed', () => {
  const stats = getBossStats('destructor-techos');
  assert.equal(selectNextAttack('destructor-techos', 0), null);
  assert.equal(selectNextAttack('destructor-techos', stats.attacks[0]!.intervalMs)?.kind, stats.attacks[0]!.kind);
  assert.ok(selectNextAttack('destructor-techos', 999_999));
});

test('BossAttackScheduler rotates attacks with an injectable clock', () => {
  let now = 0;
  const scheduler = new BossAttackScheduler('chinche-madre', () => now);
  assert.equal(scheduler.isDue(), true, 'first attack is due immediately');
  assert.equal(scheduler.takeNext()?.kind, 'summon-crawlers');
  assert.equal(scheduler.isDue(), false);
  now = 2599;
  assert.equal(scheduler.takeNext(), null);
  now = 2600;
  assert.equal(scheduler.takeNext()?.kind, 'ground-slam');
  assert.equal(scheduler.lastAttackedAt, 2600);
  scheduler.reset();
  assert.equal(scheduler.takeNext()?.kind, 'summon-crawlers');
});

test('pattern state machine walks idle -> telegraph -> attack -> recover -> idle', () => {
  const durations = { idleMs: 1000, telegraphMs: 400, attackMs: 300, recoverMs: 500 };
  assert.equal(advancePatternState('idle', 999, durations), 'idle');
  assert.equal(advancePatternState('idle', 1000, durations), 'telegraph');
  assert.equal(advancePatternState('telegraph', 399, durations), 'telegraph');
  assert.equal(advancePatternState('telegraph', 400, durations), 'attack');
  assert.equal(advancePatternState('attack', 299, durations), 'attack');
  assert.equal(advancePatternState('attack', 300, durations), 'recover');
  assert.equal(advancePatternState('recover', 499, durations), 'recover');
  assert.equal(advancePatternState('recover', 500, durations), 'idle');
});

test('ring pattern emits N bullets evenly spaced by 2pi/N', () => {
  const bullets = generateRing(4, 0, 200);
  assert.equal(bullets.length, 4);
  close(bullets[0]!.angle, 0);
  close(bullets[1]!.angle, Math.PI / 2);
  close(bullets[2]!.angle, Math.PI);
  close(bullets[3]!.angle, (3 * Math.PI) / 2);
  close(bullets[0]!.velocityX, 200);
  close(bullets[0]!.velocityY, 0);
  close(bullets[1]!.velocityX, 0);
  close(bullets[1]!.velocityY, 200);
  close(bullets[2]!.velocityX, -200);
  close(bullets[3]!.velocityY, -200);
  assert.ok(bullets.every((b) => b.speed === 200));
  // A rotated base angle shifts every bullet by the same amount.
  const rotated = generateRing(3, Math.PI / 6, 100);
  close(rotated[0]!.angle, Math.PI / 6);
  close(rotated[1]!.angle, Math.PI / 6 + (2 * Math.PI) / 3);
  assert.deepEqual(generateRing(0, 0, 100), []);
  assert.deepEqual(generateRing(-1, 0, 100), []);
});

test('fan pattern spreads N bullets across the total spread', () => {
  const fan = generateFan(3, 0, Math.PI / 2, 150);
  assert.equal(fan.length, 3);
  close(fan[0]!.angle, -Math.PI / 4);
  close(fan[1]!.angle, 0);
  close(fan[2]!.angle, Math.PI / 4);
  const single = generateFan(1, 0.5, Math.PI / 2, 150);
  assert.equal(single.length, 1);
  close(single[0]!.angle, 0.5);
  assert.deepEqual(generateFan(0, 0, 1, 100), []);
});

test('spiral pattern advances the emitter by the step per bullet', () => {
  close(spiralAngle(0, 0.2, 0.3), 0.2);
  close(spiralAngle(2, 0.2, 0.3), 0.8);
  const spiral = generateSpiral(4, 0, 0.25, 180);
  assert.equal(spiral.length, 4);
  close(spiral[0]!.angle, 0);
  close(spiral[1]!.angle, 0.25);
  close(spiral[2]!.angle, 0.5);
  close(spiral[3]!.angle, 0.75);
  close(spiral[1]!.velocityX, 180 * Math.cos(0.25));
  close(spiral[1]!.velocityY, 180 * Math.sin(0.25));
  assert.deepEqual(generateSpiral(0, 0, 0.3, 100), []);
});

test('laser sweep interpolates linearly and clamps outside the duration', () => {
  assert.equal(sweepAngleAt(0, 0, Math.PI, 1000), 0);
  close(sweepAngleAt(500, 0, Math.PI, 1000), Math.PI / 2);
  assert.equal(sweepAngleAt(1000, 0, Math.PI, 1000), Math.PI);
  assert.equal(sweepAngleAt(2000, 0, Math.PI, 1000), Math.PI);
  assert.equal(sweepAngleAt(-100, 0, Math.PI, 1000), 0);
  assert.equal(sweepAngleAt(100, 0.3, 0.9, 0), 0.9, 'zero duration lands on the end angle');
});

test('ping-pong sweep returns toward the start after one duration', () => {
  close(sweepAnglePingPong(0, 0, Math.PI, 1000), 0);
  close(sweepAnglePingPong(500, 0, Math.PI, 1000), Math.PI / 2);
  close(sweepAnglePingPong(1000, 0, Math.PI, 1000), Math.PI);
  close(sweepAnglePingPong(1500, 0, Math.PI, 1000), Math.PI / 2);
  close(sweepAnglePingPong(2000, 0, Math.PI, 1000), 0);
  close(sweepAnglePingPong(2500, 0, Math.PI, 1000), Math.PI / 2);
});
