// Screensaver's page (JC, Nov 8 2026): a box bounces like an old screensaver, pauses, and you have
// 25 seconds to call the corner it will hit dead on. The boards come from shared/board.mjs, the
// same module the server scores runs with, so today's run is the same on every phone.
//
// Big moments (Dec 10 2026: JC wanted more action, bright point numbers and epic scenes, and said
// "Yes let's do it" to bringing the preview live): every bounce sparks, the last five seconds count
// down, the box goes into its corner in slow motion with the camera zooming in, a perfect corner
// freezes, flashes, shakes and throws confetti, the points pop huge and fly into the score, and
// shout-outs and streaks set the box on fire. All of it is for show: the points are exactly
// points() from board.mjs, so the server's replay and today's board are unchanged.
import { level, points, field, plan, GUESS_MS, LIVES, MAX_LEVEL } from '/screensaver/shared/board.mjs';

const API = '/screensaver/api';
const $ = (id) => document.getElementById(id);
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);
const lab = () => { try { const p = JSON.parse(localStorage.getItem('capra-lab.profile') || 'null'); return p && p.name && p.code ? { name: p.name, code: p.code } : null; } catch (e) { return null; } };
const COLORS = ['#3BE7FF', '#FF4FB4', '#FFD23F', '#62FF8A', '#B98CFF', '#FF8A3B', '#F4F6FF'];
const LETTERS = 'ABCDEFGHIJKLMNOP';
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* no storage */ } } };
const num = (n) => Number(n).toLocaleString('en-US');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mark = new Image();
mark.src = '/lab/capra-lab-mark.png';

async function api(path, body = {}) {
  const me = lab();
  let res, j;
  try {
    res = await fetch(API + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(me ? { ...body, lab: me } : body) });
    j = await res.json();
  } catch (e) { const err = new Error('Can’t reach the server. Check your connection.'); err.status = 0; throw err; }
  if (!res.ok) { const e = new Error(j.error || 'Something went wrong.'); e.status = res.status; throw e; }
  return j;
}
let toastT = null;
function toast(text) { const t = $('toast'); t.textContent = text; t.className = 'toast show'; clearTimeout(toastT); toastT = setTimeout(() => { t.className = 'toast'; }, 2600); }
function show(id) { for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id; window.scrollTo(0, 0); }

/* ---------- sound: all made here, no files ---------- */
let AC = null, muted = store.get('screensaver.sound') === 'off';
function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } }
  if (AC && AC.state === 'suspended') AC.resume().catch(() => {});
}
function tone(f, t = 0.12, type = 'square', vol = 0.06, when = 0, slide = 0) {
  if (!AC || muted) return;
  const t0 = AC.currentTime + when, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t0 + t);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + t);
  o.connect(g).connect(AC.destination); o.start(t0); o.stop(t0 + t + 0.05);
}
let noiseBuf = null;
function noise(t = 0.5, vol = 0.1, freq = 1200, when = 0, q = 0.7) {
  if (!AC || muted) return;
  if (!noiseBuf) { noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t0 = AC.currentTime + when, s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t0 + t);
  s.connect(f).connect(g).connect(AC.destination); s.start(t0); s.stop(t0 + t + 0.05);
}
const SFX = {
  bounce: (c) => tone(330 * Math.pow(1.122, c % 8), 0.07, 'square', 0.04),
  tick: (s) => tone(s <= 3 ? 1180 : 880, 0.06, 'square', 0.05),
  lock: () => { tone(520, 0.08, 'square', 0.05); tone(780, 0.1, 'square', 0.05, 0.07); },
  beat: () => { tone(72, 0.16, 'sine', 0.3); tone(62, 0.18, 'sine', 0.22, 0.17); },
  hit: () => { tone(150, 0.6, 'sine', 0.4, 0, 0.3); noise(0.35, 0.3, 900);
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, 'triangle', 0.09, 0.12 + i * 0.07)); noise(1.8, 0.09, 1700, 0.15, 0.5); },
  miss: () => { tone(220, 0.45, 'sawtooth', 0.07, 0, 0.45); noise(0.45, 0.14, 3200); },
  roll: () => tone(1500 + Math.random() * 300, 0.03, 'square', 0.02),
  call: () => [784, 1175].forEach((f, i) => tone(f, 0.14, 'triangle', 0.07, i * 0.08)),
  hot: (n) => [0, 4, 7, 12].forEach((s, i) => tone(392 * Math.pow(2, (s + Math.min(n, 10)) / 12), 0.12, 'square', 0.05, i * 0.06)),
  whoosh: () => noise(0.5, 0.12, 600, 0, 0.4),
  boom: () => { noise(0.9, 0.16, 2400); tone(90, 0.5, 'sine', 0.2, 0, 0.5); },
};
function soundLabel() { $('soundBtn').textContent = muted ? 'SOUND OFF' : 'SOUND ON'; }
$('soundBtn').onclick = () => { muted = !muted; store.set('screensaver.sound', muted ? 'off' : 'on'); soundLabel(); audio(); if (!muted) SFX.call(); };
soundLabel();

