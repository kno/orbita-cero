import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDamage,
  canJump,
  computeFireDirection,
  createPlayerHealth,
  fellBelowWorld,
  isCheckpointValid,
  isInvulnerable,
  maxJumpsFor,
  resetJumpsOnLanding,
  selectPose,
  type DamageOutcome,
} from './characterLogic.ts';
import { CHARACTER_STATS, getCharacterStats } from './CharacterStats.ts';
import { INVULNERABILITY_MS } from '../config/constants.ts';

test('roster declares Vega, Torvo and Farero with distinct speed, health, jump and starting weapon', () => {
  assert.deepEqual(Object.keys(CHARACTER_STATS).sort(), ['farero', 'torvo', 'vega']);
  assert.equal(getCharacterStats('vega').speedMultiplier, 1.0);
  assert.equal(getCharacterStats('vega').maxHealth, 3);
  assert.equal(getCharacterStats('vega').doubleJump, false);
  assert.equal(getCharacterStats('vega').startingWeapon, 'conventional');
  assert.equal(getCharacterStats('vega').displayName, 'Vega');

  assert.equal(getCharacterStats('torvo').speedMultiplier, 0.85);
  assert.equal(getCharacterStats('torvo').maxHealth, 5);
  assert.equal(getCharacterStats('torvo').doubleJump, false);
  assert.equal(getCharacterStats('torvo').startingWeapon, 'rocket');
  assert.ok(getCharacterStats('torvo').jumpVelocityMultiplier < 1.0);

  assert.equal(getCharacterStats('farero').speedMultiplier, 1.2);
  assert.equal(getCharacterStats('farero').maxHealth, 2);
  assert.equal(getCharacterStats('farero').doubleJump, true);
  assert.equal(getCharacterStats('farero').startingWeapon, 'multishot');
  assert.equal(getCharacterStats('unknown'), getCharacterStats('vega'));
});

test('health model: hits to death per character and health clamps at zero', () => {
  for (const [id, hits] of [['vega', 3], ['torvo', 5], ['farero', 2]] as const) {
    let state = createPlayerHealth(getCharacterStats(id).maxHealth);
    for (let i = 0; i < hits - 1; i++) {
      const result = applyDamage(state, 0, { invulnerabilityMs: 0, shieldActive: false });
      assert.equal(result.outcome, 'hit');
      state = result.state;
      assert.equal(state.dead, false);
    }
    const last = applyDamage(state, 0, { invulnerabilityMs: 0, shieldActive: false });
    assert.equal(last.outcome, 'dead');
    assert.equal(last.state.health, 0);
    assert.equal(last.state.dead, true);
    // Further damage on a dead player is ignored.
    assert.equal(applyDamage(last.state, 0, { invulnerabilityMs: 0, shieldActive: false }).outcome, 'ignored');
  }
});

test('invulnerability window is honoured with an injected clock', () => {
  const state = createPlayerHealth(3);
  const result = applyDamage(state, 1000, { invulnerabilityMs: INVULNERABILITY_MS, shieldActive: false });
  assert.equal(result.outcome, 'hit');
  assert.equal(isInvulnerable(result.state, 1000), true);
  assert.equal(isInvulnerable(result.state, 1000 + INVULNERABILITY_MS - 1), true);
  assert.equal(isInvulnerable(result.state, 1000 + INVULNERABILITY_MS), false);
  assert.equal(applyDamage(result.state, 2000, { invulnerabilityMs: INVULNERABILITY_MS, shieldActive: false }).outcome, 'ignored');
  assert.equal(applyDamage(result.state, 3000, { invulnerabilityMs: INVULNERABILITY_MS, shieldActive: false }).outcome, 'hit');
});

test('shield absorbs a hit without health loss but still grants invulnerability', () => {
  const state = createPlayerHealth(3);
  const result = applyDamage(state, 500, { invulnerabilityMs: INVULNERABILITY_MS, shieldActive: true });
  assert.equal(result.outcome, 'shield' as DamageOutcome);
  assert.equal(result.state.health, 3);
  assert.equal(result.state.dead, false);
  assert.equal(isInvulnerable(result.state, 600), true);
});

test('double-jump permission: only Farero may jump twice, and only after leaving the ground', () => {
  assert.equal(maxJumpsFor(getCharacterStats('vega')), 1);
  assert.equal(maxJumpsFor(getCharacterStats('torvo')), 1);
  assert.equal(maxJumpsFor(getCharacterStats('farero')), 2);

  assert.equal(canJump({ grounded: true, jumpsUsed: 0, doubleJump: false, now: 100, lastGroundedAt: 100, coyoteMs: 100 }), true);
  assert.equal(canJump({ grounded: false, jumpsUsed: 0, doubleJump: false, now: 150, lastGroundedAt: 100, coyoteMs: 100 }), true);
  assert.equal(canJump({ grounded: false, jumpsUsed: 0, doubleJump: false, now: 201, lastGroundedAt: 100, coyoteMs: 100 }), false);
  assert.equal(canJump({ grounded: false, jumpsUsed: 1, doubleJump: false, now: 150, lastGroundedAt: 100, coyoteMs: 100 }), false);
  assert.equal(canJump({ grounded: false, jumpsUsed: 1, doubleJump: true, now: 900, lastGroundedAt: 100, coyoteMs: 100 }), true);
  assert.equal(canJump({ grounded: false, jumpsUsed: 2, doubleJump: true, now: 900, lastGroundedAt: 100, coyoteMs: 100 }), false);
  assert.equal(resetJumpsOnLanding(), 0);
});

