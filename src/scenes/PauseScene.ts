// Pause overlay for Órbita Cero (T10 / S7). Launched on LEVEL_PAUSED_EVENT
// (T13 wires the launch); resume stops this scene and emits
// LEVEL_RESUMED_EVENT on LevelScene.

import { BaseScene } from './BaseScene';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/constants';
import { LEVEL_RESUMED_EVENT } from './LevelScene';
import { MenuNavigator } from '../ui/menu';
import {
  addDimOverlay,
  addPanel,
  addTitle,
  bodyStyle,
  COLORS,
  makeButton,
} from '../ui/uiTheme';

export class PauseScene extends BaseScene {
  private navigator!: MenuNavigator;

  constructor() {
    super('PauseScene');
  }

  create(): void {
    addDimOverlay(this, 0.72);
    addPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 40, 460, 380);
    addTitle(this, GAME_WIDTH / 2, 220, 'PAUSA', 52);
    this.add
      .text(GAME_WIDTH / 2, 280, 'La partida está en pausa', bodyStyle(18, COLORS.muted))
      .setOrigin(0.5)
      .setDepth(10);

    const items = [
      {
        button: makeButton(this, GAME_WIDTH / 2, 360, 'SEGUIR', {
          onSelect: () => this.resume(),
        }),
        onSelect: () => this.resume(),
      },
      {
        button: makeButton(this, GAME_WIDTH / 2, 436, 'REINICIAR NIVEL', {
          onSelect: () => this.restartLevel(),
        }),
        onSelect: () => this.restartLevel(),
      },
      {
        button: makeButton(this, GAME_WIDTH / 2, 512, 'MENÚ PRINCIPAL', {
          onSelect: () => this.goToMenu(),
        }),
        onSelect: () => this.goToMenu(),
      },
    ];
    this.navigator = new MenuNavigator(this, items);
    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 80, 'Flechas + Enter · Gamepad · Ratón', bodyStyle(15, COLORS.muted))
      .setOrigin(0.5)
      .setDepth(10);
    this.events.once('shutdown', () => this.navigator?.destroy());
  }

  update(): void {
    this.navigator.update();
    if (this.navigator.input.justPressed('CANCEL')) {
      this.resume();
    }
  }

  private resume(): void {
    const levelScene = this.game.scene.getScene('LevelScene');
    levelScene?.events.emit(LEVEL_RESUMED_EVENT, { level: this.getGameState().level });
    this.scene.stop('PauseScene');
  }

  private restartLevel(): void {
    this.scene.start('LevelScene', { level: this.getGameState().level });
  }

  private goToMenu(): void {
    this.scene.stop('LevelScene');
    this.scene.stop('HUDScene');
    this.scene.start('MenuScene');
  }
}
