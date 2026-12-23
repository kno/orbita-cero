// Per-boss attack patterns for Órbita Cero (T8 / S6). One controller per
// roster boss, each a distinct idle -> telegraph -> attack -> recover cycle
// driven by the pure scheduling / bullet math in ./bossLogic.ts. Boss.update()
// dispatches here; projectiles go into boss.projectiles, lasers into
// boss.laser, explosions / summons / pushes through the Boss emitters.

import Phaser from 'phaser';
import {
  advancePatternState,
  generateFan,
  generateRing,
  generateSpiral,
  getBossStats,
  getNextAttackInterval,
  sweepAnglePingPong,
  type BossAttackPhase,
  type BossId,
  type PatternDurations,
} from './bossLogic';
import type { Boss } from './Boss';

export interface BossPatternController {
  readonly bossId: BossId;
  reset(): void;
  update(boss: Boss, time: number, delta: number): void;
}

// --- Shared helpers ----------------------------------------------------------

const STATE_KEY = 'patternState';
const ENTERED_AT_KEY = 'patternStateEnteredAt';
const FIRED_KEY = 'patternAttackFired';

function currentState(boss: Boss): BossAttackPhase {
  return (boss.getData(STATE_KEY) as BossAttackPhase | undefined) ?? 'idle';
}

function enterState(boss: Boss, time: number, state: BossAttackPhase): void {
  if (currentState(boss) === state) return;
  boss.setData(STATE_KEY, state);
  boss.setData(ENTERED_AT_KEY, time);
  if (state === 'telegraph') boss.setData(FIRED_KEY, false);
}

/** Advance the machine, returning the new state (transitions happen once). */
function advance(boss: Boss, time: number, durations: PatternDurations): BossAttackPhase {
  const enteredAt = (boss.getData(ENTERED_AT_KEY) as number | undefined) ?? time;
  const next = advancePatternState(currentState(boss), time - enteredAt, durations);
  enterState(boss, time, next);
  return currentState(boss);
}

function attackFired(boss: Boss): boolean {
  return (boss.getData(FIRED_KEY) as boolean | undefined) ?? false;
}

function markAttackFired(boss: Boss): void {
  boss.setData(FIRED_KEY, true);
}

function nextAttackIndex(boss: Boss, count: number): number {
  const index = ((boss.getData('patternAttackIndex') as number | undefined) ?? 0) % count;
  boss.setData('patternAttackIndex', index + 1);
  return index;
}

function clearVisuals(boss: Boss): void {
  boss.clearLaser();
  clearTelegraph(boss);
  if (!boss.isDead()) boss.clearTint();
}

function drawTelegraphMark(boss: Boss, x: number, y: number, radius: number): void {
  let graphics = boss.getData('patternTelegraphGraphics') as Phaser.GameObjects.Graphics | undefined;
  if (!graphics) {
    graphics = boss.scene.add.graphics().setDepth(20);
    boss.setData('patternTelegraphGraphics', graphics);
  }
  graphics.clear();
  graphics.lineStyle(2, 0xff4444, 0.9);
  graphics.strokeCircle(x, y, radius);
  graphics.fillStyle(0xff4444, 0.18);
  graphics.fillCircle(x, y, radius);
}

function clearTelegraph(boss: Boss): void {
  const graphics = boss.getData('patternTelegraphGraphics') as Phaser.GameObjects.Graphics | undefined;
  graphics?.destroy();
  boss.setData('patternTelegraphGraphics', undefined);
}

function faceTarget(boss: Boss): void {
  const target = boss.getTarget();
  if (target) boss.setFacing(target.x >= boss.x ? 1 : -1);
}

function aimAngle(boss: Boss, target: { x: number; y: number }): number {
  return Math.atan2(target.y - boss.y, target.x - boss.x);
}

function fireAtTarget(boss: Boss, speed: number, offsetX = 0, offsetY = 0): void {
  const target = boss.getTarget();
  if (!target) return;
  const angle = aimAngle(boss, target);
  boss.fireProjectile(
    boss.x + Math.cos(angle) * (28 + offsetX),
    boss.y + Math.sin(angle) * (20 + offsetY),
    Math.cos(angle) * speed,
    Math.sin(angle) * speed,
  );
}

