// Weather fronts, wind vector fields, gust corridors, and atmospheric particles.

import { ARENA } from './config.js';

export const WEATHER_PROFILES = Object.freeze({
  CLEAR_GALE: {
    id: 'CLEAR_GALE',
    name: 'CLEAR GALE',
    badge: 'SUNBURST',
    icon: 'sun',
    skyTop: '#0d3b66',
    skyMid: '#18648c',
    skyBottom: '#2d8da8',
    gridColor: 'rgba(255, 232, 163, 0.09)',
    accent: '#ffd166',
    accentSoft: 'rgba(255, 209, 102, 0.24)',
    threatPrimary: '#ff4d6d',
    threatGlow: '#ff8fa3',
    particleColor: 'rgba(255, 245, 205, 0.55)',
    windBaseX: 54,
    windBaseY: 12,
    gustAmplitude: 38,
    gustFreq: 0.55,
    dragScale: 1.0,
    particleCount: 46,
    description: 'Steady golden crosswinds',
  },
  MONSOON: {
    id: 'MONSOON',
    name: 'MONSOON',
    badge: 'THUNDERSTORM',
    icon: 'rain',
    skyTop: '#070f24',
    skyMid: '#0e1e42',
    skyBottom: '#16335e',
    gridColor: 'rgba(94, 234, 212, 0.08)',
    accent: '#38f2ff',
    accentSoft: 'rgba(56, 242, 255, 0.24)',
    threatPrimary: '#ffe14d',
    threatGlow: '#ff9f1c',
    particleColor: 'rgba(148, 226, 255, 0.58)',
    windBaseX: -88,
    windBaseY: 36,
    gustAmplitude: 64,
    gustFreq: 0.9,
    dragScale: 0.92,
    particleCount: 110,
    description: 'Driving rain & lightning gusts',
  },
  BLIZZARD: {
    id: 'BLIZZARD',
    name: 'BLIZZARD',
    badge: 'ARCTIC FRONT',
    icon: 'snow',
    skyTop: '#0b1830',
    skyMid: '#152e52',
    skyBottom: '#274d78',
    gridColor: 'rgba(186, 230, 253, 0.11)',
    accent: '#7df9ff',
    accentSoft: 'rgba(125, 249, 255, 0.25)',
    threatPrimary: '#ff5964',
    threatGlow: '#ff9e7d',
    particleColor: 'rgba(235, 248, 255, 0.85)',
    windBaseX: -66,
    windBaseY: 22,
    gustAmplitude: 52,
    gustFreq: 0.72,
    dragScale: 0.54,
    particleCount: 95,
    description: 'Icy low-friction drift & hail',
  },
  SANDSTORM: {
    id: 'SANDSTORM',
    name: 'SANDSTORM',
    badge: 'AMBER SQUALL',
    icon: 'sand',
    skyTop: '#241008',
    skyMid: '#471e0d',
    skyBottom: '#6e3214',
    gridColor: 'rgba(255, 190, 110, 0.1)',
    accent: '#ffb703',
    accentSoft: 'rgba(255, 183, 3, 0.26)',
    threatPrimary: '#ff3b30',
    threatGlow: '#ff9500',
    particleColor: 'rgba(255, 206, 138, 0.62)',
    windBaseX: 112,
    windBaseY: -18,
    gustAmplitude: 74,
    gustFreq: 1.05,
    dragScale: 0.88,
    particleCount: 105,
    description: 'Blazing amber gale & dust vortices',
  },
  SUPERCELL: {
    id: 'SUPERCELL',
    name: 'SUPERCELL',
    badge: 'APEX FRONT',
    icon: 'storm',
    skyTop: '#140826',
    skyMid: '#241145',
    skyBottom: '#39195e',
    gridColor: 'rgba(232, 121, 249, 0.1)',
    accent: '#f72585',
    accentSoft: 'rgba(247, 37, 133, 0.28)',
    threatPrimary: '#ffea00',
    threatGlow: '#ff4d6d',
    particleColor: 'rgba(240, 196, 255, 0.68)',
    windBaseX: -102,
    windBaseY: 28,
    gustAmplitude: 92,
    gustFreq: 1.25,
    dragScale: 0.78,
    particleCount: 120,
    description: 'Shifting multi-weather chaos',
  },
});

export class WeatherSystem {
  constructor() {
    this.profile = WEATHER_PROFILES.CLEAR_GALE;
    this.time = 0;
    this.flashAlpha = 0;
    this.bannerTimer = 0;
    this.bannerTitle = '';
    this.bannerSubtitle = '';
    this.gustCorridor = null;
    this.particles = [];
    this.ribbons = [];
    this.clouds = [];
    this.setWeather('CLEAR_GALE', 'WAVE 01 · CLEAR GALE', 'Sunburst Crosswinds · Mines & Turbines', false);
  }

  setWeather(weatherId, bannerTitle, bannerSubtitle, announce = true) {
    const next = WEATHER_PROFILES[weatherId] ?? WEATHER_PROFILES.CLEAR_GALE;
    this.profile = next;
    this.bannerTitle = bannerTitle;
    this.bannerSubtitle = bannerSubtitle;
    this.bannerTimer = announce ? 2.8 : 0;
    this.flashAlpha = weatherId === 'MONSOON' || weatherId === 'SUPERCELL' ? 0.22 : 0.12;
    this.rebuildAtmosphere();
    this.spawnGustCorridor();
  }

