// Weapon system for Órbita Cero (T6 / S4). Owns projectile creation,
// cooldown, update/culling and hit registration for the five weapons.
// Phaser-dependent: verified by `npm run typecheck` and `npm run build`
// only; cooldown/spread/explosion math is unit-tested in weaponLogic.ts.
//
// Hit flow for T5/T7/T8: wire
//   scene.physics.add.overlap(weaponSystem.projectiles, targets, (obj, target) => {
//     weaponSystem.handleHit(obj as WeaponProjectile, target);
//   });
// handleHit dispatches registered onHit callbacks, emits on the public
// `explosions` emitter for area damage, then consumes piercing or
// non-piercing projectiles as appropriate.
//
// Projectile visuals: uses the generated `weapon-<id>` textures when they
// have been loaded (see BaseScene.loadGeneratedTexture in preload). T4 only
// preloads validation assets, so until T13 wires full preload this system
// falls back to a generated glowing rectangle texture per weapon — the
// fallback is created once per weapon and is visually distinct per weapon.

import Phaser from 'phaser';
import { getSharedGameState } from '../core/GameState';
import { WEAPON_DEFINITIONS, type WeaponId } from './definitions';
import {
  computeSpreadDirections,
  hasExceededRange,
  isCooldownReady,
  isOutsideWorld,
  isValidFireDirection,
  type FireDirection,
  type UnitVector,
} from './weaponLogic';

/** A live projectile: an arcade sprite carrying its weapon data via setData. */
export type WeaponProjectile = Phaser.Physics.Arcade.Sprite;

export type HitTarget = Phaser.Types.Physics.Arcade.ArcadeColliderType;

export type HitCallback = (projectile: WeaponProjectile, target: HitTarget) => void;

export interface ExplosionPayload {
  x: number;
  y: number;
  radius: number;
  damage: number;
  weaponId: WeaponId;
  projectile: WeaponProjectile;
}

const FALLBACK_COLORS: Record<WeaponId, number> = {
  conventional: 0xffe066,
  multishot: 0xff9f43,
  laser: 0xff2d78,
  flamethrower: 0xff6b35,
  rocket: 0x4dd0e1,
};

const FALLBACK_SIZES: Record<WeaponId, { width: number; height: number }> = {
  conventional: { width: 16, height: 6 },
  multishot: { width: 16, height: 6 },
  laser: { width: 28, height: 4 },
  flamethrower: { width: 12, height: 12 },
  rocket: { width: 22, height: 10 },
};

/** Downward acceleration applied to rockets so they arc (homing-lite arc). */
const ROCKET_ARC_ACCELERATION = 320;

export class WeaponSystem {
  /** Live projectiles; wire overlaps against this group from T5/T7/T8. */
  readonly projectiles: Phaser.Physics.Arcade.Group;
  /**
   * Emits `'explosion'` with an ExplosionPayload when an explosive
   * projectile is consumed by a hit. Area-damage application is the
   * caller's job (enemies are owned by T7/T8).
   */
  readonly explosions = new Phaser.Events.EventEmitter();

  private readonly scene: Phaser.Scene;
  private readonly owner: Phaser.Physics.Arcade.Sprite;
  private readonly hitCallbacks: HitCallback[] = [];
  private readonly hitTargetsByProjectile = new Map<WeaponProjectile, Set<unknown>>();
  private weaponId: WeaponId;
  private lastFiredAt: number | null = null;
  /** Scene clock in ms, advanced only by update(); fire() reads this. */
  private currentTime = 0;
  private destroyed = false;

  constructor(scene: Phaser.Scene, owner: Phaser.Physics.Arcade.Sprite) {
    this.scene = scene;
    this.owner = owner;
    this.weaponId = getSharedGameState().weaponId;
    this.projectiles = scene.physics.add.group();
  }

  /** Switch weapon and sync GameState. Cooldown state is reset. */
  setWeapon(weaponId: WeaponId): void {
    this.weaponId = weaponId;
    this.lastFiredAt = null;
    getSharedGameState().setWeapon(weaponId);
  }

  getWeaponId(): WeaponId {
    return this.weaponId;
  }

  /**
   * Fire the current weapon in `direction` (eight-way, non-zero).
   * Returns false on invalid direction or when still on cooldown. The
   * cooldown clock is the time last passed to update().
   */
  fire(direction: FireDirection): boolean {
    if (this.destroyed || !isValidFireDirection(direction)) {
      return false;
    }
    const definition = WEAPON_DEFINITIONS[this.weaponId];
    if (!isCooldownReady(this.lastFiredAt, this.currentTime, definition.cooldownMs)) {
      return false;
    }
    const vectors = computeSpreadDirections(direction, definition.count, definition.spreadDegrees);
    if (vectors.length === 0) {
      return false;
    }
    for (const vector of vectors) {
      this.spawnProjectile(vector);
    }
    this.lastFiredAt = this.currentTime;
    return true;
  }

