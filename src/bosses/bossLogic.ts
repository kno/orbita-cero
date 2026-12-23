// Pure, Phaser-free boss logic for Órbita Cero (T8 / S6).
// No Phaser imports and no clock access: every time-dependent function takes
// `now` (ms) as an injected parameter, so this module is unit-tested with
// `node --test`. Boss / patterns / BossSpawner wrap these rules.

export type BossId =
  | 'chinche-madre'
  | 'destructor-techos'
  | 'coloso-roca'
  | 'torreta-central'
  | 'tanque-desierto'
  | 'glaciar-viviente'
  | 'brazo-hidraulico'
  | 'mutante-alfa'
  | 'centinela-orbital'
  | 'nucleo';

/** Final-boss phase: 1 = 100-67% HP, 2 = 67-34% HP, 3 = 34-0% HP. */
export type NucleusPhase = 1 | 2 | 3;

/** Pattern controller state machine: idle -> telegraph -> attack -> recover. */
export type BossAttackPhase = 'idle' | 'telegraph' | 'attack' | 'recover';

export interface BossAttackDef {
  /** Machine-readable attack kind (distinct per boss). */
  kind: string;
  /** Minimum milliseconds between two uses of this attack. */
  intervalMs: number;
  /** Telegraph (warning) duration before the attack fires. */
  telegraphMs: number;
}

export interface BossPhaseThresholds {
  /** HP fraction at/below which phase 2 starts (exactly 0.67). */
  phase2AtFraction: number;
  /** HP fraction at/below which phase 3 starts (exactly 0.34). */
  phase3AtFraction: number;
}

export interface BossStats {
  id: BossId;
  /** 1-based level this boss guards. */
  level: number;
  /** Spanish, user-facing name. */
  displayName: string;
  /** Health pool in damage points before death. */
  hp: number;
  /** Damage of one attack / projectile. */
  damage: number;
  /** Minimum milliseconds between attacks (primary interval). */
  attackIntervalMs: number;
  /** Movement speed in pixels per second (0 = stationary). */
  speed: number;
  /** Projectile speed in pixels per second (0 = no ranged attack). */
  projectileSpeed: number;
  /** Score awarded on death (1000 for L1-L9, 5000 for the Núcleo). */
  scoreValue: number;
  /** True when the boss flies (no gravity). */
  flies: boolean;
  /** True when the boss never moves on its own. */
  stationary: boolean;
  /** Distinct attacks, in rotation order. */
  attacks: readonly BossAttackDef[];
  /** Sprite display size in pixels. */
  displayWidth: number;
  displayHeight: number;
  /** Physics body size in pixels. */
  bodyWidth: number;
  bodyHeight: number;
  /** Fallback colour used when the generated texture is not loaded. */
  fallbackColor: number;
  /** Manifest slug: `boss-<NN>-<slug>` is the first texture candidate. */
  textureSlug: string;
  /** Only the final boss carries phase thresholds. */
  phaseThresholds?: BossPhaseThresholds;
}

export const NUCLEUS_PHASE_THRESHOLDS: BossPhaseThresholds = {
  phase2AtFraction: 0.67,
  phase3AtFraction: 0.34,
};