  rebuildAtmosphere() {
    this.particles = [];
    const count = this.profile.particleCount;
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: Math.random() * ARENA.width,
        y: ARENA.hudHeight + Math.random() * (ARENA.height - ARENA.hudHeight),
        depth: 0.55 + Math.random() * 0.95,
        size: 1.6 + Math.random() * 3.4,
        phase: Math.random() * Math.PI * 2,
      });
    }

    this.ribbons = [];
    for (let i = 0; i < 8; i++) {
      this.ribbons.push({
        x: Math.random() * ARENA.width,
        y: ARENA.hudHeight + 45 + Math.random() * (ARENA.height - ARENA.hudHeight - 90),
        length: 110 + Math.random() * 140,
        speed: 190 + Math.random() * 160,
        phase: Math.random() * Math.PI * 2,
      });
    }

    this.clouds = [];
    for (let i = 0; i < 6; i++) {
      this.clouds.push({
        x: (i / 6) * ARENA.width + Math.random() * 140,
        y: ARENA.hudHeight + 70 + Math.random() * (ARENA.height - ARENA.hudHeight - 140),
        rx: 95 + Math.random() * 115,
        ry: 34 + Math.random() * 44,
        speed: 18 + Math.random() * 24,
      });
    }
  }

  spawnGustCorridor() {
    if (this.profile.id === 'MONSOON' || this.profile.id === 'SANDSTORM' || this.profile.id === 'SUPERCELL') {
      const y = ARENA.hudHeight + 135 + Math.random() * (ARENA.height - ARENA.hudHeight - 270);
      const dir = this.profile.windBaseX >= 0 ? 1 : -1;
      this.gustCorridor = {
        y,
        halfHeight: 62,
        dir,
        force: 225,
        timer: 6.5,
        maxTimer: 6.5,
      };
    } else {
      this.gustCorridor = null;
    }
  }

  triggerLightningFlash(intensity = 0.11) {
    this.flashAlpha = Math.max(this.flashAlpha, Math.min(0.11, intensity));
  }

  getWindAt(x, y) {
    const p = this.profile;
    const waveMod = Math.sin(this.time * p.gustFreq + y * 0.004) * p.gustAmplitude;
    let wx = p.windBaseX + waveMod;
    let wy = p.windBaseY + Math.cos(this.time * p.gustFreq * 0.8 + x * 0.003) * (p.gustAmplitude * 0.35);

    if (this.gustCorridor && Math.abs(y - this.gustCorridor.y) < this.gustCorridor.halfHeight) {
      const falloff = 1 - Math.abs(y - this.gustCorridor.y) / this.gustCorridor.halfHeight;
      wx += this.gustCorridor.dir * this.gustCorridor.force * (0.45 + 0.55 * falloff);
    }

    return { x: wx, y: wy };
  }

  update(dt) {
    this.time += dt;
    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.4);
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    }

    if (this.gustCorridor) {
      this.gustCorridor.timer -= dt;
      if (this.gustCorridor.timer <= 0) {
        this.spawnGustCorridor();
      }
    }

    const p = this.profile;
    const playTop = ARENA.hudHeight;
    const playH = ARENA.height - playTop;

    for (const part of this.particles) {
      if (p.id === 'MONSOON' || p.id === 'SUPERCELL') {
        part.x += (p.windBaseX * 4.2) * part.depth * dt;
        part.y += 690 * part.depth * dt;
      } else if (p.id === 'BLIZZARD') {
        part.x += (p.windBaseX * 3.1 + Math.sin(this.time * 2.5 + part.phase) * 75) * part.depth * dt;
        part.y += (185 + Math.cos(this.time * 1.7 + part.phase) * 35) * part.depth * dt;
      } else if (p.id === 'SANDSTORM') {
        part.x += (p.windBaseX * 4.8) * part.depth * dt;
        part.y += Math.sin(this.time * 3.2 + part.phase) * 48 * part.depth * dt;
      } else {
        part.x += (p.windBaseX * 2.2) * part.depth * dt;
        part.y += Math.sin(this.time * 1.4 + part.phase) * 24 * part.depth * dt;
      }

      if (part.x < -30) part.x += ARENA.width + 60;
      if (part.x > ARENA.width + 30) part.x -= ARENA.width + 60;
      if (part.y < playTop - 20) part.y += playH + 40;
      if (part.y > ARENA.height + 20) part.y = playTop - 10;
    }

    const dir = p.windBaseX >= 0 ? 1 : -1;
    for (const r of this.ribbons) {
      r.x += dir * r.speed * dt;
      r.phase += dt * 4;
      if (r.x > ARENA.width + r.length) {
        r.x = -r.length;
        r.y = playTop + 45 + Math.random() * (playH - 90);
      } else if (r.x < -r.length) {
        r.x = ARENA.width + r.length;
        r.y = playTop + 45 + Math.random() * (playH - 90);
      }
    }

    for (const c of this.clouds) {
      c.x += dir * c.speed * dt;
      if (c.x > ARENA.width + c.rx * 1.4) c.x = -c.rx * 1.4;
      if (c.x < -c.rx * 1.4) c.x = ARENA.width + c.rx * 1.4;
    }
  }
}
