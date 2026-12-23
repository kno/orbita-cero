// Destructible scenery for Órbita Cero (T12 / S10). Crates and barrels
// placed from a fixed per-level pattern (levels.ts is outside T12's edit
// surfaces, so the pattern lives here, keyed by level id and documented
// below). Projectiles break them through WeaponSystem.handleHit(); crates
// take 2 hits, barrels 1 and explode with area damage via the caller's
// onBarrelExplosion hook (LevelScene applies it to enemies/boss/player,
// the same loops its own onExplosion uses). Breaking spawns debris and,
// 35% of the time, drops a random weapon or powerup collected by the
// player on proximity (PowerupSystem.spawnPowerup / Player.setWeapon).
//
// Pattern convention: every entry sits on the ground (GROUND_Y = 656,
// sprite centre 20px above it) between the spawn area and the boss
// arena, spaced so a run crosses at least one cluster per level.

import Phaser from 'phaser';
import type { Player } from '../entities/Player';
import type { PowerupSystem } from '../weapons/PowerupSystem';
import type { WeaponSystem } from '../weapons/WeaponSystem';
import type { PowerupId, WeaponId } from '../config/constants';

/** A destructible kind: crates are solid scenery, barrels explode. */
export type DestructibleKind = 'crate' | 'barrel';

/** Placement in a level pattern (centre coordinates, world space). */
export interface DestructibleSpec {
  x: number;
  y: number;
  kind: DestructibleKind;
}

/** A drop spawned when a destructible breaks. */
export type DestructibleDrop =
  | { kind: 'weapon'; weaponId: WeaponId }
  | { kind: 'powerup'; powerupId: PowerupId };

/** Callbacks LevelScene supplies for effects it owns (area damage, rumble). */
export interface DestructibleHooks {
  /** A barrel exploded; apply area damage to whatever is in radius. */
  onBarrelExplosion?: (x: number, y: number, radius: number, damage: number) => void;
  /** Any destructible broke (for rumble / SFX at the call site). */
  onDestroy?: (spec: DestructibleSpec, exploded: boolean) => void;
}

export const DESTRUCTIBLE_HP: Readonly<Record<DestructibleKind, number>> = {
  crate: 2,
  barrel: 1,
} as const;
export const BARREL_EXPLOSION_RADIUS = 110;
export const BARREL_EXPLOSION_DAMAGE = 3;
export const DESTRUCTIBLE_DROP_CHANCE = 0.35;
const GROUND_TOP_Y = 656; // GAME_HEIGHT - 64, mirrors levels.ts GROUND_Y
const DROP_PICKUP_RADIUS = 44;
const WEAPON_IDS: readonly WeaponId[] = ['conventional', 'multishot', 'laser', 'flamethrower', 'rocket'];
const POWERUP_IDS: readonly PowerupId[] = ['speed', 'shield', 'extra-life'];

