// Playable level scene for Órbita Cero (T9 / S5, S3, S6). Builds one of the
// 10 declarative levels from src/levels/levels.ts on top of the T4/T5/T6/T7/T8
// systems: Player + WeaponSystem/PowerupSystem, EnemySpawner, BossSpawner,
// CheckpointSystem, InputManager and CameraRig. Level-specific mechanics
// (moving platforms, traps, acid pools, conveyors, ice / sand friction,
// low gravity) are driven by the levelLogic metadata flags and the level
// definition arrays. HUD is T10: this scene only emits scene events and
// relies on GameState subscriptions for HUD state. Pause is an overlay stub
// (full menu is T10). T13 registers this scene in main.ts and starts it with
// `this.scene.start('LevelScene', { level })`.

import Phaser from 'phaser';
import { BaseScene } from './BaseScene';
import { CameraRig } from '../core/CameraRig';
import { InputManager } from '../core/InputManager';
import { groundCheck, makeStaticGroup, makeStaticRect, setWorldGravity } from '../core/Physics';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/constants';
import { Player } from '../entities/Player';
import { PowerupSystem, PICKUP_DISPLAY_SIZE } from '../weapons/PowerupSystem';
import { CheckpointSystem } from '../systems/CheckpointSystem';
import { EnemySpawner, type SpawnSpec } from '../enemies/EnemySpawner';
import { Enemy } from '../enemies/Enemy';
import type { EnemyExplosionPayload, EnemyType } from '../enemies/enemyLogic';
import { BossSpawner } from '../bosses/BossSpawner';
import { Boss, type BossExplosionPayload, type BossPushPayload, type BossSummonPayload } from '../bosses/Boss';
import { getBossStats } from '../bosses/bossLogic';
import { getLevelMetadata, isFinalLevel, isValidLevelId, nextLevel } from '../levels/levelLogic';
import { getLevelDefinition, type LevelDefinition, type MovingPlatformSpec, type PickupPlacement, type TrapSpec } from '../levels/levels';
import { getSharedAudioManager } from '../audio/AudioManager';
import { installTouchControls } from '../extras/TouchControls';
import { GamepadExtras } from '../extras/GamepadExtras';
import { installKonami, type KonamiHandle } from '../extras/KonamiCode';
import { Destructibles } from '../extras/Destructibles';
import {
  activateLegendMode,
  createLegendModeState,
  isLegendModeActive,
  legendScoreMultiplier,
  type LegendModeState,
} from '../extras/legendMode';

export const LEVEL_STARTED_EVENT = 'level-started';
export const BOSS_TRIGGERED_EVENT = 'boss-triggered';
export const LEVEL_COMPLETE_EVENT = 'level-complete';
export const LEVEL_VICTORY_EVENT = 'level-victory';
export const LEVEL_PAUSED_EVENT = 'level-paused';
export const LEVEL_RESUMED_EVENT = 'level-resumed';
export const LEVEL_GAME_OVER_EVENT = 'level-game-over';

export interface LevelSceneInitData {
  /** 1-based level id; falls back to GameState.level, then 1. */
  level?: number;
}

interface MovingPlatformState {
  spec: MovingPlatformSpec;
  object: Phaser.GameObjects.Rectangle;
  direction: 1 | -1;
}

interface TrapState {
  spec: TrapSpec;
  nextFireAt: number;
}

interface PickupState {
  kind: PickupPlacement['kind'];
  weaponId?: string;
  powerupId?: string;
  object: { x: number; y: number; active: boolean; destroy(): void };
}

interface HazardState {
  sprite: Phaser.Physics.Arcade.Sprite;
  bornAt: number;
}

const PICKUP_RADIUS = 44;
const BOSS_SPAWN_OFFSET_X = 360;
const TRAP_PROJECTILE_SPEED = 280;
const HAZARD_LIFETIME_MS = 5000;
const WEAPON_PICKUP_COLOR = 0xffd166;

