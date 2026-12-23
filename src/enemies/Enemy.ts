// Base enemy sprite for Órbita Cero (T7 / S6). A Phaser.Physics.Arcade.Sprite
// owning one enemy type's HP, armor rule, death event, projectile group and
// update dispatch. Per-type movement/attack patterns live in ./behaviors.ts
// and all rule math in ./enemyLogic.ts. Phaser classes are verified by
// `npm run typecheck` / `npm run build` only.

import Phaser from 'phaser';
import {
  computeDamageTaken,
  enemyTextureKey,
  getEnemyStats,
  type EnemyDeathPayload,
  type EnemyExplosionPayload,
  type EnemyType,
  type Point,
} from './enemyLogic';
import { updateEnemyBehavior } from './behaviors';

export const ENEMY_DEATH_EVENT = 'enemy-death';

export interface EnemySpawnOptions {
  /** Initial facing (1 = right, -1 = left). Default 1. */
  facing?: 1 | -1;
  /** Player position used until setTarget() is called. */
  player?: Point;
}

/** Distinct fallback colours per type (used when the generated texture is absent). */
const FALLBACK_COLORS: Record<EnemyType, number> = {
  grunt: 0x7ec850,
  crawler: 0xb388ff,
  turret: 0xff9f43,
  drone: 0x4dd0e1,
  sniper: 0xff5555,
  heavy: 0x8a8d93,
  kamikaze: 0xff2d78,
  artillery: 0xffd166,
};

export class Enemy extends Phaser.Physics.Arcade.Sprite {
  readonly enemyType: EnemyType;
  readonly stats: ReturnType<typeof getEnemyStats>;
  /** Remaining health; reaches 0 via takeDamage() → die(). */
  hp: number;
  facing: 1 | -1 = 1;
  /** Scene-clock ms of the last attack, or null when never attacked. */
  lastAttackedAt: number | null = null;
  dead = false;
  /** Projectiles owned by this enemy; T9/T13 wire overlaps against these. */
  readonly projectiles: Phaser.Physics.Arcade.Group;
  /** Emits `'explosion'` with an EnemyExplosionPayload (mortar / slam / kamikaze). */
  readonly explosions = new Phaser.Events.EventEmitter();

  private target: Point | null = null;
  private projectilesDestroyed = false;

  constructor(scene: Phaser.Scene, type: EnemyType, x: number, y: number, options: EnemySpawnOptions = {}) {
    const stats = getEnemyStats(type);
    super(scene, x, y, Enemy.resolveTextureKey(scene, type, stats.displayWidth, stats.displayHeight));
    this.enemyType = type;
    this.stats = stats;
    this.hp = stats.hp;
    this.facing = options.facing ?? 1;
    if (options.player) this.target = { ...options.player };
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDisplaySize(stats.displayWidth, stats.displayHeight);
    this.setBodySize(stats.bodyWidth, stats.bodyHeight, true);
    this.setCollideWorldBounds(true);
    this.setFlipX(this.facing === -1);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(!stats.flies);
    body.setMaxVelocity(Math.max(stats.speed * 1.6, 1), stats.flies ? 420 : 900);
    if (stats.stationary) body.setImmovable(true);
    this.projectiles = scene.physics.add.group();
  }

  isDead(): boolean {
    return this.dead;
  }

  setTarget(x: number, y: number): void {
    this.target = { x, y };
  }

  getTarget(): Point | null {
    return this.target ? { ...this.target } : null;
  }

  setFacing(direction: 1 | -1): void {
    this.facing = direction;
    this.setFlipX(direction === -1);
  }

  /** Subscribe to the death event; returns an unsubscribe function. */
  onDeath(callback: (payload: EnemyDeathPayload) => void): () => void {
    this.on(ENEMY_DEATH_EVENT, callback);
    return () => {
      this.off(ENEMY_DEATH_EVENT, callback);
    };
  }