export const BOSS_STATS: Record<BossId, BossStats> = {
  'chinche-madre': {
    id: 'chinche-madre', level: 1, displayName: 'Chinche Madre', hp: 60, damage: 1,
    attackIntervalMs: 2200, speed: 80, projectileSpeed: 260, scoreValue: 1000,
    flies: false, stationary: false,
    attacks: [
      { kind: 'summon-crawlers', intervalMs: 3200, telegraphMs: 500 },
      { kind: 'ground-slam', intervalMs: 2600, telegraphMs: 450 },
    ],
    displayWidth: 96, displayHeight: 72, bodyWidth: 84, bodyHeight: 60,
    fallbackColor: 0x7ac74f, textureSlug: 'jungle',
  },
  'destructor-techos': {
    id: 'destructor-techos', level: 2, displayName: 'Destructor de Techos', hp: 75, damage: 1,
    attackIntervalMs: 2000, speed: 0, projectileSpeed: 340, scoreValue: 1000,
    flies: false, stationary: true,
    attacks: [
      { kind: 'drop-debris', intervalMs: 2600, telegraphMs: 550 },
      { kind: 'rooftop-burst', intervalMs: 2000, telegraphMs: 350 },
    ],
    displayWidth: 110, displayHeight: 90, bodyWidth: 96, bodyHeight: 76,
    fallbackColor: 0xb388ff, textureSlug: 'city',
  },
  'coloso-roca': {
    id: 'coloso-roca', level: 3, displayName: 'Coloso de Roca', hp: 100, damage: 2,
    attackIntervalMs: 2400, speed: 110, projectileSpeed: 420, scoreValue: 1000,
    flies: false, stationary: false,
    attacks: [
      { kind: 'roll', intervalMs: 2800, telegraphMs: 400 },
      { kind: 'stalactites', intervalMs: 2400, telegraphMs: 600 },
    ],
    displayWidth: 120, displayHeight: 100, bodyWidth: 104, bodyHeight: 84,
    fallbackColor: 0x8a8d93, textureSlug: 'cavern',
  },
  'torreta-central': {
    id: 'torreta-central', level: 4, displayName: 'Torreta Central', hp: 90, damage: 1,
    attackIntervalMs: 1800, speed: 0, projectileSpeed: 360, scoreValue: 1000,
    flies: false, stationary: true,
    attacks: [
      { kind: 'laser-sweep', intervalMs: 3000, telegraphMs: 500 },
      { kind: 'missile-salvo', intervalMs: 2200, telegraphMs: 450 },
      { kind: 'turret-burst', intervalMs: 1800, telegraphMs: 300 },
    ],
    displayWidth: 96, displayHeight: 96, bodyWidth: 84, bodyHeight: 84,
    fallbackColor: 0xff9f43, textureSlug: 'military',
  },
  'tanque-desierto': {
    id: 'tanque-desierto', level: 5, displayName: 'Tanque Desierto', hp: 110, damage: 2,
    attackIntervalMs: 2100, speed: 140, projectileSpeed: 300, scoreValue: 1000,
    flies: false, stationary: false,
    attacks: [
      { kind: 'shell', intervalMs: 2100, telegraphMs: 400 },
      { kind: 'mine-field', intervalMs: 3400, telegraphMs: 500 },
    ],
    displayWidth: 130, displayHeight: 70, bodyWidth: 116, bodyHeight: 56,
    fallbackColor: 0xd9a441, textureSlug: 'desert',
  },
  'glaciar-viviente': {
    id: 'glaciar-viviente', level: 6, displayName: 'Glaciar Viviente', hp: 95, damage: 1,
    attackIntervalMs: 2000, speed: 60, projectileSpeed: 300, scoreValue: 1000,
    flies: false, stationary: false,
    attacks: [
      { kind: 'ice-spikes', intervalMs: 2200, telegraphMs: 550 },
      { kind: 'blizzard-gust', intervalMs: 2800, telegraphMs: 450 },
    ],
    displayWidth: 110, displayHeight: 120, bodyWidth: 96, bodyHeight: 104,
    fallbackColor: 0x7ec8ff, textureSlug: 'snow',
  },
  'brazo-hidraulico': {
    id: 'brazo-hidraulico', level: 7, displayName: 'Brazo Hidráulico', hp: 105, damage: 2,
    attackIntervalMs: 2200, speed: 70, projectileSpeed: 380, scoreValue: 1000,
    flies: false, stationary: false,
    attacks: [
      { kind: 'arm-sweep', intervalMs: 2600, telegraphMs: 500 },
      { kind: 'spawn-drones', intervalMs: 3400, telegraphMs: 450 },
    ],
    displayWidth: 120, displayHeight: 110, bodyWidth: 106, bodyHeight: 96,
    fallbackColor: 0xff6b6b, textureSlug: 'factory',
  },
  'mutante-alfa': {
    id: 'mutante-alfa', level: 8, displayName: 'Mutante Alfa', hp: 120, damage: 2,
    attackIntervalMs: 1900, speed: 180, projectileSpeed: 320, scoreValue: 1000,
    flies: false, stationary: false,
    attacks: [
      { kind: 'charge', intervalMs: 2300, telegraphMs: 400 },
      { kind: 'leap', intervalMs: 2600, telegraphMs: 450 },
    ],
    displayWidth: 100, displayHeight: 90, bodyWidth: 88, bodyHeight: 78,
    fallbackColor: 0x9be15d, textureSlug: 'laboratory',
  },
  'centinela-orbital': {
    id: 'centinela-orbital', level: 9, displayName: 'Centinela Orbital', hp: 130, damage: 1,
    attackIntervalMs: 1800, speed: 120, projectileSpeed: 320, scoreValue: 1000,
    flies: true, stationary: false,
    attacks: [
      { kind: 'radial-burst', intervalMs: 2000, telegraphMs: 450 },
      { kind: 'teleport-burst', intervalMs: 2800, telegraphMs: 400 },
    ],
    displayWidth: 90, displayHeight: 90, bodyWidth: 78, bodyHeight: 78,
    fallbackColor: 0x4dd0e1, textureSlug: 'spaceship',
  },
  nucleo: {
    id: 'nucleo', level: 10, displayName: 'Núcleo', hp: 220, damage: 2,
    attackIntervalMs: 1600, speed: 100, projectileSpeed: 340, scoreValue: 5000,
    flies: true, stationary: false, phaseThresholds: NUCLEUS_PHASE_THRESHOLDS,
    attacks: [
      { kind: 'laser-sweep', intervalMs: 2600, telegraphMs: 500 },
      { kind: 'radial-ring', intervalMs: 2000, telegraphMs: 400 },
      { kind: 'spiral', intervalMs: 3200, telegraphMs: 450 },
      { kind: 'summon-minions', intervalMs: 3600, telegraphMs: 450 },
      { kind: 'shockwave-slam', intervalMs: 2800, telegraphMs: 500 },
    ],
    displayWidth: 120, displayHeight: 120, bodyWidth: 104, bodyHeight: 104,
    fallbackColor: 0xff2d78, textureSlug: 'nucleus',
  },
};