export class LevelScene extends BaseScene {
  private pendingLevelId = 1;
  private definition: LevelDefinition | null = null;
  private inputManager!: InputManager;
  private cameraRig!: CameraRig;
  private player!: Player;
  private powerupSystem!: PowerupSystem;
  private checkpointSystem!: CheckpointSystem;
  private enemySpawner!: EnemySpawner;
  private bossSpawner!: BossSpawner;
  private platforms: Phaser.Physics.Arcade.StaticGroup | null = null;
  private movingPlatforms: MovingPlatformState[] = [];
  private traps: TrapState[] = [];
  private conveyors: LevelDefinition['conveyors'] = [];
  private pickups: PickupState[] = [];
  private hazards: HazardState[] = [];
  private gamepadExtras!: GamepadExtras;
  private destructibles: Destructibles | null = null;
  private legendState: LegendModeState = createLegendModeState();
  private konamiHandle: KonamiHandle | null = null;
  private lastLegendTrailAt = 0;
  private legendWasActive = false;
  private bossSpawned = false;
  private completed = false;
  private paused = false;
  private pauseOverlay: Phaser.GameObjects.Text | null = null;
  private gameOverShown = false;

  constructor() {
    super('LevelScene');
  }

  init(data: LevelSceneInitData = {}): void {
    if (typeof data.level === 'number' && isValidLevelId(data.level)) {
      this.pendingLevelId = data.level;
    } else if (isValidLevelId(this.getGameState().level)) {
      this.pendingLevelId = this.getGameState().level;
    } else {
      this.pendingLevelId = 1;
    }
  }

  preload(): void {
    getSharedAudioManager().loadAll(this);
    try {
      const definition = getLevelDefinition(this.pendingLevelId);
      this.loadGeneratedTexture(definition.backgroundKey, `${definition.backgroundKey}.jpg`);
    } catch {
      // No valid level pending: create() will fall back to a gradient.
    }
  }

