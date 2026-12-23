// Spawner for Órbita Cero (T7 / S6). Levels (T9) place enemies through
// spawn() / spawnWave(); the scene ticks update() each frame. Death events
// are forwarded via onEnemyDeath() — the caller (T9/T13) applies
// GameState.addScore(payload.scoreValue). Enemy sprites/projectiles are
// added to GameScene's overlap groups by iterating getEnemies().

import Phaser from 'phaser';
import { ENEMY_DEATH_EVENT, Enemy, type EnemySpawnOptions } from './Enemy';
import { isEnemyType, type EnemyDeathPayload, type EnemyType, type Point } from './enemyLogic';

export interface SpawnOptions extends EnemySpawnOptions {
  /** Player position (overrides the spawner's player). */
  player?: Point;
}

export interface SpawnSpec {
  type: EnemyType;
  x: number;
  y: number;
  options?: SpawnOptions;
}

export type EnemyDeathCallback = (payload: EnemyDeathPayload) => void;

export class EnemySpawner {
  private readonly enemies: Enemy[] = [];
  private readonly deathCallbacks = new Set<EnemyDeathCallback>();
  private player: Point | null = null;

  constructor(player?: Point) {
    if (player) this.player = { ...player };
  }

  /** Set the player position enemies target on each update(). */
  setPlayer(player: Point): void {
    this.player = { ...player };
  }

  /** Spawn one enemy. Throws RangeError for an unknown type. Returns the Enemy. */
  spawn(scene: Phaser.Scene, type: EnemyType, x: number, y: number, options: SpawnOptions = {}): Enemy {
    if (!isEnemyType(type)) throw new RangeError(`Unknown enemy type: ${String(type)}`);
    const enemy = new Enemy(scene, type, x, y, options);
    if (options.player) enemy.setTarget(options.player.x, options.player.y);
    else if (this.player) enemy.setTarget(this.player.x, this.player.y);
    enemy.once(ENEMY_DEATH_EVENT, (payload: EnemyDeathPayload) => {
      this.remove(enemy);
      for (const callback of [...this.deathCallbacks]) callback(payload);
    });
    this.enemies.push(enemy);
    return enemy;
  }

  /** Spawn a whole wave from specs. Returns the spawned enemies in order. */
  spawnWave(scene: Phaser.Scene, specs: SpawnSpec[]): Enemy[] {
    return specs.map((spec) => this.spawn(scene, spec.type, spec.x, spec.y, spec.options));
  }

  /** Tick all living enemies, refreshing their target from the player. */
  update(time: number, delta: number): void {
    for (const enemy of [...this.enemies]) {
      if (enemy.isDead()) { this.remove(enemy); continue; }
      if (this.player) enemy.setTarget(this.player.x, this.player.y);
      enemy.update(time, delta);
    }
  }

  /** Destroy every spawned enemy (and its projectiles). */
  clear(): void {
    for (const enemy of [...this.enemies]) enemy.destroy();
    this.enemies.length = 0;
  }

  /** Register a death callback; returns an unsubscribe function. */
  onEnemyDeath(callback: EnemyDeathCallback): () => void {
    this.deathCallbacks.add(callback);
    return () => {
      this.deathCallbacks.delete(callback);
    };
  }

  /** Living enemies currently tracked by this spawner. */
  getEnemies(): readonly Enemy[] {
    return [...this.enemies];
  }

  /** Projectile groups of living enemies (for player overlap wiring). */
  getProjectileGroups(): Phaser.Physics.Arcade.Group[] {
    return this.enemies.map((enemy) => enemy.projectiles);
  }

  get count(): number {
    return this.enemies.length;
  }

  private remove(enemy: Enemy): void {
    const index = this.enemies.indexOf(enemy);
    if (index >= 0) this.enemies.splice(index, 1);
  }
}
