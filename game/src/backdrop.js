// Illustrated parallax weather worlds: stormy seas, glacial peaks, desert mesas, and puffy rim-lit clouds.

import { ARENA } from './config.js';

function drawPuffyCloud(ctx, x, y, scale, fillMain, fillShadow, rimColor) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Soft underside shadow lobes
  ctx.fillStyle = fillShadow;
  ctx.beginPath();
  ctx.arc(-44, 10, 26, 0, Math.PI * 2);
  ctx.arc(-8, 14, 34, 0, Math.PI * 2);
  ctx.arc(34, 12, 28, 0, Math.PI * 2);
  ctx.arc(62, 16, 20, 0, Math.PI * 2);
  ctx.fill();

  // Main cloud body lobes
  ctx.fillStyle = fillMain;
  ctx.beginPath();
  ctx.arc(-48, 2, 24, 0, Math.PI * 2);
  ctx.arc(-18, -10, 32, 0, Math.PI * 2);
  ctx.arc(18, -8, 30, 0, Math.PI * 2);
  ctx.arc(50, 4, 22, 0, Math.PI * 2);
  ctx.fill();

  // Rim highlight along upper crest
  if (rimColor) {
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(-18, -10, 30, Math.PI * 1.12, Math.PI * 1.82);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(18, -8, 28, Math.PI * 1.18, Math.PI * 1.88);
    ctx.stroke();
  }
  ctx.restore();
}

export class WeatherBackdropRenderer {
  draw(ctx, weather, time) {
    const p = weather.profile;
    const playTop = ARENA.hudHeight;
    const playH = ARENA.height - playTop;

    // 1. Rich multi-stop atmospheric gradient
    const grad = ctx.createLinearGradient(0, playTop, 0, ARENA.height);
    grad.addColorStop(0, p.skyTop);
    grad.addColorStop(0.52, p.skyMid);
    grad.addColorStop(1, p.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, playTop, ARENA.width, playH);

    // 2. Signature terrain / sky world rendered far below in atmospheric depth haze
    if (p.id === 'CLEAR_GALE') {
      this.drawClearGaleWorld(ctx, time);
    } else if (p.id === 'MONSOON') {
      this.drawMonsoonOceanWorld(ctx, time);
    } else if (p.id === 'BLIZZARD') {
      this.drawBlizzardGlacierWorld(ctx, time);
    } else if (p.id === 'SANDSTORM') {
      this.drawSandstormCanyonWorld(ctx, time);
    } else {
      this.drawSupercellWorld(ctx, time);
    }

    // 3. Subtle high-altitude navigation grid (keeps spatial distance readable)
    ctx.save();
    ctx.strokeStyle = p.gridColor;
    ctx.lineWidth = 1;
    const step = 80;
    for (let x = step; x < ARENA.width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, playTop);
      ctx.lineTo(x, ARENA.height);
      ctx.stroke();
    }
    for (let y = playTop + step; y < ARENA.height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(ARENA.width, y);
      ctx.stroke();
    }
    ctx.restore();

    // 4. Layered illustrated puffy clouds (no flat ellipses)
    this.drawCloudLayer(ctx, weather);

