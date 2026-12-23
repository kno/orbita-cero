// Phaser audio manager for Órbita Cero (T11 / S8).
// Singleton wrapping Phaser's WebAudio sound manager: retro music (level /
// boss / victory loops), the 9 generated SFX, and a global M-key mute
// persisted via audioLogic. Usable from any scene — no dedicated scene is
// required. Pure decisions (mapping, volumes, mute state, track choice)
// live in ./audioLogic.ts; this class only talks to Phaser.

import Phaser from 'phaser';
import {
  AUDIO_ASSETS,
  MUSIC_TRACKS,
  createMuteController,
  defaultMuteStorage,
  getMusicVolume,
  getSfxVolume,
  resolveSfxKey,
  type MuteChangeListener,
  type MusicTrack,
} from './audioLogic.ts';

/** Root directory of generated assets (mirrors BaseScene's constant). */
const GENERATED_ASSETS_DIR = 'assets/generated/';

/** Crossfade ramp duration in ms (volume tween, no hard cut). */
const FADE_MS = 250;

let sharedAudioManager: AudioManager | null = null;

/** The process-wide AudioManager, created lazily on first use. */
export function getSharedAudioManager(): AudioManager {
  if (!sharedAudioManager) {
    sharedAudioManager = new AudioManager();
  }
  return sharedAudioManager;
}

export class AudioManager {
  private readonly muteController = createMuteController(defaultMuteStorage());
  private scene: Phaser.Scene | null = null;
  private currentMusic: Phaser.Sound.BaseSound | null = null;
  private currentTrack: MusicTrack | null = null;

  constructor() {
    this.muteController.onChange((muted) => this.applyMute(muted));
  }

  /**
   * Bind to a scene: capture its sound manager, restore the persisted mute
   * state and register the global M-key mute toggle. Idempotent for the
   * same scene; rebinding detaches the key handler from the previous scene.
   */
  init(scene: Phaser.Scene): void {
    if (this.scene === scene) return;
    this.detachKeyboard();
    this.scene = scene;
    this.applyMute(this.muteController.isMuted());
    scene.input.keyboard?.on('keydown-M', this.handleMuteKey);
  }

  /**
   * Queue all 12 generated audio files via the Phaser loader. Call from
   * preload(); already-cached keys are skipped, so repeat calls are safe.
   */
  loadAll(scene: Phaser.Scene): void {
    for (const asset of AUDIO_ASSETS) {
      if (scene.cache.audio.exists(asset.key)) continue;
      scene.load.audio(asset.key, `${GENERATED_ASSETS_DIR}${asset.file}`);
    }
  }

  /**
   * Play a music track (loops by default). Switching tracks ramps the old
   * track's volume down and the new one up instead of cutting. Replaying
   * the already-playing track is a no-op. Missing/unloaded tracks warn in
   * dev only and never throw.
   */
  playMusic(track: MusicTrack, options: { loop?: boolean } = {}): void {
    const scene = this.scene;
    if (!scene) {
      this.warnDev(`AudioManager.playMusic('${track}') before init()`);
      return;
    }
    const key = MUSIC_TRACKS[track];
    if (!scene.cache.audio.exists(key)) {
      this.warnDev(`Audio not loaded: ${key}`);
      return;
    }
    if (this.currentTrack === track && this.currentMusic?.isPlaying) return;

    const previous = this.currentMusic;
    this.currentMusic = null;
    this.currentTrack = null;
    if (previous) this.fadeAndStop(previous);

    const sound = scene.sound.add(key, { loop: options.loop ?? true, volume: 0 }) as Phaser.Sound.BaseSound;
    sound.play();
    this.currentMusic = sound;
    this.currentTrack = track;
    scene.tweens.add({ targets: sound, volume: getMusicVolume(track), duration: FADE_MS });
  }

  /** Stop the current music track, ramping its volume down first. */
  stopMusic(): void {
    if (!this.currentMusic) {
      this.currentTrack = null;
      return;
    }
    const current = this.currentMusic;
    this.currentMusic = null;
    this.currentTrack = null;
    this.fadeAndStop(current);
  }

  /**
   * Play a sound effect by semantic name (`'shoot'`, `'jump'`, ...) or by
   * generated asset key (`'sfx-shoot'`). Unknown or unloaded keys are a
   * silent no-op (dev-only console.warn) and never throw.
   */
  playSfx(name: string): void {
    const key = resolveSfxKey(name);
    const scene = this.scene;
    if (!key || !scene) {
      this.warnDev(`AudioManager.playSfx('${name}') skipped: ${!key ? 'unknown name' : 'not initialized'}`);
      return;
    }
    if (!scene.cache.audio.exists(key)) {
      this.warnDev(`Audio not loaded: ${key}`);
      return;
    }
    scene.sound.play(key, { volume: getSfxVolume(name) });
  }

  /** Mute or unmute all audio (music + SFX); persists and notifies. */
  setMuted(muted: boolean): void {
    this.muteController.setMuted(muted);
  }

  /** Toggle the global mute; returns the new state. */
  toggleMute(): boolean {
    return this.muteController.toggle();
  }

  /** Current mute state (restored from localStorage on construction). */
  isMuted(): boolean {
    return this.muteController.isMuted();
  }

  /**
   * Subscribe to mute changes. The listener is invoked immediately with
   * the current state, then on every actual change. Returns unsubscribe.
   */
  onMuteChange(listener: MuteChangeListener): () => void {
    listener(this.muteController.isMuted());
    return this.muteController.onChange(listener);
  }

  /** Stop music, detach the M-key handler and clear the singleton. */
  destroy(): void {
    this.detachKeyboard();
    if (this.currentMusic) {
      try {
        this.currentMusic.stop();
      } catch {
        // Sound may already be destroyed; nothing to clean up.
      }
      this.currentMusic = null;
    }
    this.currentTrack = null;
    this.scene = null;
    if (sharedAudioManager === this) sharedAudioManager = null;
  }

  private readonly handleMuteKey = (): void => {
    this.toggleMute();
  };

  private detachKeyboard(): void {
    this.scene?.input.keyboard?.off('keydown-M', this.handleMuteKey);
  }

  /** Single choke point for muting: global flag + pause/resume all sounds. */
  private applyMute(muted: boolean): void {
    const sound = this.scene?.sound;
    if (!sound) return;
    try {
      sound.mute = muted;
      if (muted) sound.pauseAll();
      else sound.resumeAll();
    } catch {
      // Sound manager may be torn down between scenes; the flag survives
      // and is re-applied by the next init().
    }
  }

  /** Ramp a sound down, then stop it; stops immediately without a scene. */
  private fadeAndStop(sound: Phaser.Sound.BaseSound): void {
    if (!this.scene) {
      sound.stop();
      return;
    }
    this.scene.tweens.add({
      targets: sound,
      volume: 0,
      duration: FADE_MS,
      onComplete: () => {
        if (this.currentMusic !== sound) sound.stop();
      },
    });
  }

  /** Dev-only diagnostic: silent in production builds. */
  private warnDev(message: string): void {
    try {
      // SAFETY: `import.meta.env` is a Vite-injected field absent from the
      // default ImportMeta type; the runtime value is only ever read as an
      // optional DEV flag and never written.
      const env = (import.meta as unknown as { env?: { DEV?: boolean } }).env;
      if (env?.DEV) console.warn(`[Órbita Cero audio] ${message}`);
    } catch {
      // import.meta unavailable in some runtimes; stay silent.
    }
  }
}
