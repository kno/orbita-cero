// Konami-code listener for Órbita Cero (T12 / S10). Watches keyboard
// (arrow keys + B / A) and gamepad (D-pad + B (1) / A (0)) through the
// pure matcher in konamiLogic.ts. Install once per scene with
// installKonami(scene, onTrigger); calling it again while the scene is
// active returns the existing handle instead of double-listening, and
// shutdown removes the handle automatically.
//
// The surprise itself ("Modo Leyenda") lives in LevelScene: onTrigger is
// invoked exactly once per completed code and the banner / buff are the
// caller's job. T13 can install the same listener in MenuScene with the
// same signature (MenuScene is outside this task's edit surfaces).

import Phaser from 'phaser';
import { KonamiTracker, type KonamiKey } from './konamiLogic';

/** Handle returned by installKonami: poll gamepads in update(), destroy on shutdown. */
export interface KonamiHandle {
  /** Poll the gamepad for edge-triggered D-pad / button presses. Call per frame. */
  update(): void;
  /** Remove all listeners. Safe to call more than once. */
  destroy(): void;
}

const KEY_CODES = Phaser.Input.Keyboard.KeyCodes;

/** Map a Phaser key code to a Konami key, or null when unrelated. */
export function keyCodeToKonamiKey(code: number): KonamiKey | null {
  switch (code) {
    case KEY_CODES.UP: return 'UP';
    case KEY_CODES.DOWN: return 'DOWN';
    case KEY_CODES.LEFT: return 'LEFT';
    case KEY_CODES.RIGHT: return 'RIGHT';
    case KEY_CODES.B: return 'B';
    case KEY_CODES.A: return 'A';
    default: return null;
  }
}

/** Map a standard gamepad button index to a Konami key, or null. */
export function gamepadButtonToKonamiKey(index: number): KonamiKey | null {
  switch (index) {
    case 12: return 'UP';    // D-pad up
    case 13: return 'DOWN';  // D-pad down
    case 14: return 'LEFT';  // D-pad left
    case 15: return 'RIGHT'; // D-pad right
    case 1: return 'B';      // B button
    case 0: return 'A';      // A button
    default: return null;
  }
}

const activeHandles = new WeakMap<Phaser.Scene, KonamiHandle>();

/**
 * Install the Konami listener on `scene`. Returns the shared handle for
 * this scene if one is already installed. Keyboard is event-driven;
 * gamepad polling happens in handle.update().
 */
export function installKonami(scene: Phaser.Scene, onTrigger: () => void): KonamiHandle {
  const existing = activeHandles.get(scene);
  if (existing) return existing;

  const tracker = new KonamiTracker();
  const feed = (key: KonamiKey): void => {
    if (tracker.feed(key)) onTrigger();
  };

  const handleKeyboard = (event: KeyboardEvent): void => {
    const key = keyCodeToKonamiKey(event.keyCode);
    if (key) feed(key);
  };
  scene.input.keyboard?.on('keydown', handleKeyboard);

  const previousButtons = new Map<number, boolean>();
  let destroyed = false;
  const handle: KonamiHandle = {
    update(): void {
      if (destroyed) return;
      const pad = scene.input.gamepad?.pad1;
      if (!pad) return;
      for (let index = 0; index < pad.buttons.length; index += 1) {
        const key = gamepadButtonToKonamiKey(index);
        if (!key) continue;
        const pressed = pad.buttons[index]?.pressed ?? false;
        if (pressed && !previousButtons.get(index)) feed(key);
        previousButtons.set(index, pressed);
      }
    },
    destroy(): void {
      if (destroyed) return;
      destroyed = true;
      scene.input.keyboard?.off('keydown', handleKeyboard);
      if (activeHandles.get(scene) === handle) activeHandles.delete(scene);
    },
  };
  activeHandles.set(scene, handle);
  scene.events.once('shutdown', handle.destroy);
  return handle;
}
