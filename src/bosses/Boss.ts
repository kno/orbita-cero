// Base boss sprite for Órbita Cero (T8 / S6). A Phaser.Physics.Arcade.Sprite
// owning one boss's HP, damage, death / phase events, projectile group and
// update dispatch. Per-boss attack patterns live in ./patterns.ts and all
// rule math in ./bossLogic.ts. Phaser classes are verified by
// `npm run typecheck` / `npm run build` only.

import Phaser from 'phaser';
import {
  bossDamageTaken,
  bossTextureKeys,
  determineNucleusPhaseByHp,
  getBossStats,
  shouldSplitMutante,
  type BossId,
  type BossStats,
  type NucleusPhase,
} from './bossLogic';
import { createBossPattern, type BossPatternController } from './patterns';

export const BOSS_DEATH_EVENT = 'boss-death';
export const BOSS_PHASE_CHANGE_EVENT = 'boss-phase-change';
export const BOSS_SPLIT_EVENT = 'boss-split';

export interface BossPoint {
  x: number;
  y: number;
}

export interface BossDeathPayload {
  bossId: BossId;
  level: number;
  x: number;
  y: number;
  scoreValue: number;
}

export interface BossPhaseChangePayload {
  bossId: BossId;
  phase: NucleusPhase;
  previousPhase: NucleusPhase;
  hp: number;
  maxHp: number;
}

export interface BossSplitPayload {
  bossId: BossId;
  x: number;
  y: number;
  forms: BossPoint[];
}

export interface BossSummonPayload {
  bossId: BossId;
  kind: 'crawler' | 'drone' | 'minion';
  x: number;
  y: number;
}

export interface BossExplosionPayload {
  x: number;
  y: number;
  radius: number;
  damage: number;
  bossId: BossId;
}

export interface BossPushPayload {
  x: number;
  y: number;
  direction: 1 | -1;
  force: number;
  kind: 'blizzard' | 'conveyor' | 'shockwave';
}

export interface BossProjectileOptions {
  kind?: string;
  damage?: number;
  lifetimeMs?: number;
  gravity?: boolean;
  explosionRadius?: number;
}

const PROJECTILE_TEXTURES: Record<string, string> = {
  debris: 'boss-debris',
  stalactite: 'boss-debris',
  mine: 'boss-debris',
  mortar: 'boss-mortar',
  shell: 'boss-mortar',
};

export class Boss extends Phaser.Physics.Arcade.Sprite {
  readonly bossId: BossId;
  readonly stats: BossStats;
  readonly maxHp: number;
  hp: number;
  dead = false;
  facing: 1 | -1 = 1;
  /** Scene-clock ms of the last attack, or null when never attacked. */
  lastAttackedAt: number | null = null;
  /** Núcleo phase (1 for every other boss). */
  phase: NucleusPhase = 1;
  /** True once the Mutante Alfa has split into two smaller forms. */
  isSplitForm = false;
  /** Live projectiles; T9/T13 wire player overlaps against this group. */
  readonly projectiles: Phaser.Physics.Arcade.Group;
  /** Emits `'explosion'` with a BossExplosionPayload (slam / shockwave). */
  readonly explosions = new Phaser.Events.EventEmitter();
  /** Emits `'summon'` with a BossSummonPayload for minions / drones. */
  readonly summons = new Phaser.Events.EventEmitter();
  /** Emits `'push'` with a BossPushPayload (blizzard / conveyor). */
  readonly pushes = new Phaser.Events.EventEmitter();
  /** Laser-sweep visuals; patterns draw into it and call clearLaser(). */
  laser: Phaser.GameObjects.Graphics;

  private readonly pattern: BossPatternController;
  private target: BossPoint | null = null;
  private coreExposed = false;
  private splitDone = false;
  private nameLabel: Phaser.GameObjects.Text | null = null;
  private projectilesDestroyed = false;

