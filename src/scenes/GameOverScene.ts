// Game Over screen for Órbita Cero (T10 / S7). Triggered by
// LEVEL_GAME_OVER_EVENT (T13 wires the launch). REINTENTAR starts a
// fresh run at level 1; MENÚ PRINCIPAL returns to the main menu.

import { BaseScene } from './BaseScene';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/constants';
import { MenuNavigator } from '../ui/menu';
import {
  addDimOverlay,
  addPanel,
  addTitle,
  bodyStyle,
  COLORS,
  makeButton,
} from '../ui/uiTheme';

export interface GameOverInitData {
  level?: number;
  score?: number;
}

export class GameOverScene extends BaseScene {
  private navigator!: MenuNavigator;

  constructor() {
    super('GameOverScene');
  }

  init(_data: GameOverInitData = {}): void {
    // Score / best come from the shared GameState at create() time.
  }

  create(): void {
    addDimOverlay(this, 0.78);
    addPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 30, 520, 400);
    addTitle(this, GAME_WIDTH / 2, 190, 'FIN DEL JUEGO', 48, COLORS.dangerCss);
    const gameState = this.getGameState();
    const best = Math.max(gameState.bestScore, gameState.score);
    this.add
      .text(GAME_WIDTH / 2, 270, `Puntuación final: ${gameState.score}`, bodyStyle(24))
      .setOrigin(0.5)
      .setDepth(10);
    this.add
      .text(GAME_WIDTH / 2, 312, `Mejor puntuación: ${best}`, bodyStyle(20, COLORS.muted))
      .setOrigin(0.5)
      .setDepth(10);

    const items = [
      {
        button: makeButton(this, GAME_WIDTH / 2, 400, 'REINTENTAR', {
          onSelect: () => this.retry(),
        }),
        onSelect: () => this.retry(),
      },
      {
        button: makeButton(this, GAME_WIDTH / 2, 476, 'MENÚ PRINCIPAL', {
          onSelect: () => this.goToMenu(),
        }),
        onSelect: () => this.goToMenu(),
      },
    ];
    this.navigator = new MenuNavigator(this, items);
    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 70, 'Flechas + Enter · Gamepad · Ratón', bodyStyle(15, COLORS.muted))
      .setOrigin(0.5)
      .setDepth(10);
    this.events.once('shutdown', () => this.navigator?.destroy());
  }

  update(): void {
    this.navigator.update();
  }

  private retry(): void {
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
