// In-game HUD overlay for Órbita Cero (T10 / S7).
// Parallel Phaser scene ('HUDScene'), launched alongside LevelScene.
// Updates only on GameState subscriptions and LevelScene events; the
// boss health bar is the sole per-frame poll (LevelScene has no public
// boss accessor, so it reads BossSpawner defensively when present).

import Phaser from 'phaser';
import { BaseScene } from '../scenes/BaseScene';
import { GAME_WIDTH } from '../config/constants';
import {
  BOSS_TRIGGERED_EVENT,
  LEVEL_COMPLETE_EVENT,
  LEVEL_GAME_OVER_EVENT,
  LEVEL_STARTED_EVENT,
  LEVEL_VICTORY_EVENT,
  type LevelSceneInitData,
} from '../scenes/LevelScene';
import { WEAPON_DEFINITIONS } from '../weapons/definitions';
import { POWERUP_DEFINITIONS } from '../weapons/definitions';
import { getSharedAudioManager } from '../audio/AudioManager';
import { getLevelMetadata } from '../levels/levelLogic';
import { getBossStats } from '../bosses/bossLogic';
import type { GameStateListener, RunState } from '../core/GameState';
import { addIcon, bodyStyle, COLORS, titleStyle } from './uiTheme';

export interface HudInitData extends LevelSceneInitData {
  level?: number;
}

interface BossLike {
  hp: number;
  maxHp: number;
  dead: boolean;
}

interface BossSpawnerLike {
  getBosses(): readonly BossLike[];
}

function tryGetBossSpawner(scene: Phaser.Scene): BossSpawnerLike | null {
  try {
    const levelScene = scene.game.scene.getScene('LevelScene');
    if (!levelScene || !levelScene.scene.isActive()) return null;
    // SAFETY: LevelScene keeps its BossSpawner in a private field with no
    // public getter, so runtime access by name is the only way to poll
    // boss hp; guarded by the getBosses check and try/catch below.
    const candidate = (levelScene as unknown as { bossSpawner?: unknown }).bossSpawner;
    if (candidate && typeof (candidate as BossSpawnerLike).getBosses === 'function') {
      return candidate as BossSpawnerLike;
    }
  } catch {
    // No public boss accessor: the banner on BOSS_TRIGGERED is the fallback.
  }
  return null;
}

export class HUDScene extends BaseScene {
  private livesText!: Phaser.GameObjects.Text;
  private weaponText!: Phaser.GameObjects.Text;
  private weaponIcon: Phaser.GameObjects.GameObject | null = null;
  private scoreText!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private powerupText!: Phaser.GameObjects.Text;
  private muteText!: Phaser.GameObjects.Text;
  private bossContainer!: Phaser.GameObjects.Container;
  private bossNameText!: Phaser.GameObjects.Text;
  private bossFill!: Phaser.GameObjects.Rectangle;
  private bossMaxHp = 0;
  private bossActive = false;
  private unsubscribe: (() => void) | null = null;
  private unsubscribeMute: (() => void) | null = null;

  constructor() {
    super('HUDScene');
  }

  create(): void {
    const gameState = this.getGameState();
    this.cameras.main.setBackgroundColor('#000000');

    this.livesText = this.add
      .text(16, 12, '', titleStyle(26, COLORS.heart))
      .setScrollFactor(0)
      .setDepth(1000);
    this.weaponText = this.add
      .text(76, 48, '', bodyStyle(18, COLORS.accentCss))
      .setScrollFactor(0)
      .setDepth(1000);
    this.scoreText = this.add
      .text(GAME_WIDTH - 16, 12, '', titleStyle(26, COLORS.text))
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(1000);
    this.levelText = this.add
      .text(GAME_WIDTH - 16, 48, '', bodyStyle(18, COLORS.muted))
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(1000);
    this.powerupText = this.add
      .text(16, 84, '', bodyStyle(16, COLORS.primaryCss))
      .setScrollFactor(0)
      .setDepth(1000);
    this.muteText = this.add
      .text(GAME_WIDTH - 16, 80, '', bodyStyle(14, COLORS.muted))
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(1000);

    this.bossNameText = this.add.text(0, 0, '', titleStyle(20, COLORS.dangerCss)).setOrigin(0.5, 0);
    const bossTrack = this.add.rectangle(0, 26, 520, 14, 0x1a1a2e).setStrokeStyle(2, COLORS.danger, 1);
    this.bossFill = this.add.rectangle(-260 + 4, 26, 512, 10, COLORS.danger).setOrigin(0, 0.5);
    this.bossContainer = this.add
      .container(GAME_WIDTH / 2, 84, [this.bossNameText, bossTrack, this.bossFill])
      .setDepth(1000)
      .setVisible(false);

    // Mute state is owned by AudioManager (M key handled in its init);
    // this HUD only mirrors isMuted()/onMuteChange, never toggles locally.
    this.unsubscribeMute = getSharedAudioManager().onMuteChange((muted) => this.refreshMute(muted));

    this.refresh(gameState.state);
    this.unsubscribe = gameState.subscribe(this.onStateChange);

    const levelScene = this.game.scene.getScene('LevelScene');
    if (levelScene) {
      levelScene.events.on(LEVEL_STARTED_EVENT, this.onLevelStarted, this);
      levelScene.events.on(BOSS_TRIGGERED_EVENT, this.onBossTriggered, this);
      levelScene.events.on(LEVEL_COMPLETE_EVENT, this.hideBossBar, this);
      levelScene.events.on(LEVEL_VICTORY_EVENT, this.hideBossBar, this);
      levelScene.events.on(LEVEL_GAME_OVER_EVENT, this.hideBossBar, this);
      levelScene.events.once('shutdown', this.detach, this);
    }

    this.events.once('shutdown', () => {
      this.unsubscribe?.();
      this.unsubscribe = null;
      this.unsubscribeMute?.();
      this.unsubscribeMute = null;
    });
  }