  constructor(scene: Phaser.Scene, bossId: BossId, x: number, y: number) {
    const stats = getBossStats(bossId);
    const resolved = Boss.resolveTextureKey(scene, bossId, 1, stats);
    super(scene, x, y, resolved.key);
    this.bossId = bossId;
    this.stats = stats;
    this.maxHp = stats.hp;
    this.hp = stats.hp;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDisplaySize(stats.displayWidth, stats.displayHeight);
    this.setBodySize(stats.bodyWidth, stats.bodyHeight, true);
    this.setCollideWorldBounds(true);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(!stats.flies);
    body.setMaxVelocity(Math.max(stats.speed * 3, 200), stats.flies ? 420 : 900);
    if (stats.stationary) body.setImmovable(true);
    this.projectiles = scene.physics.add.group();
    this.laser = scene.add.graphics().setDepth(25);
    this.pattern = createBossPattern(bossId);
    if (resolved.fallback) {
      this.nameLabel = scene.add.text(x, y - stats.displayHeight / 2 - 16, stats.displayName, {
        fontFamily: 'sans-serif',
        fontSize: '14px',
        color: '#ffffff',
        backgroundColor: 'rgba(0, 0, 0, 0.55)',
        padding: { x: 6, y: 3 },
      }).setOrigin(0.5).setDepth(26);
    }
  }

  get level(): number {
    return this.stats.level;
  }

  get isCoreExposed(): boolean {
    return this.coreExposed;
  }

  isDead(): boolean {
    return this.dead;
  }

  setTarget(x: number, y: number): void {
    this.target = { x, y };
  }

  getTarget(): BossPoint | null {
    return this.target ? { ...this.target } : null;
  }

  setFacing(direction: 1 | -1): void {
    this.facing = direction;
    this.setFlipX(direction === -1);
  }

  /** Subscribe to death; returns an unsubscribe function. */
  onDeath(callback: (payload: BossDeathPayload) => void): () => void {
    this.on(BOSS_DEATH_EVENT, callback);
    return () => {
      this.off(BOSS_DEATH_EVENT, callback);
    };
  }

  /** Subscribe to final-boss phase changes; returns an unsubscribe function. */
  onPhaseChange(callback: (payload: BossPhaseChangePayload) => void): () => void {
    this.on(BOSS_PHASE_CHANGE_EVENT, callback);
    return () => {
      this.off(BOSS_PHASE_CHANGE_EVENT, callback);
    };
  }

  onSplit(callback: (payload: BossSplitPayload) => void): () => void {
    this.on(BOSS_SPLIT_EVENT, callback);
    return () => {
      this.off(BOSS_SPLIT_EVENT, callback);
    };
  }

  setCoreExposed(exposed: boolean): void {
    this.coreExposed = exposed;
  }

  /**
   * Apply weapon damage. `fromDirection` is the sign of the attacker
   * relative to the boss (1 = attacker on the right). Returns the HP
   * damage actually dealt (double in phase 3 while the core is exposed,
   * 0 when dead / non-positive). Drives phase changes and the split.
   */
  takeDamage(damage: number, fromDirection: 1 | -1 = 1): number {
    void fromDirection;
    if (this.dead || damage <= 0) return 0;
    const applied = bossDamageTaken(this.bossId, damage, this.hp, this.maxHp, this.coreExposed);
    this.hp -= applied;
    this.setTint(0xff6666);
    this.scene.time.delayedCall(80, () => {
      if (!this.dead) this.clearTint();
    });
    if (this.bossId === 'nucleo') this.checkPhaseChange();
    if (this.bossId === 'mutante-alfa' && !this.splitDone && this.hp > 0 && shouldSplitMutante(this.hp, this.maxHp)) {
      this.splitDone = true;
      this.isSplitForm = true;
      this.setDisplaySize(this.stats.displayWidth * 0.6, this.stats.displayHeight * 0.6);
      this.setBodySize(Math.round(this.stats.bodyWidth * 0.6), Math.round(this.stats.bodyHeight * 0.6), true);
      this.emit(BOSS_SPLIT_EVENT, {
        bossId: this.bossId,
        x: this.x,
        y: this.y,
        forms: [
          { x: this.x - 60, y: this.y },
          { x: this.x + 60, y: this.y },
        ],
      } satisfies BossSplitPayload);
    }
    if (this.hp <= 0) this.die();
    return applied;
  }