  create(): void {
    const definition = getLevelDefinition(this.pendingLevelId);
    const metadata = getLevelMetadata(this.pendingLevelId);
    this.definition = definition;
    this.bossSpawned = false;
    this.completed = false;
    this.paused = false;
    this.pauseOverlay = null;
    this.gameOverShown = false;
    const audioManager = getSharedAudioManager();
    audioManager.init(this);
    audioManager.playMusic('level');
    this.movingPlatforms = [];
    this.traps = [];
    this.pickups = [];
    this.hazards = [];
    this.conveyors = definition.conveyors;

    setWorldGravity(this, metadata.gravity);
    this.physics.world.setBounds(0, 0, definition.worldWidth, GAME_HEIGHT + 256);
    this.physics.world.setBoundsCollision(true, true, true, true);

    this.buildBackground(definition);

    const platforms = makeStaticGroup(this);
    this.platforms = platforms;
    for (const rect of definition.platforms) {
      makeStaticRect(this, platforms, rect.x, rect.y, rect.width, rect.height);
    }
    this.buildMovingPlatforms(definition);
    this.buildConveyorVisuals(definition);
    this.buildTrapVisuals(definition);

    const gameState = this.getGameState();
    this.player = new Player(this, gameState.characterId, definition.spawnPoint.x, definition.spawnPoint.y);
    this.player.setSpawnPoint(definition.spawnPoint.x, definition.spawnPoint.y);
    this.physics.add.collider(this.player, platforms);
    // Acid-pool overlaps need the player, so they are wired after creation.
    this.buildAcidPools(definition);
    for (const moving of this.movingPlatforms) {
      this.physics.add.collider(this.player, moving.object);
    }
    this.applySurfacePhysics(metadata);

    this.cameraRig = new CameraRig(this);
    this.cameraRig.setLevelBounds(0, 0, definition.worldWidth, GAME_HEIGHT);
    this.cameraRig.attach(this.player);
    this.cameraRig.fadeIn(300);

    this.inputManager = new InputManager(this);
    installTouchControls(this, this.inputManager);
    this.gamepadExtras = new GamepadExtras(this);
    this.legendState = createLegendModeState();
    this.legendWasActive = false;
    this.player.setInputManager(this.inputManager);
    this.player.setCameraRig(this.cameraRig);

    this.powerupSystem = new PowerupSystem(undefined, gameState);
    this.player.setPowerupSystem(this.powerupSystem);

    this.wireWeaponSystem();
    this.buildPickups(definition);

    this.checkpointSystem = new CheckpointSystem(this, gameState);
    for (const checkpoint of definition.checkpoints) {
      this.checkpointSystem.createCheckpoint(checkpoint.x, checkpoint.y);
    }

    this.enemySpawner = new EnemySpawner();
    this.enemySpawner.onEnemyDeath((payload) => {
      gameState.addScore(payload.scoreValue * legendScoreMultiplier(this.legendState, this.time.now));
    });
    for (const spec of definition.enemySpawns) {
      this.spawnEnemy(spec);
    }

    this.bossSpawner = new BossSpawner();
    this.bossSpawner.onBossDefeated((payload) => {
      gameState.addScore(payload.scoreValue * legendScoreMultiplier(this.legendState, this.time.now));
      this.completeLevel(payload.bossId, payload.scoreValue);
    });
    this.bossSpawner.onBossSummon((payload) => this.handleBossSummon(payload));
    this.bossSpawner.onBossPush((payload) => this.handleBossPush(payload));

    this.destructibles = new Destructibles(this, {
      onBarrelExplosion: (x, y, radius, damage) => {
        this.gamepadExtras.rumbleExplosion();
        for (const enemy of this.enemySpawner.getEnemies()) {
          if (Math.hypot(enemy.x - x, enemy.y - y) <= radius) {
            enemy.takeDamage(damage, this.player.x > enemy.x ? 1 : -1);
          }
        }
        for (const boss of this.bossSpawner.getBosses()) {
          if (Math.hypot(boss.x - x, boss.y - y) <= radius) {
            boss.takeDamage(damage, this.player.x > boss.x ? 1 : -1);
          }
        }
        if (Math.hypot(this.player.x - x, this.player.y - y) <= radius) {
          this.player.takeDamage('explosion');
        }
      },
      onDestroy: (_spec, exploded) => {
        if (exploded) this.gamepadExtras.rumbleExplosion();
        else this.gamepadExtras.rumble(0.3, 100);
      },
    });
    this.destructibles.place(definition.id, this.player.getWeaponSystem(), this.player, this.powerupSystem);
    this.konamiHandle = installKonami(this, () => this.activateLegendMode());

    this.add
      .text(16, 16, `${definition.id}. ${definition.name}`, {
        fontFamily: 'Arial Black, Arial, sans-serif',
        fontSize: '22px',
        color: '#ffffff',
      })
      .setScrollFactor(0)
      .setDepth(200);

    this.events.emit(LEVEL_STARTED_EVENT, {
      level: definition.id,
      name: definition.name,
      backgroundKey: definition.backgroundKey,
      bossId: definition.bossId,
    });

    this.wireLevelEvents();

    this.events.once('shutdown', () => {
      this.events.off(LEVEL_PAUSED_EVENT, this.onLevelPaused, this);
      this.events.off(LEVEL_RESUMED_EVENT, this.onLevelResumed, this);
      this.events.off(LEVEL_GAME_OVER_EVENT, this.onLevelGameOver, this);
      this.events.off(LEVEL_VICTORY_EVENT, this.onLevelVictory, this);
      this.destructibles?.destroy();
      this.destructibles = null;
      this.konamiHandle?.destroy();
      this.konamiHandle = null;
      this.inputManager?.destroy();
      this.powerupSystem?.destroy();
      this.enemySpawner?.clear();
      this.bossSpawner?.clear();
    });
  }

