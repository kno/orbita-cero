// Main menu for Órbita Cero (T10 / S7). Keyboard (arrows + Enter),
// gamepad and mouse navigation via MenuNavigator / makeButton.

import { BaseScene } from './BaseScene';
import { installKonami, type KonamiHandle } from '../extras/KonamiCode';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/constants';
import { MenuNavigator } from '../ui/menu';
import {
  addBackgroundImage,
  addTitle,
  bodyStyle,
  COLORS,
  FONT_BODY,
  makeButton,
} from '../ui/uiTheme';

export class MenuScene extends BaseScene {
  private navigator!: MenuNavigator;
  private konamiHandle: KonamiHandle | null = null;

  constructor() {
    super('MenuScene');
  }

  preload(): void {
    this.loadGeneratedTexture('ui-logo', 'ui-logo.jpg');
  }

  create(): void {
    addBackgroundImage(this, 'ui-gradient-fallback');
    if (this.textures.exists('ui-logo')) {
      this.add
        .image(GAME_WIDTH / 2, 170, 'ui-logo')
        .setDisplaySize(560, 280)
        .setDepth(2);
    } else {
      addTitle(this, GAME_WIDTH / 2, 150, 'ÓRBITA CERO', 72);
    }
    this.add
      .text(GAME_WIDTH / 2, 300, 'Resistencia orbital · Run & Gun', {
        fontFamily: FONT_BODY,
        fontSize: '22px',
        color: COLORS.muted,
      })
      .setOrigin(0.5)
      .setDepth(2);

    const items = [
      {
        button: makeButton(this, GAME_WIDTH / 2, 390, 'JUGAR', {
          onSelect: () => this.scene.start('CharacterSelectScene'),
        }),
        onSelect: () => this.scene.start('CharacterSelectScene'),
      },
      {
        button: makeButton(this, GAME_WIDTH / 2, 466, 'PERSONAJES', {
          onSelect: () => this.scene.start('CharacterSelectScene'),
        }),
        onSelect: () => this.scene.start('CharacterSelectScene'),
      },
      {
        button: makeButton(this, GAME_WIDTH / 2, 542, 'INSTRUCCIONES', {
          onSelect: () => this.scene.start('InstructionsScene'),
        }),
        onSelect: () => this.scene.start('InstructionsScene'),
      },
      {
        button: makeButton(this, GAME_WIDTH / 2, 618, 'RANKING', {
          onSelect: () => this.scene.start('RankingScene'),
        }),
        onSelect: () => this.scene.start('RankingScene'),
      },
    ];
    this.konamiHandle = installKonami(this, () => this.showKonamiBanner());
    this.navigator = new MenuNavigator(this, items);
    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 28, 'Flechas + Enter · Gamepad · Ratón', bodyStyle(16, COLORS.muted))
      .setOrigin(0.5)
      .setDepth(2);

    this.events.once('shutdown', () => this.navigator?.destroy());
  }

  update(): void {
    this.konamiHandle?.update();
    this.navigator.update();
  }

  private showKonamiBanner(): void {
    this.playSfx('powerup');
    const banner = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 80, '¡CÓDIGO KONAMI! MODO LEYENDA ACTIVADO', {
        fontFamily: 'Arial Black, Arial, sans-serif',
        fontSize: '30px',
        color: '#ffd166',
      })
      .setOrigin(0.5)
      .setDepth(400);
    this.tweens.add({ targets: banner, scaleX: 1.1, scaleY: 1.1, duration: 200, yoyo: true, repeat: 4 });
    this.time.delayedCall(3000, () => banner.destroy());
  }
}
