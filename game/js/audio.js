// audio.js — tiny WebAudio bleeps. No files, no network: every sound is
// synthesized with oscillators. Muted until the player first interacts.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.thrustNode = null;
  }

  ensure() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  scanPing() { this.tone(880, 0.28, 'sine', 0.1, 440); this.tone(1320, 0.18, 'sine', 0.05, 660); }
  discovery() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, 0.22, 'triangle', 0.12), i * 90)); }
  dock() { this.tone(330, 0.15, 'square', 0.07); setTimeout(() => this.tone(495, 0.2, 'square', 0.07), 120); }
  alarm() { this.tone(220, 0.3, 'sawtooth', 0.08, 160); }
  click() { this.tone(660, 0.06, 'square', 0.05); }
  dayEnd() { [392, 523, 659].forEach((f, i) => setTimeout(() => this.tone(f, 0.25, 'triangle', 0.1), i * 130)); }
  thrustStart() {
    if (!this.ctx || this.muted || this.thrustNode) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.value = 55;
    g.gain.value = 0.03;
    o.connect(g).connect(this.ctx.destination);
    o.start();
    this.thrustNode = { o, g };
  }
  thrustStop() {
    if (!this.thrustNode) return;
    try { this.thrustNode.o.stop(); } catch (e) {}
    this.thrustNode = null;
  }
}
