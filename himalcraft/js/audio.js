// Generative soundtrack: bansuri (bamboo flute) lead over a tanpura drone,
// sarangi-style bowed strings, and soft madal percussion. All synthesized live.
// Wind and birdsong ambience layers for outdoor immersion.
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.musicOn = true;
    this.ambienceOn = true;
  }

  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const ctx = this.ctx = new (window.AudioContext || window.webkitAudioContext)();

    // Master chain with gentle limiter
    this.master = ctx.createGain(); this.master.gain.value = 0.72;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -6; limiter.knee.value = 4;
    limiter.ratio.value = 8; limiter.attack.value = 0.003; limiter.release.value = 0.25;
    this.master.connect(limiter); limiter.connect(ctx.destination);

    // Music bus — louder and clearer than before
    this.musicBus = ctx.createGain(); this.musicBus.gain.value = 0.55;
    this.musicBus.connect(this.master);

    // SFX bus
    this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = 0.6;
    this.sfxBus.connect(this.master);

    // Ambience bus (wind, birds)
    this.ambBus = ctx.createGain(); this.ambBus.gain.value = 0.18;
    this.ambBus.connect(this.master);

    // Lush stereo reverb via convolver
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.makeReverbIR(2.8, 2.2);
    const reverbGain = ctx.createGain(); reverbGain.gain.value = 0.42;
    this.reverb.connect(reverbGain); reverbGain.connect(this.musicBus);
    this.reverbGain = reverbGain;

    // Stereo delay for spacious echo
    this.delayL = ctx.createDelay(1); this.delayL.delayTime.value = 0.38;
    this.delayR = ctx.createDelay(1); this.delayR.delayTime.value = 0.52;
    const fbL = ctx.createGain(); fbL.gain.value = 0.32;
    const fbR = ctx.createGain(); fbR.gain.value = 0.32;
    this.delayL.connect(fbL); fbL.connect(this.delayR);
    this.delayR.connect(fbR); fbR.connect(this.delayL);
    const delayWet = ctx.createGain(); delayWet.gain.value = 0.22;
    this.delayL.connect(delayWet); this.delayR.connect(delayWet);
    delayWet.connect(this.musicBus);

    // Noise buffer for percussion and ambience
    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    // Pink-ish noise buffer for wind
    const plen = ctx.sampleRate * 4;
    this.pinkNoise = ctx.createBuffer(1, plen, ctx.sampleRate);
    const pd = this.pinkNoise.getChannelData(0);
    let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;
    for (let i = 0; i < plen; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      pd[i] = (b0+b1+b2+b3+b4+b5+b6+w) * 0.11;
      b6 = w * 0.115926;
    }

    this.startDrone();
    this.startAmbience();
    this.step_ = 0;
    this.melIdx = 3;
    this.phraseLen = 0;
    this.beat = 60 / 68 / 2; // eighth notes at 68 bpm — slower, more peaceful
    this.nextT = ctx.currentTime + 0.1;
    this.scheduleTimer = setInterval(() => this.schedule(), 80);
  }

  makeReverbIR(duration, decay) {
    const ctx = this.ctx;
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * duration);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
      }
    }
    return buf;
  }

  startDrone() {
    const ctx = this.ctx;
    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0.08;
    this.droneGain.connect(this.musicBus);
    // Tanpura: Sa (110), Sa (110), Pa (164.81) — richer with slight detune
    [[110, 0.45], [110.3, 0.45], [164.81, 0.28], [55, 0.2]].forEach(([f, g]) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      const gg = ctx.createGain(); gg.gain.value = g;
      // Slow shimmer
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.3 + Math.random() * 0.2;
      const lg = ctx.createGain(); lg.gain.value = 0.015;
      lfo.connect(lg); lg.connect(gg.gain);
      lfo.start();
      o.connect(gg); gg.connect(this.droneGain); o.start();
    });
  }

  startAmbience() {
    const ctx = this.ctx;
    // Wind layer — filtered pink noise with slow modulation
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = this.pinkNoise; windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass'; windFilter.frequency.value = 400; windFilter.Q.value = 0.5;
    const windGain = ctx.createGain(); windGain.gain.value = 0.5;
    // Slow wind gusts
    const windLFO = ctx.createOscillator(); windLFO.frequency.value = 0.08;
    const windLFOGain = ctx.createGain(); windLFOGain.gain.value = 0.3;
    windLFO.connect(windLFOGain); windLFOGain.connect(windGain.gain);
    windLFO.start();
    windSrc.connect(windFilter); windFilter.connect(windGain); windGain.connect(this.ambBus);
    windSrc.start();
    this.windGain = windGain;
    this.windFilter = windFilter;

    // Birdsong — periodic random chirps
    this.nextBird = ctx.currentTime + 2;
    this.birdTimer = setInterval(() => this.maybeBird(), 3000);
  }

  maybeBird() {
    if (!this.ctx || !this.ambienceOn) return;
    const ctx = this.ctx;
    if (ctx.currentTime < this.nextBird) return;
    this.nextBird = ctx.currentTime + 4 + Math.random() * 12;
    const n = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const t = ctx.currentTime + i * (0.08 + Math.random() * 0.06);
      const f = 1800 + Math.random() * 2400;
      this.chirp(t, f, 0.04 + Math.random() * 0.03);
    }
  }

  chirp(t, freq, dur) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * 1.3, t + dur * 0.4);
    o.frequency.exponentialRampToValueAtTime(freq * 0.9, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.06, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.ambBus);
    o.start(t); o.stop(t + dur + 0.05);
  }

  schedule() {
    while (this.nextT < this.ctx.currentTime + 0.25) {
      this.playStep(this.nextT, this.step_);
      this.step_ = (this.step_ + 1) % 32;
      this.nextT += this.beat;
    }
  }

  playStep(t, s) {
    if (!this.musicOn) return;
    // Madal kick on beat 1 and 3 (steps 0, 16 of 32)
    if (s % 16 === 0) this.kick(t, 0.7);
    if (s % 16 === 8) this.kick(t, 0.45);
    // Soft tick on offbeats
    if (s % 4 === 2 && Math.random() < 0.4) this.tick(t, 0.15);
    if (s % 8 === 4 && Math.random() < 0.25) this.tick(t, 0.1);

    // Bansuri melody — pentatonic, long flowing phrases with rests
    if (s % 2 === 0 && Math.random() < 0.65) {
      const SCALE = [220, 246.94, 277.18, 329.63, 369.99, 440, 493.88, 554.37, 659.25];
      const stepChoice = [-2, -1, -1, 0, 0, 1, 1, 2][Math.floor(Math.random() * 8)];
      this.melIdx = Math.max(0, Math.min(SCALE.length - 1, this.melIdx + stepChoice));
      const dur = Math.random() < 0.3 ? this.beat * 4.5 : this.beat * 2.2;
      this.flute(t, SCALE[this.melIdx], dur);
    }

    // Sarangi bowed string — sustained harmony notes, less frequent
    if (s % 16 === 0 && Math.random() < 0.5) {
      const HARM = [110, 164.81, 220, 246.94];
      const note = HARM[Math.floor(Math.random() * HARM.length)];
      this.sarangi(t, note, this.beat * 14);
    }
    if (s % 16 === 8 && Math.random() < 0.35) {
      const HARM = [164.81, 220, 277.18];
      const note = HARM[Math.floor(Math.random() * HARM.length)];
      this.sarangi(t, note, this.beat * 10);
    }
  }

  flute(t, freq, dur) {
    const ctx = this.ctx;
    // Two detuned oscillators for a richer, breathier tone
    const o1 = ctx.createOscillator(); o1.type = 'triangle'; o1.frequency.value = freq;
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = freq * 1.005;
    // Vibrato
    const vib = ctx.createOscillator(); vib.frequency.value = 5;
    const vg = ctx.createGain(); vg.gain.value = freq * 0.004;
    vib.connect(vg); vg.connect(o1.frequency); vg.connect(o2.frequency);
    // Breath noise
    const breath = ctx.createBufferSource(); breath.buffer = this.noise;
    const breathFilter = ctx.createBiquadFilter(); breathFilter.type = 'highpass'; breathFilter.frequency.value = 3000;
    const breathGain = ctx.createGain(); breathGain.gain.value = 0.015;
    breath.connect(breathFilter); breathFilter.connect(breathGain);
    // Warm lowpass
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2800; lp.Q.value = 0.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.22, t + 0.08);
    g.gain.setValueAtTime(0.22, t + dur * 0.5);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o1.connect(lp); o2.connect(lp); breathGain.connect(lp);
    lp.connect(g); g.connect(this.musicBus); g.connect(this.reverb); g.connect(this.delayL);
    o1.start(t); o2.start(t); vib.start(t); breath.start(t);
    o1.stop(t + dur + 0.1); o2.stop(t + dur + 0.1); vib.stop(t + dur + 0.1); breath.stop(t + dur + 0.1);
  }

  sarangi(t, freq, dur) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq;
    // Bowing: slow attack and release
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.06, t + 0.3);
    g.gain.setValueAtTime(0.06, t + dur * 0.7);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    // Warm filter
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1200; lp.Q.value = 1;
    // Slight detune for bowing texture
    const vib = ctx.createOscillator(); vib.frequency.value = 4.5;
    const vg = ctx.createGain(); vg.gain.value = freq * 0.003;
    vib.connect(vg); vg.connect(o.frequency);
    o.connect(lp); lp.connect(g); g.connect(this.musicBus); g.connect(this.reverb);
    o.start(t); vib.start(t);
    o.stop(t + dur + 0.1); vib.stop(t + dur + 0.1);
  }

  kick(t, vol) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(50, t + 0.1);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28 * vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(g); g.connect(this.musicBus);
    o.start(t); o.stop(t + 0.18);
  }

  tick(t, vol) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = this.noise;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.value = 3200 + Math.random() * 800; bp.Q.value = 4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.1 * vol, t);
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
    if (this.droneGain) this.droneGain.gain.value = this.musicOn ? 0.08 : 0;
    if (this.reverbGain) this.reverbGain.gain.value = this.musicOn ? 0.42 : 0;
    return this.musicOn;
  }

  setAmbience(on) {
    this.ambienceOn = on;
    if (this.windGain) this.windGain.gain.value = on ? 0.5 : 0;
  }
}
