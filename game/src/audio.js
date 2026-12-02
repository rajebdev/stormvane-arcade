// Procedural Web Audio API arcade sound synthesizer (100% offline, zero external files).

export class ArcadeAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.masterGain = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.28;
      this.masterGain.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.28, this.ctx.currentTime, 0.02);
    }
    return this.muted;
  }

  playTone(freqStart, freqEnd, duration, type = 'triangle', volume = 0.25) {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playNoise(duration, filterFreq, q, volume = 0.22) {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(q, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  playBeacon(multiplier, riskZone) {
    const base = 440 + Math.min(multiplier, 8) * 58;
    this.playTone(base, base * 1.48, 0.14, 'triangle', 0.26);
    if (riskZone) {
      setTimeout(() => this.playTone(base * 1.5, base * 2.0, 0.16, 'sine', 0.24), 45);
    }
  }

  playGraze() {
    this.playTone(880, 1420, 0.065, 'sawtooth', 0.12);
  }

  playDash() {
    this.playNoise(0.16, 1650, 1.4, 0.26);
    this.playTone(320, 740, 0.13, 'sine', 0.18);
  }

  playShatter() {
    this.playNoise(0.18, 2400, 1.8, 0.3);
    this.playTone(620, 210, 0.16, 'square', 0.2);
  }

  playThunder() {
    this.playNoise(0.36, 360, 0.7, 0.34);
    this.playTone(145, 42, 0.32, 'sawtooth', 0.22);
  }

  playHit() {
    this.playNoise(0.26, 480, 0.9, 0.38);
    this.playTone(190, 52, 0.26, 'sawtooth', 0.32);
  }

  playWaveClear() {
    this.playTone(440, 554, 0.12, 'triangle', 0.22);
    setTimeout(() => this.playTone(554, 659, 0.14, 'triangle', 0.22), 95);
    setTimeout(() => this.playTone(659, 880, 0.24, 'triangle', 0.26), 190);
  }

  playGameOver() {
    this.playTone(340, 260, 0.18, 'sawtooth', 0.24);
    setTimeout(() => this.playTone(255, 175, 0.22, 'sawtooth', 0.24), 160);
    setTimeout(() => this.playTone(170, 92, 0.36, 'sawtooth', 0.28), 340);
  }
}
