// Pure, Phaser-free enemy logic for Órbita Cero (T7 / S6).
// No Phaser imports and no clock access: every time-dependent function takes
// `now` (ms) as an injected parameter, so this module is unit-tested with
// `node --test`. Enemy / behaviors / EnemySpawner wrap these rules.

export type EnemyType =
  | 'grunt'
  | 'crawler'
  | 'turret'
  | 'drone'
  | 'sniper'
  | 'heavy'
  | 'kamikaze'
  | 'artillery';

export interface Point {
  x: number;
  y: number;
}

export interface EnemyStats {
  id: EnemyType;
  /** Spanish, user-facing name. */
  displayName: string;
  /** Health pool in damage points before death. */
  hp: number;
  /** Movement speed in pixels per second (0 = stationary). */
  speed: number;
  /** Damage of one attack / projectile. */
  damage: number;
  /** Minimum milliseconds between attacks. */
  attackCooldownMs: number;
  /** Maximum engagement distance in pixels (inclusive). */
  range: number;
  /** Preferred stopping distance for walkers (<= range). */
  preferredRange: number;
  /** Projectile speed in pixels per second (0 = no ranged attack). */
  projectileSpeed: number;
  /** Score awarded on death. */
  scoreValue: number;
  /** True when the enemy flies (no gravity). */
  flies: boolean;
  /** True when the enemy never moves. */
  stationary: boolean;
  /** True when frontal hits take reduced damage (heavy). */
  armoredFront: boolean;
  /** Explosion radius in pixels (0 = not explosive). */
  explosionRadius: number;
  /** Sprite display size in pixels. */
  displayWidth: number;
  displayHeight: number;
  /** Physics body size in pixels. */
  bodyWidth: number;
  bodyHeight: number;
}

/** Texture key for a generated enemy sprite: `enemy-<type>`. */
export function enemyTextureKey(type: EnemyType): string {
  return `enemy-${type}`;
}

export const ENEMY_STATS: Record<EnemyType, EnemyStats> = {
  grunt: {
    id: 'grunt', displayName: 'Soldado raso', hp: 3, speed: 90, damage: 1,
    attackCooldownMs: 1200, range: 260, preferredRange: 140, projectileSpeed: 340,
    scoreValue: 100, flies: false, stationary: false, armoredFront: false,
    explosionRadius: 0, displayWidth: 48, displayHeight: 64, bodyWidth: 36, bodyHeight: 56,
  },
  crawler: {
    id: 'crawler', displayName: 'Corredor', hp: 2, speed: 220, damage: 1,
    attackCooldownMs: 900, range: 40, preferredRange: 24, projectileSpeed: 0,
    scoreValue: 80, flies: false, stationary: false, armoredFront: false,
    explosionRadius: 0, displayWidth: 44, displayHeight: 32, bodyWidth: 36, bodyHeight: 24,
  },
  turret: {
    id: 'turret', displayName: 'Torreta', hp: 4, speed: 0, damage: 1,
    attackCooldownMs: 1400, range: 380, preferredRange: 380, projectileSpeed: 380,
    scoreValue: 150, flies: false, stationary: true, armoredFront: false,
    explosionRadius: 0, displayWidth: 56, displayHeight: 56, bodyWidth: 44, bodyHeight: 44,
  },
  drone: {
    id: 'drone', displayName: 'Dron', hp: 3, speed: 130, damage: 1,
    attackCooldownMs: 1500, range: 300, preferredRange: 200, projectileSpeed: 360,
    scoreValue: 120, flies: true, stationary: false, armoredFront: false,
    explosionRadius: 0, displayWidth: 48, displayHeight: 40, bodyWidth: 40, bodyHeight: 30,
  },
  sniper: {
    id: 'sniper', displayName: 'Francotirador', hp: 3, speed: 0, damage: 3,
    attackCooldownMs: 2600, range: 650, preferredRange: 650, projectileSpeed: 750,
    scoreValue: 200, flies: false, stationary: true, armoredFront: false,
    explosionRadius: 0, displayWidth: 48, displayHeight: 64, bodyWidth: 36, bodyHeight: 56,
  },
  heavy: {
    id: 'heavy', displayName: 'Acorazado', hp: 14, speed: 55, damage: 2,
    attackCooldownMs: 1600, range: 64, preferredRange: 48, projectileSpeed: 0,
    scoreValue: 300, flies: false, stationary: false, armoredFront: true,
    explosionRadius: 56, displayWidth: 64, displayHeight: 72, bodyWidth: 50, bodyHeight: 62,
  },
  kamikaze: {
    id: 'kamikaze', displayName: 'Kamikaze', hp: 2, speed: 185, damage: 2,
    attackCooldownMs: 0, range: 36, preferredRange: 36, projectileSpeed: 0,
    scoreValue: 90, flies: false, stationary: false, armoredFront: false,
    explosionRadius: 90, displayWidth: 40, displayHeight: 48, bodyWidth: 30, bodyHeight: 40,
  },
  artillery: {
    id: 'artillery', displayName: 'Artillero', hp: 5, speed: 0, damage: 2,
    attackCooldownMs: 2200, range: 520, preferredRange: 520, projectileSpeed: 420,
    scoreValue: 180, flies: false, stationary: true, armoredFront: false,
    explosionRadius: 80, displayWidth: 56, displayHeight: 56, bodyWidth: 44, bodyHeight: 44,
  },
};

