// Heist Adrenaline (Capra Lab, Nov 28 2026). JC: "the mind heist game called heist adrenaline to Capra Lab but
// rebranded as a game trying to break into the evidence room and steal evidence without the guards catching you."
// Mind Heist's maze (Sept 2026) moved over whole: the same simulation (sim.mjs), the same two panels (the floor plan
// you steer by, the night vision that only sees what's in front of you, the radar and the numbers under it), the same
// stick and one button. What changed: the precinct's evidence room instead of a school science block, the lab's
// menu and results, and no buy-in or ticket: Capra Lab pays amber for a game and a shard for a new best.
import { TICK, SPAWNS, DIFF, DIRS, ITEM_KINDS, UNIFORM_SECS, Sim, mulberry32 } from './sim.mjs';

const $ = (id) => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d'), stage = $('stage');
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};
function player() { try { const p = JSON.parse(localStorage.getItem('capra-lab.profile') || 'null'); return p && p.handle ? p : null; } catch { return null; } }
const bestKey = () => `heist-adrenaline.best.${(player() || {}).handle || 'guest'}`;
const bests = () => store.get(bestKey(), {});
const prefs = store.get('heist-adrenaline.prefs', { sound: true, diff: 'easy', seen: false });
const savePrefs = () => store.set('heist-adrenaline.prefs', prefs);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---- the look: night, concrete, evidence-tape yellow
const TAPE = '#FFD23F', TAPE_HI = '#FFE680', PAPER = '#FFF8EC', STONE = '#98A2B8', ALARM = '#FF5A5A';
const DISPLAY = 'Bangers, Impact, "Arial Narrow Bold", sans-serif', BODY = 'Inter, system-ui, -apple-system, sans-serif';
const font = (w, px) => `${w} ${px}px ${BODY}`, big = (px) => `${px}px ${DISPLAY}`;
const pts = (n) => `${Math.round(n).toLocaleString('en-US')} pts`;
// the four doors: one is the way out, the other three walk you into somebody
const WAY_OUT = 'the loading dock', WRONG_ROOMS = ['the front desk', 'the holding cells', 'the briefing room'];
const roomOf = (s, i) => (i === s.trueExit ? WAY_OUT : WRONG_ROOMS[[0, 1, 2, 3].filter((k) => k !== s.trueExit).indexOf(i)] || 'the wrong room');
const FLOOR_BLURB = { easy: 'Night desk', medium: 'Busy night', hard: 'Lockdown' };

// ---- the run
const params = new URLSearchParams(location.search);
let seed = Number(params.get('seed')) || (Date.now() % 1e9);
let diff = DIFF[prefs.diff] ? prefs.diff : 'easy';
let sim = new Sim(seed, diff);
let GW = sim.GW, GH = sim.GH, ENTRANCE = sim.ENTRANCE, EXITS = sim.EXITS;
const syncFloor = () => { GW = sim.GW; GH = sim.GH; ENTRANCE = sim.ENTRANCE; EXITS = sim.EXITS; };
let mode = 'menu';          // menu | play | results
let overAt = 0, wrongRoom = '', runId = '';

/* ======================================================================= layout
   Two panels. The plan of the floor is the big one: it's what you steer by and the only place the whole room is
   visible at once. The night vision is a window beside it, with the radar and the numbers under it. You have to
   take your eyes off one to read the other, which is the game. The stick and the button get gutters of their own
   at the bottom corners, outside the panels. */
let light = null, lctx = null;
let Z = 30, ox = 0, oy = 70, W = 0, H = 0, hudL = 70, hudT = 0, DPR = 1, insL = 0, insR = 0, insB = 0;
let Z0 = 30, ox0 = 0, oy0 = 70, zoomIn = false, zoomHit = null;
const blip = new WeakMap();
let povX0 = 0, povX1 = 300, povY0 = 58, povY1 = 300, mapX0 = 300, mapX1 = 600, mapY0 = 58, mapY1 = 300;
let statX0 = 0, statX1 = 300, statY0 = 300, statY1 = 400;
const AR = 38, SR = 46, GUT = 8;
const gutL = () => Math.max(SR * 2 + GUT, insL);
const gutR = () => Math.max(AR * 2 + GUT, insR);
const btn = () => ({ x: W - GUT - AR, y: H - 14 - AR - insB, r: AR });
const stickHome = () => ({ x: GUT + SR, y: H - 16 - SR - insB });
function safe() {
  const cs = getComputedStyle($('safe'));
  return { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 };
}
function fit() {
  W = Math.max(2, stage.clientWidth); H = Math.max(2, stage.clientHeight);
  DPR = Math.min(2.5, window.devicePixelRatio || 1);
  cv.width = Math.floor(W * DPR); cv.height = Math.floor(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  light = null;
  const s = safe();
  insL = s.l; insR = s.r; insB = s.b; hudT = s.t;
  hudL = Math.max(10, insL) + 56;                 // clear of the ✕
  const top = hudT + 58, bottom = 10 + insB, side = 2;
  const x0 = side + gutL(), x1 = Math.max(x0 + 100, W - side - gutR());
  const y0 = top, y1 = Math.max(y0 + 80, H - bottom);
  mapX0 = x0; mapX1 = x0 + Math.round((x1 - x0) * 0.63);
  mapY0 = y0 + 10; mapY1 = y1 - 4;
  povX0 = mapX1 + 12; povX1 = x1;
  povY0 = y0 + 10; povY1 = povY0 + Math.round((y1 - y0 - 14) * 0.42);
  statX0 = povX0; statX1 = povX1; statY0 = povY1 + 8; statY1 = y1 - 4;
  Z = Math.max(5, Math.floor(Math.min((mapX1 - mapX0) / GW, (mapY1 - mapY0) / GH)));
  ox = mapX0 + Math.floor((mapX1 - mapX0 - Z * GW) / 2);
  oy = mapY0 + Math.floor((mapY1 - mapY0 - Z * GH) / 2);
  Z0 = Z; ox0 = ox; oy0 = oy;
  rotateCheck();
}
// The plan's scale for this frame: the whole floor, or a close-up that follows you (tap the plan's corner chip).
function applyZoom() {
  if (!zoomIn) { Z = Z0; ox = ox0; oy = oy0; return; }
  Z = Math.max(Z0 + 4, Math.round(Z0 * 2));
  const vw = mapX1 - mapX0, vh = mapY1 - mapY0, fw = GW * Z, fh = GH * Z;
  ox = fw <= vw ? mapX0 + Math.floor((vw - fw) / 2) : Math.round(Math.min(mapX0, Math.max(mapX0 + vw - fw, mapX0 + vw / 2 - sim.p.x * Z)));
  oy = fh <= vh ? mapY0 + Math.floor((vh - fh) / 2) : Math.round(Math.min(mapY0, Math.max(mapY0 + vh - fh, mapY0 + vh / 2 - sim.p.y * Z)));
}
// the stage follows the screen (fill.js stretching it in the Home Screen app sends no resize event)
new ResizeObserver(() => fit()).observe(stage);
window.addEventListener('orientationchange', () => { setTimeout(fit, 60); setTimeout(fit, 300); });

// upright in a break-in: ask for the phone on its side, and hold the floor until then
const portrait = () => stage.clientHeight > stage.clientWidth;
function rotateCheck() { $('rotate').hidden = !(mode === 'play' && portrait()); }

/* ======================================================================= input
   A press is a thing that happened, not a state to be sampled: a quick tap can go down and up between two frames,
   so presses go in a queue the loop takes one from each tick. The stick floats to the thumb in the left gutter. */
const input = { dir: 0, go: false, goQ: 0, goId: null, lit: 0, stick: null, turn: 0 };
const press = (id) => { input.goQ = Math.min(3, input.goQ + 1); input.go = true; input.goId = id === undefined ? 'k' : id; input.lit = performance.now(); };
const release = (id) => { if (id === undefined || input.goId === null || input.goId === id) { input.go = false; input.goId = null; } };
const tapZones = [];
let staged = [];
const zoneAt = (x, y) => tapZones.find((z) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h);
const atCanvas = (t, r) => ({ x: t.clientX - r.left, y: t.clientY - r.top });
function onDown(e) {
  if (mode !== 'play') return;
  Score.unlock();
  const r = cv.getBoundingClientRect();
  for (const t of e.changedTouches ? e.changedTouches : [e]) {
    const { x, y } = atCanvas(t, r), b = btn();
    const z = zoneAt(x, y); if (z) { z.fn(); continue; }
    if (sim.pickup) { press(t.identifier ?? 'm'); continue; }
    const dx = x - b.x, dy = y - b.y;
    if (dx * dx + dy * dy < (b.r + 18) * (b.r + 18)) { press(t.identifier ?? 'm'); continue; }
    if (!input.stick && x < gutL() + 44) input.stick = { id: t.identifier ?? 'm', x, y, cx: x, cy: y };
    else if (sim.state !== 'run') press(t.identifier ?? 'm');      // between break-ins, a tap anywhere goes
  }
  e.preventDefault();
}
function onMove(e) {
  if (mode !== 'play') return;
  const r = cv.getBoundingClientRect();
  for (const t of e.changedTouches ? e.changedTouches : [e]) {
    if (!input.stick || (t.identifier ?? 'm') !== input.stick.id) continue;
    const { x: mx, y: my } = atCanvas(t, r);
    input.stick.cx = mx; input.stick.cy = my;
    const dx = mx - input.stick.x, dy = my - input.stick.y;
    if (dx * dx + dy * dy < 81) { input.dir = 0; continue; }
    input.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 4);
  }
  e.preventDefault();
}
function onUp(e) {
  for (const t of e.changedTouches ? e.changedTouches : [e]) {
    const id = t.identifier ?? 'm';
    if (input.stick && id === input.stick.id) { input.stick = null; input.dir = 0; }
    release(id);
  }
}
cv.addEventListener('touchstart', onDown, { passive: false }); cv.addEventListener('touchmove', onMove, { passive: false });
cv.addEventListener('touchend', onUp); cv.addEventListener('touchcancel', onUp);
let mouseDown = false;
cv.addEventListener('mousedown', (e) => { mouseDown = true; onDown(e); }); cv.addEventListener('mousemove', (e) => { if (mouseDown) onMove(e); });
window.addEventListener('mouseup', (e) => { mouseDown = false; onUp(e); });
const keys = { ArrowRight: 1, d: 1, ArrowDown: 2, s: 2, ArrowLeft: 3, a: 3, ArrowUp: 4, w: 4 };
window.addEventListener('keydown', (e) => {
  if (mode !== 'play') return;
  if (keys[e.key]) { input.dir = keys[e.key]; e.preventDefault(); }
  if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { press(); e.preventDefault(); }
});
window.addEventListener('keyup', (e) => { if (keys[e.key] && input.dir === keys[e.key]) input.dir = 0; if (e.key === ' ' || e.key === 'Enter') release(); });

/* ======================================================================= sound
   JC's own track on the menus and between break-ins; in a break-in, a live bed that speeds up when a guard has
   seen you. Every entry point is wrapped: the sound is decoration and must never stop the game. */