/** Fixed per-level pattern. Levels without an entry get no destructibles. */
export const DESTRUCTIBLE_PATTERNS: Readonly<Record<number, readonly DestructibleSpec[]>> = {
  1: [
    { x: 700, y: GROUND_TOP_Y - 20, kind: 'crate' },
    { x: 980, y: GROUND_TOP_Y - 20, kind: 'barrel' },
    { x: 1650, y: GROUND_TOP_Y - 20, kind: 'crate' },
    { x: 2300, y: GROUND_TOP_Y - 20, kind: 'barrel' },
  ],
  2: [
    { x: 640, y: GROUND_TOP_Y - 20, kind: 'crate' },
    { x: 900, y: GROUND_TOP_Y - 20, kind: 'barrel' },
    { x: 1750, y: GROUND_TOP_Y - 20, kind: 'crate' },
    { x: 2400, y: GROUND_TOP_Y - 20, kind: 'barrel' },
    { x: 2900, y: GROUND_TOP_Y - 20, kind: 'crate' },
  ],
  3: [
    { x: 800, y: GROUND_TOP_Y - 20, kind: 'crate' },
    { x: 1300, y: GROUND_TOP_Y - 20, kind: 'barrel' },
    { x: 2100, y: GROUND_TOP_Y - 20, kind: 'crate' },
    { x: 2700, y: GROUND_TOP_Y - 20, kind: 'barrel' },
  ],
  4: [
    { x: 600, y: GROUND_TOP_Y - 20, kind: 'barrel' },
    { x: 1150, y: GROUND_TOP_Y - 20, kind: 'crate' },
    { x: 1900, y: GROUND_TOP_Y - 20, kind: 'barrel' },
    { x: 2550, y: GROUND_TOP_Y - 20, kind: 'crate' },
    { x: 3100, y: GROUND_TOP_Y - 20, kind: 'barrel' },
  ],
  5: [
    { x: 750, y: GROUND_TOP_Y - 20, kind: 'crate' },
    { x: 1450, y: GROUND_TOP_Y - 20, kind: 'crate' },
    { x: 2200, y: GROUND_TOP_Y - 20, kind: 'barrel' },
    { x: 3000, y: GROUND_TOP_Y - 20, kind: 'crate' },
  ],
  6: [
    { x: 650, y: GROUND_TOP_Y - 20, kind: 'crate' },
    { x: 1350, y: GROUND_TOP_Y - 20, kind: 'barrel' },
    { x: 2050, y: GROUND_TOP_Y - 20, kind: 'crate' },
    { x: 2850, y: GROUND_TOP_Y - 20, kind: 'barrel' },
  ],
  7: [
    { x: 700, y: GROUND_TOP_Y - 20, kind: 'barrel' },
    { x: 1200, y: GROUND_TOP_Y - 20, kind: 'crate' },
    { x: 2000, y: GROUND_TOP_Y - 20, kind: 'crate' },
    { x: 2650, y: GROUND_TOP_Y - 20, kind: 'barrel' },
    { x: 3300, y: GROUND_TOP_Y - 20, kind: 'crate' },
  ],
  8: [
    { x: 800, y: GROUND_TOP_Y - 20, kind: 'crate' },
    { x: 1500, y: GROUND_TOP_Y - 20, kind: 'barrel' },
    { x: 2300, y: GROUND_TOP_Y - 20, kind: 'crate' },
    { x: 3100, y: GROUND_TOP_Y - 20, kind: 'barrel' },
  ],
  9: [
    { x: 700, y: GROUND_TOP_Y - 20, kind: 'crate' },
    { x: 1400, y: GROUND_TOP_Y - 20, kind: 'barrel' },
    { x: 2150, y: GROUND_TOP_Y - 20, kind: 'crate' },
    { x: 2900, y: GROUND_TOP_Y - 20, kind: 'barrel' },
  ],
  10: [
    { x: 650, y: GROUND_TOP_Y - 20, kind: 'barrel' },
    { x: 1100, y: GROUND_TOP_Y - 20, kind: 'crate' },
    { x: 1800, y: GROUND_TOP_Y - 20, kind: 'barrel' },
    { x: 2500, y: GROUND_TOP_Y - 20, kind: 'crate' },
    { x: 3200, y: GROUND_TOP_Y - 20, kind: 'barrel' },
    { x: 3800, y: GROUND_TOP_Y - 20, kind: 'crate' },
  ],
} as const;

interface DestructibleState {
  spec: DestructibleSpec;
  sprite: Phaser.Physics.Arcade.Sprite;
  hp: number;
  broken: boolean;
}

interface DropState {
  drop: DestructibleDrop;
  object: { x: number; y: number; active: boolean; destroy(): void };
}

/**
 * Pick the drop for a break, or null. `rng` is injected so the choice is
 * deterministic under test; production callers pass Math.random.
 */
export function chooseDestructibleDrop(rng: () => number): DestructibleDrop | null {
  if (rng() >= DESTRUCTIBLE_DROP_CHANCE) return null;
  if (rng() < 0.5) {
    return { kind: 'weapon', weaponId: WEAPON_IDS[Math.floor(rng() * WEAPON_IDS.length)] ?? 'conventional' };
  }
  return { kind: 'powerup', powerupId: POWERUP_IDS[Math.floor(rng() * POWERUP_IDS.length)] ?? 'speed' };
}