function fireRing(boss: Boss, count: number, baseAngle: number): void {
  for (const bullet of generateRing(count, baseAngle, boss.stats.projectileSpeed)) {
    boss.fireProjectile(boss.x, boss.y, bullet.velocityX, bullet.velocityY);
  }
}

function fireFan(boss: Boss, count: number, spreadRadians: number): void {
  const target = boss.getTarget();
  if (!target) return;
  for (const bullet of generateFan(count, aimAngle(boss, target), spreadRadians, boss.stats.projectileSpeed)) {
    boss.fireProjectile(boss.x + Math.cos(bullet.angle) * 28, boss.y + Math.sin(bullet.angle) * 20, bullet.velocityX, bullet.velocityY);
  }
}

function mortarVelocity(from: { x: number; y: number }, to: { x: number; y: number }, gravityY: number, flightTimeMs: number): { x: number; y: number } {
  const t = flightTimeMs / 1000;
  return { x: (to.x - from.x) / t, y: (to.y - from.y) / t - 0.5 * gravityY * t };
}

function fireMortar(boss: Boss, target: { x: number; y: number }, flightTimeMs: number, kind: string): void {
  const launch = { x: boss.x, y: boss.y - 20 };
  const velocity = mortarVelocity(launch, target, 1400, flightTimeMs);
  boss.fireProjectile(launch.x, launch.y, velocity.x, velocity.y, {
    kind,
    gravity: true,
    lifetimeMs: flightTimeMs + 600,
    explosionRadius: 48,
  });
}

function groundY(boss: Boss): number {
  return boss.y + boss.displayHeight / 2;
}

abstract class BasePattern implements BossPatternController {
  abstract readonly bossId: BossId;
  abstract update(boss: Boss, time: number, delta: number): void;

  reset(): void {
    // State lives in boss data so a fresh pattern starts clean.
  }

  protected durations(idleMs: number, telegraphMs: number, attackMs: number, recoverMs: number): PatternDurations {
    return { idleMs, telegraphMs, attackMs, recoverMs };
  }

  protected idleWalk(boss: Boss): void {
    const target = boss.getTarget();
    if (!target) {
      boss.setVelocityX(0);
      return;
    }
    faceTarget(boss);
    boss.setVelocityX(boss.facing * boss.stats.speed);
  }
}

// --- L1: Chinche Madre — summons crawler minions, slams a ground shockwave --
class ChincheMadrePattern extends BasePattern {
  readonly bossId: BossId = 'chinche-madre';
  update(boss: Boss, time: number): void {
    const stats = getBossStats(this.bossId);
    const state = advance(boss, time, this.durations(stats.attackIntervalMs, 500, 350, 600));
    if (state === 'idle') this.idleWalk(boss);
    else boss.setVelocityX(0);
    if (state === 'telegraph') boss.setTint(0xff8888);
    if (state === 'attack' && !attackFired(boss)) {
      markAttackFired(boss);
      if (nextAttackIndex(boss, 2) === 0) {
        boss.emitSummon('crawler', boss.x - 70, groundY(boss) - 16);
        boss.emitSummon('crawler', boss.x + 70, groundY(boss) - 16);
      } else {
        boss.emitExplosion(boss.x, groundY(boss), 90, stats.damage);
        const y = groundY(boss) - 6;
        boss.fireProjectile(boss.x - 40, y, -380, 0, { kind: 'shockwave', lifetimeMs: 1200 });
        boss.fireProjectile(boss.x + 40, y, 380, 0, { kind: 'shockwave', lifetimeMs: 1200 });
      }
    }
    if (state === 'recover') clearVisuals(boss);
  }
}

// --- L2: Destructor de Techos — rooftop debris + gun bursts ------------------
class DestructorTechosPattern extends BasePattern {
  readonly bossId: BossId = 'destructor-techos';
  update(boss: Boss, time: number): void {
    const stats = getBossStats(this.bossId);
    const state = advance(boss, time, this.durations(stats.attackIntervalMs, 500, 350, 500));
    boss.setVelocity(0, 0);
    const target = boss.getTarget();
    if (state === 'telegraph' && target) {
      boss.setTint(0xff8888);
      drawTelegraphMark(boss, target.x, target.y, 28);
      boss.setData('patternDebrisX', target.x);
    }
    if (state === 'attack' && !attackFired(boss)) {
      markAttackFired(boss);
      if (nextAttackIndex(boss, 2) === 0) {
        const x = (boss.getData('patternDebrisX') as number | undefined) ?? target?.x ?? boss.x;
        boss.fireProjectile(x, boss.y - 60, 0, 80, { kind: 'debris', gravity: true, lifetimeMs: 3000, explosionRadius: 32 });
      } else {
        fireFan(boss, 5, 0.6);
      }
    }
    if (state === 'recover') clearVisuals(boss);
  }
}

