// Playable character for Órbita Cero (T5 / S2, S3). Owns the arcade body,
// pose sprite-swap, movement (run / jump / coyote-time / double-jump /
// duck), eight-way shooting through WeaponSystem, the damage and
// invulnerability model, death and checkpoint respawn. All rule math lives
// in ./characterLogic.ts; this class only adapts it to Phaser and
// GameState. Poses are individual 512x512 textures (`<id>-idle`, ...);
// BootScene preloads only `vega-idle`, so a missing pose texture falls
// back to the character's idle texture (then a generated placeholder)
// with a pose tint — full preload wiring is T13.

import Phaser from 'phaser';
import {
  GAME_HEIGHT,
  INVULNERABILITY_MS,
  PHYSICS,
  type WeaponId,
} from '../config/constants';
import { getSharedGameState } from '../core/GameState';
import type { InputManager } from '../core/InputManager';
import type { CameraRig } from '../core/CameraRig';
import { groundCheck } from '../core/Physics';
import { WeaponSystem } from '../weapons/WeaponSystem';
import type { PowerupSystem } from '../weapons/PowerupSystem';
import { getCharacterStats, type CharacterStats } from './CharacterStats';
import {
  applyDamage,
  canJump,
  computeFireDirection,
  createPlayerHealth,
  fellBelowWorld,
  isInvulnerable,
  resetJumpsOnLanding,
  selectPose,
  type PlayerHealthState,
  type Pose,
} from './characterLogic';

export const COYOTE_MS = 100;
const DISPLAY_WIDTH = 48;
const DISPLAY_HEIGHT = 64;
const BODY_WIDTH = 36;
const BODY_HEIGHT_STAND = 56;
const BODY_HEIGHT_DUCK = 36;
const RESPAWN_DELAY_MS = 900;
const HURT_POSE_MS = 200;
const SHOOT_POSE_MS = 140;
const RUN_FRAME_MS = 180;
const FALL_MARGIN = 80;

/** Tint applied when a pose texture is missing and the idle fallback is used. */
const FALLBACK_TINTS: Partial<Record<Pose, number>> = {
  hurt: 0xff6666,
  shoot: 0xffe066,
  jump: 0x88ccff,
  fall: 0x88ccff,
  run1: 0x99ffcc,
  run2: 0x99ffcc,
};

export class Player extends Phaser.Physics.Arcade.Sprite {
  readonly characterId: string;
  readonly stats: CharacterStats;
  private healthState: PlayerHealthState;
  private readonly weaponSystem: WeaponSystem;
  private powerupSystem: PowerupSystem | null = null;
  private inputManager: InputManager | null = null;
  private cameraRig: CameraRig | null = null;
  private spawnPoint: { x: number; y: number };
  private facing: 1 | -1 = 1;
  private jumpsUsed = 0;
  private lastGroundedAt: number | null = null;
  private wasGrounded = false;
  private currentPose: Pose | null = null;
  private lastDucking = false;
  private nextRunFrameAt = 0;
  private runFrame: 0 | 1 = 0;
  private shootingUntil = 0;
  private hurtUntil = 0;
  private respawnScheduled = false;

  constructor(scene: Phaser.Scene, characterId: string, x = 120, y = PHYSICS.DEMO_GROUND_Y - 80) {
    const stats = getCharacterStats(characterId);
    super(scene, x, y, Player.resolveTextureKey(scene, stats.spritePrefix, 'idle'));
    this.characterId = stats.id;
    this.stats = stats;
    this.spawnPoint = { x, y };
    this.healthState = createPlayerHealth(stats.maxHealth);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDisplaySize(DISPLAY_WIDTH, DISPLAY_HEIGHT);
    this.setCollideWorldBounds(true);
    this.setBodySize(BODY_WIDTH, BODY_HEIGHT_STAND, true);
    (this.body as Phaser.Physics.Arcade.Body).setMaxVelocity(PHYSICS.MOVE_SPEED * 1.5, PHYSICS.MAX_FALL_VELOCITY);
    this.weaponSystem = new WeaponSystem(scene, this);
    this.weaponSystem.setWeapon(stats.startingWeapon);
  }

  // Accessors ---------------------------------------------------------------

  get health(): number {
    return this.healthState.health;
  }

  get maxHealth(): number {
    return this.stats.maxHealth;
  }

  get weaponId(): WeaponId {
    return this.weaponSystem.getWeaponId();
  }

  isDead(): boolean {
    return this.healthState.dead;
  }

  isInvulnerable(): boolean {
    return isInvulnerable(this.healthState, this.scene.time.now);
  }

  getWeaponSystem(): WeaponSystem {
    return this.weaponSystem;
  }

  setWeapon(weaponId: WeaponId): void {
    this.weaponSystem.setWeapon(weaponId);
  }

