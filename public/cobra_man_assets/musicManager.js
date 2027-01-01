/**
 * Cobra-Man: Venom Strike — Procedural MusicManager
 * - Single shared AudioContext (passed in from SFX engine)
 * - Dedicated bgmGain bus connected through a master DynamicsCompressorNode
 * - Decoupled 90ms interval + 0.42s lookahead scheduling (zero rAF / hit-stop stutter)
 * - 9 distinct procedural themes with smooth 0.4s crossfades
 * - Seamless Boss Mode tempo/intensity lift without restarting the track
 */

const CROSSFADE_SEC = 0.4;
const LOOKAHEAD_SEC = 0.42;
const TICK_MS = 90;

// Frequency helper (MIDI note -> Hz)
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

export const MUSIC_THEMES = {
  // Main Menu / Home Screen: moody heroic synth pulse (D minor, 96 BPM)
  menu: {
    bpm: 96,
    bassWave: 'triangle',
    leadWave: 'sawtooth',
    leadCutoff: 1100,
    bass: [38,0,38,0, 41,0,38,0, 34,0,34,0, 36,0,38,0],
    lead: [62,0,0,65, 69,0,67,0, 62,0,0,60, 64,0,62,0],
    kick: [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,0,0],
    snare:[0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hat:  [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0],
    pad:  [50, 53, 57], // Dm
    vol: 0.72,
  },
  // Prologue & Motion-Comic Cutscenes: dark ambient drone + tension hits (C minor, 74 BPM)
  cutscene: {
    bpm: 74,
    bassWave: 'sine',
    leadWave: 'triangle',
    leadCutoff: 680,
    bass: [36,0,0,0, 0,0,0,0, 31,0,0,0, 0,0,32,0],
    lead: [60,0,0,0, 63,0,0,0, 62,0,0,0, 55,0,0,0],
    kick: [1,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0],
    snare:[0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    hat:  [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    pad:  [48, 51, 55], // Cm drone
    vol: 0.66,
  },
  // Chapter 1 (Tokyo): fast neon cyberpunk synth beat (F# minor, 134 BPM)
  ch1: {
    bpm: 134,
    bassWave: 'sawtooth',
    leadWave: 'square',
    leadCutoff: 1950,
    bass: [42,42,0,42, 45,0,42,40, 38,38,0,38, 40,0,42,0],
    lead: [66,0,69,73, 76,0,73,69, 62,0,66,69, 71,0,69,66],
    kick: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0],
    snare:[0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1],
    hat:  [1,0,1,1, 1,0,1,0, 1,0,1,1, 1,0,1,1],
    pad:  [54, 57, 61],
    vol: 0.78,
  },
  // Chapter 2 (Mumbai): driving percussive action groove (E Phrygian dom, 128 BPM)
  ch2: {
    bpm: 128,
    bassWave: 'triangle',
    leadWave: 'sawtooth',
    leadCutoff: 1650,
    bass: [40,0,40,41, 40,0,44,40, 40,0,41,0, 44,41,40,0],
    lead: [64,65,0,68, 71,0,68,65, 64,0,68,69, 68,65,64,0],
    kick: [1,0,0,1, 0,0,1,0, 1,0,0,1, 0,1,0,0],
    snare:[0,0,1,0, 0,1,0,0, 0,0,1,0, 1,0,1,0],
    hat:  [1,1,0,1, 1,1,0,1, 1,1,0,1, 1,0,1,1],
    pad:  [52, 56, 59],
    vol: 0.8,
  },
  // Chapter 3 (London): gritty industrial stealth/rock bassline (D minor, 120 BPM)
  ch3: {
    bpm: 120,
    bassWave: 'square',
    leadWave: 'sawtooth',
    leadCutoff: 1300,
    bass: [38,0,38,38, 41,0,40,0, 38,0,34,0, 36,0,38,0],
    lead: [62,0,0,62, 65,0,64,0, 62,0,58,0, 60,0,62,0],
    kick: [1,0,0,0, 1,0,1,0, 1,0,0,0, 1,0,0,1],
    snare:[0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0],
    hat:  [0,1,1,0, 0,1,1,0, 0,1,1,0, 0,1,1,1],
    pad:  [50, 53, 57],
    vol: 0.78,
  },
  // Chapter 4 (New York): heavy metallic sci-fi action pulse (C# minor, 132 BPM)
  ch4: {
    bpm: 132,
    bassWave: 'sawtooth',
    leadWave: 'square',
    leadCutoff: 2100,
    bass: [37,37,0,37, 40,37,0,37, 44,44,0,42, 40,0,37,0],
    lead: [61,0,64,0, 68,0,71,68, 73,0,71,0, 68,0,64,0],
    kick: [1,0,1,0, 1,0,0,0, 1,0,1,0, 1,0,0,1],
    snare:[0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,1,0],
    hat:  [1,1,1,0, 1,1,1,0, 1,1,1,0, 1,1,1,1],
    pad:  [49, 52, 56],
    vol: 0.8,
  },
  // Chapter 5 (Hong Kong): high-energy dockyard martial-synth rhythm (A minor pent, 138 BPM)
  ch5: {
    bpm: 138,
    bassWave: 'triangle',
    leadWave: 'sawtooth',
    leadCutoff: 2200,
    bass: [45,0,45,48, 50,0,45,0, 43,0,43,45, 48,0,45,0],
    lead: [69,72,74,0, 76,74,72,69, 67,0,69,72, 74,0,72,69],
    kick: [1,0,0,1, 1,0,0,0, 1,0,0,1, 1,0,1,0],
    snare:[0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1],
    hat:  [1,0,1,1, 1,0,1,1, 1,0,1,1, 1,1,1,1],
    pad:  [57, 60, 64],
    vol: 0.82,
  },
  // Chapter 6 (Rio / Dr. Fang Finale): intense climactic finale (G minor, 146 BPM)
  ch6: {
    bpm: 146,
    bassWave: 'sawtooth',
    leadWave: 'sawtooth',
    leadCutoff: 2450,
    bass: [43,43,43,0, 46,46,45,0, 41,41,41,0, 43,0,46,45],
    lead: [67,0,70,74, 79,77,74,70, 65,0,69,72, 74,0,79,74],
    kick: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,1,0,1],
    snare:[0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,1,1],
    hat:  [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1],
    pad:  [55, 58, 62],
    vol: 0.85,
  },
  // Victory / Seal Broken Splash: triumphant heroic fanfare chord loop (D major, 112 BPM)
  victory: {
    bpm: 112,
    bassWave: 'triangle',
    leadWave: 'triangle',
    leadCutoff: 2200,
    bass: [38,0,38,0, 45,0,45,0, 43,0,43,0, 45,0,50,0],
    lead: [62,0,66,69, 74,0,73,69, 67,0,71,74, 73,0,74,0],
    kick: [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0],
    snare:[0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hat:  [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,1],
    pad:  [50, 54, 57], // D major
    vol: 0.78,
  },
};

export class MusicManager {
  constructor({ getContext, getDestination, getNoiseBuffer, isMuted, isPaused }) {
    this.getContext = getContext;
    this.getDestination = getDestination;
    this.getNoiseBuffer = getNoiseBuffer;
    this.isMuted = isMuted || (() => false);
    this.isPaused = isPaused || (() => false);
    this.currentKey = null;
    this.bossMode = false;
    this.bossPhase2 = false;
    this.slowMo = false;
    this.activeBus = null;
    this.filter = null;
    this.timer = null;
    this.step = 0;
    this.nextTime = 0;
    this._fadingBuses = [];
  }

  _ensureFilter() {
    const ctx = this.getContext();
    const dest = this.getDestination();
    if (!ctx || !dest) return null;
    if (!this.filter) {
      this.filter = ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 12000;
      this.filter.connect(dest);
    }
    return this.filter;
  }

  play(themeKey, { forceRestart = false } = {}) {
    const key = MUSIC_THEMES[themeKey] ? themeKey : 'menu';
    const ctx = this.getContext();
    if (!ctx) {
      this.currentKey = key;
      return;
    }
    const filter = this._ensureFilter();
    if (!filter) return;

    if (this.currentKey === key && this.activeBus && !forceRestart) {
      this.syncVolume();
      return;
    }

    const now = ctx.currentTime;
    // Fade out previous track bus smoothly over ~0.4s
    if (this.activeBus) {
      const oldBus = this.activeBus;
      try {
        oldBus.gain.cancelScheduledValues(now);
        oldBus.gain.setValueAtTime(oldBus.gain.value, now);
        oldBus.gain.linearRampToValueAtTime(0.0001, now + CROSSFADE_SEC);
      } catch (_) {}
      this._fadingBuses.push(oldBus);
      setTimeout(() => {
        try { oldBus.disconnect(); } catch (_) {}
        const idx = this._fadingBuses.indexOf(oldBus);
        if (idx >= 0) this._fadingBuses.splice(idx, 1);
      }, (CROSSFADE_SEC + 0.15) * 1000);
    }

    // Create new track bus and smoothly fade in over ~0.4s
    const newBus = ctx.createGain();
    const theme = MUSIC_THEMES[key];
    const targetVol = (this.isMuted() || this.isPaused() || this.pausedForVideo) ? 0.0001 : theme.vol;
    newBus.gain.setValueAtTime(0.0001, now);
    newBus.gain.linearRampToValueAtTime(targetVol, now + CROSSFADE_SEC);
    newBus.connect(filter);

    this.activeBus = newBus;
    this.currentKey = key;
    this.step = 0;
    this.nextTime = now + 0.04;
    if (!this.timer) {
      this.timer = setInterval(() => this._tick(), TICK_MS);
    }
  }

  setBossMode(enabled, phase2 = false) {
    this.bossMode = !!enabled;
    this.bossPhase2 = !!enabled && !!phase2;
  }

  setSlowMo(active) {
    this.slowMo = !!active;
    const ctx = this.getContext();
    if (ctx && this.filter) {
      this.filter.frequency.setTargetAtTime(active ? 440 : 12000, ctx.currentTime, 0.08);
    }
  }

  pauseForVideo() {
    this.pausedForVideo = true;
    const ctx = this.getContext();
    if (ctx && this.activeBus) {
      try {
        this.activeBus.gain.cancelScheduledValues(ctx.currentTime);
        this.activeBus.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.03);
      } catch (_) {}
    }
    this.syncVolume();
  }

  resumeFromVideo() {
    if (!this.pausedForVideo) return;
    this.pausedForVideo = false;
    this.syncVolume();
  }

  syncVolume() {
    const ctx = this.getContext();
    if (!ctx || !this.activeBus || !this.currentKey) return;
    const theme = MUSIC_THEMES[this.currentKey];
    const muted = this.isMuted() || this.isPaused() || !!this.pausedForVideo;
    const bossBoost = this.bossMode ? 1.08 : 1.0;
    const target = muted ? 0.0001 : Math.min(1.0, theme.vol * bossBoost);
    this.activeBus.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
    if (this.filter) {
      this.filter.frequency.setTargetAtTime(this.slowMo ? 440 : 12000, ctx.currentTime, 0.08);
    }
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    const ctx = this.getContext();
    if (this.activeBus && ctx) {
      const b = this.activeBus;
      try {
        b.gain.cancelScheduledValues(ctx.currentTime);
        b.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
      } catch (_) {}
    }
  }

  _tick() {
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running' || !this.activeBus || !this.currentKey) return;
    if (this.isMuted() || this.isPaused()) {
      this.nextTime = ctx.currentTime + 0.1;
      return;
    }
    const theme = MUSIC_THEMES[this.currentKey];
    const tempoMul = this.bossMode ? (this.bossPhase2 ? 1.14 : 1.08) : 1.0;
    const stepDur = (60 / (theme.bpm * tempoMul)) / 4; // 16th-note step

    // Recover gracefully if tab was backgrounded
    if (this.nextTime < ctx.currentTime - 0.1) {
      this.nextTime = ctx.currentTime + 0.03;
    }

    while (this.nextTime < ctx.currentTime + LOOKAHEAD_SEC) {
      this._scheduleStep(theme, this.step, this.nextTime, stepDur, this.activeBus, ctx);
      this.nextTime += stepDur;
      this.step = (this.step + 1) % 16;
    }
  }

  _scheduleStep(theme, step, t, stepDur, bus, ctx) {
    // 1. Warm atmospheric pad chord once per bar (every 16 steps)
    if (step === 0 && theme.pad && theme.pad.length) {
      const barDur = stepDur * 16;
      for (const note of theme.pad) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.value = hz(note);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.075, t + Math.min(0.28, barDur * 0.2));
        g.gain.exponentialRampToValueAtTime(0.0001, t + barDur);
        o.connect(g); g.connect(bus);
        o.start(t); o.stop(t + barDur + 0.04);
      }
    }

    // 2. Bassline
    const bNote = theme.bass[step];
    if (bNote > 0) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = theme.bassWave;
      o.frequency.value = hz(bNote);
      const gainAmt = (step % 4 === 0) ? 0.22 : 0.16;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gainAmt, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + stepDur * 1.65);
      o.connect(g); g.connect(bus);
      o.start(t); o.stop(t + stepDur * 1.75);
    }

    // 3. Lead / Arpeggio motif (brightens slightly in Boss Mode!)
    const lNote = theme.lead[step];
    if (lNote > 0) {
      const o = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = theme.leadWave;
      o.frequency.value = hz(this.bossPhase2 ? lNote + 12 : lNote);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(theme.leadCutoff * (this.bossMode ? 1.25 : 1.0), t);
      lp.frequency.exponentialRampToValueAtTime(Math.max(320, theme.leadCutoff * 0.45), t + stepDur * 1.4);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.095, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + stepDur * 1.5);
      o.connect(lp); lp.connect(g); g.connect(bus);
      o.start(t); o.stop(t + stepDur * 1.6);
    }

    // 4. Kick (extra intensity in Boss Mode!)
    const hitKick = theme.kick[step] || (this.bossMode && step % 4 === 2 && this.bossPhase2);
    if (hitKick) {
      const k = ctx.createOscillator();
      const kg = ctx.createGain();
      k.type = 'sine';
      k.frequency.setValueAtTime(145, t);
      k.frequency.exponentialRampToValueAtTime(42, t + 0.11);
      kg.gain.setValueAtTime(0.32, t);
      kg.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
      k.connect(kg); kg.connect(bus);
      k.start(t); k.stop(t + 0.14);
    }

    // 5. Snare / percussive hit
    const noiseBuf = this.getNoiseBuffer && this.getNoiseBuffer();
    if (noiseBuf && theme.snare[step]) {
      const s = ctx.createBufferSource();
      s.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1750;
      bp.Q.value = 1.2;
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.14, t);
      sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);
      s.connect(bp); bp.connect(sg); sg.connect(bus);
      s.start(t); s.stop(t + 0.105);
    }

    // 6. Hi-hat (adds crisp driving pulse in Boss Mode)
    const hitHat = theme.hat[step] || (this.bossMode && step % 2 === 1);
    if (noiseBuf && hitHat) {
      const h = ctx.createBufferSource();
      h.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 7200;
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(step % 2 === 0 ? 0.05 : 0.032, t);
      hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
      h.connect(hp); hp.connect(hg); hg.connect(bus);
      h.start(t); h.stop(t + 0.042);
    }
  }
}
