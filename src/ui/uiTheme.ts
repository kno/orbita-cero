// Shared retro-neon UI theme for Órbita Cero (T10 / S7).
// All user-facing strings in Spanish; identifiers and code in English.
// High-resolution crisp text (vector Phaser Text, no pixel-art scaling).

import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/constants';

export const COLORS = {
  bg: 0x070d1a,
  panel: 0x0d1830,
  panelAlpha: 0.88,
  primary: 0x00e5ff,
  primaryCss: '#00e5ff',
  accent: 0xffd166,
  accentCss: '#ffd166',
  danger: 0xff5555,
  dangerCss: '#ff6666',
  text: '#f2f6ff',
  muted: '#9fb4d8',
  heart: '#ff4d6d',
  border: 0x2a4a7f,
} as const;

export const FONT_TITLE = 'Arial Black, Arial, sans-serif';
export const FONT_BODY = 'Arial, sans-serif';

export function titleStyle(
  fontSize: number,
  color: string = COLORS.text,
): Phaser.Types.GameObjects.Text.TextStyle {
  return { fontFamily: FONT_TITLE, fontSize: `${fontSize}px`, color };
}

export function bodyStyle(
  fontSize: number,
  color: string = COLORS.text,
): Phaser.Types.GameObjects.Text.TextStyle {
  return { fontFamily: FONT_BODY, fontSize: `${fontSize}px`, color };
}

export function addTitle(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  fontSize = 56,
  color: string = COLORS.accentCss,
): Phaser.GameObjects.Text {
  return scene.add
    .text(x, y, text, titleStyle(fontSize, color))
    .setOrigin(0.5)
    .setDepth(10);
}

/** Procedural gradient backdrop used when a generated image is missing. */
export function addGradientBackground(
  scene: Phaser.Scene,
  key = 'ui-gradient-fallback',
): Phaser.GameObjects.Image {
  if (!scene.textures.exists(key)) {
    const graphics = scene.make.graphics({}, false);
    const bands = [0x070d1a, 0x0a1628, 0x122540, 0x1b3a5e, 0x26507c, 0x2e5a8a];
    bands.forEach((color, index) => {
      graphics.fillStyle(color, 1).fillRect(0, index * 120, GAME_WIDTH, 120);
    });
    graphics.lineStyle(2, COLORS.primary, 0.35);
    for (let x = 0; x < GAME_WIDTH; x += 80) {
      graphics.lineBetween(x, GAME_HEIGHT, x + 240, 0);
    }
    graphics.generateTexture(key, GAME_WIDTH, GAME_HEIGHT);
    graphics.destroy();
  }
  return scene.add.image(0, 0, key).setOrigin(0).setDepth(-10);
}

/** Full-screen image when the texture exists, otherwise the gradient. */
export function addBackgroundImage(
  scene: Phaser.Scene,
  textureKey: string,
): Phaser.GameObjects.Image {
  if (scene.textures.exists(textureKey)) {
    return scene.add.image(0, 0, textureKey).setOrigin(0).setDepth(-10);
  }
  return addGradientBackground(scene);
}

export function addPanel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
): Phaser.GameObjects.Rectangle {
  return scene.add
    .rectangle(x, y, width, height, COLORS.panel, COLORS.panelAlpha)
    .setOrigin(0.5)
    .setStrokeStyle(2, COLORS.border, 1)
    .setDepth(1);
}

export function addDimOverlay(scene: Phaser.Scene, alpha = 0.72): Phaser.GameObjects.Rectangle {
  return scene.add
    .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x02040a, alpha)
    .setDepth(0);
}

/**
 * Icon from a generated texture when present, otherwise a coloured
 * placeholder rectangle with the first letter of the fallback label.
 */
export function addIcon(
  scene: Phaser.Scene,
  textureKey: string,
  x: number,
  y: number,
  size: number,
  fallbackLabel: string,
  fallbackColor: number = COLORS.primary,
): Phaser.GameObjects.GameObject {
  if (scene.textures.exists(textureKey)) {
    return scene.add.image(x, y, textureKey).setDisplaySize(size, size).setDepth(5);
  }
  const container = scene.add.container(x, y).setDepth(5);
  const box = scene.add
    .rectangle(0, 0, size, size, fallbackColor, 0.25)
    .setStrokeStyle(2, fallbackColor, 1);
  const label = scene.add
    .text(0, 0, fallbackLabel.slice(0, 1).toUpperCase(), titleStyle(24, COLORS.text))
    .setOrigin(0.5);
  container.add([box, label]);
  return container;
}

export interface UiButton {
  container: Phaser.GameObjects.Container;
  background: Phaser.GameObjects.Rectangle;
  text: Phaser.GameObjects.Text;
  setSelected(selected: boolean): void;
  setEnabled(enabled: boolean): void;
  setLabel(label: string): void;
  get enabled(): boolean;
}

export interface MakeButtonOptions {
  width?: number;
  height?: number;
  fontSize?: number;
  depth?: number;
  onSelect?: () => void;
}

/** A keyboard/gamepad/mouse menu button with hover + selected states. */
export function makeButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  options: MakeButtonOptions = {},
): UiButton {
  const width = options.width ?? 360;
  const height = options.height ?? 56;
  const fontSize = options.fontSize ?? 24;
  const depth = options.depth ?? 10;
  let selected = false;
  let hovered = false;
  let enabled = true;

  const background = scene.add
    .rectangle(0, 0, width, height, COLORS.panel, 0.95)
    .setStrokeStyle(2, COLORS.border, 1);
  const text = scene.add.text(0, 0, label, titleStyle(fontSize)).setOrigin(0.5);
  const container = scene.add.container(x, y, [background, text]).setDepth(depth);
  container.setSize(width, height);
  container.setInteractive({ useHandCursor: true });

  const refresh = (): void => {
    if (!enabled) {
      background.setFillStyle(0x111827, 0.8).setStrokeStyle(2, 0x334155, 1);
      text.setColor(COLORS.muted);
      return;
    }
    if (selected) {
      background.setFillStyle(COLORS.primary, 0.28).setStrokeStyle(3, COLORS.primary, 1);
      text.setColor(COLORS.primaryCss);
    } else if (hovered) {
      background.setFillStyle(0x1b3a5e, 0.95).setStrokeStyle(2, COLORS.accent, 1);
      text.setColor(COLORS.accentCss);
    } else {
      background.setFillStyle(COLORS.panel, 0.95).setStrokeStyle(2, COLORS.border, 1);
      text.setColor(COLORS.text);
    }
  };

  container.on('pointerover', () => {
    hovered = true;
    refresh();
  });
  container.on('pointerout', () => {
    hovered = false;
    refresh();
  });
  container.on('pointerdown', () => {
    if (!enabled) return;
    selected = true;
    refresh();
    options.onSelect?.();
  });

  return {
    container,
    background,
    text,
    setSelected(value: boolean): void {
      selected = value;
      refresh();
    },
    setEnabled(value: boolean): void {
      enabled = value;
      container.setInteractive(value ? { useHandCursor: true } : undefined);
      if (!value) container.disableInteractive();
      refresh();
    },
    setLabel(value: string): void {
      text.setText(value);
    },
    get enabled(): boolean {
      return enabled;
    },
  };
}
