import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const manifestPath = resolve(root, 'assets', 'manifest.json');

const CATEGORIES = new Set([
  'characters', 'backgrounds', 'enemies', 'bosses', 'weapons',
  'powerups', 'ui', 'music', 'sfx',
]);
const KINDS = new Set(['image', 'audio']);
const STATUSES = new Set(['pending', 'done', 'failed']);
const IMAGE_EXT = /\.(?:jpg|jpeg|png)$/i;
const AUDIO_EXT = /\.(?:mp3|wav|ogg)$/i;

function loadManifest() {
  assert.ok(existsSync(manifestPath), `manifest not found at ${manifestPath}`);
  const parsed = JSON.parse(readFileSync(manifestPath, 'utf8'));
  assert.ok(Array.isArray(parsed.assets), 'manifest must have an assets array');
  assert.ok(parsed.assets.length > 0, 'assets array must not be empty');
  return parsed;
}

test('manifest has unique ids, valid kinds/categories/statuses', () => {
  const { assets } = loadManifest();
  const ids = new Set();
  for (const asset of assets) {
    assert.equal(typeof asset.id, 'string');
    assert.match(asset.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, `bad id: ${asset.id}`);
    assert.ok(!ids.has(asset.id), `duplicate id: ${asset.id}`);
    ids.add(asset.id);
    assert.ok(KINDS.has(asset.kind), `${asset.id}: bad kind ${asset.kind}`);
    assert.ok(CATEGORIES.has(asset.category), `${asset.id}: bad category ${asset.category}`);
    assert.ok(STATUSES.has(asset.status), `${asset.id}: bad status ${asset.status}`);
    assert.equal(typeof asset.model, 'string');
    assert.ok(asset.model.length > 0, `${asset.id}: model must be non-empty`);
    if (asset.fallbackModels !== undefined) {
      assert.ok(Array.isArray(asset.fallbackModels), `${asset.id}: fallbackModels must be an array`);
      for (const model of asset.fallbackModels) {
        assert.equal(typeof model, 'string');
        assert.ok(model.length > 0, `${asset.id}: fallback model must be non-empty`);
      }
    }
  }
});

test('filenames are unique, bare basenames under assets/generated/, extension matches kind', () => {
  const { assets } = loadManifest();
  const files = new Set();
  for (const asset of assets) {
    assert.equal(typeof asset.file, 'string');
    assert.ok(!asset.file.includes('/') && !asset.file.includes('\\'), `${asset.id}: file must be a bare filename, got ${asset.file}`);
    assert.ok(!asset.file.includes('..'), `${asset.id}: file must not contain ..`);
    assert.match(asset.file, /^[a-z0-9][a-z0-9._-]*\.[a-z0-9]+$/, `bad filename: ${asset.file}`);
    assert.ok(!files.has(asset.file), `duplicate file: ${asset.file}`);
    files.add(asset.file);
    if (asset.kind === 'image') {
      assert.ok(IMAGE_EXT.test(asset.file), `${asset.id}: image file must have an image extension`);
    } else {
      assert.ok(AUDIO_EXT.test(asset.file), `${asset.id}: audio file must have an audio extension`);
    }
  }
});

test('every prompt is non-empty and longer than 20 characters', () => {
  const { assets } = loadManifest();
  for (const asset of assets) {
    assert.equal(typeof asset.prompt, 'string', `${asset.id}: prompt must be a string`);
    assert.ok(asset.prompt.trim().length > 20, `${asset.id}: prompt too short`);
  }
});

test('image entries have positive width, height and seed; audio entries have a model', () => {
  const { assets } = loadManifest();
  for (const asset of assets) {
    if (asset.kind === 'image') {
      assert.ok(Number.isInteger(asset.width) && asset.width > 0, `${asset.id}: width must be a positive integer`);
      assert.ok(Number.isInteger(asset.height) && asset.height > 0, `${asset.id}: height must be a positive integer`);
      assert.ok(Number.isInteger(asset.seed), `${asset.id}: seed must be an integer`);
    } else {
      assert.equal(typeof asset.model, 'string');
      assert.ok(asset.model.length > 0, `${asset.id}: audio entry must have a model`);
    }
  }
});

test('manifest contains no secret key material', () => {
  const raw = readFileSync(manifestPath, 'utf8');
  assert.ok(!raw.includes('sk_'), 'manifest must not contain an API key');
  assert.ok(!raw.includes('pollinations.txt'), 'manifest must not reference the key file');
});

test('catalog covers the required Orbita Cero asset counts', () => {
  const { assets } = loadManifest();
  const byCategory = (category) => assets.filter((a) => a.category === category);
  const characters = byCategory('characters');
  assert.equal(characters.length, 24, 'expected 24 character poses (3 characters x 8 poses)');
  const poses = ['idle', 'run1', 'run2', 'jump', 'fall', 'shoot', 'hurt', 'dead'];
  for (const name of ['vega', 'torvo', 'farero']) {
    for (const pose of poses) {
      assert.ok(characters.some((a) => a.id === `${name}-${pose}`), `missing character pose ${name}-${pose}`);
    }
  }
  // Locked character design: one seed per character across all its poses.
  for (const name of ['vega', 'torvo', 'farero']) {
    const seeds = new Set(characters.filter((a) => a.id.startsWith(`${name}-`)).map((a) => a.seed));
    assert.equal(seeds.size, 1, `${name} must reuse one seed across all poses`);
  }
  assert.equal(byCategory('backgrounds').length, 10, 'expected 10 backgrounds');
  assert.ok(byCategory('enemies').length >= 8, 'expected at least 8 enemies');
  assert.ok(byCategory('bosses').length >= 10, 'expected at least 10 boss entries (9 + Núcleo in 3 phases)');
  assert.equal(byCategory('weapons').length, 5, 'expected 5 weapons');
  assert.equal(byCategory('powerups').length, 3, 'expected 3 powerups');
  assert.ok(byCategory('ui').length >= 11, 'expected UI logo plus 10 level icons');
  assert.ok(byCategory('music').length >= 3, 'expected at least 3 reusable music loops');
  assert.ok(byCategory('sfx').length >= 9, 'expected at least 9 sfx');
  assert.ok(assets.some((a) => a.id === 'sfx-shoot'), 'missing validation asset sfx-shoot');
  assert.ok(assets.some((a) => a.id === 'music-main'), 'missing validation asset music-main');
  assert.ok(assets.some((a) => a.id === 'vega-idle'), 'missing validation asset vega-idle');
  assert.ok(assets.some((a) => a.id === 'bg-01-jungle'), 'missing validation asset bg-01-jungle');
});
