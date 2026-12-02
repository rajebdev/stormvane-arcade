// Risk-reward scoring system, chain multiplier, high score persistence, and combat popups.

import { SCORING_CONFIG } from './config.js';

export class ScoreTracker {
  constructor() {
    this.highScore = this.loadHighScore();
    this.reset();
  }

  loadHighScore() {
    try {
      const raw = globalThis.localStorage?.getItem(SCORING_CONFIG.storageKey);
      const num = Number(raw);
      return Number.isFinite(num) && num > 0 ? Math.floor(num) : 12500;
    } catch {
      return 12500;
    }
  }

  saveHighScore() {
    try {
      globalThis.localStorage?.setItem(SCORING_CONFIG.storageKey, String(this.highScore));
    } catch {
      // Ignore storage quota / private mode failures
    }
  }

  reset() {
    this.score = 0;
    this.wave = 1;
    this.waveProgress = 0;
    this.waveGoal = 5;
    this.multiplier = 1;
    this.chainTimer = 0;
    this.beaconsCollected = 0;
    this.grazes = 0;
    this.shatters = 0;
    this.frontsCleared = 0;
    this.nextLifeIdx = 0;
    this.isNewRecord = false;
    this.deathReason = '';
    this.deathWeather = '';
    this.popups = [];
  }

  addPoints(basePoints, x, y, label, color = '#ffe066', scale = 1.0) {
    const awarded = Math.round(basePoints * this.multiplier);
    this.score += awarded;
    if (this.score > this.highScore) {
      this.highScore = this.score;
      this.isNewRecord = true;
      this.saveHighScore();
    }
    let py = y;
    for (const existing of this.popups) {
      if (Math.abs(existing.x - x) < 110 && Math.abs(existing.y - py) < 28) {
        py = existing.y - 30;
      }
    }
    this.popups.push({
      x,
      y: py,
      text: `+${awarded} ${label}`.trim(),
      color,
      scale,
      life: 0.95,
      maxLife: 0.95,
    });
    return awarded;
  }

  bumpChain(step = 1) {
    this.multiplier = Math.min(SCORING_CONFIG.maxMultiplier, this.multiplier + step);
    this.chainTimer = SCORING_CONFIG.chainDuration;
  }

  recordBeacon(x, y, inRiskZone) {
    this.beaconsCollected += 1;
    this.waveProgress += 1;
    this.bumpChain(inRiskZone ? 2 : 1);
    const pts = SCORING_CONFIG.beaconBase + (inRiskZone ? SCORING_CONFIG.riskBeaconBonus : 0);
    return this.addPoints(
      pts,
      x,
      y - 12,
      inRiskZone ? 'RISK CORE!' : 'CORE',
      inRiskZone ? '#ff9f1c' : '#7ef9ff',
      inRiskZone ? 1.25 : 1.05,
    );
  }

  recordGraze(x, y) {
    this.grazes += 1;
    this.chainTimer = Math.max(this.chainTimer, SCORING_CONFIG.chainDuration * 0.85);
    if (this.grazes % 2 === 0) {
      this.multiplier = Math.min(SCORING_CONFIG.maxMultiplier, this.multiplier + 1);
    }
    return this.addPoints(SCORING_CONFIG.grazePoints, x, y - 16, 'GRAZE!', '#ffd166', 0.95);
  }

  recordShatter(x, y, label = 'SHATTER!') {
    this.shatters += 1;
    this.bumpChain(1);
    const pts = label === 'ARC-BREAK!' ? SCORING_CONFIG.shatterPoints + 90 : SCORING_CONFIG.shatterPoints;
    return this.addPoints(pts, x, y - 14, label, '#5ef2ff', 1.22);
  }

  recordSlipstream(x, y) {
    this.bumpChain(1);
    return this.addPoints(300, x, y - 18, 'SLIPSTREAM!', '#72efdd', 1.24);
  }

  recordWaveClear(x, y) {
    this.frontsCleared += 1;
    const bonus = SCORING_CONFIG.waveClearBase + this.wave * 200;
    return this.addPoints(bonus, x, y, 'FRONT CLEARED!', '#80ffdb', 1.35);
  }

  checkExtraLife(player, maxCap) {
    if (this.nextLifeIdx >= SCORING_CONFIG.extraLifeThresholds.length) return false;
    if (this.score >= SCORING_CONFIG.extraLifeThresholds[this.nextLifeIdx]) {
      this.nextLifeIdx += 1;
      if (player.lives < maxCap) {
        player.lives += 1;
        this.popups.push({
          x: player.x,
          y: player.y - 34,
          text: '1UP · EXTRA SKIFF!',
          color: '#72efdd',
          scale: 1.35,
          life: 1.2,
          maxLife: 1.2,
        });
        return true;
      }
    }
    return false;
  }

  recordDeath(reason, weatherName) {
    this.deathReason = reason;
    this.deathWeather = weatherName;
  }

  update(dt) {
    if (this.chainTimer > 0) {
      this.chainTimer = Math.max(0, this.chainTimer - dt);
      if (this.chainTimer === 0 && this.multiplier > 1) {
        this.multiplier = Math.max(1, this.multiplier - 1);
        if (this.multiplier > 1) {
          this.chainTimer = SCORING_CONFIG.chainDuration * 0.45;
        }
      }
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.life -= dt;
      p.y -= 42 * dt;
      if (p.life <= 0) this.popups.splice(i, 1);
    }
  }
}
