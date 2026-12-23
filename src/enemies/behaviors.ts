// Per-type enemy behaviours for Órbita Cero (T7 / S6). One function per
// roster type, all data-driven from ./enemyLogic stats. Enemy.update()
// dispatches here; projectiles go into enemy.projectiles, explosions are
// emitted on enemy.explosions for T9/T13 to apply.

import Phaser from 'phaser';
import { PHYSICS } from '../config/constants';
import {
  computeMortarVelocity,
  distanceBetween,
  facingTowards,
  isKamikazeInProximity,
  shouldAttack,
  type Point,
} from './enemyLogic';
import type { Enemy } from './Enemy';

export function updateEnemyBehavior(enemy: Enemy, time: number, delta: number): void {
  if (enemy.isDead()) return;
  switch (enemy.enemyType) {
    case 'grunt': updateGrunt(enemy, time); break;
    case 'crawler': updateCrawler(enemy); break;
    case 'turret': updateTurret(enemy, time); break;
    case 'drone': updateDrone(enemy, time); break;
    case 'sniper': updateSniper(enemy, time); break;
    case 'heavy': updateHeavy(enemy, time); break;
    case 'kamikaze': updateKamikaze(enemy); break;
    case 'artillery': updateArtillery(enemy, time); break;
  }
  void delta;
}

function targetOf(enemy: Enemy): Point | null {
  return enemy.getTarget();
}

function facePlayer(enemy: Enemy, target: Point): void {
  enemy.setFacing(facingTowards(enemy.x, target.x));
}

function tryAttack(enemy: Enemy, target: Point, time: number): boolean {
  if (shouldAttack({
    distance: distanceBetween(enemy, target),
    range: enemy.stats.range,
    now: time,
    lastAttackedAt: enemy.lastAttackedAt,
    cooldownMs: enemy.stats.attackCooldownMs,
  })) {
    enemy.lastAttackedAt = time;
    return true;
  }
  return false;
}

function spawnProjectile(
  enemy: Enemy,
  x: number,
  y: number,
  vx: number,
  vy: number,
  options: { kind?: string; damage?: number; explosionRadius?: number; gravity?: boolean; lifetimeMs?: number } = {},
): void {
  ensureProjectileTextures(enemy.scene);
  const texture = options.kind === 'mortar' ? 'enemy-mortar' : 'enemy-projectile';
  const projectile = enemy.projectiles.get(x, y, texture) as Phaser.Physics.Arcade.Sprite | null;
  if (!projectile) return;
  projectile.enableBody(true, x, y, true, true);
  projectile.setActive(true).setVisible(true);
  projectile.setVelocity(vx, vy);
  const body = projectile.body as Phaser.Physics.Arcade.Body;
  body.setAllowGravity(options.gravity ?? false);
  body.setImmovable(true);
  body.setCollideWorldBounds(false);
  projectile.setData('damage', options.damage ?? enemy.stats.damage);
  projectile.setData('kind', options.kind ?? 'bolt');
  projectile.setData('explosionRadius', options.explosionRadius ?? 0);
  projectile.setData('lifetimeMs', options.lifetimeMs ?? 3000);
  projectile.setData('ageMs', 0);
  projectile.setData('enemyType', enemy.enemyType);
}

function fireAt(enemy: Enemy, target: Point, speed: number): void {
  const dx = target.x - enemy.x;
  const dy = target.y - enemy.y;
  const magnitude = Math.hypot(dx, dy) || 1;
  const ux = dx / magnitude;
  const uy = dy / magnitude;
  spawnProjectile(enemy, enemy.x + ux * 28, enemy.y + uy * 20, ux * speed, uy * speed);
}

function fireHorizontal(enemy: Enemy): void {
  spawnProjectile(enemy, enemy.x + enemy.facing * 30, enemy.y - 8, enemy.facing * enemy.stats.projectileSpeed, 0);
}