export class Destructibles {
  private readonly scene: Phaser.Scene;
  private readonly hooks: DestructibleHooks;
  private readonly rng: () => number;
  private readonly states: DestructibleState[] = [];
  private readonly drops: DropState[] = [];
  /** Projectiles already counted against each sprite (piercing hits once). */
  private readonly hitProjectiles = new Map<Phaser.Physics.Arcade.Sprite, Set<Phaser.Physics.Arcade.Sprite>>();
  private player: Player | null = null;
  private powerupSystem: PowerupSystem | null = null;
  private destroyed = false;

  constructor(scene: Phaser.Scene, hooks: DestructibleHooks = {}, rng: () => number = Math.random) {
    this.scene = scene;
    this.hooks = hooks;
    this.rng = rng;
  }

  /** Place the pattern for `levelId` and wire projectiles to it. */
  place(
    levelId: number,
    weaponSystem: WeaponSystem,
    player: Player,
    powerupSystem: PowerupSystem,
  ): void {
    this.player = player;
    this.powerupSystem = powerupSystem;
    Destructibles.ensureTextures(this.scene);
    for (const spec of DESTRUCTIBLE_PATTERNS[levelId] ?? []) {
      const sprite = this.scene.physics.add
        .sprite(spec.x, spec.y, spec.kind === 'barrel' ? 'destructible-barrel' : 'destructible-crate')
        .setDepth(3)
        .setImmovable(true);
      (sprite.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
      this.states.push({ spec, sprite, hp: DESTRUCTIBLE_HP[spec.kind], broken: false });
      this.scene.physics.add.overlap(weaponSystem.projectiles, sprite, (projectile) => {
        this.onProjectileHit(weaponSystem, projectile as Phaser.Physics.Arcade.Sprite, sprite);
      });
    }
  }

  /** Collect drops the player walks into. Call once per frame. */
  update(): void {
    if (this.destroyed || !this.player || !this.powerupSystem) return;
    for (let index = this.drops.length - 1; index >= 0; index -= 1) {
      const entry = this.drops[index]!;
      if (!entry.object.active) {
        this.drops.splice(index, 1);
        continue;
      }
      if (Math.hypot(this.player.x - entry.object.x, this.player.y - entry.object.y) >= DROP_PICKUP_RADIUS) continue;
      if (entry.drop.kind === 'weapon') {
        this.player.setWeapon(entry.drop.weaponId);
      } else {
        this.powerupSystem.apply(entry.drop.powerupId);
      }
      entry.object.destroy();
      this.drops.splice(index, 1);
    }
  }

  /** Destroy every sprite and drop. Safe to call more than once. */
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    for (const state of this.states) {
      if (state.sprite.active) state.sprite.destroy();
    }
    this.states.length = 0;
    for (const entry of this.drops) entry.object.destroy();
    this.drops.length = 0;
  }

  private onProjectileHit(
    weaponSystem: WeaponSystem,
    projectile: Phaser.Physics.Arcade.Sprite,
    sprite: Phaser.Physics.Arcade.Sprite,
  ): void {
    const state = this.states.find((candidate) => candidate.sprite === sprite);
    if (!state || state.broken || this.destroyed || !projectile.active) return;
    let seen = this.hitProjectiles.get(sprite);
    if (!seen) {
      seen = new Set();
      this.hitProjectiles.set(sprite, seen);
    }
    if (seen.has(projectile)) return;
    seen.add(projectile);
    // Route through the shared hit pipeline first: LevelScene's onHit
    // ignores non-enemy targets, and handleHit consumes the projectile.
    // Its return value is not used: piercing projectiles return false
    // (not consumed) yet still count as a hit.
    weaponSystem.handleHit(projectile, sprite);
    state.hp -= Math.max(1, (projectile.getData('damage') as number) || 1);
    if (state.hp <= 0) this.breakDestructible(state);
  }

