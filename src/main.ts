import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './config/constants';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { CharacterSelectScene } from './scenes/CharacterSelectScene';
import { InstructionsScene } from './scenes/InstructionsScene';
import { RankingScene } from './scenes/RankingScene';
import { LevelScene } from './scenes/LevelScene';
import { HUDScene } from './ui/HUD';
import { PauseScene } from './scenes/PauseScene';
import { GameOverScene } from './scenes/GameOverScene';
import { VictoryScene } from './scenes/VictoryScene';

// BaseScene is abstract (helpers only) and is intentionally NOT
// registered. GameScene (T5 demo level) is intentionally NOT
// registered: the playable path is BootScene -> MenuScene ->
// CharacterSelectScene -> LevelScene + HUDScene. GameScene.ts is kept
// untouched as a demo artifact.
new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#0a0e1a',
  pixelArt: false,
  input: { gamepad: true },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 1400 },
      debug: false,
    },
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [
    BootScene,
    MenuScene,
    CharacterSelectScene,
    InstructionsScene,
    RankingScene,
    LevelScene,
    HUDScene,
    PauseScene,
    GameOverScene,
    VictoryScene,
  ],
});
