// Particle bursts, crystal shatter shards, expanding shockwaves, and slipstream boost rings.

import { ARENA } from './config.js';

let nextRingId = 1;

export class EffectsManager {
  constructor() {
    this.particles = [];
    this.shockwaves = [];
    this.boostRings = [];
    this.ringSpawnTimer = 4.0;
  }

  reset() {
    this.particles = [];
    this.shockwaves = [];
    this.boostRings = [];
    this.ringSpawnTimer = 3.2;
  }

  emitBurst(x, y, color, count, speed, shard = false) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.85);
      const life = 0.28 + Math.random() * 0.38;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: shard ? 5.5 + Math.random() * 5.5 : 3 + Math.random() * 4.5,
        color,
        life,
        maxLife: life,
        shard,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 10,
      });
    }
  }

  emitShockwave(x, y, maxRadius, color, lineWidth = 4) {
    this.shockwaves.push({
      x,
      y,
      radius: 12,
      maxRadius,
      color,
      lineWidth,
      life: 0.36,
      maxLife: 0.36,
    });
  }

  spawnBoostRing(player) {
    if (this.boostRings.length >= 1) return;
    const pad = 135;
    let x = ARENA.width * 0.5;
    let y = ARENA.hudHeight + (ARENA.height - ARENA.hudHeight) * 0.5;
    for (let tries = 0; tries < 10; tries++) {
      const rx = pad + Math.random() * (ARENA.width - pad * 2);
      const ry = ARENA.hudHeight + pad + Math.random() * (ARENA.height - ARENA.hudHeight - pad * 2);
      if (!player || Math.hypot(rx - player.x, ry - player.y) > 190) {
        x = rx;
        y = ry;
        break;
      }
    }
    this.boostRings.push({
      id: nextRingId++,
      x,
      y,
      radius: 36,
      angle: Math.random() * Math.PI,
      timer: 9.0,
      maxTimer: 9.0,
    });
  }

  update(dt, player, onBoostRing) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.exp(-3.4 * dt);
      pt.vy *= Math.exp(-3.4 * dt);
      pt.rot += pt.rotSpeed * dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      const t = 1 - Math.max(0, sw.life / sw.maxLife);
      sw.radius = 12 + (sw.maxRadius - 12) * (1 - (1 - t) ** 2);
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }

    if (!player) return;

    this.ringSpawnTimer -= dt;
    if (this.ringSpawnTimer <= 0 && this.boostRings.length === 0) {
      this.spawnBoostRing(player);
      this.ringSpawnTimer = 8.5;
    }

    for (let i = this.boostRings.length - 1; i >= 0; i--) {
      const ring = this.boostRings[i];
      ring.timer -= dt;
      ring.angle += dt * 1.4;
      if (player.alive && Math.hypot(player.x - ring.x, player.y - ring.y) < ring.radius + 14) {
        this.emitBurst(ring.x, ring.y, '#72efdd', 18, 280, true);
        this.emitShockwave(ring.x, ring.y, 105, '#72efdd', 4.5);
        this.boostRings.splice(i, 1);
        if (onBoostRing) onBoostRing(ring);
        continue;
      }
      if (ring.timer <= 0) {
        this.boostRings.splice(i, 1);
      }
    }
  }
}
