// Victory screen for Órbita Cero (T10 / S7). Triggered by
// LEVEL_VICTORY_EVENT (T13 wires the launch). Offers a 3-letter
// initials prompt (keyboard + gamepad) that saves one ranking entry.

import { BaseScene } from './BaseScene';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/constants';
import { InputManager } from '../core/InputManager';
import { MenuNavigator } from '../ui/menu';
import { addRankingScore, defaultStorage } from '../ui/rankingLogic';
import {
  addDimOverlay,
  addPanel,
  addTitle,
  bodyStyle,
  COLORS,
  makeButton,
  titleStyle,
  type UiButton,
} from '../ui/uiTheme';

export interface VictoryInitData {
  level?: number;
  score?: number;
  elapsedMs?: number;
  timeMs?: number;
}

export class VictoryScene extends BaseScene {
  private navigator!: MenuNavigator;
  private inputManager!: InputManager;
  private saveButton!: UiButton;
  private savedMessage!: Phaser.GameObjects.Text;
  private slotTexts: Phaser.GameObjects.Text[] = [];
  private initials: string[] = ['A', 'A', 'A'];
  private selectedSlot = 0;
  private editing = true;
  private saved = false;
  private score = 0;
  private elapsedMs: number | null = null;

  constructor() {
    super('VictoryScene');
  }

  init(data: VictoryInitData = {}): void {
    this.elapsedMs = null;
    if (typeof data.elapsedMs === 'number' && Number.isFinite(data.elapsedMs)) {
      this.elapsedMs = data.elapsedMs;
    } else if (typeof data.timeMs === 'number' && Number.isFinite(data.timeMs)) {
      this.elapsedMs = data.timeMs;
    }
    if (typeof data.score === 'number' && Number.isFinite(data.score)) {
      this.score = data.score;
    }
  }

  create(): void {
    const gameState = this.getGameState();
    if (!this.score) {
      this.score = gameState.score;
    }
    addDimOverlay(this, 0.78);
    addPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 20, 560, 460);
    addTitle(this, GAME_WIDTH / 2, 150, '¡VICTORIA!', 52, COLORS.accentCss);
    this.add
      .text(GAME_WIDTH / 2, 210, `Puntuación final: ${this.score}`, bodyStyle(24))
      .setOrigin(0.5)
      .setDepth(10);
    if (this.elapsedMs !== null && this.elapsedMs >= 0) {
      const seconds = Math.floor(this.elapsedMs / 1000);
      const minutes = Math.floor(seconds / 60);
      this.add
        .text(
          GAME_WIDTH / 2,
          248,
          `Tiempo: ${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`,
          bodyStyle(19, COLORS.muted),
        )
        .setOrigin(0.5)
        .setDepth(10);
    }

    this.add
      .text(GAME_WIDTH / 2, 300, 'INTRODUCE TUS INICIALES (3 LETRAS)', bodyStyle(18, COLORS.primaryCss))
      .setOrigin(0.5)
      .setDepth(10);
    for (let slot = 0; slot < 3; slot += 1) {
      const x = GAME_WIDTH / 2 - 70 + slot * 70;
      this.add
        .rectangle(x, 350, 56, 56, 0x0d1830, 0.95)
        .setStrokeStyle(2, COLORS.border, 1)
        .setDepth(10);
      const letter = this.add.text(x, 350, this.initials[slot]!, titleStyle(30)).setOrigin(0.5).setDepth(11);
      this.slotTexts.push(letter);
    }
    this.savedMessage = this.add
      .text(GAME_WIDTH / 2, 392, '', bodyStyle(16, COLORS.primaryCss))
      .setOrigin(0.5)
      .setDepth(10);

    const items = [
      {
        button: makeButton(this, GAME_WIDTH / 2, 450, 'GUARDAR EN RANKING', {
          onSelect: () => this.saveEntry(),
        }),
        onSelect: () => this.saveEntry(),
      },
      {
        button: makeButton(this, GAME_WIDTH / 2, 526, 'JUGAR DE NUEVO', {
          onSelect: () => this.playAgain(),
        }),
        onSelect: () => this.playAgain(),
      },
      {
        button: makeButton(this, GAME_WIDTH / 2, 602, 'MENÚ PRINCIPAL', {
          onSelect: () => this.goToMenu(),
        }),
        onSelect: () => this.goToMenu(),
      },
    ];
    this.saveButton = items[0]!.button;
    this.navigator = new MenuNavigator(this, items);
    this.inputManager = new InputManager(this);
    this.input.keyboard?.on('keydown', this.onLetterKey, this);
    this.refreshSlots();
    this.events.once('shutdown', () => {
      this.input.keyboard?.off('keydown', this.onLetterKey, this);
      this.navigator?.destroy();
      this.inputManager?.destroy();
    });
  }

  update(): void {
    if (this.editing) {
      this.inputManager.update();
      if (this.inputManager.justPressed('LEFT')) {
        this.selectedSlot = (this.selectedSlot + 2) % 3;
        this.refreshSlots();
      } else if (this.inputManager.justPressed('RIGHT')) {
        this.selectedSlot = (this.selectedSlot + 1) % 3;
        this.refreshSlots();
      } else if (this.inputManager.justPressed('JUMP')) {
        this.cycleLetter(1);
      } else if (this.inputManager.justPressed('DUCK')) {
        this.cycleLetter(-1);
      } else if (this.inputManager.justPressed('CONFIRM')) {
        this.saveEntry();
      }
      return;
    }
    this.navigator.update();
  }

  private onLetterKey(event: KeyboardEvent): void {
    if (!this.editing) return;
    if (event.key.length === 1 && /[a-zA-Z]/.test(event.key)) {
      this.initials[this.selectedSlot] = event.key.toUpperCase();
      if (this.selectedSlot < 2) {
        this.selectedSlot += 1;
      }
      this.refreshSlots();
    } else if (event.key === 'Backspace' && this.selectedSlot > 0) {
      this.selectedSlot -= 1;
      this.refreshSlots();
    }
  }

  private cycleLetter(delta: number): void {
    const current = this.initials[this.selectedSlot] ?? 'A';
    const code = current.charCodeAt(0) + delta;
    const wrapped = 65 + ((((code - 65) % 26) + 26) % 26);
    this.initials[this.selectedSlot] = String.fromCharCode(wrapped);
    this.refreshSlots();
  }

  private refreshSlots(): void {
    this.slotTexts.forEach((text, index) => {
      text.setColor(index === this.selectedSlot && this.editing ? COLORS.accentCss : COLORS.text);
    });
  }

  private saveEntry(): void {
    if (this.saved) return;
    const storage = defaultStorage();
    if (!storage) {
      this.savedMessage.setText('No se pudo guardar el ranking.');
      return;
    }
    addRankingScore(storage, {
      initials: this.initials.join(''),
      characterId: this.getGameState().characterId,
      score: this.score,
      level: this.getGameState().level || 10,
      date: new Date().toISOString(),
    });
    this.saved = true;
    this.editing = false;
    this.saveButton.setLabel('GUARDADO EN RANKING');
    this.saveButton.setEnabled(false);
    this.savedMessage.setText('¡Puntuación guardada en el ranking!');
    this.refreshSlots();
  }

  private playAgain(): void {
    this.getGameState().resetRun();
    if (!this.scene.isActive('HUDScene')) {
      this.scene.launch('HUDScene');
    }
    this.scene.start('LevelScene', { level: 1 });
  }

  private goToMenu(): void {
    this.scene.stop('LevelScene');
    this.scene.stop('HUDScene');
    this.scene.start('MenuScene');
  }
}
