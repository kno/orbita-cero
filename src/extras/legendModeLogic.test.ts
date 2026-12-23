import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LEGEND_DURATION_MS,
  LEGEND_SCORE_MULTIPLIER,
  activateLegendMode,
  createLegendModeState,
  isLegendModeActive,
  isLegendInfiniteAmmo,
  legendModeRemainingMs,
  legendScoreMultiplier,
} from './legendMode.ts';

test('legend mode starts inactive with no remaining time and single score', () => {
  const state = createLegendModeState();
  assert.equal(isLegendModeActive(state, 0), false);
  assert.equal(isLegendModeActive(state, 1000), false);
  assert.equal(legendModeRemainingMs(state, 1000), 0);
  assert.equal(legendScoreMultiplier(state, 1000), 1);
  assert.equal(isLegendInfiniteAmmo(state, 1000), false);
});

test('activation lasts the default 30 seconds from the injected clock', () => {
  const state = createLegendModeState();
  activateLegendMode(state, 10_000);
  assert.equal(state.activeUntil, 10_000 + LEGEND_DURATION_MS);
  assert.equal(isLegendModeActive(state, 10_000), true);
  assert.equal(isLegendModeActive(state, 39_999), true);
  assert.equal(isLegendModeActive(state, 40_000), false);
  assert.equal(isLegendModeActive(state, 41_000), false);
  assert.equal(legendModeRemainingMs(state, 10_000), LEGEND_DURATION_MS);
  assert.equal(legendModeRemainingMs(state, 25_000), 15_000);
  assert.equal(legendModeRemainingMs(state, 40_000), 0);
  assert.equal(legendScoreMultiplier(state, 20_000), LEGEND_SCORE_MULTIPLIER);
  assert.equal(legendScoreMultiplier(state, 40_000), 1);
  assert.equal(isLegendInfiniteAmmo(state, 20_000), true);
});

test('activation accepts a custom duration and re-activation extends from now', () => {
  const state = createLegendModeState();
  activateLegendMode(state, 0, 5_000);
  assert.equal(state.activeUntil, 5_000);
  assert.equal(isLegendModeActive(state, 4_999), true);
  assert.equal(isLegendModeActive(state, 5_000), false);
  activateLegendMode(state, 4_000);
  assert.equal(state.activeUntil, 4_000 + LEGEND_DURATION_MS);
  assert.equal(isLegendModeActive(state, 34_000), false);
});