// --- L3: Coloso de Roca — rolls across the arena, telegraphed stalactites ----
class ColosoRocaPattern extends BasePattern {
  readonly bossId: BossId = 'coloso-roca';
  update(boss: Boss, time: number): void {
    const stats = getBossStats(this.bossId);
    const state = advance(boss, time, this.durations(stats.attackIntervalMs, 550, 500, 500));
    if (state === 'idle') this.idleWalk(boss);
    else if (state === 'attack') {
      const target = boss.getTarget();
      if (target) boss.setFacing(target.x >= boss.x ? 1 : -1);
      boss.setVelocityX(boss.facing * stats.speed * 3);
    } else {
      boss.setVelocityX(0);
    }
    if (state === 'telegraph') {
      const target = boss.getTarget();
      if (target) {
        boss.setTint(0xff8888);
        for (const dx of [-80, 0, 80]) drawTelegraphMark(boss, target.x + dx, target.y, 22);
        boss.setData('patternStalactiteXs', [target.x - 80, target.x, target.x + 80]);
      }
    }
    if (state === 'attack' && !attackFired(boss)) {
      markAttackFired(boss);
      const xs = boss.getData('patternStalactiteXs') as number[] | undefined;
      if (xs) {
        for (const x of xs) {
          boss.fireProjectile(x, boss.y - 130, 0, 0, { kind: 'stalactite', gravity: true, lifetimeMs: 3000, explosionRadius: 36 });
        }
      }
    }
    if (state === 'recover') clearVisuals(boss);
  }
}

// --- L4: Torreta Central — rotating turret, sweeping laser, missile salvos ---
class TorretaCentralPattern extends BasePattern {
  readonly bossId: BossId = 'torreta-central';
  update(boss: Boss, time: number): void {
    const stats = getBossStats(this.bossId);
    const state = advance(boss, time, this.durations(stats.attackIntervalMs, 450, 1100, 500));
    boss.setVelocity(0, 0);
    const target = boss.getTarget();
    if (target) faceTarget(boss);
    if (state === 'telegraph') boss.setTint(0xff8888);
    if (state === 'attack') {
      if (!attackFired(boss)) {
        markAttackFired(boss);
        const kind = ['laser-sweep', 'missile-salvo', 'turret-burst'][nextAttackIndex(boss, 3)]!;
        boss.setData('patternKind', kind);
        if (kind === 'missile-salvo' && target) {
          for (const dx of [-40, 0, 40]) fireMortar(boss, { x: target.x + dx, y: target.y }, 900, 'mortar');
        } else if (kind === 'turret-burst') {
          fireFan(boss, 4, 0.4);
        }
      }
      if (boss.getData('patternKind') === 'laser-sweep' && target) {
        const base = aimAngle(boss, target);
        const enteredAt = (boss.getData('patternStateEnteredAt') as number) ?? time;
        boss.drawLaser(boss.x, boss.y, sweepAnglePingPong(time - enteredAt, base - 0.8, base + 0.8, 550), 420);
      }
    }
    if (state === 'recover') clearVisuals(boss);
  }
}

// --- L5: Tanque Desierto — drives back and forth, shells + mine fields -------
class TanqueDesiertoPattern extends BasePattern {
  readonly bossId: BossId = 'tanque-desierto';
  update(boss: Boss, time: number): void {
    const stats = getBossStats(this.bossId);
    const state = advance(boss, time, this.durations(stats.attackIntervalMs, 450, 350, 500));
    if (state === 'idle') {
      let direction = (boss.getData('patternDriveDirection') as number | undefined) ?? 1;
      const bounds = boss.scene.physics.world.bounds;
      if (boss.x < bounds.left + 160) direction = 1;
      else if (boss.x > bounds.right - 160) direction = -1;
      boss.setData('patternDriveDirection', direction);
      boss.setVelocityX(direction * stats.speed);
    } else {
      boss.setVelocityX(0);
    }
    if (state === 'telegraph') boss.setTint(0xff8888);
    if (state === 'attack' && !attackFired(boss)) {
      markAttackFired(boss);
      const target = boss.getTarget();
      if (nextAttackIndex(boss, 2) === 0) {
        if (target) fireMortar(boss, target, 950, 'shell');
      } else {
        for (const dx of [-50, 50]) {
          boss.fireProjectile(boss.x + dx, groundY(boss) - 8, 0, 0, { kind: 'mine', lifetimeMs: 9000 });
        }
      }
    }
    if (state === 'recover') clearVisuals(boss);
  }
}

