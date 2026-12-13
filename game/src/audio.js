// Every sound in Tideglass Cove is synthesised with WebAudio — no audio files.
// Water, birds, the cast whoosh, the bite sting, reel clicks and the catch
// jingle are all small recipes of oscillators and filtered noise.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.ambientStarted = false;
    this.lastReelClick = 0;
  }

  // Browsers require a user gesture before audio; main.js calls this on the
  // first key press or click. Screenshot scenes never start audio.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;
    this.master.connect(this.ctx.destination);
    this.startAmbient();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.85;
    return this.muted;
  }

  noiseBuffer(seconds = 1.5) {
    const rate = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, rate * seconds, rate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  // Looping water: brown-ish noise through a slowly breathing lowpass.
  startAmbient() {
    if (!this.ctx || this.ambientStarted) return;
    this.ambientStarted = true;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(3);
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.045;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 170;
    lfo.connect(lfoGain).connect(filter.frequency);
    const swell = this.ctx.createOscillator();
    swell.frequency.value = 0.07;
    const swellGain = this.ctx.createGain();
    swellGain.gain.value = 0.018;
    swell.connect(swellGain).connect(gain.gain);
    src.connect(filter).connect(gain).connect(this.master);
    src.start();
    lfo.start();
    swell.start();
  }

  tone({ freq = 440, end = null, type = 'sine', dur = 0.2, vol = 0.2, delay = 0 }) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise({ dur = 0.3, vol = 0.2, from = 1200, to = 300, type = 'bandpass', delay = 0, q = 0.9 }) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(Math.max(0.4, dur + 0.1));
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(30, to), t0 + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  // --- the game's vocabulary -------------------------------------------------
  castWhoosh(power) {
    this.noise({ dur: 0.38, vol: 0.1 + power * 0.16, from: 500, to: 2600, q: 1.6 });
  }

  plop(big = false) {
    this.tone({ freq: big ? 300 : 420, end: 90, type: 'sine', dur: 0.22, vol: 0.28 });
    this.noise({ dur: 0.18, vol: 0.12, from: 1800, to: 500 });
  }

  nibble() {
    this.tone({ freq: 880, end: 660, type: 'triangle', dur: 0.09, vol: 0.07 });
  }

  bite() {
    // The sting you react to: two bright notes, impossible to mistake.
    this.tone({ freq: 1180, type: 'triangle', dur: 0.12, vol: 0.24 });
    this.tone({ freq: 1560, type: 'triangle', dur: 0.2, vol: 0.26, delay: 0.09 });
    this.noise({ dur: 0.25, vol: 0.16, from: 2400, to: 700 });
  }

  hookSet() {
    this.noise({ dur: 0.16, vol: 0.22, from: 900, to: 2400, q: 2 });
    this.tone({ freq: 220, end: 440, type: 'triangle', dur: 0.16, vol: 0.18 });
  }

  miss() {
    this.tone({ freq: 520, end: 240, type: 'triangle', dur: 0.28, vol: 0.14 });
  }

  reelClick(tension) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastReelClick < 0.055) return;
    this.lastReelClick = now;
    this.noise({ dur: 0.03, vol: 0.05 + tension * 0.06, from: 3200, to: 2400, q: 3 });
  }

  lineCreak(tension) {
    this.tone({
      freq: 90 + tension * 130, end: 70 + tension * 110,
      type: 'sawtooth', dur: 0.14, vol: 0.015 + tension * 0.03,
    });
  }

  splash(size = 1) {
    this.noise({ dur: 0.32 * size, vol: 0.16 * size, from: 1600, to: 380, type: 'lowpass' });
    this.tone({ freq: 260, end: 80, dur: 0.2, vol: 0.1 * size });
  }

  snap() {
    this.noise({ dur: 0.09, vol: 0.34, from: 4200, to: 900, q: 1.2 });
    this.tone({ freq: 1400, end: 300, type: 'square', dur: 0.16, vol: 0.1 });
  }

  escape() {
    this.splash(0.8);
    this.tone({ freq: 660, end: 330, type: 'triangle', dur: 0.4, vol: 0.14, delay: 0.08 });
  }

  catchJingle(rarity) {
    const base = rarity >= 7 ? 784 : rarity >= 5 ? 659 : 523;
    const notes = [1, 1.25, 1.5, 2];
    notes.forEach((m, i) => {
      this.tone({ freq: base * m, type: 'triangle', dur: 0.34, vol: 0.2, delay: i * 0.1 });
      this.tone({ freq: base * m * 2, type: 'sine', dur: 0.22, vol: 0.06, delay: i * 0.1 });
    });
    if (rarity >= 5) {
      [2.5, 3].forEach((m, i) =>
        this.tone({ freq: base * m, type: 'triangle', dur: 0.4, vol: 0.16, delay: 0.42 + i * 0.12 }));
    }
  }

  coin() {
    this.tone({ freq: 1568, type: 'square', dur: 0.08, vol: 0.07 });
    this.tone({ freq: 2093, type: 'square', dur: 0.18, vol: 0.07, delay: 0.07 });
  }

  buy() {
    this.coin();
    this.tone({ freq: 1046, type: 'triangle', dur: 0.25, vol: 0.14, delay: 0.14 });
  }

  denied() {
    this.tone({ freq: 196, type: 'square', dur: 0.16, vol: 0.09 });
    this.tone({ freq: 185, type: 'square', dur: 0.22, vol: 0.09, delay: 0.13 });
  }

  bird() {
    const f = 2400 + Math.random() * 900;
    this.tone({ freq: f, end: f * 1.35, type: 'sine', dur: 0.12, vol: 0.045 });
    this.tone({ freq: f * 1.2, end: f * 0.9, type: 'sine', dur: 0.14, vol: 0.04, delay: 0.16 });
  }

  quotaFanfare() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) =>
      this.tone({ freq: f, type: 'triangle', dur: 0.36, vol: 0.18, delay: i * 0.13 }));
  }
}
