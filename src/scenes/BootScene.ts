// Boot scene (T13 / S9, S12): preloads ALL generated assets from
// assets/manifest.json and hands over to MenuScene.
//
// PRELOAD LIST GENERATION (reproducible): the two arrays below were
// generated programmatically from assets/manifest.json with a one-off
// Node script (no new dependency) that maps every manifest entry to a
// [key, file] pair: kind 'image' -> loadGeneratedTexture, kind 'audio'
// -> loadGeneratedAudio (BaseScene helpers, both reading
// assets/generated/). Regenerate by re-running such a script against
// the manifest and replacing the arrays; do not hand-edit the list.
// The manifest is the source of truth (90 entries at delivery).
// User-facing strings in Spanish; code in English.

import { GAME_HEIGHT, GAME_WIDTH } from '../config/constants';
import { BaseScene } from './BaseScene';

/** [texture key, filename] for every image entry in assets/manifest.json. */
const GENERATED_TEXTURES: readonly (readonly [string, string])[] = [
  ['vega-idle', 'vega-idle.png'],
  ['vega-run1', 'vega-run1.png'],
  ['vega-run2', 'vega-run2.png'],
  ['vega-jump', 'vega-jump.png'],
  ['vega-fall', 'vega-fall.png'],
  ['vega-shoot', 'vega-shoot.png'],
  ['vega-hurt', 'vega-hurt.png'],
  ['vega-dead', 'vega-dead.png'],
  ['torvo-idle', 'torvo-idle.png'],
  ['torvo-run1', 'torvo-run1.png'],
  ['torvo-run2', 'torvo-run2.png'],
  ['torvo-jump', 'torvo-jump.png'],
  ['torvo-fall', 'torvo-fall.png'],
  ['torvo-shoot', 'torvo-shoot.png'],
  ['torvo-hurt', 'torvo-hurt.png'],
  ['torvo-dead', 'torvo-dead.png'],
  ['farero-idle', 'farero-idle.png'],
  ['farero-run1', 'farero-run1.png'],
  ['farero-run2', 'farero-run2.png'],
  ['farero-jump', 'farero-jump.png'],
  ['farero-fall', 'farero-fall.png'],
  ['farero-shoot', 'farero-shoot.png'],
  ['farero-hurt', 'farero-hurt.png'],
  ['farero-dead', 'farero-dead.png'],
  ['bg-01-jungle', 'bg-01-jungle.jpg'],
  ['bg-02-destroyed-city', 'bg-02-destroyed-city.jpg'],
  ['bg-03-caverns', 'bg-03-caverns.jpg'],
  ['bg-04-military-base', 'bg-04-military-base.jpg'],
  ['bg-05-desert', 'bg-05-desert.jpg'],
  ['bg-06-snow-mountain', 'bg-06-snow-mountain.jpg'],
  ['bg-07-factory', 'bg-07-factory.jpg'],
  ['bg-08-laboratory', 'bg-08-laboratory.jpg'],
  ['bg-09-spaceship', 'bg-09-spaceship.jpg'],
  ['bg-10-final-fortress', 'bg-10-final-fortress.jpg'],
  ['enemy-grunt', 'enemy-grunt.png'],
  ['enemy-grunt-elite', 'enemy-grunt-elite.png'],
  ['enemy-crawler', 'enemy-crawler.png'],
  ['enemy-crawler-fast', 'enemy-crawler-fast.png'],
  ['enemy-turret', 'enemy-turret.png'],
  ['enemy-turret-aa', 'enemy-turret-aa.png'],
  ['enemy-drone', 'enemy-drone.png'],
  ['enemy-drone-heavy', 'enemy-drone-heavy.png'],
  ['enemy-sniper', 'enemy-sniper.png'],
  ['enemy-sniper-elite', 'enemy-sniper-elite.png'],
  ['enemy-heavy', 'enemy-heavy.png'],
  ['enemy-kamikaze', 'enemy-kamikaze.png'],
  ['enemy-artillery', 'enemy-artillery.png'],
  ['boss-01-jungle', 'boss-01-jungle.png'],
  ['boss-02-city', 'boss-02-city.png'],
  ['boss-03-cavern', 'boss-03-cavern.png'],
  ['boss-04-military', 'boss-04-military.png'],
  ['boss-05-desert', 'boss-05-desert.png'],
  ['boss-06-snow', 'boss-06-snow.png'],
  ['boss-07-factory', 'boss-07-factory.png'],
  ['boss-08-laboratory', 'boss-08-laboratory.png'],
  ['boss-09-spaceship', 'boss-09-spaceship.png'],
  ['boss-10-nucleus-phase1', 'boss-10-nucleus-phase1.png'],
  ['boss-10-nucleus-phase2', 'boss-10-nucleus-phase2.png'],
  ['boss-10-nucleus-phase3', 'boss-10-nucleus-phase3.png'],
  ['weapon-conventional', 'weapon-conventional.png'],
  ['weapon-multishot', 'weapon-multishot.png'],
  ['weapon-laser', 'weapon-laser.png'],
  ['weapon-flamethrower', 'weapon-flamethrower.png'],
  ['weapon-rocket', 'weapon-rocket.png'],
  ['powerup-speed', 'powerup-speed.png'],
  ['powerup-shield', 'powerup-shield.png'],
  ['powerup-extra-life', 'powerup-extra-life.png'],
  ['ui-logo', 'ui-logo.jpg'],
  ['ui-icon-01-jungle', 'ui-icon-01-jungle.jpg'],
  ['ui-icon-02-city', 'ui-icon-02-city.jpg'],
  ['ui-icon-03-cavern', 'ui-icon-03-cavern.jpg'],
  ['ui-icon-04-base', 'ui-icon-04-base.jpg'],
  ['ui-icon-05-desert', 'ui-icon-05-desert.jpg'],
  ['ui-icon-06-snow', 'ui-icon-06-snow.jpg'],
  ['ui-icon-07-factory', 'ui-icon-07-factory.jpg'],
  ['ui-icon-08-lab', 'ui-icon-08-lab.jpg'],
  ['ui-icon-09-spaceship', 'ui-icon-09-spaceship.jpg'],
  ['ui-icon-10-fortress', 'ui-icon-10-fortress.jpg']
];