  private breakDestructible(state: DestructibleState): void {
    if (state.broken) return;
    state.broken = true;
    const { spec, sprite } = state;
    const exploded = spec.kind === 'barrel';
    this.spawnDebris(sprite.x, sprite.y, exploded ? 0xff6b35 : 0x9c6b30);
    sprite.destroy();
    this.hooks.onDestroy?.(spec, exploded);
    if (exploded) {
      this.hooks.onBarrelExplosion?.(spec.x, spec.y, BARREL_EXPLOSION_RADIUS, BARREL_EXPLOSION_DAMAGE);
      // Chain-destroy neighbouring destructibles in the blast radius.
      for (const other of [...this.states]) {
        if (!other.broken && other.sprite.active
          && Math.hypot(other.sprite.x - spec.x, other.sprite.y - spec.y) <= BARREL_EXPLOSION_RADIUS) {
          this.breakDestructible(other);
        }
      }
    }
    this.maybeDrop(spec);
  }

  private maybeDrop(spec: DestructibleSpec): void {
    if (!this.powerupSystem || !this.scene) return;
    const drop = chooseDestructibleDrop(this.rng);
    if (!drop) return;
    if (drop.kind === 'powerup') {
      const object = this.powerupSystem.spawnPowerup(this.scene, drop.powerupId, spec.x, spec.y);
      if (object) {
        // SAFETY: PowerupSystem's factory returns an Image or Rectangle, both
        // carrying x/y/active/destroy; the declared GameObject return type hides that.
        this.drops.push({ drop, object: object as unknown as DropState['object'] });
      }
    } else {
      const object = this.scene.add.rectangle(spec.x, spec.y, 32, 32, 0xffd166).setDepth(3);
      // SAFETY: Rectangle carries x/y/active/destroy; the DropState object
      // type is exactly that surface, narrowed only for drop bookkeeping.
      this.drops.push({ drop, object: object as unknown as DropState['object'] });
    }
  }

  private spawnDebris(x: number, y: number, color: number): void {
    for (let index = 0; index < 6; index += 1) {
      const piece = this.scene.add.rectangle(x, y, 8, 8, color).setDepth(4);
      const angle = (index / 6) * Math.PI * 2 + this.rng() * 0.5;
      this.scene.tweens.add({
        targets: piece,
        x: x + Math.cos(angle) * (36 + this.rng() * 28),
        y: y + Math.sin(angle) * (36 + this.rng() * 28) - 12,
        alpha: 0,
        rotation: this.rng() * Math.PI * 2,
        duration: 450,
        onComplete: () => piece.destroy(),
      });
    }
  }

  private static ensureTextures(scene: Phaser.Scene): void {
    if (!scene.textures.exists('destructible-crate')) {
      const graphics = scene.make.graphics({}, false);
      graphics.fillStyle(0x9c6b30, 1).fillRect(0, 0, 40, 40);
      graphics.fillStyle(0x6b4a1f, 1).fillRect(18, 0, 4, 40).fillRect(0, 18, 40, 4);
      graphics.fillStyle(0xc98f42, 1).fillRect(2, 2, 36, 36);
      graphics.fillStyle(0x6b4a1f, 1).fillRect(18, 2, 4, 36).fillRect(2, 18, 36, 4);
      graphics.generateTexture('destructible-crate', 40, 40);
      graphics.destroy();
    }
    if (!scene.textures.exists('destructible-barrel')) {
      const graphics = scene.make.graphics({}, false);
      graphics.fillStyle(0xd63b2f, 1).fillRect(0, 0, 32, 44);
      graphics.fillStyle(0x8f1d16, 1).fillRect(0, 8, 32, 4).fillRect(0, 32, 32, 4);
      graphics.fillStyle(0xffd166, 1).fillRect(10, 18, 12, 12);
      graphics.generateTexture('destructible-barrel', 32, 44);
      graphics.destroy();
    }
  }
}
