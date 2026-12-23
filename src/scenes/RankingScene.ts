// Local ranking screen for Órbita Cero (T10 / S7). Top-10 scores from
// localStorage via the pure rankingLogic module; all strings in Spanish.

import { BaseScene } from './BaseScene';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/constants';
import { getCharacterStats } from '../entities/CharacterStats';
import { defaultStorage, loadRanking } from '../ui/rankingLogic';
import { MenuNavigator } from '../ui/menu';
import {
  addBackgroundImage,
  addTitle,
  bodyStyle,
  COLORS,
  FONT_BODY,
  makeButton,
} from '../ui/uiTheme';

export class RankingScene extends BaseScene {
  private navigator!: MenuNavigator;

  constructor() {
    super('RankingScene');
  }

  create(): void {
    addBackgroundImage(this, 'ui-gradient-fallback');
    addTitle(this, GAME_WIDTH / 2, 56, 'RANKING', 48);
    const storage = defaultStorage();
    const entries = storage ? loadRanking(storage) : [];

    if (entries.length === 0) {
      this.add
        .text(
          GAME_WIDTH / 2,
          300,
          'Aún no hay puntuaciones.\n¡Sé la primera leyenda de Órbita Cero!',
          bodyStyle(24, COLORS.muted),
        )
        .setOrigin(0.5)
        .setDepth(5);
    } else {
      const header = { fontFamily: FONT_BODY, fontSize: '18px', color: COLORS.accentCss };
      const row = bodyStyle(17);
      const columns: readonly (readonly [number, string])[] = [
        [60, 'PUESTO'],
        [190, 'INICIALES'],
        [390, 'PERSONAJE'],
        [660, 'PUNTUACIÓN'],
        [920, 'NIVEL'],
        [1080, 'FECHA'],
      ];
      for (const [x, label] of columns) {
        this.add.text(x, 110, label, header).setDepth(5);
      }
      entries.forEach((entry, index) => {
        const y = 152 + index * 36;
        this.add.text(60, y, `#${index + 1}`, row).setDepth(5);
        this.add.text(190, y, entry.initials, row).setDepth(5);
        this.add.text(390, y, getCharacterStats(entry.characterId).displayName, row).setDepth(5);
        this.add.text(660, y, String(entry.score), row).setDepth(5);
        this.add.text(920, y, String(entry.level), row).setDepth(5);
        this.add.text(1080, y, entry.date.slice(0, 10), bodyStyle(17, COLORS.muted)).setDepth(5);
      });
    }

    const backButton = makeButton(this, GAME_WIDTH / 2, GAME_HEIGHT - 52, 'VOLVER', {
      width: 280,
      onSelect: () => this.scene.start('MenuScene'),
    });
    this.navigator = new MenuNavigator(this, [
      { button: backButton, onSelect: () => this.scene.start('MenuScene') },
    ]);
    this.events.once('shutdown', () => this.navigator?.destroy());
  }

  update(): void {
    this.navigator.update();
    if (this.navigator.input.justPressed('CANCEL')) {
      this.scene.start('MenuScene');
    }
  }
}
