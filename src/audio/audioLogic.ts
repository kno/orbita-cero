// Pure, Phaser-free audio logic for Órbita Cero (T11 / S8).
// No Phaser imports and no direct DOM access: storage is injected, so this
// module can be unit-tested with `node --test` (Node 26 native
// type-stripping). AudioManager (./AudioManager.ts) wraps these helpers
// with Phaser's WebAudio sound manager.

/** Minimal storage surface (localStorage-compatible). Injected for tests. */
export interface MuteStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** localStorage key for the persisted mute flag. */
export const MUTE_STORAGE_KEY = 'orbita-cero-muted';

/** Semantic music tracks; asset keys live in MUSIC_TRACKS. */
export type MusicTrack = 'level' | 'boss' | 'victory';

/** Context for track selection: victory outranks boss, boss outranks level. */
export interface MusicContext {
  /** True while the player is in a boss arena. */
  inBossArena?: boolean;
  /** True once the final level has been beaten. */
  victory?: boolean;
}

/** Semantic track -> generated audio asset key (see assets/manifest.json). */
export const MUSIC_TRACKS: Readonly<Record<MusicTrack, string>> = {
  level: 'music-main',
  boss: 'music-boss',
  victory: 'music-victory',
} as const;

/** True when `value` is one of the semantic music tracks. */
export function isMusicTrack(value: unknown): value is MusicTrack {
  return value === 'level' || value === 'boss' || value === 'victory';
}

/** Pick the music track for a context: victory > boss > level. */
export function selectMusicTrack(context: MusicContext = {}): MusicTrack {
  if (context.victory) return 'victory';
  if (context.inBossArena) return 'boss';
  return 'level';
}

/** Semantic sound-effect names understood by playSfx / AudioManager. */
export type SfxName =
  | 'shoot'
  | 'explosion'
  | 'jump'
  | 'hurt'
  | 'death'
  | 'powerup'
  | 'checkpoint'
  | 'gameover'
  | 'victory';

/** All semantic SFX names, in manifest order. */
export const SFX_NAMES: readonly SfxName[] = [
  'shoot',
  'explosion',
  'jump',
  'hurt',
  'death',
  'powerup',
  'checkpoint',
  'gameover',
  'victory',
] as const;

/** Semantic SFX name -> generated audio asset key (see assets/manifest.json). */
export const SFX_KEY_BY_NAME: Readonly<Record<SfxName, string>> = {
  shoot: 'sfx-shoot',
  explosion: 'sfx-explosion',
  jump: 'sfx-jump',
  hurt: 'sfx-hurt',
  death: 'sfx-death',
  powerup: 'sfx-powerup',
  checkpoint: 'sfx-checkpoint',
  gameover: 'sfx-gameover',
  victory: 'sfx-victory',
} as const;

const SFX_KEY_SET: ReadonlySet<string> = new Set(Object.values(SFX_KEY_BY_NAME));

/** Legacy aliases kept for existing callers (Player used `sfx-damage`). */
const SFX_ALIASES: Readonly<Record<string, string>> = {
  damage: 'sfx-hurt',
  'sfx-damage': 'sfx-hurt',
};

/**
 * Resolve a semantic name (`'shoot'`), a generated asset key (`'sfx-shoot'`)
 * or a legacy alias (`'damage'`) to the generated asset key, or null when
 * the input is unknown. Playback is a silent no-op for null.
 */
export function resolveSfxKey(name: string): string | null {
  if (typeof name !== 'string' || name.length === 0) return null;
  const alias = SFX_ALIASES[name];
  if (alias) return alias;
  if (SFX_KEY_SET.has(name)) return name;
  if (name in SFX_KEY_BY_NAME) return SFX_KEY_BY_NAME[name as SfxName];
  return null;
}

/** Default music volume (0..1). */
export const MUSIC_VOLUME = 0.5;
/** Default SFX volume (0..1). */
export const SFX_VOLUME = 0.8;

/** Per-SFX volume: shoot is quieter so rapid fire does not clip. */
export const SFX_VOLUMES: Readonly<Record<SfxName, number>> = {
  shoot: 0.5,
  explosion: 0.8,
  jump: 0.8,
  hurt: 0.8,
  death: 0.8,
  powerup: 0.8,
  checkpoint: 0.8,
  gameover: 0.8,
  victory: 0.8,
} as const;

