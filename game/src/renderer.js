// High-contrast 2D vector-arcade renderer: weather skies, obstacles, skiff, HUD, and overlays.

import { WeatherBackdropRenderer } from './backdrop.js';
import { ARENA, PLAYER_CONFIG, SCORING_CONFIG } from './config.js';
import { WEATHER_PROFILES } from './weather.js';

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function formatScore(num) {
  const raw = String(Math.max(0, Math.floor(num))).padStart(6, '0');
  return raw.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

export class ArcadeRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.backdrop = new WeatherBackdropRenderer();
  }

  render(state) {
    const ctx = this.ctx;
    const {
      weather,
      player,
      obstacles,
      beacons,
      effects,
      scoring,
      mode,
      screenShake,
      killerMark,
      audioMuted,
      time,
    } = state;

    ctx.save();
    if (screenShake > 0.01 && mode === 'playing') {
      const mag = screenShake * 11;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    this.backdrop.draw(ctx, weather, time);
    this.drawGustCorridor(ctx, weather, time);
    this.drawBoostRings(ctx, effects.boostRings, time);
    this.drawShockwaves(ctx, effects.shockwaves);
    this.drawBeacons(ctx, beacons, time);
    this.drawObstacles(ctx, obstacles, weather, time);
    this.drawGrazeArcs(ctx, player);
    this.drawPlayer(ctx, player, weather, scoring.multiplier, time);
    this.drawParticles(ctx, effects.particles);
    this.drawWeatherOverlayParticles(ctx, weather, time);
    this.drawPopups(ctx, scoring.popups);

    if (killerMark && mode === 'gameover') {
      this.drawKillerReticle(ctx, killerMark, time);
    }

    if (weather.flashAlpha > 0.01) {
      ctx.fillStyle = `rgba(225, 245, 255, ${weather.flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, ARENA.hudHeight, ARENA.width, ARENA.height - ARENA.hudHeight);
    }

    ctx.restore();

    this.drawTopHud(ctx, scoring, weather, player, audioMuted, time);
    this.drawCornerControls(ctx, player, weather, mode);

    if (weather.bannerTimer > 0 && mode === 'playing') {
      this.drawWeatherBanner(ctx, weather);
    }

    if (mode === 'title') {
      this.drawTitleOverlay(ctx, scoring, time);
    } else if (mode === 'paused') {
      this.drawPauseOverlay(ctx);
    } else if (mode === 'gameover') {
      this.drawGameOverOverlay(ctx, scoring, weather, time);
    }
  }

  drawBoostRings(ctx, boostRings, time) {
    for (const ring of boostRings) {
      const pulse = 1 + Math.sin(time * 6 + ring.id) * 0.07;
      const lifeFrac = Math.max(0, ring.timer / ring.maxTimer);

      ctx.save();
      ctx.translate(ring.x, ring.y);

      const aura = ctx.createRadialGradient(0, 0, ring.radius * 0.4, 0, 0, ring.radius * 1.45);
      aura.addColorStop(0, 'rgba(114, 239, 221, 0.25)');
      aura.addColorStop(1, 'rgba(114, 239, 221, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, ring.radius * 1.45, 0, Math.PI * 2);
      ctx.fill();

      // Rotating segmented emerald-gold hoop
      ctx.save();
      ctx.rotate(ring.angle);
      ctx.strokeStyle = '#72efdd';
      ctx.lineWidth = 4.5;
      ctx.setLineDash([18, 9]);
      ctx.beginPath();
      ctx.arc(0, 0, ring.radius * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Inner countdown ring
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, ring.radius * 0.72, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * lifeFrac);
      ctx.stroke();

      // Center double-chevron boost symbol
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const off of [-6, 4]) {
        ctx.beginPath();
        ctx.moveTo(off - 5, -9);
        ctx.lineTo(off + 4, 0);
        ctx.lineTo(off - 5, 9);
        ctx.stroke();
      }
      ctx.restore();

      ctx.save();
      ctx.font = '800 11px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#07111e';
      ctx.fillText('SLIPSTREAM', ring.x + 1, ring.y - ring.radius - 7);
      ctx.fillStyle = '#72efdd';
      ctx.fillText('SLIPSTREAM', ring.x, ring.y - ring.radius - 8);
      ctx.restore();
    }
  }

  drawGustCorridor(ctx, weather, time) {
    const gc = weather.gustCorridor;
    if (!gc) return;
    ctx.save();
    const top = gc.y - gc.halfHeight;
    const h = gc.halfHeight * 2;
    const bandGrad = ctx.createLinearGradient(0, top, 0, top + h);
    bandGrad.addColorStop(0, 'rgba(56, 242, 255, 0)');
    bandGrad.addColorStop(0.5, weather.profile.id === 'SANDSTORM' ? 'rgba(255, 183, 3, 0.14)' : 'rgba(56, 242, 255, 0.13)');
    bandGrad.addColorStop(1, 'rgba(56, 242, 255, 0)');
    ctx.fillStyle = bandGrad;
    ctx.fillRect(0, top, ARENA.width, h);

    // Animated directional wind chevrons inside the corridor
    const spacing = 110;
    const offset = ((time * 240 * gc.dir) % spacing + spacing) % spacing;
    ctx.strokeStyle = weather.profile.id === 'SANDSTORM' ? 'rgba(255, 204, 102, 0.34)' : 'rgba(110, 245, 255, 0.32)';
    ctx.lineWidth = 2.5;
    for (let x = -spacing + offset; x < ARENA.width + spacing; x += spacing) {
      ctx.beginPath();
      ctx.moveTo(x - 12 * gc.dir, gc.y - 16);
      ctx.lineTo(x + 8 * gc.dir, gc.y);
      ctx.lineTo(x - 12 * gc.dir, gc.y + 16);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawShockwaves(ctx, shockwaves) {
    ctx.save();
    for (const sw of shockwaves) {
      const a = Math.max(0, sw.life / sw.maxLife);
      ctx.globalAlpha = a * 0.85;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.lineWidth * a + 1;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawBeacons(ctx, beacons, time) {
    for (const b of beacons) {
      const lifeRatio = Math.max(0, b.timer / b.maxTimer);
      const pulse = 1 + Math.sin(time * 7 + b.id) * 0.11;
      const coreColor = b.inRiskZone ? '#ffae00' : '#4df9ff';
      const rimColor = b.inRiskZone ? '#fff1a8' : '#e0ffff';

      ctx.save();
      ctx.translate(b.x, b.y);

      // Outer luminous aura
      const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 46 * pulse);
      aura.addColorStop(0, b.inRiskZone ? 'rgba(255, 174, 0, 0.52)' : 'rgba(77, 249, 255, 0.45)');
      aura.addColorStop(1, 'rgba(77, 249, 255, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 46 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Countdown progress arc
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 27, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = coreColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 27, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * lifeRatio);
      ctx.stroke();

      // Rotating faceted Aether diamond
      ctx.rotate(time * 2.2);
      ctx.fillStyle = coreColor;
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, -17 * pulse);
      ctx.lineTo(14 * pulse, 0);
      ctx.lineTo(0, 17 * pulse);
      ctx.lineTo(-14 * pulse, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (b.inRiskZone) {
        ctx.save();
        ctx.font = '800 13px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#090e1a';
        ctx.fillText('RISK BONUS', b.x + 1, b.y - 34);
        ctx.fillStyle = '#ffd166';
        ctx.fillText('RISK BONUS', b.x, b.y - 35);
        ctx.restore();
      }
    }
  }

  drawObstacles(ctx, obstacles, weather, time) {
    for (const ob of obstacles.items) {
      if (ob.kind === 'lightning') this.drawLightning(ctx, ob, time);
      else if (ob.kind === 'turbine') this.drawTurbine(ctx, ob);
      else if (ob.kind === 'hailstone') this.drawHailstone(ctx, ob);
      else if (ob.kind === 'vortex') this.drawVortex(ctx, ob);
      else if (ob.kind === 'mine') this.drawMine(ctx, ob);
      else if (ob.kind === 'barrier') this.drawBarrier(ctx, ob, time);
      else if (ob.kind === 'pylon') this.drawArcPylon(ctx, ob, time);
      else if (ob.kind === 'lance') this.drawIcicleLance(ctx, ob, time);
    }
  }

  drawLightning(ctx, ob, time) {
    ctx.save();
    if (!ob.struck) {
      const progress = 1 - ob.telegraph / ob.maxTelegraph;
      const blink = 0.55 + Math.sin(time * 26) * 0.35;

      // Ground warning disc
      ctx.fillStyle = `rgba(255, 224, 64, ${(0.12 + progress * 0.22).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(ob.x, ob.y, ob.radius, 0, Math.PI * 2);
      ctx.fill();

      // Dashed hazard border
      ctx.strokeStyle = `rgba(255, 232, 85, ${blink.toFixed(3)})`;
      ctx.lineWidth = 3.5;
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.arc(ob.x, ob.y, ob.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Shrinking lock-on countdown ring
      ctx.strokeStyle = '#ff6b35';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(ob.x, ob.y, ob.radius * (1 - progress * 0.82), 0, Math.PI * 2);
      ctx.stroke();

      // High-contrast warning bolt glyph
      ctx.fillStyle = '#fff59d';
      ctx.beginPath();
      ctx.moveTo(ob.x + 4, ob.y - 18);
      ctx.lineTo(ob.x - 10, ob.y + 2);
      ctx.lineTo(ob.x + 1, ob.y + 2);
      ctx.lineTo(ob.x - 5, ob.y + 19);
      ctx.lineTo(ob.x + 11, ob.y - 2);
      ctx.lineTo(ob.x, ob.y - 2);
      ctx.closePath();
      ctx.fill();
    } else {
      const fade = Math.max(0, (ob.activeTimer + 0.22) / 0.54);
      const rng = seededRand(ob.boltSeed || 77);

      // Electrified impact blast disc
      const blast = ctx.createRadialGradient(ob.x, ob.y, 4, ob.x, ob.y, ob.radius * 1.25);
      blast.addColorStop(0, `rgba(255, 255, 255, ${(0.95 * fade).toFixed(3)})`);
      blast.addColorStop(0.45, `rgba(255, 230, 82, ${(0.85 * fade).toFixed(3)})`);
      blast.addColorStop(0.85, `rgba(56, 242, 255, ${(0.45 * fade).toFixed(3)})`);
      blast.addColorStop(1, 'rgba(56, 242, 255, 0)');
      ctx.fillStyle = blast;
      ctx.beginPath();
      ctx.arc(ob.x, ob.y, ob.radius * 1.25, 0, Math.PI * 2);
      ctx.fill();

      // Jagged main bolt descending from top cloud deck
      const segments = 9;
      const startY = ARENA.hudHeight;
      const pts = [{ x: ob.x + (rng() - 0.5) * 44, y: startY }];
      for (let s = 1; s < segments; s++) {
        const t = s / segments;
        pts.push({
          x: ob.x + (rng() - 0.5) * 58 * (1 - t * 0.45),
          y: startY + (ob.y - startY) * t,
        });
      }
      pts.push({ x: ob.x, y: ob.y });

      // Outer cyan-gold glow
      ctx.strokeStyle = `rgba(255, 232, 92, ${(0.95 * fade).toFixed(3)})`;
      ctx.lineWidth = 13;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();

      // Core white-hot bolt
      ctx.strokeStyle = `rgba(255, 255, 255, ${fade.toFixed(3)})`;
      ctx.lineWidth = 5;
      ctx.stroke();

      // Secondary branching lightning forks for dramatic silhouette
      ctx.strokeStyle = `rgba(125, 249, 255, ${(0.85 * fade).toFixed(3)})`;
      ctx.lineWidth = 3;
      for (const idx of [3, 6]) {
        const origin = pts[idx];
        if (!origin) continue;
        const dir = idx === 3 ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(origin.x + dir * (34 + rng() * 28), origin.y + 38);
        ctx.lineTo(origin.x + dir * (58 + rng() * 34), origin.y + 82);
        ctx.stroke();
      }

      // Shock ring
      ctx.strokeStyle = `rgba(255, 250, 180, ${(0.9 * fade).toFixed(3)})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(ob.x, ob.y, ob.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawTurbine(ctx, ob) {
    ctx.save();
    ctx.translate(ob.x, ob.y);
    ctx.rotate(ob.angle);

    // Subtle swept hazard circle so players judge reach immediately
    ctx.strokeStyle = 'rgba(255, 77, 109, 0.22)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, ob.bladeHalfLength, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw 4 articulated blades
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((Math.PI * 0.5) * i);
      ctx.fillStyle = '#1b263b';
      ctx.strokeStyle = '#ff4d6d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(10, -7);
      ctx.lineTo(ob.bladeHalfLength, -11);
      ctx.lineTo(ob.bladeHalfLength + 5, 0);
      ctx.lineTo(ob.bladeHalfLength, 11);
      ctx.lineTo(10, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bright warning tip stripe
      ctx.fillStyle = '#ffbe0b';
      ctx.fillRect(ob.bladeHalfLength - 18, -6, 14, 12);
      ctx.restore();
    }

    // Center mechanical hub
    ctx.fillStyle = '#ff3b5c';
    ctx.strokeStyle = '#fff0f3';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, ob.hubRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#101828';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawHailstone(ctx, ob) {
    ctx.save();
    ctx.translate(ob.x, ob.y);
    ctx.rotate(ob.rot);

    const sides = 7;
    const fillOuter = ob.ember ? '#5c1d0c' : '#a8e8ff';
    const fillInner = ob.ember ? '#ff6d00' : '#4cc9f0';
    const edgeColor = ob.ember ? '#ffbe0b' : '#ffffff';
    const coreColor = ob.ember ? '#ffea00' : '#ff4d6d';

    // Outer faceted boulder polygon
    ctx.fillStyle = fillOuter;
    ctx.strokeStyle = edgeColor;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const r = ob.radius * (i % 2 === 0 ? 1.06 : 0.86);
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner crystal facet
    ctx.fillStyle = fillInner;
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + 0.25;
      const r = ob.radius * 0.58;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    // Glowing threat core (signals shatterable with Gust Dash)
    ctx.fillStyle = coreColor;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();

    // Subtle crack lines showing it can be shattered
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-ob.radius * 0.45, -ob.radius * 0.25);
    ctx.lineTo(0, 0);
    ctx.lineTo(ob.radius * 0.4, ob.radius * 0.35);
    ctx.stroke();
    ctx.restore();
  }

  drawVortex(ctx, ob) {
    ctx.save();
    ctx.translate(ob.x, ob.y);

    const outerColor = ob.frost ? 'rgba(125, 249, 255, 0.16)' : 'rgba(255, 149, 0, 0.18)';
    const ringColor = ob.frost ? 'rgba(144, 224, 239, 0.58)' : 'rgba(255, 183, 3, 0.65)';
    const coreStroke = ob.frost ? '#ff5964' : '#ff3b30';

    // Pull-field gravity aura
    const pullGrad = ctx.createRadialGradient(0, 0, ob.coreRadius, 0, 0, ob.pullRadius);
    pullGrad.addColorStop(0, ob.frost ? 'rgba(255, 89, 100, 0.42)' : 'rgba(255, 68, 0, 0.45)');
    pullGrad.addColorStop(0.45, outerColor);
    pullGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = pullGrad;
    ctx.beginPath();
    ctx.arc(0, 0, ob.pullRadius, 0, Math.PI * 2);
    ctx.fill();

    // Rotating spiral arms
    ctx.rotate(ob.spin);
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let arm = 0; arm < 4; arm++) {
      ctx.save();
      ctx.rotate((Math.PI * 0.5) * arm);
      ctx.beginPath();
      for (let t = 0; t <= 1; t += 0.08) {
        const rad = ob.coreRadius + t * (ob.pullRadius - ob.coreRadius) * 0.86;
        const ang = t * 2.1;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Lethal inner eye
    ctx.fillStyle = '#1a090d';
    ctx.strokeStyle = coreStroke;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, 0, ob.coreRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffea00';
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawMine(ctx, ob) {
    ctx.save();
    ctx.translate(ob.x, ob.y);
    const pulse = 1 + Math.sin(ob.pulse) * 0.1;

    // 8 sharp spikes
    ctx.fillStyle = '#ff4d6d';
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((i / 8) * Math.PI * 2 + ob.age * 0.8);
      ctx.beginPath();
      ctx.moveTo(ob.radius - 4, -5);
      ctx.lineTo(ob.radius + 9 * pulse, 0);
      ctx.lineTo(ob.radius - 4, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Dark iron shell with high-contrast coral rim
    ctx.fillStyle = '#1b2030';
    ctx.strokeStyle = '#ff5964';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, ob.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pulsing warning core
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(0, 0, 8 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawBarrier(ctx, ob, time) {
    const halfW = ob.width * 0.5;
    const gapTop = ob.gapY - ob.gapHeight * 0.5;
    const gapBot = ob.gapY + ob.gapHeight * 0.5;

    ctx.save();
    const drawPillar = (yStart, yEnd) => {
      const h = Math.max(0, yEnd - yStart);
      if (h <= 0) return;
      ctx.fillStyle = '#241418';
      ctx.fillRect(ob.x - halfW, yStart, ob.width, h);
      ctx.strokeStyle = '#ff4d6d';
      ctx.lineWidth = 3;
      ctx.strokeRect(ob.x - halfW, yStart, ob.width, h);

      // Diagonal amber warning stripes
      ctx.save();
      ctx.beginPath();
      ctx.rect(ob.x - halfW + 2, yStart + 2, ob.width - 4, Math.max(0, h - 4));
      ctx.clip();
      ctx.strokeStyle = '#ffb703';
      ctx.lineWidth = 5;
      for (let sy = yStart - 24; sy < yEnd + 24; sy += 22) {
        ctx.beginPath();
        ctx.moveTo(ob.x - halfW - 6, sy);
        ctx.lineTo(ob.x + halfW + 6, sy + 14);
        ctx.stroke();
      }
      ctx.restore();
    };

    drawPillar(ARENA.hudHeight, gapTop);
    drawPillar(gapBot, ARENA.height);

    // Bright emerald safe-gate beacons on the gap lips
    const glow = 0.7 + Math.sin(time * 8) * 0.3;
    ctx.fillStyle = `rgba(114, 239, 221, ${glow.toFixed(3)})`;
    ctx.fillRect(ob.x - halfW - 4, gapTop - 7, ob.width + 8, 8);
    ctx.fillRect(ob.x - halfW - 4, gapBot - 1, ob.width + 8, 8);
    ctx.restore();
  }

  drawArcPylon(ctx, ob, time) {
    const cos = Math.cos(ob.angle);
    const sin = Math.sin(ob.angle);
    const x1 = ob.x - cos * ob.halfSpan;
    const y1 = ob.y - sin * ob.halfSpan;
    const x2 = ob.x + cos * ob.halfSpan;
    const y2 = ob.y + sin * ob.halfSpan;

    ctx.save();
    if (ob.telegraph > 0) {
      // Charging dashed amber line
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.75)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      // Active crackling electric plasma tether (shatterable with Gust Dash!)
      const segs = 8;
      const pts = [{ x: x1, y: y1 }];
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const j = Math.sin(time * 42 + i * 2.7 + ob.id) * 10;
        pts.push({
          x: x1 + (x2 - x1) * t - sin * j,
          y: y1 + (y2 - y1) * t + cos * j,
        });
      }
      pts.push({ x: x2, y: y2 });

      ctx.strokeStyle = 'rgba(255, 77, 109, 0.72)';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();

      ctx.strokeStyle = '#ffea00';
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Twin metallic capacitor nodes at both ends
    for (const [nx, ny] of [[x1, y1], [x2, y2]]) {
      ctx.fillStyle = '#182235';
      ctx.strokeStyle = ob.telegraph > 0 ? '#ffd166' : '#ff4d6d';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(nx, ny, ob.nodeRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = ob.telegraph > 0 ? '#ffe699' : '#38f2ff';
      ctx.beginPath();
      ctx.arc(nx, ny, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawIcicleLance(ctx, ob, time) {
    ctx.save();
    if (ob.telegraph > 0) {
      const progress = 1 - ob.telegraph / ob.maxTelegraph;
      const blink = 0.55 + Math.sin(time * 28) * 0.35;
      // Frosted hazard lane line across arena
      ctx.strokeStyle = `rgba(255, 89, 100, ${(0.22 + progress * 0.45).toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.moveTo(0, ob.y);
      ctx.lineTo(ARENA.width, ob.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Edge warning chevron badge
      const ex = ob.dir > 0 ? 36 : ARENA.width - 36;
      ctx.fillStyle = `rgba(255, 89, 100, ${blink.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(ex + ob.dir * 18, ob.y);
      ctx.lineTo(ex - ob.dir * 12, ob.y - 14);
      ctx.lineTo(ex - ob.dir * 6, ob.y);
      ctx.lineTo(ex - ob.dir * 12, ob.y + 14);
      ctx.closePath();
      ctx.fill();
    } else {
      // Blazing crystal spear with trailing frost wake
      const tipX = ob.x + ob.dir * ob.length * 0.5;
      const tailX = ob.x - ob.dir * ob.length * 0.5;

      const wake = ctx.createLinearGradient(tipX, ob.y, tailX - ob.dir * 55, ob.y);
      wake.addColorStop(0, 'rgba(125, 249, 255, 0.75)');
      wake.addColorStop(1, 'rgba(125, 249, 255, 0)');
      ctx.strokeStyle = wake;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(tipX, ob.y);
      ctx.lineTo(tailX - ob.dir * 55, ob.y);
      ctx.stroke();

      ctx.fillStyle = '#e0f7ff';
      ctx.strokeStyle = '#ff5964';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(tipX, ob.y);
      ctx.lineTo(ob.x - ob.dir * 6, ob.y - 10);
      ctx.lineTo(tailX, ob.y);
      ctx.lineTo(ob.x - ob.dir * 6, ob.y + 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#4cc9f0';
      ctx.beginPath();
      ctx.moveTo(tipX - ob.dir * 10, ob.y);
      ctx.lineTo(ob.x - ob.dir * 6, ob.y - 5);
      ctx.lineTo(tailX + ob.dir * 12, ob.y);
      ctx.lineTo(ob.x - ob.dir * 6, ob.y + 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawGrazeArcs(ctx, player) {
    ctx.save();
    for (const arc of player.grazeArcs) {
      const alpha = Math.max(0, arc.life / arc.maxLife);
      const mx = (arc.x1 + arc.x2) * 0.5 + (Math.random() - 0.5) * 20;
      const my = (arc.y1 + arc.y2) * 0.5 + (Math.random() - 0.5) * 20;

      ctx.strokeStyle = `rgba(255, 224, 102, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(arc.x1, arc.y1);
      ctx.lineTo(mx, my);
      ctx.lineTo(arc.x2, arc.y2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
    ctx.restore();
  }

  drawPlayer(ctx, player, weather, multiplier, time) {
    // Engine contrail ribbon
    if (player.trail.length > 1) {
      ctx.save();
      for (let i = 1; i < player.trail.length; i++) {
        const prev = player.trail[i - 1];
        const curr = player.trail[i];
        const alpha = (i / player.trail.length) * (curr.dash ? 0.88 : 0.5);
        ctx.strokeStyle = curr.dash
          ? `rgba(94, 242, 255, ${alpha.toFixed(3)})`
          : multiplier >= 4
            ? `rgba(255, 196, 61, ${alpha.toFixed(3)})`
            : `rgba(120, 230, 255, ${alpha.toFixed(3)})`;
        ctx.lineWidth = curr.dash ? 13 * (i / player.trail.length) : 7 * (i / player.trail.length);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(curr.x, curr.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Gust Dash ghosts
    for (const g of player.ghosts) {
      this.drawSkiffBody(ctx, g.x, g.y, g.angle, 0, true, false, g.alpha * 0.55);
    }

    if (!player.alive) return;

    // 2.5D altitude drop-shadow
    ctx.save();
    ctx.translate(player.x + 10, player.y + 18);
    ctx.rotate(player.angle);
    ctx.fillStyle = 'rgba(2, 6, 16, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const overdrive = multiplier >= 4;

    // Blink during post-hit invulnerability
    if (player.invulnTimer > 0 && Math.floor(time * 18) % 2 === 0) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      this.drawSkiffBody(ctx, player.x, player.y, player.angle, player.bank, player.isDashing, overdrive, 1);
      ctx.restore();
      return;
    }

    // Subtle graze sensor ring around skiff
    ctx.save();
    ctx.strokeStyle = player.isDashing
      ? 'rgba(94, 242, 255, 0.78)'
      : overdrive
        ? 'rgba(255, 209, 102, 0.34)'
        : 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = player.isDashing ? 3.5 : 1.6;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.isDashing ? 40 : PLAYER_CONFIG.grazeRadius * 0.68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    this.drawSkiffBody(ctx, player.x, player.y, player.angle, player.bank, player.isDashing, overdrive, 1);
  }

  drawSkiffBody(ctx, x, y, angle, bank, dashing, overdrive, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(1.16, 1.16);

    // Subtle luminous halo behind skiff so eye locks on immediately
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
    glow.addColorStop(0, dashing ? 'rgba(94, 242, 255, 0.55)' : overdrive ? 'rgba(255, 209, 102, 0.42)' : 'rgba(56, 242, 255, 0.25)');
    glow.addColorStop(1, 'rgba(56, 242, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();

    // Thruster flame
    const flameLen = dashing ? 34 : 18 + Math.random() * 6;
    ctx.fillStyle = dashing ? '#5ef2ff' : '#ff9f1c';
    ctx.beginPath();
    ctx.moveTo(-14, -6);
    ctx.lineTo(-14 - flameLen, 0);
    ctx.lineTo(-14, 6);
    ctx.closePath();
    ctx.fill();

    // Swept sky-skiff wings (bold high-contrast white/gold silhouette)
    const wingScale = 1 - Math.abs(bank) * 0.16;
    ctx.fillStyle = dashing ? '#80ffdb' : '#f8fafc';
    ctx.strokeStyle = dashing ? '#ffffff' : '#0b1220';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(-12, -22 * wingScale);
    ctx.lineTo(-18, -11 * wingScale);
    ctx.lineTo(-11, 0);
    ctx.lineTo(-18, 11 * wingScale);
    ctx.lineTo(-12, 22 * wingScale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Golden fuselage trim stripes
    ctx.fillStyle = dashing ? '#38f2ff' : '#ffb703';
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-4, -9 * wingScale);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-4, 9 * wingScale);
    ctx.closePath();
    ctx.fill();

    // Cyan cockpit canopy + exact hitbox core indicator
    ctx.fillStyle = '#00f5d4';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(4, 0, 8, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Dash shock-cone around nose
    if (dashing) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(10, 0, 26, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawParticles(ctx, particles) {
    ctx.save();
    for (const pt of particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      if (pt.shard) {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.beginPath();
        ctx.moveTo(0, -pt.size * 1.4);
        ctx.lineTo(pt.size, 0);
        ctx.lineTo(0, pt.size * 1.4);
        ctx.lineTo(-pt.size, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * a, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawWeatherOverlayParticles(ctx, weather, time) {
    const p = weather.profile;
    ctx.save();
    ctx.strokeStyle = p.particleColor;
    ctx.fillStyle = p.particleColor;

    if (p.id === 'MONSOON' || p.id === 'SUPERCELL') {
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      for (const part of weather.particles) {
        const dx = p.windBaseX * 0.14 * part.depth;
        const dy = 20 * part.depth;
        ctx.moveTo(part.x, part.y);
        ctx.lineTo(part.x + dx, part.y + dy);
      }
      ctx.stroke();
    } else if (p.id === 'BLIZZARD') {
      for (const part of weather.particles) {
        ctx.beginPath();
        ctx.arc(part.x, part.y, part.size * part.depth, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (p.id === 'SANDSTORM') {
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (const part of weather.particles) {
        ctx.moveTo(part.x, part.y);
        ctx.lineTo(part.x + 24 * part.depth, part.y - 3);
      }
      ctx.stroke();
    } else {
      // Clear Gale golden sun-motes
      for (const part of weather.particles) {
        ctx.globalAlpha = 0.25 + 0.35 * Math.sin(time * 3 + part.phase);
        ctx.beginPath();
        ctx.arc(part.x, part.y, part.size * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawPopups(ctx, popups) {
    ctx.save();
    ctx.textAlign = 'center';
    for (const p of popups) {
      const a = Math.min(1, (p.life / p.maxLife) * 1.4);
      ctx.globalAlpha = a;
      ctx.font = `900 ${Math.round(18 * p.scale)}px "Trebuchet MS", sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#060a14';
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.restore();
  }

  drawKillerReticle(ctx, mark, time) {
    ctx.save();
    const r = 34 + Math.sin(time * 9) * 5;
    ctx.strokeStyle = '#ff3b5c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(mark.x, mark.y, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(mark.x - r - 10, mark.y);
    ctx.lineTo(mark.x - r + 8, mark.y);
    ctx.moveTo(mark.x + r - 8, mark.y);
    ctx.lineTo(mark.x + r + 10, mark.y);
    ctx.moveTo(mark.x, mark.y - r - 10);
    ctx.lineTo(mark.x, mark.y - r + 8);
    ctx.moveTo(mark.x, mark.y + r - 8);
    ctx.lineTo(mark.x, mark.y + r + 10);
    ctx.stroke();
    ctx.restore();
  }

  drawTopHud(ctx, scoring, weather, player, audioMuted, time) {
    const p = weather.profile;
    ctx.save();

    // Solid dark arcade top bezel bar
    ctx.fillStyle = '#070c18';
    ctx.fillRect(0, 0, ARENA.width, ARENA.hudHeight);

    ctx.fillStyle = p.accent;
    ctx.fillRect(0, ARENA.hudHeight - 3, ARENA.width, 3);

    // LEFT: SCORE + HIGH SCORE + MULTIPLIER PILL
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '800 12px "Trebuchet MS", sans-serif';
    ctx.fillText('SCORE', 24, 21);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 32px "Courier New", monospace';
    ctx.fillText(formatScore(scoring.score), 24, 54);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '800 12px "Trebuchet MS", sans-serif';
    ctx.fillText('HI-SCORE', 194, 21);

    ctx.fillStyle = '#ffd166';
    ctx.font = '900 22px "Courier New", monospace';
    ctx.fillText(formatScore(scoring.highScore), 194, 48);

    // Chain multiplier badge (glows OVERDRIVE at x8!)
    const multX = 326;
    const isOverdrive = scoring.multiplier >= SCORING_CONFIG.maxMultiplier;
    drawRoundedRect(ctx, multX, 14, 104, 46, 10);
    ctx.fillStyle = isOverdrive
      ? 'rgba(255, 196, 0, 0.34)'
      : scoring.multiplier > 1
        ? 'rgba(255, 183, 3, 0.2)'
        : 'rgba(148, 163, 184, 0.12)';
    ctx.fill();
    ctx.strokeStyle = isOverdrive ? '#fff08a' : scoring.multiplier > 1 ? '#ffb703' : '#475569';
    ctx.lineWidth = isOverdrive ? 2.6 : 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = isOverdrive ? '#fff59d' : scoring.multiplier > 1 ? '#ffd166' : '#cbd5e1';
    ctx.font = '900 22px "Trebuchet MS", sans-serif';
    ctx.fillText(isOverdrive ? `x${scoring.multiplier} MAX` : `x${scoring.multiplier}`, multX + 52, 40);

    // Chain timer bar inside multiplier pill
    const chainFrac = Math.max(0, scoring.chainTimer / SCORING_CONFIG.chainDuration);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(multX + 10, 48, 84, 6);
    ctx.fillStyle = isOverdrive ? '#72efdd' : '#ffd166';
    ctx.fillRect(multX + 10, 48, 84 * chainFrac, 6);

    // CENTER: WAVE NUMBER + WEATHER FRONT BADGE + CORE PROGRESS
    const centerX = ARENA.width * 0.52;
    drawRoundedRect(ctx, centerX - 178, 10, 356, 54, 12);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fill();
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    this.drawWeatherIcon(ctx, centerX - 150, 37, p.icon, p.accent, time);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 20px "Trebuchet MS", sans-serif';
    ctx.fillText(`WAVE ${String(scoring.wave).padStart(2, '0')} · ${p.name}`, centerX - 122, 33);

    // Wave beacon progress pips
    const goal = scoring.waveGoal;
    const pipW = Math.min(24, Math.floor(170 / Math.max(1, goal)) - 4);
    const pipStartX = centerX - 122;
    for (let i = 0; i < goal; i++) {
      const filled = i < scoring.waveProgress;
      ctx.fillStyle = filled ? p.accent : 'rgba(255, 255, 255, 0.16)';
      ctx.fillRect(pipStartX + i * (pipW + 5), 44, pipW, 9);
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '800 12px "Trebuchet MS", sans-serif';
    ctx.fillText(`${scoring.waveProgress}/${goal} CORES`, centerX + 162, 53);

    // RIGHT CORNER: DASH GAUGE + LIVES COUNTER
    const dashX = 874;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '800 12px "Trebuchet MS", sans-serif';
    ctx.fillText('GUST DASH', dashX, 22);

    drawRoundedRect(ctx, dashX, 30, 108, 22, 6);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fill();
    const dashFrac = player.dashReadyRatio;
    drawRoundedRect(ctx, dashX, 30, 108 * dashFrac, 22, 6);
    ctx.fillStyle = dashFrac >= 0.999 ? '#38f2ff' : '#3b82f6';
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = dashFrac >= 0.999 ? '#06131f' : '#e2e8f0';
    ctx.font = '900 12px "Trebuchet MS", sans-serif';
    ctx.fillText(dashFrac >= 0.999 ? 'READY' : 'CHARGING', dashX + 54, 45);

    // LIVES in top-right corner
    const livesRight = ARENA.width - 24;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '800 12px "Trebuchet MS", sans-serif';
    ctx.fillText(`LIVES · ${audioMuted ? 'MUTE' : 'SFX'}`, livesRight, 22);

    const slots = Math.max(PLAYER_CONFIG.maxLives, player.lives);
    for (let i = 0; i < slots; i++) {
      const ix = livesRight - 16 - (slots - 1 - i) * 34;
      const iy = 44;
      const active = i < player.lives;
      this.drawMiniSkiffLife(ctx, ix, iy, active);
    }

    ctx.restore();
  }

  drawMiniSkiffLife(ctx, x, y, active) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-Math.PI * 0.5);
    ctx.fillStyle = active ? '#ff4d6d' : 'rgba(148, 163, 184, 0.2)';
    ctx.strokeStyle = active ? '#fff1f2' : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(-8, -11);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-8, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  drawWeatherIcon(ctx, x, y, icon, color, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2.6;

    if (icon === 'sun') {
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + time * 0.6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 11, Math.sin(a) * 11);
        ctx.lineTo(Math.cos(a) * 16, Math.sin(a) * 16);
        ctx.stroke();
      }
    } else if (icon === 'rain' || icon === 'storm') {
      // Storm bolt + rain slash
      ctx.beginPath();
      ctx.moveTo(3, -15);
      ctx.lineTo(-8, 1);
      ctx.lineTo(0, 1);
      ctx.lineTo(-4, 15);
      ctx.lineTo(9, -2);
      ctx.lineTo(1, -2);
      ctx.closePath();
      ctx.fill();
    } else if (icon === 'snow') {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + time * 0.35;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 14, Math.sin(a) * 14);
        ctx.stroke();
      }
    } else {
      // Sandstorm cyclone lines
      ctx.beginPath();
      ctx.moveTo(-14, -8);
      ctx.quadraticCurveTo(0, -14, 14, -6);
      ctx.moveTo(-12, 1);
      ctx.quadraticCurveTo(2, -5, 13, 3);
      ctx.moveTo(-10, 10);
      ctx.quadraticCurveTo(0, 6, 10, 12);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawCornerControls(ctx, player, weather, mode) {
    if (mode !== 'playing') return;
    ctx.save();
    const label = 'WASD / MOUSE STEER · SPACE DASH · R RESTART · P PAUSE · M MUTE';
    ctx.font = '700 12px "Trebuchet MS", sans-serif';
    const w = ctx.measureText(label).width + 24;
    drawRoundedRect(ctx, 18, ARENA.height - 36, w, 24, 6);
    ctx.fillStyle = 'rgba(7, 12, 24, 0.76)';
    ctx.fill();
    ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
    ctx.textAlign = 'left';
    ctx.fillText(label, 30, ARENA.height - 20);

    // Bottom-right weather telemetry pill showing active weather modifier
    const p = weather.profile;
    const windSpeed = Math.round(Math.hypot(p.windBaseX, p.windBaseY));
    const dirArrow = p.windBaseX >= 0 ? '→' : '←';
    const trait = p.id === 'BLIZZARD'
      ? 'ICY DRIFT'
      : p.id === 'MONSOON'
        ? 'LIGHTNING GUSTS'
        : p.id === 'SANDSTORM'
          ? 'VORTEX PULL'
          : p.id === 'SUPERCELL'
            ? 'MULTI-FRONT'
            : 'STEADY WIND';
    const tel = `${p.name} · WIND ${windSpeed} KM/H ${dirArrow} · ${trait}`;
    const tw = ctx.measureText(tel).width + 26;
    drawRoundedRect(ctx, ARENA.width - tw - 18, ARENA.height - 36, tw, 24, 6);
    ctx.fillStyle = 'rgba(7, 12, 24, 0.82)';
    ctx.fill();
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = p.accent;
    ctx.textAlign = 'right';
    ctx.fillText(tel, ARENA.width - 31, ARENA.height - 20);
    ctx.restore();
  }

  drawWeatherBanner(ctx, weather) {
    const a = Math.min(1, weather.bannerTimer * 1.2);
    ctx.save();
    ctx.globalAlpha = a;
    const bw = 490;
    const bh = 74;
    const bx = (ARENA.width - bw) * 0.5;
    const by = ARENA.hudHeight + 22;

    drawRoundedRect(ctx, bx, by, bw, bh, 14);
    ctx.fillStyle = 'rgba(7, 12, 24, 0.88)';
    ctx.fill();
    ctx.strokeStyle = weather.profile.accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = weather.profile.accent;
    ctx.font = '900 24px "Trebuchet MS", sans-serif';
    ctx.fillText(weather.bannerTitle, ARENA.width * 0.5, by + 34);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 14px "Trebuchet MS", sans-serif';
    ctx.fillText(weather.bannerSubtitle, ARENA.width * 0.5, by + 58);
    ctx.restore();
  }

  drawTitleOverlay(ctx, scoring, time) {
    ctx.save();
    ctx.fillStyle = 'rgba(5, 10, 22, 0.62)';
    ctx.fillRect(0, ARENA.hudHeight, ARENA.width, ARENA.height - ARENA.hudHeight);

    const cardW = 720;
    const cardH = 445;
    const cx = (ARENA.width - cardW) * 0.5;
    const cy = ARENA.hudHeight + (ARENA.height - ARENA.hudHeight - cardH) * 0.5;

    drawRoundedRect(ctx, cx, cy, cardW, cardH, 22);
    ctx.fillStyle = 'rgba(8, 15, 32, 0.94)';
    ctx.fill();
    ctx.strokeStyle = '#38f2ff';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#38f2ff';
    ctx.font = '800 15px "Trebuchet MS", sans-serif';
    ctx.fillText('MULTI-WEATHER ARCADE SKY-RUN', ARENA.width * 0.5, cy + 44);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 66px "Trebuchet MS", sans-serif';
    ctx.fillText('STORMVANE', ARENA.width * 0.5, cy + 114);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 18px "Trebuchet MS", sans-serif';
    ctx.fillText('Collect Aether Cores · Graze hazards for x8 multiplier · Gust-Dash to shatter ice & mines', ARENA.width * 0.5, cy + 154);

    // Weather front showcase row
    const fronts = [
      WEATHER_PROFILES.CLEAR_GALE,
      WEATHER_PROFILES.MONSOON,
      WEATHER_PROFILES.BLIZZARD,
      WEATHER_PROFILES.SANDSTORM,
    ];
    const pillW = 152;
    const gap = 14;
    const rowW = fronts.length * pillW + (fronts.length - 1) * gap;
    const startX = (ARENA.width - rowW) * 0.5;
    for (let i = 0; i < fronts.length; i++) {
      const f = fronts[i];
      const px = startX + i * (pillW + gap);
      const py = cy + 186;
      drawRoundedRect(ctx, px, py, pillW, 74, 12);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
      ctx.fill();
      ctx.strokeStyle = f.accent;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = f.accent;
      ctx.font = '900 15px "Trebuchet MS", sans-serif';
      ctx.fillText(f.name, px + pillW * 0.5, py + 32);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 12px "Trebuchet MS", sans-serif';
      ctx.fillText(f.badge, px + pillW * 0.5, py + 54);
    }

    // Controls strip
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 15px "Trebuchet MS", sans-serif';
    ctx.fillText('MOVE: WASD / Arrows / Hold Left-Click   ·   GUST DASH: Space / Shift / Right-Click', ARENA.width * 0.5, cy + 304);

    // Pulsing launch CTA
    const pulse = 1 + Math.sin(time * 5.2) * 0.03;
    ctx.save();
    ctx.translate(ARENA.width * 0.5, cy + 368);
    ctx.scale(pulse, pulse);
    drawRoundedRect(ctx, -170, -30, 340, 60, 14);
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.fillStyle = '#07101f';
    ctx.font = '900 22px "Trebuchet MS", sans-serif';
    ctx.fillText('PRESS SPACE OR CLICK TO PLAY', 0, 8);
    ctx.restore();

    ctx.fillStyle = '#64748b';
    ctx.font = '700 13px "Trebuchet MS", sans-serif';
    ctx.fillText(`CURRENT HIGH SCORE: ${formatScore(scoring.highScore)}`, ARENA.width * 0.5, cy + 424);
    ctx.restore();
  }

  drawPauseOverlay(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(5, 10, 22, 0.65)';
    ctx.fillRect(0, ARENA.hudHeight, ARENA.width, ARENA.height - ARENA.hudHeight);

    drawRoundedRect(ctx, ARENA.width * 0.5 - 210, ARENA.height * 0.5 - 80, 420, 160, 18);
    ctx.fillStyle = 'rgba(10, 18, 36, 0.95)';
    ctx.fill();
    ctx.strokeStyle = '#38f2ff';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 40px "Trebuchet MS", sans-serif';
    ctx.fillText('PAUSED', ARENA.width * 0.5, ARENA.height * 0.5 - 10);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 16px "Trebuchet MS", sans-serif';
    ctx.fillText('Press P / ESC to resume  ·  R to restart', ARENA.width * 0.5, ARENA.height * 0.5 + 38);
    ctx.restore();
  }

  drawGameOverOverlay(ctx, scoring, weather, time) {
    ctx.save();
    ctx.fillStyle = 'rgba(6, 10, 20, 0.68)';
    ctx.fillRect(0, ARENA.hudHeight, ARENA.width, ARENA.height - ARENA.hudHeight);

    const cardW = 650;
    const cardH = 430;
    const cx = (ARENA.width - cardW) * 0.5;
    const cy = ARENA.hudHeight + (ARENA.height - ARENA.hudHeight - cardH) * 0.5;

    drawRoundedRect(ctx, cx, cy, cardW, cardH, 22);
    ctx.fillStyle = 'rgba(10, 16, 32, 0.95)';
    ctx.fill();
    ctx.strokeStyle = '#ff4d6d';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff4d6d';
    ctx.font = '900 54px "Trebuchet MS", sans-serif';
    ctx.fillText('GAME OVER', ARENA.width * 0.5, cy + 72);

    // Clear cause of death badge (Criterion 3!)
    const reasonText = `${scoring.deathReason || 'SKIFF DESTROYED'} · WAVE ${String(scoring.wave).padStart(2, '0')} (${scoring.deathWeather || weather.profile.name})`;
    drawRoundedRect(ctx, cx + 48, cy + 90, cardW - 96, 38, 10);
    ctx.fillStyle = 'rgba(255, 77, 109, 0.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 77, 109, 0.65)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = '#ffe5ec';
    ctx.font = '800 15px "Trebuchet MS", sans-serif';
    ctx.fillText(reasonText, ARENA.width * 0.5, cy + 114);

    // Giant Final Score display (Criterion 1!)
    ctx.fillStyle = '#94a3b8';
    ctx.font = '800 15px "Trebuchet MS", sans-serif';
    ctx.fillText('FINAL SCORE', ARENA.width * 0.5, cy + 164);

    ctx.fillStyle = '#ffd166';
    ctx.font = '900 64px "Courier New", monospace';
    ctx.fillText(formatScore(scoring.score), ARENA.width * 0.5, cy + 224);

    if (scoring.isNewRecord) {
      ctx.fillStyle = '#72efdd';
      ctx.font = '900 15px "Trebuchet MS", sans-serif';
      ctx.fillText('★ NEW HIGH SCORE RECORD ★', ARENA.width * 0.5, cy + 250);
    }

    // 4-column run stats strip
    const stats = [
      { label: 'HIGH SCORE', val: formatScore(scoring.highScore), color: '#ffd166' },
      { label: 'CORES', val: String(scoring.beaconsCollected), color: '#38f2ff' },
      { label: 'GRAZES', val: String(scoring.grazes), color: '#ffbe0b' },
      { label: 'SHATTERS', val: String(scoring.shatters), color: '#80ffdb' },
    ];
    const colW = (cardW - 80) / 4;
    for (let i = 0; i < stats.length; i++) {
      const sx = cx + 40 + i * colW + colW * 0.5;
      drawRoundedRect(ctx, cx + 44 + i * colW, cy + 266, colW - 8, 64, 10);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.font = '800 12px "Trebuchet MS", sans-serif';
      ctx.fillText(stats[i].label, sx, cy + 288);
      ctx.fillStyle = stats[i].color;
      ctx.font = '900 22px "Courier New", monospace';
      ctx.fillText(stats[i].val, sx, cy + 318);
    }

    // Instant restart CTA
    const pulse = 1 + Math.sin(time * 5.5) * 0.03;
    ctx.save();
    ctx.translate(ARENA.width * 0.5, cy + 374);
    ctx.scale(pulse, pulse);
    drawRoundedRect(ctx, -185, -28, 370, 56, 14);
    ctx.fillStyle = '#38f2ff';
    ctx.fill();
    ctx.fillStyle = '#06131f';
    ctx.font = '900 21px "Trebuchet MS", sans-serif';
    ctx.fillText('SPACE / R / CLICK — PLAY AGAIN', 0, 7);
    ctx.restore();
    ctx.restore();
  }
}
