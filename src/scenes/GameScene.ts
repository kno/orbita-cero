// Playable scene for Órbita Cero (T5 / S2, S3). Wires the T4 engine
// (arcade world, CameraRig, InputManager), the T5 Player, the T6
// WeaponSystem (owned by Player) and PowerupSystem, demo platforms and
// two checkpoints. T9 replaces the demo level, T7 fills the clearly
// marked enemy / enemy-projectile hook groups below, T10 adds HUD/pause.

import Phaser from 'phaser';
import { CameraRig } from '../core/CameraRig';
import { InputManager } from '../core/InputManager';
import {
  makeStaticGroup,
  makeStaticRect,
  setWorldGravity,
} from '../core/Physics';
import { GAME_HEIGHT, GAME_WIDTH, PHYSICS } from '../config/constants';
import { BaseScene } from './BaseScene';
import { Player } from '../entities/Player';
import { PowerupSystem } from '../weapons/PowerupSystem';
import { CheckpointSystem } from '../systems/CheckpointSystem';

export class GameScene extends BaseScene {
  private inputManager!: InputManager;
  private cameraRig!: CameraRig;
  private player!: Player;
  private powerupSystem!: PowerupSystem;
  private checkpointSystem!: CheckpointSystem;
  private demoPowerup: (Phaser.GameObjects.GameObject & { x: number; y: number }) | null = null;
  private gameOverShown = false;

  constructor() {
    super('GameScene');
  }

  create(): void {
    setWorldGravity(this, 'normal');
    // World bounds extend below the visible height so falling off the
    // level is detected by Player (respawn, no life lost) before the
    // body hits the world edge.
    this.physics.world.setBounds(0, 0, PHYSICS.DEMO_LEVEL_WIDTH, GAME_HEIGHT + 256);
    this.physics.world.setBoundsCollision(true, true, true, true);

    // Background stretched to the demo world bounds when loaded.
    if (this.textures.exists('bg-01-jungle')) {
      this.add
        .image(0, 0, 'bg-01-jungle')
        .setOrigin(0)
        .setDisplaySize(PHYSICS.DEMO_LEVEL_WIDTH, GAME_HEIGHT)
        .setDepth(-10);
    }

    // Demo ground + platforms (kept from T4; T9 defines real levels).
    const platforms = makeStaticGroup(this);
    makeStaticRect(this, platforms, PHYSICS.DEMO_LEVEL_WIDTH / 2, PHYSICS.DEMO_GROUND_Y + 32, PHYSICS.DEMO_LEVEL_WIDTH, 64);
    makeStaticRect(this, platforms, 700, 480, 260, 24);
    makeStaticRect(this, platforms, 1500, 480, 260, 24);

    if (!this.textures.exists('placeholder')) {
      const graphics = this.make.graphics({}, false);
      graphics.fillStyle(0xffffff, 1).fillRect(0, 0, 48, 64);
      graphics.generateTexture('placeholder', 48, 64);
      graphics.destroy();
    }

    const gameState = this.getGameState();
    const spawnX = 120;
    const spawnY = PHYSICS.DEMO_GROUND_Y - 80;
    this.player = new Player(this, gameState.characterId, spawnX, spawnY);
    this.player.setSpawnPoint(spawnX, spawnY);
    this.physics.add.collider(this.player, platforms);

    this.cameraRig = new CameraRig(this);
    this.cameraRig.setLevelBounds(0, 0, PHYSICS.DEMO_LEVEL_WIDTH, GAME_HEIGHT);
    this.cameraRig.attach(this.player);
    this.cameraRig.fadeIn(300);

    this.inputManager = new InputManager(this);
    this.inputManager.bindTouchControls();
    this.player.setInputManager(this.inputManager);
    this.player.setCameraRig(this.cameraRig);

    this.powerupSystem = new PowerupSystem(undefined, gameState);
    this.player.setPowerupSystem(this.powerupSystem);

    // WeaponSystem is owned by Player; register hit/explosion hooks.
    // T7 HOOK: onHit currently has no enemy targets — T7 registers damage
    // to enemies here / via WeaponSystem.handleHit from enemy overlaps.
    const weaponSystem = this.player.getWeaponSystem();
    weaponSystem.onHit((_projectile, _target) => {
      // T7: apply projectile damage to the hit enemy.
    });
    weaponSystem.onExplosion((_payload) => {
      this.cameraRig.shakeExplosion();
    });
    this.physics.add.collider(weaponSystem.projectiles, platforms, (obj) => {
      weaponSystem.handleHit(obj as Phaser.Physics.Arcade.Sprite, platforms);
    });

    // T7 HOOK: empty enemy groups — T7 adds enemy sprites / enemy
    // projectiles to these groups; overlaps already call takeDamage().
    const enemyContactGroup = this.physics.add.group();
    const enemyProjectileGroup = this.physics.add.group();
    this.physics.add.overlap(this.player, enemyContactGroup, () => {
      this.player.takeDamage('enemy-contact');
    });
    this.physics.add.overlap(this.player, enemyProjectileGroup, () => {
      this.player.takeDamage('enemy-projectile');
    });

    this.checkpointSystem = new CheckpointSystem(this, gameState);
    this.checkpointSystem.createCheckpoint(900, PHYSICS.DEMO_GROUND_Y - 40);
    this.checkpointSystem.createCheckpoint(1900, PHYSICS.DEMO_GROUND_Y - 40);

    // One demo powerup on the first platform, collected by proximity.
    this.demoPowerup = this.powerupSystem.spawnPowerup(this, 'speed', 700, 430) as (Phaser.GameObjects.GameObject & { x: number; y: number }) | null;

    this.add
      .text(16, 16, `Órbita Cero — demo · ${gameState.characterId} · vidas ${gameState.lives}`, {
        fontFamily: 'Arial, sans-serif',
        fontSize: '18px',
        color: '#ffffff',
      })
      .setScrollFactor(0)
      .setDepth(200);
    this.add
      .text(16, 42, 'Flechas / A-D mover · Espacio saltar · X disparar · W / V apuntar arriba / abajo', {
        fontFamily: 'Arial, sans-serif',
        fontSize: '14px',
        color: '#9fb4d8',
      })
      .setScrollFactor(0)
      .setDepth(200);
    this.events.once('shutdown', () => {
      this.inputManager.destroy();
      this.powerupSystem.destroy();
    });
  }

  update(time: number, delta: number): void {
    this.inputManager.update();
    this.player.update(time, delta);
    this.checkpointSystem.checkActivation(this.player);

    if (this.demoPowerup && this.demoPowerup.active) {
      const dx = this.player.x - this.demoPowerup.x;
      const dy = this.player.y - this.demoPowerup.y;
      if (Math.hypot(dx, dy) < 44) {
        this.powerupSystem.apply('speed');
        this.demoPowerup.destroy();
        this.demoPowerup = null;
      }
    }

    // T5 scope: stop movement (Player handles it) and emit the state;
    // the Game Over screen itself is T10.
    if (this.getGameState().isGameOver && !this.gameOverShown) {
      this.gameOverShown = true;
      this.add
        .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'FIN DEL JUEGO', {
          fontFamily: 'Arial Black, Arial, sans-serif',
          fontSize: '48px',
          color: '#ff6666',
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(300);
    }
  }
}
