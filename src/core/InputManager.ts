// Unified input abstraction for Órbita Cero (T4 / S3, S10).
// One API over keyboard, gamepad and touch: scenes poll
//   input.isDown(action)      // held
//   input.justPressed(action) // pressed since the previous update()
// via input.update(), called once per frame from GameScene.update().
//
// Keyboard defaults (no per-scene key hacks):
//   LEFT    ArrowLeft / A        RIGHT   ArrowRight / D
//   DUCK    ArrowDown / S        JUMP    Space / Z / ArrowUp
//   SHOOT   X                    SHOOT_UP  W / C (aim)
//   SHOOT_DOWN V (aim)           FIRE_ALT  C / V (held while aiming)
//   PAUSE   P / Esc              CONFIRM Enter
//   CANCEL  Esc / Backspace      (Esc pauses in-game; cancels in menus)
//
// Gamepad (standard mapping, polled each frame):
//   D-pad / left stick: LEFT, RIGHT, DUCK
//   A (0): JUMP, B (1): SHOOT, X (2): SHOOT_UP, Y (3): SHOOT_DOWN
//   LB (4) / RB (5): FIRE_ALT, Start (9): PAUSE, A also CONFIRM
//
// Touch: call bindTouchControls() once in create(); it renders DOM-safe
// Phaser zones (left/right bottom-left, jump/duck/shoot bottom-right) and
// feeds the same action state. Labels are Spanish (user-facing strings).

import Phaser from 'phaser';

export const ACTIONS = [
  'LEFT',
  'RIGHT',
  'JUMP',
  'DUCK',
  'SHOOT_UP',
  'SHOOT_DOWN',
  'SHOOT',
  'FIRE_ALT',
  'PAUSE',
  'CONFIRM',
  'CANCEL',
] as const;

export type Action = (typeof ACTIONS)[number];

const KEY_CODES = Phaser.Input.Keyboard.KeyCodes;

const KEYBOARD_BINDINGS: Readonly<Record<Action, readonly number[]>> = {
  LEFT: [KEY_CODES.LEFT, KEY_CODES.A],
  RIGHT: [KEY_CODES.RIGHT, KEY_CODES.D],
  JUMP: [KEY_CODES.SPACE, KEY_CODES.Z, KEY_CODES.UP],
  DUCK: [KEY_CODES.DOWN, KEY_CODES.S],
  SHOOT_UP: [KEY_CODES.W, KEY_CODES.C],
  SHOOT_DOWN: [KEY_CODES.V],
  SHOOT: [KEY_CODES.X],
  FIRE_ALT: [KEY_CODES.C, KEY_CODES.V],
  PAUSE: [KEY_CODES.P, KEY_CODES.ESC],
  CONFIRM: [KEY_CODES.ENTER],
  CANCEL: [KEY_CODES.ESC, KEY_CODES.BACKSPACE],
};

export interface TouchButtonSpec {
  action: Action;
  label: string;
  x: number;
  y: number;
}

const DEFAULT_TOUCH_BUTTONS: readonly TouchButtonSpec[] = [
  { action: 'LEFT', label: '◀', x: 90, y: 600 },
  { action: 'RIGHT', label: '▶', x: 210, y: 600 },
  { action: 'DUCK', label: 'AGACHAR', x: 1010, y: 600 },
  { action: 'JUMP', label: 'SALTO', x: 1130, y: 600 },
  { action: 'SHOOT', label: 'DISPARO', x: 1230, y: 520 },
];