function help() {
  const v = document.createElement('div');
  v.className = 'veil';
  v.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><button class="round-btn x" type="button" aria-label="Close">✕</button><h2>HOW TO PLAY</h2><ul>
    <li><b>The box bounces like an old screensaver.</b> Off a wall it flips. Into a corner, dead on, and it stops.</li>
    <li><b>It pauses mid-flight.</b> You get 25 seconds to tap the corner it will hit. Picture the rest of its path, bounce by bounce.</li>
    <li><b>Then it plays out.</b> Right corner: 100 points and more for each level, plus up to 100 for a fast call.</li>
    <li><b>Boards keep coming.</b> Each one rolls straight into the next. Three wrong corners and the run is over, or tap <b>End Run</b> any time to bank your points.</li>
    <li><b>It gets harder.</b> Boards grow, the box shrinks, it bounces more before the corner, and later boards are rooms joined at their corners. The box slips through the gaps.</li>
    <li><b>Shout-outs</b> are for bragging, not points: a call under 3 seconds is a Lightning Call, three or more bounces after the pause is a Bank Shot, a corner in another room is Threaded the Gap, and corners in a row set the box on fire.</li>
    <li><b>Today’s run</b> is the same boards for everyone, and your first run of the day goes on the board. Practice is new boards every time.</li>
  </ul></div>`;
  v.addEventListener('click', (e) => { if (e.target === v || e.target.closest('.x')) v.remove(); });
  document.body.appendChild(v);
}
document.addEventListener('click', (e) => { if (e.target.closest('[data-help]')) help(); });

/* ---------- effects layer: confetti, sparks, flames, rings ---------- */
const FX = { cv: $('fx'), parts: [], rings: [], raf: null, last: 0 };
function fxSize() { const d = Math.min(2, window.devicePixelRatio || 1); FX.cv.width = innerWidth * d; FX.cv.height = innerHeight * d; FX.d = d; }
fxSize();
function fxRun() { if (!FX.raf) { FX.last = performance.now(); FX.raf = requestAnimationFrame(fxTick); } }
function burst(x, y, n, kind, opt = {}) {
  if (RM) n = Math.ceil(n / 4);
  for (let i = 0; i < n; i++) {
    const a = opt.up ? -Math.PI / 2 + (Math.random() - 0.5) * 2.4 : Math.random() * Math.PI * 2, sp = (opt.speed || 420) * (0.35 + Math.random() * 0.9);
    FX.parts.push({ kind, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: (opt.life || 1.6) * (0.6 + Math.random() * 0.6),
      c: opt.color || COLORS[Math.floor(Math.random() * COLORS.length)], s: (opt.size || 8) * (0.6 + Math.random() * 0.8), r: Math.random() * 6, vr: (Math.random() - 0.5) * 14 });
  }
  fxRun();
}
function ring(x, y, color, maxR, delay = 0) { FX.rings.push({ x, y, c: color, R: maxR, life: -delay, max: 0.7 }); fxRun(); }
function fxTick(t) {
  const dt = Math.min(0.05, (t - FX.last) / 1000); FX.last = t;
  const c = FX.cv.getContext('2d'), d = FX.d;
  c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, innerWidth, innerHeight);
  c.globalCompositeOperation = 'lighter';
  FX.rings = FX.rings.filter((r) => (r.life += dt) < r.max);
  for (const r of FX.rings) { if (r.life < 0) continue; const k = r.life / r.max; c.strokeStyle = r.c; c.globalAlpha = 1 - k; c.lineWidth = 8 * (1 - k) + 1; c.beginPath(); c.arc(r.x, r.y, r.R * (0.1 + 0.9 * Math.sqrt(k)), 0, Math.PI * 2); c.stroke(); }
  FX.parts = FX.parts.filter((p) => (p.life += dt) < p.max);
  for (const p of FX.parts) {
    const k = p.life / p.max;
    if (p.kind === 'conf') { p.vy += 900 * dt; p.vx *= 1 - 1.6 * dt; p.vy *= 1 - 1.2 * dt; }
    else if (p.kind === 'spark') { p.vy += 500 * dt; p.vx *= 1 - 2.5 * dt; p.vy *= 1 - 2.5 * dt; }
    else if (p.kind === 'flame') { p.vy -= 260 * dt; p.vx *= 1 - 3 * dt; }
    else if (p.kind === 'star') { p.vy += 160 * dt; p.vx *= 1 - 1.4 * dt; p.vy *= 1 - 1.4 * dt; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
    c.globalAlpha = Math.max(0, 1 - k * k);
    if (p.kind === 'conf') {
      c.globalCompositeOperation = 'source-over';
      c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.scale(1, Math.abs(Math.cos(p.r * 1.7)) + 0.2); c.fillStyle = p.c; c.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); c.restore();
      c.globalCompositeOperation = 'lighter';
    } else if (p.kind === 'flame') {
      c.fillStyle = k < 0.3 ? '#FFE14D' : k < 0.6 ? '#FF8A3B' : '#FF3B3B'; c.beginPath(); c.arc(p.x, p.y, p.s * (1 - k * 0.8), 0, Math.PI * 2); c.fill();
    } else {
      c.strokeStyle = p.c; c.lineWidth = p.kind === 'star' ? 3 : 2; c.lineCap = 'round';
      c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); c.stroke();
    }
  }
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  if (FX.parts.length || FX.rings.length) FX.raf = requestAnimationFrame(fxTick);
  else { FX.raf = null; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, FX.cv.width, FX.cv.height); }
}
function firework(x, y) { const col = COLORS[Math.floor(Math.random() * 6)]; burst(x, y, 60, 'star', { color: col, speed: 380, life: 1.3 }); burst(x, y, 20, 'star', { speed: 200, life: 1 }); ring(x, y, col, 120); SFX.boom(); }

/* ---------- pops: the big words and numbers ---------- */
function pop(html, cls, x, y, ms = 1400) {
  const el = document.createElement('div');
  el.className = 'pop ' + cls;
  el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.setProperty('--d', ms + 'ms');
  el.innerHTML = `<span>${html}</span>`;
  $('pops').appendChild(el);
  setTimeout(() => el.remove(), ms + 60);
  return el;
}
function sweep(title, sub) {
  const el = document.createElement('div');
  el.className = 'sweep'; el.innerHTML = `<b>${title}</b><small>${sub}</small>`;
  $('pops').appendChild(el); SFX.whoosh();
  setTimeout(() => el.remove(), 1350);
}
const sboxMid = () => { const r = $('sbox').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r }; };

/* ---------- drawing a board ---------- */
// The walls: every edge between a free cell and a wall, as line segments.
function walls(f) {
  const seg = [];
  for (let y = 0; y < f.H; y++) for (let x = 0; x < f.W; x++) {
    if (!f.ok(x, y)) continue;
    if (!f.ok(x, y - 1)) seg.push([x, y, x + 1, y]);
    if (!f.ok(x, y + 1)) seg.push([x, y + 1, x + 1, y + 1]);
    if (!f.ok(x - 1, y)) seg.push([x, y, x, y + 1]);
    if (!f.ok(x + 1, y)) seg.push([x + 1, y, x + 1, y + 1]);
  }
  return seg;
}
function fit(canvas, W, H, maxW, maxH) {
  const dpr = Math.min(3, window.devicePixelRatio || 1), pad = 10;
  const unit = Math.max(4, Math.min((maxW - pad * 2) / W, (maxH - pad * 2) / H));
  const w = Math.round(W * unit + pad * 2), h = Math.round(H * unit + pad * 2);
  canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  return { ctx: canvas.getContext('2d'), unit, pad, w, h, dpr };
}
function drawBoard(g, view, fx = {}) {
  const { ctx, unit, pad } = g;
  ctx.save(); ctx.translate(pad, pad);
  for (const [x, y, rw, rh] of view.rooms) { ctx.fillStyle = '#070A1E'; ctx.fillRect(x * unit, y * unit, rw * unit, rh * unit); }
  // faint dots on the grid, so a sharp eye can count
  if (unit >= 9) {
    ctx.fillStyle = 'rgba(120, 140, 255, 0.16)';
    for (let y = 0; y <= view.H; y++) for (let x = 0; x <= view.W; x++) if (view.f.ok(x, y) || view.f.ok(x - 1, y - 1)) ctx.fillRect(x * unit - 1, y * unit - 1, 2, 2);
  }
  const path = () => { ctx.beginPath(); for (const [x1, y1, x2, y2] of view.walls) { ctx.moveTo(x1 * unit, y1 * unit); ctx.lineTo(x2 * unit, y2 * unit); } };
  ctx.lineWidth = Math.max(2, unit * 0.14); ctx.lineCap = 'square';
  const hue = fx.rainbow != null ? (performance.now() / 3) % 360 : null;      // the walls go rainbow on a perfect corner
  ctx.strokeStyle = hue != null ? `hsl(${hue}, 100%, 62%)` : '#3BE7FF';
  ctx.shadowColor = hue != null ? `hsl(${hue}, 100%, 62%)` : 'rgba(59, 231, 255, 0.7)'; ctx.shadowBlur = hue != null ? 18 : 8;
  path(); ctx.stroke();
  const wf = G.wall ? 1 - (performance.now() - G.wall.t) / 260 : 0;          // a wall flashes the box's color on a bounce
  if (wf > 0 && !RM) { ctx.globalAlpha = wf * 0.8; ctx.strokeStyle = G.wall.c; ctx.shadowColor = G.wall.c; ctx.shadowBlur = 22; path(); ctx.stroke(); ctx.globalAlpha = 1; }
  ctx.restore();
}
function drawBox(g, x, y, color, glow = 0) {
  const { ctx, unit, pad } = g;
  const inset = unit * 0.06, s = unit - inset * 2, r = Math.min(8, unit * 0.22);
  const px = pad + x * unit + inset, py = pad + y * unit + inset;
  ctx.save();
  ctx.shadowColor = color; ctx.shadowBlur = 10 + glow * 30;
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(px, py, s, s, r); ctx.fill();
  ctx.shadowBlur = 0;
  if (mark.complete && mark.naturalWidth && s >= 16) ctx.drawImage(mark, px + s * 0.14, py + s * 0.14, s * 0.72, s * 0.72);
  ctx.restore();
}

/* ---------- home: an idle screensaver ---------- */
let demoRaf = null;
function demo() {
  const cv = $('demo');
  const W = 16, H = 12, rooms = [[0, 0, W, H]], f = field(rooms);
  const view = { W, H, rooms, f, walls: walls(f) };
  const dpr = Math.min(3, window.devicePixelRatio || 1), w = cv.clientWidth || 320, h = w * 3 / 4;
  cv.width = w * dpr; cv.height = h * dpr;
  const ctx = cv.getContext('2d');
  const unit = Math.min(w / W, h / H), g = { ctx, unit, pad: (w - W * unit) / 2, w, h };
  let x = 1, y = 3, vx = 1, vy = 1, c = 0, t0 = performance.now(), last = { x, y };
  cancelAnimationFrame(demoRaf);
  const tick = (t) => {
    if ((t - t0) / 260 >= 1) {
      t0 = t; last = { x, y };
      if (x + vx < 0 || x + vx > W - 1) { vx = -vx; c++; }
      if (y + vy < 0 || y + vy > H - 1) { vy = -vy; c++; }
      x += vx; y += vy;
    }
    const kk = Math.min(1, (t - t0) / 260);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
    drawBoard(g, view);
    drawBox(g, last.x + (x - last.x) * kk, last.y + (y - last.y) * kk, COLORS[c % COLORS.length]);
    if (!$('home').hidden) demoRaf = requestAnimationFrame(tick);
  };
  demoRaf = requestAnimationFrame(tick);
}

let hello = null;
async function home() {
  stopGame();
  show('home');
  demo();
  try {
    hello = await api('/hello');
    $('brewNote').hidden = !hello.brew;
    const d = new Date(hello.date + 'T12:00:00');
    $('todayTitle').textContent = 'TODAY’S RUN · ' + d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase();
    $('lifeBox').hidden = !(lab() && !hello.mine);         // the Extra Life is for the run that counts
    if (hello.mine) {
      $('todayNote').textContent = `You scored ${hello.mine.score} today: level ${hello.mine.level}, #${hello.mine.rank} of ${hello.mine.of}. Play it again for fun; only your first run counts.`;
      $('dailyBtn').textContent = 'Play today’s boards again';
    } else if (!lab()) {
      $('todayNote').textContent = 'The same boards for everyone today. Three wrong corners and the run is over, or end it whenever you like. Sign in to Capra Lab to post your score.';
    }
    board(hello.date);
  } catch (e) { toast(e.message); }
}
async function board(date, box = $('board'), me = null) {
  try {
    const b = await api('/board', { date });
    const mine = me || (lab() ? lab().name : null);
    box.innerHTML = b.top.length ? b.top.slice(0, 10).map((r, i) => `<li class="${r.name === mine ? 'me' : ''}"><span>${i + 1}</span><span class="nm">${esc(r.name)}<small>level ${r.level} · ${r.right} right</small></span><b>${r.score}</b></li>`).join('')
      : '<li><span></span><span class="nm muted">Nobody yet today. Be first.</span><b></b></li>';
  } catch (e) { box.innerHTML = `<li><span></span><span class="nm muted">${esc(e.message)}</span><b></b></li>`; }
}
$('dailyBtn').onclick = () => { audio(); start(hello && !hello.mine ? 'daily' : 'replay'); };
$('practiceBtn').onclick = () => { audio(); start('practice'); };