export const BOSS_IDS = Object.keys(BOSS_STATS) as BossId[];

export function isBossId(value: unknown): value is BossId {
  return typeof value === 'string' && value in BOSS_STATS;
}

/** Stats for `bossId`; throws for unknown ids so spawners fail fast. */
export function getBossStats(bossId: BossId): BossStats {
  if (!isBossId(bossId)) {
    throw new RangeError(`Unknown boss id: ${String(bossId)}`);
  }
  return BOSS_STATS[bossId];
}

/** HP fraction clamped to 0..1. */
export function hpFraction(hp: number, maxHp: number): number {
  if (!Number.isFinite(maxHp) || maxHp <= 0) {
    throw new RangeError('hpFraction: maxHp must be positive');
  }
  return Math.min(1, Math.max(0, hp / maxHp));
}

/**
 * Final-boss phase from an HP fraction. Thresholds are inclusive at the
 * lower edge: exactly 0.67 is already phase 2 and exactly 0.34 is phase 3.
 */
export function determineNucleusPhase(fraction: number): NucleusPhase {
  const clamped = Math.min(1, Math.max(0, fraction));
  if (clamped > NUCLEUS_PHASE_THRESHOLDS.phase2AtFraction) return 1;
  if (clamped > NUCLEUS_PHASE_THRESHOLDS.phase3AtFraction) return 2;
  return 3;
}

/** Phase from raw HP values (clamps over-healing / negative HP). */
export function determineNucleusPhaseByHp(hp: number, maxHp: number): NucleusPhase {
  return determineNucleusPhase(hpFraction(hp, maxHp));
}

/** Damage multiplier: phase 3 doubles damage only while the core is exposed. */
export function nucleusDamageMultiplier(phase: NucleusPhase, coreExposed: boolean): number {
  return phase === 3 && coreExposed ? 2 : 1;
}

/** Damage actually dealt to a boss (non-final bosses never double). */
export function bossDamageTaken(
  bossId: BossId,
  damage: number,
  hp: number,
  maxHp: number,
  coreExposed: boolean,
): number {
  if (damage <= 0) return 0;
  if (bossId !== 'nucleo') return damage;
  return damage * nucleusDamageMultiplier(determineNucleusPhaseByHp(hp, maxHp), coreExposed);
}

/** Alias kept for symmetry with Enemy.takeDamage-style callers. */
export function computeBossDamageTaken(
  bossId: BossId,
  damage: number,
  hp: number,
  maxHp: number,
  coreExposed: boolean,
): number {
  return bossDamageTaken(bossId, damage, hp, maxHp, coreExposed);
}

