// Fixed-timestep STORMVANE arcade engine, wave director, collisions, and instant restart.

import { ARENA, BEACON_CONFIG, getWaveDefinition, PLAYER_CONFIG } from './config.js';
import { ArcadeAudio } from './audio.js';
import { InputController } from './input.js';
import { ObstacleManager } from './obstacles.js';
import { PlayerSkiff } from './player.js';
import { ArcadeRenderer } from './renderer.js';
import { ScoreTracker } from './scoring.js';
import { WeatherSystem } from './weather.js';

let nextBeaconId = 1;

export class StormvaneEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.audio = new ArcadeAudio();
    this.weather = new WeatherSystem();
    this.obstacles = new ObstacleManager();
    this.player = new PlayerSkiff();
    this.scoring = new ScoreTracker();
    this.renderer = new ArcadeRenderer(canvas);

    this.mode = 'title'; // 'title' | 'playing' | 'paused' | 'gameover'
    this.beacons = [];
    this.particles = [];
    this.shockwaves = [];
    this.time = 0;
    this.hitStopTimer = 0;
    this.screenShake = 0;
    this.killerMark = null;
    this.supercellTimer = 0;
    this.supercellCycle = ['MONSOON', 'BLIZZARD', 'SANDSTORM', 'SUPERCELL'];
    this.supercellIdx = 0;

    this.lastFrameTime = 0;
    this.accumulator = 0;
    this.fixedDt = 1 / 60;
    this.rafId = null;

    this.input = new InputController(canvas, {
      onPrimaryAction: () => this.handlePrimaryAction(),
      onStartOrRestart: () => this.handleStartOrRestart(),
      onInstantRestart: () => this.restartRun(),
      onTogglePause: () => this.togglePause(),
      onToggleMute: () => this.audio.toggleMute(),
      onCanvasClick: () => this.handleCanvasClick(),
      onDashRequest: () => this.tryDash(),
    });

    this.seedAttractScene();
  }

  seedAttractScene() {
    this.weather.setWeather('MONSOON', '', '', false);
    this.obstacles.reset();
    this.obstacles.spawnTurbine(0.85, null);
    this.obstacles.spawnMine(0.8);
    this.beacons = [this.createBeacon()];
  }

  startLoop() {
    if (this.rafId !== null) return;
    this.lastFrameTime = performance.now();
    const tick = (now) => {
      const elapsed = Math.min(0.05, (now - this.lastFrameTime) / 1000);
      this.lastFrameTime = now;
      this.accumulator += elapsed;
      while (this.accumulator >= this.fixedDt) {
        this.step(this.fixedDt);
        this.accumulator -= this.fixedDt;
      }
      this.renderFrame();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  handlePrimaryAction() {
    this.audio.unlock();
    if (this.mode === 'title' || this.mode === 'gameover') {
      this.restartRun();
    } else if (this.mode === 'paused') {
      this.mode = 'playing';
    } else if (this.mode === 'playing') {
      this.tryDash();
    }
  }

  handleStartOrRestart() {
    this.audio.unlock();
    if (this.mode !== 'playing') {
      this.restartRun();
    }
  }

  handleCanvasClick() {
    this.audio.unlock();
    if (this.mode === 'title' || this.mode === 'gameover') {
      this.restartRun();
    }
  }

  togglePause() {
    if (this.mode === 'playing') this.mode = 'paused';
    else if (this.mode === 'paused') this.mode = 'playing';
  }

  restartRun() {
    this.audio.unlock();
    this.mode = 'playing';
    this.player.reset();
    this.obstacles.reset();
    this.scoring.reset();
    this.particles = [];
    this.shockwaves = [];
    this.beacons = [];
    this.hitStopTimer = 0;
    this.screenShake = 0;
    this.killerMark = null;
    this.supercellTimer = 0;

    this.beginWave(1, true);
    this.spawnBeacon();
    this.spawnBeacon();
  }

  beginWave(waveNum, announce = true) {
    const def = getWaveDefinition(waveNum);
    this.scoring.wave = waveNum;
    this.scoring.waveProgress = 0;
    this.scoring.waveGoal = def.beaconsGoal;
    this.supercellTimer = 9.5;
    this.weather.setWeather(
      def.weatherId,
      `WAVE ${String(waveNum).padStart(2, '0')} · ${def.weatherId.replace('_', ' ')}`,
      def.subtitle,
      announce,
    );
  }

  tryDash() {
    if (this.mode !== 'playing') return;
    const dir = this.input.getDashDirection(this.player.x, this.player.y);
    if (this.player.triggerDash(dir.x, dir.y)) {
      this.audio.playDash();
      this.screenShake = Math.max(this.screenShake, 0.25);
      this.emitBurst(this.player.x, this.player.y, '#5ef2ff', 14, 240, false);
      this.emitShockwave(this.player.x, this.player.y, 82, '#5ef2ff', 4);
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
      life: 0.34,
      maxLife: 0.34,
    });
  }

  createBeacon() {
    const pad = 86;
    let bestX = ARENA.width * 0.5;
    let bestY = ARENA.height * 0.5;
    for (let tries = 0; tries < 14; tries++) {
      const rx = pad + Math.random() * (ARENA.width - pad * 2);
      const ry = ARENA.hudHeight + pad + Math.random() * (ARENA.height - ARENA.hudHeight - pad * 2);
      const distPlayer = Math.hypot(rx - this.player.x, ry - this.player.y);
      const tooCloseOther = this.beacons.some((b) => Math.hypot(rx - b.x, ry - b.y) < 160);
      if (distPlayer > 140 && !tooCloseOther) {
        bestX = rx;
        bestY = ry;
        break;
      }
    }
    const maxTimer = Math.max(BEACON_CONFIG.minLifetime, BEACON_CONFIG.baseLifetime - this.scoring.wave * 0.45);
    return {
      id: nextBeaconId++,
      x: bestX,
      y: bestY,
      timer: maxTimer,
      maxTimer,
      inRiskZone: false,
    };
  }

  spawnBeacon() {
    this.beacons.push(this.createBeacon());
  }

  emitBurst(x, y, color, count, speed, shard = false) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.85);
      const life = 0.28 + Math.random() * 0.36;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: shard ? 5 + Math.random() * 5 : 3 + Math.random() * 4.5,
        color,
        life,
        maxLife: life,
        shard,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 9,
      });
    }
  }

  step(dt) {
    this.time += dt;

    if (this.mode === 'title') {
      this.weather.update(dt);
      const def = getWaveDefinition(2);
      this.obstacles.update(dt, { ...def, maxObstacles: 5, spawnInterval: 1.8 }, this.weather, null, null);
      return;
    }

    if (this.mode !== 'playing') {
      this.updateParticles(dt * 0.35);
      return;
    }

    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      return;
    }

    this.screenShake = Math.max(0, this.screenShake - dt * 2.8);
    const waveDef = getWaveDefinition(this.scoring.wave);

    // Mid-wave weather shifts during SUPERCELL waves (Wave 5+)
    if (this.scoring.wave >= 5) {
      this.supercellTimer -= dt;
      if (this.supercellTimer <= 0) {
        this.supercellTimer = 10;
        this.supercellIdx = (this.supercellIdx + 1) % this.supercellCycle.length;
        const nextId = this.supercellCycle[this.supercellIdx];
        this.weather.setWeather(nextId, `SUPERCELL SHIFT · ${nextId}`, 'Adapting to sudden storm front!', true);
      }
    }

    this.weather.update(dt);
    this.obstacles.update(dt, waveDef, this.weather, this.player, (bolt) => {
      this.audio.playThunder();
      this.screenShake = Math.max(this.screenShake, 0.42);
      this.emitBurst(bolt.x, bolt.y, '#ffe14d', 18, 280, false);
      this.emitShockwave(bolt.x, bolt.y, bolt.radius * 1.65, '#ffe14d', 5);
    });

    const moveVec = this.input.getMoveVector(this.player.x, this.player.y);
    const windVec = this.weather.getWindAt(this.player.x, this.player.y);
    const vortexVec = this.obstacles.getVortexPull(this.player.x, this.player.y);

    this.player.update(dt, moveVec, windVec, vortexVec, this.weather.profile.dragScale);
    this.scoring.update(dt);
    this.updateBeacons(dt);
    this.resolveObstacleInteractions();
    this.updateParticles(dt);
  }

  updateBeacons(dt) {
    for (let i = this.beacons.length - 1; i >= 0; i--) {
      const b = this.beacons[i];
      b.timer -= dt;

      // Mark beacon as high-risk bonus if close to any active hazard
      b.inRiskZone = false;
      for (const ob of this.obstacles.items) {
        const prox = this.obstacles.measureProximity(ob, b.x, b.y);
        if (prox.dist < BEACON_CONFIG.riskProximity || (ob.kind === 'lightning' && !ob.struck && Math.hypot(ob.x - b.x, ob.y - b.y) < BEACON_CONFIG.riskProximity)) {
          b.inRiskZone = true;
          break;
        }
      }

      if (Math.hypot(this.player.x - b.x, this.player.y - b.y) < BEACON_CONFIG.pickupRadius) {
        this.scoring.recordBeacon(b.x, b.y, b.inRiskZone);
        this.audio.playBeacon(this.scoring.multiplier, b.inRiskZone);
        this.emitBurst(b.x, b.y, b.inRiskZone ? '#ffd166' : '#4df9ff', 16, 260, true);
        this.emitShockwave(b.x, b.y, b.inRiskZone ? 96 : 74, b.inRiskZone ? '#ffd166' : '#4df9ff', 3.5);
        this.beacons.splice(i, 1);

        if (this.scoring.checkExtraLife(this.player, PLAYER_CONFIG.maxLivesCap)) {
          this.audio.playWaveClear();
        }

        if (this.scoring.waveProgress >= this.scoring.waveGoal) {
          this.scoring.recordWaveClear(this.player.x, this.player.y - 28);
          this.audio.playWaveClear();
          this.beginWave(this.scoring.wave + 1, true);
          // Clear immediate danger near player on wave advance
          this.obstacles.items = this.obstacles.items.filter(
            (ob) => Math.hypot(ob.x - this.player.x, ob.y - this.player.y) > 220,
          );
        }

        if (this.beacons.length < 2) {
          this.spawnBeacon();
        }
        continue;
      }

      if (b.timer <= 0) {
        this.beacons.splice(i, 1);
        this.spawnBeacon();
      }
    }

    while (this.beacons.length < 2) {
      this.spawnBeacon();
    }
  }

  resolveObstacleInteractions() {
    for (let i = this.obstacles.items.length - 1; i >= 0; i--) {
      const ob = this.obstacles.items[i];
      const prox = this.obstacles.measureProximity(ob, this.player.x, this.player.y);
      if (!prox.lethal) continue;

      // Dash-shatter check for hailstones & mines
      if (this.player.isDashing && ob.shatterable && prox.dist < PLAYER_CONFIG.visualRadius + 12) {
        this.scoring.recordShatter(ob.x, ob.y);
        this.audio.playShatter();
        this.screenShake = Math.max(this.screenShake, 0.36);
        this.emitBurst(ob.x, ob.y, ob.ember ? '#ff9f1c' : '#90e0ef', 24, 350, true);
        this.emitShockwave(ob.x, ob.y, 110, ob.ember ? '#ff9f1c' : '#80ffdb', 5);
        this.obstacles.items.splice(i, 1);
        continue;
      }

      // Direct hit check
      if (prox.dist < PLAYER_CONFIG.hitRadius) {
        if (this.player.takeDamage()) {
          this.audio.playHit();
          this.hitStopTimer = PLAYER_CONFIG.hitStopDuration;
          this.screenShake = 0.85;
          this.scoring.multiplier = 1;
          this.scoring.chainTimer = 0;
          this.emitBurst(this.player.x, this.player.y, '#ff4d6d', 28, 360, true);
          this.emitShockwave(this.player.x, this.player.y, 125, '#ff4d6d', 6);

          if (!this.player.alive) {
            this.scoring.recordDeath(ob.deathLabel, this.weather.profile.name);
            this.killerMark = { x: prox.cx, y: prox.cy };
            this.mode = 'gameover';
            this.audio.playGameOver();
          } else {
            // Knock away non-barrier obstacle on surviving hit for fair recovery
            if (ob.kind === 'mine' || ob.kind === 'hailstone') {
              this.obstacles.items.splice(i, 1);
            }
          }
          break;
        }
      } else if (prox.dist < PLAYER_CONFIG.grazeRadius && ob.grazeCooldown <= 0) {
        // Close-call GRAZE reward!
        ob.grazeCooldown = 0.48;
        this.player.addGrazeArc(prox.cx, prox.cy);
        this.scoring.recordGraze((this.player.x + prox.cx) * 0.5, (this.player.y + prox.cy) * 0.5);
        this.audio.playGraze();
        this.emitBurst(prox.cx, prox.cy, '#ffd166', 6, 160, false);
      }
    }
  }

  updateParticles(dt) {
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
  }

  renderFrame() {
    this.renderer.render({
      weather: this.weather,
      player: this.player,
      obstacles: this.obstacles,
      beacons: this.beacons,
      particles: this.particles,
      shockwaves: this.shockwaves,
      scoring: this.scoring,
      mode: this.mode,
      screenShake: this.screenShake,
      killerMark: this.killerMark,
      audioMuted: this.audio.muted,
      time: this.time,
    });
  }
}
