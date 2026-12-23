// Spawner for Órbita Cero (T8 / S6). Levels (T9) place a boss through
// spawnBoss(); the scene ticks update() each frame. Boss death is forwarded
// via onBossDefeated() — the caller (T9/T10) applies
// GameState.addScore(payload.scoreValue) and level completion. Summons and
// pushes are forwarded via onBossSummon() / onBossPush() so the scene can
// spawn Enemies / apply player knockback without Boss importing T5/T7.

import Phaser from 'phaser';
import { BOSS_DEATH_EVENT, Boss, type BossDeathPayload, type BossPoint, type BossPushPayload, type BossSummonPayload } from './Boss';
import { getBossStats, isBossId, type BossId } from './bossLogic';

export interface BossDefeatedPayload {
  bossId: BossId;
  scoreValue: number;
  level: number;
}

export type BossDefeatedCallback = (payload: BossDefeatedPayload) => void;
export type BossSummonCallback = (payload: BossSummonPayload) => void;
export type BossPushCallback = (payload: BossPushPayload) => void;

export class BossSpawner {
  private readonly bosses: Boss[] = [];
  private readonly defeatedCallbacks = new Set<BossDefeatedCallback>();
  private readonly summonCallbacks = new Set<BossSummonCallback>();
  private readonly pushCallbacks = new Set<BossPushCallback>();
  private player: BossPoint | null = null;

  constructor(player?: BossPoint) {
    if (player) this.player = { ...player };
  }

  /** Set the player position bosses target on each update(). */
  setPlayer(player: BossPoint): void {
    this.player = { ...player };
  }

  /** Spawn one boss. Throws RangeError for an unknown id. Returns the Boss. */
  spawnBoss(scene: Phaser.Scene, bossId: BossId, x: number, y: number): Boss {
    if (!isBossId(bossId)) throw new RangeError(`Unknown boss id: ${String(bossId)}`);
    const boss = new Boss(scene, bossId, x, y);
    if (this.player) boss.setTarget(this.player.x, this.player.y);
    boss.once(BOSS_DEATH_EVENT, (payload: BossDeathPayload) => {
      this.remove(boss);
      const stats = getBossStats(payload.bossId);
      for (const callback of [...this.defeatedCallbacks]) {
        callback({ bossId: payload.bossId, scoreValue: stats.scoreValue, level: stats.level });
      }
    });
    boss.summons.on('summon', (payload: BossSummonPayload) => {
      for (const callback of [...this.summonCallbacks]) callback(payload);
    });
    boss.pushes.on('push', (payload: BossPushPayload) => {
      for (const callback of [...this.pushCallbacks]) callback(payload);
    });
    this.bosses.push(boss);
    return boss;
  }

  /** Tick all living bosses, refreshing their target from the player. */
  update(time: number, delta: number): void {
    for (const boss of [...this.bosses]) {
      if (boss.isDead()) {
        this.remove(boss);
        continue;
      }
      if (this.player) boss.setTarget(this.player.x, this.player.y);
      boss.update(time, delta);
    }
  }

  /** Destroy every spawned boss (and its projectiles). */
  clear(): void {
    for (const boss of [...this.bosses]) boss.destroy();
    this.bosses.length = 0;
  }

  /** Register a defeat callback; returns an unsubscribe function. */
  onBossDefeated(callback: BossDefeatedCallback): () => void {
    this.defeatedCallbacks.add(callback);
    return () => {
      this.defeatedCallbacks.delete(callback);
    };
  }

  /** Register a summon callback (minions / drones); returns an unsubscribe function. */
  onBossSummon(callback: BossSummonCallback): () => void {
    this.summonCallbacks.add(callback);
    return () => {
      this.summonCallbacks.delete(callback);
    };
  }

  /** Register a push callback (blizzard / conveyor); returns an unsubscribe function. */
  onBossPush(callback: BossPushCallback): () => void {
    this.pushCallbacks.add(callback);
    return () => {
      this.pushCallbacks.delete(callback);
    };
  }

  /** Living bosses currently tracked by this spawner. */
  getBosses(): readonly Boss[] {
    return [...this.bosses];
  }

  /** Projectile groups of living bosses (for player overlap wiring). */
  getProjectileGroups(): Phaser.Physics.Arcade.Group[] {
    return this.bosses.map((boss) => boss.projectiles);
  }

  get count(): number {
    return this.bosses.length;
  }

  private remove(boss: Boss): void {
    const index = this.bosses.indexOf(boss);
    if (index >= 0) this.bosses.splice(index, 1);
  }
}