/* ---------- a run ---------- */
const G = { mode: null, seed: null, n: 0, lives: LIVES, extra: 0, score: 0, shown: 0, picks: [], lv: null, view: null, g: null, raf: null, timer: null, cd: null, phase: null, pick: null,
  pausedAt: 0, ended: false, tok: 0, streak: 0, bestStreak: 0, lightning: 0, cam: { k: 0, fx: 0, fy: 0, sx: 0, sy: 0 }, camT: { z: 1, ox: 0, oy: 0 }, wall: null, lastI: 0, lastSec: 0, beatAt: 0, lost: -1 };
// effects that land later belong to this board only: a new board or the end of the run drops them
const later = (f, ms) => { const tk = G.tok; setTimeout(() => { if (G.tok === tk) f(); }, ms); };
function stopGame() { G.tok++; cancelAnimationFrame(G.raf); clearTimeout(G.timer); clearInterval(G.cd); G.raf = null; G.cd = null; G.phase = null; chant(false); }
// Boards roll on by themselves (JC, Nov 9 2026); this is how long the result stays up (a perfect
// corner a little longer, so its moment can play out).
const NEXT_MS = 3000, HIT_MS = 3800, OVER_MS = 2600;
const PROMPT_H = 132;   // the result line, the countdown and the End Run button
const SLOW = 5;         // the last steps into the corner play in slow motion
// An Extra Life card from the lab's daily Card Draw (JC, Nov 2026): today's counted run gets a
// fourth heart. The server spends the card only if the run goes on past the third miss.
const MISSES = ['NO', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'];
const STREAKS = { 2: 'DOUBLE!', 3: 'ON FIRE!', 5: 'UNSTOPPABLE!', 7: 'LEGENDARY!', 10: 'SCREENSAVER LEGEND!' };
function start(mode) {
  cancelAnimationFrame(demoRaf);
  const offer = $('lifeOffer'), extra = mode === 'daily' && offer && offer.armed ? 1 : 0;
  Object.assign(G, { mode, seed: mode === 'practice' ? 'p:' + Math.random().toString(36).slice(2) : 'ss:' + hello.date, n: 0, lives: LIVES + extra, extra, score: 0, shown: 0, picks: [], ended: false,
    streak: 0, bestStreak: 0, lightning: 0, lost: -1 });
  show('game');
  next();
}
// JC (Nov 9 2026): "an 'End Run' button so the user has an option to end and count their points".
// Ending mid-board drops that board (no life lost, no points); everything banked counts.
function endRun() {
  if (!G.mode || $('game').hidden) return;
  G.ended = true;
  if (!G.picks.length) return home();          // nothing played yet: nothing to count
  finish();
}
$('quitBtn').onclick = endRun;
function hud() {
  $('lvl').textContent = 'LEVEL ' + G.n;
  $('pts').textContent = num(G.shown);
  $('lives').innerHTML = Array.from({ length: LIVES + G.extra }, (_, i) => (i < G.lives ? '♥' : `<i class="${i === G.lost ? 'lost' : ''}">♥</i>`)).join('');
  const s = $('streak');
  s.textContent = G.streak >= 2 ? 'STREAK ' + G.streak : '';
  s.className = 'streak' + (G.streak >= 3 ? ' fire' : '');
}
function osd(text, pause = false) { const o = $('osd'); o.textContent = text; o.className = 'osd' + (pause ? ' pause' : ''); }
function chant(on) { const c = $('chant'); if (c) c.className = 'chant' + (on ? ' on' : ''); }
// the score rolls up to what's banked
function rollScore() {
  const from = G.shown, to = G.score, t0 = performance.now(), dur = 700;
  const el = $('pts'); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    G.shown = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
    $('pts').textContent = num(G.shown);
    if (Math.random() < 0.5) SFX.roll();
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
const isWide = () => matchMedia('(orientation: landscape) and (min-width: 600px)').matches;
// The board gets the room left once the result, the countdown and End Run fit below it; sideways
// (JC: "maximize viewport in landscape") it is as tall as the screen, the readouts beside it.
function relayout() {
  const lv = G.lv, gb = document.querySelector('.gbox'), r = gb.getBoundingClientRect();
  const maxW = gb.clientWidth - 22, sb = $('probeB').offsetHeight || 0, st = $('probeT').offsetHeight || 0;
  const tall = (window.visualViewport && window.visualViewport.height) || innerHeight;
  const maxH = isWide() ? Math.max(160, tall - st - sb - 16 - 26)
    : Math.max(200, Math.min(tall - r.top - 30 - PROMPT_H - sb, maxW));
  G.g = fit($('cv'), lv.W, lv.H, maxW, maxH);
}

function next() {
  stopGame();
  G.n++;
  const lv = level(G.seed, G.n), f = field(lv.rooms);
  G.lv = lv;
  G.view = { W: lv.W, H: lv.H, rooms: lv.rooms, f, walls: walls(f) };
  // which steps changed direction, for the color on each bounce
  G.colors = [0];
  for (let i = 1; i < lv.path.length; i++) {
    const a = lv.path[i - 1], b = lv.path[i];
    G.colors.push(G.colors[i - 1] + (a.vx !== b.vx || a.vy !== b.vy ? 1 : 0));
  }
  G.cam = { k: 0, fx: 0, fy: 0, sx: 0, sy: 0 };
  G.wall = null; G.lost = -1; G.pick = null;
  relayout();
  hud();
  $('prompt').innerHTML = '<p class="say">Watch it…</p>';
  osd('▶ PLAY');
  frame(0);
  // a banner for the first board, every fifth level and when rooms join
  const was = G.n > 1 ? plan(G.n - 1) : null, now = plan(G.n);
  let banner = null;
  if (G.n === 1) banner = ['GET READY!', 'CALL THE CORNER'];
  else if (now.rooms > was.rooms) banner = ['ROOMS JOINED!', `LEVEL ${G.n} · ${now.rooms} ROOMS`];
  else if (G.n % 5 === 0) banner = [`LEVEL ${G.n}!`, 'BIGGER BOARD, SMALLER BOX'];
  // the stretch before the pause takes about two seconds, however long it is
  const go = () => { G.phase = 'play'; play(0, lv.pause, Math.min(10, Math.max(3, lv.pause / 1.9)), () => pause()); };
  if (banner) { sweep(...banner); G.phase = 'banner'; G.timer = setTimeout(go, RM ? 300 : 1000); } else go();
}
// Animate the box from path[a] to path[b] at `speed` steps a second; `slow` brings it into its
// corner in slow motion, the camera closing in.
function play(a, b, speed, done, slow = false) {
  let k = a, last = performance.now();
  G.lastI = Math.floor(a);
  const tick = (t) => {
    const dt = Math.min(0.05, Math.max(0, (t - last) / 1000)); last = t;   // a frame's time can come just before the last
    let s = speed;
    if (slow && !RM) {
      const rem = b - k, near = Math.min(1, rem / SLOW);
      s = 1.7 + (speed - 1.7) * near;
      G.cam.k = Math.max(G.cam.k, 1 - Math.min(1, rem / (SLOW + 3)));
      if (rem < SLOW) { chant(true); if (t - G.beatAt > 520) { G.beatAt = t; SFX.beat(); } }
    }
    k = Math.min(b, k + dt * s);
    bounceCheck(k);
    frame(k, { markers: G.phase === 'reveal' });
    if (k >= b) { G.raf = null; done(); return; }
    G.raf = requestAnimationFrame(tick);
  };
  G.raf = requestAnimationFrame(tick);
}
// The camera: zooms toward a point and drifts it to the middle; shakes on the big moments.
function cam(g) {
  const c = G.cam, kk = RM ? 0 : c.k * c.k * (3 - 2 * c.k), z = 1 + 0.9 * kk;
  const ox = c.fx + (g.w / 2 - c.fx) * kk - z * c.fx + c.sx, oy = c.fy + (g.h / 2 - c.fy) * kk - z * c.fy + c.sy;
  g.ctx.setTransform(g.dpr * z, 0, 0, g.dpr * z, g.dpr * ox, g.dpr * oy);
  return { z, ox, oy };
}
// a spot on a board cell, in page coordinates (for the effects layer)
function toScreen(x, y, ex = 0.5, ey = 0.5) {
  const g = G.g, r = $('cv').getBoundingClientRect(), { z, ox, oy } = G.camT;
  return { x: r.left + z * (g.pad + (x + ex) * g.unit) + ox, y: r.top + z * (g.pad + (y + ey) * g.unit) + oy };
}
// sparks where the box meets the wall, the wall flashing its color
function bounceCheck(k) {
  const i = Math.floor(k);
  while (G.lastI < i) {
    G.lastI++;
    if (G.colors[G.lastI] === G.colors[G.lastI - 1]) continue;
    const p = G.lv.path[G.lastI], q = G.lv.path[G.lastI - 1], col = COLORS[G.colors[G.lastI] % COLORS.length];
    const s = toScreen(p.x, p.y, 0.5 + (q.vx !== p.vx ? q.vx * 0.5 : 0), 0.5 + (q.vy !== p.vy ? q.vy * 0.5 : 0));
    burst(s.x, s.y, 14, 'spark', { color: col, speed: 260, life: 0.5 });
    G.wall = { t: performance.now(), c: col };
    SFX.bounce(G.colors[G.lastI]);
  }
}
function frame(k, extra = {}) {
  const g = G.g, { ctx, unit, pad, w, h, dpr } = g, { path } = G.lv;
  const i = Math.floor(k), f = k - i, p = path[i], q = path[Math.min(i + 1, path.length - 1)];
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
  G.camT = cam(g);
  drawBoard(g, G.view, extra);
  // a short fading trail shows which way it's going (a fire trail on a streak)
  const fire = G.streak >= 3;
  for (let j = Math.max(0, i - 12); j <= i; j++) {
    const a = (j - (i - 12)) / 13;
    ctx.fillStyle = fire ? `rgba(255, 138, 59, ${0.08 + a * 0.4})` : `rgba(255, 255, 255, ${0.05 + a * 0.22})`;
    const s = unit * (0.18 + a * (fire ? 0.3 : 0.12));
    ctx.fillRect(pad + (path[j].x + 0.5) * unit - s / 2, pad + (path[j].y + 0.5) * unit - s / 2, s, s);
  }
  if (extra.markers) markers(extra);
  const bx = p.x + (q.x - p.x) * f, by = p.y + (q.y - p.y) * f;
  drawBox(g, bx, by, COLORS[G.colors[i] % COLORS.length], extra.glow || 0);
  if (extra.flash) flash(extra.flash);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (G.cam.k > 0.01 && !RM) { const bar = h * 0.11 * G.cam.k; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, bar); ctx.fillRect(0, h - bar, w, bar); }
  if (extra.white) { ctx.fillStyle = `rgba(255, 255, 255, ${extra.white})`; ctx.fillRect(0, 0, w, h); }
  if (extra.red) { ctx.fillStyle = `rgba(255, 40, 60, ${extra.red})`; ctx.fillRect(0, 0, w, h); }
  if (extra.static) {
    for (let n = 0; n < 260 * extra.static; n++) { const v = Math.floor(Math.random() * 255); ctx.fillStyle = `rgba(${v}, ${v}, ${v}, 0.55)`; ctx.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 30, 2); }
  }
  if (fire && !RM && Math.random() < 0.7) { const s = toScreen(bx, by); burst(s.x, s.y, 1, 'flame', { speed: 40, life: 0.6, size: Math.max(5, unit * 0.35) }); }
}
const pocketAt = (p) => ({ x: G.g.pad + (p.x + 0.5) * G.g.unit, y: G.g.pad + (p.y + 0.5) * G.g.unit });
function markers({ result, pulse }) {
  const { ctx, unit } = G.g;
  const r0 = Math.max(12, Math.min(22, unit * 0.48)), r = r0 * (pulse ? 1 + 0.08 * Math.sin(performance.now() / 160) : 1);
  G.lv.pockets.forEach((p, i) => {
    const c = pocketAt(p);
    const isPick = G.pick === p.id, isAns = result && p.id === G.lv.answer;
    ctx.save();
    ctx.lineWidth = 3;
    ctx.strokeStyle = isAns ? '#62FF8A' : isPick ? (result ? '#FF4D5E' : '#FFD23F') : 'rgba(255, 210, 63, 0.85)';
    ctx.fillStyle = isAns ? 'rgba(98, 255, 138, 0.35)' : isPick ? 'rgba(255, 210, 63, 0.35)' : 'rgba(0, 0, 0, 0.55)';
    if (pulse && !isPick) { ctx.shadowColor = '#FFD23F'; ctx.shadowBlur = 10; }
    ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#F4F6FF'; ctx.font = `${Math.round(r0 * 1.25)}px VT323, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(LETTERS[i] || '?', c.x, c.y + 1);
    if (result && isPick && !isAns) {        // a cracked pick
      ctx.strokeStyle = '#FF4D5E'; ctx.lineWidth = 3; ctx.beginPath();
      ctx.moveTo(c.x - r * 1.3, c.y - r * 1.1); ctx.lineTo(c.x - r * 0.2, c.y + r * 0.1); ctx.lineTo(c.x + r * 0.3, c.y - r * 0.4); ctx.lineTo(c.x + r * 1.3, c.y + r * 1.2);
      ctx.moveTo(c.x - r * 0.2, c.y + r * 0.1); ctx.lineTo(c.x - r * 0.6, c.y + r * 1.2); ctx.stroke();
    }
    ctx.restore();
  });
}
function flash(k) {
  const p = G.lv.pockets[G.lv.answer], c = pocketAt(p), { ctx, unit } = G.g;
  ctx.save();
  ctx.strokeStyle = `rgba(98, 255, 138, ${1 - k})`; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(c.x, c.y, unit * (0.6 + k * 3), 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function pause() {
  G.phase = 'pause';
  G.pausedAt = performance.now(); G.lastSec = 0;
  osd('❚❚ PAUSE', true);
  $('prompt').innerHTML = '<p class="say">Where will it hit? Tap a corner.</p><div class="timer" id="timer"><i></i></div>';
  const tick = (t) => {
    if (G.phase !== 'pause') return;
    const left = Math.min(GUESS_MS, Math.max(0, GUESS_MS - (t - G.pausedAt)));
    frame(G.lv.pause, { markers: true, pulse: true });
    const bar = $('timer');
    if (bar) { bar.firstElementChild.style.transform = `scaleX(${left / GUESS_MS})`; bar.classList.toggle('low', left < 6000); }
    const sec = Math.ceil(left / 1000);        // the last five seconds count down big
    if (sec <= 5 && sec >= 1 && sec !== G.lastSec) { G.lastSec = sec; const c = $('count'); c.textContent = sec; c.classList.remove('go'); void c.offsetWidth; c.classList.add('go'); SFX.tick(sec); }
    if (left <= 0) return choose(-1);
    G.raf = requestAnimationFrame(tick);
  };
  G.raf = requestAnimationFrame(tick);
}
$('cv').addEventListener('pointerdown', (e) => {
  if (G.phase !== 'pause') return;
  const rect = $('cv').getBoundingClientRect(), x = e.clientX - rect.left, y = e.clientY - rect.top;
  let best = null, bd = Infinity;
  for (const p of G.lv.pockets) { const c = pocketAt(p), d = Math.hypot(c.x - x, c.y - y); if (d < bd) { bd = d; best = p; } }
  if (best && bd <= Math.max(30, G.g.unit * 0.9)) choose(best.id);
});
function choose(id) {
  if (G.phase !== 'pause') return;
  cancelAnimationFrame(G.raf);
  G.phase = 'reveal';
  G.pick = id;
  $('count').classList.remove('go');
  const ms = Math.round(performance.now() - G.pausedAt);
  G.picks.push({ c: id, ms });
  osd('▶ PLAY');
  if (id >= 0) SFX.lock();
  $('prompt').innerHTML = `<p class="say">${id < 0 ? 'Time’s up!' : `Locked in: ${LETTERS[G.lv.pockets.findIndex((p) => p.id === id)]}`}</p>`;
  const ans = pocketAt(G.lv.pockets[G.lv.answer]);
  Object.assign(G.cam, { fx: ans.x, fy: ans.y });
  const left = G.lv.path.length - 1 - G.lv.pause;
  const speed = Math.min(26, Math.max(6, left / 2.4));
  play(G.lv.pause, G.lv.path.length - 1, speed, () => land(ms), true);
}
// which rooms a cell is in (a cell in the overlap is in two)
const roomsOf = (x, y) => G.lv.rooms.map(([rx, ry, rw, rh], i) => (x >= rx && y >= ry && x < rx + rw && y < ry + rh ? i : -1)).filter((i) => i >= 0);
function land(ms) {
  chant(false);
  const right = G.pick === G.lv.answer, end = G.lv.path.length - 1;
  const pts = right ? points(G.n, ms) : 0;
  const ansIdx = G.lv.pockets.findIndex((p) => p.id === G.lv.answer), ansP = G.lv.pockets[G.lv.answer];
  const at = toScreen(ansP.x, ansP.y), mid = sboxMid();
  const wasStreak = G.streak;
  if (right) { G.score += pts; G.streak++; G.bestStreak = Math.max(G.bestStreak, G.streak); if (ms < 3000) G.lightning++; }
  else { G.lives--; G.lost = G.lives; G.streak = 0; }
  const over = G.lives <= 0 || G.n >= MAX_LEVEL;
  // a frozen frame before everything goes off
  frame(end, { markers: true, result: true, glow: 1, white: right ? 0.85 : 0, red: right ? 0 : 0.3, static: right ? 0 : 1 });
  if (right) SFX.hit(); else SFX.miss();
  if (navigator.vibrate) navigator.vibrate(right ? [20, 40, 60] : [60, 40, 60]);
  hud();
  const cx = clamp(mid.x, 150, innerWidth - 150), topY = clamp(mid.r.top + mid.r.height * 0.28, 90, innerHeight - 120);
  later(() => {
    if (right) {
      ring(at.x, at.y, '#62FF8A', 160); ring(at.x, at.y, '#FFD23F', 230, 0.12); ring(at.x, at.y, '#FF4FB4', 300, 0.24);
      burst(at.x, at.y, 150, 'conf', { speed: 620, life: 2.2 }); burst(at.x, at.y, 40, 'spark', { speed: 520, life: 0.8 });
      pop('PERFECT CORNER!', 'burst', cx, topY, 1700);
      // the points, huge, then what they're made of (the same sum as points() in board.mjs)
      const px = clamp(at.x, 110, innerWidth - 110), py = clamp(at.y, 110, innerHeight - 160);
      later(() => pop('+' + pts, 'ptsPop', px, py, 1300), 260);
      const speedPts = pts - 100 - 20 * (G.n - 1), parts = [['CORNER', 100], ['LEVEL', 20 * (G.n - 1)], ['SPEED', speedPts]].filter(([, v]) => v > 0);
      parts.forEach(([l, v], i) => later(() => pop(`${l} <b>+${v}</b>`, 'tagPop', clamp(px + (i - (parts.length - 1) / 2) * 118, 70, innerWidth - 70), py + 78, 1100), 560 + i * 110));
      const calls = [];
      if (ms < 3000) calls.push(['LIGHTNING CALL!', 'call']);
      if (G.lv.left >= 3) calls.push([`${G.lv.left}-BOUNCE BANK SHOT!`, 'call']);
      const a = G.lv.path[G.lv.pause], b = G.lv.path[end];
      if (G.lv.rooms.length > 1 && !roomsOf(a.x, a.y).some((rm) => roomsOf(b.x, b.y).includes(rm))) calls.push(['THREADED THE GAP!', 'call']);
      if (G.streak >= 2) calls.push([STREAKS[G.streak] || `${G.streak} IN A ROW!`, 'hot']);
      calls.forEach(([t, c], i) => later(() => { pop(t, c, cx, clamp(mid.y + mid.r.height * 0.18, 120, innerHeight - 90), 1300); if (c === 'hot') SFX.hot(G.streak); else SFX.call(); }, 1050 + i * 520));
      later(() => {          // the number flies into the score
        const el = document.createElement('div'); el.className = 'fly'; el.textContent = '+' + pts; el.style.left = px + 'px'; el.style.top = py + 'px';
        document.body.appendChild(el);
        const tr = $('pts').getBoundingClientRect();
        el.animate([{ transform: 'translate(-50%, -50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${tr.left + tr.width / 2 - px}px), calc(-50% + ${tr.top + tr.height / 2 - py}px)) scale(.35)`, opacity: 0.4 }],
          { duration: RM ? 1 : 520, easing: 'cubic-bezier(.5, 0, .9, .5)', fill: 'forwards' }).onfinish = () => { el.remove(); rollScore(); };
      }, 1350);
    } else {
      pop(G.pick < 0 ? 'TIME!' : 'MISSED!', 'burst miss', cx, topY, 1500);
      later(() => pop(`IT HIT ${LETTERS[ansIdx]}`, 'small', cx, topY + 70, 1300), 300);
      if (wasStreak >= 3) later(() => pop(`${wasStreak}-CORNER STREAK OVER`, 'small', cx, clamp(mid.y + mid.r.height * 0.2, 120, innerHeight - 90), 1300), 700);
    }
    celebrate(end, right);
  }, RM ? 0 : 130);
  $('prompt').innerHTML = right
    ? `<p class="say good">PERFECT CORNER! +${pts}</p>`
    : `<p class="say bad">${G.pick < 0 ? 'Time!' : 'Nope.'} It hit ${LETTERS[ansIdx]}.</p>`;
  const wait = over ? OVER_MS + (right ? 800 : 0) : right ? HIT_MS : NEXT_MS, until = performance.now() + wait;
  $('prompt').insertAdjacentHTML('beforeend', over
    ? `<p class="soon" id="soon">${G.lives <= 0 ? `${MISSES[LIVES + G.extra]} MISSES. RUN OVER.` : 'THAT’S EVERY BOARD!'}</p><button class="btn wide" type="button" id="nextBtn">See your run</button>`
    : `<p class="soon" id="soon">NEXT BOARD IN ${Math.ceil(wait / 1000)}</p><button class="btn alt wide" type="button" id="endBtn">End Run · bank ${num(G.score)}</button>`);
  if (over) $('nextBtn').onclick = () => finish();
  else $('endBtn').onclick = endRun;
  if (!over) G.cd = setInterval(() => { const s = $('soon'); if (s) s.textContent = `NEXT BOARD IN ${Math.max(1, Math.ceil((until - performance.now()) / 1000))}`; }, 200);
  G.timer = setTimeout(() => { if (G.phase !== 'reveal') return; if (over) finish(); else next(); }, wait);
}
// after the freeze: the shake, the rainbow walls, the camera easing back out
function celebrate(end, right) {
  const t0 = performance.now(), dur = right ? 1500 : 900, k0 = G.cam.k;
  let shake = RM ? 0 : right ? 16 : 12;
  const tick = (t) => {
    if (G.phase !== 'reveal') return;
    const k = Math.min(1, (t - t0) / dur);
    shake *= 0.9;
    G.cam.sx = (Math.random() - 0.5) * shake; G.cam.sy = (Math.random() - 0.5) * shake;
    G.cam.k = k0 * (1 - Math.min(1, Math.max(0, (k - 0.35) / 0.65)));
    frame(end, { markers: true, result: true, glow: right ? 1 - k * 0.6 : 0, flash: right ? k : 0, rainbow: right && k < 0.95 ? k : null, static: right ? 0 : Math.max(0, 0.6 - k * 2), red: right ? 0 : Math.max(0, 0.25 - k) });
    if (k < 1) G.raf = requestAnimationFrame(tick);
  };
  G.raf = requestAnimationFrame(tick);
}

async function finish() {
  stopGame();
  show('over');
  const right = G.picks.filter((p, i) => p.c === level(G.seed, i + 1).answer).length;
  const played = G.picks.length, ended = G.ended && G.lives > 0;
  const bestKey = 'screensaver.best', best = Number(store.get(bestKey)) || 0, newBest = G.score > best && G.score > 0;
  if (newBest) store.set(bestKey, String(G.score));
  const el = $('overBody');
  el.innerHTML = `<div class="card" style="text-align:center"><h2>${ended ? 'RUN ENDED' : 'RUN OVER'}</h2><div class="big" id="bigScore">0</div>
      <div class="stats"><div><b>${played}</b><small>level</small></div><div><b>${right}</b><small>corners</small></div><div><b>${G.bestStreak}</b><small>best streak</small></div><div><b>${G.lightning}</b><small>lightning</small></div></div>
      <p class="note">${ended ? `${G.lives} ♥ left` : ''}${G.mode === 'practice' ? `${ended ? ' · ' : ''}practice` : G.mode === 'replay' ? `${ended ? ' · ' : ''}not counted` : ''}</p><p class="note" id="postLine"></p></div>
    <div id="shareBox"></div>
    <section class="card" id="overBoard" ${G.mode === 'practice' ? 'hidden' : ''}><h2>TODAY’S BOARD</h2><ul class="board" id="board2"></ul></section>
    <lab-runs-next${G.mode === 'daily' && lab() ? ' done' : ''}></lab-runs-next>
    <button class="btn wide" type="button" id="againBtn">Practice run</button>
    <button class="btn alt wide" type="button" id="homeBtn">Home</button>`;
  $('againBtn').onclick = () => { audio(); start('practice'); };
  $('homeBtn').onclick = () => home();
  // The results text (the same card in every Capra Lab game: /lab/share.js): a mark a board,
  // 🟩 the right corner, 🟥 a wrong one, ⬛ the clock ran out.
  if (window.CapraShare) {
    const marks = G.picks.map((p, i) => (p.c === level(G.seed, i + 1).answer ? '🟩' : p.c < 0 ? '⬛' : '🟥')).join('');
    const day = hello && hello.date ? new Date(hello.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
    const text = CapraShare.text({ emoji: '📺', game: 'Screensaver', sub: G.mode === 'practice' ? 'practice' : day,
      lines: [`${CapraShare.num(G.score)} pts · Level ${played} · ${right} perfect corner${right === 1 ? '' : 's'}`], grid: [marks] });
    $('shareBox').innerHTML = '<lab-text-share></lab-text-share>';
    $('shareBox').firstChild.set({ emoji: '📺', title: 'Screensaver', text, url: `${location.origin}/screensaver/` });
  }
  countUp(newBest);
  if (G.mode === 'daily') {
    if (!lab()) { $('postLine').textContent = 'Sign in to Capra Lab to put your runs on the board.'; }
    else {
      try {
        const needed = G.extra > 0 && played - right >= LIVES;      // it went on past the third miss
        const r = await api('/run', { date: hello.date, picks: G.picks, life: needed });
        let line = r.counted ? `#${r.rank} of ${r.of} today.` : 'Your first run today is the one on the board.';
        if (r.life) line += ' Your Extra Life card kept the run going.';
        else if (needed && r.counted) line += ` Your Extra Life card was gone, so the board counts up to your third miss: ${r.score} points.`;
        else if (G.extra) line += ' You didn’t need your Extra Life. It’s still in your hand.';
        $('postLine').textContent = line;
        hello.mine = { score: r.score, level: r.level, rank: r.rank, of: r.of };
        if (r.paid && window.CapraWallet) CapraWallet.paid(r.paid);   // the lab wallet: amber for today's run
        if (G.extra) { const o = $('lifeOffer'); if (o) o.disarm(); if (window.CapraCards) CapraCards.changed(); }
      } catch (e) { $('postLine').textContent = e.message; }
    }
  }
  if (G.mode !== 'practice') board(hello.date, $('board2'));
}
// the score counts up, then fireworks for a new best on this phone
async function countUp(newBest) {
  const el = $('bigScore'), t0 = performance.now(), dur = RM ? 1 : 1300;
  await new Promise((done) => {
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      el.textContent = num(Math.round(G.score * (1 - Math.pow(1 - k, 3))));
      if (k < 1 && G.score) { if (Math.random() < 0.6) SFX.roll(); requestAnimationFrame(step); } else { el.textContent = num(G.score); done(); }
    };
    requestAnimationFrame(step);
  });
  if (newBest && !$('over').hidden) {
    const r = el.getBoundingClientRect();
    pop('NEW BEST!', 'burst', r.left + r.width / 2, r.top + r.height / 2, 1900);
    for (let i = 0; i < 6; i++) setTimeout(() => { if (!$('over').hidden) firework(innerWidth * (0.15 + Math.random() * 0.7), innerHeight * (0.12 + Math.random() * 0.4)); }, 250 + i * 330);
  }
}

window.addEventListener('resize', () => {
  fxSize();
  if (!$('home').hidden) demo();
  else if (!$('game').hidden && G.lv && (G.phase === 'pause' || G.phase === 'banner')) { relayout(); frame(G.phase === 'pause' ? G.lv.pause : 0, { markers: G.phase === 'pause', pulse: true }); }
});
home();