  update(time: number, delta: number): void {
    this.inputManager.update();
    this.konamiHandle?.update();
    if (this.inputManager.justPressed('PAUSE')) {
      if (this.paused) this.resumeLevel();
      else this.pauseLevel();
      if (this.paused) return;
    }
    if (this.paused || !this.definition || this.completed) {
      return;
    }

    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const previousVelocityX = body.velocity.x;
    const healthBefore = this.player.health;
    this.player.update(time, delta);
    if (this.player.health < healthBefore) this.gamepadExtras.rumbleDamage();
    this.enemySpawner.setPlayer({ x: this.player.x, y: this.player.y });
    this.enemySpawner.update(time, delta);
    this.bossSpawner.setPlayer({ x: this.player.x, y: this.player.y });
    this.bossSpawner.update(time, delta);
    this.checkpointSystem.checkActivation(this.player);
    this.updateMovingPlatforms();
    this.updatePickups();
    this.updateTraps(time);
    this.updateHazards(time);
    this.applySurfaceEffects(delta, previousVelocityX);
    this.maybeSpawnBoss();
    this.destructibles?.update();
    this.updateLegendMode(time);

    if (this.getGameState().isGameOver && !this.gameOverShown) {
      this.gameOverShown = true;
      getSharedAudioManager().playSfx('gameover');
      this.events.emit(LEVEL_GAME_OVER_EVENT, { level: this.definition.id });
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

  // Construction helpers ----------------------------------------------------

  private buildBackground(definition: LevelDefinition): void {
    if (this.textures.exists(definition.backgroundKey)) {
      this.add
        .image(0, 0, definition.backgroundKey)
        .setOrigin(0)
        .setDisplaySize(definition.worldWidth, GAME_HEIGHT)
        .setDepth(-10);
      return;
    }
    // Fallback: procedural vertical gradient until T13 preloads the asset.
    const key = `level-bg-fallback-${definition.id}`;
    if (!this.textures.exists(key)) {
      const graphics = this.make.graphics({}, false);
      const bands = [0x070d1a, 0x0a1628, 0x122540, 0x1b3a5e, 0x26507c, 0x2e5a8a, 0x3a6a9e, 0x4a7fb0];
      bands.forEach((color, index) => {
        graphics.fillStyle(color, 1).fillRect(0, index * 90, 1280, 90);
      });
      graphics.generateTexture(key, 1280, GAME_HEIGHT);
      graphics.destroy();
    }
    this.add.image(0, 0, key).setOrigin(0).setDisplaySize(definition.worldWidth, GAME_HEIGHT).setDepth(-10);
  }

  private buildMovingPlatforms(definition: LevelDefinition): void {
    for (const spec of definition.movingPlatforms) {
      const object = this.add.rectangle(spec.x, spec.y, spec.width, spec.height, 0x4dd0e1).setOrigin(0.5).setDepth(2);
      this.physics.add.existing(object);
      const body = object.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      body.setImmovable(true);
      if (spec.axis === 'horizontal') body.setVelocity(spec.speed, 0);
      else body.setVelocity(0, spec.speed);
      this.movingPlatforms.push({ spec, object, direction: 1 });
    }
  }

  private buildAcidPools(definition: LevelDefinition): void {
    for (const pool of definition.acidPools) {
      this.add.rectangle(pool.x, pool.y, pool.width, pool.height, 0x7ac74f).setOrigin(0.5).setDepth(1);
      const zone = this.add.zone(pool.x, pool.y, pool.width, pool.height);
      this.physics.add.existing(zone);
      this.physics.add.overlap(this.player, zone, () => {
        this.player.takeDamage('acid');
      });
    }
  }

  private buildConveyorVisuals(definition: LevelDefinition): void {
    for (const conveyor of definition.conveyors) {
      this.add.rectangle(conveyor.x, conveyor.y + conveyor.height / 2 - 6, conveyor.width, 12, 0xff9f43).setOrigin(0.5).setDepth(2);
    }
  }

  private buildTrapVisuals(definition: LevelDefinition): void {
    for (const spec of definition.traps) {
      this.traps.push({ spec, nextFireAt: 0 });
      this.add.rectangle(spec.x, spec.y + 20, 28, 12, 0xff5555).setOrigin(0.5).setDepth(2);
    }
  }

  private applySurfacePhysics(metadata: ReturnType<typeof getLevelMetadata>): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    if (metadata.slippery) body.setDragX(20);
    else if (metadata.reducedFriction) body.setDragX(50);
  }

  private wireWeaponSystem(): void {
    const weaponSystem = this.player.getWeaponSystem();
    weaponSystem.onHit((projectile, target) => {
      // Explosive projectiles deal area damage via onExplosion instead, so
      // the direct target is not hit twice.
      if ((projectile.getData('explosionRadius') as number) > 0) return;
      const damage = projectile.getData('damage') as number;
      if (target instanceof Enemy) {
        target.takeDamage(damage, this.player.x > target.x ? 1 : -1);
      } else if (target instanceof Boss) {
        target.takeDamage(damage, this.player.x > target.x ? 1 : -1);
      }
    });
    weaponSystem.onExplosion((payload) => {
      this.gamepadExtras?.rumbleExplosion();
      this.cameraRig.shakeExplosion();
      for (const enemy of this.enemySpawner.getEnemies()) {
        if (Math.hypot(enemy.x - payload.x, enemy.y - payload.y) <= payload.radius) {
          enemy.takeDamage(payload.damage, this.player.x > enemy.x ? 1 : -1);
        }
      }
      for (const boss of this.bossSpawner.getBosses()) {
        if (Math.hypot(boss.x - payload.x, boss.y - payload.y) <= payload.radius) {
          boss.takeDamage(payload.damage, this.player.x > boss.x ? 1 : -1);
        }
      }
    });
    if (this.platforms) {
      this.physics.add.collider(weaponSystem.projectiles, this.platforms, (obj) => {
        weaponSystem.handleHit(obj as Phaser.Physics.Arcade.Sprite, this.platforms as never);
      });
    }
    for (const moving of this.movingPlatforms) {
      this.physics.add.collider(weaponSystem.projectiles, moving.object, (obj) => {
        weaponSystem.handleHit(obj as Phaser.Physics.Arcade.Sprite, moving.object as never);
      });
    }
  }

  private buildPickups(definition: LevelDefinition): void {
    for (const pickup of definition.pickups) {
      if (pickup.kind === 'weapon') {
        const textureKey = `weapon-${pickup.weaponId}`;
        const object = this.textures.exists(textureKey)
          ? this.add.image(pickup.x, pickup.y, textureKey).setDisplaySize(PICKUP_DISPLAY_SIZE, PICKUP_DISPLAY_SIZE).setDepth(3)
          : this.add.rectangle(pickup.x, pickup.y, PICKUP_DISPLAY_SIZE, PICKUP_DISPLAY_SIZE, WEAPON_PICKUP_COLOR).setDepth(3);
        this.pickups.push({ kind: 'weapon', weaponId: pickup.weaponId, object: object as PickupState['object'] });
      } else {
        const object = this.powerupSystem.spawnPowerup(this, pickup.powerupId, pickup.x, pickup.y);
        if (object) {
          // SAFETY: PowerupSystem's default factory returns an Image or
          // Rectangle, both of which carry x/y/active/destroy — the
          // factory's declared GameObject return type hides that.
          this.pickups.push({ kind: 'powerup', powerupId: pickup.powerupId, object: object as unknown as PickupState['object'] });
        }
      }
    }
  }

  private spawnEnemy(spec: SpawnSpec): Enemy {
    const enemy = this.enemySpawner.spawn(this, spec.type, spec.x, spec.y, spec.options);
    if (this.platforms) this.physics.add.collider(enemy, this.platforms);
    for (const moving of this.movingPlatforms) {
      this.physics.add.collider(enemy, moving.object);
    }
    this.physics.add.overlap(this.player, enemy, () => {
      this.player.takeDamage('enemy-contact');
    });
    this.physics.add.overlap(this.player, enemy.projectiles, () => {
      this.player.takeDamage('enemy-projectile');
    });
    const weaponSystem = this.player.getWeaponSystem();
    this.physics.add.overlap(weaponSystem.projectiles, enemy, (projectile, target) => {
      weaponSystem.handleHit(projectile as Phaser.Physics.Arcade.Sprite, target as never);
    });
    enemy.explosions.on('explosion', (payload: EnemyExplosionPayload) => {
      if (Math.hypot(this.player.x - payload.x, this.player.y - payload.y) <= payload.radius) {
        this.player.takeDamage('explosion');
      }
    });
    return enemy;
  }

  private maybeSpawnBoss(): void {
    if (this.bossSpawned || !this.definition) return;
    if (this.player.x < this.definition.bossArenaX) return;
    this.bossSpawned = true;
    const stats = getBossStats(this.definition.bossId);
    const bossX = this.definition.bossArenaX + BOSS_SPAWN_OFFSET_X;
    const bossY = stats.flies ? 280 : 656 - 50;
    const boss = this.bossSpawner.spawnBoss(this, this.definition.bossId, bossX, bossY);
    if (this.platforms) this.physics.add.collider(boss, this.platforms);
    for (const moving of this.movingPlatforms) {
      this.physics.add.collider(boss, moving.object);
    }
    this.physics.add.overlap(this.player, boss, () => {
      this.player.takeDamage('boss-contact');
    });
    this.physics.add.overlap(this.player, boss.projectiles, () => {
      this.player.takeDamage('boss-projectile');
    });
    const weaponSystem = this.player.getWeaponSystem();
    this.physics.add.overlap(weaponSystem.projectiles, boss, (projectile, target) => {
      weaponSystem.handleHit(projectile as Phaser.Physics.Arcade.Sprite, target as never);
    });
    boss.explosions.on('explosion', (payload: BossExplosionPayload) => {
      if (Math.hypot(this.player.x - payload.x, this.player.y - payload.y) <= payload.radius) {
        this.player.takeDamage('explosion');
      }
    });
    getSharedAudioManager().playMusic('boss');
    this.events.emit(BOSS_TRIGGERED_EVENT, { level: this.definition.id, bossId: this.definition.bossId, x: bossX, y: bossY });
  }

  private handleBossSummon(payload: BossSummonPayload): void {
    const type: EnemyType = payload.kind === 'drone' ? 'drone' : payload.kind === 'crawler' ? 'crawler' : 'grunt';
    this.spawnEnemy({ type, x: payload.x, y: payload.y });
  }

  private handleBossPush(payload: BossPushPayload): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setVelocityX(body.velocity.x + payload.direction * payload.force);
  }

