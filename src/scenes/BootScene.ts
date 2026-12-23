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
  ['vega-idle', 'vega-idle.jpg'],
  ['vega-run1', 'vega-run1.jpg'],
  ['vega-run2', 'vega-run2.jpg'],
  ['vega-jump', 'vega-jump.jpg'],
  ['vega-fall', 'vega-fall.jpg'],
  ['vega-shoot', 'vega-shoot.jpg'],
  ['vega-hurt', 'vega-hurt.jpg'],
  ['vega-dead', 'vega-dead.jpg'],
  ['torvo-idle', 'torvo-idle.jpg'],
  ['torvo-run1', 'torvo-run1.jpg'],
  ['torvo-run2', 'torvo-run2.jpg'],
  ['torvo-jump', 'torvo-jump.jpg'],
  ['torvo-fall', 'torvo-fall.jpg'],
  ['torvo-shoot', 'torvo-shoot.jpg'],
  ['torvo-hurt', 'torvo-hurt.jpg'],
  ['torvo-dead', 'torvo-dead.jpg'],
  ['farero-idle', 'farero-idle.jpg'],
  ['farero-run1', 'farero-run1.jpg'],
  ['farero-run2', 'farero-run2.jpg'],
  ['farero-jump', 'farero-jump.jpg'],
  ['farero-fall', 'farero-fall.jpg'],
  ['farero-shoot', 'farero-shoot.jpg'],
  ['farero-hurt', 'farero-hurt.jpg'],
  ['farero-dead', 'farero-dead.jpg'],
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
  ['enemy-grunt', 'enemy-grunt.jpg'],
  ['enemy-grunt-elite', 'enemy-grunt-elite.jpg'],
  ['enemy-crawler', 'enemy-crawler.jpg'],
  ['enemy-crawler-fast', 'enemy-crawler-fast.jpg'],
  ['enemy-turret', 'enemy-turret.jpg'],
  ['enemy-turret-aa', 'enemy-turret-aa.jpg'],
  ['enemy-drone', 'enemy-drone.jpg'],
  ['enemy-drone-heavy', 'enemy-drone-heavy.jpg'],
  ['enemy-sniper', 'enemy-sniper.jpg'],
  ['enemy-sniper-elite', 'enemy-sniper-elite.jpg'],
  ['enemy-heavy', 'enemy-heavy.jpg'],
  ['enemy-kamikaze', 'enemy-kamikaze.jpg'],
  ['enemy-artillery', 'enemy-artillery.jpg'],
  ['boss-01-jungle', 'boss-01-jungle.jpg'],
  ['boss-02-city', 'boss-02-city.jpg'],
  ['boss-03-cavern', 'boss-03-cavern.jpg'],
  ['boss-04-military', 'boss-04-military.jpg'],
  ['boss-05-desert', 'boss-05-desert.jpg'],
  ['boss-06-snow', 'boss-06-snow.jpg'],
  ['boss-07-factory', 'boss-07-factory.jpg'],
  ['boss-08-laboratory', 'boss-08-laboratory.jpg'],
  ['boss-09-spaceship', 'boss-09-spaceship.jpg'],
  ['boss-10-nucleus-phase1', 'boss-10-nucleus-phase1.jpg'],
  ['boss-10-nucleus-phase2', 'boss-10-nucleus-phase2.jpg'],
  ['boss-10-nucleus-phase3', 'boss-10-nucleus-phase3.jpg'],
  ['weapon-conventional', 'weapon-conventional.jpg'],
  ['weapon-multishot', 'weapon-multishot.jpg'],
  ['weapon-laser', 'weapon-laser.jpg'],
  ['weapon-flamethrower', 'weapon-flamethrower.jpg'],
  ['weapon-rocket', 'weapon-rocket.jpg'],
  ['powerup-speed', 'powerup-speed.jpg'],
  ['powerup-shield', 'powerup-shield.jpg'],
  ['powerup-extra-life', 'powerup-extra-life.jpg'],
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
