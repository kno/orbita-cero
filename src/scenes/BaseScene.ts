// Shared scene helpers for Órbita Cero (T4 / S3). Abstract base: not a
// playable scene, so it must NOT be registered in src/main.ts — concrete
// scenes (BootScene, GameScene, later T5/T9/T10 scenes) extend it.

import Phaser from 'phaser';
import { getSharedGameState, type GameState } from '../core/GameState';
import { getSharedAudioManager } from '../audio/AudioManager';

/** Root directory of generated assets (see T2/T3 pipeline, assets/manifest.json). */
export const GENERATED_ASSETS_DIR = 'assets/generated/';

export abstract class BaseScene extends Phaser.Scene {
  /** Load an image from assets/generated/. Call from preload(). */
  protected loadGeneratedTexture(key: string, filename: string): void {
    if (this.textures.exists(key)) {
      return;
    }
    this.load.image(key, `${GENERATED_ASSETS_DIR}${filename}`);
  }

  /** Load an audio file from assets/generated/. Call from preload(). */
  protected loadGeneratedAudio(key: string, filename: string): void {
    if (this.cache.audio.exists(key)) {
      return;
    }
    this.load.audio(key, `${GENERATED_ASSETS_DIR}${filename}`);
  }

  /**
   * Play a sound effect by semantic name (`'shoot'`, `'jump'`, ...) or by
   * generated asset key (`'sfx-shoot'`). Delegates to the shared
   * AudioManager (T11); never throws when the key was not loaded.
   */
  protected playSfx(key: string): void {
    const audioManager = getSharedAudioManager();
    audioManager.init(this);
    audioManager.playSfx(key);
  }

  /** Fade the camera out, then start another scene. */
  protected fadeTransition(sceneKey: string, duration = 300): void {
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.start(sceneKey);
    });
    this.cameras.main.fadeOut(duration, 0, 0, 0);
  }

  /** The process-wide run store shared by player, HUD and audio (T5/T10/T11). */
  protected getGameState(): GameState {
    return getSharedGameState();
  }
}
