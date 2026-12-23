import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KONAMI_SEQUENCE, KonamiTracker, createKonamiTracker, isKonamiKey } from './konamiLogic.ts';

test('KONAMI_SEQUENCE is the classic up-up-down-down-left-right-left-right-B-A', () => {
  assert.deepEqual(KONAMI_SEQUENCE, ['UP', 'UP', 'DOWN', 'DOWN', 'LEFT', 'RIGHT', 'LEFT', 'RIGHT', 'B', 'A']);
});

test('feeding the full sequence completes exactly on the final key', () => {
  const tracker = createKonamiTracker();
  for (const [index, key] of KONAMI_SEQUENCE.entries()) {
    const completed = tracker.feed(key);
    assert.equal(completed, index === KONAMI_SEQUENCE.length - 1, `after ${key} (${index})`);
  }
  assert.equal(tracker.progress, 0, 'progress resets after completion');
});

test('a wrong key resets progress to zero', () => {
  const tracker = new KonamiTracker();
  tracker.feed('UP');
  tracker.feed('UP');
  assert.equal(tracker.progress, 2);
  assert.equal(tracker.feed('LEFT'), false);
  assert.equal(tracker.progress, 0);
});

test('a wrong key equal to the first key restarts the sequence instead of losing it', () => {
  const tracker = new KonamiTracker();
  tracker.feed('UP');
  tracker.feed('UP');
  // Expected DOWN; an extra UP is wrong here but is also the first key.
  assert.equal(tracker.feed('UP'), false);
  assert.equal(tracker.progress, 1);
  // The restarted sequence can still complete.
  for (const key of ['UP', 'DOWN', 'DOWN', 'LEFT', 'RIGHT', 'LEFT', 'RIGHT', 'B', 'A'] as const) {
    assert.equal(tracker.feed(key), key === 'A');
  }
});

test('reset() clears partial progress', () => {
  const tracker = new KonamiTracker();
  tracker.feed('UP');
  tracker.feed('UP');
  tracker.feed('DOWN');
  tracker.reset();
  assert.equal(tracker.progress, 0);
  assert.equal(tracker.feed('A'), false);
});

test('isKonamiKey only accepts the six sequence keys', () => {
  for (const key of ['UP', 'DOWN', 'LEFT', 'RIGHT', 'B', 'A']) {
    assert.equal(isKonamiKey(key), true);
  }
  for (const value of ['up', 'X', '', null, undefined, 1, {}]) {
    assert.equal(isKonamiKey(value), false);
  }
});
