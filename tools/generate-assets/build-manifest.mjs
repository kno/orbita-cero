#!/usr/bin/env node
// Builds assets/manifest.json deterministically from the Orbita Cero asset
// catalog. No network access and no API key: this only writes the catalog.
// Run: node tools/generate-assets/build-manifest.mjs
import { mkdirSync, writeFileSync, renameSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const manifestPath = resolve(root, 'assets', 'manifest.json');

// Verified against https://gen.pollinations.ai/models on 2026-12-22.
// Image primary: black-forest-labs/flux.1-schnell (free, healthy).
// Music primary: elevenlabs/music-v2.5 (healthy). SFX primary:
// elevenlabs/eleven-text-to-sound-v3 (healthy). Fallbacks are tried in
// order by generate.mjs if a model fails; the model that worked is
// recorded on the entry as `modelUsed` at generation time.
const IMAGE_MODEL = 'black-forest-labs/flux.1-schnell';
const IMAGE_FALLBACKS = ['black-forest-labs/flux.1.1-pro', 'black-forest-labs/flux.2-flex'];
const MUSIC_MODEL = 'elevenlabs/music-v2.5';
const MUSIC_FALLBACKS = ['elevenlabs/music-v2', 'google/lyria-3.5'];
const SFX_MODEL = 'elevenlabs/eleven-text-to-sound-v3';
const SFX_FALLBACKS = [
  'elevenlabs/eleven-text-to-sound-v2',
  'stability-ai/stable-audio-3',
  'sonilo/sonilo-1.1-sfx',
];

const STYLE = 'retro-neon palette, high-resolution clean HD game art, original design, no text, no watermark';
const SPRITE_BG = 'single full-body character sprite, side view facing right, plain solid flat light-grey background, centered, full body visible, crisp edges, suitable for background keying';

const assets = [];
let counter = 0;
function nextSeed(base) {
  counter += 1;
  return base + counter * 7;
}

function image(id, category, prompt, { width, height, seed, model = IMAGE_MODEL, fallbacks = IMAGE_FALLBACKS } = {}) {
  assets.push({
    id, kind: 'image', category, prompt, model,
    ...(fallbacks.length ? { fallbackModels: fallbacks } : {}),
    width, height, seed,
    file: `${id}.jpg`, status: 'pending',
  });
}

function audio(id, category, prompt, { model, fallbacks } = {}) {
  assets.push({
    id, kind: 'audio', category, prompt, model,
    ...(fallbacks.length ? { fallbackModels: fallbacks } : {}),
    file: `${id}.mp3`, status: 'pending',
  });
}

// ---------------------------------------------------------------------------
// Characters: 3 selectable heroes x 8 poses. Same seed and locked design
// description per character so every pose depicts the same character.
// ---------------------------------------------------------------------------
const CHARACTERS = [
  {
    name: 'vega',
    seed: 1001,
    design: 'Vega, a balanced resistance fighter: short dark bob haircut, teal armored jacket with orange trim, orange-tinted visor goggles, light grey shoulder armor, dark cargo pants, brown boots, holding a compact futuristic rifle',
  },
  {
    name: 'torvo',
    seed: 2002,
    design: 'Torvo, a heavy tank soldier: bald muscular man with a short dark beard and scar on his left cheek, heavy red-orange powered plating, bulky armored shoulders, dark olive uniform underneath, huge two-handed rocket launcher on his back',
  },
  {
    name: 'farero',
    seed: 3003,
    design: 'Farero, a fast scout: long blonde ponytail, cyan scarf flowing behind, slim navy-blue and white armored suit with glowing cyan chest light, light grey boots, dual small blasters held low',
  },
];
const POSES = {
  idle: 'standing alert in a relaxed idle stance, feet apart, weapon held ready at waist height',
  run1: 'mid-run stride, one leg extended forward, one leg trailing, arms pumping, dynamic running pose',
  run2: 'mid-run stride, opposite leg extended forward, other leg trailing, dynamic running pose',
  jump: 'airborne jumping pose, knees bent, arms raised slightly, legs tucked',
  fall: 'descending pose, arms out for balance, legs slightly bent, falling downward',
  shoot: 'firing pose, leaning forward, aiming weapon straight ahead with both hands',
  hurt: 'recoiling hurt pose, torso twisted back, one hand clutching the chest, grimacing',
  dead: 'lying flat on the ground, defeated, weapon dropped beside, motionless',
};
for (const character of CHARACTERS) {
  for (const [pose, poseDescription] of Object.entries(POSES)) {
    image(`${character.name}-${pose}`, 'characters',
      `${character.design}, ${poseDescription}. ${SPRITE_BG}. ${STYLE}`,
      { width: 512, height: 512, seed: character.seed });
  }
}

// ---------------------------------------------------------------------------
// Backgrounds: 10 panoramic, painted side-scrolling level backdrops.
// ---------------------------------------------------------------------------
const BACKGROUNDS = [
  ['bg-01-jungle', 'dense tropical jungle at dawn, giant ferns and mossy stone ruins, shafts of golden light through misty canopy, a clear dirt path through the undergrowth, layered parallax depth, painted panoramic side-scrolling platform game background, no characters'],
  ['bg-02-destroyed-city', 'destroyed neon city at dusk, collapsed skyscrapers, fires and smoke, flickering street lamps, rubble-strewn streets, rescue drones in the distance, painted panoramic side-scrolling platform game background, no characters'],
  ['bg-03-caverns', 'vast underground caverns with glowing cyan crystals, hanging stalactites, rock platforms and floating stone shelves, torch-lit tunnels receding into darkness, painted panoramic side-scrolling platform game background, no characters'],
  ['bg-04-military-base', 'abandoned military base at night, concrete barracks and watchtowers, floodlights, sandbag emplacements, crashed transport aircraft, fog and searchlights, painted panoramic side-scrolling platform game background, no characters'],
  ['bg-05-desert', 'sandy desert canyon at sunset, mesas and rock arches, wrecked armored vehicles half-buried in sand, heat haze and dust storms on the horizon, painted panoramic side-scrolling platform game background, no characters'],
  ['bg-06-snow-mountain', 'snow-covered mountain pass in a blizzard, icy peaks, frozen waterfall, pine trees bent under snow, slippery ice path, cold blue and white palette with neon accents, painted panoramic side-scrolling platform game background, no characters'],
  ['bg-07-factory', 'huge industrial factory interior, conveyor belts and giant pipes, molten metal channels, robotic arms, hanging chains and warning lights, sparks in the air, painted panoramic side-scrolling platform game background, no characters'],
  ['bg-08-laboratory', 'high-tech orbital defense laboratory, glass containment tanks with glowing green specimens, control consoles and holographic screens, sterile white and teal interior with red alarm lights, painted panoramic side-scrolling platform game background, no characters'],
  ['bg-09-spaceship', 'interior of a vast spaceship corridor, starfield visible through huge windows, glowing engine conduits, crew stations and docking bays, reduced-gravity floating debris, painted panoramic side-scrolling platform game background, no characters'],
  ['bg-10-final-fortress', 'final orbital fortress command chamber, massive central core reactor, battle stations and energy shields, dark metal and glowing orange cores, storm clouds outside the viewports, painted panoramic side-scrolling platform game background, no characters'],
];
for (const [id, scene] of BACKGROUNDS) {
  image(id, 'backgrounds', `${scene}. ${STYLE}`,
    { width: 2048, height: 1024, seed: nextSeed(4100) });
}

// ---------------------------------------------------------------------------
// Enemies: 8 distinct behaviours + 4 cheap variants.
// ---------------------------------------------------------------------------
const ENEMIES = [
  ['enemy-grunt', 'standard resistance soldier enemy, grey-green infantry armor, short rifle, hostile stance, walking side view'],
  ['enemy-grunt-elite', 'elite variant of the resistance soldier enemy, black and red heavy infantry armor, longer assault rifle, sunglasses, walking side view'],
  ['enemy-crawler', 'low quadruped crawler enemy, segmented dark metal body with four clawed legs, glowing red eye sensor, side view'],
  ['enemy-crawler-fast', 'small fast crawler enemy variant, compact orange and black body, six thin legs, glowing yellow eye sensor, side view'],
  ['enemy-turret', 'fixed gun turret on a concrete base, rotating twin cannon barrel, cable conduits, frontal three-quarter view'],
  ['enemy-turret-aa', 'anti-air turret variant, tall tripod mount with a single long upward-angled cannon, radar dish on top, side view'],
  ['enemy-drone', 'flying combat drone, round hover body with a single red camera eye and small cannon, rotor disc on top, side view'],
  ['enemy-drone-heavy', 'heavy flying drone variant, bulky hexagonal armored body, twin cannons and shield plates, side view'],
  ['enemy-sniper', 'long-range sniper enemy in a ghillie-style cloak, very long scoped rifle, crouched side view'],
  ['enemy-sniper-elite', 'elite sniper enemy variant, sleek black suit with a glowing green visor, long plasma rifle, crouched side view'],
  ['enemy-heavy', 'armored heavy enemy, huge broad soldier in bulky grey battle armor, massive minigun, slow heavy stance, side view'],
  ['enemy-kamikaze', 'kamikaze exploder enemy, small hunched robot covered in blinking red explosive packs, side view'],
  ['enemy-artillery', 'artillery enemy on a tracked base lobbing arcing mortar shells, long angled mortar tube, side view'],
];
// 8 base + 4 variants = 12 entries; drop nothing, keep every listed one.
for (const [id, description] of ENEMIES) {
  image(id, 'enemies', `${description}. Single enemy game sprite, plain solid flat light-grey background, centered, crisp edges, suitable for background keying. ${STYLE}`,
    { width: 512, height: 512, seed: nextSeed(5100) });
}

// ---------------------------------------------------------------------------
// Bosses: one per level theme. The final boss, Núcleo, in 3 phases.
// ---------------------------------------------------------------------------
const BOSSES = [
  ['boss-01-jungle', 'giant vine-spider plant boss, thorny trunk body with leaf blades and glowing orange flower core, eight grasping root legs, side view'],
  ['boss-02-city', 'rooftop mech gunner boss, large humanoid walker mech with a long cannon arm, city skyline behind it, side view'],
  ['boss-03-cavern', 'crystal golem boss, hulking rock giant made of glowing cyan crystals, jagged crystal arms, side view'],
  ['boss-04-military', 'tank exosuit boss, armored quadruped war machine with a rotating turret and missile racks, side view'],
  ['boss-05-desert', 'sand worm mech boss, segmented serpentine war machine emerging from sand with a drill head and laser eyes, side view'],
  ['boss-06-snow', 'frost ice golem boss, towering figure of ice and snow with frozen sword arms and a glowing blue core, side view'],
  ['boss-07-factory', 'conveyor robot titan boss, huge industrial automaton with piston arms and a furnace chest, sparks falling, side view'],
  ['boss-08-laboratory', 'mutant bio-mech boss, biomechanical horror with glowing green veins, extra arms and a glass containment core, side view'],
  ['boss-09-spaceship', 'orbital defense platform boss, massive hovering battleship turret with shield generators and energy cannons, side view'],
  ['boss-10-nucleus-phase1', 'Nucleo, final boss phase one: a floating spherical orbital AI core with a calm glowing blue eye and smooth chrome rings, side view'],
  ['boss-10-nucleus-phase2', 'Nucleo, final boss phase two: cracked burning AI core, glowing orange cracks, broken rings and sparking tendrils, side view'],
  ['boss-10-nucleus-phase3', 'Nucleo, final boss phase three: giant multi-armed final form of the AI core, multiple glowing red eyes, huge weapon arms and a fractured halo ring, side view'],
];
for (const [id, description] of BOSSES) {
  image(id, 'bosses', `${description}. Single large boss game sprite, plain solid flat light-grey background, centered, full body visible, crisp edges, suitable for background keying. ${STYLE}`,
    { width: 1024, height: 768, seed: nextSeed(6100) });
}

// ---------------------------------------------------------------------------
// Weapons and powerups: pickup icons.
// ---------------------------------------------------------------------------
const WEAPONS = [
  ['weapon-conventional', 'conventional energy rifle weapon pickup icon'],
  ['weapon-multishot', 'multishot scatter blaster weapon pickup icon firing three parallel bolts'],
  ['weapon-laser', 'laser cannon weapon pickup icon with a glowing beam emitter'],
  ['weapon-flamethrower', 'flamethrower weapon pickup icon with a fuel tank and nozzle'],
  ['weapon-rocket', 'rocket launcher weapon pickup icon with a large tube and rocket'],
];
for (const [id, description] of WEAPONS) {
  image(id, 'weapons', `${description}, centered icon on plain solid flat dark background, retro-neon glow, high detail. ${STYLE}`,
    { width: 512, height: 512, seed: nextSeed(7100) });
}
const POWERUPS = [
  ['powerup-speed', 'speed powerup icon: glowing cyan running boots with motion trails'],
  ['powerup-shield', 'shield powerup icon: glowing blue energy shield bubble with a hexagonal ring'],
  ['powerup-extra-life', 'extra life powerup icon: glowing pink heart with a white star inside'],
];
for (const [id, description] of POWERUPS) {
  image(id, 'powerups', `${description}, centered icon on plain solid flat dark background, retro-neon glow, high detail. ${STYLE}`,
    { width: 512, height: 512, seed: nextSeed(8100) });
}

// ---------------------------------------------------------------------------
// UI: title logo plus one small icon per level.
// ---------------------------------------------------------------------------
image('ui-logo', 'ui',
  'Title logo art for the video game ORBITA CERO, bold stylized retro-neon letters with a glowing orbital ring and satellite emblem, dark space background, clean vector-like lettering. No other text.',
  { width: 2048, height: 1024, seed: nextSeed(9100) });
const LEVEL_ICONS = [
  ['ui-icon-01-jungle', 'jungle leaf'], ['ui-icon-02-city', 'burning city skyscraper'],
  ['ui-icon-03-cavern', 'glowing crystal'], ['ui-icon-04-base', 'military watchtower'],
  ['ui-icon-05-desert', 'desert sun over dunes'], ['ui-icon-06-snow', 'snowflake over mountain'],
  ['ui-icon-07-factory', 'industrial gear'], ['ui-icon-08-lab', 'laboratory flask'],
  ['ui-icon-09-spaceship', 'spaceship'], ['ui-icon-10-fortress', 'orbital fortress'],
];
for (const [id, subject] of LEVEL_ICONS) {
  image(id, 'ui', `Small level select icon of a ${subject}, simple bold silhouette, retro-neon glow, centered on plain solid dark background. ${STYLE}`,
    { width: 256, height: 256, seed: nextSeed(9200) });
}

// ---------------------------------------------------------------------------
// Audio: 3 reusable music loops (ground/level, boss, victory) and 9 SFX.
// Per-level music is intentionally not generated: the 3 loops are reused
// with different intensity/volume per level (see notes).
// ---------------------------------------------------------------------------
audio('music-main', 'music',
  'Retro 8-bit synth chiptune loop for a side-scrolling run and gun game, driving bass line, energetic percussion, synth lead melody, jungle adventure theme, upbeat and heroic, seamless loop, no vocals',
  { model: MUSIC_MODEL, fallbacks: MUSIC_FALLBACKS });
audio('music-boss', 'music',
  'Intense retro boss battle theme for a run and gun game, aggressive distorted synth bass, fast drums, dark minor-key lead, tense and dramatic, seamless loop, no vocals',
  { model: MUSIC_MODEL, fallbacks: MUSIC_FALLBACKS });
audio('music-victory', 'music',
  'Triumphant retro victory fanfare loop for a run and gun game, bright synth brass melody, celebratory arpeggios, heroic ending theme, seamless loop, no vocals',
  { model: MUSIC_MODEL, fallbacks: MUSIC_FALLBACKS });

const SFX = [
  ['sfx-shoot', 'short laser gunshot sound effect, sharp zap with a brief metallic click, arcade retro style, dry, no music'],
  ['sfx-explosion', 'big explosion sound effect, deep boom with rumbling debris and a decaying tail, arcade retro style, no music'],
  ['sfx-jump', 'short cartoon jump whoosh sound effect, quick upward swoosh, arcade retro style, no music'],
  ['sfx-hurt', 'short hurt thud sound effect, blunt impact with a low metallic ring, arcade retro style, no music'],
  ['sfx-death', 'character death sound effect, descending slide whistle with a heavy thud landing, arcade retro style, no music'],
  ['sfx-powerup', 'happy powerup pickup chime sound effect, ascending bright arpeggio blips, arcade retro style, no music'],
  ['sfx-checkpoint', 'checkpoint reached sound effect, warm bell chime with a soft echo, arcade retro style, no music'],
  ['sfx-gameover', 'game over sound effect, slow descending sad synth tones with a final low note, arcade retro style, no music'],
  ['sfx-victory', 'short victory fanfare sound effect, triumphant three-note brass stab with sparkle, arcade retro style, no music'],
];
for (const [id, prompt] of SFX) {
  audio(id, 'sfx', prompt, { model: SFX_MODEL, fallbacks: SFX_FALLBACKS });
}

const manifest = {
  version: 1,
  generatedBy: 'tools/generate-assets/build-manifest.mjs',
  baseUrl: 'https://gen.pollinations.ai',
  notes: [
    'Secret key is read only by tools/generate-assets/generate.mjs from the key file at the repo root at build time; it is never written here.',
    'Characters share one seed and one locked design description per character across all poses for visual consistency.',
    'Music: only 3 reusable loops are generated (music-main for ground/level, music-boss, music-victory); per-level loops are not generated and levels reuse music-main with different volume/intensity.',
    'Bosses: 9 level bosses plus the final boss Nucleo in 3 phase variants (boss-10-nucleus-phase1/2/3), one boss theme per level.',
    'Audio generation is expensive/slow, so the full run is gated behind the 4-asset validation batch; see generate.mjs --only.',
    'Fallback models are tried in order when the primary model fails; the model that succeeded is recorded on the entry as modelUsed.',
  ],
  assets,
};

mkdirSync(dirname(manifestPath), { recursive: true });
const tmp = `${manifestPath}.tmp`;
writeFileSync(tmp, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
renameSync(tmp, manifestPath);
console.log(`Wrote ${assets.length} assets to ${manifestPath}`);