  /**
   * Apply weapon damage. `fromDirection` is the sign of the attacker
   * relative to the enemy (1 = attacker on the right). Returns the HP
   * damage actually dealt after the armored-front rule (0 when dead).
   */
  takeDamage(damage: number, fromDirection: 1 | -1 = 1): number {
    if (this.dead || damage <= 0) return 0;
    const applied = computeDamageTaken(this.enemyType, damage, fromDirection, this.facing);
    this.hp -= applied;
    this.setTint(0xff6666);
    this.scene.time.delayedCall(80, () => {
      if (!this.dead) this.clearTint();
    });
    if (this.hp <= 0) this.die();
    return applied;
  }

  /** Kill the enemy: emit the death event with the score payload, disable the body. */
  die(): void {
    if (this.dead) return;
    this.dead = true;
    this.setVelocity(0, 0);
    const body = this.body as Phaser.Physics.Arcade.Body | null;
    if (body) body.enable = false;
    for (const child of [...this.projectiles.getChildren()]) {
      this.deactivateProjectile(child as Phaser.Physics.Arcade.Sprite);
    }
    this.setVisible(false);
    this.emit(ENEMY_DEATH_EVENT, {
      type: this.enemyType,
      x: this.x,
      y: this.y,
      scoreValue: this.stats.scoreValue,
    } satisfies EnemyDeathPayload);
  }

  update(time: number, delta: number, player?: Point): void {
    if (this.dead) return;
    if (player) this.setTarget(player.x, player.y);
    updateEnemyBehavior(this, time, delta);
    this.cullProjectiles(delta);
  }

  /** Emit an area-damage event for T9/T13 to apply to the player. */
  emitExplosion(x: number, y: number, radius: number, damage: number): void {
    this.explosions.emit('explosion', {
      x,
      y,
      radius,
      damage,
      enemyType: this.enemyType,
    } satisfies EnemyExplosionPayload);
  }

  destroy(fromScene?: boolean): void {
    if (!this.projectilesDestroyed) {
      this.projectilesDestroyed = true;
      this.projectiles.destroy(true);
    }
    this.explosions.removeAllListeners();
    super.destroy(fromScene);
  }

  private cullProjectiles(delta: number): void {
    const bounds = this.scene.physics.world.bounds;
    for (const child of [...this.projectiles.getChildren()]) {
      const projectile = child as Phaser.Physics.Arcade.Sprite;
      if (!projectile.active) continue;
      const body = projectile.body as Phaser.Physics.Arcade.Body | null;
      if (!body) continue;
      const age = (projectile.getData('ageMs') as number ?? 0) + delta;
      projectile.setData('ageMs', age);
      if (
        age >= (projectile.getData('lifetimeMs') as number ?? 3000) ||
        projectile.x < bounds.left ||
        projectile.x > bounds.right ||
        projectile.y < bounds.top ||
        projectile.y > bounds.bottom
      ) {
        this.deactivateProjectile(projectile);
        continue;
      }
      if (projectile.getData('kind') === 'mortar' && (body.blocked.down || body.touching.down)) {
        this.emitExplosion(projectile.x, projectile.y, projectile.getData('explosionRadius') as number, projectile.getData('damage') as number);
        this.deactivateProjectile(projectile);
      }
    }
  }

  private deactivateProjectile(projectile: Phaser.Physics.Arcade.Sprite): void {
    const body = projectile.body as Phaser.Physics.Arcade.Body | null;
    if (body) body.enable = false;
    projectile.setActive(false).setVisible(false);
  }

  /** Generated `enemy-<type>` texture when loaded, else a coloured-rectangle fallback. */
  private static resolveTextureKey(
    scene: Phaser.Scene,
    type: EnemyType,
    width: number,
    height: number,
  ): string {
    const key = enemyTextureKey(type);
    if (scene.textures.exists(key)) return key;
    const fallbackKey = `enemy-fallback-${type}`;
    if (scene.textures.exists(fallbackKey)) return fallbackKey;
    const graphics = scene.make.graphics({}, false);
    graphics.fillStyle(FALLBACK_COLORS[type], 1).fillRect(0, 0, width, height);
    graphics.fillStyle(0xffffff, 0.9).fillRect(0, 0, width, 3);
    graphics.generateTexture(fallbackKey, width, height);
    graphics.destroy();
    return fallbackKey;
  }
}
