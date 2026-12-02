// Original synthesized sound for RICOCHET RIOT.
//
// No audio files: every effect is built from WebAudio oscillators and a
// tiny noise buffer at runtime. The context is created lazily on the first
// user gesture (browsers block audio before that), and every call is a
// no-op while muted or before the context exists, so screenshot/staged
// runs stay silent.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  /** Call from a user gesture; safe to call repeatedly. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.22;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  /** One oscillator blip: type, start/end frequency, seconds, gain. */
  blip(type, f0, f1, seconds, gain = 1) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(1, f0), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + seconds);
    g.gain.setValueAtTime(0.5 * gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  /** Short filtered-noise burst (explosions, hits). */
  noise(seconds, gain = 1, cutoff = 1200) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.7 * gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t);
  }

  shoot() { this.blip('square', 720, 340, 0.08, 0.5); }
  /** Higher ping per bounce count, so a ricochet sounds like a climb. */
  bounce(n) { this.blip('sine', 520 + 160 * n, 980 + 160 * n, 0.09, 0.7); }
  pop(combo) { this.blip('triangle', 300 + 60 * combo, 640 + 60 * combo, 0.12, 0.8); }
  explode() { this.noise(0.28, 1, 900); this.blip('sawtooth', 180, 40, 0.3, 0.7); }
  hurt() { this.blip('sawtooth', 320, 55, 0.35, 1); this.noise(0.2, 0.7, 600); }
  power() { this.blip('sine', 440, 880, 0.14, 0.7); this.blip('sine', 660, 1320, 0.16, 0.6); }
  waveClear() {
    [523, 659, 784, 1047].forEach((f, i) => {
      window.setTimeout(() => this.blip('triangle', f, f, 0.16, 0.7), i * 90);
    });
  }
  gameOver() {
    [392, 311, 233, 175].forEach((f, i) => {
      window.setTimeout(() => this.blip('triangle', f, f * 0.94, 0.28, 0.8), i * 170);
    });
  }
}