/** True when the Mutante Alfa has reached its 50% split threshold (not dead). */
export function shouldSplitMutante(hp: number, maxHp: number): boolean {
  if (!Number.isFinite(maxHp) || maxHp <= 0) {
    throw new RangeError('shouldSplitMutante: maxHp must be positive');
  }
  return hp > 0 && hpFraction(hp, maxHp) <= 0.5;
}

/** Ordered texture candidates, most specific first. */
export function bossTextureKeys(bossId: BossId, phase: NucleusPhase = 1): string[] {
  const stats = getBossStats(bossId);
  if (bossId === 'nucleo') {
    return [
      `nucleus-phase${phase}`,
      `boss-10-nucleus-phase${phase}`,
      'boss-10',
      'nucleus',
    ];
  }
  const padded = String(stats.level).padStart(2, '0');
  return [
    `boss-${padded}-${stats.textureSlug}`,
    `boss-${stats.level}`,
    `boss-${padded}`,
    `boss-${stats.textureSlug}`,
  ];
}

/** First (preferred) texture candidate for a boss / nucleus phase. */
export function bossTextureKey(bossId: BossId, phase: NucleusPhase = 1): string {
  return bossTextureKeys(bossId, phase)[0]!;
}

// Attack scheduling -----------------------------------------------------------

/** True when `now` has reached `lastAttackedAt + intervalMs` (inclusive). */
export function isAttackDue(lastAttackedAt: number | null, now: number, intervalMs: number): boolean {
  return lastAttackedAt === null || now - lastAttackedAt >= intervalMs;
}

/** Absolute time of the next attack, or null when no attack has happened yet. */
export function nextAttackAt(lastAttackedAt: number | null, intervalMs: number): number | null {
  return lastAttackedAt === null ? null : lastAttackedAt + intervalMs;
}

/** Milliseconds until the boss's primary attack is due (0 when due / never attacked). */
export function timeUntilNextAttack(bossId: BossId, lastAttackedAt: number | null, now: number): number {
  if (lastAttackedAt === null) return 0;
  return Math.max(0, nextAttackAt(lastAttackedAt, getBossStats(bossId).attackIntervalMs)! - now);
}

/** Primary attack interval, scaled down for the Núcleo's later phases. */
export function getNextAttackInterval(bossId: BossId, phase: NucleusPhase = 1): number {
  const base = getBossStats(bossId).attackIntervalMs;
  if (bossId !== 'nucleo') return base;
  if (phase === 2) return Math.floor(base * 0.8);
  if (phase === 3) return Math.floor(base * 0.6);
  return base;
}

/**
 * First attack in rotation order whose interval has elapsed, or null when
 * no attack is due yet. `elapsedMs` is time since the last attack.
 */
export function selectNextAttack(bossId: BossId, elapsedMs: number): BossAttackDef | null {
  for (const attack of getBossStats(bossId).attacks) {
    if (elapsedMs >= attack.intervalMs) return attack;
  }
  return null;
}

export interface PatternDurations {
  idleMs: number;
  telegraphMs: number;
  attackMs: number;
  recoverMs: number;
}

/**
 * Advance the pattern state machine once `elapsedInStateMs` reaches the
 * current state's duration; otherwise stay in the current state.
 */
export function nextPatternState(
  state: BossAttackPhase,
  elapsedInStateMs: number,
  durations: PatternDurations,
): BossAttackPhase {
  switch (state) {
    case 'idle': return elapsedInStateMs >= durations.idleMs ? 'telegraph' : 'idle';
    case 'telegraph': return elapsedInStateMs >= durations.telegraphMs ? 'attack' : 'telegraph';
    case 'attack': return elapsedInStateMs >= durations.attackMs ? 'recover' : 'attack';
    case 'recover': return elapsedInStateMs >= durations.recoverMs ? 'idle' : 'recover';
  }
}

/** Alias: read as "which state comes next" at a given elapsed time. */
export function advancePatternState(
  state: BossAttackPhase,
  elapsedInStateMs: number,
  durations: PatternDurations,
): BossAttackPhase {
  return nextPatternState(state, elapsedInStateMs, durations);
}

/**
 * Rotating attack scheduler with an injectable clock. The first `takeNext`
 * is due immediately; afterwards each returned attack's own interval gates
 * the following one. `clock` defaults to Date.now and is only read when no
 * explicit `now` is passed.
 */