test('computeFireDirection covers facing, up, down and diagonals, and down only airborne or ducking', () => {
  const base = { left: false, right: false, up: false, down: false, shoot: true, facing: 1 as const, grounded: true, ducking: false };
  assert.deepEqual(computeFireDirection(base), { x: 1, y: 0 });
  assert.deepEqual(computeFireDirection({ ...base, facing: -1 }), { x: -1, y: 0 });
  assert.deepEqual(computeFireDirection({ ...base, shoot: false }), null);
  assert.deepEqual(computeFireDirection({ ...base, up: true }), { x: 0, y: -1 });
  assert.deepEqual(computeFireDirection({ ...base, up: true, left: true }), { x: -1, y: -1 });
  assert.deepEqual(computeFireDirection({ ...base, up: true, right: true }), { x: 1, y: -1 });
  // Down on the ground while standing falls back to facing, not down.
  assert.deepEqual(computeFireDirection({ ...base, down: true }), { x: 1, y: 0 });
  // Down while airborne or ducking fires down (and diagonally when moving).
  assert.deepEqual(computeFireDirection({ ...base, down: true, grounded: false }), { x: 0, y: 1 });
  assert.deepEqual(computeFireDirection({ ...base, down: true, grounded: false, left: true }), { x: -1, y: 1 });
  assert.deepEqual(computeFireDirection({ ...base, down: true, ducking: true }), { x: 0, y: 1 });
});

test('selectPose picks hurt/dead first, then shoot, duck, jump/fall and the run cycle', () => {
  assert.equal(selectPose({ grounded: true, vy: 0, moving: false, shooting: false, hurt: false, dead: false, ducking: false, runFrame: 0 }), 'idle');
  assert.equal(selectPose({ grounded: true, vy: 0, moving: true, shooting: false, hurt: false, dead: false, ducking: false, runFrame: 0 }), 'run1');
  assert.equal(selectPose({ grounded: true, vy: 0, moving: true, shooting: false, hurt: false, dead: false, ducking: false, runFrame: 1 }), 'run2');
  assert.equal(selectPose({ grounded: false, vy: -200, moving: false, shooting: false, hurt: false, dead: false, ducking: false, runFrame: 0 }), 'jump');
  assert.equal(selectPose({ grounded: false, vy: 200, moving: false, shooting: false, hurt: false, dead: false, ducking: false, runFrame: 0 }), 'fall');
  assert.equal(selectPose({ grounded: true, vy: 0, moving: true, shooting: true, hurt: false, dead: false, ducking: false, runFrame: 0 }), 'shoot');
  assert.equal(selectPose({ grounded: true, vy: 0, moving: false, shooting: false, hurt: true, dead: false, ducking: false, runFrame: 0 }), 'hurt');
  assert.equal(selectPose({ grounded: true, vy: 0, moving: false, shooting: false, hurt: false, dead: true, ducking: false, runFrame: 0 }), 'dead');
  assert.equal(selectPose({ grounded: true, vy: 0, moving: true, shooting: false, hurt: false, dead: false, ducking: true, runFrame: 0 }), 'idle');
});

test('checkpoint validity and falling below the world', () => {
  assert.equal(isCheckpointValid({ level: 1, x: 500, y: 600, score: 10, lives: 3, weaponId: 'conventional' }), true);
  assert.equal(isCheckpointValid({ level: 0, x: 500, y: 600, score: 10, lives: 3, weaponId: 'conventional' }), false);
  assert.equal(isCheckpointValid({ level: 1, x: Number.NaN, y: 600, score: 10, lives: 3, weaponId: 'conventional' }), false);
  assert.equal(isCheckpointValid({ level: 1, x: 500, y: 600, score: -1, lives: 3, weaponId: 'conventional' }), false);
  assert.equal(isCheckpointValid({ level: 1, x: 500, y: 600, score: 10, lives: -1, weaponId: 'conventional' }), false);
  assert.equal(isCheckpointValid({ level: 1, x: 500, y: 600, score: 10, lives: 3, weaponId: 'plasma' }), false);
  assert.equal(fellBelowWorld(720 + 80, 720), true);
  assert.equal(fellBelowWorld(720 + 79, 720), false);
});
