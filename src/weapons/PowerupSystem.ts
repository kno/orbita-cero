// Powerup system for Órbita Cero (T6 / S4). Spawns collectible sprites and
// applies the three powerups: speed (timed multiplier), shield (timed
// protection) and extra-life (immediate life via GameState).
// Phaser-light: sprite creation is injected via a `createSprite` callback
// (the scene can use its generated `powerup-<id>` textures /
// BaseScene.loadGeneratedTexture there); the default factory uses the
// generated texture when already loaded and otherwise draws a coloured
// rectangle. All timing uses the `time` argument passed to update()/apply(),
// never Date.now(), so effects are deterministic and testable.
// Verified by `npm run typecheck` and `npm run build` only; expiry math is
// unit-tested in weaponLogic.ts.

import Phaser from 'phaser';
import { getSharedGameState, type GameState } from '../core/GameState';
import { POWERUP_DEFINITIONS, type PowerupId } from './definitions';
import { isEffectActive, shieldActiveAt, speedMultiplierAt } from './weaponLogic';

/** Creates the collectible sprite for a spawned powerup. Return null to skip. */
export type PowerupSpriteFactory = (
  scene: Phaser.Scene,
  powerupId: PowerupId,
  x: number,
  y: number,
) => Phaser.GameObjects.GameObject | null;

/** Display size (px) for pickup sprites, shared with LevelScene weapon pickups. */
export const PICKUP_DISPLAY_SIZE = 44;

const FALLBACK_COLORS: Record<PowerupId, number> = {
  speed: 0x22d3ee,
  shield: 0x60a5fa,
  'extra-life': 0xf472b6,
};

export class PowerupSystem {
  private readonly createSprite: PowerupSpriteFactory;
  private readonly gameState: GameState | undefined;
  private readonly spawned = new Set<Phaser.GameObjects.GameObject>();
  private speedAppliedAt: number | null = null;
  private shieldAppliedAt: number | null = null;
  /** Scene clock in ms, advanced only by update(); apply() reads this. */
  private currentTime = 0;
  private destroyed = false;

  constructor(createSprite?: PowerupSpriteFactory, gameState?: GameState) {
    this.createSprite = createSprite ?? defaultPowerupSpriteFactory;
    this.gameState = gameState;
  }

  /**
   * Spawn a collectible powerup sprite at (x, y) using the injected
   * factory (or the default). Returns the sprite, or null when the
   * factory declines. Collecting is the caller's job: wire an overlap
   * and call apply(powerupId) then destroy() the sprite.
   */
  spawnPowerup(
    scene: Phaser.Scene,
    powerupId: PowerupId,
    x: number,
    y: number,
  ): Phaser.GameObjects.GameObject | null {
    if (this.destroyed) {
      return null;
    }
    const sprite = this.createSprite(scene, powerupId, x, y);
    if (sprite) {
      this.spawned.add(sprite);
    }
    return sprite;
  }

  /**
   * Apply a powerup: speed/shield start a timed effect (and are recorded
   * in GameState); extra-life grants a life immediately via GameState.
   * The effect clock starts at the last time passed to update().
   */
  apply(powerupId: PowerupId): void {
    const state = this.gameState ?? getSharedGameState();
    switch (powerupId) {
      case 'speed':
        this.speedAppliedAt = this.currentTime;
        state.addPowerup('speed');
        break;
      case 'shield':
        this.shieldAppliedAt = this.currentTime;
        state.addPowerup('shield');
        break;
      case 'extra-life':
        state.addPowerup('extra-life');
        break;
    }
  }

  /** Advance the clock and expire timed effects (removing them from GameState once). */
  update(time: number, _delta: number): void {
    this.currentTime = time;
    if (this.speedAppliedAt !== null && !isEffectActive(this.speedAppliedAt, time, POWERUP_DEFINITIONS.speed.durationMs)) {
      this.speedAppliedAt = null;
      (this.gameState ?? getSharedGameState()).removePowerup('speed');
    }
    if (this.shieldAppliedAt !== null && !isEffectActive(this.shieldAppliedAt, time, POWERUP_DEFINITIONS.shield.durationMs)) {
      this.shieldAppliedAt = null;
      (this.gameState ?? getSharedGameState()).removePowerup('shield');
    }
  }

  /** Current speed multiplier: 1.5 while the speed effect is active, else 1. */
  getSpeedMultiplier(): number {
    return speedMultiplierAt(this.speedAppliedAt, this.currentTime, POWERUP_DEFINITIONS.speed.durationMs);
  }

  /** True while the shield effect is active. */
  isShieldActive(): boolean {
    return shieldActiveAt(this.shieldAppliedAt, this.currentTime, POWERUP_DEFINITIONS.shield.durationMs);
  }

  /** Alias for getSpeedMultiplier(). */
  get speedMultiplier(): number {
    return this.getSpeedMultiplier();
  }

  /** Alias for isShieldActive(). */
  get shieldActive(): boolean {
    return this.isShieldActive();
  }

  /** Destroy all spawned collectibles. Does not clear active timed effects. */
  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    for (const sprite of this.spawned) {
      sprite.destroy();
    }
    this.spawned.clear();
  }
}

function defaultPowerupSpriteFactory(
  scene: Phaser.Scene,
  powerupId: PowerupId,
  x: number,
  y: number,
): Phaser.GameObjects.GameObject {
  const textureKey = `powerup-${powerupId}`;
  if (scene.textures.exists(textureKey)) {
    return scene.add.image(x, y, textureKey).setDisplaySize(PICKUP_DISPLAY_SIZE, PICKUP_DISPLAY_SIZE).setInteractive();
  }
  // Fallback until T13 wires preload of powerup textures: a glowing
  // coloured rectangle labelled by the definition's Spanish name.
  return scene.add
    .rectangle(x, y, PICKUP_DISPLAY_SIZE, PICKUP_DISPLAY_SIZE, FALLBACK_COLORS[powerupId])
    .setInteractive()
    .setData('powerupId', powerupId)
    .setData('powerupName', POWERUP_DEFINITIONS[powerupId].displayName);
}