/** Music volume for a track (currently uniform). */
export function getMusicVolume(track: MusicTrack): number {
  void track;
  return MUSIC_VOLUME;
}

/**
 * Volume for a semantic name or asset key; unknown inputs fall back to
 * the default SFX volume instead of failing.
 */
export function getSfxVolume(name: string): number {
  const resolved = resolveSfxKey(name);
  if (!resolved) return SFX_VOLUME;
  for (const sfxName of SFX_NAMES) {
    if (SFX_KEY_BY_NAME[sfxName] === resolved) return SFX_VOLUMES[sfxName];
  }
  return SFX_VOLUME;
}

/** One generated audio file, loadable via `scene.load.audio(key, file)`. */
export interface AudioAsset {
  /** Generated asset key, e.g. `music-main`. */
  key: string;
  /** Filename under `assets/generated/`, e.g. `music-main.mp3`. */
  file: string;
}

/** All 12 generated audio files (3 music + 9 SFX), in manifest order. */
export const AUDIO_ASSETS: readonly AudioAsset[] = [
  { key: 'music-main', file: 'music-main.mp3' },
  { key: 'music-boss', file: 'music-boss.mp3' },
  { key: 'music-victory', file: 'music-victory.mp3' },
  { key: 'sfx-shoot', file: 'sfx-shoot.mp3' },
  { key: 'sfx-explosion', file: 'sfx-explosion.mp3' },
  { key: 'sfx-jump', file: 'sfx-jump.mp3' },
  { key: 'sfx-hurt', file: 'sfx-hurt.mp3' },
  { key: 'sfx-death', file: 'sfx-death.mp3' },
  { key: 'sfx-powerup', file: 'sfx-powerup.mp3' },
  { key: 'sfx-checkpoint', file: 'sfx-checkpoint.mp3' },
  { key: 'sfx-gameover', file: 'sfx-gameover.mp3' },
  { key: 'sfx-victory', file: 'sfx-victory.mp3' },
] as const;

/** Read the persisted mute flag; missing storage / garbage reads as unmuted. */
export function loadMuted(storage: MuteStorage | null | undefined): boolean {
  if (!storage) return false;
  try {
    const value = storage.getItem(MUTE_STORAGE_KEY);
    return value === '1' || value === 'true';
  } catch {
    return false;
  }
}

/** Persist the mute flag as `'1'` / `'0'`; missing storage is a no-op. */
export function saveMuted(storage: MuteStorage | null | undefined, muted: boolean): void {
  if (!storage) return;
  try {
    storage.setItem(MUTE_STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // Storage may be unavailable (private mode); mute still applies in memory.
  }
}

/** Pure toggle of a mute flag. */
export function toggleMuted(muted: boolean): boolean {
  return !muted;
}

/** Listener notified with the new mute state on actual changes only. */
export type MuteChangeListener = (muted: boolean) => void;

/**
 * Mute state machine: holds the current flag, restores it from injected
 * storage on construction, persists every change, and notifies subscribers
 * only when the state actually flips.
 */
export class MuteController {
  private readonly storage: MuteStorage | null;
  private muted: boolean;
  private readonly listeners = new Set<MuteChangeListener>();

  constructor(storage: MuteStorage | null | undefined) {
    this.storage = storage ?? null;
    this.muted = loadMuted(this.storage);
  }

  /** Current mute state. */
  isMuted(): boolean {
    return this.muted;
  }

  /** Set the mute state; persists and notifies only on a real change. */
  setMuted(muted: boolean): void {
    if (muted === this.muted) return;
    this.muted = muted;
    saveMuted(this.storage, muted);
    for (const listener of [...this.listeners]) listener(muted);
  }

  /** Flip the mute state; returns the new state. */
  toggle(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /** Subscribe to mute changes; returns an unsubscribe function. */
  onChange(listener: MuteChangeListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

/** Create a MuteController over injected storage (null = in-memory only). */
export function createMuteController(storage?: MuteStorage | null): MuteController {
  return new MuteController(storage ?? null);
}

/** `localStorage` when the host provides it, otherwise null (no DOM crash). */
export function defaultMuteStorage(): MuteStorage | null {
  try {
    const candidate = (globalThis as { localStorage?: MuteStorage }).localStorage;
    return candidate ?? null;
  } catch {
    return null;
  }
}