  // Per-frame mechanics -------------------------------------------------------

  private updateMovingPlatforms(): void {
    for (const moving of this.movingPlatforms) {
      const body = moving.object.body as Phaser.Physics.Arcade.Body;
      if (moving.spec.axis === 'horizontal') {
        if (moving.direction === 1 && moving.object.x >= moving.spec.x + moving.spec.range) {
          moving.direction = -1;
          body.setVelocityX(-moving.spec.speed);
        } else if (moving.direction === -1 && moving.object.x <= moving.spec.x - moving.spec.range) {
          moving.direction = 1;
          body.setVelocityX(moving.spec.speed);
        }
      } else if (moving.direction === 1 && moving.object.y >= moving.spec.y + moving.spec.range) {
        moving.direction = -1;
        body.setVelocityY(-moving.spec.speed);
      } else if (moving.direction === -1 && moving.object.y <= moving.spec.y - moving.spec.range) {
        moving.direction = 1;
        body.setVelocityY(moving.spec.speed);
      }
    }
  }

  private updatePickups(): void {
    for (let index = this.pickups.length - 1; index >= 0; index -= 1) {
      const pickup = this.pickups[index]!;
      if (!pickup.object.active) {
        this.pickups.splice(index, 1);
        continue;
      }
      if (Math.hypot(this.player.x - pickup.object.x, this.player.y - pickup.object.y) >= PICKUP_RADIUS) continue;
      if (pickup.kind === 'weapon' && pickup.weaponId) {
        this.player.setWeapon(pickup.weaponId as Parameters<Player['setWeapon']>[0]);
      } else if (pickup.kind === 'powerup' && pickup.powerupId) {
        this.powerupSystem.apply(pickup.powerupId as Parameters<PowerupSystem['apply']>[0]);
      }
      pickup.object.destroy();
      this.pickups.splice(index, 1);
    }
  }

