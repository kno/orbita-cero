// Checkpoint placement / activation for Órbita Cero (T5 / S3). T9 levels
// create markers with createCheckpoint(x, y) and poll checkActivation(player)
// each frame. Touching an inactive marker snapshots GameState into the
// checkpoint (level, position, score, lives, weapon) and shows a brief
// "CHECKPOINT" message; each marker activates only once. The flag is drawn
// procedurally when the generated texture is not loaded (T13 preload).

import Phaser from 'phaser';
import { getSharedGameState, type GameState } from '../core/GameState';
import { isCheckpointValid } from '../entities/characterLogic';

export interface CheckpointMarker {
  image: Phaser.GameObjects.Image;
  x: number;
  y: number;
  activated: boolean;
}

const ACTIVATION_RADIUS = 56;
const FLAG_TEXTURE_KEY = 'checkpoint-flag';

export class CheckpointSystem {
  private readonly scene: Phaser.Scene;
  private readonly gameState: GameState;
  private readonly markers: CheckpointMarker[] = [];

  constructor(scene: Phaser.Scene, gameState: GameState = getSharedGameState()) {
    this.scene = scene;
    this.gameState = gameState;
  }

  /** Place a checkpoint flag at (x, y). Returns the flag image. */
  createCheckpoint(x: number, y: number): Phaser.GameObjects.Image {
    CheckpointSystem.ensureFlagTexture(this.scene);
    const image = this.scene.add.image(x, y, FLAG_TEXTURE_KEY).setDepth(5).setTint(0x8899bb);
    this.markers.push({ image, x, y, activated: false });
    return image;
  }

  /**
   * Activate any unactivated marker near `player` (x/y in world units).
   * Returns true when a checkpoint was recorded on this call.
   */
  checkActivation(player: { x: number; y: number }): boolean {
    let activatedAny = false;
    for (const marker of this.markers) {
      if (marker.activated) continue;
      if (Math.abs(player.x - marker.x) > ACTIVATION_RADIUS || Math.abs(player.y - marker.y) > ACTIVATION_RADIUS) {
        continue;
      }
      marker.activated = true;
      marker.image.clearTint().setTint(0xffd166);
      const checkpoint = {
        level: this.gameState.level,
        x: marker.x,
        y: marker.y,
        score: this.gameState.score,
        lives: this.gameState.lives,
        weaponId: this.gameState.weaponId,
      };
      if (isCheckpointValid(checkpoint)) {
        this.gameState.setCheckpoint(checkpoint);
      }
      activatedAny = true;
      this.showCheckpointMessage(marker);
      if (this.scene.cache.audio.exists('sfx-checkpoint')) {
        this.scene.sound.play('sfx-checkpoint');
      }
    }
    return activatedAny;
  }

  getCheckpoints(): readonly CheckpointMarker[] {
    return this.markers;
  }

  private showCheckpointMessage(marker: CheckpointMarker): void {
    const text = this.scene.add
      .text(marker.x, marker.y - 64, 'CHECKPOINT', {
        fontFamily: 'Arial Black, Arial, sans-serif',
        fontSize: '28px',
        color: '#ffd166',
      })
      .setOrigin(0.5)
      .setDepth(200);
    this.scene.tweens.add({
      targets: text,
      alpha: 0,
      y: text.y - 24,
      duration: 1200,
      onComplete: () => text.destroy(),
    });
  }

  private static ensureFlagTexture(scene: Phaser.Scene): void {
    if (scene.textures.exists(FLAG_TEXTURE_KEY)) return;
    const graphics = scene.make.graphics({}, false);
    // Pole, triangular flag and base, drawn procedurally.
    graphics.fillStyle(0xd8e6ff, 1).fillRect(14, 4, 4, 52);
    graphics.fillStyle(0xffd166, 1).fillTriangle(18, 6, 46, 16, 18, 28);
    graphics.fillStyle(0x8899bb, 1).fillRect(6, 54, 20, 6);
    graphics.generateTexture(FLAG_TEXTURE_KEY, 48, 64);
    graphics.destroy();
  }
}