// --- L6: Glaciar Viviente — ground ice spikes + blizzard gusts ---------------
class GlaciarVivientePattern extends BasePattern {
  readonly bossId: BossId = 'glaciar-viviente';
  update(boss: Boss, time: number): void {
    const stats = getBossStats(this.bossId);
    const state = advance(boss, time, this.durations(stats.attackIntervalMs, 500, 450, 600));
    if (state === 'idle') this.idleWalk(boss);
    else boss.setVelocityX(0);
    const target = boss.getTarget();
    if (state === 'telegraph') {
      boss.setTint(0x88ccff);
      if (target) {
        for (const dx of [-70, 0, 70]) drawTelegraphMark(boss, target.x + dx, target.y, 24);
        boss.setData('patternSpikeXs', [target.x - 70, target.x, target.x + 70]);
      }
    }
    if (state === 'attack' && !attackFired(boss)) {
      markAttackFired(boss);
      if (nextAttackIndex(boss, 2) === 0) {
        const xs = boss.getData('patternSpikeXs') as number[] | undefined;
        for (const x of xs ?? []) {
          boss.fireProjectile(x, groundY(boss), 0, -420, { kind: 'ice-spike', gravity: true, lifetimeMs: 1600 });
          boss.emitExplosion(x, groundY(boss), 40, stats.damage);
        }
      } else if (target) {
        const direction: 1 | -1 = target.x >= boss.x ? 1 : -1;
        boss.emitPush(boss.x, boss.y, direction, 320, 'blizzard');
        boss.fireProjectile(boss.x + direction * 40, boss.y, direction * 420, 0, { kind: 'wind', lifetimeMs: 1100 });
      }
    }
    if (state === 'recover') clearVisuals(boss);
  }
}

// --- L7: Brazo Hidráulico — horizontal arm sweep, conveyor, drone spawns -----
class BrazoHidraulicoPattern extends BasePattern {
  readonly bossId: BossId = 'brazo-hidraulico';
  update(boss: Boss, time: number): void {
    const stats = getBossStats(this.bossId);
    const state = advance(boss, time, this.durations(stats.attackIntervalMs, 450, 500, 550));
    if (state === 'idle') this.idleWalk(boss);
    else boss.setVelocityX(0);
    if (state === 'telegraph') boss.setTint(0xff8888);
    if (state === 'attack') {
      if (!attackFired(boss)) {
        markAttackFired(boss);
        const kind = ['arm-sweep', 'spawn-drones'][nextAttackIndex(boss, 2)]!;
        boss.setData('patternKind', kind);
        if (kind === 'arm-sweep') {
          boss.fireProjectile(boss.x + boss.facing * 40, boss.y, boss.facing * stats.projectileSpeed, 0, {
            kind: 'arm-sweep',
            lifetimeMs: 1400,
          });
        } else {
          boss.emitSummon('drone', boss.x - 80, boss.y - 60);
          boss.emitSummon('drone', boss.x + 80, boss.y - 60);
        }
      }
      const enteredAt = (boss.getData('patternStateEnteredAt') as number) ?? time;
      if (boss.getData('patternKind') === 'arm-sweep' && time - enteredAt < 400) {
        boss.drawLaser(boss.x, boss.y, boss.facing === 1 ? 0 : Math.PI, 480, 0xff9f43);
      }
    }
    if (state === 'recover') clearVisuals(boss);
  }
}