  /** Advance the clock, apply rocket arcs and cull spent projectiles. */
  update(time: number, delta: number): void {
    this.currentTime = time;
    const bounds = this.scene.physics.world.bounds;
    for (const child of [...this.projectiles.getChildren()]) {
      const projectile = child as WeaponProjectile;
      if (!projectile.active) {
        continue;
      }
      const body = projectile.body as Phaser.Physics.Arcade.Body | null;
      if (!body) {
        continue;
      }
      const age = (projectile.getData('ageMs') as number) + delta;
      const travelled = (projectile.getData('travelled') as number) + body.speed * (delta / 1000);
      projectile.setData('ageMs', age);
      projectile.setData('travelled', travelled);

      if (projectile.getData('weaponId') === 'rocket') {
        body.velocity.y += (ROCKET_ARC_ACCELERATION * delta) / 1000;
      }

      const lifetimeMs = projectile.getData('lifetimeMs') as number;
      if (
        (lifetimeMs > 0 && age >= lifetimeMs) ||
        hasExceededRange(travelled, projectile.getData('range') as number) ||
        isOutsideWorld(projectile.x, projectile.y, bounds.right, bounds.bottom)
      ) {
        this.consume(projectile);
      }
    }
  }

  /** Register a hit callback invoked by handleHit() for every hit. */
  onHit(callback: HitCallback): void {
    this.hitCallbacks.push(callback);
  }

  /** Register an explosion listener (same as explosions.on('explosion', …)). */
  onExplosion(callback: (payload: ExplosionPayload) => void): void {
    this.explosions.on('explosion', callback);
  }

  /**
   * Dispatch a hit between a projectile and a collider target. Invokes all
   * onHit callbacks; explosive projectiles emit on `explosions` and are
   * consumed, piercing projectiles survive (but never hit the same target
   * twice), and ordinary projectiles are consumed. Returns true when the
   * projectile was consumed.
   */
  handleHit(projectile: WeaponProjectile, target: HitTarget): boolean {
    if (!projectile.active) {
      return false;
    }
    const seen = this.hitTargetsByProjectile.get(projectile);
    if (seen?.has(target)) {
      return false;
    }
    for (const callback of this.hitCallbacks) {
      callback(projectile, target);
    }
    const explosionRadius = projectile.getData('explosionRadius') as number;
    if (explosionRadius > 0) {
      this.explosions.emit('explosion', {
        x: projectile.x,
        y: projectile.y,
        radius: explosionRadius,
        damage: projectile.getData('damage') as number,
        weaponId: projectile.getData('weaponId') as WeaponId,
        projectile,
      });
      this.consume(projectile);
      return true;
    }
    if (projectile.getData('pierces') as boolean) {
      if (!seen) {
        this.hitTargetsByProjectile.set(projectile, new Set([target]));
      } else {
        seen.add(target);
      }
      return false;
    }
    this.consume(projectile);
    return true;
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    this.hitCallbacks.length = 0;
    this.hitTargetsByProjectile.clear();
    this.explosions.removeAllListeners();
    this.projectiles.destroy(true);
  }

  private spawnProjectile(vector: UnitVector): void {
    const definition = WEAPON_DEFINITIONS[this.weaponId];
    const x = this.owner.x + vector.x * 28;
    const y = this.owner.y + vector.y * 20;
    const textureKey = this.resolveTextureKey(definition.textureKey);
    const projectile = this.projectiles.get(x, y, textureKey) as WeaponProjectile | null;
    if (!projectile) {
      return;
    }
    projectile.enableBody(true, x, y, true, true);
    projectile.setActive(true).setVisible(true);
    projectile.setDepth(10);
    projectile.setRotation(Math.atan2(vector.y, vector.x));
    projectile.setVelocity(vector.x * definition.projectileSpeed, vector.y * definition.projectileSpeed);
    const body = projectile.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setImmovable(true);
    body.setCollideWorldBounds(false);
    projectile.setData('weaponId', definition.id);
    projectile.setData('damage', definition.damage);
    projectile.setData('pierces', definition.pierces);
    projectile.setData('explosionRadius', definition.explosionRadius);
    projectile.setData('range', definition.range);
    projectile.setData('lifetimeMs', definition.lifetimeMs);
    projectile.setData('ageMs', 0);
    projectile.setData('travelled', 0);
    this.hitTargetsByProjectile.delete(projectile);
  }

  private consume(projectile: WeaponProjectile): void {
    this.hitTargetsByProjectile.delete(projectile);
    const body = projectile.body as Phaser.Physics.Arcade.Body | null;
    if (body) {
      body.enable = false;
    }
    projectile.setActive(false).setVisible(false);
  }

  /** Generated texture when loaded, otherwise a one-time glowing fallback. */
  private resolveTextureKey(textureKey: string): string {
    if (this.scene.textures.exists(textureKey)) {
      return textureKey;
    }
    const fallbackKey = `weapon-fallback-${textureKey}`;
    if (this.scene.textures.exists(fallbackKey)) {
      return fallbackKey;
    }
    const weaponId = this.weaponId;
    const { width, height } = FALLBACK_SIZES[weaponId];
    const graphics = this.scene.make.graphics({}, false);
    graphics.fillStyle(FALLBACK_COLORS[weaponId], 1).fillRect(0, 0, width, height);
    graphics.fillStyle(0xffffff, 0.9).fillRect(0, 0, width, 2);
    graphics.generateTexture(fallbackKey, width, height);
    graphics.destroy();
    return fallbackKey;
  }
}