const AC = window.AudioContext || window.webkitAudioContext; let ac = null, master = null;
const Score = {
  theme: null, themeGain: null, mode: 'off', nextBeat: 0, beat: 0, bar: 0, timer: null, tension: 0, off: false,
  guard(fn) { if (this.off) return; try { fn(); } catch (e) { this.off = true; console.error('score off', e); } },
  init() {
    if (ac || !AC) return; ac = new AC(); master = ac.createGain(); master.gain.value = prefs.sound ? 0.9 : 0; master.connect(ac.destination);
    const a = new Audio('./theme.mp3'); a.loop = true; a.setAttribute('playsinline', '');
    this.theme = a; this.themeGain = ac.createGain(); this.themeGain.gain.value = 0; try { ac.createMediaElementSource(a).connect(this.themeGain); } catch (e) { /* no source: no theme */ }
    this.themeGain.connect(master); this.timer = setInterval(() => this.schedule(), 25);
  },
  unlock() { this.guard(() => { this.init(); if (ac && ac.state !== 'running') ac.resume(); if (this.theme && this.theme.paused && prefs.sound) this.theme.play().catch(() => {}); }); },
  mute(on) { this.guard(() => { if (master) master.gain.setTargetAtTime(on ? 0.9 : 0, ac.currentTime, 0.05); if (this.theme) { if (on) this.theme.play().catch(() => {}); else this.theme.pause(); } }); },
  setTheme(on) { this.guard(() => { if (ac && this.themeGain) this.themeGain.gain.setTargetAtTime(on ? 0.55 : 0, ac.currentTime, 0.4); }); },
  osc(f, t0, d, type, vol, opts = {}) { this.guard(() => this._osc(f, t0, d, type, vol, opts)); },
  _osc(f, t0, d, type, vol, { glide, cutoff = 1800, attack = 0.005 } = {}) { const o = ac.createOscillator(), g = ac.createGain(), fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = cutoff; o.type = type; o.frequency.setValueAtTime(f, t0); if (glide) o.frequency.exponentialRampToValueAtTime(glide, t0 + d); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d); o.connect(fl); fl.connect(g); g.connect(master); o.start(t0); o.stop(t0 + d + 0.05); },
  noise(t0, d, vol, hp = 6000) { this.guard(() => this._noise(t0, d, vol, hp)); },
  _noise(t0, d, vol, hp = 6000) { const len = Math.floor(ac.sampleRate * d), buf = ac.createBuffer(1, len, ac.sampleRate), ch = buf.getChannelData(0); for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len); const src = ac.createBufferSource(); src.buffer = buf; const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; const g = ac.createGain(); g.gain.value = vol; src.connect(f); f.connect(g); g.connect(master); src.start(t0); },
  schedule() {
    if (!ac || ac.state !== 'running') return;
    const want = this.mode === 'run' ? Math.max(sim.alarm > 0 ? 1 : 0, sim.guards.some((g) => g.chase > 0) ? 1 : 0) : 0;
    this.tension += (want - this.tension) * 0.08;
    const spb = 60 / (84 + 40 * this.tension) / 2;
    if (this.nextBeat < ac.currentTime - 0.5) this.nextBeat = ac.currentTime;
    while (this.nextBeat < ac.currentTime + 0.12) { if (this.mode === 'run' && !sim.pickup) this.play(this.nextBeat, this.beat, spb); this.beat++; if (this.beat % 16 === 0) this.bar++; this.nextBeat += spb; }
  },
  play(t0, beat, spb) {
    const e = beat % 16, T = this.tension, bar = this.bar, urgency = sim.secs < 15 ? 1 : sim.secs < 30 ? 0.5 : 0;
    this.noise(t0, 0.02, 0.05 + 0.06 * urgency + 0.03 * T, e % 2 ? 9000 : 6500);
    if (e === 0 || e === 6) this.osc(36.7, t0, 0.35, 'sine', 0.55 + 0.15 * T, { cutoff: 200, attack: 0.01 });
    if (T > 0.4 && (e === 3 || e === 10)) this.osc(36.7, t0, 0.18, 'sine', 0.35, { cutoff: 220, attack: 0.01 });
    const fig = [73.42, 0, 0, 87.31, 0, 0, 110, 0, 0, 0, 130.8, 0, 110, 0, 87.31, 0], drive = [73.42, 73.42, 87.31, 73.42, 73.42, 110, 73.42, 87.31, 73.42, 73.42, 130.8, 73.42, 110, 73.42, 87.31, 87.31];
    const n = T > 0.5 ? drive[e] : fig[e]; if (n) this.osc(n, t0, T > 0.5 ? spb * 0.9 : spb * 1.6, T > 0.5 ? 'sawtooth' : 'triangle', T > 0.5 ? 0.22 : 0.18, { cutoff: 300 + 900 * T });
    if (T > 0.5 && (e === 4 || e === 12)) this.noise(t0, 0.09, 0.28, 1800);
    if (T < 0.3 && e === 0 && bar % 4 === 0) [146.8, 174.6, 220].forEach((f) => this.osc(f, t0, 4.5, 'sawtooth', 0.045, { cutoff: 900, attack: 1.4 }));
    if (T > 0.5 && e === 0) [146.8, 174.6, 220, 293.7].forEach((f) => this.osc(f, t0, 0.35, 'sawtooth', 0.09, { cutoff: 2400, attack: 0.01 }));
  },
  cue(k) {
    if (!ac || ac.state !== 'running') return; const t = ac.currentTime;
    if (k === 'cash') [784, 1046, 1318].forEach((f, i) => this.osc(f, t + i * 0.06, 0.18, 'triangle', 0.18, { cutoff: 5000 }));
    if (k === 'key') { this.osc(1568, t, 0.05, 'square', 0.14, { cutoff: 6000 }); this.osc(2093, t + 0.07, 0.25, 'triangle', 0.16, { cutoff: 6000 }); }
    if (k === 'plan') { this.osc(659, t, 0.12, 'triangle', 0.2, { cutoff: 4000 }); this.osc(988, t + 0.11, 0.28, 'triangle', 0.2, { cutoff: 4000 }); }
    if (k === 'locked') this.osc(180, t, 0.15, 'square', 0.12, { cutoff: 900 });
    if (k === 'spotted') { this.osc(220, t, 0.3, 'sawtooth', 0.2, { glide: 330, cutoff: 2000 }); this.noise(t, 0.12, 0.2, 3000); }
    if (k === 'cuff') { this.osc(2400, t, 0.04, 'square', 0.12, { cutoff: 7000 }); this.osc(1800, t + 0.06, 0.05, 'square', 0.12, { cutoff: 7000 }); }
    if (k === 'caught') { this.osc(160, t, 0.6, 'sawtooth', 0.3, { glide: 55, cutoff: 1500 }); this.noise(t, 0.3, 0.25, 800); }
    if (k === 'escaped') [523, 659, 784, 1046].forEach((f, i) => this.osc(f, t + i * 0.08, 0.22, 'triangle', 0.2, { cutoff: 5000 }));
    if (k === 'wrong') this.osc(120, t, 0.8, 'sawtooth', 0.32, { glide: 40, cutoff: 1200 });
  },
};
window.addEventListener('touchstart', () => Score.unlock(), { passive: true }); window.addEventListener('mousedown', () => Score.unlock()); window.addEventListener('keydown', () => Score.unlock());

/* ======================================================================= the loop
   The next frame is booked before anything else runs, so a throw anywhere costs a frame, never the game. */
let acc = 0, last = performance.now(), prev = { state: 'ready', done: 0, alarm: 0, pickup: null, note: null, flashAt: 0, tookAt: 0 };
function frame(now) {
  requestAnimationFrame(frame);
  try { tick(now); } catch (e) { if (!frame.warned) { frame.warned = true; console.error('heist frame', e); } }
}
function tick(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (mode !== 'play') { Score.mode = 'off'; Score.setTheme(true); return; }
  if (!$('rotate').hidden) {                             // upright: the floor holds (a finished game still shows its results)
    if (sim.state === 'over' && overAt && now - overAt > 1600) showResults();
    return;
  }
  syncFloor();
  acc += dt;
  while (acc >= TICK) {
    let goEdge = input.goQ > 0; if (goEdge) input.goQ--;
    if (sim.state !== 'over') { const d = input.turn || input.dir; input.turn = 0; sim.step(d, goEdge); }
    acc -= TICK;
  }
  if (sim.pickup && sim.pickup !== prev.pickup) Score.cue(sim.pickup.key ? 'key' : sim.pickup.plan ? 'plan' : sim.pickup.cash ? 'cash' : 'key');
  if (sim.flashAt && sim.flashAt !== prev.flashAt) Score.cue('spotted');
  if (sim.tookAt && sim.tookAt !== prev.tookAt) Score.cue('cuff');
  if (sim.note && sim.note !== prev.note) Score.cue('locked');
  if (sim.alarm > 0 && prev.alarm <= 0) Score.cue('spotted');
  // a break-in just ended (the sim deals the next floor at once, so read it off the results, not sim.outcome)
  if (sim.results.length !== prev.done) {
    const out = sim.results[sim.results.length - 1].outcome;
    if (out === 'caught' || out === 'timeout') Score.cue('caught');
    if (out === 'escaped') Score.cue('escaped');
    if (out === 'wrongExit') {
      Score.cue('wrong');
      const i = EXITS.findIndex((e) => e.x === Math.floor(sim.p.x) && e.y === Math.floor(sim.p.y));
      wrongRoom = roomOf(sim, i);
    }
  }
  if (sim.state === 'over' && !overAt) overAt = now;
  prev = { state: sim.state, done: sim.results.length, alarm: sim.alarm, pickup: sim.pickup, note: sim.note, flashAt: sim.flashAt, tookAt: sim.tookAt };
  Score.mode = sim.state === 'run' ? 'run' : 'off'; Score.setTheme(sim.state !== 'run');
  draw();
  if (sim.state === 'over' && overAt && now - overAt > 1600) showResults();
}

/* ======================================================================= drawing: the people
   A figure from above: legs stride out behind, arms swing, head and cap on top. */