  /** Kill the boss: emit the death event with the score payload, disable the body. */
  die(): void {
    if (this.dead) return;
    this.dead = true;
    this.setVelocity(0, 0);
    const body = this.body as Phaser.Physics.Arcade.Body | null;
    if (body) body.enable = false;
    for (const child of [...this.projectiles.getChildren()]) {
      this.deactivateProjectile(child as Phaser.Physics.Arcade.Sprite);
    }
    this.clearLaser();
    this.nameLabel?.destroy();
    this.nameLabel = null;
    this.setVisible(false);
    this.emit(BOSS_DEATH_EVENT, {
      bossId: this.bossId,
      level: this.stats.level,
      x: this.x,
      y: this.y,
      scoreValue: this.stats.scoreValue,
    } satisfies BossDeathPayload);
  }

  update(time: number, delta: number, player?: BossPoint): void {
    if (this.dead) return;
    if (player) this.setTarget(player.x, player.y);
    this.pattern.update(this, time, delta);
    this.cullProjectiles(delta);
    if (this.nameLabel) {
      this.nameLabel.setPosition(this.x, this.y - this.displayHeight / 2 - 16);
    }
  }

  /** Spawn one projectile into this boss's group (patterns only). */
  fireProjectile(x: number, y: number, vx: number, vy: number, options: BossProjectileOptions = {}): Phaser.Physics.Arcade.Sprite | null {
    Boss.ensureProjectileTextures(this.scene);
    const kind = options.kind ?? 'bolt';
    const texture = PROJECTILE_TEXTURES[kind] ?? 'boss-projectile';
    const projectile = this.projectiles.get(x, y, texture) as Phaser.Physics.Arcade.Sprite | null;
    if (!projectile) return null;
    projectile.enableBody(true, x, y, true, true);
    projectile.setActive(true).setVisible(true);
    projectile.setDepth(15);
    projectile.setVelocity(vx, vy);
    const body = projectile.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(options.gravity ?? false);
    body.setImmovable(true);
    body.setCollideWorldBounds(false);
    projectile.setData('damage', options.damage ?? this.stats.damage);
    projectile.setData('kind', kind);
    projectile.setData('explosionRadius', options.explosionRadius ?? 0);
    projectile.setData('lifetimeMs', options.lifetimeMs ?? 3000);
    projectile.setData('ageMs', 0);
    projectile.setData('bossId', this.bossId);
    return projectile;
  }

  /** Draw a laser line from (fromX, fromY) along `angle` for `length` px. */
  drawLaser(fromX: number, fromY: number, angle: number, length: number, color = 0xff2d78): void {
    this.laser.clear();
    this.laser.lineStyle(4, color, 0.95);
    this.laser.lineBetween(fromX, fromY, fromX + Math.cos(angle) * length, fromY + Math.sin(angle) * length);
  }

  clearLaser(): void {
    this.laser.clear();
  }

  /** Area-damage event for T9/T13 to apply to the player (shockwave / slam). */
  emitExplosion(x: number, y: number, radius: number, damage: number): void {
    this.explosions.emit('explosion', {
      x,
      y,
      radius,
      damage,
      bossId: this.bossId,
    } satisfies BossExplosionPayload);
  }

  /** Ask the scene (via BossSpawner) to spawn a minion / drone. */
  emitSummon(kind: BossSummonPayload['kind'], x: number, y: number): void {
    this.summons.emit('summon', { bossId: this.bossId, kind, x, y } satisfies BossSummonPayload);
  }

  /** Ask the scene (via BossSpawner) to push the player. */
  emitPush(x: number, y: number, direction: 1 | -1, force: number, kind: BossPushPayload['kind']): void {
    this.pushes.emit('push', { x, y, direction, force, kind } satisfies BossPushPayload);
  }

  destroy(fromScene?: boolean): void {
    if (!this.projectilesDestroyed) {
      this.projectilesDestroyed = true;
      this.projectiles.destroy(true);
    }
    this.laser.destroy();
    this.nameLabel?.destroy();
    this.explosions.removeAllListeners();
    this.summons.removeAllListeners();
    this.pushes.removeAllListeners();
    super.destroy(fromScene);
  }

  private checkPhaseChange(): void {
    const next = determineNucleusPhaseByHp(this.hp, this.maxHp);
    if (next === this.phase) return;
    const previousPhase = this.phase;
    this.phase = next;
    this.applyPhaseTexture(next);
    this.emit(BOSS_PHASE_CHANGE_EVENT, {
      bossId: this.bossId,
      phase: next,
      previousPhase,
      hp: this.hp,
      maxHp: this.maxHp,
    } satisfies BossPhaseChangePayload);
  }