// --- L8: Mutante Alfa — charges, leaps, split handled by Boss.takeDamage -----
class MutanteAlfaPattern extends BasePattern {
  readonly bossId: BossId = 'mutante-alfa';
  update(boss: Boss, time: number): void {
    const stats = getBossStats(this.bossId);
    const state = advance(boss, time, this.durations(stats.attackIntervalMs, 400, 450, 500));
    const target = boss.getTarget();
    if (state === 'idle') {
      if (target) boss.setFacing(target.x >= boss.x ? 1 : -1);
      boss.setVelocityX(0);
    } else if (state === 'attack') {
      if (!attackFired(boss)) {
        markAttackFired(boss);
        if (!target) return;
        const magnitude = Math.hypot(target.x - boss.x, target.y - boss.y) || 1;
        const ux = (target.x - boss.x) / magnitude;
        const uy = (target.y - boss.y) / magnitude;
        if (nextAttackIndex(boss, 2) === 0) {
          boss.setVelocity(ux * 520, uy * 520);
        } else {
          boss.setVelocity(ux * 420, -520);
        }
        if (boss.isSplitForm) {
          fireAtTarget(boss, stats.projectileSpeed, -60);
          fireAtTarget(boss, stats.projectileSpeed, 60);
        }
      }
    } else {
      boss.setVelocityX(0);
    }
    if (state === 'telegraph') boss.setTint(0xff8888);
    if (state === 'recover') clearVisuals(boss);
  }
}

// --- L9: Centinela Orbital — floats, teleports, radial bursts ----------------
class CentinelaOrbitalPattern extends BasePattern {
  readonly bossId: BossId = 'centinela-orbital';
  update(boss: Boss, time: number, delta: number): void {
    const stats = getBossStats(this.bossId);
    void delta;
    if (boss.getData('patternSpawn') === undefined) {
      boss.setData('patternSpawn', { x: boss.x, y: boss.y });
    }
    const state = advance(boss, time, this.durations(stats.attackIntervalMs, 450, 350, 500));
    if (state === 'idle') {
      const target = boss.getTarget();
      if (target) {
        boss.setVelocityX(Phaser.Math.Clamp((target.x - boss.x) * 0.6, -stats.speed, stats.speed));
        boss.setVelocityY(Math.sin(time / 300) * 40);
      } else {
        boss.setVelocity(0, Math.sin(time / 300) * 40);
      }
    } else {
      boss.setVelocity(0, 0);
    }
    if (state === 'telegraph') boss.setTint(0x88ccff);
    if (state === 'attack' && !attackFired(boss)) {
      markAttackFired(boss);
      const baseAngle = (boss.getData('patternRingAngle') as number | undefined) ?? 0;
      boss.setData('patternRingAngle', baseAngle + 0.4);
      if (nextAttackIndex(boss, 2) === 0) {
        fireRing(boss, 12, baseAngle);
      } else {
        const spawn = boss.getData('patternSpawn') as { x: number; y: number };
        const anchors = [
          { x: spawn.x - 220, y: spawn.y - 60 },
          { x: spawn.x + 220, y: spawn.y - 60 },
          { x: spawn.x, y: spawn.y - 140 },
        ];
        const anchor = anchors[(boss.getData('patternTeleportIndex') as number | undefined) ?? 0] ?? anchors[0]!;
        boss.setData('patternTeleportIndex', (((boss.getData('patternTeleportIndex') as number | undefined) ?? 0) + 1) % anchors.length);
        boss.setPosition(anchor.x, anchor.y);
        boss.setVelocity(0, 0);
        fireRing(boss, 12, baseAngle + 0.3);
      }
    }
    if (state === 'recover') clearVisuals(boss);
  }
}

