// You Toast: every sound is made here in Web Audio (no files): toaster pops, the butter blaster, crispy crunches, chimes
// that climb with the combo, firework booms, fire, and a driving arcade beat that gets faster and fuller with each phase
// of the show. Every call is guarded: sound can never stop the game.
let ac = null, out = null, sfxBus = null, musicBus = null, noise = null, on = true;
const last = {};                       // the last time each kind of sound played, so the finale's spam doesn't pile up
const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
function guard(fn) { try { fn(); } catch { /* no sound, no problem */ } }
function init() {
  if (ac || !AC) return;
  ac = new AC();
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.2;
  out = ac.createGain(); out.gain.value = on ? 0.9 : 0; comp.connect(out); out.connect(ac.destination);
  sfxBus = ac.createGain(); sfxBus.gain.value = 0.75; sfxBus.connect(comp);
  musicBus = ac.createGain(); musicBus.gain.value = 0.32; musicBus.connect(comp);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
const ok = (kind, gap) => { if (!ac || !on) return false; const t = ac.currentTime; if (last[kind] && t - last[kind] < gap) return false; last[kind] = t; return true; };
function panner(p) { if (!ac.createStereoPanner) return sfxBus; const n = ac.createStereoPanner(); n.pan.value = Math.max(-1, Math.min(1, p || 0)); n.connect(sfxBus); return n; }
function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function tone(type, f0, f1, t, dur, vol, dest, a = 0.004) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  env(g, t, a, vol, dur); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + a + 0.02);
}
function hiss(t, dur, vol, type, freq, q, dest, f1) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur); f.Q.value = q;
  env(g, t, 0.003, vol, dur); s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * 0.8); s.stop(t + dur + 0.05);
}
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31];
const note = (base, step) => base * Math.pow(2, PENTA[Math.min(PENTA.length - 1, step)] / 12);