  private applyPhaseTexture(phase: NucleusPhase): void {
    const resolved = Boss.resolveTextureKey(this.scene, this.bossId, phase, this.stats);
    this.setTexture(resolved.key);
  }

  private cullProjectiles(delta: number): void {
    const bounds = this.scene.physics.world.bounds;
    for (const child of [...this.projectiles.getChildren()]) {
      const projectile = child as Phaser.Physics.Arcade.Sprite;
      if (!projectile.active) continue;
      const body = projectile.body as Phaser.Physics.Arcade.Body | null;
      if (!body) continue;
      const age = ((projectile.getData('ageMs') as number) ?? 0) + delta;
      projectile.setData('ageMs', age);
      if (
        age >= ((projectile.getData('lifetimeMs') as number) ?? 3000) ||
        projectile.x < bounds.left ||
        projectile.x > bounds.right ||
        projectile.y < bounds.top ||
        projectile.y > bounds.bottom
      ) {
        this.deactivateProjectile(projectile);
        continue;
      }
      const kind = projectile.getData('kind') as string;
      if ((kind === 'mortar' || kind === 'shell' || kind === 'debris' || kind === 'stalactite') && (body.blocked.down || body.touching.down)) {
        this.emitExplosion(projectile.x, projectile.y, (projectile.getData('explosionRadius') as number) ?? 0, projectile.getData('damage') as number);
        this.deactivateProjectile(projectile);
      }
    }
  }

  private deactivateProjectile(projectile: Phaser.Physics.Arcade.Sprite): void {
    const body = projectile.body as Phaser.Physics.Arcade.Body | null;
    if (body) body.enable = false;
    projectile.setActive(false).setVisible(false);
  }

  /** Generated texture when loaded, else a large coloured shape + name label. */
  private static resolveTextureKey(
    scene: Phaser.Scene,
    bossId: BossId,
    phase: NucleusPhase,
    stats: BossStats,
  ): { key: string; fallback: boolean } {
    for (const candidate of bossTextureKeys(bossId, phase)) {
      if (scene.textures.exists(candidate)) return { key: candidate, fallback: false };
    }
    const fallbackKey = bossId === 'nucleo' ? `boss-fallback-nucleus-${phase}` : `boss-fallback-${bossId}`;
    if (scene.textures.exists(fallbackKey)) return { key: fallbackKey, fallback: true };
    const graphics = scene.make.graphics({}, false);
    graphics.fillStyle(stats.fallbackColor, 1).fillRoundedRect(0, 0, stats.displayWidth, stats.displayHeight, 12);
    graphics.lineStyle(4, 0xffffff, 0.9).strokeRoundedRect(2, 2, stats.displayWidth - 4, stats.displayHeight - 4, 10);
    graphics.fillStyle(0xffffff, 0.35).fillCircle(stats.displayWidth / 2, stats.displayHeight / 2, Math.min(stats.displayWidth, stats.displayHeight) / 5);
    graphics.generateTexture(fallbackKey, stats.displayWidth, stats.displayHeight);
    graphics.destroy();
    return { key: fallbackKey, fallback: true };
  }

  private static ensureProjectileTextures(scene: Phaser.Scene): void {
    if (!scene.textures.exists('boss-projectile')) {
      const graphics = scene.make.graphics({}, false);
      graphics.fillStyle(0xff6b6b, 1).fillRect(0, 0, 14, 6);
      graphics.generateTexture('boss-projectile', 14, 6);
      graphics.destroy();
    }
    if (!scene.textures.exists('boss-mortar')) {
      const graphics = scene.make.graphics({}, false);
      graphics.fillStyle(0xff9f43, 1).fillRect(0, 0, 12, 12);
      graphics.fillStyle(0xffe066, 1).fillRect(2, 2, 8, 8);
      graphics.generateTexture('boss-mortar', 12, 12);
      graphics.destroy();
    }
    if (!scene.textures.exists('boss-debris')) {
      const graphics = scene.make.graphics({}, false);
      graphics.fillStyle(0xcccccc, 1).fillRect(0, 0, 14, 14);
      graphics.fillStyle(0x666666, 1).fillRect(3, 3, 8, 8);
      graphics.generateTexture('boss-debris', 14, 14);
      graphics.destroy();
    }
  }
}
