// Physics helpers for Órbita Cero (T4 / S3). Thin wrappers over Phaser's
// arcade physics — no custom engine. Gravity presets come from
// src/config/constants.ts so tuning lives in one place.

import Phaser from 'phaser';
import { PHYSICS } from '../config/constants';

export const GRAVITY_PRESETS = {
  /** Normal gravity for levels 1-8 and 10. */
  normal: { y: PHYSICS.GRAVITY_Y, jumpVelocity: PHYSICS.JUMP_VELOCITY, maxFallVelocity: PHYSICS.MAX_FALL_VELOCITY },
  /** Reduced gravity for level 9 (spaceship). */
  lowGravity: { y: PHYSICS.LOW_GRAVITY_Y, jumpVelocity: PHYSICS.LOW_GRAVITY_JUMP_VELOCITY, maxFallVelocity: PHYSICS.LOW_GRAVITY_MAX_FALL_VELOCITY },
} as const;

export type GravityPresetName = keyof typeof GRAVITY_PRESETS;

export function setWorldGravity(scene: Phaser.Scene, preset: GravityPresetName = 'normal'): void {
  scene.physics.world.gravity.y = GRAVITY_PRESETS[preset].y;
}

/** Create a static physics group for platforms/ground (T9 levels). */
export function makeStaticGroup(
  scene: Phaser.Scene,
  config?: Phaser.Types.GameObjects.Group.GroupConfig,
): Phaser.Physics.Arcade.StaticGroup {
  return scene.physics.add.staticGroup(config);
}

/** Add a static rectangle platform to a static group and refresh its body. */
export function makeStaticRect(
  scene: Phaser.Scene,
  group: Phaser.Physics.Arcade.StaticGroup,
  x: number,
  y: number,
  width: number,
  height: number,
): Phaser.GameObjects.Rectangle {
  const rect = scene.add.rectangle(x, y, width, height, 0x2e4a7a).setOrigin(0.5);
  group.add(rect);
  (rect.body as Phaser.Physics.Arcade.StaticBody).updateFromGameObject();
  return rect;
}

export interface RectLike {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Pure AABB test: touching edges do not count as overlap. */
export function aabbOverlap(a: RectLike, b: RectLike): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

/** True when the arcade body is resting on something (blocked or touching down). */
export function groundCheck(body: Phaser.Physics.Arcade.Body): boolean {
  return body.blocked.down || body.touching.down;
}

export function applyGravityPreset(
  body: Phaser.Physics.Arcade.Body,
  preset: GravityPresetName = 'normal',
): void {
  body.setMaxVelocity(body.maxVelocity.x, GRAVITY_PRESETS[preset].maxFallVelocity);
}
