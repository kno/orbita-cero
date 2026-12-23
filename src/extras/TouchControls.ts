// Mobile touch controls for Órbita Cero (T12 / S10). Renders on-screen
// buttons through InputManager.bindTouchControls(), so every button feeds
// the same action state as keyboard/gamepad. Buttons are 110x90 zones
// (InputManager) — well above the 64px thumb minimum — semi-transparent,
// and are created ONLY on touch devices; desktop scenes get no objects.
//
// Layout (GAME_WIDTH 1280 x GAME_HEIGHT 720, scroll-factor 0):
//   bottom-left:  LEFT, RIGHT            bottom-right: DUCK, JUMP
//   right-mid:    SHOOT, SHOOT_UP, SHOOT_DOWN

import Phaser from 'phaser';
import { InputManager, type TouchButtonSpec } from '../core/InputManager';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/constants';

/** True on touch hardware: 'ontouchstart' or a coarse primary pointer. */
export function isTouchDevice(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    if ('ontouchstart' in window) return true;
    return window.matchMedia('(pointer: coarse)').matches;
  } catch {
    return false;
  }
}

/** Button specs for all seven touch actions (labels in Spanish). */
export const TOUCH_BUTTON_SPECS: readonly TouchButtonSpec[] = [
  { action: 'LEFT', label: '◀', x: 90, y: GAME_HEIGHT - 90 },
  { action: 'RIGHT', label: '▶', x: 210, y: GAME_HEIGHT - 90 },
  { action: 'DUCK', label: 'AGACHAR', x: GAME_WIDTH - 270, y: GAME_HEIGHT - 90 },
  { action: 'JUMP', label: 'SALTO', x: GAME_WIDTH - 150, y: GAME_HEIGHT - 90 },
  { action: 'SHOOT', label: 'DISPARO', x: GAME_WIDTH - 150, y: GAME_HEIGHT - 190 },
  { action: 'SHOOT_UP', label: 'ARRIBA ▲', x: GAME_WIDTH - 270, y: GAME_HEIGHT - 190 },
  { action: 'SHOOT_DOWN', label: 'ABAJO ▼', x: GAME_WIDTH - 270, y: GAME_HEIGHT - 290 },
] as const;

/**
 * Bind touch buttons when the device supports touch. Returns the created
 * game objects, or an empty array on desktop (no-op, nothing rendered).
 * InputManager.destroy() removes whatever this created.
 */
export function installTouchControls(
  _scene: Phaser.Scene,
  inputManager: InputManager,
  specs: readonly TouchButtonSpec[] = TOUCH_BUTTON_SPECS,
): Phaser.GameObjects.GameObject[] {
  if (!isTouchDevice()) return [];
  return inputManager.bindTouchControls(specs);
}

/** Convenience alias matching the installKonami naming style. */
export const TouchControls = { install: installTouchControls, isTouchDevice, SPECS: TOUCH_BUTTON_SPECS };
