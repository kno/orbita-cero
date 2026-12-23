import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AUDIO_ASSETS,
  MUTE_STORAGE_KEY,
  MUSIC_TRACKS,
  MUSIC_VOLUME,
  SFX_KEY_BY_NAME,
  SFX_NAMES,
  SFX_VOLUME,
  SFX_VOLUMES,
  createMuteController,
  getMusicVolume,
  getSfxVolume,
  isMusicTrack,
  loadMuted,
  resolveSfxKey,
  saveMuted,
  selectMusicTrack,
  toggleMuted,
  type MuteStorage,
} from './audioLogic.ts';

function makeMemoryStorage(initial: Record<string, string> = {}): MuteStorage & { data: Map<string, string> } {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    data,
    getItem(key: string): string | null {
      return data.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      data.set(key, value);
    },
  };
}

test('mute controller starts unmuted and toggles with persistence round-trip', () => {
  const storage = makeMemoryStorage();
  const controller = createMuteController(storage);
  assert.equal(controller.isMuted(), false);

  assert.equal(controller.toggle(), true);
  assert.equal(controller.isMuted(), true);
  assert.equal(storage.getItem(MUTE_STORAGE_KEY), '1');

  // A fresh controller over the same storage restores the persisted state.
  assert.equal(createMuteController(storage).isMuted(), true);

  assert.equal(controller.toggle(), false);
  assert.equal(storage.getItem(MUTE_STORAGE_KEY), '0');
  assert.equal(createMuteController(storage).isMuted(), false);
});

test('mute controller setMuted persists and only notifies on actual changes', () => {
  const storage = makeMemoryStorage();
  const controller = createMuteController(storage);
  const seen: boolean[] = [];
  const unsubscribe = controller.onChange((muted) => seen.push(muted));

  controller.setMuted(false);
  assert.deepEqual(seen, []);
  controller.setMuted(true);
  controller.setMuted(true);
  assert.deepEqual(seen, [true]);
  assert.equal(storage.getItem(MUTE_STORAGE_KEY), '1');

  unsubscribe();
  controller.setMuted(false);
  assert.deepEqual(seen, [true]);
});

test('mute helpers tolerate missing storage and garbage values', () => {
  assert.equal(loadMuted(null), false);
  assert.equal(loadMuted(undefined), false);
  assert.equal(loadMuted(makeMemoryStorage({ [MUTE_STORAGE_KEY]: '1' })), true);
  assert.equal(loadMuted(makeMemoryStorage({ [MUTE_STORAGE_KEY]: 'true' })), true);
  assert.equal(loadMuted(makeMemoryStorage({ [MUTE_STORAGE_KEY]: 'banana' })), false);
  assert.equal(loadMuted(makeMemoryStorage()), false);
  assert.doesNotThrow(() => saveMuted(null, true));
  assert.doesNotThrow(() => saveMuted(undefined, false));
  assert.equal(toggleMuted(false), true);
  assert.equal(toggleMuted(true), false);
  assert.equal(createMuteController(null).toggle(), true);
});

test('track selection: level by default, boss in arena, victory wins over boss', () => {
  assert.equal(selectMusicTrack(), 'level');
  assert.equal(selectMusicTrack({}), 'level');
  assert.equal(selectMusicTrack({ inBossArena: true }), 'boss');
  assert.equal(selectMusicTrack({ inBossArena: false }), 'level');
  assert.equal(selectMusicTrack({ victory: true }), 'victory');
  assert.equal(selectMusicTrack({ victory: true, inBossArena: true }), 'victory');
  assert.deepEqual(MUSIC_TRACKS, {
    level: 'music-main',
    boss: 'music-boss',
    victory: 'music-victory',
  });
  assert.equal(isMusicTrack('level'), true);
  assert.equal(isMusicTrack('boss'), true);
  assert.equal(isMusicTrack('victory'), true);
  assert.equal(isMusicTrack('music-main'), false);
  assert.equal(isMusicTrack(''), false);
});

test('SFX mapping covers all 9 generated sounds and accepts asset keys / aliases', () => {
  assert.equal(SFX_NAMES.length, 9);
  assert.deepEqual([...SFX_NAMES].sort(), [
    'checkpoint',
    'death',
    'explosion',
    'gameover',
    'hurt',
    'jump',
    'powerup',
    'shoot',
    'victory',
  ]);
  const expected: Record<string, string> = {
    shoot: 'sfx-shoot',
    explosion: 'sfx-explosion',
    jump: 'sfx-jump',
    hurt: 'sfx-hurt',
    death: 'sfx-death',
    powerup: 'sfx-powerup',
    checkpoint: 'sfx-checkpoint',
    gameover: 'sfx-gameover',
    victory: 'sfx-victory',
  };
  for (const name of SFX_NAMES) {
    assert.equal(resolveSfxKey(name), expected[name], name);
    assert.equal(SFX_KEY_BY_NAME[name], expected[name], name);
    // Asset keys pass through unchanged (existing callers use them).
    assert.equal(resolveSfxKey(expected[name]!), expected[name], name);
  }
  assert.equal(new Set(Object.values(SFX_KEY_BY_NAME)).size, 9);
  // Legacy / semantic aliases used by existing callers.
  assert.equal(resolveSfxKey('damage'), 'sfx-hurt');
  assert.equal(resolveSfxKey('sfx-damage'), 'sfx-hurt');
  assert.equal(resolveSfxKey('unknown'), null);
  assert.equal(resolveSfxKey(''), null);
});

test('volume table: music 0.5, sfx 0.8, shoot quieter, every entry in 0..1', () => {
  assert.equal(MUSIC_VOLUME, 0.5);
  assert.equal(SFX_VOLUME, 0.8);
  for (const track of ['level', 'boss', 'victory'] as const) {
    assert.equal(getMusicVolume(track), 0.5);
  }
  assert.equal(Object.keys(SFX_VOLUMES).length, 9);
  for (const name of SFX_NAMES) {
    const volume = SFX_VOLUMES[name];
    assert.ok(volume >= 0 && volume <= 1, `${name} volume ${volume} out of range`);
    assert.equal(getSfxVolume(name), volume, name);
    assert.equal(getSfxVolume(SFX_KEY_BY_NAME[name]), volume, name);
  }
  assert.equal(SFX_VOLUMES.shoot, 0.5);
  assert.ok(SFX_VOLUMES.shoot < SFX_VOLUME);
  assert.equal(getSfxVolume('unknown'), SFX_VOLUME);
});

test('audio asset list has exactly the 12 generated files (3 music + 9 sfx)', () => {
  assert.equal(AUDIO_ASSETS.length, 12);
  assert.equal(new Set(AUDIO_ASSETS.map((asset) => asset.key)).size, 12);
  assert.deepEqual(
    AUDIO_ASSETS.filter((asset) => asset.key.startsWith('music-')).map((asset) => asset.key).sort(),
    ['music-boss', 'music-main', 'music-victory'],
  );
  assert.equal(AUDIO_ASSETS.filter((asset) => asset.key.startsWith('sfx-')).length, 9);
  for (const asset of AUDIO_ASSETS) {
    assert.equal(asset.file, `${asset.key}.mp3`, asset.key);
  }
});