    // 5. Sweeping wind stream ribbons
    ctx.save();
    ctx.strokeStyle = p.accentSoft;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (const r of weather.ribbons) {
      ctx.beginPath();
      ctx.moveTo(r.x, r.y);
      ctx.quadraticCurveTo(
        r.x + r.length * 0.5,
        r.y + Math.sin(r.phase + time) * 14,
        r.x + r.length,
        r.y,
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  drawClearGaleWorld(ctx, time) {
    // Diagonal sunlit god-rays
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const bx = 140 + i * 290 + Math.sin(time * 0.35 + i) * 28;
      const beam = ctx.createLinearGradient(bx, ARENA.hudHeight, bx + 180, ARENA.height);
      beam.addColorStop(0, 'rgba(255, 236, 179, 0.16)');
      beam.addColorStop(1, 'rgba(255, 236, 179, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(bx, ARENA.hudHeight);
      ctx.lineTo(bx + 115, ARENA.hudHeight);
      ctx.lineTo(bx + 300, ARENA.height);
      ctx.lineTo(bx + 145, ARENA.height);
      ctx.closePath();
      ctx.fill();
    }

    // Distant archipelago islands far below
    const islands = [
      { x: 240, y: 540, rx: 145, ry: 48 },
      { x: 890, y: 310, rx: 170, ry: 56 },
      { x: 640, y: 635, rx: 120, ry: 38 },
    ];
    for (const isl of islands) {
      ctx.fillStyle = 'rgba(13, 62, 86, 0.45)';
      ctx.beginPath();
      ctx.ellipse(isl.x, isl.y + 8, isl.rx, isl.ry, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(34, 118, 122, 0.34)';
      ctx.beginPath();
      ctx.ellipse(isl.x - 10, isl.y, isl.rx * 0.78, isl.ry * 0.68, -0.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawMonsoonOceanWorld(ctx, time) {
    ctx.save();
    // Deep stormy ocean wave swells scrolling beneath the skiff
    for (let row = 0; row < 7; row++) {
      const baseY = ARENA.hudHeight + 75 + row * 96;
      const shift = (time * (32 + row * 6)) % 240;
      ctx.strokeStyle = row % 2 === 0 ? 'rgba(56, 242, 255, 0.09)' : 'rgba(125, 211, 252, 0.07)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let x = -240; x <= ARENA.width + 240; x += 120) {
        const sx = x - shift;
        ctx.moveTo(sx, baseY);
        ctx.quadraticCurveTo(sx + 60, baseY - 18, sx + 120, baseY);
      }
      ctx.stroke();
    }

    // Storm sea-stacks / coastal spire silhouettes in deep indigo mist
    const rocks = [
      [120, 620, 170, 520, 235, 635],
      [960, 595, 1030, 470, 1110, 610],
      [560, 225, 625, 145, 695, 240],
    ];
    for (const [x1, y1, mx, my, x2, y2] of rocks) {
      ctx.fillStyle = 'rgba(7, 18, 42, 0.56)';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(mx, my);
      ctx.lineTo(x2, y2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 242, 255, 0.16)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Subtle rain splash ripples on ocean surface far below
    ctx.strokeStyle = 'rgba(148, 226, 255, 0.14)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 9; i++) {
      const rx = ((i * 173 + 85) % (ARENA.width - 120)) + 60;
      const ry = ARENA.hudHeight + ((i * 139 + 60) % (ARENA.height - ARENA.hudHeight - 90)) + 45;
      const phase = (time * 1.3 + i * 0.41) % 1;
      ctx.globalAlpha = (1 - phase) * 0.4;
      ctx.beginPath();
      ctx.ellipse(rx, ry, 8 + phase * 26, 4 + phase * 11, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawBlizzardGlacierWorld(ctx, time) {
    ctx.save();
    // Vivid shimmering Arctic Aurora curtains across upper sky
    for (let band = 0; band < 3; band++) {
      const baseY = ARENA.hudHeight + 95 + band * 70;
      const aurora = ctx.createLinearGradient(0, baseY - 65, 0, baseY + 85);
      aurora.addColorStop(0, 'rgba(114, 239, 221, 0)');
      aurora.addColorStop(
        0.48,
        band === 0
          ? 'rgba(72, 247, 210, 0.22)'
          : band === 1
            ? 'rgba(94, 242, 255, 0.16)'
            : 'rgba(129, 140, 248, 0.14)',
      );
      aurora.addColorStop(1, 'rgba(114, 239, 221, 0)');
      ctx.fillStyle = aurora;
      ctx.beginPath();
      ctx.moveTo(0, baseY + 65);
      for (let x = 0; x <= ARENA.width; x += 60) {
        const wave = Math.sin(x * 0.0055 + time * 0.9 + band * 1.9) * 32;
        ctx.lineTo(x, baseY + wave - 36);
      }
      ctx.lineTo(ARENA.width, baseY + 85);
      ctx.closePath();
      ctx.fill();
    }

    // Jagged snow-capped glacial ridges & frozen ice floes below
    const peaks = [
      { x: 185, y: 690, w: 220, h: 165 },
      { x: 470, y: 720, w: 260, h: 150 },
      { x: 820, y: 700, w: 250, h: 175 },
      { x: 1090, y: 680, w: 200, h: 155 },
    ];
    for (const pk of peaks) {
      // Shaded ice face
      ctx.fillStyle = 'rgba(12, 32, 62, 0.56)';
      ctx.beginPath();
      ctx.moveTo(pk.x - pk.w * 0.5, pk.y + 60);
      ctx.lineTo(pk.x, pk.y - pk.h);
      ctx.lineTo(pk.x + pk.w * 0.5, pk.y + 60);
      ctx.closePath();
      ctx.fill();

      // Sunlit glacial snow ridge on right slope
      ctx.fillStyle = 'rgba(165, 234, 255, 0.15)';
      ctx.beginPath();
      ctx.moveTo(pk.x, pk.y - pk.h);
      ctx.lineTo(pk.x + pk.w * 0.14, pk.y - pk.h * 0.35);
      ctx.lineTo(pk.x + pk.w * 0.34, pk.y + 10);
      ctx.lineTo(pk.x + pk.w * 0.5, pk.y + 60);
      ctx.closePath();
      ctx.fill();
    }

    // Crisp icy frost corner vignette
    const vig = ctx.createRadialGradient(
      ARENA.width * 0.5,
      ARENA.height * 0.54,
      ARENA.width * 0.32,
      ARENA.width * 0.5,
      ARENA.height * 0.54,
      ARENA.width * 0.66,
    );
    vig.addColorStop(0, 'rgba(180, 238, 255, 0)');
    vig.addColorStop(1, 'rgba(170, 232, 255, 0.28)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, ARENA.hudHeight, ARENA.width, ARENA.height - ARENA.hudHeight);
    ctx.restore();
  }

  drawSandstormCanyonWorld(ctx, time) {
    ctx.save();
    // Blazing amber horizon dust glow
    const haze = ctx.createLinearGradient(0, ARENA.height - 270, 0, ARENA.height);
    haze.addColorStop(0, 'rgba(255, 149, 0, 0)');
    haze.addColorStop(1, 'rgba(255, 138, 0, 0.32)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, ARENA.height - 270, ARENA.width, 270);

    // Sweeping wind-carved desert dunes far below
    for (let d = 0; d < 3; d++) {
      const yBase = ARENA.height - 45 - d * 78;
      ctx.fillStyle = d === 0
        ? 'rgba(92, 38, 12, 0.45)'
        : d === 1
          ? 'rgba(128, 54, 16, 0.28)'
          : 'rgba(166, 74, 22, 0.18)';
      ctx.beginPath();
      ctx.moveTo(0, ARENA.height);
      for (let x = 0; x <= ARENA.width; x += 60) {
        const crest = Math.sin(x * 0.0042 + d * 1.7 + time * 0.14) * 34;
        ctx.lineTo(x, yBase + crest);
      }
      ctx.lineTo(ARENA.width, ARENA.height);
      ctx.closePath();
      ctx.fill();
    }

    // Terraced canyon mesa silhouettes
    const mesas = [
      { x: 110, y: 310, w: 170, h: 48 },
      { x: 865, y: 265, w: 205, h: 54 },
    ];
    for (const m of mesas) {
      ctx.fillStyle = 'rgba(54, 20, 8, 0.5)';
      ctx.beginPath();
      ctx.moveTo(m.x, m.y + m.h);
      ctx.lineTo(m.x + 28, m.y);
      ctx.lineTo(m.x + m.w - 28, m.y);
      ctx.lineTo(m.x + m.w, m.y + m.h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 183, 3, 0.2)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.restore();
  }

  drawSupercellWorld(ctx, time) {
    ctx.save();
    ctx.translate(ARENA.width * 0.5, ARENA.hudHeight + (ARENA.height - ARENA.hudHeight) * 0.5);
    ctx.rotate(time * 0.28);
    for (let ring = 0; ring < 4; ring++) {
      ctx.strokeStyle = ring % 2 === 0 ? 'rgba(247, 37, 133, 0.16)' : 'rgba(56, 242, 255, 0.13)';
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.arc(0, 0, 125 + ring * 102, ring * 1.2, ring * 1.2 + Math.PI * 1.38);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawCloudLayer(ctx, weather) {
    const id = weather.profile.id;
    let fillMain = 'rgba(255, 248, 228, 0.16)';
    let fillShadow = 'rgba(13, 52, 78, 0.22)';
    let rimColor = 'rgba(255, 224, 130, 0.24)';

    if (id === 'MONSOON') {
      fillMain = 'rgba(22, 54, 108, 0.44)';
      fillShadow = 'rgba(7, 16, 38, 0.52)';
      rimColor = 'rgba(56, 242, 255, 0.24)';
    } else if (id === 'BLIZZARD') {
      fillMain = 'rgba(186, 232, 255, 0.16)';
      fillShadow = 'rgba(15, 40, 74, 0.34)';
      rimColor = 'rgba(224, 247, 255, 0.26)';
    } else if (id === 'SANDSTORM') {
      fillMain = 'rgba(218, 126, 48, 0.18)';
      fillShadow = 'rgba(64, 24, 10, 0.38)';
      rimColor = 'rgba(255, 198, 92, 0.24)';
    } else if (id === 'SUPERCELL') {
      fillMain = 'rgba(74, 28, 120, 0.34)';
      fillShadow = 'rgba(20, 8, 42, 0.48)';
      rimColor = 'rgba(247, 37, 133, 0.28)';
    }

    for (const c of weather.clouds) {
      const scale = c.rx / 120;
      drawPuffyCloud(ctx, c.x, c.y, scale, fillMain, fillShadow, rimColor);
    }
  }
}
