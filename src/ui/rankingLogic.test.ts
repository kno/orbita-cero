import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  RANKING_STORAGE_KEY,
  MAX_RANKING_ENTRIES,
  addScore,
  addRankingScore,
  isValidInitials,
  loadRanking,
  normalizeInitials,
  saveRanking,
  sortRanking,
  validateEntry,
  type KeyValueStorage,
  type RankingEntry,
} from './rankingLogic.ts';

function memoryStorage(): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem(key: string) {
      return data.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      data.set(key, value);
    },
  };
}

function entry(overrides: Partial<RankingEntry> = {}): RankingEntry {
  return {
    initials: 'AAA',
    characterId: 'vega',
    score: 100,
    level: 1,
    date: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

test('isValidInitials accepts exactly three uppercase A-Z letters', () => {
  assert.equal(isValidInitials('AAA'), true);
  assert.equal(isValidInitials('XYZ'), true);
  assert.equal(isValidInitials('AB'), false);
  assert.equal(isValidInitials('ABCD'), false);
  assert.equal(isValidInitials('AB1'), false);
  assert.equal(isValidInitials('abc'), false);
  assert.equal(isValidInitials('A B'), false);
  assert.equal(isValidInitials(''), false);
});

test('normalizeInitials trims and uppercases, returning null when invalid', () => {
  assert.equal(normalizeInitials(' abc '), 'ABC');
  assert.equal(normalizeInitials('AB'), null);
  assert.equal(normalizeInitials('A1B'), null);
  assert.equal(normalizeInitials(42 as unknown as string), null);
});

test('addScore appends, sorts descending and does not dedupe identical entries', () => {
  const result = addScore([], entry({ initials: 'AAA', score: 100 }));
  assert.equal(result.length, 1);
  const second = addScore(result, entry({ initials: 'BBB', score: 200 }));
  assert.deepEqual(second.map((e) => e.score), [200, 100]);
  const duplicate = addScore(second, entry({ initials: 'BBB', score: 200 }));
  assert.equal(duplicate.length, 3);
  assert.deepEqual(duplicate.map((e) => e.score), [200, 200, 100]);
});

test('addScore caps the ranking at 10 entries keeping the highest scores', () => {
  let entries: RankingEntry[] = [];
  for (let score = 1; score <= 12; score += 1) {
    entries = addScore(entries, entry({ initials: 'AAA', score }));
  }
  assert.equal(entries.length, MAX_RANKING_ENTRIES);
  assert.equal(entries[0]?.score, 12);
  assert.equal(entries[MAX_RANKING_ENTRIES - 1]?.score, 3);
});

test('addScore rejects invalid initials, scores and levels without mutating the list', () => {
  const before = [entry({ score: 50 })];
  assert.deepEqual(addScore(before, entry({ initials: 'AB' })), before);
  assert.deepEqual(addScore(before, entry({ initials: 'A1C' })), before);
  assert.deepEqual(addScore(before, entry({ score: -1 })), before);
  assert.deepEqual(addScore(before, entry({ score: Number.NaN })), before);
  assert.deepEqual(addScore(before, entry({ level: 0 })), before);
  assert.deepEqual(addScore(before, entry({ level: 11 })), before);
  assert.equal(before.length, 1);
});

test('sortRanking sorts descending stably and does not mutate the input', () => {
  const input = [entry({ initials: 'AAA', score: 10 }), entry({ initials: 'BBB', score: 30 }), entry({ initials: 'CCC', score: 30 })];
  const sorted = sortRanking(input);
  assert.deepEqual(sorted.map((e) => e.initials), ['BBB', 'CCC', 'AAA']);
  assert.deepEqual(input.map((e) => e.initials), ['AAA', 'BBB', 'CCC']);
});

test('validateEntry requires all fields with valid ranges', () => {
  assert.equal(validateEntry(entry()), true);
  assert.equal(validateEntry(entry({ characterId: '' })), false);
  assert.equal(validateEntry(entry({ date: '' })), false);
  assert.equal(validateEntry(entry({ score: 1.5 })), true);
  assert.equal(validateEntry(null), false);
});

test('storage load/save round-trips through injected storage under the ranking key', () => {
  const storage = memoryStorage();
  assert.deepEqual(loadRanking(storage), []);
  const saved = saveRanking(storage, [entry({ score: 20 }), entry({ initials: 'ZZZ', score: 30 })]);
  assert.deepEqual(saved.map((e) => e.score), [30, 20]);
  assert.ok(storage.data.has(RANKING_STORAGE_KEY));
  assert.deepEqual(loadRanking(storage), saved);
});

test('addRankingScore loads, appends, sorts and persists via injected storage', () => {
  const storage = memoryStorage();
  addRankingScore(storage, entry({ initials: 'LOW', score: 10 }));
  const result = addRankingScore(storage, entry({ initials: 'TOP', score: 999 }));
  assert.deepEqual(result.map((e) => e.initials), ['TOP', 'LOW']);
  assert.deepEqual(loadRanking(storage).map((e) => e.initials), ['TOP', 'LOW']);
});

test('loadRanking tolerates corrupt JSON and filters invalid stored entries', () => {
  const storage = memoryStorage();
  storage.setItem(RANKING_STORAGE_KEY, '{corrupt');
  assert.deepEqual(loadRanking(storage), []);
  storage.setItem(RANKING_STORAGE_KEY, JSON.stringify([entry(), { initials: 'XX' }, entry({ initials: 'OKK', score: 5 })]));
  assert.deepEqual(loadRanking(storage).map((e) => e.initials), ['AAA', 'OKK']);
});
