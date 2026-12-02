// Stormvane player skiff physics, Gust Dash, afterimages, and graze arcs.

import { ARENA, PLAYER_CONFIG } from './config.js';

export class PlayerSkiff {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = ARENA.width * 0.5;
    this.y = ARENA.hudHeight + (ARENA.height - ARENA.hudHeight) * 0.56;
    this.vx = 0;
    this.vy = 0;
    this.angle = -Math.PI * 0.5;
    this.bank = 0;
    this.lives = PLAYER_CONFIG.maxLives;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.dashDirX = 1;
    this.dashDirY = 0;
    this.invulnTimer = 0;
    this.trail = [];
    this.ghosts = [];
    this.grazeArcs = [];
    this.alive = true;
  }

  get isDashing() {
    return this.dashTimer > 0;
  }

  get dashReadyRatio() {
    if (this.dashCooldown <= 0) return 1;
    return Math.max(0, 1 - this.dashCooldown / PLAYER_CONFIG.dashCooldown);
  }

  triggerDash(aimX, aimY) {
    if (!this.alive || this.dashCooldown > 0 || this.dashTimer > 0) return false;
    let dx = aimX;
    let dy = aimY;
    const len = Math.hypot(dx, dy);
    if (len < 0.05) {
      dx = Math.cos(this.angle);
      dy = Math.sin(this.angle);
    } else {
      dx /= len;
      dy /= len;
    }
    this.dashDirX = dx;
    this.dashDirY = dy;
    this.vx = dx * PLAYER_CONFIG.dashSpeed;
    this.vy = dy * PLAYER_CONFIG.dashSpeed;
    this.angle = Math.atan2(dy, dx);
    this.dashTimer = PLAYER_CONFIG.dashDuration;
    this.dashCooldown = PLAYER_CONFIG.dashCooldown;
    return true;
  }

  update(dt, moveDir, windVec, vortexVec, dragScale) {
    if (!this.alive) return;

    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);

    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      this.vx = this.dashDirX * PLAYER_CONFIG.dashSpeed;
      this.vy = this.dashDirY * PLAYER_CONFIG.dashSpeed;
      this.ghosts.push({
        x: this.x,
        y: this.y,
        angle: this.angle,
        alpha: 0.72,
      });
    } else {
      const accel = PLAYER_CONFIG.acceleration * (0.72 + 0.28 * dragScale);
      this.vx += (moveDir.x * accel + windVec.x * 1.15 + vortexVec.x * 1.45) * dt;
      this.vy += (moveDir.y * accel + windVec.y * 1.15 + vortexVec.y * 1.45) * dt;

      const drag = PLAYER_CONFIG.baseDrag * dragScale;
      const damp = Math.exp(-drag * dt);
      this.vx *= damp;
      this.vy *= damp;

      const speed = Math.hypot(this.vx, this.vy);
      if (speed > PLAYER_CONFIG.maxSpeed) {
        const s = PLAYER_CONFIG.maxSpeed / speed;
        this.vx *= s;
        this.vy *= s;
      }
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Keep skiff cleanly inside playable arena bounds
    const minX = ARENA.margin;
    const maxX = ARENA.width - ARENA.margin;
    const minY = ARENA.hudHeight + ARENA.margin;
    const maxY = ARENA.height - ARENA.margin;

    if (this.x < minX) {
      this.x = minX;
      this.vx = Math.max(0, this.vx);
    } else if (this.x > maxX) {
      this.x = maxX;
      this.vx = Math.min(0, this.vx);
    }
    if (this.y < minY) {
      this.y = minY;
      this.vy = Math.max(0, this.vy);
    } else if (this.y > maxY) {
      this.y = maxY;
      this.vy = Math.min(0, this.vy);
    }

    const speedNow = Math.hypot(this.vx, this.vy);
    if (speedNow > 22) {
      const targetAngle = Math.atan2(this.vy, this.vx);
      let diff = targetAngle - this.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.angle += diff * Math.min(1, dt * 18);
      this.bank = Math.max(-1, Math.min(1, diff * 1.8));
    } else {
      this.bank *= Math.exp(-10 * dt);
    }

    // Engine ribbon trail
    this.trail.push({ x: this.x, y: this.y, life: 0.28, dash: this.isDashing });
    if (this.trail.length > 26) this.trail.shift();
    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].life -= dt;
      if (this.trail[i].life <= 0) this.trail.splice(i, 1);
    }

    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      this.ghosts[i].alpha -= dt * 3.8;
      if (this.ghosts[i].alpha <= 0) this.ghosts.splice(i, 1);
    }

    for (let i = this.grazeArcs.length - 1; i >= 0; i--) {
      this.grazeArcs[i].life -= dt;
      if (this.grazeArcs[i].life <= 0) this.grazeArcs.splice(i, 1);
    }
  }

  addGrazeArc(tx, ty) {
    this.grazeArcs.push({
      x1: this.x,
      y1: this.y,
      x2: tx,
      y2: ty,
      life: 0.22,
      maxLife: 0.22,
    });
  }

  takeDamage() {
    if (this.invulnTimer > 0 || this.isDashing || !this.alive) return false;
    this.lives -= 1;
    if (this.lives <= 0) {
      this.lives = 0;
      this.alive = false;
    } else {
      this.invulnTimer = PLAYER_CONFIG.invulnDuration;
    }
    return true;
  }
}