  setInputManager(inputManager: InputManager): void {
    this.inputManager = inputManager;
  }

  setPowerupSystem(powerupSystem: PowerupSystem): void {
    this.powerupSystem = powerupSystem;
  }

  setCameraRig(cameraRig: CameraRig): void {
    this.cameraRig = cameraRig;
  }

  setSpawnPoint(x: number, y: number): void {
    this.spawnPoint = { x, y };
  }

  // Update ------------------------------------------------------------------

  update(time: number, delta: number, inputManager?: InputManager): void {
    // WeaponSystem / PowerupSystem clocks advance first every frame.
    this.weaponSystem.update(time, delta);
    this.powerupSystem?.update(time, delta);
    if (this.healthState.dead || getSharedGameState().isGameOver) {
      this.setVelocityX(0);
      return;
    }
    const input = inputManager ?? this.inputManager;
    const body = this.body as Phaser.Physics.Arcade.Body;
    const grounded = groundCheck(body);
    if (grounded) {
      if (!this.wasGrounded) this.jumpsUsed = resetJumpsOnLanding();
      this.lastGroundedAt = time;
    }
    this.wasGrounded = grounded;

    if (fellBelowWorld(this.y, GAME_HEIGHT, FALL_MARGIN)) {
      // Falling loses no life; respawn at the checkpoint or level start.
      this.respawn();
      return;
    }
    if (!input) {
      this.applyPose(selectPose({ grounded, vy: body.velocity.y, moving: false, shooting: false, hurt: time < this.hurtUntil, dead: false, ducking: false, runFrame: this.runFrame }), time);
      return;
    }

    const ducking = input.isDown('DUCK') && grounded;
    let velocityX = 0;
    if (!ducking) {
      if (input.isDown('LEFT')) velocityX = -this.runSpeed();
      else if (input.isDown('RIGHT')) velocityX = this.runSpeed();
    }
    if (velocityX < 0 && this.facing !== -1) this.setFacing(-1);
    if (velocityX > 0 && this.facing !== 1) this.setFacing(1);
    this.setVelocityX(velocityX);
    this.setVelocityY(Math.min(body.velocity.y, PHYSICS.MAX_FALL_VELOCITY));

    if (input.justPressed('JUMP') && canJump({
      grounded,
      jumpsUsed: this.jumpsUsed,
      doubleJump: this.stats.doubleJump,
      now: time,
      lastGroundedAt: this.lastGroundedAt,
      coyoteMs: COYOTE_MS,
    })) {
      this.setVelocityY(PHYSICS.JUMP_VELOCITY * this.stats.jumpVelocityMultiplier);
      this.jumpsUsed += 1;
      this.playSfx('sfx-jump');
    }

    const shooting = input.isDown('SHOOT') || input.isDown('FIRE_ALT') || input.isDown('SHOOT_UP') || input.isDown('SHOOT_DOWN');
    if (shooting) {
      const direction = computeFireDirection({
        left: input.isDown('LEFT'),
        right: input.isDown('RIGHT'),
        up: input.isDown('SHOOT_UP'),
        down: input.isDown('SHOOT_DOWN'),
        shoot: shooting,
        facing: this.facing,
        grounded,
        ducking,
      });
      if (direction && this.weaponSystem.fire(direction)) {
        this.shootingUntil = time + SHOOT_POSE_MS;
      }
    }

    const moving = velocityX !== 0;
    if (moving && grounded && time >= this.nextRunFrameAt) {
      this.runFrame = this.runFrame === 0 ? 1 : 0;
      this.nextRunFrameAt = time + RUN_FRAME_MS;
    }
    this.applyPose(selectPose({
      grounded,
      vy: body.velocity.y,
      moving,
      shooting: time < this.shootingUntil,
      hurt: time < this.hurtUntil,
      dead: false,
      ducking,
      runFrame: this.runFrame,
    }), time, ducking);
    this.setAlpha(isInvulnerable(this.healthState, time) && (time % 150 < 75) ? 0.35 : 1);
  }

  // Damage / respawn --------------------------------------------------------

  /**
   * Take one hit from `source` ('enemy-contact', 'enemy-projectile', ...).
   * Returns true only when health was lost. Ignored while dead/invulnerable;
   * an active shield absorbs the hit (no health loss). Reaching zero health
   * costs a life via GameState and schedules a checkpoint respawn.
   */
  takeDamage(source = 'unknown'): boolean {
    void source;
    if (this.healthState.dead) return false;
    const now = this.scene.time.now;
    const result = applyDamage(this.healthState, now, {
      invulnerabilityMs: INVULNERABILITY_MS,
      shieldActive: this.powerupSystem?.isShieldActive() ?? false,
    });
    if (result.outcome === 'ignored') return false;
    this.healthState = result.state;
    this.hurtUntil = now + HURT_POSE_MS;
    this.cameraRig?.shakeDamage();
    this.playSfx('sfx-damage');
    if (result.outcome === 'dead') {
      this.die();
      return true;
    }
    this.applyPose('hurt', now);
    return result.outcome === 'hit';
  }