export class BossAttackScheduler {
  private readonly bossId: BossId;
  private readonly clock: () => number;
  private index = 0;
  private _lastAttackedAt: number | null = null;

  constructor(bossId: BossId, clock: () => number = () => Date.now()) {
    this.bossId = bossId;
    this.clock = clock;
  }

  get lastAttackedAt(): number | null {
    return this._lastAttackedAt;
  }

  get nextAttack(): BossAttackDef {
    return getBossStats(this.bossId).attacks[this.index % getBossStats(this.bossId).attacks.length]!;
  }

  isDue(now: number = this.clock()): boolean {
    return isAttackDue(this._lastAttackedAt, now, this.nextAttack.intervalMs);
  }

  /** Return the next due attack and record it, or null when not due yet. */
  takeNext(now: number = this.clock()): BossAttackDef | null {
    if (!this.isDue(now)) return null;
    const attack = this.nextAttack;
    this._lastAttackedAt = now;
    this.index += 1;
    return attack;
  }

  reset(): void {
    this.index = 0;
    this._lastAttackedAt = null;
  }
}

// Bullet patterns -------------------------------------------------------------

export interface BulletSpec {
  /** Direction in radians (0 = right, +y is down in screen space). */
  angle: number;
  speed: number;
  velocityX: number;
  velocityY: number;
}

export function bulletVelocity(angle: number, speed: number): { velocityX: number; velocityY: number } {
  return { velocityX: Math.cos(angle) * speed, velocityY: Math.sin(angle) * speed };
}

/** N bullets evenly spaced around the circle, starting at `baseAngle`. */
export function generateRing(count: number, baseAngle: number, speed: number): BulletSpec[] {
  if (count <= 0) return [];
  const bullets: BulletSpec[] = [];
  for (let i = 0; i < count; i += 1) {
    const angle = baseAngle + (i * 2 * Math.PI) / count;
    bullets.push({ angle, speed, ...bulletVelocity(angle, speed) });
  }
  return bullets;
}

/** N bullets spread symmetrically across `spreadRadians` around `baseAngle`. */
export function generateFan(count: number, baseAngle: number, spreadRadians: number, speed: number): BulletSpec[] {
  if (count <= 0) return [];
  if (count === 1) {
    return [{ angle: baseAngle, speed, ...bulletVelocity(baseAngle, speed) }];
  }
  const bullets: BulletSpec[] = [];
  for (let i = 0; i < count; i += 1) {
    const angle = baseAngle - spreadRadians / 2 + (i * spreadRadians) / (count - 1);
    bullets.push({ angle, speed, ...bulletVelocity(angle, speed) });
  }
  return bullets;
}

/** Emitter angle after `stepIndex` steps of `angleStepRadians` from `startAngle`. */
export function spiralAngle(stepIndex: number, startAngle: number, angleStepRadians: number): number {
  return startAngle + stepIndex * angleStepRadians;
}

/** N bullets whose emitter angle advances by `angleStepRadians` per bullet. */
export function generateSpiral(count: number, startAngle: number, angleStepRadians: number, speed: number): BulletSpec[] {
  if (count <= 0) return [];
  const bullets: BulletSpec[] = [];
  for (let i = 0; i < count; i += 1) {
    const angle = spiralAngle(i, startAngle, angleStepRadians);
    bullets.push({ angle, speed, ...bulletVelocity(angle, speed) });
  }
  return bullets;
}

/** Linear laser-sweep angle, clamped to [startAngle, endAngle] by elapsed time. */
export function sweepAngleAt(elapsedMs: number, startAngle: number, endAngle: number, durationMs: number): number {
  if (durationMs <= 0) return endAngle;
  const clamped = Math.min(durationMs, Math.max(0, elapsedMs));
  return startAngle + ((endAngle - startAngle) * clamped) / durationMs;
}

/** Ping-pong laser sweep: travels out, then back, with period 2 * durationMs. */
export function sweepAnglePingPong(elapsedMs: number, startAngle: number, endAngle: number, durationMs: number): number {
  if (durationMs <= 0) return endAngle;
  const cycle = (Math.max(0, elapsedMs) % (2 * durationMs)) / durationMs;
  const forward = cycle <= 1 ? cycle : 2 - cycle;
  return startAngle + (endAngle - startAngle) * forward;
}
