// Vertical keyboard/gamepad/mouse menu navigation for Órbita Cero (T10).
// Polls the shared InputManager once per frame via update(); mouse clicks
// are handled by the buttons themselves.

import { InputManager } from '../core/InputManager';
import type { UiButton } from './uiTheme';

export interface MenuItem {
  button: UiButton;
  onSelect: () => void;
}

export class MenuNavigator {
  readonly input: InputManager;
  private readonly items: readonly MenuItem[];
  private readonly wrap: boolean;
  private selectedIndex = 0;

  constructor(
    scene: Phaser.Scene,
    items: readonly MenuItem[],
    options: { wrap?: boolean } = {},
  ) {
    this.input = new InputManager(scene);
    this.items = items;
    this.wrap = options.wrap ?? true;
    this.refreshSelection();
  }

  get index(): number {
    return this.selectedIndex;
  }

  /** Call once per frame; handles arrows / gamepad + CONFIRM. */
  update(): void {
    this.input.update();
    if (this.input.justPressed('JUMP')) {
      this.move(-1);
    } else if (this.input.justPressed('DUCK')) {
      this.move(1);
    }
    if (this.input.justPressed('CONFIRM')) {
      const item = this.items[this.selectedIndex];
      if (item && item.button.enabled) {
        item.onSelect();
      }
    }
  }

  select(index: number): void {
    this.selectedIndex = index;
    this.refreshSelection();
  }

  destroy(): void {
    this.input.destroy();
  }

  private move(delta: number): void {
    if (this.items.length === 0) return;
    let next = this.selectedIndex + delta;
    if (this.wrap) {
      next = (next + this.items.length) % this.items.length;
    } else {
      next = Phaser.Math.Clamp(next, 0, this.items.length - 1);
    }
    if (next !== this.selectedIndex) {
      this.selectedIndex = next;
      this.refreshSelection();
    }
  }

  private refreshSelection(): void {
    this.items.forEach((item, index) => {
      item.button.setSelected(index === this.selectedIndex && item.button.enabled);
    });
  }
}
