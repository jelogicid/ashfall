// Procedural Web Audio API sound effects (zero external assets).

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx && typeof AudioContext !== 'undefined') {
      this.ctx = new AudioContext();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playTone(freq, endFreq, duration, type = 'triangle', gainVal = 0.12) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playShot(isSniper = false) {
    this.playTone(isSniper ? 780 : 520, 65, isSniper ? 0.22 : 0.14, 'sawtooth', 0.16);
  }

  playOverwatchSet() {
    this.playTone(440, 660, 0.12, 'sine', 0.1);
    setTimeout(() => this.playTone(660, 880, 0.14, 'sine', 0.1), 80);
  }

  playOverwatchTrigger() {
    this.playTone(880, 420, 0.1, 'square', 0.12);
    setTimeout(() => this.playShot(false), 70);
  }

  playHit() {
    this.playTone(210, 55, 0.15, 'square', 0.14);
  }

  playMiss() {
    this.playTone(320, 180, 0.09, 'sine', 0.06);
  }

  playStep() {
    this.playTone(130, 70, 0.05, 'triangle', 0.05);
  }

  playHeal() {
    this.playTone(392, 587, 0.18, 'sine', 0.1);
    setTimeout(() => this.playTone(587, 784, 0.22, 'sine', 0.1), 90);
  }

  playExplosion() {
    this.playTone(160, 32, 0.35, 'sawtooth', 0.22);
  }
}

export const sound = new SoundEngine();