/** [audio key, filename] for every audio entry in assets/manifest.json. */
const GENERATED_AUDIO: readonly (readonly [string, string])[] = [
  ['music-main', 'music-main.mp3'],
  ['music-boss', 'music-boss.mp3'],
  ['music-victory', 'music-victory.mp3'],
  ['sfx-shoot', 'sfx-shoot.mp3'],
  ['sfx-explosion', 'sfx-explosion.mp3'],
  ['sfx-jump', 'sfx-jump.mp3'],
  ['sfx-hurt', 'sfx-hurt.mp3'],
  ['sfx-death', 'sfx-death.mp3'],
  ['sfx-powerup', 'sfx-powerup.mp3'],
  ['sfx-checkpoint', 'sfx-checkpoint.mp3'],
  ['sfx-gameover', 'sfx-gameover.mp3'],
  ['sfx-victory', 'sfx-victory.mp3']
];

export class BootScene extends BaseScene {
  constructor() {
    super('BootScene');
  }

  preload(): void {
    for (const [key, file] of GENERATED_TEXTURES) {
      this.loadGeneratedTexture(key, file);
    }
    for (const [key, file] of GENERATED_AUDIO) {
      this.loadGeneratedAudio(key, file);
    }
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#0a0e1a');

    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 24, 'ÓRBITA CERO', {
        fontFamily: 'Arial Black, Arial, sans-serif',
        fontSize: '64px',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 40, 'Cargando…', {
        fontFamily: 'Arial, sans-serif',
        fontSize: '20px',
        color: '#9fb4d8',
      })
      .setOrigin(0.5);

    this.fadeTransition('MenuScene', 400);
  }
}
