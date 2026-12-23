// Gamepad polish for Órbita Cero (T12 / S10). InputManager already polls
// pad1 for movement/shooting/pause/confirm; this module adds the one
// capability InputManager deliberately left out (T4 log L5): rumble.
//
// Mapping (standard gamepad, already handled by InputManager.gamepadDown):
//   D-pad / left stick: LEFT, RIGHT, DUCK   A (0): JUMP / CONFIRM
//   B (1): SHOOT   X (2): SHOOT_UP   Y (3): SHOOT_DOWN
//   LB (4) / RB (5): FIRE_ALT   Start (9): PAUSE   Back (8): CANCEL
// Menu navigation uses the same CONFIRM / D-pad keys via MenuNavigator.
//
// rumble() is best-effort: it prefers the pad's vibrationActuator, falls
// back to navigator.vibrate, and is a silent no-op when neither exists
// (desktop without a pad, Node, denied permissions). It never throws.

import Phaser from 'phaser';

/** Clamp a rumble intensity to the 0..1 range actuators accept. */
export function clampRumbleIntensity(intensity: number): number {
  if (Number.isNaN(intensity)) return 0;
  return Phaser.Math.Clamp(intensity, 0, 1);
}

export class GamepadExtras {
  private readonly scene: Phaser.Scene | null;

  constructor(scene?: Phaser.Scene) {
    this.scene = scene ?? null;
  }

  /** True when a gamepad is currently polled by the scene (pad1 present). */
  isConnected(): boolean {
    return this.scene?.input.gamepad?.pad1 != null;
  }

  /**
   * Rumble for `durationMs` at `intensity` (0..1; values above 1 clamp).
   * Use ~0.6 for player damage and 1 for explosions. Safe to call always.
   */
  rumble(intensity: number, durationMs = 200): void {
    const strength = clampRumbleIntensity(intensity);
    if (strength <= 0 || durationMs <= 0) return;
    try {
      const pad = this.scene?.input.gamepad?.pad1 as
        | (Phaser.Input.Gamepad.Gamepad & { vibrationActuator?: unknown })
        | undefined;
      const actuator = pad?.vibrationActuator as
        | { playEffect?: (type: string, parameters: Record<string, number>) => Promise<unknown> }
        | undefined;
      if (typeof actuator?.playEffect === 'function') {
        void actuator.playEffect('dual-rumble', {
          duration: durationMs,
          strongMagnitude: strength,
          weakMagnitude: strength,
        }).catch(() => {
          // Actuator rejected (e.g. not allowed): try the vibrate fallback.
          this.vibrateFallback(durationMs, strength);
        });
        return;
      }
    } catch {
      // Fall through to the vibrate fallback.
    }
    this.vibrateFallback(durationMs, strength);
  }

  /** Player took damage. */
  rumbleDamage(): void {
    this.rumble(0.6, 180);
  }

  /** An explosion went off nearby. */
  rumbleExplosion(): void {
    this.rumble(1, 300);
  }

  private vibrateFallback(durationMs: number, strength: number): void {
    try {
      const navigatorLike = globalThis as { navigator?: { vibrate?: (pattern: number | number[]) => boolean } };
      navigatorLike.navigator?.vibrate?.(Math.round(durationMs * strength));
    } catch {
      // No vibration support: no-op by design.
    }
  }
}