export class InputManager {
  private readonly scene: Phaser.Scene;
  private readonly keys: Record<number, Phaser.Input.Keyboard.Key> = {};
  private readonly current: Record<Action, boolean> = emptyState();
  private readonly previous: Record<Action, boolean> = emptyState();
  private readonly touchDown: Record<Action, boolean> = emptyState();
  private touchObjects: Phaser.GameObjects.GameObject[] = [];

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const keyboard = scene.input.keyboard;
    if (keyboard) {
      for (const bindings of Object.values(KEYBOARD_BINDINGS)) {
        for (const code of bindings) {
          if (!this.keys[code]) {
            this.keys[code] = keyboard.addKey(code);
          }
        }
      }
    }
  }

  /** Poll all devices. Must be called once per frame before querying. */
  update(): void {
    const next = emptyState();
    for (const action of ACTIONS) {
      next[action] = this.keyboardDown(action) || this.gamepadDown(action) || this.touchDown[action];
    }
    for (const action of ACTIONS) {
      this.previous[action] = this.current[action];
      this.current[action] = next[action];
    }
  }

  isDown(action: Action): boolean {
    return this.current[action];
  }

  justPressed(action: Action): boolean {
    return this.current[action] && !this.previous[action];
  }

  /** Bind on-screen touch buttons. Returns the created game objects. */
  bindTouchControls(
    specs: readonly TouchButtonSpec[] = DEFAULT_TOUCH_BUTTONS,
  ): Phaser.GameObjects.GameObject[] {
    this.touchObjects = specs.map((spec) => {
      const zone = this.scene.add
        .zone(spec.x, spec.y, 110, 90)
        .setInteractive({ useHandCursor: true })
        .setScrollFactor(0)
        .setDepth(100);
      const label = this.scene.add
        .text(spec.x, spec.y, spec.label, {
          fontFamily: 'Arial, sans-serif',
          fontSize: '18px',
          color: '#ffffff',
          backgroundColor: 'rgba(20, 30, 60, 0.55)',
          padding: { x: 10, y: 6 },
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(101);
      zone.on('pointerdown', () => {
        this.touchDown[spec.action] = true;
      });
      zone.on('pointerup', () => {
        this.touchDown[spec.action] = false;
      });
      zone.on('pointerupoutside', () => {
        this.touchDown[spec.action] = false;
      });
      return label.setData('zone', zone);
    });
    return this.touchObjects;
  }

  destroy(): void {
    for (const object of this.touchObjects) {
      const zone = object.getData('zone') as Phaser.GameObjects.Zone | undefined;
      zone?.destroy();
      object.destroy();
    }
    this.touchObjects = [];
    for (const action of ACTIONS) {
      this.touchDown[action] = false;
    }
  }

  private keyboardDown(action: Action): boolean {
    return KEYBOARD_BINDINGS[action].some((code) => this.keys[code]?.isDown ?? false);
  }

  private gamepadDown(action: Action): boolean {
    const pad = this.scene.input.gamepad?.pad1;
    if (!pad) {
      return false;
    }
    const button = (index: number): boolean => pad.buttons[index]?.pressed ?? false;
    const stickX = pad.leftStick?.x ?? 0;
    const stickY = pad.leftStick?.y ?? 0;
    switch (action) {
      case 'LEFT':
        return button(14) || stickX < -0.4;
      case 'RIGHT':
        return button(15) || stickX > 0.4;
      case 'JUMP':
        return button(0);
      case 'DUCK':
        return button(13) || stickY > 0.4;
      case 'SHOOT_UP':
        return button(2);
      case 'SHOOT_DOWN':
        return button(3);
      case 'SHOOT':
        return button(1);
      case 'FIRE_ALT':
        return button(4) || button(5);
      case 'PAUSE':
        return button(9);
      case 'CONFIRM':
        return button(0);
      case 'CANCEL':
        return button(8);
      default:
        return false;
    }
  }
}

function emptyState(): Record<Action, boolean> {
  return {
    LEFT: false,
    RIGHT: false,
    JUMP: false,
    DUCK: false,
    SHOOT_UP: false,
    SHOOT_DOWN: false,
    SHOOT: false,
    FIRE_ALT: false,
    PAUSE: false,
    CONFIRM: false,
    CANCEL: false,
  };
}
