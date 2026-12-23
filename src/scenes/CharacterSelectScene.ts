// Character selector for Órbita Cero (T10 / S7, S2). Three cards with
// generated idle sprites and Spanish stats from CharacterStats; selecting
// creates the shared GameState for that character and starts level 1.

import { BaseScene } from './BaseScene';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/constants';
import { CHARACTER_IDS, getCharacterStats } from '../entities/CharacterStats';
import { InputManager } from '../core/InputManager';
import { getSharedGameState } from '../core/GameState';
import { WEAPON_DEFINITIONS } from '../weapons/definitions';
import {
  addBackgroundImage,
  addTitle,
  bodyStyle,
  COLORS,
  FONT_BODY,
  makeButton,
  titleStyle,
  type UiButton,
} from '../ui/uiTheme';

interface CardState {
  id: string;
  frame: Phaser.GameObjects.Rectangle;
  container: Phaser.GameObjects.Container;
}

export class CharacterSelectScene extends BaseScene {
  private inputManager!: InputManager;
  private cards: CardState[] = [];
  private confirmButton!: UiButton;
  private selectedIndex = 0;
  private focusConfirm = false;
  private started = false;

  constructor() {
    super('CharacterSelectScene');
  }

  preload(): void {
    for (const id of CHARACTER_IDS) {
      this.loadGeneratedTexture(`${id}-idle`, `${id}-idle.jpg`);
    }
  }

  create(): void {
    addBackgroundImage(this, 'ui-gradient-fallback');
    addTitle(this, GAME_WIDTH / 2, 56, 'ELIGE TU LUCHADOR', 44);
    this.cards = CHARACTER_IDS.map((id, index) => this.buildCard(id, index));
    this.confirmButton = makeButton(this, GAME_WIDTH / 2, GAME_HEIGHT - 64, 'CONFIRMAR', {
      width: 320,
      onSelect: () => this.startGame(),
    });
    this.add
      .text(
        GAME_WIDTH / 2,
        GAME_HEIGHT - 22,
        'Izquierda / derecha: cambiar · Confirmar: iniciar · Ratón: clic en CONFIRMAR',
        bodyStyle(15, COLORS.muted),
      )
      .setOrigin(0.5);
    this.inputManager = new InputManager(this);
    this.refreshSelection();
    this.events.once('shutdown', () => this.inputManager?.destroy());
  }

  update(): void {
    this.inputManager.update();
    if (this.started) return;
    if (this.inputManager.justPressed('LEFT')) {
      this.selectedIndex = (this.selectedIndex + CHARACTER_IDS.length - 1) % CHARACTER_IDS.length;
      this.focusConfirm = false;
      this.refreshSelection();
    } else if (this.inputManager.justPressed('RIGHT')) {
      this.selectedIndex = (this.selectedIndex + 1) % CHARACTER_IDS.length;
      this.focusConfirm = false;
      this.refreshSelection();
    } else if (this.inputManager.justPressed('DUCK')) {
      this.focusConfirm = true;
      this.refreshSelection();
    } else if (this.inputManager.justPressed('JUMP')) {
      this.focusConfirm = false;
      this.refreshSelection();
    } else if (this.inputManager.justPressed('CONFIRM')) {
      this.startGame();
    } else if (this.inputManager.justPressed('CANCEL')) {
      this.scene.start('MenuScene');
    }
  }

  private buildCard(id: string, index: number): CardState {
    const stats = getCharacterStats(id);
    const x = 230 + index * 410;
    const y = 380;
    const frame = this.add
      .rectangle(x, y, 360, 480, 0x0d1830, 0.92)
      .setStrokeStyle(2, 0x2a4a7f, 1)
      .setDepth(2);
    if (this.textures.exists(`${id}-idle`)) {
      this.add.image(x, y - 130, `${id}-idle`).setDisplaySize(220, 220).setDepth(3);
    } else {
      this.add
        .rectangle(x, y - 130, 220, 220, COLORS.primary, 0.2)
        .setStrokeStyle(2, COLORS.primary, 1)
        .setDepth(3);
      this.add.text(x, y - 130, stats.displayName.slice(0, 1), titleStyle(72)).setOrigin(0.5).setDepth(4);
    }
    const weapon = WEAPON_DEFINITIONS[stats.startingWeapon];
    const lines = [
      stats.displayName,
      `Rol: ${stats.trait}`,
      `Velocidad: ${stats.speedMultiplier.toFixed(2).replace('.', ',')}x`,
      `Vida: ${stats.maxHealth}`,
      stats.doubleJump ? 'Salto: doble salto' : `Salto: x${stats.jumpVelocityMultiplier.toFixed(1).replace('.', ',')}`,
      `Arma inicial: ${weapon?.displayName ?? stats.startingWeapon}`,
    ];
    lines.forEach((line, lineIndex) => {
      this.add
        .text(x, y + 20 + lineIndex * 30, line, {
          fontFamily: FONT_BODY,
          fontSize: lineIndex === 0 ? '26px' : '18px',
          color: lineIndex === 0 ? COLORS.accentCss : COLORS.text,
        })
        .setOrigin(0.5)
        .setDepth(4);
    });
    const container = this.add.container(x, y).setDepth(2);
    container.setData('frame', frame);
    return { id, frame, container };
  }

  private refreshSelection(): void {
    this.cards.forEach((card, index) => {
      const selected = index === this.selectedIndex && !this.focusConfirm;
      card.frame.setStrokeStyle(selected ? 4 : 2, selected ? COLORS.accent : 0x2a4a7f, 1);
      card.frame.setFillStyle(selected ? 0x16294a : 0x0d1830, 0.92);
    });
    this.confirmButton.setSelected(this.focusConfirm);
  }

  private startGame(): void {
    if (this.started) return;
    this.started = true;
    const id = CHARACTER_IDS[this.selectedIndex];
    // getSharedGameState only seeds the singleton on first creation, so a
    // first selection always sets the character; resetRun clears any
    // previous run (score/lives/level) while preserving that character.
    const gameState = getSharedGameState(id);
    gameState.resetRun();
    this.scene.launch('HUDScene');
    this.scene.start('LevelScene', { level: 1 });
  }
}