// Grunt: walks toward the player, stops at preferred range, shoots horizontally.
function updateGrunt(enemy: Enemy, time: number): void {
  const target = targetOf(enemy);
  if (!target) { enemy.setVelocityX(0); return; }
  facePlayer(enemy, target);
  if (distanceBetween(enemy, target) > enemy.stats.preferredRange) {
    enemy.setVelocityX(enemy.facing * enemy.stats.speed);
  } else {
    enemy.setVelocityX(0);
    if (tryAttack(enemy, target, time)) fireHorizontal(enemy);
  }
}

// Crawler: fast ground rusher, contact damage only, no ranged attack.
function updateCrawler(enemy: Enemy): void {
  const target = targetOf(enemy);
  if (!target) { enemy.setVelocityX(0); return; }
  facePlayer(enemy, target);
  enemy.setVelocityX(distanceBetween(enemy, target) > 20 ? enemy.facing * enemy.stats.speed : 0);
}

// Turret: stationary, sweeping aim, fires when in range (line of sight assumed in range).
function updateTurret(enemy: Enemy, time: number): void {
  const target = targetOf(enemy);
  if (!target) return;
  enemy.setVelocity(0, 0);
  facePlayer(enemy, target);
  if (!tryAttack(enemy, target, time)) return;
  const baseAngle = Math.atan2(target.y - enemy.y, target.x - enemy.x);
  const angle = baseAngle + Math.sin(time / 450) * 0.22;
  spawnProjectile(enemy, enemy.x + Math.cos(angle) * 28, enemy.y + Math.sin(angle) * 20,
    Math.cos(angle) * enemy.stats.projectileSpeed, Math.sin(angle) * enemy.stats.projectileSpeed);
}

// Drone: sine-wave flight toward the player, periodic dive, small bolts.
function updateDrone(enemy: Enemy, time: number): void {
  const target = targetOf(enemy);
  if (!target) { enemy.setVelocity(0, 0); return; }
  facePlayer(enemy, target);
  const dist = distanceBetween(enemy, target);
  const diveUntil = (enemy.getData('diveUntil') as number) ?? 0;
  if (time < diveUntil) {
    const magnitude = Math.hypot(target.x - enemy.x, target.y - enemy.y) || 1;
    enemy.setVelocity(((target.x - enemy.x) / magnitude) * enemy.stats.speed * 1.9,
      ((target.y - enemy.y) / magnitude) * enemy.stats.speed * 1.9);
  } else {
    const lastDiveAt = (enemy.getData('lastDiveAt') as number) ?? -Infinity;
    if (dist < 150 && time - lastDiveAt >= 3000) {
      enemy.setData('lastDiveAt', time);
      enemy.setData('diveUntil', time + 450);
    }
    enemy.setVelocityX(enemy.facing * enemy.stats.speed);
    enemy.setVelocityY(Math.sin(time / 280) * 55 + Phaser.Math.Clamp((target.y - enemy.y) * 0.2, -120, 120));
  }
  if (tryAttack(enemy, target, time)) fireAt(enemy, target, enemy.stats.projectileSpeed);
}

// Sniper: stationary, telegraphed high-damage shot (aim line + tint, then fire).
const SNIPER_TELEGRAPH_MS = 650;

function updateSniper(enemy: Enemy, time: number): void {
  const target = targetOf(enemy);
  if (!target) { cancelTelegraph(enemy); return; }
  enemy.setVelocity(0, 0);
  facePlayer(enemy, target);
  const telegraphUntil = (enemy.getData('telegraphUntil') as number) ?? 0;
  if (telegraphUntil > 0) {
    if (distanceBetween(enemy, target) > enemy.stats.range) {
      cancelTelegraph(enemy);
      return;
    }
    drawTelegraph(enemy, target);
    if (time >= telegraphUntil) {
      cancelTelegraph(enemy);
      fireAt(enemy, target, enemy.stats.projectileSpeed);
    }
    return;
  }
  if (tryAttack(enemy, target, time)) {
    enemy.setData('telegraphUntil', time + SNIPER_TELEGRAPH_MS);
  }
}