  /**
   * Respawn with full health at the last checkpoint (or the level start).
   * Does not consume a life: death calls GameState.loseLife() first, and
   * falling calls respawn() directly. No-op once the run is game over.
   */
  respawn(): void {
    if (getSharedGameState().isGameOver) return;
    const now = this.scene.time.now;
    this.healthState = createPlayerHealth(this.stats.maxHealth);
    this.healthState = { ...this.healthState, invulnerableUntil: now + INVULNERABILITY_MS };
    this.jumpsUsed = 0;
    this.lastGroundedAt = null;
    this.shootingUntil = 0;
    this.hurtUntil = 0;
    this.respawnScheduled = false;
    const checkpoint = getSharedGameState().lastCheckpoint;
    const target = checkpoint ? { x: checkpoint.x, y: checkpoint.y - 40 } : this.spawnPoint;
    this.setPosition(target.x, target.y);
    this.setVelocity(0, 0);
    const body = this.body as Phaser.Physics.Arcade.Body | null;
    if (body) {
      body.enable = true;
      body.reset(target.x, target.y);
    }
    this.setActive(true).setVisible(true).setAlpha(1).clearTint();
    this.setFacing(1);
    if (checkpoint) this.weaponSystem.setWeapon(checkpoint.weaponId);
    else this.weaponSystem.setWeapon(this.stats.startingWeapon);
    this.currentPose = null;
    this.applyPose('idle', now);
  }

  // Internals ---------------------------------------------------------------

  private die(): void {
    this.setVelocity(0, 0);
    const body = this.body as Phaser.Physics.Arcade.Body | null;
    if (body) body.enable = false;
    this.setAlpha(1);
    this.applyPose('dead', this.scene.time.now);
    this.scene.tweens.add({ targets: this, y: this.y + 12, duration: 250 });
    this.playSfx('sfx-death');
    getSharedGameState().loseLife();
    if (!getSharedGameState().isGameOver && !this.respawnScheduled) {
      this.respawnScheduled = true;
      this.scene.time.delayedCall(RESPAWN_DELAY_MS, () => this.respawn());
    }
  }

  private runSpeed(): number {
    return PHYSICS.MOVE_SPEED * this.stats.speedMultiplier * (this.powerupSystem?.getSpeedMultiplier() ?? 1);
  }

  private setFacing(direction: 1 | -1): void {
    this.facing = direction;
    this.setFlipX(direction === -1);
    this.cameraRig?.setFacing(direction);
  }

  private applyPose(pose: Pose, time: number, ducking = false): void {
    if (pose === this.currentPose && ducking === this.lastDucking) {
      return;
    }
    this.currentPose = pose;
    this.lastDucking = ducking;
    void time;
    const desired = `${this.stats.spritePrefix}-${pose}`;
    const key = Player.resolveTextureKey(this.scene, this.stats.spritePrefix, pose);
    this.setTexture(key);
    this.setDisplaySize(DISPLAY_WIDTH, ducking ? DISPLAY_HEIGHT * 0.625 : DISPLAY_HEIGHT);
    this.setBodySize(BODY_WIDTH, ducking ? BODY_HEIGHT_DUCK : BODY_HEIGHT_STAND, true);
    this.clearTint();
    if (key !== desired && FALLBACK_TINTS[pose] !== undefined) {
      // Pose texture not loaded (T13 preload pending): idle fallback + tint.
      this.setTint(FALLBACK_TINTS[pose]!);
    }
  }

  private static resolveTextureKey(scene: Phaser.Scene, prefix: string, pose: Pose): string {
    const desired = `${prefix}-${pose}`;
    if (scene.textures.exists(desired)) return desired;
    if (scene.textures.exists(`${prefix}-idle`)) return `${prefix}-idle`;
    if (scene.textures.exists('placeholder')) return 'placeholder';
    if (!scene.textures.exists('player-placeholder')) {
      const graphics = scene.make.graphics({}, false);
      graphics.fillStyle(0xd8e6ff, 1).fillRect(0, 0, DISPLAY_WIDTH, DISPLAY_HEIGHT);
      graphics.generateTexture('player-placeholder', DISPLAY_WIDTH, DISPLAY_HEIGHT);
      graphics.destroy();
    }
    return 'player-placeholder';
  }

  private playSfx(key: string): void {
    if (this.scene.cache.audio.exists(key)) {
      this.scene.sound.play(key);
    }
  }
}
