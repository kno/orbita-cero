// Instructions and controls for Órbita Cero (T10 / S7). All strings in
// Spanish; weapon / powerup icons use generated textures with fallbacks.

import { BaseScene } from './BaseScene';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/constants';
import { InputManager } from '../core/InputManager';
import { POWERUP_DEFINITIONS, WEAPON_DEFINITIONS } from '../weapons/definitions';
import {
  addBackgroundImage,
  addIcon,
  addTitle,
  bodyStyle,
  COLORS,
  FONT_BODY,
  makeButton,
} from '../ui/uiTheme';

export class InstructionsScene extends BaseScene {
  private inputManager!: InputManager;

  constructor() {
    super('InstructionsScene');
  }

  preload(): void {
    for (const weapon of Object.values(WEAPON_DEFINITIONS)) {
      this.loadGeneratedTexture(weapon.textureKey, `${weapon.textureKey}.jpg`);
    }
    for (const powerup of Object.values(POWERUP_DEFINITIONS)) {
      this.loadGeneratedTexture(`powerup-${powerup.id}`, `powerup-${powerup.id}.jpg`);
    }
  }

  create(): void {
    addBackgroundImage(this, 'ui-gradient-fallback');
    addTitle(this, GAME_WIDTH / 2, 44, 'INSTRUCCIONES', 44);
    this.add
      .text(
        GAME_WIDTH / 2,
        82,
        'Objetivo: avanza por las 10 zonas, derrota a cada jefe y destruye el Núcleo. Tienes 3 vidas por partida.',
        bodyStyle(17, COLORS.muted),
      )
      .setOrigin(0.5);

    this.add.text(60, 120, 'CONTROLES — TECLADO', { fontFamily: FONT_BODY, fontSize: '20px', color: COLORS.accentCss }).setDepth(5);
    const keyboardRows: readonly (readonly [string, string])[] = [
      ['Flechas / WASD', 'Moverse y agacharse'],
      ['Z / Espacio', 'Saltar'],
      ['X', 'Disparar'],
      ['C (arriba)', 'Apuntar arriba'],
      ['V (abajo)', 'Apuntar abajo'],
      ['P', 'Pausa'],
      ['M', 'Silenciar (HUD)'],
      ['Enter', 'Confirmar'],
    ];
    keyboardRows.forEach(([key, action], index) => {
      const y = 152 + index * 26;
      this.add.text(60, y, key, bodyStyle(16, COLORS.primaryCss)).setDepth(5);
      this.add.text(300, y, action, bodyStyle(16)).setDepth(5);
    });

    this.add.text(60, 378, 'CONTROLES — GAMEPAD', { fontFamily: FONT_BODY, fontSize: '20px', color: COLORS.accentCss }).setDepth(5);
    const padRows: readonly (readonly [string, string])[] = [
      ['D-pad / palanca', 'Moverse'],
      ['A', 'Saltar / Confirmar'],
      ['B', 'Disparar'],
      ['X / Y', 'Apuntar arriba / abajo'],
      ['Inicio', 'Pausa'],
    ];
    padRows.forEach(([key, action], index) => {
      const y = 410 + index * 26;
      this.add.text(60, y, key, bodyStyle(16, COLORS.primaryCss)).setDepth(5);
      this.add.text(300, y, action, bodyStyle(16)).setDepth(5);
    });
    this.add.text(60, 548, 'TÁCTIL', { fontFamily: FONT_BODY, fontSize: '20px', color: COLORS.accentCss }).setDepth(5);
    this.add
      .text(60, 578, 'Botones en pantalla: moverse, agacharse, saltar y disparar.', bodyStyle(16))
      .setDepth(5);

    this.add.text(660, 120, 'ARMAS', { fontFamily: FONT_BODY, fontSize: '20px', color: COLORS.accentCss }).setDepth(5);
    Object.values(WEAPON_DEFINITIONS).forEach((weapon, index) => {
      const y = 164 + index * 52;
      addIcon(this, weapon.textureKey, 690, y, 40, weapon.displayName);
      this.add.text(725, y - 10, weapon.displayName, bodyStyle(17)).setDepth(5);
    });
    this.add.text(660, 420, 'POTENCIADORES', { fontFamily: FONT_BODY, fontSize: '20px', color: COLORS.accentCss }).setDepth(5);
    Object.values(POWERUP_DEFINITIONS).forEach((powerup, index) => {
      const y = 464 + index * 52;
      addIcon(this, `powerup-${powerup.id}`, 690, y, 40, powerup.displayName);
      this.add
        .text(725, y - 14, powerup.displayName, bodyStyle(17))
        .setDepth(5);
      this.add.text(725, y + 8, powerup.effect, bodyStyle(13, COLORS.muted)).setDepth(5);
    });

    makeButton(this, GAME_WIDTH / 2, GAME_HEIGHT - 48, 'VOLVER', {
      width: 280,
      onSelect: () => this.scene.start('MenuScene'),
    });
    this.inputManager = new InputManager(this);
    this.events.once('shutdown', () => this.inputManager?.destroy());
  }

  update(): void {
    this.inputManager.update();
    if (this.inputManager.justPressed('CANCEL')) {
      this.scene.start('MenuScene');
    }
  }
}