export const ENEMY_TYPES = Object.keys(ENEMY_STATS) as EnemyType[];

export function isEnemyType(value: unknown): value is EnemyType {
  return typeof value === 'string' && value in ENEMY_STATS;
}

/** Stats for `type`; throws for unknown ids so spawners fail fast. */
export function getEnemyStats(type: EnemyType): EnemyStats {
  if (!isEnemyType(type)) {
    throw new RangeError(`Unknown enemy type: ${String(type)}`);
  }
  return ENEMY_STATS[type];
}

/** Euclidean distance between two points. */
export function distanceBetween(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** True when `b` is within `range` of `a` (inclusive boundary). */
export function inRange(a: Point, b: Point, range: number): boolean {
  return distanceBetween(a, b) <= range;
}

/** True when the cooldown has fully elapsed (or no attack has happened yet). */
export function cooldownReady(lastAttackedAt: number | null, now: number, cooldownMs: number): boolean {
  return lastAttackedAt === null || now - lastAttackedAt >= cooldownMs;
}

export interface AttackCheck {
  distance: number;
  range: number;
  now: number;
  lastAttackedAt: number | null;
  cooldownMs: number;
}

/** True when an enemy may attack: inside range and cooldown elapsed. */
export function shouldAttack(check: AttackCheck): boolean {
  return check.distance <= check.range && cooldownReady(check.lastAttackedAt, check.now, check.cooldownMs);
}

/** Direction (1 = right, -1 = left) from `enemyX` toward `targetX`. */
export function facingTowards(enemyX: number, targetX: number): 1 | -1 {
  return targetX >= enemyX ? 1 : -1;
}

/**
 * Damage actually taken after armor. `fromDirection` is the sign of the
 * attacker relative to the enemy (1 = attacker on the right, -1 = left);
 * a hit is frontal when it equals the enemy's facing. Frontal hits on an
 * armored-front type are halved (minimum 1). Other hits are full damage.
 */
export function computeDamageTaken(
  type: EnemyType,
  damage: number,
  fromDirection: 1 | -1,
  facing: 1 | -1,
): number {
  if (damage <= 0) return 0;
  const stats = ENEMY_STATS[type];
  if (stats.armoredFront && fromDirection === facing) {
    return Math.max(1, Math.floor(damage * 0.5));
  }
  return damage;
}

/**
 * Initial velocity (px/s) for a projectile launched from `from` that lands
 * exactly on `to` after `flightTimeMs` under constant downward gravity
 * `gravityY` (px/s^2, screen coordinates: +y is down).
 */
export function computeMortarVelocity(
  from: Point,
  to: Point,
  gravityY: number,
  flightTimeMs: number,
): { x: number; y: number } {
  if (!Number.isFinite(gravityY) || gravityY <= 0) {
    throw new RangeError('computeMortarVelocity: gravityY must be positive');
  }
  if (!Number.isFinite(flightTimeMs) || flightTimeMs <= 0) {
    throw new RangeError('computeMortarVelocity: flightTimeMs must be positive');
  }
  const t = flightTimeMs / 1000;
  return {
    x: (to.x - from.x) / t,
    y: (to.y - from.y) / t - 0.5 * gravityY * t,
  };
}

/** Position of a projectile launched with `velocity` after `elapsedMs`. */
export function mortarPositionAt(
  from: Point,
  velocity: { x: number; y: number },
  gravityY: number,
  elapsedMs: number,
): Point {
  const t = elapsedMs / 1000;
  return {
    x: from.x + velocity.x * t,
    y: from.y + velocity.y * t + 0.5 * gravityY * t * t,
  };
}

/** True when the kamikaze is close enough to detonate (inclusive radius). */
export function isKamikazeInProximity(a: Point, b: Point, radius: number): boolean {
  return distanceBetween(a, b) <= radius;
}

export interface EnemyDeathPayload {
  type: EnemyType;
  x: number;
  y: number;
  scoreValue: number;
}

export interface EnemyExplosionPayload {
  x: number;
  y: number;
  radius: number;
  damage: number;
  enemyType: EnemyType;
}
