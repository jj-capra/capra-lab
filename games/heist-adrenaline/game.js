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
// The lab's comic look (Dec 4 2026, JC: "Redesign Heist Adrenaline to match the other game aesthetics"): the night with
// its halftone dots, cream panels with ink outlines and hard shadows, Bangers lettering, sound effects in bursts.
const INK = '#120E18', CREAM = '#FFF8EC', SHADOW = '#05030A', NIGHT = '#16141F', NIGHT2 = '#221B2E', PINK = '#FF5FA2', CYAN = '#29D3F0', GREEN = '#5BE38A', NV = '#57D8A0', MUTE = '#7A6A8A';
function rrect(x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function comicBox(x, y, w, h, fill, o = {}) {
  const r = o.r ?? 12, sh = o.shadow ?? 4;
  if (sh) { ctx.fillStyle = SHADOW; rrect(x + sh, y + sh + 1, w, h, r); ctx.fill(); }
  if (fill) { ctx.fillStyle = fill; rrect(x, y, w, h, r); ctx.fill(); }
  ctx.strokeStyle = INK; ctx.lineWidth = o.line ?? 3; rrect(x, y, w, h, r); ctx.stroke();
}
function caption(x, y, text, fill = TAPE, size = 13) {          // a narration tab, Bangers on a colored box
  ctx.font = big(size); const w = ctx.measureText(text).width + size * 1.1, h = Math.round(size * 1.6);
  comicBox(x, y, w, h, fill, { r: 6, shadow: 2, line: 2.5 });
  ctx.fillStyle = INK; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(text, x + size * 0.55, y + h / 2 + 1); ctx.textBaseline = 'alphabetic';
  return { w, h };
}
function chroma(text, x, y, size, color = CREAM, align = 'center') {   // the lab's pink and cyan title edge
  ctx.font = big(size); ctx.textAlign = align; const o = Math.max(1.5, size * 0.055);
  ctx.fillStyle = PINK; ctx.fillText(text, x + o, y); ctx.fillStyle = CYAN; ctx.fillText(text, x - o, y); ctx.fillStyle = color; ctx.fillText(text, x, y);
}
function burst(x, y, r, fill, spikes = 12, rot = 0, ry = r) {
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) { const a = rot + (i / (spikes * 2)) * Math.PI * 2, f = i % 2 ? 0.74 : 1; ctx.lineTo(x + Math.cos(a) * r * f, y + Math.sin(a) * ry * f); }
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
}
function sfx(text, x, y, size, fill, rot = -0.12) {             // a sound effect: the word on a starburst
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.font = big(size);
  const tw = ctx.measureText(text).width;
  burst(0, 0, tw / 2 + size * 0.95, fill, 16, 0.2, size * 1.05);
  ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, 2); ctx.textBaseline = 'alphabetic';
  ctx.restore();
}
let dotPat = null;
function dots(alpha) {                                          // the halftone, as a fill (reset globalAlpha after)
  if (!dotPat) { const c = document.createElement('canvas'); c.width = c.height = 9; const g = c.getContext('2d'); g.fillStyle = '#FFF8EC'; g.beginPath(); g.arc(4.5, 4.5, 1.15, 0, Math.PI * 2); g.fill(); dotPat = ctx.createPattern(c, 'repeat'); }
  ctx.globalAlpha = alpha; ctx.fillStyle = dotPat;
}
const fx = [];                                                  // sound effects on the floor: { text, x, y (grid), t0, fill }
const addFx = (text, x, y, fill = TAPE) => { fx.push({ text, x, y, t0: performance.now(), fill }); if (fx.length > 6) fx.shift(); };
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
let Z0 = 30, ox0 = 0, oy0 = 70, zoomIn = true, zoomHit = null, mapHit = null;
const blip = new WeakMap();
let povX0 = 0, povX1 = 300, povY0 = 58, povY1 = 300, mapX0 = 300, mapX1 = 600, mapY0 = 58, mapY1 = 300;
let statX0 = 0, statX1 = 300, statY0 = 300, statY1 = 400, colRes = 0, gogLast = { bloom: 0, blind: 0 };
const AR = 38, SR = 46, GUT = 8, FR = 7;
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
  // Dec 2026 (JC: "Push the maze under the left joystick and the right action button. The camera side is still taking
  // up too much room."): the floor plan fills the screen edge to edge, the stick and the button float over it, and the
  // night vision with the bag, the radar and what's in hand are a small inset in its top right corner.
  const top = hudT + 58, side = 4;
  const x0 = Math.max(side, insL) + FR, x1 = Math.max(x0 + 100, W - Math.max(side, insR) - FR);
  const y0 = top, y1 = Math.max(y0 + 80, H - Math.max(4, insB) - FR);
  mapX0 = x0; mapX1 = x1; mapY0 = y0 + 6; mapY1 = y1;
  const colW = Math.round(Math.max(140, Math.min(210, (mapX1 - mapX0) * 0.24)));
  povX1 = mapX1 - 8; povX0 = povX1 - colW; povY0 = mapY0 + 18; povY1 = povY0 + Math.round(colW * 0.56);
  statX0 = povX0; statX1 = povX1; statY0 = povY1 + 8; statY1 = statY0 + 66;
  colRes = colW + 16;
  // the whole floor fits beside the inset; its top row of walls stands up out of the tile
  const aw = mapX1 - mapX0 - colRes;
  Z = Math.max(5, Math.floor(Math.min((aw - FR * 2) / GW, (mapY1 - mapY0 - FR * 2) / (GH + 0.3))));
  ox = mapX0 + Math.floor((aw - Z * GW) / 2);
  oy = mapY0 + FR + Math.round(Z * 0.3) + Math.floor((mapY1 - mapY0 - FR * 2 - Z * (GH + 0.3)) / 2);
  Z0 = Z; ox0 = ox; oy0 = oy;
  rotateCheck();
}
// The plan's scale for this frame: the whole floor, or a close-up that follows you (tap the plan's corner chip).
const OUT_X = 16, OUT_Z = 10;   // how far the street runs out past the building, in cells (floor3d.js builds this much)
function applyZoom() {
  if (!zoomIn) { Z = Z0; ox = ox0; oy = oy0; return; }
  const ix = mapX0, iy = mapY0, vw = mapX1 - mapX0, vh = mapY1 - mapY0;
  // close: about five tiles top to bottom (Dec 2026, JC: "a closer look with the map showing where I am")
  Z = Math.max(Z0 + 4, Math.round(Z0 * 2), Math.min(Math.round(Z0 * 3.4), Math.round(vw / 11), Math.round(vh / 5.2)));
  const lift = Math.round(Z * 0.6);
  // you stay in the middle of the open part of the screen, left of the night vision; the floor runs under everything
  // Dec 2026 (JC: "It had to have more canvas outside of the maze maybe showing the getaway van in an alley so my person
  // can't be covered up by the items like the camera and text on the right"): the view no longer stops at the building's
  // edge. It keeps you in the middle of the open part of the screen everywhere, and past the outer walls it shows the
  // street, the back alley and the getaway van (floor3d.js), as far as OUT_X and OUT_Z cells out.
  const wantX = ix + (vw - colRes) / 2 - sim.p.x * Z, wantY = iy + vh / 2 - sim.p.y * Z;
  ox = Math.round(Math.min(ix + OUT_X * Z, Math.max(ix + vw - (GW + OUT_X) * Z, wantX)));
  oy = Math.round(Math.min(iy + lift + OUT_Z * Z, Math.max(iy + vh - (GH + OUT_Z) * Z, wantY)));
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
  if (sim.flashAt && sim.flashAt !== prev.flashAt) { Score.cue('spotted'); const gd = sim.guards.filter((x) => x.stun > 0 && !x.out).sort((a, b) => Math.hypot(a.x - sim.p.x, a.y - sim.p.y) - Math.hypot(b.x - sim.p.x, b.y - sim.p.y))[0]; if (gd) addFx('FWOOSH!', gd.x, gd.y, '#FF9A3D'); }
  if (sim.tookAt && sim.tookAt !== prev.tookAt) { Score.cue('cuff'); addFx('SNIK!', sim.p.x, sim.p.y, CYAN); }
  if (sim.note && sim.note !== prev.note) Score.cue('locked');
  if (sim.alarm > 0 && prev.alarm <= 0) { Score.cue('spotted'); const gd = sim.guards.find((x) => x.chase > 0 && !x.out); if (gd) addFx('HEY!', gd.x, gd.y, ALARM); }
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
const THIEF = { legs: '#241C40', shoes: '#0A0910', sleeve: '#43357A', skin: '#C68B5E', outfit: '#4C3D86', trim: TAPE, head: '#C68B5E', hat: '#17121F', pack: '#B88F58' };
const UNIFORM = { legs: '#22396E', shoes: '#0B1020', sleeve: '#2F5BB7', skin: '#E0A77A', outfit: '#2F5BB7', trim: '#BFD4F2', head: '#E0A77A', hat: '#1D3466', brim: '#132449' };
let figures3d = false;   // the 3D floor draws the people standing up; the 2D figure keeps only its words
function drawFigure(x, y, R, dir, moving, c, t, opts = {}) {
  if (figures3d) return;
  const ang = [0, 0, Math.PI / 2, Math.PI, -Math.PI / 2][dir || 1], sw = moving ? Math.sin(t / (opts.slow ? 150 : 105)) : 0;
  const lw = Math.max(1.2, R * 0.075);
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.fillStyle = 'rgba(5,3,10,.45)'; ctx.beginPath(); ctx.ellipse(R * 0.08, R * 0.16, R * 0.66, R * 0.52, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = lw;
  ctx.fillStyle = c.legs;
  ctx.beginPath(); ctx.ellipse(-R * 0.1 + R * 0.28 * sw, -R * 0.22, R * 0.2, R * 0.13, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(-R * 0.1 - R * 0.28 * sw, R * 0.22, R * 0.2, R * 0.13, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.shoes; ctx.beginPath(); ctx.ellipse(R * 0.06 + R * 0.28 * sw, -R * 0.22, R * 0.09, R * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(R * 0.06 - R * 0.28 * sw, R * 0.22, R * 0.09, R * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  if (opts.pack) { ctx.fillStyle = c.pack; ctx.beginPath(); ctx.ellipse(-R * 0.38, 0, R * (0.2 + opts.pack * 0.05), R * 0.34, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = TAPE; ctx.fillRect(-R * 0.42, -R * 0.05, R * 0.1, R * 0.1); }
  ctx.fillStyle = c.sleeve;
  ctx.beginPath(); ctx.ellipse(-R * 0.24 * sw, -R * 0.5, R * 0.11, R * 0.24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(R * 0.24 * sw, R * 0.5, R * 0.11, R * 0.24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.skin; ctx.beginPath(); ctx.arc(-R * 0.24 * sw, -R * 0.7, R * 0.09, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(R * 0.24 * sw, R * 0.7, R * 0.09, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (opts.torch) { ctx.fillStyle = TAPE_HI; ctx.beginPath(); ctx.arc(R * 0.24 * sw + R * 0.13, R * 0.7, R * 0.08, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = c.outfit; ctx.beginPath(); ctx.ellipse(0, 0, R * 0.34, R * 0.48, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = c.trim; ctx.lineWidth = Math.max(1, R * 0.05); ctx.beginPath(); ctx.ellipse(0, 0, R * 0.25, R * 0.38, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = lw;
  if (opts.badge) { ctx.fillStyle = opts.badge; ctx.fillRect(R * 0.02, -R * 0.06, R * 0.2, R * 0.12); ctx.strokeRect(R * 0.02, -R * 0.06, R * 0.2, R * 0.12); }
  ctx.fillStyle = c.head; ctx.beginPath(); ctx.arc(R * 0.08, 0, R * 0.28, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.hat; ctx.beginPath(); ctx.arc(R * 0.04, 0, R * 0.24, 0, Math.PI * 2); ctx.fill();
  if (opts.brim) { ctx.fillStyle = c.brim; ctx.fillRect(R * 0.2, -R * 0.3, R * 0.15, R * 0.6); ctx.strokeRect(R * 0.2, -R * 0.3, R * 0.15, R * 0.6); }
  else if (opts.goggles) {
    // the night-vision goggles: two green eyes forward, as on the menu's picture
    ctx.fillStyle = INK; ctx.fillRect(R * 0.16, -R * 0.22, R * 0.16, R * 0.44);
    ctx.fillStyle = '#7CFFB2'; ctx.beginPath(); ctx.arc(R * 0.3, -R * 0.11, R * 0.075, 0, Math.PI * 2); ctx.arc(R * 0.3, R * 0.11, R * 0.075, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
function drawThief(x, y, R, dir, moving, carrying, t) {
  // in a cuffed guard's uniform, he looks like one of them
  if (sim.p.disguise > 0) { drawFigure(x, y, R, dir, moving, UNIFORM, t, { brim: true, badge: TAPE, pack: carrying ? Math.min(4, carrying / 80) : 0 }); return; }
  drawFigure(x, y, R, dir, moving, THIEF, t, { goggles: true, pack: carrying ? Math.min(4, carrying / 80) : 0 });
}
function drawGuard(x, y, R, dir, chasing, stunned, t) {
  drawFigure(x, y, R, dir, !stunned, { ...UNIFORM, outfit: stunned ? '#6E7896' : chasing ? '#D8343A' : UNIFORM.outfit, sleeve: stunned ? '#6E7896' : chasing ? '#D8343A' : UNIFORM.sleeve }, t, { brim: true, badge: stunned ? STONE : TAPE, torch: !stunned, slow: true });
  if (stunned) { ctx.font = big(Math.max(10, R * 0.34)); ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.strokeText('BLINDED', x, y - R * 0.8); ctx.fillStyle = TAPE_HI; ctx.fillText('BLINDED', x, y - R * 0.8); }
  else if (chasing) { // a "!" over a guard who has seen you
    const by = y - R * 1.05, r = Math.max(6, R * 0.26);
    ctx.fillStyle = CREAM; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, by, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = ALARM; ctx.font = big(r * 1.5); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', x, by + 1); ctx.textBaseline = 'alphabetic';
  }
}

/* ======================================================================= drawing: what's on the floor
   The sim's kinds keep their old ids (register, case, safe...); what a player sees is the evidence room. */
function box(X, Y, w, h, c) {
  ctx.fillStyle = c; ctx.fillRect(X, Y, w, h);
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, w * 0.07); ctx.strokeRect(X, Y, w, h);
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
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.2, R * 0.04); ctx.strokeRect(-R * 0.24, -R * 0.34, R * 0.48, R * 0.64);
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
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.5, R * 0.05); ctx.strokeRect(-R * 0.32, -R * 0.34, R * 0.64, R * 0.64);
    ctx.fillStyle = TAPE; ctx.fillRect(R * 0.2, -R * 0.06, R * 0.12, R * 0.12);
    ctx.strokeStyle = TAPE; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(R * 0.26, -R * 0.07, R * 0.045, Math.PI, Math.PI * 2); ctx.stroke();
  } else if (it.kind === 'plan') {
    ctx.fillStyle = '#DCD3BE'; ctx.fillRect(-R * 0.26, -R * 0.18, R * 0.52, R * 0.36); ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.2, R * 0.04); ctx.strokeRect(-R * 0.26, -R * 0.18, R * 0.52, R * 0.36);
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
  ctx.globalAlpha = sim.state === 'over' ? 0.45 : 1;
  if (label === 'FLARE' || label === 'GO') { ctx.strokeStyle = TAPE; ctx.lineWidth = 3; ctx.globalAlpha *= 0.6 + 0.4 * Math.sin(t / 150); ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 7, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = sim.state === 'over' ? 0.45 : 1; }
  const px = b.x + (down ? 2 : 0), py = b.y + (down ? 3 : 0);
  if (!down) { ctx.fillStyle = SHADOW; ctx.beginPath(); ctx.arc(b.x + 3, b.y + 4, b.r, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = label ? (down ? TAPE_HI : TAPE) : NIGHT2; ctx.beginPath(); ctx.arc(px, py, b.r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = INK; ctx.font = big(20); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, px, py + 1); ctx.textBaseline = 'alphabetic';
  ctx.globalAlpha = 1;
  // the frame got here, so the buttons it drew are the live ones now
  tapZones.length = 0; for (const z of staged) tapZones.push(z);
  const sh = stickHome(), s = input.stick || { x: sh.x, y: sh.y, cx: sh.x, cy: sh.y };
  ctx.fillStyle = 'rgba(255,248,236,.08)'; ctx.beginPath(); ctx.arc(s.x, s.y, 40, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = 'rgba(255,248,236,.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(s.x, s.y, 37, 0, Math.PI * 2); ctx.stroke();
  const dx = s.cx - s.x, dy = s.cy - s.y, m = Math.min(1, Math.hypot(dx, dy) / 40), ang = Math.atan2(dy, dx);
  const kx = s.x + Math.cos(ang) * 40 * m, ky = s.y + Math.sin(ang) * 40 * m;
  ctx.fillStyle = SHADOW; ctx.beginPath(); ctx.arc(kx + 2, ky + 3, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = input.stick ? TAPE : 'rgba(255,248,236,.55)'; ctx.beginPath(); ctx.arc(kx, ky, 16, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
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
  rrect(x0, y0, w, h, 12); ctx.clip();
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
  dots(0.07); ctx.fillRect(x0, y0, w, h); ctx.globalAlpha = 1;          // the lab's halftone in place of film grain
  const eye = ctx.createRadialGradient(x0 + w / 2, mid, Math.min(w, h) * 0.34, x0 + w / 2, mid, Math.max(w, h) * 0.66);
  eye.addColorStop(0, 'rgba(0,0,0,0)'); eye.addColorStop(1, 'rgba(0,0,0,.8)');
  ctx.fillStyle = eye; ctx.fillRect(x0, y0, w, h);
  if (bloom > 0.02) { ctx.fillStyle = 'rgba(190,255,205,' + (bloom * 0.22).toFixed(3) + ')'; ctx.fillRect(x0, y0, w, h); }
  if (blind > 0.01) {
    ctx.fillStyle = 'rgba(232,255,238,' + (blind * 0.94).toFixed(3) + ')'; ctx.fillRect(x0, y0, w, h);
    ctx.globalAlpha = Math.min(1, blind * 1.2); sfx('WHITED OUT!', x0 + w / 2, mid - 4, Math.max(16, w * 0.075), CREAM, -0.06);
    ctx.globalAlpha = blind; ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.font = font(900, 10); ctx.fillText('READ THE PLAN', x0 + w / 2, mid + Math.max(16, w * 0.075) * 1.25); ctx.globalAlpha = 1;
  } else if (bloom > 0.35) {
    ctx.font = big(Math.max(15, w * 0.06)); ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = INK;
    const msg = chasing ? 'THEY’VE SEEN YOU!' : 'SOMEBODY’S COMING…';
    ctx.strokeText(msg, x0 + w / 2, y0 + 34); ctx.fillStyle = chasing ? ALARM : TAPE_HI; ctx.fillText(msg, x0 + w / 2, y0 + 34);
  }
  ctx.fillStyle = 'rgba(140,255,180,.7)'; ctx.font = font(800, 9); ctx.textAlign = 'right';
  ctx.fillText('FACING ' + (facing === 1 ? 'E' : facing === 2 ? 'S' : facing === 3 ? 'W' : 'N') + ' · GAIN ' + Math.round(gain * 100) + '%', x1 - 10, y1 - 9);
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
  ctx.fillStyle = '#0B1A14'; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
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
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(87,216,160,.2)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, R * 0.55, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();
  ctx.fillStyle = 'rgba(87,216,160,.75)'; ctx.font = font(800, 8); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const lr = R - 6;
  ctx.fillText('N', cx, cy - lr); ctx.fillText('S', cx, cy + lr); ctx.fillText('W', cx - lr, cy); ctx.fillText('E', cx + lr, cy);
  ctx.textBaseline = 'alphabetic';
}
// The inset under the goggles: the radar, what's in the bag, and what's in hand. Score and time are in the top badges.
function drawStats() {
  const x0 = statX0, y0 = statY0, w = statX1 - statX0, h = statY1 - statY0;
  if (w < 90 || h < 50) return;
  const P = sim.p, pad = 8;
  comicBox(x0, y0, w, h, CREAM, { r: 10, shadow: 3, line: 3 });
  ctx.save();
  rrect(x0, y0, w, h, 10); ctx.clip();
  const R = Math.floor(h / 2) - 7;
  drawScope(x0 + pad + R, y0 + h / 2, R, performance.now());
  const cx0 = x0 + pad + R * 2 + 10, right = x0 + w - pad;
  ctx.textAlign = 'left'; ctx.fillStyle = MUTE; ctx.font = font(800, 8); ctx.fillText('IN YOUR BAG', cx0, y0 + 15);
  ctx.textAlign = 'right'; ctx.fillStyle = P.carrying ? '#C8262D' : 'rgba(18,14,24,.3)'; ctx.font = big(17);
  ctx.fillText(P.carrying ? pts(P.carrying) : '—', right, y0 + 18, right - cx0 - 56);
  // what's in hand, as little tags that light up
  const flares = (sim.carried - sim.flashesUsed) + (P.flash ? 1 : 0), worn = P.disguise > 0;
  const tags = [
    ['KEY', P.key, INK],
    [worn ? `UNIFORM ${Math.ceil(P.disguise)}S` : 'CUFFS', P.cuffs || worn, '#2F5BB7'],
    [flares > 1 ? `FLARES ${flares}` : 'FLARE', flares > 0, '#D9701E'],
    ['PLAN', sim.planFound, '#1E8E4E'],
  ];
  ctx.font = font(900, 8);
  let tx = cx0, ty = y0 + 28;
  for (const [label, on, c] of tags) {
    const tw = ctx.measureText(label).width + 10;
    if (tx + tw > right) { tx = cx0; ty += 17; }
    if (ty + 14 > y0 + h - 4) break;
    ctx.fillStyle = on ? c : 'rgba(18,14,24,.08)'; rrect(tx, ty, tw, 14, 7); ctx.fill();
    ctx.strokeStyle = on ? INK : 'rgba(18,14,24,.2)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = on ? CREAM : 'rgba(18,14,24,.35)'; ctx.textAlign = 'left'; ctx.fillText(label, tx + 5, ty + 10);
    tx += tw + 4;
  }
  ctx.restore();
}

/* ======================================================================= the plan: furniture
   Cosmetic only, and the same every time for a floor (its own seeded roll, never the sim's). */
let dressKey = null, dress = null;
// the floor plan in 3D (Dec 2026): floor3d.js draws the floor, walls, doors, furniture and the people with three.js under
// this canvas, lit by a low streetlight, the lamps, the guards' torches and the sirens; this canvas still draws the
// evidence, the beams, the darkness, the map and every word. If it can't start, the comic plan below draws it all.
let F3 = null;
import('./floor3d.js').then((m) => { F3 = m.attach({ stage, cv }); }).catch(() => {});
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
    ctx.fillStyle = '#6A7392'; ctx.fillRect(X - R * 0.2, Y - R * 0.3, R * 0.4, R * 0.52); ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, R * 0.04); ctx.strokeRect(X - R * 0.2, Y - R * 0.3, R * 0.4, R * 0.52);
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
    ctx.fillStyle = '#6B4E33'; ctx.fillRect(X - R * 0.36, Y - R * 0.2, R * 0.72, R * 0.38); ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, R * 0.04); ctx.strokeRect(X - R * 0.36, Y - R * 0.2, R * 0.72, R * 0.38);
    ctx.fillStyle = '#86633F'; ctx.fillRect(X - R * 0.36 + 1, Y - R * 0.2 + 1, R * 0.72 - 2, R * 0.06);
    ctx.fillStyle = '#E8E2D2'; ctx.fillRect(X - R * 0.24, Y - R * 0.12, R * 0.2, R * 0.16);
    ctx.fillStyle = '#E8433A'; ctx.fillRect(X - R * 0.24, Y - R * 0.12, R * 0.2, R * 0.03);
    ctx.fillStyle = '#F2EEE4'; ctx.beginPath(); ctx.arc(X + R * 0.18, Y - R * 0.02, R * 0.06, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5A3A1E'; ctx.beginPath(); ctx.arc(X + R * 0.18, Y - R * 0.02, R * 0.04, 0, Math.PI * 2); ctx.fill();
  } else {
    // an office chair, pushed back
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(X, Y + R * 0.16, R * 0.2, R * 0.07, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3A3F55'; ctx.beginPath(); ctx.arc(X, Y, R * 0.17, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, R * 0.04); ctx.stroke();
    ctx.fillStyle = '#2E3442'; ctx.fillRect(X - R * 0.17, Y - R * 0.24, R * 0.34, R * 0.1);
  }
}

/* ======================================================================= the frame */
function menuButton(x, y, w, h, text, primary) {
  comicBox(x, y, w, h, primary ? TAPE : CREAM, { r: 10, shadow: 3, line: 3 });
  ctx.fillStyle = INK; ctx.font = big(20); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x + w / 2, y + h / 2 + 1); ctx.textBaseline = 'alphabetic';
}
function bubble(text, x, y, size, lo, hi) {                     // a speech bubble pointing down at (x, y), kept between lo and hi
  ctx.font = font(900, size); const tw = ctx.measureText(text).width, bw = tw + size * 1.6, bh = Math.round(size * 2.1);
  const bx = Math.max(lo, Math.min(hi - bw, x - bw / 2)), by = y - bh - size * 0.8;
  ctx.fillStyle = CREAM; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
  rrect(bx, by, bw, bh, bh / 2); ctx.fill(); ctx.stroke();
  const tx = Math.max(bx + bh / 2, Math.min(bx + bw - bh / 2, x)), tb = by + bh;
  ctx.beginPath(); ctx.moveTo(tx - size * 0.45, tb - 2); ctx.lineTo(x, y); ctx.lineTo(tx + size * 0.45, tb - 2); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(tx - size * 0.45, tb - 1); ctx.lineTo(x, y); ctx.lineTo(tx + size * 0.45, tb - 1); ctx.stroke();
  ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, bx + bw / 2, by + bh / 2 + 1); ctx.textBaseline = 'alphabetic';
}
function centerCaption(cx, y, text, fill, size) { ctx.font = big(size); const w = ctx.measureText(text).width + size * 1.1; caption(cx - w / 2, y, text, fill, size); }
function dim(y0) { ctx.fillStyle = 'rgba(22,20,31,.84)'; ctx.fillRect(0, y0, W, H - y0); dots(0.08); ctx.fillRect(0, y0, W, H - y0); ctx.globalAlpha = 1; }
const WALL_TOP = '#7C86BE', WALL_FACE = '#454C80', FLOOR_A = '#302B58', FLOOR_B = '#2A264F', BOARD = '#3A3358';
/* The map (Dec 2026, JC: "a closer look with the map showing where I am in the bigger maze and where the guards are"):
   with the plan up close, the whole floor sits small in a corner: you in cyan, each guard as a dot with his torch
   (red once he's seen you), the evidence still on the floor, the green door once the plan shows it, and a box round
   what's on screen. The whole-floor view showed all of this already; the map only keeps it in sight. Tap it for the
   whole floor. Returns its tap rectangle. */
function drawMiniMap(bx, by, bw, bh, PX, PY, t) {
  const g = sim.g, m = Math.max(2, Math.min((bw * 0.24) / GW, (bh * 0.36) / GH, 7)), mw = GW * m, mh = GH * m, pad = 6;
  // the top left corner (the stick and the button have the bottom ones, the goggles the top right)
  let x0 = bx + pad + 4, y0 = by + pad + 12;
  if (PX < x0 + mw + Z * 0.8 && PY < y0 + mh + Z * 0.6) x0 = Math.round(bx + (bw - colRes) / 2 - mw / 2 + Z * 2.2);   // never over you
  ctx.save();
  ctx.fillStyle = 'rgba(12,9,22,.82)'; rrect(x0 - pad, y0 - pad, mw + pad * 2, mh + pad * 2, 8); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = 'rgba(255,248,236,.35)'; ctx.lineWidth = 1; rrect(x0 - pad + 2, y0 - pad + 2, mw + pad * 2 - 4, mh + pad * 2 - 4, 6); ctx.stroke();
  ctx.fillStyle = 'rgba(48,43,88,.9)'; ctx.fillRect(x0, y0, mw, mh);
  ctx.fillStyle = '#9AA2D6';
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (g[y][x] !== 0) ctx.fillRect(x0 + x * m, y0 + y * m, m + 0.5, m + 0.5);
  EXITS.forEach((e, i) => {
    const lit = sim.planFound && i === sim.trueExit, no = sim.planFound && !lit;
    ctx.fillStyle = lit ? GREEN : no ? '#4A3A5E' : CREAM; ctx.fillRect(x0 + e.x * m, y0 + e.y * m, m, m);
    if (lit) { ctx.strokeStyle = GREEN; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t / 160); ctx.strokeRect(x0 + e.x * m - 2, y0 + e.y * m - 2, m + 4, m + 4); ctx.globalAlpha = 1; }
  });
  ctx.fillStyle = TAPE;
  for (const it of sim.items) if (!it.got) { ctx.beginPath(); ctx.arc(x0 + (it.x + 0.5) * m, y0 + (it.y + 0.5) * m, Math.max(1.5, m * 0.28), 0, Math.PI * 2); ctx.fill(); }
  // what's on screen
  ctx.strokeStyle = 'rgba(255,248,236,.75)'; ctx.lineWidth = 1.2; ctx.setLineDash([3, 2]);
  const vx = (bx - ox) / Z, vy = (by - oy) / Z, vw = bw / Z, vh = bh / Z;
  ctx.strokeRect(x0 + Math.max(0, vx) * m, y0 + Math.max(0, vy) * m, Math.min(GW, vx + vw) * m - Math.max(0, vx) * m, Math.min(GH, vy + vh) * m - Math.max(0, vy) * m);
  ctx.setLineDash([]);
  // the guards and their torches
  for (const gd of sim.guards) {
    if (gd.out) continue;
    const X = x0 + gd.x * m, Y = y0 + gd.y * m, [dx, dy] = DIRS[gd.dir] || [1, 0], ch = gd.chase > 0, st = gd.stun > 0;
    if (!st) {
      ctx.fillStyle = ch ? 'rgba(255,90,90,.45)' : 'rgba(255,210,63,.35)';
      ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X + (dx * 3 - dy * 1.1) * m, Y + (dy * 3 + dx * 1.1) * m); ctx.lineTo(X + (dx * 3 + dy * 1.1) * m, Y + (dy * 3 - dx * 1.1) * m); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = st ? STONE : ch ? ALARM : '#2F5BB7'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(X, Y, Math.max(2.5, m * 0.5), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  // you
  { const X = x0 + sim.p.x * m, Y = y0 + sim.p.y * m, r = Math.max(3, m * 0.55);
    ctx.strokeStyle = CYAN; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.arc(X, Y, r + 2.5 + 1.5 * Math.sin(t / 220), 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.fillStyle = CYAN; ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(X, Y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = CREAM; ctx.font = font(900, 8); ctx.textAlign = 'left'; ctx.fillText('MAP · TAP FOR ALL', x0, y0 + mh + pad + 10);
  ctx.restore();
  return { x: x0 - pad, y: y0 - pad, w: mw + pad * 2, h: mh + pad * 2 };
}
/* ======================================================================= light that stops at walls
   Dec 2026 (JC: "fix lights that are going through walls and over the top. They would pool and stop at a wall or object."):
   every pool of light the plan paints (the torch beams, the holes they cut in the dark, the glow round you) is traced out
   on the grid ray by ray, and stops where it meets a wall. The 3D walls are thin partitions down the middle of their
   cells (floor3d.js), the flat comic walls fill theirs. A beam that reaches a wall lights its face and its top and goes
   no further; floor hidden behind a wall that stands in front of it (the view looks down from the south) stays dark. */
function wallAt(x, z, thin) {
  const cx = Math.floor(x), cz = Math.floor(z), g = sim.g;
  if (cx < 0 || cz < 0 || cx >= GW || cz >= GH || g[cz][cx] === 0) return false;
  if (!thin) return true;
  const W2 = (i, j) => i >= 0 && j >= 0 && i < GW && j < GH && g[j][i] !== 0, h = 0.19, fx = x - cx - 0.5, fz = z - cz - 0.5;
  if (Math.abs(fx) < h && Math.abs(fz) < h) return true;
  if (Math.abs(fz) < h && ((fx < 0 && W2(cx - 1, cz)) || (fx > 0 && W2(cx + 1, cz)))) return true;
  if (Math.abs(fx) < h && ((fz < 0 && W2(cx, cz - 1)) || (fz > 0 && W2(cx, cz + 1)))) return true;
  return false;
}
// The lit outline from (x0, z0) between two angles, out to reach cells: a polygon in plan cells (a fan from the light,
// or all the way round when full). thin: the 3D walls; their height on screen is lift cells.
function sight(x0, z0, a0, a1, reach, n, thin, full) {
  const pts = full ? [] : [[x0, z0]], lift = thin ? 0.55 : 0.3, thick = thin ? 0.38 : 1;
  for (let i = 0; i <= n; i++) {
    if (full && i === n) break;
    const a = a0 + (a1 - a0) * (i / n), dx = Math.cos(a), dz = Math.sin(a);
    let end = reach;
    for (let d = 0.05; d < reach; d += 0.05) {
      const x = x0 + dx * d, z = z0 + dz * d;
      if (wallAt(x, z, thin)) { end = Math.min(reach, d + Math.min(1.05, thick + (dz < -0.3 ? lift : 0))); break; }
      // floor hidden behind the wall this ray is about to run into (it stands up in front of it on screen)
      if (dz > 0.05 && (wallAt(x, z + lift, thin) || wallAt(x, z + lift * 0.5, thin))) {
        let ahead = false; for (let e = 0.05; e < 1 && d + e < reach; e += 0.05) if (wallAt(x + dx * e, z + dz * e, thin)) { ahead = true; break; }
        if (ahead) { end = d; break; }
      }
    }
    pts.push([x0 + dx * end, z0 + dz * end]);
  }
  return pts;
}
function draw() {
  if (W < 2 || H < 2) return;
  const t = performance.now(), g = sim.g, P = sim.p;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = NIGHT; ctx.fillRect(0, 0, W, H);
  dots(0.07); ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;

  const gog = gogLast;   // the goggles draw over the plan now, so the plan reads last frame's whiteout

  // ---- the plan of the floor: a board in a frame, like Goat Getaway's pen
  const bx0 = mapX0, by0 = mapY0, bw0 = mapX1 - mapX0, bh0 = mapY1 - mapY0;
  comicBox(bx0 - FR, by0 - FR, bw0 + FR * 2, bh0 + FR * 2, BOARD, { r: 10, shadow: 5, line: 3 });
  ctx.save();
  ctx.beginPath(); ctx.rect(bx0, by0, bw0, bh0); ctx.clip();
  applyZoom();
  const HZ = Z * 0.3, sx = (x) => ox + x * Z, sy = (y) => oy + y * Z, lw = Math.max(1.5, Z * 0.075);
  const isWall = (x, y) => x < 0 || y < 0 || x >= GW || y >= GH || g[y][x] !== 0;
  const D = dressFloor();
  if (P.dir) lastFace = P.dir; const facing = P.dir || P.want || lastFace;
  const people = {
    thief: { x: P.x, y: P.y, dir: facing, moving: P.dir !== 0, carrying: P.carrying, disguise: P.disguise > 0 },
    guards: sim.guards.map((gd) => ({ x: gd.x, y: gd.y, dir: gd.dir, moving: !(gd.stun > 0), chasing: gd.chase > 0, stunned: gd.stun > 0, out: !!gd.out })),
  };
  const real = !!(F3 && F3.draw({ key: dressKey, g, GW, GH, ox, oy, Z, W, H, board: [bx0, by0, bw0, bh0], D, EXITS, ENTRANCE, sim, DIRS, t, people, out: [OUT_X, OUT_Z] }));
  figures3d = real;
  if (real) ctx.clearRect(bx0, by0, bw0, bh0);          // the 3D floor shows through here
  else {   // the street, flat: asphalt, the sidewalk round the building, the dark floor, the van by the door you came in
    ctx.fillStyle = '#1F1D27'; ctx.fillRect(bx0, by0, bw0, bh0);
    ctx.fillStyle = '#34323F'; ctx.fillRect(sx(-1.1), sy(-1.1), (GW + 2.2) * Z, (GH + 2.2) * Z);
    ctx.fillStyle = '#100C1A'; ctx.fillRect(sx(0), sy(0), GW * Z, GH * Z);
    const vx = sx(-2.7), vy = sy(ENTRANCE.y + 0.5 - 1.05);
    ctx.fillStyle = '#2F6D6A'; ctx.fillRect(vx, vy, Z * 1.0, Z * 2.1);
    ctx.fillStyle = CREAM; ctx.fillRect(vx + Z * 0.12, vy + Z * 1.75, Z * 0.76, Z * 0.22);
    ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.strokeRect(vx, vy, Z * 1.0, Z * 2.1);
  }
  if (!real) for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (g[y][x] === 0) {
    const X = sx(x), Y = sy(y);
    ctx.fillStyle = (x + y) % 2 ? FLOOR_A : FLOOR_B; ctx.fillRect(X, Y, Z + 1, Z + 1);
    if (isWall(x, y - 1)) { ctx.fillStyle = 'rgba(10,6,20,.5)'; ctx.fillRect(X, Y, Z + 1, Z * 0.16); }      // the wall's shadow
  }
  if (!real) D.lamps.forEach(([lx, ly]) => {
    const X = sx(lx) + Z / 2, Y = sy(ly) + Z / 2;
    const gl = ctx.createRadialGradient(X, Y, Z * 0.1, X, Y, Z * 1.7);
    gl.addColorStop(0, 'rgba(255,240,205,.14)'); gl.addColorStop(1, 'rgba(255,240,205,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(X, Y, Z * 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = CREAM; ctx.fillRect(X - Z * 0.2, Y - Z * 0.04, Z * 0.4, Z * 0.08); ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.strokeRect(X - Z * 0.2, Y - Z * 0.04, Z * 0.4, Z * 0.08);
  });
  if (!real) D.props.forEach((pr) => drawProp(pr, sx(pr.x) + Z / 2, sy(pr.y) + Z / 2, Z));
  // the four doors: cream with a question mark, green EXIT once the plan shows the way, a red cross on the rest
  EXITS.forEach((e, i) => {
    const X = sx(e.x), Y = sy(e.y), lit = sim.planFound && i === sim.trueExit, no = sim.planFound && !lit, d = Z * 0.1, s2 = Z - d * 2;
    if (lit) { ctx.fillStyle = `rgba(91,227,138,${(0.28 + 0.18 * Math.sin(t / 160)).toFixed(3)})`; ctx.beginPath(); ctx.arc(X + Z / 2, Y + Z / 2, Z * 0.95, 0, Math.PI * 2); ctx.fill(); }
    if (!real) { ctx.fillStyle = lit ? GREEN : no ? '#4A3A5E' : CREAM; ctx.fillRect(X + d, Y + d, s2, s2); }
    if (!real) { ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.strokeRect(X + d, Y + d, s2, s2); }
    if (no) {
      ctx.strokeStyle = ALARM; ctx.lineWidth = Math.max(2, Z * 0.1); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(X + Z * 0.3, Y + Z * 0.3); ctx.lineTo(X + Z * 0.7, Y + Z * 0.7); ctx.moveTo(X + Z * 0.7, Y + Z * 0.3); ctx.lineTo(X + Z * 0.3, Y + Z * 0.7); ctx.stroke(); ctx.lineCap = 'butt';
    } else {
      ctx.fillStyle = INK; ctx.font = big(Math.max(9, Z * (lit ? 0.36 : 0.56))); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(lit ? 'EXIT' : '?', X + Z / 2, Y + Z / 2 + 1); ctx.textBaseline = 'alphabetic';
    }
  });
  { // where you came in: a mat
    const X = sx(ENTRANCE.x), Y = sy(ENTRANCE.y);
    ctx.fillStyle = 'rgba(255,248,236,.16)'; ctx.fillRect(X + Z * 0.14, Y + Z * 0.14, Z * 0.72, Z * 0.72);
    ctx.strokeStyle = 'rgba(255,248,236,.5)'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]); ctx.strokeRect(X + Z * 0.14, Y + Z * 0.14, Z * 0.72, Z * 0.72); ctx.setLineDash([]);
  }
  for (const it of sim.items) if (!it.got) drawItem(it, sx(it.x + 0.5), sy(it.y + 0.5), Z, t);
  // the guards' torches: flat comic beams with halftone in them
  const fan = (pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y)))); ctx.closePath(); };
  const beams = new Map();
  for (const gd of sim.guards) {
    if (gd.stun > 0 || gd.out) continue;
    const [dx, dy] = DIRS[gd.dir], X = sx(gd.x), Y = sy(gd.y), ch = gd.chase > 0, a = Math.atan2(dy, dx), w = Math.atan2(1.4, 4);
    const pts = sight(gd.x, gd.y, a - w, a + w, 4.3, 26, real); beams.set(gd, pts);
    const beam = () => fan(pts);
    const grad = ctx.createRadialGradient(X, Y, Z * 0.2, X, Y, Z * 4.3);
    grad.addColorStop(0, ch ? 'rgba(255,90,90,.42)' : 'rgba(255,210,63,.36)'); grad.addColorStop(1, ch ? 'rgba(255,90,90,.04)' : 'rgba(255,210,63,.04)');
    beam(); ctx.fillStyle = grad; ctx.fill();
    ctx.save(); beam(); ctx.clip(); dots(0.16); ctx.fillRect(X - Z * 5, Y - Z * 5, Z * 10, Z * 10); ctx.globalAlpha = 1; ctx.restore();
  }
  const rows = new Map(); const put = (y, fn) => { const k = Math.floor(y); if (!rows.has(k)) rows.set(k, []); rows.get(k).push(fn); };
  for (const gd of sim.guards) if (!gd.out) put(gd.y, () => drawGuard(sx(gd.x), sy(gd.y), Z * 1.02, gd.dir, gd.chase > 0, gd.stun > 0, t));
  put(P.y, () => drawThief(sx(P.x), sy(P.y), Z * 1.02, facing, P.dir !== 0, P.carrying, t));
  for (let y = 0; y < GH; y++) {
    for (let x = 0; x < GW; x++) if (g[y][x] !== 0) {
      const X = sx(x), Y = sy(y), T = Y - HZ;
      // a wall: a flat lit top, a darker face below it, ink only where it meets the floor
      if (!real) {
        ctx.fillStyle = WALL_FACE; ctx.fillRect(X, T + Z, Z + 1, HZ);
        ctx.fillStyle = WALL_TOP; ctx.fillRect(X, T, Z + 1, Z);
        ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fillRect(X, T, Z + 1, Math.max(1, Z * 0.1));
        ctx.fillStyle = 'rgba(18,14,24,.18)'; ctx.fillRect(X, T + Z * 0.5, Z + 1, 1);
      }
      if (real) continue;   // the 3D walls carry their own ink
      ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.lineCap = 'square'; ctx.beginPath();
      if (!isWall(x, y - 1)) { ctx.moveTo(X, T); ctx.lineTo(X + Z, T); }
      if (!isWall(x - 1, y)) { ctx.moveTo(X, T); ctx.lineTo(X, T + Z + (isWall(x, y + 1) ? 0 : HZ)); }
      if (!isWall(x + 1, y)) { ctx.moveTo(X + Z, T); ctx.lineTo(X + Z, T + Z + (isWall(x, y + 1) ? 0 : HZ)); }
      if (!isWall(x, y + 1)) { ctx.moveTo(X, T + Z); ctx.lineTo(X + Z, T + Z); ctx.moveTo(X, T + Z + HZ); ctx.lineTo(X + Z, T + Z + HZ); }
      ctx.stroke(); ctx.lineCap = 'butt';
    }
    (rows.get(y) || []).forEach((fn) => fn());
  }
  // lights off, but the floor stays a dim plan so it always reads
  if (!light || light.width !== cv.width || light.height !== cv.height) { light = document.createElement('canvas'); light.width = cv.width; light.height = cv.height; lctx = light.getContext('2d'); }
  lctx.setTransform(DPR, 0, 0, DPR, 0, 0); lctx.globalCompositeOperation = 'source-over';
  lctx.clearRect(0, 0, W, H);
  lctx.fillStyle = `rgba(10,5,26,${real ? 0.36 : 0.42})`; lctx.fillRect(0, 0, W, H); lctx.globalCompositeOperation = 'destination-out';
  const PX = sx(P.x), PY = sy(P.y), [fx0, fy0] = DIRS[facing];
  const lfan = (pts) => { lctx.beginPath(); pts.forEach(([x, y], i) => (i ? lctx.lineTo(sx(x), sy(y)) : lctx.moveTo(sx(x), sy(y)))); lctx.closePath(); };
  // round you, brighter and wider than before (JC: "Brighten the area around the thief so it is a little easier to see
  // things"), out to the walls of the aisle you're in and no further
  const near = sight(P.x, P.y, 0, Math.PI * 2, 3, 80, real, true);
  let gr = lctx.createRadialGradient(PX, PY, 0, PX, PY, Z * 3); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.6, 'rgba(0,0,0,.95)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); lctx.fillStyle = gr; lfan(near); lctx.fill();
  { const a = Math.atan2(fy0, fx0), w = Math.atan2(1.6, 5); gr = lctx.createRadialGradient(PX, PY, Z * 0.3, PX, PY, Z * 5); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = gr; lfan(sight(P.x, P.y, a - w, a + w, 5, 26, real)); lctx.fill(); }
  for (const gd of sim.guards) { if (gd.stun > 0 || gd.out) continue; const GX = sx(gd.x), GY = sy(gd.y), pts = beams.get(gd); if (!pts) continue; gr = lctx.createRadialGradient(GX, GY, Z * 0.2, GX, GY, Z * 3.8); gr.addColorStop(0, 'rgba(0,0,0,.9)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); lctx.fillStyle = gr; lfan(pts); lctx.fill(); }
  for (const it of sim.items) if (!it.got) { const X = sx(it.x + 0.5), Y = sy(it.y + 0.5); gr = lctx.createRadialGradient(X, Y, 0, X, Y, Z * 0.7); gr.addColorStop(0, 'rgba(0,0,0,.7)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); lctx.fillStyle = gr; lctx.beginPath(); lctx.arc(X, Y, Z * 0.7, 0, Math.PI * 2); lctx.fill(); }
  EXITS.forEach((e, i) => { if (!(sim.planFound && i === sim.trueExit)) return; const X = sx(e.x + 0.5), Y = sy(e.y + 0.5); gr = lctx.createRadialGradient(X, Y, 0, X, Y, Z * 1.6); gr.addColorStop(0, 'rgba(0,0,0,.9)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); lctx.fillStyle = gr; lctx.beginPath(); lctx.arc(X, Y, Z * 1.6, 0, Math.PI * 2); lctx.fill(); });
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(light, 0, 0); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  // where you are, always: a cyan ring (on the whole floor a figure is a few pixels)
  {
    const rr = Z * ((zoomIn ? 0.6 : 0.72) + 0.06 * Math.sin(t / 220));
    ctx.strokeStyle = INK; ctx.lineWidth = zoomIn ? 3.5 : 4; ctx.beginPath(); ctx.arc(PX, PY, rr, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = CYAN; ctx.lineWidth = zoomIn ? 1.8 : 2; ctx.stroke();
  }
  if (sim.alarm > 0) { ctx.fillStyle = `rgba(255,90,90,${(0.14 * sim.alarm).toFixed(3)})`; ctx.fillRect(bx0, by0, bw0, bh0); }
  if (gog.blind > 0.01) { ctx.fillStyle = `rgba(232,255,238,${(gog.blind * 0.1).toFixed(3)})`; ctx.fillRect(bx0, by0, bw0, bh0); }
  mapHit = zoomIn ? drawMiniMap(bx0, by0, bw0, bh0, PX, PY, t) : null;
  ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(bx0, by0, bw0, bh0);
  if (sim.alarm > 0) { // the frame flashes red while a guard has you
    ctx.globalAlpha = Math.min(1, sim.alarm) * (0.55 + 0.45 * Math.sin(t / 90));
    ctx.strokeStyle = ALARM; ctx.lineWidth = 4; rrect(bx0 - FR + 3, by0 - FR + 3, bw0 + FR * 2 - 6, bh0 + FR * 2 - 6, 8); ctx.stroke(); ctx.globalAlpha = 1;
  }
  // what just happened, in sound effects
  const inX = (x) => Math.max(bx0 + 30, Math.min(bx0 + bw0 - 30, x));
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i], age = t - f.t0;
    if (age > 950 || sim.state !== 'run') { fx.splice(i, 1); continue; }
    const pop = age < 140 ? 0.55 + 0.6 * (age / 140) : age < 260 ? 1.15 - 0.15 * ((age - 140) / 120) : 1;
    ctx.globalAlpha = age > 650 ? Math.max(0, 1 - (age - 650) / 300) : 1;
    sfx(f.text, inX(sx(f.x)), Math.max(by0 + 16, sy(f.y) - Z * 1.25 - age * 0.018), Math.max(14, Math.min(24, Z * 0.7)) * pop, f.fill);
    ctx.globalAlpha = 1;
  }
  if (sim.note) bubble(sim.note.text, PX, PY - Z * 0.75, Math.max(11, Math.min(14, Z * 0.42)), bx0 - FR, bx0 + bw0 + FR);
  caption(bx0 - FR + 10, by0 - FR - 10, 'FLOOR PLAN', TAPE, 12);
  // ---- the goggles and what you're carrying, an inset over the plan's top right corner
  {
    const pw = povX1 - povX0, ph = povY1 - povY0, hasPov = ph >= 50 && pw >= 60;
    if (hasPov) { ctx.fillStyle = SHADOW; rrect(povX0 + 3, povY0 + 4, pw, ph, 10); ctx.fill(); }
    gogLast = drawPOV(t) || { bloom: 0, blind: 0 };
    if (hasPov) { ctx.strokeStyle = INK; ctx.lineWidth = 3; rrect(povX0, povY0, pw, ph, 10); ctx.stroke(); caption(povX0 + 8, povY0 - 9, 'NIGHT VISION', NV, 11); }
    drawStats();
  }
  {
    const lab = zoomIn ? 'CLOSE · TAP FOR ALL' : 'ALL · TAP TO ZOOM';
    ctx.font = font(900, 9); const tw = ctx.measureText(lab).width + 18, zx = bx0 + bw0 + FR - tw - 10, zy = by0 - FR - 9;
    comicBox(zx, zy, tw, 18, zoomIn ? CYAN : CREAM, { r: 9, shadow: 2, line: 2 });
    ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(lab, zx + tw / 2, zy + 9.5); ctx.textBaseline = 'alphabetic';
    zoomHit = { x: zx - 6, y: zy - 8, w: tw + 12, h: 34 };
  }

  // ---- the top: three comic badges (the ✕ keeps the corner)
  const top = hudT;
  const tf = Math.max(0, Math.min(1, sim.secs / sim.D.secs)), low = tf < 0.25;
  const sTxt = pts(sim.banked); ctx.font = big(24); const sw = Math.max(112, ctx.measureText(sTxt).width + 24);
  comicBox(hudL, top + 8, sw, 42, CREAM, { r: 10, shadow: 3 });
  ctx.textAlign = 'left'; ctx.fillStyle = INK; ctx.fillText(sTxt, hudL + 11, top + 32);
  ctx.fillStyle = MUTE; ctx.font = font(900, 8); ctx.fillText('EVIDENCE OUT', hudL + 11, top + 44);
  const tw2 = 76, tx = W - Math.max(16, insR) - tw2;
  comicBox(tx, top + 8, tw2, 42, low ? ALARM : CREAM, { r: 10, shadow: 3 });
  ctx.textAlign = 'center'; ctx.fillStyle = INK; ctx.font = big(26); ctx.fillText(Math.ceil(Math.max(0, sim.secs)) + 's', tx + tw2 / 2, top + 33);
  ctx.fillStyle = 'rgba(18,14,24,.16)'; rrect(tx + 9, top + 39, tw2 - 18, 5, 2.5); ctx.fill();
  ctx.fillStyle = low ? INK : TAPE; rrect(tx + 9, top + 39, Math.max(5, (tw2 - 18) * tf), 5, 2.5); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.2; rrect(tx + 9, top + 39, tw2 - 18, 5, 2.5); ctx.stroke();
  const nx = hudL + sw + 14, nw = Math.min(400, tx - 14 - nx);
  if (nw > 110) {
    comicBox(nx, top + 8, nw, 42, TAPE, { r: 5, shadow: 3 });
    ctx.textAlign = 'left'; ctx.fillStyle = INK; ctx.font = big(16);
    ctx.fillText(`${sim.D.label.toUpperCase()} FLOOR · BREAK-IN ${Math.min(SPAWNS, sim.spawnNo + 1)} OF ${SPAWNS}`, nx + 10, top + 27, nw - 20);
    ctx.font = font(800, 10); ctx.fillStyle = sim.p.disguise > 0 ? '#1D3466' : INK;
    ctx.fillText(sim.p.disguise > 0 ? `IN UNIFORM · ${Math.ceil(sim.p.disguise)}S · THEY LOOK RIGHT THROUGH YOU` : sim.planFound ? 'WAY OUT KNOWN: THE GREEN DOOR' : 'FIND THE FLOOR PLAN', nx + 10, top + 42, nw - 20);
  }

  // ---- a pickup: the floor holds and you see what you found
  const lowY = top + 56;
  if (sim.pickup) {
    const pk = sim.pickup, k = Math.min(1, pk.frames / 18), ease = 1 - Math.pow(1 - k, 3);
    dim(lowY);
    const cx = W / 2, cy = lowY + (H - lowY) / 2, sc = Math.max(0.7, Math.min(1.15, (H - lowY) / 320)), Rb = 58 * sc * ease;
    ctx.save(); ctx.translate(cx, cy - 46 * sc); ctx.rotate(Math.sin(t / 400) * 0.04);
    if (Rb > 4) {
      burst(0, 0, Rb * 1.12, TAPE, 16, t / 2400);
      ctx.fillStyle = CREAM; ctx.beginPath(); ctx.arc(0, 0, Rb * 0.7, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      drawItem(pk.item, 0, 0, Rb * 1.55, t);
    }
    ctx.restore();
    centerCaption(cx, cy + 22 * sc, ITEM_KINDS[pk.item.kind].label.toUpperCase(), CREAM, 13);
    const shown = pk.cash ? '+' + pts(Math.round(pk.cash * Math.min(1, pk.frames / 40))).toUpperCase() : pk.key ? 'THE CAGE KEY!' : pk.plan ? 'THE FLOOR PLAN!' : pk.flash ? 'A ROAD FLARE!' : pk.cuffs ? 'ZIP CUFFS!' : '';
    chroma(shown, cx, cy + 74 * sc, Math.round(36 * sc), TAPE_HI);
    ctx.fillStyle = CREAM; ctx.font = font(700, 12); ctx.textAlign = 'center';
    ctx.fillText(pk.key ? 'Opens the evidence cage.' : pk.plan ? 'The way out is lit green on the plan.' : pk.flash ? 'Tap FLARE to blind the nearest guard for six seconds.'
      : pk.cuffs ? 'Sneak up on a guard who hasn’t seen you and tap CUFF: then wear his uniform.' : 'Now get it out the right door.', cx, cy + 98 * sc, W - 2 * Math.max(gutL(), gutR()));
  }

  // ---- menus drawn on the floor (with tap zones)
  staged = [];
  const zone = (x, y, w, h, fn) => staged.push({ x, y, w, h, fn });
  // standing at a door: three of the four end the game, so it waits for your answer
  if (sim.state === 'run' && sim.atDoor >= 0 && !sim.pickup) {
    const lit = sim.planFound && sim.atDoor === sim.trueExit, known = sim.planFound && !lit;
    const bw = Math.min(330, W - 40), bh = 140, bx = (W - bw) / 2, by = Math.min(H - bh - 110 - insB, lowY + (H - lowY) * 0.5);
    comicBox(bx, by, bw, bh, CREAM, { r: 14, shadow: 5 });
    ctx.textAlign = 'center';
    ctx.fillStyle = known ? '#C8262D' : lit ? '#1E8E4E' : INK; ctx.font = big(28);
    ctx.fillText(lit ? 'THE WAY OUT!' : known ? 'NOT THIS ONE' : 'A DOOR…', bx + bw / 2, by + 34);
    ctx.fillStyle = MUTE; ctx.font = font(800, 10);
    ctx.fillText(lit ? 'THE FLOOR PLAN SAYS: THE LOADING DOCK' : known ? 'THE FLOOR PLAN RULED THIS ONE OUT' : 'ONE OF THE FOUR IS THE WAY OUT', bx + bw / 2, by + 52);
    const gw = (bw - 36) / 2;
    menuButton(bx + 12, by + 64, gw, 44, 'OPEN IT', lit || !sim.planFound); zone(bx + 12, by + 64, gw, 44, () => press());
    menuButton(bx + 24 + gw, by + 64, gw, 44, 'TURN BACK', known); zone(bx + 24 + gw, by + 64, gw, 44, () => { input.turn = ((lastFace + 1) % 4) + 1; });
    ctx.fillStyle = MUTE; ctx.font = font(800, 9); ctx.textAlign = 'center'; ctx.fillText('THE CLOCK IS STILL RUNNING', bx + bw / 2, by + bh - 11);
  }
  if (sim.state !== 'run') {
    dim(lowY);
    const cx = W / 2, cy = lowY + (H - lowY) / 2;
    const cw = Math.min(470, W - 2 * Math.max(gutL(), gutR()) - 24), ch = 78, cyy = cy - 6;
    const card = (l1, l2) => {
      comicBox(cx - cw / 2, cyy, cw, ch, CREAM, { r: 14, shadow: 5 });
      ctx.textAlign = 'center'; ctx.fillStyle = INK; ctx.font = font(800, 14); ctx.fillText(l1, cx, cyy + 31, cw - 24);
      if (l2) { ctx.fillStyle = MUTE; ctx.font = font(700, 13); ctx.fillText(l2, cx, cyy + 54, cw - 24); }
    };
    const left = SPAWNS - sim.spawnNo;
    if (sim.state === 'ready') {
      chroma(`BREAK-IN 1 OF ${SPAWNS}`, cx, cyy - 22, Math.max(34, Math.min(50, W * 0.055)));
      card(`${sim.D.label} floor · ${sim.guards.length} guard${sim.guards.length === 1 ? '' : 's'} on shift · ${sim.D.secs} seconds`, 'Bag the evidence, find the floor plan, and get out the right door.');
      centerCaption(cx, cyy + ch + 16, 'PRESS GO ▸', TAPE, 18);
    } else if (sim.state === 'between') {
      const r = sim.results[sim.results.length - 1];
      const word = r.outcome === 'escaped' ? 'ESCAPED!' : r.outcome === 'caught' ? 'BUSTED!' : 'TIME!';
      sfx(word, cx, cyy - 40, Math.max(30, Math.min(42, W * 0.045)), r.outcome === 'escaped' ? GREEN : r.outcome === 'caught' ? ALARM : '#FF9A3D', -0.06);
      card(r.outcome === 'escaped' ? (r.cash ? `Out with ${pts(r.cash)}. ${pts(sim.banked)} out the door so far.` : `Out, empty-handed. ${pts(sim.banked)} out the door so far.`) : r.lost ? `You dropped ${pts(r.lost)} of evidence.` : 'Your bag was empty anyway.',
        `${left} break-in${left === 1 ? '' : 's'} left. A new floor, and one more guard on shift.`);
      centerCaption(cx, cyy + ch + 16, 'PRESS GO ▸', TAPE, 18);
    } else {
      const wrong = sim.results.some((r) => r.outcome === 'wrongExit');
      sfx(wrong ? 'WRONG DOOR!' : sim.banked ? 'THAT’S THE HAUL!' : 'NOTHING OUT!', cx, cyy - 40, Math.max(30, Math.min(42, W * 0.045)), wrong ? ALARM : sim.banked ? TAPE : STONE, -0.06);
      card(wrong ? `That was ${wrongRoom}. Everything in your bag is gone.` : `${pts(sim.banked)} out the door.`, wrong ? (sim.banked ? `${pts(sim.banked)} got out before that.` : '') : '');
    }
  }
  if (sim.state === 'run' && zoomHit) zone(zoomHit.x, zoomHit.y, zoomHit.w, zoomHit.h, () => { zoomIn = !zoomIn; });
  if (sim.state === 'run' && mapHit) zone(mapHit.x, mapHit.y, mapHit.w, mapHit.h, () => { zoomIn = false; });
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
  overAt = 0; wrongRoom = ''; zoomIn = true; camSet = false; dressKey = null; fx.length = 0;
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
  sim: () => sim, mode: () => mode, input, start, press, toMenu, zoom: (v) => { zoomIn = !!v; }, fx: () => fx.map((f) => f.text),
  results: () => showResults(),
  view: () => ({ ox, oy, Z, W, H, povX0, povY1, statY1, mapX0, mapX1, mapY0, mapY1 }),
};

if (document.fonts && document.fonts.load) document.fonts.load(`20px Bangers`).catch(() => {});
paintSound();
paintMenu();
fit();
show('menu');
requestAnimationFrame(frame);