const THIEF = { legs: '#1C1A28', shoes: '#0A0910', sleeve: '#1C1A28', skin: '#C68B5E', outfit: '#16141F', trim: TAPE, head: '#0A0E18', hat: '#16141F', hatBand: '#57D8A0', pack: '#3A2F4A', outline: 'rgba(0,0,0,.5)' };
const UNIFORM = { legs: '#1A2338', shoes: '#0B1020', sleeve: '#25335A', skin: '#C68B5E', outfit: '#25335A', trim: '#8FB4D6', head: '#C68B5E', hat: '#152038', brim: '#0B1020', outline: 'rgba(0,0,0,.5)' };
function drawFigure(x, y, R, dir, moving, c, t, opts = {}) {
  const ang = [0, 0, Math.PI / 2, Math.PI, -Math.PI / 2][dir || 1], sw = moving ? Math.sin(t / (opts.slow ? 150 : 105)) : 0;
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.beginPath(); ctx.ellipse(0, R * 0.12, R * 0.7, R * 0.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = c.legs; ctx.strokeStyle = c.outline; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.ellipse(-R * 0.1 + R * 0.28 * sw, -R * 0.22, R * 0.2, R * 0.13, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(-R * 0.1 - R * 0.28 * sw, R * 0.22, R * 0.2, R * 0.13, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.shoes; ctx.beginPath(); ctx.ellipse(R * 0.06 + R * 0.28 * sw, -R * 0.22, R * 0.09, R * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(R * 0.06 - R * 0.28 * sw, R * 0.22, R * 0.09, R * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  if (opts.pack) { ctx.fillStyle = c.pack; ctx.beginPath(); ctx.ellipse(-R * 0.36, 0, R * (0.2 + opts.pack * 0.05), R * 0.34, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = c.trim; ctx.lineWidth = 1.5; ctx.stroke(); }
  ctx.fillStyle = c.sleeve; ctx.strokeStyle = c.outline;
  ctx.beginPath(); ctx.ellipse(-R * 0.24 * sw, -R * 0.5, R * 0.11, R * 0.24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(R * 0.24 * sw, R * 0.5, R * 0.11, R * 0.24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.skin; ctx.beginPath(); ctx.arc(-R * 0.24 * sw, -R * 0.7, R * 0.09, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(R * 0.24 * sw, R * 0.7, R * 0.09, 0, Math.PI * 2); ctx.fill();
  if (opts.torch) { ctx.fillStyle = TAPE_HI; ctx.beginPath(); ctx.arc(R * 0.24 * sw + R * 0.12, R * 0.7, R * 0.08, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = c.outfit; ctx.beginPath(); ctx.ellipse(0, 0, R * 0.34, R * 0.48, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = c.trim; ctx.lineWidth = 2; ctx.stroke();
  if (opts.badge) { ctx.fillStyle = opts.badge; ctx.fillRect(R * 0.02, -R * 0.06, R * 0.2, R * 0.12); }
  ctx.fillStyle = c.head; ctx.beginPath(); ctx.arc(R * 0.08, 0, R * 0.28, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = c.hat; ctx.beginPath(); ctx.arc(R * 0.04, 0, R * 0.26, 0, Math.PI * 2); ctx.fill();
  if (opts.brim) { ctx.fillStyle = c.brim; ctx.fillRect(R * 0.2, -R * 0.3, R * 0.15, R * 0.6); }
  else if (opts.goggles) {
    // the night-vision goggles, two green eyes forward
    ctx.fillStyle = '#0B0F1A'; ctx.fillRect(R * 0.18, -R * 0.2, R * 0.14, R * 0.4);
    ctx.fillStyle = '#57D8A0'; ctx.beginPath(); ctx.arc(R * 0.3, -R * 0.1, R * 0.06, 0, Math.PI * 2); ctx.arc(R * 0.3, R * 0.1, R * 0.06, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
function drawThief(x, y, R, dir, moving, carrying, t) {
  // in a cuffed guard's uniform, he looks like one of them
  if (sim.p.disguise > 0) { drawFigure(x, y, R, dir, moving, UNIFORM, t, { brim: true, badge: TAPE, pack: carrying ? Math.min(4, carrying / 80) : 0 }); return; }
  drawFigure(x, y, R, dir, moving, THIEF, t, { goggles: true, pack: carrying ? Math.min(4, carrying / 80) : 0 });
}
function drawGuard(x, y, R, dir, chasing, stunned, t) {
  drawFigure(x, y, R, dir, !stunned, { ...UNIFORM, trim: stunned ? STONE : chasing ? ALARM : '#8FB4D6' }, t, { brim: true, badge: stunned ? STONE : chasing ? ALARM : TAPE, torch: !stunned, slow: true });
  if (stunned) { ctx.fillStyle = TAPE_HI; ctx.font = font(800, Math.max(9, R * 0.26)); ctx.textAlign = 'center'; ctx.fillText('BLINDED', x, y - R * 0.78); }
}

/* ======================================================================= drawing: what's on the floor
   The sim's kinds keep their old ids (register, case, safe...); what a player sees is the evidence room. */
function box(X, Y, w, h, c) {
  ctx.fillStyle = c; ctx.fillRect(X, Y, w, h);
  ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 1; ctx.strokeRect(X + 0.5, Y + 0.5, w - 1, h - 1);
  ctx.fillStyle = PAPER; ctx.fillRect(X + w * 0.18, Y + h * 0.3, w * 0.64, Math.max(1.5, h * 0.22));
  ctx.fillStyle = '#E8433A'; ctx.fillRect(X + w * 0.22, Y + h * 0.36, w * 0.56, Math.max(1, h * 0.08));
}
function drawItem(it, X, Y, R, t) {
  ctx.save(); ctx.translate(X, Y);
  if (it.kind === 'register') {
    // an evidence shelf: a steel rack, cardboard boxes with their labels; one has the cage key taped to it
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(0, R * 0.3, R * 0.38, R * 0.08, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5A6478'; ctx.fillRect(-R * 0.36, -R * 0.32, R * 0.05, R * 0.6); ctx.fillRect(R * 0.31, -R * 0.32, R * 0.05, R * 0.6);
    ctx.fillRect(-R * 0.36, -R * 0.02, R * 0.72, R * 0.04); ctx.fillRect(-R * 0.36, R * 0.24, R * 0.72, R * 0.04);
    box(-R * 0.3, -R * 0.26, R * 0.3, R * 0.24, '#C9A26B'); box(R * 0.02, -R * 0.22, R * 0.27, R * 0.2, '#B88F58');
    box(-R * 0.28, R * 0.04, R * 0.26, R * 0.2, '#B88F58'); box(R * 0.0, R * 0.02, R * 0.3, R * 0.22, '#C9A26B');
    if (it.key) {
      ctx.fillStyle = TAPE_HI; ctx.fillRect(R * 0.06, -R * 0.08, R * 0.13, R * 0.035);
      ctx.beginPath(); ctx.arc(R * 0.05, -R * 0.062, R * 0.04, 0, Math.PI * 2); ctx.fill();
    }
  } else if (it.kind === 'case') {
    // an evidence locker: a grey steel door, vents, and a red evidence tag on the handle
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(-R * 0.26, R * 0.3, R * 0.52, R * 0.05);
    ctx.fillStyle = '#4A5368'; ctx.fillRect(-R * 0.24, -R * 0.34, R * 0.48, R * 0.64);
    ctx.strokeStyle = '#8A93A8'; ctx.lineWidth = 1.5; ctx.strokeRect(-R * 0.24, -R * 0.34, R * 0.48, R * 0.64);
    ctx.fillStyle = '#2B3142'; for (let i = 0; i < 3; i++) ctx.fillRect(-R * 0.14, -R * 0.26 + i * R * 0.06, R * 0.28, R * 0.025);
    ctx.fillStyle = '#C9D2E0'; ctx.fillRect(R * 0.12, -R * 0.02, R * 0.05, R * 0.14);
    ctx.fillStyle = '#E8433A'; ctx.beginPath(); ctx.moveTo(R * 0.15, R * 0.12); ctx.lineTo(R * 0.27, R * 0.18); ctx.lineTo(R * 0.24, R * 0.26); ctx.lineTo(R * 0.12, R * 0.2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = PAPER; ctx.fillRect(-R * 0.16, R * 0.06, R * 0.22, R * 0.1);
  } else if (it.kind === 'safe') {
    // the evidence cage: chain link, a padlock, the good stuff behind it
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(-R * 0.32, R * 0.3, R * 0.64, R * 0.06);
    ctx.fillStyle = '#121827'; ctx.fillRect(-R * 0.32, -R * 0.34, R * 0.64, R * 0.64);
    box(-R * 0.16, -R * 0.02, R * 0.3, R * 0.22, '#C9A26B');
    ctx.strokeStyle = 'rgba(160,172,196,.85)'; ctx.lineWidth = 1;
    ctx.save(); ctx.beginPath(); ctx.rect(-R * 0.32, -R * 0.34, R * 0.64, R * 0.64); ctx.clip();
    for (let k = -6; k <= 6; k++) { ctx.beginPath(); ctx.moveTo(-R * 0.32 + k * R * 0.1, -R * 0.34); ctx.lineTo(-R * 0.32 + k * R * 0.1 + R * 0.64, R * 0.3); ctx.stroke(); ctx.beginPath(); ctx.moveTo(R * 0.32 - k * R * 0.1, -R * 0.34); ctx.lineTo(R * 0.32 - k * R * 0.1 - R * 0.64, R * 0.3); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = '#8A93A8'; ctx.lineWidth = 2; ctx.strokeRect(-R * 0.32, -R * 0.34, R * 0.64, R * 0.64);
    ctx.fillStyle = TAPE; ctx.fillRect(R * 0.2, -R * 0.06, R * 0.12, R * 0.12);
    ctx.strokeStyle = TAPE; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(R * 0.26, -R * 0.07, R * 0.045, Math.PI, Math.PI * 2); ctx.stroke();
  } else if (it.kind === 'plan') {
    ctx.fillStyle = '#DCD3BE'; ctx.fillRect(-R * 0.26, -R * 0.18, R * 0.52, R * 0.36);
    ctx.fillStyle = '#3F6FB0'; ctx.fillRect(-R * 0.22, -R * 0.14, R * 0.44, R * 0.28);
    ctx.strokeStyle = PAPER; ctx.lineWidth = 1.2; ctx.beginPath();
    ctx.moveTo(-R * 0.16, -R * 0.08); ctx.lineTo(R * 0.06, -R * 0.08); ctx.lineTo(R * 0.06, R * 0.06); ctx.moveTo(-R * 0.16, R * 0.06); ctx.lineTo(R * 0.14, R * 0.06); ctx.moveTo(-R * 0.04, -R * 0.08); ctx.lineTo(-R * 0.04, R * 0.06); ctx.stroke();
    ctx.fillStyle = TAPE_HI; ctx.beginPath(); ctx.arc(R * 0.12, -R * 0.04, R * 0.03, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(143,180,214,.6)'; ctx.beginPath(); ctx.arc(0, 0, R * 0.36 + Math.sin(t / 250) * 2, 0, Math.PI * 2); ctx.stroke();
  } else if (it.kind === 'cuffs') {
    // zip cuffs: two black loops and the strap between them
    ctx.strokeStyle = '#0A0910'; ctx.lineWidth = Math.max(2, R * 0.1);
    ctx.beginPath(); ctx.ellipse(-R * 0.13, 0, R * 0.14, R * 0.18, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(R * 0.13, 0, R * 0.14, R * 0.18, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#C9D6E4'; ctx.lineWidth = Math.max(1, R * 0.035);
    ctx.beginPath(); ctx.ellipse(-R * 0.13, 0, R * 0.14, R * 0.18, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(R * 0.13, 0, R * 0.14, R * 0.18, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#0A0910'; ctx.fillRect(-R * 0.04, -R * 0.06, R * 0.08, R * 0.12);
    ctx.strokeStyle = 'rgba(143,180,214,.45)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, R * 0.42 + Math.sin(t / 240) * 1.5, 0, Math.PI * 2); ctx.stroke();
  } else if (it.kind === 'flash') {
    // a road flare: a red stick, a cap, a spitting white tip
    ctx.save(); ctx.rotate(-0.5);
    ctx.fillStyle = '#C8332B'; ctx.fillRect(-R * 0.06, -R * 0.26, R * 0.12, R * 0.48);
    ctx.fillStyle = '#7A1E19'; ctx.fillRect(-R * 0.06, -R * 0.26, R * 0.04, R * 0.48);
    ctx.fillStyle = PAPER; ctx.fillRect(-R * 0.06, R * 0.02, R * 0.12, R * 0.05);
    ctx.fillStyle = '#2B3142'; ctx.fillRect(-R * 0.07, R * 0.18, R * 0.14, R * 0.07);
    const burn = 0.6 + 0.4 * Math.sin(t / 130);
    ctx.fillStyle = `rgba(255,250,235,${burn.toFixed(2)})`; ctx.beginPath(); ctx.arc(0, -R * 0.28, R * 0.06, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `rgba(255,120,90,${(0.6 * burn).toFixed(2)})`; ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.42; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.1, -R * 0.28 + Math.sin(a) * R * 0.1); ctx.lineTo(Math.cos(a) * R * 0.22, -R * 0.28 + Math.sin(a) * R * 0.22); ctx.stroke(); }
    ctx.restore();
  }
  ctx.restore();
}

/* ======================================================================= the stick and the button */
function drawControls(t) {
  const b = btn();
  const down = input.go || (performance.now() - input.lit) < 140;
  const label = sim.state === 'ready' || sim.state === 'between' ? 'GO' : sim.state !== 'run' ? '' : sim.pickup ? 'OK' : sim.atDoor >= 0 ? 'OPEN' : sim.p.cuffs ? 'CUFF' : sim.p.flash ? 'FLARE' : '';
  ctx.globalAlpha = sim.state === 'over' ? 0.4 : 1;
  ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fillStyle = down ? TAPE_HI : 'rgba(255,210,63,.2)'; ctx.fill(); ctx.strokeStyle = TAPE; ctx.lineWidth = 2.5; ctx.stroke();
  if (label === 'FLARE' || label === 'GO') { ctx.fillStyle = 'rgba(255,230,128,.28)'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 6 + Math.sin(t / 150) * 3, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = down ? '#120E18' : TAPE_HI; ctx.font = big(18); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, b.x, b.y + 1); ctx.textBaseline = 'alphabetic';
  ctx.globalAlpha = 1;
  // the frame got here, so the buttons it drew are the live ones now
  tapZones.length = 0; for (const z of staged) tapZones.push(z);
  const sh = stickHome();
  if (input.stick) {
    ctx.strokeStyle = 'rgba(255,210,63,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(input.stick.x, input.stick.y, 40, 0, Math.PI * 2); ctx.stroke();
    const dx = input.stick.cx - input.stick.x, dy = input.stick.cy - input.stick.y, m = Math.min(1, Math.hypot(dx, dy) / 40), ang = Math.atan2(dy, dx);
    ctx.fillStyle = TAPE_HI; ctx.beginPath(); ctx.arc(input.stick.x + Math.cos(ang) * 40 * m, input.stick.y + Math.sin(ang) * 40 * m, 16, 0, Math.PI * 2); ctx.fill();
  } else { ctx.strokeStyle = 'rgba(152,162,184,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sh.x, sh.y, 40, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = 'rgba(152,162,184,.38)'; ctx.beginPath(); ctx.arc(sh.x, sh.y, 14, 0, Math.PI * 2); ctx.fill(); }
}

/* ======================================================================= the goggles
   A first-person view of the same grid the plan draws, cast column by column. It decides nothing: it reads the
   sim and paints it. Image intensifiers amplify whatever light there is, so a guard's torch coming round a corner
   blooms the tube, and one right on top of you whites it out: then the plan is all you have. */
const FOV = Math.PI / 2.5;
let camAng = 0, camSet = false, lastFace = 1;
const depth = new Float32Array(256);
const TAG = { register: 'EVIDENCE', case: 'LOCKER', safe: 'CAGE', plan: 'FLOOR PLAN', flash: 'FLARE', cuffs: 'CUFFS' };
function drawPOV(t) {
  const x0 = povX0, x1 = povX1, y0 = povY0, y1 = povY1;
  const h = y1 - y0, w = x1 - x0;
  if (h < 50 || w < 60) return;
  const P = sim.p, g = sim.g;
  if (P.dir) lastFace = P.dir;
  const facing = P.dir || P.want || lastFace;
  const want = [0, 0, Math.PI / 2, Math.PI, -Math.PI / 2][facing] || 0;
  if (!camSet) { camAng = want; camSet = true; } else { let d = want - camAng; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; camAng += d * 0.22; }
  let near = 99, chasing = false;
  for (const gd of sim.guards) {
    if (gd.stun > 0 || gd.out) continue;
    const dx = gd.x - P.x, dy = gd.y - P.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d < near) near = d;
    if (gd.chase > 0) chasing = true;
  }
  const bloom = Math.max(0, Math.min(1, 1 - (near - 1.4) / 5.2));
  const blind = Math.max(0, Math.min(1, (near < 2.2 ? (2.2 - near) / 1.1 : 0)));
  const gain = 1 + bloom * 1.5;
  ctx.save();
  ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();
  const air = ctx.createLinearGradient(0, y0, 0, y1);
  air.addColorStop(0, '#020805'); air.addColorStop(0.5, '#04120A'); air.addColorStop(1, '#020A06');
  ctx.fillStyle = air; ctx.fillRect(x0, y0, w, h);
  const mid = y0 + h * 0.5;
  const COLS = Math.min(depth.length, Math.max(40, Math.floor(w / 3)));
  const cw = w / COLS, tanH = Math.tan(FOV / 2);
  for (let i = 0; i < COLS; i++) {
    const cxn = ((i + 0.5) / COLS) * 2 - 1, ang = camAng + Math.atan(cxn * tanH);
    const dx = Math.cos(ang), dy = Math.sin(ang);
    let mx = Math.floor(P.x), my = Math.floor(P.y);
    const ddx = dx === 0 ? 1e9 : Math.abs(1 / dx), ddy = dy === 0 ? 1e9 : Math.abs(1 / dy);
    let stepX, stepY, sdx, sdy;
    if (dx < 0) { stepX = -1; sdx = (P.x - mx) * ddx; } else { stepX = 1; sdx = (mx + 1 - P.x) * ddx; }
    if (dy < 0) { stepY = -1; sdy = (P.y - my) * ddy; } else { stepY = 1; sdy = (my + 1 - P.y) * ddy; }
    let side = 0, hit = false;
    for (let n = 0; n < 40 && !hit; n++) {
      if (sdx < sdy) { sdx += ddx; mx += stepX; side = 0; } else { sdy += ddy; my += stepY; side = 1; }
      if (mx < 0 || my < 0 || mx >= GW || my >= GH || g[my][mx] !== 0) hit = true;
    }
    const dist = side === 0 ? sdx - ddx : sdy - ddy;
    const perp = Math.max(0.12, dist * Math.cos(ang - camAng));
    depth[i] = perp;
    const lineH = Math.min(h * 2.4, h / perp), top1 = mid - lineH / 2, bot1 = mid + lineH / 2;
    const wx = side === 0 ? P.y + perp * dy : P.x + perp * dx;
    const seam = Math.abs((wx - Math.floor(wx)) - 0.5) > 0.46;
    let v = Math.max(0, Math.min(0.88, (0.95 / (0.34 + perp * 1.4)) * gain)) * (side === 1 ? 0.66 : 1);
    if (seam) v *= 0.6;
    const X = x0 + i * cw;
    ctx.fillStyle = 'rgb(' + Math.round(16 * v) + ',' + Math.round(158 * v) + ',' + Math.round(82 * v) + ')';
    ctx.fillRect(X, top1, cw + 1, bot1 - top1);
    // a shelf along one wall and a pipe along the top of the other: a basement corridor
    const dh = Math.min(lineH, h * 1.15);
    ctx.fillStyle = 'rgba(0,0,0,.42)';
    ctx.fillRect(X, mid + dh * 0.2, cw + 1, Math.max(1, dh * 0.04));
    ctx.fillRect(X, mid - dh * 0.32, cw + 1, Math.max(1, dh * 0.032));
    ctx.fillStyle = 'rgba(150,255,190,' + (0.13 * v).toFixed(3) + ')';
    ctx.fillRect(X, mid + dh * 0.2 - Math.max(1, dh * 0.014), cw + 1, Math.max(1, dh * 0.014));
    ctx.fillRect(X, mid - dh * 0.32 - Math.max(1, dh * 0.012), cw + 1, Math.max(1, dh * 0.012));
    ctx.fillStyle = 'rgba(0,0,0,.5)';
    ctx.fillRect(X, bot1 - Math.max(1, lineH * 0.03), cw + 1, Math.max(1, lineH * 0.03));
    ctx.fillRect(X, top1, cw + 1, Math.max(1, lineH * 0.05));
    const fg = ctx.createLinearGradient(0, bot1, 0, y1);
    fg.addColorStop(0, 'rgba(16,120,66,' + (0.3 * v).toFixed(3) + ')'); fg.addColorStop(1, 'rgba(4,26,14,0)');
    ctx.fillStyle = fg; ctx.fillRect(X, bot1, cw + 1, y1 - bot1);
    const cg = ctx.createLinearGradient(0, top1, 0, y0);
    cg.addColorStop(0, 'rgba(12,90,50,' + (0.22 * v).toFixed(3) + ')'); cg.addColorStop(1, 'rgba(3,20,11,0)');
    ctx.fillStyle = cg; ctx.fillRect(X, y0, cw + 1, top1 - y0);
  }
  // the floor tiles running under you: moving is what tells you the corridor isn't a picture
  {
    const along = Math.abs(Math.cos(camAng)) > 0.5 ? P.x : P.y, frac = along - Math.floor(along);
    for (let k = 1; k <= 9; k++) {
      const d = k - frac;
      if (d < 0.35) continue;
      const yy = mid + (h * 0.5) / d, a = Math.max(0, 0.24 - d * 0.024) * gain;
      if (yy > y1 || a <= 0.004) continue;
      ctx.fillStyle = 'rgba(120,255,170,' + a.toFixed(3) + ')'; ctx.fillRect(x0, yy, w, 1);
      const yc = mid - (h * 0.5) / d;
      if (yc > y0) { ctx.fillStyle = 'rgba(90,220,140,' + (a * 0.5).toFixed(3) + ')'; ctx.fillRect(x0, yc, w, 1); }
    }
  }
  // what's standing in the corridor
  const c = Math.cos(camAng), sn = Math.sin(camAng);
  const boards = [];
  for (const it of sim.items) if (!it.got) boards.push({ x: it.x + 0.5, y: it.y + 0.5, kind: it.kind, item: true });
  for (const gd of sim.guards) if (gd.stun <= 0 && !gd.out) boards.push({ x: gd.x, y: gd.y, guard: true, chase: gd.chase > 0 });
  EXITS.forEach((e, i) => { if (sim.planFound && i === sim.trueExit) boards.push({ x: e.x + 0.5, y: e.y + 0.5, exit: true }); });
  const shots = [];
  for (const b of boards) {
    const rx = b.x - P.x, ry = b.y - P.y, fwd = rx * c + ry * sn, rgt = -rx * sn + ry * c;
    if (fwd <= 0.25) continue;
    const px = x0 + w / 2 + (rgt / fwd / tanH) * (w / 2);
    if (px < x0 - 60 || px > x1 + 60) continue;
    const col = Math.floor(((px - x0) / w) * COLS);
    if (col >= 0 && col < COLS && depth[col] < fwd - 0.15) continue;
    shots.push({ ...b, px, fwd, sz: Math.min(h * 1.4, h / fwd) });
  }
  shots.sort((a, b) => b.fwd - a.fwd);
  for (const b of shots) {
    const yb = mid + b.sz * 0.5, v = Math.max(0.12, Math.min(1, 1.4 / (0.5 + b.fwd)));
    if (b.guard) {
      const glow = ctx.createRadialGradient(b.px, mid, 1, b.px, mid, b.sz * 1.1);
      glow.addColorStop(0, 'rgba(220,255,220,' + (0.5 * v).toFixed(3) + ')'); glow.addColorStop(1, 'rgba(180,255,190,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(b.px, mid, b.sz * 1.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(4,20,10,.9)';
      ctx.fillRect(b.px - b.sz * 0.14, mid - b.sz * 0.18, b.sz * 0.28, b.sz * 0.68);
      ctx.beginPath(); ctx.arc(b.px, mid - b.sz * 0.26, b.sz * 0.11, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(b.px - b.sz * 0.15, mid - b.sz * 0.36, b.sz * 0.3, b.sz * 0.05);           // the cap's brim
      ctx.fillStyle = b.chase ? 'rgba(255,240,220,.95)' : 'rgba(230,255,230,.8)';
      ctx.beginPath(); ctx.arc(b.px + b.sz * 0.16, mid - b.sz * 0.02, b.sz * 0.06, 0, Math.PI * 2); ctx.fill();
    } else if (b.exit) {
      ctx.fillStyle = 'rgba(120,255,170,' + (0.5 * v).toFixed(3) + ')';
      ctx.fillRect(b.px - b.sz * 0.22, mid - b.sz * 0.42, b.sz * 0.44, b.sz * 0.84);
      ctx.fillStyle = 'rgba(220,255,230,.9)'; ctx.font = font(800, Math.max(8, b.sz * 0.14)); ctx.textAlign = 'center'; ctx.fillText('WAY OUT', b.px, mid);
    } else {
      // boxes on a shelf
      const w2 = b.sz * 0.2, hh = b.sz * 0.24;
      ctx.fillStyle = 'rgba(10,60,34,.85)'; ctx.fillRect(b.px - w2 * 1.6, yb - hh * 0.28, w2 * 3.2, hh * 0.16);
      ctx.fillStyle = 'rgba(150,255,190,' + (0.5 * v).toFixed(3) + ')';
      ctx.fillRect(b.px - w2 * 1.45, yb - hh * 1.28, w2 * 1.4, hh);
      ctx.fillRect(b.px + w2 * 0.1, yb - hh * 1.08, w2 * 1.3, hh * 0.8);
      ctx.fillStyle = 'rgba(4,30,16,' + (0.6 * v).toFixed(3) + ')';
      ctx.fillRect(b.px - w2 * 1.2, yb - hh * 0.95, w2 * 0.9, hh * 0.18); ctx.fillRect(b.px + w2 * 0.3, yb - hh * 0.8, w2 * 0.9, hh * 0.16);
      ctx.fillStyle = 'rgba(220,255,230,' + (0.75 * v).toFixed(3) + ')';
      ctx.font = font(800, Math.max(7, b.sz * 0.1)); ctx.textAlign = 'center';
      ctx.fillText(TAG[b.kind] || 'EVIDENCE', b.px, yb + hh * 0.5);
    }
  }
  // the tube itself: scanlines, grain, the ring of the eyepiece, and the light coming the other way
  ctx.fillStyle = 'rgba(0,0,0,.18)';
  for (let y = y0; y < y1; y += 3) ctx.fillRect(x0, y, w, 1);
  const grain = mulberry32(Math.floor(t / 90) >>> 0);
  ctx.fillStyle = 'rgba(190,255,205,.06)';
  for (let n = 0; n < 70; n++) ctx.fillRect(x0 + grain() * w, y0 + grain() * h, 1.5, 1.5);
  const eye = ctx.createRadialGradient(x0 + w / 2, mid, Math.min(w, h) * 0.3, x0 + w / 2, mid, Math.max(w, h) * 0.62);
  eye.addColorStop(0, 'rgba(0,0,0,0)'); eye.addColorStop(1, 'rgba(0,0,0,.92)');
  ctx.fillStyle = eye; ctx.fillRect(x0, y0, w, h);
  if (bloom > 0.02) { ctx.fillStyle = 'rgba(190,255,205,' + (bloom * 0.22).toFixed(3) + ')'; ctx.fillRect(x0, y0, w, h); }
  if (blind > 0.01) {
    ctx.fillStyle = 'rgba(232,255,238,' + (blind * 0.94).toFixed(3) + ')'; ctx.fillRect(x0, y0, w, h);
    ctx.fillStyle = 'rgba(10,30,18,' + (0.8 * blind).toFixed(3) + ')'; ctx.textAlign = 'center';
    ctx.font = big(Math.max(16, w * 0.08)); ctx.fillText('WHITED OUT', x0 + w / 2, mid - 4);
    ctx.font = font(800, 10); ctx.fillText('READ THE PLAN', x0 + w / 2, mid + 14);
  } else if (bloom > 0.35) {
    ctx.fillStyle = 'rgba(220,255,225,.9)'; ctx.font = font(800, 11); ctx.textAlign = 'center';
    ctx.fillText(chasing ? 'THEY’VE SEEN YOU' : 'SOMEBODY’S COMING', x0 + w / 2, y0 + 30);
  }
  ctx.strokeStyle = 'rgba(120,255,170,.25)'; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
  ctx.fillStyle = 'rgba(140,255,180,.6)'; ctx.font = font(800, 9); ctx.textAlign = 'left';
  ctx.fillText('NIGHT VISION · ' + (facing === 1 ? 'E' : facing === 2 ? 'S' : facing === 3 ? 'W' : 'N') + ' · GAIN ' + Math.round(gain * 100) + '%', x0 + 8, y0 + 14);
  ctx.restore();
  return { bloom, blind };
}

/* ======================================================================= the column under the goggles
   What's out the door, what's in your bag, what you have to spend, and the radar: nine tiles of floor around you,
   an arm that goes round every four seconds, and a blip for every guard it passes, lit or not. */
function drawScope(cx, cy, R, t) {
  if (R < 18) return;
  const P = sim.p, g = sim.g;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = 'rgba(4,10,8,.95)'; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  const TILES = 9, k = (R * 2) / TILES;
  const mx = (x) => cx + (x - P.x) * k, my = (y) => cy + (y - P.y) * k;
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    if (g[y][x] !== 0) continue;
    const X = mx(x), Y = my(y);
    if (X < cx - R - k || X > cx + R || Y < cy - R - k || Y > cy + R) continue;
    ctx.fillStyle = 'rgba(87,216,160,.11)'; ctx.fillRect(X, Y, k + 1, k + 1);
  }
  for (const it of sim.items) if (!it.got) { ctx.fillStyle = 'rgba(255,210,63,.5)'; ctx.fillRect(mx(it.x) + k * 0.34, my(it.y) + k * 0.34, k * 0.32, k * 0.32); }
  EXITS.forEach((e, n) => { if (!(sim.planFound && n === sim.trueExit)) return; ctx.fillStyle = 'rgba(255,230,128,.85)'; ctx.fillRect(mx(e.x) + k * 0.2, my(e.y) + k * 0.2, k * 0.6, k * 0.6); });
  const SWEEP = 4000, ang = ((t % SWEEP) / SWEEP) * Math.PI * 2 - Math.PI / 2;
  const gsw = ctx.createLinearGradient(cx, cy, cx + Math.cos(ang) * R, cy + Math.sin(ang) * R);
  gsw.addColorStop(0, 'rgba(87,216,160,.42)'); gsw.addColorStop(1, 'rgba(87,216,160,0)');
  ctx.strokeStyle = gsw; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R); ctx.stroke();
  for (const gd of sim.guards) {
    if (gd.out) continue;
    const GX = mx(gd.x), GY = my(gd.y);
    let d = ang - Math.atan2(GY - cy, GX - cx);
    while (d < 0) d += Math.PI * 2; while (d >= Math.PI * 2) d -= Math.PI * 2;
    if (d < 0.16) blip.set(gd, t);
    const at = blip.get(gd), age = at == null ? 2 : (t - at) / 2600;
    if (age >= 1 || age < 0) continue;
    const al = (1 - age) * 0.95, col = gd.chase > 0 ? '255,90,90' : '87,216,160';
    ctx.fillStyle = `rgba(${col},${al.toFixed(3)})`;
    ctx.beginPath(); ctx.arc(GX, GY, Math.max(2.5, k * 0.24), 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `rgba(${col},${(al * 0.4).toFixed(3)})`; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(GX, GY, Math.max(3, k * 0.24) + age * k * 1.3, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = TAPE_HI; ctx.beginPath(); ctx.arc(cx, cy, Math.max(2.5, k * 0.22), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(87,216,160,.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(87,216,160,.16)'; ctx.beginPath(); ctx.arc(cx, cy, R * 0.55, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();
  ctx.fillStyle = 'rgba(87,216,160,.75)'; ctx.font = font(800, 8); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const lr = R - 6;
  ctx.fillText('N', cx, cy - lr); ctx.fillText('S', cx, cy + lr); ctx.fillText('W', cx - lr, cy); ctx.fillText('E', cx + lr, cy);
  ctx.textBaseline = 'alphabetic';
}
function drawStats() {
  const x0 = statX0, y0 = statY0, w = statX1 - statX0, h = statY1 - statY0;
  if (w < 90 || h < 60) return;
  const P = sim.p;
  ctx.save();
  ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();
  ctx.fillStyle = 'rgba(11,15,26,.78)'; ctx.fillRect(x0, y0, w, h);
  ctx.strokeStyle = 'rgba(255,210,63,.2)'; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
  const pad = 9;
  let y = y0 + 17;
  const row = (label, value, colour) => {
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(152,162,184,.8)'; ctx.font = font(800, 9); ctx.fillText(label, x0 + pad, y);
    ctx.textAlign = 'right'; ctx.fillStyle = colour || PAPER; ctx.font = big(19); ctx.fillText(value, x0 + w - pad, y + 1);
    y += 20;
  };
  row('OUT THE DOOR', pts(sim.banked), TAPE_HI);
  row('IN YOUR BAG', P.carrying ? pts(P.carrying) : '—', P.carrying ? ALARM : 'rgba(152,162,184,.5)');
  ctx.fillStyle = 'rgba(255,210,63,.15)'; ctx.fillRect(x0 + pad, y - 10, w - pad * 2, 1);
  y += 2;
  const bandTop = y, bandH = Math.max(30, (y0 + h - 20) - bandTop);
  const R = Math.max(16, Math.min(Math.floor(bandH / 2) - 4, Math.floor(w * 0.23)));
  drawScope(x0 + pad + R, bandTop + Math.floor(bandH / 2) - 2, R, performance.now());
  const rightEdge = x0 + w - pad, cx0 = x0 + pad + R * 2 + 12, cw = Math.max(40, rightEdge - cx0);
  const srow = (label, value, colour) => {
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(152,162,184,.8)'; ctx.font = font(800, 8); ctx.fillText(label, cx0, y);
    const room = Math.max(22, cw - ctx.measureText(label).width - 7);
    ctx.textAlign = 'right'; ctx.fillStyle = colour || PAPER;
    let f = 11; const v = String(value);
    for (;;) { ctx.font = font(800, f); if (f <= 7 || ctx.measureText(v).width <= room) break; f -= 0.5; }
    ctx.fillText(v, cx0 + cw, y);
    y += 15;
  };
  const flares = (sim.carried - sim.flashesUsed) + (P.flash ? 1 : 0), worn = P.disguise > 0;
  const dim = 'rgba(152,162,184,.5)';
  y = bandTop + 8;
  srow('CAGE KEY', P.key ? 'IN HAND' : 'NONE', P.key ? TAPE_HI : dim);
  srow('ZIP CUFFS', P.cuffs ? 'IN HAND' : worn ? `UNIFORM ${Math.ceil(P.disguise)}S` : 'NONE', P.cuffs || worn ? '#8FB4D6' : dim);
  srow('FLARES', flares > 0 ? String(flares) : 'NONE', flares > 0 ? TAPE_HI : dim);
  srow('FLOOR PLAN', sim.planFound ? 'READ' : 'NOT YET', sim.planFound ? TAPE_HI : dim);
  srow('BREAK-IN', Math.min(SPAWNS, sim.spawnNo + 1) + ' OF ' + SPAWNS, PAPER);
  y = Math.max(y, bandTop + bandH);
  const tf = Math.max(0, Math.min(1, sim.secs / sim.D.secs));
  const ly = Math.min(y0 + h - 13, y + 2);
  ctx.textAlign = 'left'; ctx.fillStyle = tf < 0.25 ? ALARM : 'rgba(152,162,184,.8)'; ctx.font = font(800, 9);
  ctx.fillText(Math.ceil(Math.max(0, sim.secs)) + 'S LEFT', x0 + pad, ly);
  if (sim.alarm > 0) { ctx.textAlign = 'right'; ctx.fillStyle = ALARM; ctx.fillText('SEEN!', rightEdge, ly); }
  const by = ly + 4;
  ctx.fillStyle = 'rgba(152,162,184,.18)'; ctx.fillRect(x0 + pad, by, w - pad * 2, 4);
  ctx.fillStyle = tf < 0.25 ? ALARM : TAPE; ctx.fillRect(x0 + pad, by, (w - pad * 2) * tf, 4);
  ctx.restore();
}

/* ======================================================================= the plan: furniture
   Cosmetic only, and the same every time for a floor (its own seeded roll, never the sim's). */
let dressKey = null, dress = null;
function dressFloor() {
  const key = seed + ':' + sim.spawnNo;
  if (dressKey === key) return dress;
  const r = mulberry32((seed ^ (sim.spawnNo * 0x9E37)) >>> 0);
  const free = [];
  for (let y = 1; y < GH - 1; y++) for (let x = 1; x < GW - 1; x++) {
    if (sim.g[y][x] !== 0) continue;
    if (EXITS.some((e) => Math.abs(e.x - x) + Math.abs(e.y - y) <= 1)) continue;
    if (x <= ENTRANCE.x + 1 && Math.abs(y - ENTRANCE.y) <= 1) continue;
    if (sim.items.some((it) => it.x === x && it.y === y)) continue;
    free.push([x, y]);
  }
  const take = () => free.splice(Math.floor(r() * free.length), 1)[0];
  const lamps = [], props = [];
  for (let i = 0; i < 5 && free.length; i++) { const t = take(); if (t) lamps.push(t); }
  for (const k of ['cabinet', 'boxes', 'cart', 'desk', 'cabinet', 'boxes', 'chair']) { const t = take(); if (t) props.push({ x: t[0], y: t[1], kind: k, a: r() }); }
  dressKey = key; dress = { lamps, props };
  return dress;
}
function drawProp(pr, X, Y, R) {
  if (pr.kind === 'cabinet') {
    // a filing cabinet, four drawers
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(X - R * 0.2, Y + R * 0.22, R * 0.42, R * 0.06);
    ctx.fillStyle = '#5A6478'; ctx.fillRect(X - R * 0.2, Y - R * 0.3, R * 0.4, R * 0.52);
    ctx.fillStyle = '#3E4658'; for (let i = 0; i < 4; i++) ctx.fillRect(X - R * 0.17, Y - R * 0.27 + i * R * 0.125, R * 0.34, R * 0.1);
    ctx.fillStyle = '#B9C2D2'; for (let i = 0; i < 4; i++) ctx.fillRect(X - R * 0.05, Y - R * 0.24 + i * R * 0.125, R * 0.1, R * 0.025);
  } else if (pr.kind === 'boxes') {
    // a stack of archive boxes on the floor
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(X - R * 0.26, Y + R * 0.16, R * 0.54, R * 0.08);
    box(X - R * 0.26, Y - R * 0.06, R * 0.28, R * 0.22, '#B88F58'); box(X + R * 0.0, Y - R * 0.02, R * 0.26, R * 0.2, '#C9A26B');
    box(X - R * 0.16, Y - R * 0.28, R * 0.28, R * 0.22, '#C9A26B');
  } else if (pr.kind === 'cart') {
    // an evidence cart with a box riding on it
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(X - R * 0.3, Y + R * 0.2, R * 0.6, R * 0.06);
    ctx.fillStyle = '#7A8496'; ctx.fillRect(X - R * 0.3, Y + R * 0.02, R * 0.6, R * 0.06); ctx.fillRect(X - R * 0.3, Y - R * 0.2, R * 0.6, R * 0.05);
    ctx.fillRect(X - R * 0.3, Y - R * 0.2, R * 0.04, R * 0.32); ctx.fillRect(X + R * 0.26, Y - R * 0.2, R * 0.04, R * 0.32);
    ctx.fillStyle = '#1A1A22'; ctx.beginPath(); ctx.arc(X - R * 0.22, Y + R * 0.15, R * 0.05, 0, Math.PI * 2); ctx.arc(X + R * 0.22, Y + R * 0.15, R * 0.05, 0, Math.PI * 2); ctx.fill();
    box(X - R * 0.14, Y - R * 0.36, R * 0.28, R * 0.17, '#C9A26B');
  } else if (pr.kind === 'desk') {
    // the night desk: a lamp, a stack of forms, a cold coffee
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(X - R * 0.34, Y + R * 0.16, R * 0.68, R * 0.08);
    ctx.fillStyle = '#3A3226'; ctx.fillRect(X - R * 0.36, Y - R * 0.2, R * 0.72, R * 0.38);
    ctx.fillStyle = '#4A4030'; ctx.fillRect(X - R * 0.36, Y - R * 0.2, R * 0.72, R * 0.06);
    ctx.fillStyle = '#E8E2D2'; ctx.fillRect(X - R * 0.24, Y - R * 0.12, R * 0.2, R * 0.16);
    ctx.fillStyle = '#E8433A'; ctx.fillRect(X - R * 0.24, Y - R * 0.12, R * 0.2, R * 0.03);
    ctx.fillStyle = '#F2EEE4'; ctx.beginPath(); ctx.arc(X + R * 0.18, Y - R * 0.02, R * 0.06, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5A3A1E'; ctx.beginPath(); ctx.arc(X + R * 0.18, Y - R * 0.02, R * 0.04, 0, Math.PI * 2); ctx.fill();
  } else {
    // an office chair, pushed back
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(X, Y + R * 0.16, R * 0.2, R * 0.07, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#20242E'; ctx.beginPath(); ctx.arc(X, Y, R * 0.17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2E3442'; ctx.fillRect(X - R * 0.17, Y - R * 0.24, R * 0.34, R * 0.1);
  }
}

/* ======================================================================= the frame */
let staged2 = null;
function menuButton(x, y, w, h, text, primary) {
  ctx.fillStyle = primary ? TAPE : 'rgba(255,210,63,.14)'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = primary ? '#120E18' : TAPE; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = primary ? '#120E18' : TAPE_HI; ctx.font = big(20); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x + w / 2, y + h / 2 + 1); ctx.textBaseline = 'alphabetic';
}
function draw() {
  if (W < 2 || H < 2) return;
  const t = performance.now(), g = sim.g, P = sim.p;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#06080E'; ctx.fillRect(0, 0, W, H);
  const gog = drawPOV(t) || { bloom: 0, blind: 0 };
  drawStats();

  // ---- the plan of the floor
  ctx.save();
  ctx.beginPath(); ctx.rect(mapX0 - 5, mapY0 - 5, mapX1 - mapX0 + 10, mapY1 - mapY0 + 10); ctx.clip();
  applyZoom();
  const HZ = Z * 0.3, sx = (x) => ox + x * Z, sy = (y) => oy + y * Z;
  const D = dressFloor();
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (g[y][x] === 0) {
    const X = sx(x), Y = sy(y);
    // linoleum, the way every station basement has it
    ctx.fillStyle = (x + y) % 2 ? '#1B2234' : '#161C2C'; ctx.fillRect(X, Y, Z + 1, Z + 1);
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(X, Y + Z - 1, Z + 1, 1); ctx.fillRect(X + Z - 1, Y, 1, Z + 1);
    ctx.fillStyle = 'rgba(143,180,214,.045)'; ctx.fillRect(X + 1, Y + 1, Z * 0.34, 1);
    if (g[y - 1] && g[y - 1][x] !== 0) { ctx.fillStyle = 'rgba(30,36,50,.9)'; ctx.fillRect(X, Y, Z + 1, Z * 0.1); }
  }
  D.lamps.forEach(([lx, ly]) => {
    const X = sx(lx) + Z / 2, Y = sy(ly) + Z / 2;
    const gl = ctx.createRadialGradient(X, Y, Z * 0.1, X, Y, Z * 1.7);
    gl.addColorStop(0, 'rgba(210,230,255,.12)'); gl.addColorStop(1, 'rgba(210,230,255,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(X, Y, Z * 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(220,235,255,.45)'; ctx.fillRect(X - Z * 0.18, Y - Z * 0.03, Z * 0.36, Z * 0.06);
  });
  D.props.forEach((pr) => drawProp(pr, sx(pr.x) + Z / 2, sy(pr.y) + Z / 2, Z));
  EXITS.forEach((e, i) => {
    const X = sx(e.x), Y = sy(e.y), lit = sim.planFound && i === sim.trueExit, dim = sim.planFound && !lit;
    ctx.fillStyle = lit ? `rgba(255,230,128,${0.5 + 0.35 * Math.sin(t / 160)})` : dim ? 'rgba(255,90,90,.3)' : 'rgba(255,210,63,.26)';
    ctx.fillRect(X + Z * 0.1, Y + Z * 0.1, Z * 0.8, Z * 0.8); ctx.strokeStyle = lit ? TAPE_HI : dim ? ALARM : TAPE; ctx.lineWidth = 2.5; ctx.strokeRect(X + Z * 0.1, Y + Z * 0.1, Z * 0.8, Z * 0.8);
    ctx.fillStyle = lit ? '#120E18' : dim ? ALARM : TAPE; ctx.font = big(Math.max(10, Z * 0.36)); ctx.textAlign = 'center'; ctx.fillText(lit ? 'EXIT' : dim ? 'NO' : '?', X + Z / 2, Y + Z * 0.64);
  });
  ctx.fillStyle = 'rgba(152,162,184,.25)'; ctx.fillRect(sx(ENTRANCE.x) + Z * 0.15, sy(ENTRANCE.y) + Z * 0.15, Z * 0.7, Z * 0.7);
  for (const it of sim.items) if (!it.got) drawItem(it, sx(it.x + 0.5), sy(it.y + 0.5), Z, t);
  for (const gd of sim.guards) {
    if (gd.stun > 0 || gd.out) continue;
    const [dx, dy] = DIRS[gd.dir], X = sx(gd.x), Y = sy(gd.y);
    const grad = ctx.createRadialGradient(X, Y, Z * 0.2, X + dx * Z * 2, Y + dy * Z * 2, Z * 2.8);
    grad.addColorStop(0, gd.chase > 0 ? 'rgba(255,90,90,.3)' : 'rgba(255,230,128,.22)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X + (dx * 4 - dy * 1.4) * Z, Y + (dy * 4 + dx * 1.4) * Z); ctx.lineTo(X + (dx * 4 + dy * 1.4) * Z, Y + (dy * 4 - dx * 1.4) * Z); ctx.closePath(); ctx.fill();
  }
  const rows = new Map(); const put = (y, fn) => { const k = Math.floor(y); if (!rows.has(k)) rows.set(k, []); rows.get(k).push(fn); };
  for (const gd of sim.guards) if (!gd.out) put(gd.y, () => drawGuard(sx(gd.x), sy(gd.y), Z * 0.95, gd.dir, gd.chase > 0, gd.stun > 0, t));
  if (P.dir) lastFace = P.dir; const facing = P.dir || P.want || lastFace;
  put(P.y, () => drawThief(sx(P.x), sy(P.y), Z * 0.95, facing, P.dir !== 0, P.carrying, t));
  for (let y = 0; y < GH; y++) {
    for (let x = 0; x < GW; x++) if (g[y][x] !== 0) {
      const X = sx(x), Y = sy(y);
      // cinder block: a dark face, a lit top, a shaded right edge
      ctx.fillStyle = '#1E2433'; ctx.fillRect(X, Y + Z - HZ, Z + 1, HZ); ctx.fillStyle = '#3A4258'; ctx.fillRect(X, Y - HZ, Z + 1, Z);
      ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(X, Y - HZ, Z + 1, Z * 0.14);
      ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(X + Z - Z * 0.14, Y - HZ, Z * 0.14, Z);
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(X, Y - HZ + Z * 0.48, Z + 1, 1);
      ctx.strokeStyle = 'rgba(150,165,195,.55)'; ctx.lineWidth = 1.2; ctx.strokeRect(X + 0.6, Y - HZ + 0.6, Z - 0.2, Z - 0.2);
    }
    (rows.get(y) || []).forEach((fn) => fn());
  }
  // lights off, but the floor is a dim outline so the plan always reads
  if (!light || light.width !== cv.width || light.height !== cv.height) { light = document.createElement('canvas'); light.width = cv.width; light.height = cv.height; lctx = light.getContext('2d'); }
  lctx.setTransform(DPR, 0, 0, DPR, 0, 0); lctx.globalCompositeOperation = 'source-over';
  lctx.clearRect(0, 0, W, H);
  lctx.fillStyle = 'rgba(3,4,8,.42)'; lctx.fillRect(0, 0, W, H); lctx.globalCompositeOperation = 'destination-out';
  const PX = sx(P.x), PY = sy(P.y), [fx, fy] = DIRS[facing];
  let gr = lctx.createRadialGradient(PX, PY, 0, PX, PY, Z * 1.8); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); lctx.fillStyle = gr; lctx.beginPath(); lctx.arc(PX, PY, Z * 1.8, 0, Math.PI * 2); lctx.fill();
  const reach = Z * 5, spread = Z * 1.6; gr = lctx.createRadialGradient(PX, PY, Z * 0.3, PX, PY, reach); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  lctx.fillStyle = gr; lctx.beginPath(); lctx.moveTo(PX, PY); lctx.lineTo(PX + fx * reach - fy * spread, PY + fy * reach + fx * spread); lctx.lineTo(PX + fx * reach + fy * spread, PY + fy * reach - fx * spread); lctx.closePath(); lctx.fill();
  for (const gd of sim.guards) { if (gd.stun > 0 || gd.out) continue; const [dx, dy] = DIRS[gd.dir], GX = sx(gd.x), GY = sy(gd.y); gr = lctx.createRadialGradient(GX, GY, Z * 0.2, GX, GY, Z * 3.6); gr.addColorStop(0, 'rgba(0,0,0,.9)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); lctx.fillStyle = gr; lctx.beginPath(); lctx.moveTo(GX, GY); lctx.lineTo(GX + (dx * 3.6 - dy * 1.3) * Z, GY + (dy * 3.6 + dx * 1.3) * Z); lctx.lineTo(GX + (dx * 3.6 + dy * 1.3) * Z, GY + (dy * 3.6 - dx * 1.3) * Z); lctx.closePath(); lctx.fill(); }
  for (const it of sim.items) if (!it.got) { const X = sx(it.x + 0.5), Y = sy(it.y + 0.5); gr = lctx.createRadialGradient(X, Y, 0, X, Y, Z * 0.7); gr.addColorStop(0, 'rgba(0,0,0,.7)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); lctx.fillStyle = gr; lctx.beginPath(); lctx.arc(X, Y, Z * 0.7, 0, Math.PI * 2); lctx.fill(); }
  EXITS.forEach((e, i) => { if (!(sim.planFound && i === sim.trueExit)) return; const X = sx(e.x + 0.5), Y = sy(e.y + 0.5); gr = lctx.createRadialGradient(X, Y, 0, X, Y, Z * 1.6); gr.addColorStop(0, 'rgba(0,0,0,.9)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); lctx.fillStyle = gr; lctx.beginPath(); lctx.arc(X, Y, Z * 1.6, 0, Math.PI * 2); lctx.fill(); });
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(light, 0, 0); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  // where you are, always: on the whole floor a figure is a few pixels, so a ring marks you
  if (!zoomIn) {
    ctx.strokeStyle = 'rgba(255,230,128,.7)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(PX, PY, Z * (0.68 + 0.08 * Math.sin(t / 220)), 0, Math.PI * 2); ctx.stroke();
  }
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.34, W / 2, H / 2, Math.max(W, H) * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.5)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  if (sim.alarm > 0) { ctx.fillStyle = `rgba(255,90,90,${0.2 * sim.alarm})`; ctx.fillRect(0, 0, W, H); }
  if (sim.note) { ctx.fillStyle = ALARM; ctx.font = font(800, Math.max(11, Z * 0.36)); ctx.textAlign = 'center'; ctx.fillText(sim.note.text, PX, PY - Z * 1.3); }
  ctx.restore();
  if (gog.blind > 0.01) { ctx.fillStyle = `rgba(232,255,238,${(gog.blind * 0.1).toFixed(3)})`; ctx.fillRect(mapX0 - 5, mapY0 - 5, mapX1 - mapX0 + 10, mapY1 - mapY0 + 10); }
  ctx.strokeStyle = 'rgba(255,210,63,.2)'; ctx.lineWidth = 1; ctx.strokeRect(mapX0 - 4.5, mapY0 - 4.5, mapX1 - mapX0 + 9, mapY1 - mapY0 + 9);
  ctx.fillStyle = 'rgba(152,162,184,.5)'; ctx.font = font(800, 9); ctx.textAlign = 'left'; ctx.fillText('FLOOR PLAN', mapX0 + 6, mapY0 + 12);
  {
    const lab = zoomIn ? 'CLOSE · TAP FOR ALL' : 'ALL · TAP TO ZOOM';
    ctx.font = font(800, 9); ctx.textAlign = 'right';
    const tw = ctx.measureText(lab).width + 12;
    ctx.fillStyle = 'rgba(5,7,12,.7)'; ctx.fillRect(mapX1 - tw - 4, mapY0 + 2, tw, 14);
    ctx.strokeStyle = 'rgba(87,216,160,.3)'; ctx.lineWidth = 1; ctx.strokeRect(mapX1 - tw - 3.5, mapY0 + 2.5, tw - 1, 13);
    ctx.fillStyle = zoomIn ? 'rgba(87,216,160,.95)' : 'rgba(152,162,184,.8)'; ctx.fillText(lab, mapX1 - 10, mapY0 + 12);
    zoomHit = { x: mapX1 - tw - 8, y: mapY0 - 2, w: tw + 10, h: 22 };
  }

  // ---- the top bar
  const top = hudT;
  ctx.fillStyle = 'rgba(11,15,26,.94)'; ctx.fillRect(0, 0, W, top + 54);
  ctx.textAlign = 'left'; ctx.fillStyle = TAPE_HI; ctx.font = big(26); ctx.fillText(pts(sim.banked), hudL, top + 33);
  ctx.fillStyle = STONE; ctx.font = font(800, 9); ctx.fillText('EVIDENCE OUT', hudL, top + 47);
  const midX = hudL + Math.max(110, ctx.measureText('EVIDENCE OUT').width + 40);
  ctx.font = font(800, 10); ctx.fillStyle = PAPER;
  ctx.fillText(`${sim.D.label.toUpperCase()} FLOOR · BREAK-IN ${Math.min(SPAWNS, sim.spawnNo + 1)} OF ${SPAWNS}`, midX, top + 28);
  ctx.fillStyle = sim.planFound ? TAPE_HI : STONE;
  ctx.fillText(sim.p.disguise > 0 ? `IN UNIFORM · ${Math.ceil(sim.p.disguise)}S` : sim.planFound ? 'WAY OUT KNOWN: THE LIT DOOR' : 'FIND THE FLOOR PLAN', midX, top + 44);
  const tf = Math.max(0, sim.secs / sim.D.secs);
  ctx.fillStyle = tf < 0.25 ? ALARM : TAPE; ctx.fillRect(0, top + 52, W * tf, 3);
  ctx.textAlign = 'right'; ctx.fillStyle = tf < 0.25 ? ALARM : TAPE_HI; ctx.font = big(28); ctx.fillText(Math.ceil(Math.max(0, sim.secs)) + 's', W - Math.max(16, insR), top + 34);

  // ---- a pickup: the floor holds and you see what you found
  if (sim.pickup) {
    const pk = sim.pickup, k = Math.min(1, pk.frames / 18), ease = 1 - Math.pow(1 - k, 3);
    ctx.fillStyle = 'rgba(11,15,26,.74)'; ctx.fillRect(0, top + 54, W, H - top - 54);
    const cx = W / 2, cy = top + 54 + (H - top - 54) / 2, Rr = Math.min(Z * 3.2, 70) * ease, ZZ = Math.min(Z, 22);
    ctx.save(); ctx.translate(cx, cy - ZZ * 1.2); ctx.rotate(Math.sin(t / 400) * 0.04);
    for (let i = 0; i < 6; i++) { const a = t / 600 + i * Math.PI / 3, rr = Rr * 0.8; ctx.fillStyle = `rgba(255,230,128,${0.5 + 0.4 * Math.sin(t / 120 + i)})`; ctx.beginPath(); ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr * 0.5, 3, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#1A2132'; ctx.beginPath(); ctx.ellipse(0, 0, Rr, Rr * 0.62, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = TAPE; ctx.lineWidth = 2.5; ctx.stroke();
    drawItem(pk.item, 0, 0, Rr * 1.4, t);
    ctx.restore();
    ctx.textAlign = 'center'; ctx.fillStyle = STONE; ctx.font = font(800, 11); ctx.fillText(ITEM_KINDS[pk.item.kind].label.toUpperCase(), cx, cy + ZZ * 1.4);
    ctx.fillStyle = TAPE_HI; ctx.font = big(Math.max(30, ZZ * 1.4));
    const shown = pk.cash ? '+' + pts(Math.round(pk.cash * Math.min(1, pk.frames / 40))) : pk.key ? 'The cage key' : pk.plan ? 'The floor plan' : pk.flash ? 'A road flare' : pk.cuffs ? 'Zip cuffs' : '';
    ctx.fillText(shown, cx, cy + ZZ * 2.9);
    ctx.fillStyle = PAPER; ctx.font = font(700, 12);
    ctx.fillText(pk.key ? 'Opens the evidence cage.' : pk.plan ? 'The way out is lit on the plan.' : pk.flash ? 'Tap FLARE to blind the nearest guard for six seconds.'
      : pk.cuffs ? 'Sneak up on a guard who hasn’t seen you and tap CUFF: then wear his uniform.' : 'Now get it out the right door.', cx, cy + ZZ * 3.7);
  }

  // ---- menus drawn on the floor (with tap zones)
  staged = [];
  const zone = (x, y, w, h, fn) => staged.push({ x, y, w, h, fn });
  // standing at a door: three of the four end the game, so it waits for your answer
  if (sim.state === 'run' && sim.atDoor >= 0 && !sim.pickup) {
    const lit = sim.planFound && sim.atDoor === sim.trueExit, known = sim.planFound && !lit;
    const bw = Math.min(320, W - 40), bh = 132, bx = (W - bw) / 2, by = Math.min(H - bh - 110 - insB, top + 54 + (H - top - 54) * 0.5);
    ctx.fillStyle = 'rgba(11,15,26,.95)'; ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = lit ? TAPE_HI : known ? ALARM : TAPE; ctx.lineWidth = 2.5; ctx.strokeRect(bx, by, bw, bh);
    ctx.textAlign = 'center';
    ctx.fillStyle = known ? ALARM : TAPE_HI; ctx.font = big(26);
    ctx.fillText(lit ? 'The way out' : known ? 'Not this one' : 'A door', bx + bw / 2, by + 32);
    ctx.fillStyle = STONE; ctx.font = font(800, 10);
    ctx.fillText(lit ? 'THE FLOOR PLAN SAYS: THE LOADING DOCK' : known ? 'THE FLOOR PLAN RULED THIS ONE OUT' : 'ONE OF THE FOUR IS THE WAY OUT', bx + bw / 2, by + 50);
    const gw = (bw - 36) / 2;
    menuButton(bx + 12, by + 64, gw, 44, 'OPEN IT', lit || !sim.planFound); zone(bx + 12, by + 64, gw, 44, () => press());
    menuButton(bx + 24 + gw, by + 64, gw, 44, 'TURN BACK', known); zone(bx + 24 + gw, by + 64, gw, 44, () => { input.turn = ((lastFace + 1) % 4) + 1; });
    ctx.fillStyle = STONE; ctx.font = font(800, 9); ctx.fillText('THE CLOCK IS STILL RUNNING', bx + bw / 2, by + bh - 9);
  }
  if (sim.state !== 'run') {
    ctx.fillStyle = 'rgba(11,15,26,.84)'; ctx.fillRect(0, top + 54, W, H - top - 54);
    const cx = W / 2, cy = top + 54 + (H - top - 54) / 2, small = font(700, Math.max(12, Math.min(15, W * 0.017)));
    ctx.textAlign = 'center'; ctx.fillStyle = TAPE_HI; ctx.font = big(Math.max(34, Math.min(56, W * 0.06)));
    const left = SPAWNS - sim.spawnNo;
    if (sim.state === 'ready') {
      ctx.fillText(`Break-in 1 of ${SPAWNS}`, cx, cy - 30);
      ctx.fillStyle = PAPER; ctx.font = small;
      ctx.fillText(`${sim.D.label} floor · ${sim.guards.length} guard${sim.guards.length === 1 ? '' : 's'} on shift · ${sim.D.secs} seconds`, cx, cy + 2);
      ctx.fillText('Bag the evidence, find the floor plan, and get out the right door.', cx, cy + 24);
      ctx.fillStyle = TAPE; ctx.font = big(22); ctx.fillText('PRESS GO', cx, cy + 62);
    } else if (sim.state === 'between') {
      const r = sim.results[sim.results.length - 1];
      ctx.fillText(r.outcome === 'escaped' ? (r.cash ? `Out with ${pts(r.cash)}` : 'Out, empty-handed') : r.outcome === 'caught' ? 'Caught!' : 'Out of time', cx, cy - 30);
      ctx.fillStyle = PAPER; ctx.font = small;
      ctx.fillText(r.outcome === 'escaped' ? `${pts(sim.banked)} out the door so far.` : r.lost ? `You dropped ${pts(r.lost)} of evidence.` : 'Your bag was empty anyway.', cx, cy + 2);
      ctx.fillText(`${left} break-in${left === 1 ? '' : 's'} left. A new floor, and one more guard on shift.`, cx, cy + 24);
      ctx.fillStyle = TAPE; ctx.font = big(22); ctx.fillText('PRESS GO', cx, cy + 62);
    } else {
      const wrong = sim.results.some((r) => r.outcome === 'wrongExit');
      ctx.fillText(wrong ? 'Wrong door!' : sim.banked ? `${pts(sim.banked)} out` : 'Nothing out', cx, cy - 18);
      ctx.fillStyle = PAPER; ctx.font = small;
      ctx.fillText(wrong ? `That was ${wrongRoom}. Everything in your bag is gone.` : 'That’s the haul.', cx, cy + 14);
    }
  }
  if (sim.state === 'run' && zoomHit) zone(zoomHit.x, zoomHit.y, zoomHit.w, zoomHit.h, () => { zoomIn = !zoomIn; });
  drawControls(t);
}

/* ======================================================================= the screens */
const show = (which) => {
  mode = which;
  $('menu').hidden = $('menuBar').hidden = which !== 'menu';
  $('results').hidden = which !== 'results';
  $('quitBtn').hidden = which !== 'play';
  rotateCheck();
};
function paintMenu() {
  const b = bests();
  $('floors').innerHTML = Object.keys(DIFF).map((k) => {
    const D = DIFF[k];
    return `<button class="floor" type="button" data-diff="${k}" aria-pressed="${k === diff}"><b>${D.label.toUpperCase()}</b><span>${FLOOR_BLURB[k]}<br>${D.guards} guard${D.guards === 1 ? '' : 's'} · ${D.secs}s</span><small>${b[k] ? `best ${b[k]}` : `pays ${D.pay}×`}</small></button>`;
  }).join('');
  $('floors').querySelectorAll('.floor').forEach((el) => {
    el.onclick = () => { diff = el.dataset.diff; prefs.diff = diff; savePrefs(); Score.unlock(); paintMenu(); };
  });
  const p = player();
  $('bestLine').textContent = p ? '' : 'Make a Capra Lab profile on the hub to earn amber for every break-in.';
}
function start(d = diff) {
  diff = DIFF[d] ? d : 'easy';
  seed = (Math.floor(Math.random() * 1e9) ^ Date.now()) >>> 0;
  if (params.get('seed')) seed = Number(params.get('seed'));
  sim = new Sim(seed, diff);
  syncFloor(); fit();
  runId = `${seed.toString(36)}${Date.now().toString(36)}`;
  overAt = 0; wrongRoom = ''; zoomIn = false; camSet = false; dressKey = null;
  input.dir = 0; input.goQ = 0; input.stick = null; input.turn = 0;
  prev = { state: 'ready', done: 0, alarm: 0, pickup: null, note: null, flashAt: 0, tookAt: 0 };
  acc = 0; last = performance.now();
  Score.unlock();
  show('play');
}
function outcomeOf(r, i, runSim) {
  if (r.outcome === 'escaped') return r.cash ? { e: '💼', sq: '🟩', line: `out with ${r.cash}`, why: `Out ${WAY_OUT} with the evidence` } : { e: '🚪', sq: '🟨', line: 'out, empty-handed', why: `Out ${WAY_OUT}, bag empty` };
  if (r.outcome === 'caught') return { e: '🚨', sq: '🟥', line: 'caught', why: r.lost ? `Caught by a guard: dropped ${r.lost}` : 'Caught by a guard' };
  if (r.outcome === 'timeout') return { e: '⏰', sq: '⬛', line: 'out of time', why: r.lost ? `Out of time: dropped ${r.lost}` : 'Out of time' };
  return { e: '🚫', sq: '🟥', line: 'wrong door', why: `Wrong door: ${wrongRoom || 'the wrong room'}${r.lost ? `, lost ${r.lost}` : ''}` };
}
function showResults() {
  if (mode === 'results') return;
  const total = sim.banked, b = bests(), pb = total > 0 && total > (b[diff] || 0);
  if (pb) { b[diff] = total; store.set(bestKey(), b); }
  show('results');
  $('resKind').textContent = `${sim.D.label.toUpperCase()} FLOOR · EVIDENCE OUT`;
  $('resTotal').textContent = pts(total);
  $('resPb').hidden = !pb;
  const outs = sim.results.map((r, i) => outcomeOf(r, i, sim));
  $('resRows').innerHTML = sim.results.map((r, i) => `<div class="row${r.outcome === 'escaped' && r.cash ? '' : ' lost'}"><i aria-hidden="true">${outs[i].e}</i><div><b>BREAK-IN ${i + 1}</b><small>${esc(outs[i].why)}</small></div><strong>${r.outcome === 'escaped' && r.cash ? '+' + r.cash : '0'}</strong></div>`).join('');
  $('resBest').textContent = pb ? `Your best on ${sim.D.label}!` : b[diff] ? `Your best on ${sim.D.label}: ${pts(b[diff])}` : '';
  $('resPaid').textContent = player() ? '' : 'Make a Capra Lab profile on the hub to earn amber for every break-in.';
  // the lab wallet: amber for a game, a shard for a new best
  if (window.CapraWallet) {
    CapraWallet.earn('heist-adrenaline', 'run', runId);
    if (pb && total >= 60) CapraWallet.earn('heist-adrenaline', 'best', runId);
  }
  // the results text, the same card in every Capra Lab game
  const boxEl = $('resShare');
  boxEl.innerHTML = '';
  if (window.CapraShare) {
    const text = CapraShare.text({ emoji: '🚨', game: 'Heist Adrenaline', sub: `${sim.D.label} floor`,
      lines: [...sim.results.map((r, i) => `Break-in ${i + 1} · ${outs[i].line}`), `Total ${pts(total)}${pb ? ' 👑 new best' : ''}`],
      grid: [outs.map((o) => o.sq).join('')] });
    boxEl.innerHTML = '<lab-text-share></lab-text-share>';
    boxEl.firstChild.set({ emoji: '🚨', title: 'Heist Adrenaline', text, url: `${location.origin}/heist-adrenaline/` });
  }
  Score.setTheme(true);
}
function toMenu() { show('menu'); paintMenu(); }

/* ======================================================================= wiring */
$('goBtn').onclick = () => { if (!prefs.seen) { prefs.seen = true; savePrefs(); openHelp(() => start(diff)); return; } start(diff); };
$('againBtn').onclick = () => start(diff);
$('menuBtn').onclick = toMenu;
$('quitBtn').onclick = toMenu;
$('rotMenu').onclick = toMenu;
let afterHelp = null;
function openHelp(then = null) { afterHelp = then; $('help').hidden = false; $('helpClose').focus(); }
$('helpBtn').onclick = () => openHelp();
$('helpClose').onclick = () => { $('help').hidden = true; const f = afterHelp; afterHelp = null; if (f) f(); };
const SOUND_ON = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>';
const SOUND_OFF = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
function paintSound() { $('soundBtn').innerHTML = prefs.sound ? SOUND_ON : SOUND_OFF; $('soundBtn').setAttribute('aria-pressed', String(prefs.sound)); }
$('soundBtn').onclick = () => { prefs.sound = !prefs.sound; savePrefs(); paintSound(); Score.unlock(); Score.mute(prefs.sound); };
document.addEventListener('visibilitychange', () => { last = performance.now(); if (Score.theme && document.hidden) Score.theme.pause(); else if (Score.theme && prefs.sound && ac) Score.theme.play().catch(() => {}); });

// test hooks
window.__heist = {
  sim: () => sim, mode: () => mode, input, start, press, toMenu,
  results: () => showResults(),
};

if (document.fonts && document.fonts.load) document.fonts.load(`20px Bangers`).catch(() => {});
paintSound();
paintMenu();
fit();
show('menu');
requestAnimationFrame(frame);