export const Sound = {
  unlock() { guard(() => { init(); if (ac && ac.state !== 'running') ac.resume(); }); },
  set(v) { on = v; guard(() => { if (out) out.gain.setTargetAtTime(v ? 0.9 : 0, ac.currentTime, 0.05); }); },
  get on() { return on; },
  // a toaster pops: the clack of the spring and a little thump
  pop(pan = 0, vol = 1) { guard(() => { if (!ok('pop', 0.03)) return; const t = ac.currentTime, d = panner(pan); hiss(t, 0.035, 0.5 * vol, 'bandpass', 2400, 2.5, d); tone('triangle', 520, 1040, t, 0.06, 0.18 * vol, d); tone('sine', 170, 70, t, 0.09, 0.4 * vol, d); }); },
  // the butter blaster: thwip
  blast() { guard(() => { if (!ok('blast', 0.04)) return; const t = ac.currentTime; hiss(t, 0.07, 0.28, 'lowpass', 4200, 1, sfxBus, 600); tone('square', 900, 260, t, 0.06, 0.07, sfxBus); }); },
  // crispy toast breaking: a quick run of grains, higher and shorter for the small bits
  crunch(level = 0, pan = 0) { guard(() => { if (!ok('crunch', 0.022)) return; const t = ac.currentTime, d = panner(pan), n = 5 - level, f = 1600 + level * 900;
    for (let i = 0; i < n; i++) hiss(t + i * (0.016 + Math.random() * 0.012), 0.018 + Math.random() * 0.02, 0.55 - level * 0.08, 'highpass', f + Math.random() * 1500, 0.8, d);
    tone('sine', 240 - level * 40, 90, t, 0.05, 0.25, d); }); },
  // a chime that climbs with the combo: bright points you can hear
  ding(step = 0, pan = 0) { guard(() => { if (!ok('ding', 0.035)) return; const t = ac.currentTime, d = panner(pan), f = note(523.25, step); tone('triangle', f, f, t, 0.22, 0.16, d); tone('sine', f * 2, f * 2, t, 0.12, 0.06, d); }); },
  // several at once: a quick arpeggio
  multi(n) { guard(() => { if (!ok('multi', 0.08)) return; const t = ac.currentTime; for (let i = 0; i < Math.min(8, n + 1); i++) tone('square', note(392, i * 2), note(392, i * 2), t + i * 0.045, 0.1, 0.07, sfxBus); }); },
  // a loaf going up, and a firework boom with crackle when it bursts
  whoosh() { guard(() => { if (!ok('whoosh', 0.1)) return; const t = ac.currentTime; hiss(t, 0.7, 0.16, 'bandpass', 500, 3, sfxBus, 2600); tone('sine', 700, 1600, t, 0.65, 0.04, sfxBus); }); },
  boom(big = false) { guard(() => { if (!ok('boom', big ? 0 : 0.12)) return; const t = ac.currentTime;
    tone('sine', big ? 90 : 120, 32, t, big ? 1.2 : 0.6, big ? 0.9 : 0.55, sfxBus); hiss(t, big ? 1.1 : 0.5, big ? 0.6 : 0.4, 'lowpass', 900, 0.7, sfxBus, 120);
    for (let i = 0; i < (big ? 40 : 16); i++) hiss(t + 0.15 + Math.random() * (big ? 1.4 : 0.7), 0.012, 0.18 + Math.random() * 0.2, 'highpass', 3000 + Math.random() * 3000, 0.7, panner(Math.random() * 2 - 1)); }); },
  // a crumb fire catching
  fwoosh() { guard(() => { if (!ok('fwoosh', 0.25)) return; const t = ac.currentTime; hiss(t, 0.6, 0.35, 'lowpass', 300, 1, sfxBus, 2400); }); },
  // toast to the lens
  thwack() { guard(() => { if (!ok('thwack', 0.1)) return; const t = ac.currentTime; tone('sine', 140, 50, t, 0.25, 0.7, sfxBus); hiss(t, 0.25, 0.5, 'lowpass', 1800, 1, sfxBus, 300); }); },
  sparkle() { guard(() => { if (!ok('sparkle', 0.15)) return; const t = ac.currentTime; [0, 4, 7, 12, 16, 19].forEach((s, i) => tone('triangle', 1046.5 * Math.pow(2, s / 12), 1046.5 * Math.pow(2, s / 12), t + i * 0.05, 0.25, 0.09, sfxBus)); }); },
  // the combo climbs a tier
  tier(k) { guard(() => { if (!ok('tier', 0.1)) return; const t = ac.currentTime; [0, 4, 7].forEach((s, i) => tone('sawtooth', 261.6 * Math.pow(2, (s + k * 2) / 12), 261.6 * Math.pow(2, (s + k * 2) / 12), t + i * 0.06, 0.14, 0.06, sfxBus)); }); },
  miss() { guard(() => { if (!ok('miss', 0.05)) return; const t = ac.currentTime; hiss(t, 0.08, 0.12, 'lowpass', 700, 1, sfxBus); }); },
  tick(high = false) { guard(() => { if (!ok('tick', 0.05)) return; const t = ac.currentTime; tone('square', high ? 1320 : 880, high ? 1320 : 880, t, high ? 0.3 : 0.09, 0.12, sfxBus); }); },
  // the phase banner: a brass stab
  stab(i = 0) { guard(() => { const t = ac.currentTime, base = 220 * Math.pow(2, i / 12); [0, 4, 7, 12].forEach((s) => { const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = base * Math.pow(2, s / 12); f.type = 'lowpass'; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(3200, t + 0.06); f.frequency.exponentialRampToValueAtTime(600, t + 0.5); env(g, t, 0.01, 0.07, 0.5); o.connect(f); f.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 0.6); }); }); },
  buzzer() { guard(() => { const t = ac.currentTime; tone('sawtooth', 196, 180, t, 0.8, 0.22, sfxBus, 0.01); tone('square', 98, 92, t, 0.8, 0.15, sfxBus, 0.01); }); },
  music: {
    timer: 0, phase: 0, step: 0, next: 0, bpm: 112,
    start(phase = 0) { guard(() => { init(); if (!ac) return; this.stop(); this.phase = phase; this.bpm = [112, 120, 128, 136, 148][phase]; this.step = 0; this.next = ac.currentTime + 0.08; this.timer = setInterval(() => this.tick(), 25); }); },
    stop() { if (this.timer) clearInterval(this.timer); this.timer = 0; },
    setPhase(i) { this.phase = i; this.bpm = [112, 120, 128, 136, 148][Math.min(4, i)]; },
    tick() { guard(() => { if (!ac || !on) { if (ac) this.next = ac.currentTime + 0.05; return; }
      while (this.next < ac.currentTime + 0.12) { this.play(this.step, this.next); this.next += 60 / this.bpm / 4; this.step = (this.step + 1) % 64; } }); },
    play(s, t) {
      const ph = this.phase, beat = s % 16, bar = Math.floor(s / 16) % 4, m = musicBus;
      const roots = [110, 87.31, 130.81, 98], root = roots[bar];
      const chord = [[0, 3, 7], [0, 4, 7], [0, 4, 7], [0, 4, 7]][bar];
      if (beat % 4 === 0) { tone('sine', 150, 42, t, 0.18, 0.9, m); }                              // kick
      if (ph >= 1 && (beat === 4 || beat === 12)) hiss(t, 0.12, 0.35, 'bandpass', 1700, 0.9, m);   // clap
      if (ph >= 1 && beat % 4 === 2) hiss(t, 0.05, 0.16, 'highpass', 7000, 0.7, m);                 // hats
      if (ph >= 3 && beat % 2 === 1) hiss(t, 0.025, 0.08, 'highpass', 9000, 0.7, m);
      if (beat % 2 === 0) { // bass: root, root, octave, root ...
        const f = [1, 1, 2, 1, 1, 2, 1.5, 2][beat / 2] * root;
        const o = ac.createOscillator(), fl = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = 520 + ph * 160; fl.Q.value = 6;
        env(g, t, 0.005, 0.26, 0.16); o.connect(fl); fl.connect(g); g.connect(m); o.start(t); o.stop(t + 0.2);
      }
      if (ph >= 2) { const f = root * 4 * Math.pow(2, chord[s % 3] / 12) * (beat % 8 >= 4 ? 2 : 1); tone('square', f, f, t, 0.07, 0.035, m); }          // arpeggio
      if (ph >= 4) { // the finale: a lead line and a crash on every bar
        const mel = [12, -1, 7, -1, 9, 7, 4, -1, 12, -1, 14, 12, 9, -1, 7, -1][beat];
        if (mel >= 0) { const f = root * 4 * Math.pow(2, mel / 12); tone('sawtooth', f, f, t, 0.12, 0.05, m); }
        if (beat === 0) hiss(t, 0.9, 0.14, 'highpass', 5000, 0.5, m);
      }
    },
  },
};