  private updateTraps(time: number): void {
    for (const trap of this.traps) {
      if (time < trap.nextFireAt) continue;
      if (Math.hypot(this.player.x - trap.spec.x, this.player.y - trap.spec.y) > trap.spec.triggerRadius) continue;
      trap.nextFireAt = time + trap.spec.intervalMs;
      this.fireTrapHazard(trap.spec, time);
    }
  }

  private fireTrapHazard(spec: TrapSpec, time: number): void {
    LevelScene.ensureHazardTexture(this);
    const hazard = this.physics.add.sprite(spec.x, spec.y, 'level-trap-hazard').setDepth(4);
    const body = hazard.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setImmovable(true);
    if (spec.kind === 'projectile') {
      body.setVelocity(spec.direction * TRAP_PROJECTILE_SPEED, -120);
    }
    this.physics.add.overlap(this.player, hazard, () => {
      this.player.takeDamage('trap');
      hazard.destroy();
    });
    this.hazards.push({ sprite: hazard, bornAt: time });
  }

  private updateHazards(time: number): void {
    for (let index = this.hazards.length - 1; index >= 0; index -= 1) {
      const hazard = this.hazards[index]!;
      const outOfWorld = hazard.sprite.x < 0 || hazard.sprite.x > (this.definition?.worldWidth ?? GAME_WIDTH) || hazard.sprite.y > GAME_HEIGHT + 256;
      if (!hazard.sprite.active || outOfWorld || time - hazard.bornAt > HAZARD_LIFETIME_MS) {
        hazard.sprite.destroy();
        this.hazards.splice(index, 1);
      }
    }
  }