  update(): void {
    if (!this.bossActive) return;
    const spawner = tryGetBossSpawner(this);
    if (!spawner) return;
    const boss = spawner.getBosses().find((candidate) => !candidate.dead);
    if (!boss) {
      this.hideBossBar();
      return;
    }
    const maxHp = boss.maxHp > 0 ? boss.maxHp : this.bossMaxHp;
    if (maxHp <= 0) return;
    const fraction = Phaser.Math.Clamp(boss.hp / maxHp, 0, 1);
    this.bossFill.displayWidth = Math.max(0, 512 * fraction);
  }

  private detach(): void {
    const levelScene = this.game.scene.getScene('LevelScene');
    if (!levelScene) return;
    levelScene.events.off(LEVEL_STARTED_EVENT, this.onLevelStarted, this);
    levelScene.events.off(BOSS_TRIGGERED_EVENT, this.onBossTriggered, this);
    levelScene.events.off(LEVEL_COMPLETE_EVENT, this.hideBossBar, this);
    levelScene.events.off(LEVEL_VICTORY_EVENT, this.hideBossBar, this);
    levelScene.events.off(LEVEL_GAME_OVER_EVENT, this.hideBossBar, this);
  }

  private onStateChange: GameStateListener = (_type, state) => {
    this.refresh(state);
  };

  private onLevelStarted(payload: { level: number; name: string }): void {
    this.bossActive = false;
    this.bossContainer.setVisible(false);
    this.levelText.setText(`NIVEL ${payload.level} · ${payload.name}`);
  }

  private onBossTriggered(payload: { bossId: string }): void {
    const stats = getBossStats(payload.bossId as Parameters<typeof getBossStats>[0]);
    this.bossMaxHp = stats.hp;
    this.bossNameText.setText(stats.displayName.toUpperCase());
    this.bossFill.displayWidth = 512;
    this.bossContainer.setVisible(true);
    this.bossActive = true;
  }

  private hideBossBar(): void {
    this.bossActive = false;
    this.bossContainer.setVisible(false);
  }

  private refreshMute(muted: boolean): void {
    this.muteText.setText(muted ? 'M · SONIDO: DESACTIVADO' : 'M · SONIDO: ACTIVADO');
  }

  private refresh(state: Readonly<RunState>): void {
    this.livesText.setText('♥'.repeat(Math.max(0, state.lives)));
    this.scoreText.setText(`PUNTOS ${state.score}`);
    if (!this.levelText.text.startsWith('NIVEL')) {
      this.refreshLevel(state.level);
    }
    const weapon = WEAPON_DEFINITIONS[state.weaponId as keyof typeof WEAPON_DEFINITIONS];
    this.weaponText.setText(weapon ? `ARMA: ${weapon.displayName}` : `ARMA: ${state.weaponId}`);
    if (this.weaponIcon) {
      this.weaponIcon.destroy();
      this.weaponIcon = null;
    }
    this.weaponIcon = weapon
      ? addIcon(this, weapon.textureKey, 40, 58, 32, weapon.displayName)
      : null;
    // SAFETY: addIcon returns an Image or a Container, both of which
    // expose setDepth/setScrollFactor; the GameObject union hides them.
    const icon = this.weaponIcon as unknown as {
      setDepth?: (depth: number) => unknown;
      setScrollFactor?: (factor: number) => unknown;
    } | null;
    icon?.setDepth?.(1000);
    icon?.setScrollFactor?.(0);
    const active = state.powerups
      .map((id) => POWERUP_DEFINITIONS[id as keyof typeof POWERUP_DEFINITIONS]?.displayName)
      .filter(Boolean);
    this.powerupText.setText(active.length ? `POTENCIADORES: ${active.join(' · ')}` : '');
  }

  private refreshLevel(level: number): void {
    try {
      const metadata = getLevelMetadata(level);
      this.levelText.setText(`NIVEL ${metadata.id} · ${metadata.name}`);
    } catch {
      this.levelText.setText(`NIVEL ${level}`);
    }
  }
}