// --- L10: NÚCLEO — three phases, faster and denser as HP falls ---------------
class NucleoPattern extends BasePattern {
  readonly bossId: BossId = 'nucleo';
  update(boss: Boss, time: number, delta: number): void {
    void delta;
    const idleMs = getNextAttackInterval(this.bossId, boss.phase);
    const state = advance(boss, time, this.durations(idleMs, 450, boss.phase === 3 ? 1800 : 1100, 500));
    if (state === 'idle') {
      boss.setVelocity(Phaser.Math.Clamp(((boss.getTarget()?.x ?? boss.x) - boss.x) * 0.3, -boss.stats.speed, boss.stats.speed), Math.sin(time / 350) * 30);
    } else {
      boss.setVelocity(0, 0);
    }
    // Phase-3 core window expires on its own, independent of state.
    const exposedUntil = (boss.getData('patternCoreExposedUntil') as number | undefined) ?? 0;
    if (boss.isCoreExposed && time >= exposedUntil) boss.setCoreExposed(false);

    const target = boss.getTarget();
    if (state === 'telegraph') boss.setTint(0xff8888);
    if (state === 'attack') {
      if (!attackFired(boss)) {
        markAttackFired(boss);
        this.startAttack(boss, time);
      }
      if (boss.getData('patternKind') === 'laser-sweep' && target) {
        const base = aimAngle(boss, target);
        const enteredAt = (boss.getData('patternStateEnteredAt') as number) ?? time;
        const duration = boss.phase === 2 || boss.phase === 3 ? 450 : 700;
        boss.drawLaser(boss.x, boss.y, sweepAnglePingPong(time - enteredAt, base - 0.9, base + 0.9, duration), 460);
      }
      if (boss.getData('patternKind') === 'spiral') {
        const lastAt = (boss.getData('patternLastSpiralAt') as number | undefined) ?? 0;
        if (time - lastAt >= 90) {
          boss.setData('patternLastSpiralAt', time);
          const step = (boss.getData('patternSpiralStep') as number | undefined) ?? 0;
          boss.setData('patternSpiralStep', step + 1);
          const start = step * 0.35;
          for (const bullet of generateSpiral(3, start, 0.35, boss.stats.projectileSpeed)) {
            boss.fireProjectile(boss.x, boss.y, bullet.velocityX, bullet.velocityY);
          }
        }
      }
    }
    if (state === 'recover') clearVisuals(boss);
  }

  private startAttack(boss: Boss, time: number): void {
    const target = boss.getTarget();
    if (boss.phase === 1) {
      const kind = ['laser-sweep', 'summon-minions'][nextAttackIndex(boss, 2)]!;
      boss.setData('patternKind', kind);
      if (kind === 'summon-minions') {
        boss.emitSummon('drone', boss.x - 80, boss.y - 40);
        boss.emitSummon('drone', boss.x + 80, boss.y - 40);
      }
      return;
    }
    if (boss.phase === 2) {
      const kind = ['radial-ring', 'teleport-burst', 'laser-sweep'][nextAttackIndex(boss, 3)]!;
      boss.setData('patternKind', kind);
      if (kind === 'radial-ring') {
        fireRing(boss, 16, (boss.getData('patternRingAngle') as number | undefined) ?? 0);
        boss.setData('patternRingAngle', ((boss.getData('patternRingAngle') as number | undefined) ?? 0) + 0.3);
      } else if (kind === 'teleport-burst') {
        boss.setPosition(boss.x + (boss.facing === 1 ? -160 : 160), boss.y - 40);
        fireRing(boss, 12, 0.2);
      }
      return;
    }
    // Phase 3: enraged — spiral, minions, shockwave slams, exposed core.
    void target;
    const kind = ['spiral', 'summon-minions', 'shockwave-slam'][nextAttackIndex(boss, 3)]!;
    boss.setData('patternKind', kind);
    if (kind === 'summon-minions') {
      boss.emitSummon('drone', boss.x - 80, boss.y - 40);
      boss.emitSummon('drone', boss.x + 80, boss.y - 40);
      boss.emitSummon('crawler', boss.x, groundY(boss) - 16);
    } else if (kind === 'shockwave-slam') {
      boss.emitExplosion(boss.x, groundY(boss), 120, boss.stats.damage);
      boss.fireProjectile(boss.x - 40, groundY(boss) - 6, -420, 0, { kind: 'shockwave', lifetimeMs: 1200 });
      boss.fireProjectile(boss.x + 40, groundY(boss) - 6, 420, 0, { kind: 'shockwave', lifetimeMs: 1200 });
      boss.setCoreExposed(true);
      boss.setData('patternCoreExposedUntil', time + 2000);
    }
  }
}

export function createBossPattern(bossId: BossId): BossPatternController {
  switch (bossId) {
    case 'chinche-madre': return new ChincheMadrePattern();
    case 'destructor-techos': return new DestructorTechosPattern();
    case 'coloso-roca': return new ColosoRocaPattern();
    case 'torreta-central': return new TorretaCentralPattern();
    case 'tanque-desierto': return new TanqueDesiertoPattern();
    case 'glaciar-viviente': return new GlaciarVivientePattern();
    case 'brazo-hidraulico': return new BrazoHidraulicoPattern();
    case 'mutante-alfa': return new MutanteAlfaPattern();
    case 'centinela-orbital': return new CentinelaOrbitalPattern();
    case 'nucleo': return new NucleoPattern();
  }
}