  private applySurfaceEffects(delta: number, previousVelocityX: number): void {
    if (!this.definition) return;
    const metadata = getLevelMetadata(this.definition.id);
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    // Player zeroes horizontal velocity when no direction is held, so the
    // slide momentum for ice / sand is restored here, decayed over time.
    if ((metadata.slippery || metadata.reducedFriction) && groundCheck(body)
        && !this.inputManager.isDown('LEFT') && !this.inputManager.isDown('RIGHT')) {
      const halfLifeMs = metadata.slippery ? 600 : 250;
      this.player.setVelocityX(previousVelocityX * Math.exp(-delta / halfLifeMs));
    }
    for (const conveyor of this.conveyors) {
      const onBelt = this.player.x > conveyor.x - conveyor.width / 2 && this.player.x < conveyor.x + conveyor.width / 2
        && this.player.y > conveyor.y - 60 && this.player.y < conveyor.y + 40;
      if (onBelt && groundCheck(body)) {
        this.player.setVelocityX(body.velocity.x + (conveyor.speed * delta) / 1000);
      }
    }
  }

  private activateLegendMode(): void {
    activateLegendMode(this.legendState, this.time.now);
    getSharedAudioManager().playSfx('powerup');
    const banner = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 80, '¡CÓDIGO KONAMI! MODO LEYENDA ACTIVADO', {
        fontFamily: 'Arial Black, Arial, sans-serif',
        fontSize: '30px',
        color: '#ffd166',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(400);
    this.tweens.add({ targets: banner, scaleX: 1.1, scaleY: 1.1, duration: 200, yoyo: true, repeat: 4 });
    this.time.delayedCall(3000, () => banner.destroy());
  }

  private updateLegendMode(time: number): void {
    if (!isLegendModeActive(this.legendState, time)) {
      if (this.legendWasActive) {
        this.legendWasActive = false;
        this.player.clearTint();
      }
      return;
    }
    this.legendWasActive = true;
    const hues = [0xff3860, 0xff9f1c, 0xffe066, 0x2ec4b6, 0x4cc9f0, 0x9b5de5, 0xf15bb5];
    const tint = hues[Math.floor(time / 120) % hues.length]!;
    this.player.setTint(tint);
    if (time - this.lastLegendTrailAt >= 120) {
      this.lastLegendTrailAt = time;
      const ghost = this.add.rectangle(this.player.x, this.player.y, 36, 52, tint, 0.6).setDepth(2);
      this.tweens.add({ targets: ghost, alpha: 0, duration: 400, onComplete: () => ghost.destroy() });
    }
  }

  private pauseLevel(): void {
    this.paused = true;
    this.pauseOverlay = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'PAUSA', {
        fontFamily: 'Arial Black, Arial, sans-serif',
        fontSize: '48px',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(300);
    this.events.emit(LEVEL_PAUSED_EVENT, { level: this.definition?.id });
  }

  private resumeLevel(): void {
    this.paused = false;
    this.pauseOverlay?.destroy();
    this.pauseOverlay = null;
    if (this.scene.isActive('PauseScene')) {
      this.scene.stop('PauseScene');
    }
    this.events.emit(LEVEL_RESUMED_EVENT, { level: this.definition?.id });
  }

  // Scene-event wiring (T13): LEVEL_PAUSED_EVENT launches the PauseScene
  // overlay, LEVEL_GAME_OVER_EVENT / LEVEL_VICTORY_EVENT start the
  // end-of-run scenes, and LEVEL_RESUMED_EVENT (emitted by PauseScene)
  // resumes the level. Handlers are bound once per create() and removed
  // on shutdown above.
  private wireLevelEvents(): void {
    this.events.on(LEVEL_PAUSED_EVENT, this.onLevelPaused, this);
    this.events.on(LEVEL_RESUMED_EVENT, this.onLevelResumed, this);
    this.events.on(LEVEL_GAME_OVER_EVENT, this.onLevelGameOver, this);
    this.events.on(LEVEL_VICTORY_EVENT, this.onLevelVictory, this);
  }

  private onLevelGameOver(payload: { level?: number }): void {
    if (this.gameOverShown) {
      this.gameOverShown = false;
      this.scene.start('GameOverScene', { level: payload.level ?? this.definition?.id });
    }
  }

  private onLevelVictory(payload: { level?: number; scoreValue?: number }): void {
    if (this.completed) {
      this.scene.start('VictoryScene', { level: payload.level ?? this.definition?.id, score: payload.scoreValue });
    }
  }

  private onLevelPaused(): void {
    if (!this.scene.isActive('PauseScene')) {
      this.scene.launch('PauseScene');
    }
  }

  private onLevelResumed(): void {
    if (this.paused) {
      this.resumeLevel();
    }
  }

  private completeLevel(bossId: string, scoreValue: number): void {
    if (this.completed || !this.definition) return;
    this.completed = true;
    this.events.emit(LEVEL_COMPLETE_EVENT, { level: this.definition.id, bossId, scoreValue });
    if (isFinalLevel(this.definition.id)) {
      const audioManager = getSharedAudioManager();
      audioManager.stopMusic();
      audioManager.playMusic('victory');
      audioManager.playSfx('victory');
      this.events.emit(LEVEL_VICTORY_EVENT, { level: this.definition.id, bossId, scoreValue });
      this.add
        .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'VICTORIA', {
          fontFamily: 'Arial Black, Arial, sans-serif',
          fontSize: '48px',
          color: '#ffd166',
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(300);
      this.cameras.main.fadeOut(400, 0, 0, 0);
      return;
    }
    // Boss defeated: back to level music (the next level's create()
    // replays 'level' as a no-op while it is already playing).
    getSharedAudioManager().playMusic('level');
    const next = nextLevel(this.definition.id);
    if (next === null) return;
    this.advanceGameStateToLevel(next);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.start('LevelScene', { level: next });
    });
    this.cameras.main.fadeOut(400, 0, 0, 0);
  }

  private advanceGameStateToLevel(nextLevelId: number): void {
    // GameState has no setLevel() (T4 surface is read-only here), so the
    // level is advanced through its existing checkpoint API: record a
    // checkpoint at the next level's spawn point, then restore it.
    const nextDefinition = getLevelDefinition(nextLevelId);
    const gameState = this.getGameState();
    gameState.setCheckpoint({
      level: nextLevelId,
      x: nextDefinition.spawnPoint.x,
      y: nextDefinition.spawnPoint.y,
      score: gameState.score,
      lives: gameState.lives,
      weaponId: gameState.weaponId,
    });
    gameState.restoreCheckpoint(nextLevelId);
  }

  private static ensureHazardTexture(scene: Phaser.Scene): void {
    if (scene.textures.exists('level-trap-hazard')) return;
    const graphics = scene.make.graphics({}, false);
    graphics.fillStyle(0xff5555, 1).fillRect(0, 0, 20, 20);
    graphics.fillStyle(0xffd166, 1).fillRect(4, 4, 12, 12);
    graphics.generateTexture('level-trap-hazard', 20, 20);
    graphics.destroy();
  }
}
