// Readable, telegraphed storm obstacles and hazard collision math.

import { ARENA } from './config.js';

let nextObstacleId = 1;

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function distPointToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0.0001) {
    return { dist: Math.hypot(px - x1, py - y1), cx: x1, cy: y1 };
  }
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return { dist: Math.hypot(px - cx, py - cy), cx, cy };
}

export class ObstacleManager {
  constructor() {
    this.items = [];
    this.spawnTimer = 0.6;
  }

  reset() {
    this.items = [];
    this.spawnTimer = 0.55;
  }

  update(dt, waveDef, weather, player, onLightningBolt) {
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.items.length < waveDef.maxObstacles) {
      this.spawnForWeather(waveDef, weather, player);
      this.spawnTimer = waveDef.spawnInterval * (0.82 + Math.random() * 0.36);
    }

    for (let i = this.items.length - 1; i >= 0; i--) {
      const ob = this.items[i];
      ob.age += dt;
      ob.grazeCooldown = Math.max(0, ob.grazeCooldown - dt);

      if (ob.telegraph > 0) {
        ob.telegraph = Math.max(0, ob.telegraph - dt);
      }

      if (ob.kind === 'lightning') {
        if (ob.telegraph === 0 && !ob.struck) {
          ob.struck = true;
          ob.activeTimer = 0.32;
          ob.boltSeed = Math.floor(Math.random() * 9999);
          weather.triggerLightningFlash(0.35);
          if (onLightningBolt) onLightningBolt(ob);
        } else if (ob.struck) {
          ob.activeTimer -= dt;
          if (ob.activeTimer <= -0.22) {
            this.items.splice(i, 1);
            continue;
          }
        }
      } else if (ob.kind === 'turbine') {
        ob.angle += ob.spinSpeed * dt;
        ob.x += ob.vx * dt;
        ob.y += ob.vy * dt;
        if (ob.age > ob.lifetime || this.isFarOutside(ob.x, ob.y, 160)) {
          this.items.splice(i, 1);
          continue;
        }
      } else if (ob.kind === 'hailstone') {
        ob.rot += ob.rotSpeed * dt;
        ob.x += ob.vx * dt;
        ob.y += ob.vy * dt;
        if (this.isFarOutside(ob.x, ob.y, 120)) {
          this.items.splice(i, 1);
          continue;
        }
      } else if (ob.kind === 'vortex') {
        ob.spin += dt * 4.8;
        ob.x += ob.vx * dt;
        ob.y += ob.vy * dt;
        if (ob.y < ARENA.hudHeight + 90 || ob.y > ARENA.height - 90) {
          ob.vy *= -1;
        }
        if (ob.age > ob.lifetime || this.isFarOutside(ob.x, ob.y, 170)) {
          this.items.splice(i, 1);
          continue;
        }
      } else if (ob.kind === 'mine') {
        ob.pulse += dt * 4.2;
        ob.x += ob.vx * dt;
        ob.y += (ob.vy + Math.sin(ob.age * 2.4 + ob.phase) * 44) * dt;
        if (this.isFarOutside(ob.x, ob.y, 110)) {
          this.items.splice(i, 1);
          continue;
        }
      } else if (ob.kind === 'barrier') {
        ob.x += ob.vx * dt;
        if (ob.x < -120 || ob.x > ARENA.width + 120) {
          this.items.splice(i, 1);
          continue;
        }
      } else if (ob.kind === 'pylon') {
        ob.x += ob.vx * dt;
        ob.y += ob.vy * dt;
        ob.angle += ob.spinSpeed * dt;
        if (ob.age > ob.lifetime || this.isFarOutside(ob.x, ob.y, 180)) {
          this.items.splice(i, 1);
          continue;
        }
      } else if (ob.kind === 'lance') {
        if (ob.telegraph === 0) {
          ob.x += ob.vx * dt;
          ob.y += ob.vy * dt;
          if (this.isFarOutside(ob.x, ob.y, 160)) {
            this.items.splice(i, 1);
            continue;
          }
        }
      }
    }
  }

  isFarOutside(x, y, pad) {
    return x < -pad || x > ARENA.width + pad || y < ARENA.hudHeight - pad || y > ARENA.height + pad;
  }

  spawnForWeather(waveDef, weather, player) {
    const id = weather.profile.id;
    const roll = Math.random();
    if (id === 'CLEAR_GALE') {
      if (roll < 0.56) this.spawnMine(waveDef.speedScale);
      else this.spawnTurbine(waveDef.speedScale, player);
    } else if (id === 'MONSOON') {
      if (roll < 0.36) this.spawnLightning(player);
      else if (roll < 0.58) this.spawnArcPylon(waveDef.speedScale);
      else if (roll < 0.8) this.spawnTurbine(waveDef.speedScale, player);
      else this.spawnMine(waveDef.speedScale * 1.1);
    } else if (id === 'BLIZZARD') {
      if (roll < 0.44) this.spawnHailstone(waveDef.speedScale);
      else if (roll < 0.66) this.spawnIcicleLance(waveDef.speedScale, player);
      else if (roll < 0.84) this.spawnTurbine(waveDef.speedScale * 1.08, player);
      else this.spawnVortex(waveDef.speedScale * 0.95, true);
    } else if (id === 'SANDSTORM') {
      if (roll < 0.36) this.spawnVortex(waveDef.speedScale, false);
      else if (roll < 0.66) this.spawnBarrier(waveDef.speedScale);
      else this.spawnHailstone(waveDef.speedScale * 1.15, true);
    } else {
      // SUPERCELL mixes every signature hazard
      if (roll < 0.22) this.spawnLightning(player);
      else if (roll < 0.38) this.spawnArcPylon(waveDef.speedScale);
      else if (roll < 0.54) this.spawnHailstone(waveDef.speedScale * 1.1, Math.random() < 0.4);
      else if (roll < 0.7) this.spawnIcicleLance(waveDef.speedScale * 1.08, player);
      else if (roll < 0.86) this.spawnVortex(waveDef.speedScale, false);
      else this.spawnBarrier(waveDef.speedScale * 1.05);
    }
  }

  spawnMine(speedScale) {
    const fromLeft = Math.random() < 0.5;
    const x = fromLeft ? -36 : ARENA.width + 36;
    const y = ARENA.hudHeight + 65 + Math.random() * (ARENA.height - ARENA.hudHeight - 130);
    const speed = (135 + Math.random() * 75) * speedScale;
    this.items.push({
      id: nextObstacleId++,
      kind: 'mine',
      x,
      y,
      vx: fromLeft ? speed : -speed,
      vy: (Math.random() - 0.5) * 48,
      radius: 22,
      pulse: Math.random() * Math.PI * 2,
      phase: Math.random() * Math.PI * 2,
      telegraph: 0,
      age: 0,
      shatterable: true,
      grazeCooldown: 0,
      deathLabel: 'HIT DRIFTING TETHER MINE',
    });
  }

  spawnTurbine(speedScale, player) {
    const edge = Math.floor(Math.random() * 4);
    let x = 0;
    let y = 0;
    if (edge === 0) {
      x = -75;
      y = ARENA.hudHeight + 110 + Math.random() * (ARENA.height - ARENA.hudHeight - 220);
    } else if (edge === 1) {
      x = ARENA.width + 75;
      y = ARENA.hudHeight + 110 + Math.random() * (ARENA.height - ARENA.hudHeight - 220);
    } else if (edge === 2) {
      x = 140 + Math.random() * (ARENA.width - 280);
      y = ARENA.hudHeight - 60;
    } else {
      x = 140 + Math.random() * (ARENA.width - 280);
      y = ARENA.height + 70;
    }
    const targetX = player ? clamp(player.x + (Math.random() - 0.5) * 260, 180, ARENA.width - 180) : ARENA.width * 0.5;
    const targetY = player ? clamp(player.y + (Math.random() - 0.5) * 220, ARENA.hudHeight + 130, ARENA.height - 130) : ARENA.height * 0.55;
    const ang = Math.atan2(targetY - y, targetX - x);
    const speed = (92 + Math.random() * 46) * speedScale;

    this.items.push({
      id: nextObstacleId++,
      kind: 'turbine',
      x,
      y,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      hubRadius: 17,
      bladeHalfLength: 68,
      bladeThickness: 10,
      angle: Math.random() * Math.PI,
      spinSpeed: (Math.random() < 0.5 ? 1 : -1) * (1.7 + Math.random() * 0.9) * speedScale,
      telegraph: 0,
      age: 0,
      lifetime: 14,
      shatterable: false,
      grazeCooldown: 0,
      deathLabel: 'CLIPPED BY TURBINE BLADE',
    });
  }

  spawnLightning(player) {
    const aimPlayer = player && Math.random() < 0.62;
    const x = aimPlayer
      ? clamp(player.x + (Math.random() - 0.5) * 190, 95, ARENA.width - 95)
      : 100 + Math.random() * (ARENA.width - 200);
    const y = aimPlayer
      ? clamp(player.y + (Math.random() - 0.5) * 150, ARENA.hudHeight + 85, ARENA.height - 85)
      : ARENA.hudHeight + 85 + Math.random() * (ARENA.height - ARENA.hudHeight - 170);

    this.items.push({
      id: nextObstacleId++,
      kind: 'lightning',
      x,
      y,
      radius: 56,
      telegraph: 1.18,
      maxTelegraph: 1.18,
      struck: false,
      activeTimer: 0,
      boltSeed: 0,
      age: 0,
      shatterable: false,
      grazeCooldown: 0,
      deathLabel: 'STRUCK BY LIGHTNING BOLT',
    });
  }

  spawnHailstone(speedScale, emberVariant = false) {
    const fromTop = Math.random() < 0.55;
    const x = fromTop
      ? 90 + Math.random() * (ARENA.width - 180)
      : (Math.random() < 0.5 ? -44 : ARENA.width + 44);
    const y = fromTop
      ? ARENA.hudHeight - 36
      : ARENA.hudHeight + 70 + Math.random() * (ARENA.height - ARENA.hudHeight - 150);
    const vx = fromTop
      ? (Math.random() - 0.5) * 210 * speedScale
      : (x < 0 ? 1 : -1) * (215 + Math.random() * 95) * speedScale;
    const vy = fromTop
      ? (210 + Math.random() * 95) * speedScale
      : (Math.random() - 0.5) * 150 * speedScale;

    this.items.push({
      id: nextObstacleId++,
      kind: 'hailstone',
      ember: emberVariant,
      x,
      y,
      vx,
      vy,
      radius: 25 + Math.random() * 10,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 3.4,
      telegraph: 0,
      age: 0,
      shatterable: true,
      grazeCooldown: 0,
      deathLabel: emberVariant ? 'SCORCHED BY CINDER BOULDER' : 'CRUSHED BY HAILSTONE',
    });
  }

  spawnVortex(speedScale, frostVariant = false) {
    const fromLeft = Math.random() < 0.5;
    const x = fromLeft ? -70 : ARENA.width + 70;
    const y = ARENA.hudHeight + 130 + Math.random() * (ARENA.height - ARENA.hudHeight - 260);
    const speed = (82 + Math.random() * 44) * speedScale;
    this.items.push({
      id: nextObstacleId++,
      kind: 'vortex',
      frost: frostVariant,
      x,
      y,
      vx: fromLeft ? speed : -speed,
      vy: (Math.random() - 0.5) * 58,
      coreRadius: 28,
      pullRadius: 148,
      pullStrength: frostVariant ? 210 : 265,
      spin: 0,
      telegraph: 0,
      age: 0,
      lifetime: 15,
      shatterable: false,
      grazeCooldown: 0,
      deathLabel: frostVariant ? 'FROZEN IN CYCLONE CORE' : 'PULLED INTO DUST VORTEX',
    });
  }

  spawnBarrier(speedScale) {
    // Only allow one barrier gate on screen at once for clean readability
    if (this.items.some((ob) => ob.kind === 'barrier')) {
      this.spawnHailstone(speedScale, true);
      return;
    }
    const fromLeft = Math.random() < 0.5;
    const playH = ARENA.height - ARENA.hudHeight;
    const gapHeight = 165;
    const gapY = ARENA.hudHeight + 115 + Math.random() * (playH - 230);
    this.items.push({
      id: nextObstacleId++,
      kind: 'barrier',
      x: fromLeft ? -36 : ARENA.width + 36,
      vx: (fromLeft ? 1 : -1) * (128 * speedScale),
      width: 24,
      gapY,
      gapHeight,
      telegraph: 0,
      age: 0,
      shatterable: false,
      grazeCooldown: 0,
      deathLabel: 'SLAMMED INTO BARRIER GATE',
    });
  }

  spawnArcPylon(speedScale) {
    if (this.items.filter((o) => o.kind === 'pylon').length >= 2) {
      this.spawnMine(speedScale * 1.08);
      return;
    }
    const fromLeft = Math.random() < 0.5;
    const x = fromLeft ? -90 : ARENA.width + 90;
    const y = ARENA.hudHeight + 145 + Math.random() * (ARENA.height - ARENA.hudHeight - 290);
    const speed = (78 + Math.random() * 34) * speedScale;
    this.items.push({
      id: nextObstacleId++,
      kind: 'pylon',
      x,
      y,
      vx: fromLeft ? speed : -speed,
      vy: (Math.random() - 0.5) * 34,
      halfSpan: 92,
      nodeRadius: 15,
      angle: (Math.random() - 0.5) * 1.1,
      spinSpeed: (Math.random() < 0.5 ? 1 : -1) * 0.42 * speedScale,
      telegraph: 0.95,
      maxTelegraph: 0.95,
      age: 0,
      lifetime: 14,
      shatterable: true,
      shatterBonusLabel: 'ARC-BREAK!',
      grazeCooldown: 0,
      deathLabel: 'SEVERED BY ARC PYLON BEAM',
    });
  }

  spawnIcicleLance(speedScale, player) {
    const fromLeft = Math.random() < 0.5;
    const y = player
      ? clamp(player.y + (Math.random() - 0.5) * 170, ARENA.hudHeight + 70, ARENA.height - 70)
      : ARENA.hudHeight + 80 + Math.random() * (ARENA.height - ARENA.hudHeight - 160);
    const speed = (580 + Math.random() * 140) * speedScale;
    this.items.push({
      id: nextObstacleId++,
      kind: 'lance',
      x: fromLeft ? 12 : ARENA.width - 12,
      y,
      vx: fromLeft ? speed : -speed,
      vy: 0,
      dir: fromLeft ? 1 : -1,
      length: 84,
      halfThickness: 9,
      telegraph: 0.92,
      maxTelegraph: 0.92,
      age: 0,
      shatterable: false,
      grazeCooldown: 0,
      deathLabel: 'IMPALED BY ICICLE LANCE',
    });
  }

  getVortexPull(px, py) {
    let fx = 0;
    let fy = 0;
    for (const ob of this.items) {
      if (ob.kind !== 'vortex') continue;
      const dx = ob.x - px;
      const dy = ob.y - py;
      const d = Math.hypot(dx, dy);
      if (d > 4 && d < ob.pullRadius) {
        const factor = (1 - d / ob.pullRadius) ** 1.15;
        // Swirl + inward pull
        const nx = dx / d;
        const ny = dy / d;
        fx += (nx * 0.82 - ny * 0.45) * ob.pullStrength * factor;
        fy += (ny * 0.82 + nx * 0.45) * ob.pullStrength * factor;
      }
    }
    return { x: fx, y: fy };
  }

  measureProximity(ob, px, py) {
    if (ob.kind === 'lightning') {
      if (!ob.struck || ob.activeTimer <= 0) {
        return { lethal: false, dist: Infinity, cx: ob.x, cy: ob.y };
      }
      const d = Math.hypot(px - ob.x, py - ob.y) - ob.radius;
      return { lethal: true, dist: d, cx: ob.x, cy: ob.y };
    }

    if (ob.kind === 'turbine') {
      const cos = Math.cos(ob.angle);
      const sin = Math.sin(ob.angle);
      const x1 = ob.x - cos * ob.bladeHalfLength;
      const y1 = ob.y - sin * ob.bladeHalfLength;
      const x2 = ob.x + cos * ob.bladeHalfLength;
      const y2 = ob.y + sin * ob.bladeHalfLength;
      const segA = distPointToSegment(px, py, x1, y1, x2, y2);

      // Perpendicular second blade
      const bx1 = ob.x + sin * ob.bladeHalfLength;
      const by1 = ob.y - cos * ob.bladeHalfLength;
      const bx2 = ob.x - sin * ob.bladeHalfLength;
      const by2 = ob.y + cos * ob.bladeHalfLength;
      const segB = distPointToSegment(px, py, bx1, by1, bx2, by2);

      const best = segA.dist < segB.dist ? segA : segB;
      return { lethal: true, dist: best.dist - ob.bladeThickness * 0.6, cx: best.cx, cy: best.cy };
    }

    if (ob.kind === 'hailstone' || ob.kind === 'mine') {
      const d = Math.hypot(px - ob.x, py - ob.y) - ob.radius;
      return { lethal: true, dist: d, cx: ob.x, cy: ob.y };
    }

    if (ob.kind === 'vortex') {
      const d = Math.hypot(px - ob.x, py - ob.y) - ob.coreRadius;
      return { lethal: true, dist: d, cx: ob.x, cy: ob.y };
    }

    if (ob.kind === 'barrier') {
      const halfW = ob.width * 0.5;
      const gapTop = ob.gapY - ob.gapHeight * 0.5;
      const gapBot = ob.gapY + ob.gapHeight * 0.5;
      // Top beam segment vs bottom beam segment
      const dx = Math.max(0, Math.abs(px - ob.x) - halfW);
      let dy = 0;
      let cy = py;
      if (py > gapTop && py < gapBot) {
        const dTop = py - gapTop;
        const dBot = gapBot - py;
        if (dTop < dBot) {
          dy = dTop;
          cy = gapTop;
        } else {
          dy = dBot;
          cy = gapBot;
        }
      }
      const dist = Math.hypot(dx, dy);
      return { lethal: true, dist, cx: clamp(px, ob.x - halfW, ob.x + halfW), cy };
    }

    if (ob.kind === 'pylon') {
      if (ob.telegraph > 0) {
        return { lethal: false, dist: Infinity, cx: ob.x, cy: ob.y };
      }
      const cos = Math.cos(ob.angle);
      const sin = Math.sin(ob.angle);
      const x1 = ob.x - cos * ob.halfSpan;
      const y1 = ob.y - sin * ob.halfSpan;
      const x2 = ob.x + cos * ob.halfSpan;
      const y2 = ob.y + sin * ob.halfSpan;
      const seg = distPointToSegment(px, py, x1, y1, x2, y2);
      return { lethal: true, dist: seg.dist - 9, cx: seg.cx, cy: seg.cy };
    }

    if (ob.kind === 'lance') {
      if (ob.telegraph > 0) {
        return { lethal: false, dist: Infinity, cx: ob.x, cy: ob.y };
      }
      const x1 = ob.x - ob.dir * ob.length * 0.5;
      const x2 = ob.x + ob.dir * ob.length * 0.5;
      const seg = distPointToSegment(px, py, x1, ob.y, x2, ob.y);
      return { lethal: true, dist: seg.dist - ob.halfThickness, cx: seg.cx, cy: seg.cy };
    }

    return { lethal: false, dist: Infinity, cx: ob.x, cy: ob.y };
  }

  removeById(id) {
    const idx = this.items.findIndex((o) => o.id === id);
    if (idx !== -1) this.items.splice(idx, 1);
  }
}
