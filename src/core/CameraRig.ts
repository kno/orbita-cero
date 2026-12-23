// Camera helper for Órbita Cero (T4 / S3). Wraps a Phaser camera so scenes
// never call raw camera methods: follow with deadzone + lookahead, screen
// shake presets, level-bounds clamping, and reset. GameScene (and later
// level scenes) must go through this rig.

import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/constants';

export interface CameraRigOptions {
  /** Deadzone size in pixels; the camera only moves when the target leaves it. */
  deadzoneWidth?: number;
  deadzoneHeight?: number;
  /** Horizontal lookahead in pixels, applied in the facing direction. */
  lookahead?: number;
  /** Follow smoothing (0-1); lower is smoother. */
  lerp?: number;
}

export class CameraRig {
  private readonly camera: Phaser.Cameras.Scene2D.Camera;
  private readonly lookahead: number;
  private facing: 1 | -1 = 1;

  constructor(
    scene: Phaser.Scene,
    options: CameraRigOptions = {},
  ) {
    this.camera = scene.cameras.main;
    this.lookahead = options.lookahead ?? 80;
    this.camera.setDeadzone(
      options.deadzoneWidth ?? 160,
      options.deadzoneHeight ?? 80,
    );
    this.camera.setLerp(options.lerp ?? 0.1, options.lerp ?? 0.1);
  }

  /** Follow a target (player). Call setFacing() whenever the player turns. */
  attach(target: Phaser.GameObjects.GameObject): void {
    this.camera.startFollow(target, false, 0.1, 0.1);
    this.applyLookahead();
  }

  /** Set lookahead direction: 1 = facing right, -1 = facing left. */
  setFacing(direction: 1 | -1): void {
    this.facing = direction;
    this.applyLookahead();
  }

  /** Clamp the camera so it never shows outside the level rectangle. */
  setLevelBounds(x: number, y: number, width: number, height: number): void {
    this.camera.setBounds(x, y, width, height);
  }

  shake(duration: number, intensity: number): void {
    this.camera.shake(duration, intensity);
  }

  /** Small shake when the player takes damage (S3 invulnerability window). */
  shakeDamage(): void {
    this.camera.shake(180, 0.008);
  }

  /** Bigger shake for explosions. */
  shakeExplosion(): void {
    this.camera.shake(350, 0.02);
  }

  fadeIn(duration = 300): void {
    this.camera.fadeIn(duration, 0, 0, 0);
  }

  fadeOut(duration = 300): void {
    this.camera.fadeOut(duration, 0, 0, 0);
  }

  reset(): void {
    this.camera.stopFollow();
    this.camera.setBounds(0, 0, GAME_WIDTH, GAME_HEIGHT);
    this.camera.setScroll(0, 0);
    this.camera.setZoom(1);
    this.facing = 1;
    this.applyLookahead();
  }

  private applyLookahead(): void {
    this.camera.setFollowOffset(this.facing * this.lookahead, 0);
  }
}
