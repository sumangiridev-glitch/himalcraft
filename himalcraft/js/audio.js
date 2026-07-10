// Original generative soundtrack: a gentle pentatonic bansuri-style lead over a
// tanpura-like drone, with soft madal-style percussion. All synthesized live.
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.musicOn = true;
  }

  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const ctx = this.ctx = new (window.AudioContext || window.webkitAudioContext)();

    this.master = ctx.createGain(); this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);
    this.musicBus = ctx.createGain(); this.musicBus.gain.value = 0.35;
    this.musicBus.connect(this.master);
    this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = 0.55;
    this.sfxBus.connect(this.master);

    this.delay = ctx.createDelay(1); this.delay.delayTime.value = 0.34;
    const fb = ctx.createGain(); fb.gain.value = 0.35;
    this.delay.connect(fb); fb.connect(this.delay);
    const wet = ctx.createGain(); wet.gain.value = 0.25;
    this.delay.connect(wet); wet.connect(this.musicBus);

    const len = ctx.sampleRate;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    this.startDrone();
    this.step_ = 0;
    this.melIdx = 3;
    this.beat = 60 / 72 / 2; // eighth notes at 72 bpm
    this.nextT = ctx.currentTime + 0.1;
    setInterval(() => this.schedule(), 90);
  }

  startDrone() {
    const ctx = this.ctx;
    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0.05;
    this.droneGain.connect(this.musicBus);
    [[110, 0.5], [110.6, 0.5], [164.81, 0.3]].forEach(([f, g]) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      const gg = ctx.createGain(); gg.gain.value = g;
      o.connect(gg); gg.connect(this.droneGain); o.start();
    });
  }

  schedule() {
    while (this.nextT < this.ctx.currentTime + 0.25) {
      this.playStep(this.nextT, this.step_);
      this.step_ = (this.step_ + 1) % 16;
      this.nextT += this.beat;
    }
  }

  playStep(t, s) {
    if (!this.musicOn) return;
    if (s % 8 === 0) this.kick(t);
    if (s % 8 === 4) this.tick(t, 0.5);
    if (s % 2 === 1 && Math.random() < 0.3) this.tick(t, 0.2);
    if (s % 2 === 0 && Math.random() < 0.72) {
      const SCALE = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33];
      const stepChoice = [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)];
      this.melIdx = Math.max(0, Math.min(SCALE.length - 1, this.melIdx + stepChoice));
      const dur = Math.random() < 0.25 ? this.beat * 3.6 : this.beat * 1.7;
      this.flute(t, SCALE[this.melIdx], dur);
    }
  }

  flute(t, freq, dur) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = freq;
    const vib = ctx.createOscillator(); vib.frequency.value = 5.5;
    const vg = ctx.createGain(); vg.gain.value = freq * 0.006;
    vib.connect(vg); vg.connect(o.frequency);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.06);
    g.gain.setValueAtTime(0.16, t + dur * 0.6);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(lp); lp.connect(g); g.connect(this.musicBus); g.connect(this.delay);
    o.start(t); vib.start(t);
    o.stop(t + dur + 0.1); vib.stop(t + dur + 0.1);
  }

  kick(t) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(55, t + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    o.connect(g); g.connect(this.musicBus);
    o.start(t); o.stop(t + 0.16);
  }

  tick(t, vol) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = this.noise;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.value = 3200 + Math.random() * 800; bp.Q.value = 4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12 * vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    src.connect(bp); bp.connect(g); g.connect(this.musicBus);
    src.start(t); src.stop(t + 0.06);
  }

  sfx(kind) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noise;
    src.playbackRate.value = kind === 'place' ? 1.4 : 0.9;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.value = kind === 'place' ? 1200 : kind === 'splash' ? 600 : 800;
    bp.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    src.connect(bp); bp.connect(g); g.connect(this.sfxBus);
    src.start(t); src.stop(t + 0.15);
  }

  footstep() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noise;
    src.playbackRate.value = 0.5 + Math.random() * 0.2;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.1, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    src.connect(lp); lp.connect(g); g.connect(this.sfxBus);
    src.start(t); src.stop(t + 0.1);
  }

  toggleMusic() {
    this.musicOn = !this.musicOn;
    if (this.droneGain) this.droneGain.gain.value = this.musicOn ? 0.05 : 0;
    return this.musicOn;
  }
}