function drawTelegraph(enemy: Enemy, target: Point): void {
  let graphics = enemy.getData('telegraphGraphics') as Phaser.GameObjects.Graphics | undefined;
  if (!graphics) {
    graphics = enemy.scene.add.graphics().setDepth(20);
    enemy.setData('telegraphGraphics', graphics);
  }
  graphics.clear();
  graphics.lineStyle(2, 0xff4444, 0.85);
  graphics.lineBetween(enemy.x, enemy.y - 8, target.x, target.y);
  enemy.setTint(0xff8888);
}

function cancelTelegraph(enemy: Enemy): void {
  const graphics = enemy.getData('telegraphGraphics') as Phaser.GameObjects.Graphics | undefined;
  graphics?.destroy();
  enemy.setData('telegraphGraphics', undefined);
  enemy.setData('telegraphUntil', 0);
  if (!enemy.isDead()) enemy.clearTint();
}

// Heavy: slow, armored front (in Enemy.takeDamage), melee slam when close.
function updateHeavy(enemy: Enemy, time: number): void {
  const target = targetOf(enemy);
  if (!target) { enemy.setVelocityX(0); return; }
  facePlayer(enemy, target);
  if (distanceBetween(enemy, target) <= enemy.stats.preferredRange) {
    enemy.setVelocityX(0);
    if (shouldAttack({
      distance: distanceBetween(enemy, target),
      range: enemy.stats.range,
      now: time,
      lastAttackedAt: enemy.lastAttackedAt,
      cooldownMs: enemy.stats.attackCooldownMs,
    })) {
      enemy.lastAttackedAt = time;
      enemy.emitExplosion(enemy.x + enemy.facing * 32, enemy.y, enemy.stats.explosionRadius, enemy.stats.damage);
      enemy.setTint(0xffe066);
      enemy.scene.time.delayedCall(120, () => { if (!enemy.isDead()) enemy.clearTint(); });
    }
  } else {
    enemy.setVelocityX(enemy.facing * enemy.stats.speed);
  }
}

// Kamikaze: rushes the player and explodes on proximity.
function updateKamikaze(enemy: Enemy): void {
  const target = targetOf(enemy);
  if (!target) { enemy.setVelocityX(0); return; }
  facePlayer(enemy, target);
  enemy.setVelocityX(enemy.facing * enemy.stats.speed);
  if (isKamikazeInProximity(enemy, target, enemy.stats.range)) {
    enemy.emitExplosion(enemy.x, enemy.y, enemy.stats.explosionRadius, enemy.stats.damage);
    enemy.die();
  }
}

// Artillery: stationary, lobs arcing mortars that land near the player.
const MORTAR_FLIGHT_MS = 900;

function updateArtillery(enemy: Enemy, time: number): void {
  const target = targetOf(enemy);
  if (!target) return;
  enemy.setVelocity(0, 0);
  if (!tryAttack(enemy, target, time)) return;
  const launch = { x: enemy.x, y: enemy.y - 20 };
  const velocity = computeMortarVelocity(launch, target, PHYSICS.GRAVITY_Y, MORTAR_FLIGHT_MS);
  spawnProjectile(enemy, launch.x, launch.y, velocity.x, velocity.y,
    { kind: 'mortar', explosionRadius: enemy.stats.explosionRadius, gravity: true });
}

function ensureProjectileTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists('enemy-projectile')) {
    const graphics = scene.make.graphics({}, false);
    graphics.fillStyle(0xff6b6b, 1).fillRect(0, 0, 14, 6);
    graphics.generateTexture('enemy-projectile', 14, 6);
    graphics.destroy();
  }
  if (!scene.textures.exists('enemy-mortar')) {
    const graphics = scene.make.graphics({}, false);
    graphics.fillStyle(0xff9f43, 1).fillRect(0, 0, 12, 12);
    graphics.fillStyle(0xffe066, 1).fillRect(2, 2, 8, 8);
    graphics.generateTexture('enemy-mortar', 12, 12);
    graphics.destroy();
  }
}
