// You Toast (Dec 9 2026): the page. A 60-second heat on a sea of toasters that glow red before they pop; aim by
// pointing the phone (or tap where the toast is), blast the toast, then blast the pieces as they spin. The show builds
// like fireworks to a grand finale; crumbs pile up in the toasters and start little fires; flaming toast pays double.
// The rules and the show are in logic.mjs, the drawings in art.js, the sound in audio.js. This file runs it all.
import * as L from './logic.mjs';
import * as A from './art.js';
import { Sound } from './audio.js';

const $ = (id) => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d'), stage = $('stage');
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};
function player() { try { const p = JSON.parse(localStorage.getItem('capra-lab.profile') || 'null'); return p && p.handle ? p : null; } catch { return null; } }
const bestKey = () => `you-toast.best.${(player() || {}).handle || 'guest'}`;
const prefs = Object.assign({ sound: true, aim: 'motion', sens: 2, invert: false, swap: false, seen: false }, store.get('you-toast.prefs', {}));
const savePrefs = () => store.set('you-toast.prefs', prefs);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const R = Math.random, clamp = L.clamp, lerp = L.lerp, TAU = Math.PI * 2;
const { INK, CREAM, TAPE, TAPE_HI, PINK, CYAN, GREEN, ALARM, ORANGE, MUTE, font, big } = A;

/* ======================================================================= the screen and the art */
// quality steps down by itself if the phone struggles (the finale spams hundreds of things at once)
const Q = [{ dpr: 1.25, parts: 420, smoke: false, pools: false }, { dpr: 1.6, parts: 850, smoke: true, pools: true }, { dpr: 2, parts: 1400, smoke: true, pools: true }];
let q = 2, W = 1, H = 1, DPR = 1, V = L.view(800, 400), ins = { t: 0, r: 0, b: 0, l: 0 };
let ART = null, SKY = null, MOON = null, HILLS = null, GROUND = null, gctx = null;
function readSafe() { const s = getComputedStyle($('safe')); ins = { t: parseFloat(s.paddingTop) || 0, r: parseFloat(s.paddingRight) || 0, b: parseFloat(s.paddingBottom) || 0, l: parseFloat(s.paddingLeft) || 0 }; }
function fit() {
  const r = stage.getBoundingClientRect();
  W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
  DPR = Math.min(Q[q].dpr, window.devicePixelRatio || 1);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  V = L.view(W, H); readSafe();
  SKY = A.bakeSky(W, Math.ceil(V.hy)); MOON = A.bakeMoon(Math.round(Math.min(W, H) * 0.055)); HILLS = A.bakeHills(W, Math.round(H * 0.08));
  GROUND = document.createElement('canvas'); GROUND.width = W; GROUND.height = Math.max(1, Math.ceil(H - V.hy)); gctx = GROUND.getContext('2d');
  if (!aim.has) { aim.x = W / 2; aim.y = H * 0.42; }
  aim.x = clamp(aim.x, 0, W); aim.y = clamp(aim.y, 0, H);
}
new ResizeObserver(() => fit()).observe(stage);
window.addEventListener('orientationchange', () => setTimeout(fit, 250));
function bakeArt() {
  ART = {
    toasters: A.bakeToasters(), toast: A.bakeToast(), loaf: A.bakeLoaf(), sparks: A.bakeSparks(),
    glowWarm: A.bakeGlow('rgba(255,236,190,1)', 'rgba(255,140,50,.55)'), glowHot: A.bakeGlow('rgba(255,200,140,1)', 'rgba(255,60,20,.6)'),
    glowGold: A.bakeGlow('rgba(255,255,230,1)', 'rgba(255,210,63,.6)'), glowWhite: A.bakeGlow('rgba(255,255,255,1)', 'rgba(255,248,236,.5)'),
  };
}
// words and numbers are baked once and reused (text with an outline is slow to draw hundreds of times)
const wordCache = new Map();
function word(text, size, o = {}) {
  const k = `${text}|${size}|${o.color || ''}|${o.burst || ''}|${o.chroma ? 1 : 0}|${o.plain ? 1 : 0}`;
  let c = wordCache.get(k);
  if (!c) { if (wordCache.size > 320) wordCache.clear(); c = A.bakeWord(text, size, o); wordCache.set(k, c); }
  return c;
}

/* ======================================================================= state */
let mode = 'menu';              // menu | count | play | end | results
let T = 0, timeScale = 1, endAt = 0, runId = '';
let world = null;
const C = { x: 0, z: 0, h: 2, fm: 1, vx: 0, vz: 0, vh: 0, vfm: 0, punch: 0 };
const aim = { x: 400, y: 160, has: false, recoil: 0, lock: false };
const input = { down: false, nextAuto: 0, pointerAim: false };
let stats = null;
const fx = { floats: [], words: [], rings: [], streaks: [], lens: [], banner: null, bannerQ: [], flash: 0, flashCol: '#FFFFFF', shake: 0, sky: 0, big: null, lastWord: 0, lastPopWord: 0 };
const newStats = () => ({ score: 0, shown: 0, combo: 0, comboT: 0, bestCombo: 0, shots: 0, hits: 0, smashed: 0, air: 0, flaming: 0, golden: 0, loaves: 0, fires: 0, lobs: 0, splats: 0,
  segs: Array.from({ length: 6 }, () => ({ shots: 0, hits: 0, pts: 0 })) });
const seg = () => stats.segs[clamp(Math.floor(T / 10), 0, 5)];

function makeWorld(seed, demo) {
  const field = L.makeField(seed);
  for (const t of field) Object.assign(t, { heat: 0, pend: null, popT: -9, lever: 0, jolt: 0, loaded: true, fire: 0, nextFirePop: 0, pile: 0, noise: R(), smokeT: 0 });
  const show = demo ? [] : L.makeShow(seed, field, V);
  const evq = show.map((e) => ({ ...e, ws: e.t - (e.warm || 0) })).sort((a, b) => a.ws - b.ws);
  const byZone = Array.from({ length: L.ZONES }, (_, z) => field.filter((t) => t.zone === z && t.kind !== 'mega'));
  return { seed, demo, field, show, volleys: show.filter((e) => e.kind === 'volley'), evq, evI: 0, pending: [], flyers: [], parts: [],
    zones: Array.from({ length: L.ZONES }, () => ({ crumbs: 0 })), byZone, demoNext: 0, demoShell: 3, demoShot: 0 };
}
const heatClock = () => (world && world.demo ? 24 : T);
// a toaster is on fire until its fire time (0 means it never caught; the clock runs negative in the countdown)
const burning = (t) => t.fire > 0 && t.fire > T;

/* ======================================================================= the show: warming, popping, loaves */
function attach(e) {
  const w = world;
  if (e.kind === 'allpop') {
    for (const tt of w.field) {
      if (tt.kind === 'mega' || tt.pend) continue;
      const d = tt.z - C.z; if (d < 2.5 || Math.abs((tt.x - C.x) / d) > 0.85) continue;
      const sub = { t: e.t + R() * 0.3, kind: 'pop', id: tt.id, n: tt.kind === 'party' ? 3 : 1, warm: e.warm, hang: 1.8 + R() * 0.5, k: 0.5 + R() * 0.45 };
      tt.pend = sub; tt.loaded = true; w.pending.push(sub);
    }
    w.pending.push(e); return;
  }
  if (e.id != null && (e.kind === 'pop' || e.kind === 'shell' || e.kind === 'mega')) { const tt = w.field[e.id]; tt.pend = e; tt.loaded = true; }
  w.pending.push(e);
}
function fire(e) {
  switch (e.kind) {
    case 'phase': if (!world.demo) { if (e.i === 0) fx.bannerQ.push({ at: T + 0.8, i: 0 }); else { banner(e.i); Sound.stab(e.i); } Sound.music.setPhase(e.i); } break;
    case 'volley': { const c = L.zoneCenter(e.zone); wordWorld('BURSTING!', c.x, 2.2, c.z + 1, ORANGE, 26); break; }
    case 'allpop': shakeIt(10); flashIt(0.3, '#FFE6B0'); Sound.boom(true); bigWord('EVERYTHING POPS!', 40, ALARM); break;
    case 'pop': case 'mega': popToaster(world.field[e.id], e); break;
    case 'shell': launchLoaf(world.field[e.id], e); break;
  }
}
function shadeNow() {
  const t = heatClock(), r = R();
  if (t < 12) return r < 0.8 ? 0 : 1;
  if (t < 25) return r < 0.3 ? 0 : r < 0.9 ? 1 : 2;
  if (t < 38) return r < 0.4 ? 1 : r < 0.9 ? 2 : 3;
  if (t < 50) return r < 0.2 ? 1 : r < 0.65 ? 2 : 3;
  return r < 0.25 ? 0 : r < 0.5 ? 1 : r < 0.75 ? 2 : 3;
}
function newSlice(o) {
  const f = { kind: 'slice', level: 0, rot: (R() - 0.5) * 0.5, vr: (R() < 0.5 ? -1 : 1) * (1.5 + R() * 4.5), flip: 0, vf: (R() < 0.5 ? -1 : 1) * (2 + R() * 8),
    shade: shadeNow(), golden: false, flaming: false, lob: false, poly: null, cen: [0, 0], size: L.TOAST.w, born: T, sx: null, ...o };
  f.r = 0.52 * f.size;
  world.flyers.push(f);
  return f;
}
function popToaster(tt, e) {
  tt.pend = null; tt.popT = T; tt.loaded = false; tt.jolt = 1;
  const mega = tt.kind === 'mega', sc = L.scaleOf(tt), wide = tt.kind === 'party';
  const L0 = L.launchFor(V, tt, e.k ?? 0.7, e.hang ?? 2);
  const n = e.n || 1, spread = (0.35 + tt.z * 0.04) * (mega ? 2.4 : 1);
  for (let i = 0; i < n; i++) {
    const slotX = wide ? (i % 2 ? 0.42 : -0.42) * sc : mega ? (i - (n - 1) / 2) * 0.5 : 0;
    const f = newSlice({ x: tt.x + slotX, y: L0.y0, z: tt.z + (i % 2 ? 0.1 : -0.1) * sc,
      vx: (R() - 0.5) * spread * 2 + (n > 1 ? (i - (n - 1) / 2) * spread * 0.6 : 0), vy: L0.vy * (0.86 + R() * 0.26), vz: (R() - 0.5) * 0.5, g: L0.g,
      size: L.TOAST.w * (mega ? 2.6 : 1), golden: !!e.golden && i === 0, flaming: burning(tt) || !!e.flaming, lob: !!e.lob });
    if (f.lob) aimLob(f, e.hang || 2);
  }
  const p = L.project(cam(), V, tt.x, 0.5, tt.z);
  if (p && p.s * L.widthOf(tt) > 30) { // a puff of steam and spring lines at the slot
    const ty = p.y - (L.TOASTER.h * sc - 0.5) * p.s;
    fx.rings.push({ x: p.x, y: ty, t0: performance.now(), r0: p.s * 0.15, r1: p.s * 0.75 * sc, col: 'rgba(255,248,236,.9)', life: 240, w: 2.5 });
    for (let i = 0; i < 2; i++) smoke(tt.x + (R() - 0.5) * 0.3 * sc, L.TOASTER.h * sc + 0.05, tt.z, 0.7);
  }
  if (!world.demo && p) {
    Sound.pop(clamp(p.x / W * 2 - 1, -1, 1), clamp(9 / p.d, 0.12, 1));
    if (p.s * 1.1 > 80 && T - fx.lastPopWord > 2.5 && R() < 0.3) { fx.lastPopWord = T; addWord('POP!', p.x, p.y - p.s * 0.9, CREAM, 22); }
  }
  if (mega) { shakeIt(7); C.punch = 0.05; if (!world.demo) { Sound.boom(); if (p) addWord('MEGA POP!', p.x, p.y - p.s * 4.5, TAPE, 30, true); } }
}
function aimLob(f, hang) {
  const tz = C.z + 0.9; f.lobDX = (R() - 0.5) * 0.5; f.lobDY = (R() - 0.3) * 0.35; f.g = 5.5;
  f.vx = (C.x + f.lobDX - f.x) / hang; f.vz = (tz - f.z) / hang; f.vy = (C.h + f.lobDY - f.y) / hang + f.g * hang / 2; f.lobT = T + hang; f.vf *= 0.5;
}
const FIRE_COLORS = ['gold', 'pink', 'cyan', 'green', 'orange', 'white'];
function launchLoaf(tt, e) {
  tt.pend = null; tt.popT = T; tt.loaded = false; tt.jolt = 1;
  const L0 = L.launchFor(V, tt, e.mega ? 0.62 : 0.82, e.hang || 1.4);
  world.flyers.push({ kind: 'loaf', level: 0, x: tt.x, y: L0.y0, z: tt.z, vx: (R() - 0.5) * 0.3, vy: L0.vy, vz: 0, g: L0.g, rot: 0, vr: (R() - 0.5) * 1.5, flip: 0, vf: 0,
    size: e.mega ? 3.4 : 0.95, slices: e.slices || 8, mega: !!e.mega, color: FIRE_COLORS[Math.floor(R() * FIRE_COLORS.length)], r: 0.45 * (e.mega ? 3.4 : 0.95), born: T, sx: null });
  if (!world.demo) Sound.whoosh();
}
function burstLoaf(f, sniped) {
  f.dead = true;
  const sp0 = (1.0 + f.z * 0.085) * (f.mega ? 1.9 : 1);
  const rings = f.mega ? [[16, 1], [8, 0.55]] : [[f.slices, 1]];
  for (const [cnt, k] of rings) for (let i = 0; i < cnt; i++) {
    const a = (i / cnt) * TAU + R() * 0.15, sp = sp0 * k * (0.85 + R() * 0.3);
    newSlice({ x: f.x, y: f.y, z: f.z, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + sp0 * 0.25, vz: (R() - 0.5) * sp * 0.4, g: f.g * 0.42,
      size: L.TOAST.w * (f.mega ? 1.5 : 1), golden: f.mega && k === 1 && i % 5 === 0, vr: (R() - 0.5) * 14, vf: (R() - 0.5) * 16 });
  }
  const n = f.mega ? 170 : 55;
  for (let i = 0; i < n; i++) {
    const a = R() * TAU, b = (R() - 0.5) * Math.PI, sp = sp0 * (0.8 + R() * 0.9) * 1.25;
    spark(f.x, f.y, f.z, Math.cos(a) * Math.cos(b) * sp, Math.sin(a) * Math.cos(b) * sp, Math.sin(b) * sp * 0.5, R() < 0.25 ? 'white' : f.color, 0.9 + R() * 0.8, f.g * 0.12, 0.12);
  }
  const p = L.project(cam(), V, f.x, f.y, f.z);
  if (p) {
    fx.rings.push({ x: p.x, y: p.y, t0: performance.now(), r0: 4, r1: p.s * (f.mega ? 6 : 2.4), col: A.SPARK_COLORS[f.color], life: 420, w: 5 });
    if (!world.demo && (f.mega || sniped || R() < 0.4)) addWord(f.mega ? 'KA-BOOOM!' : sniped ? 'LOAF SNIPED!' : (R() < 0.5 ? 'KA-BOOM!' : 'FWOOMP!'), p.x, p.y - 20, f.mega ? TAPE : sniped ? PINK : CREAM, f.mega ? 44 : sniped ? 28 : 22, !!f.mega || sniped);
  }
  fx.sky = Math.max(fx.sky, f.mega ? 0.9 : 0.35); fx.skyCol = A.SPARK_COLORS[f.color];
  if (!world.demo) { Sound.boom(f.mega); shakeIt(f.mega ? 16 : 4); if (f.mega) flashIt(0.5, '#FFF2C8'); }
}

/* ======================================================================= particles */
function spark(x, y, z, vx, vy, vz, col, life, g = 3, size = 0.09) {
  const w = world; if (w.parts.length >= Q[q].parts) return;
  w.parts.push({ k: 0, x, y, z, vx, vy, vz, g, life, age: 0, col, size, drag: 1.2, px: null, py: null });
}
function crumbs(x, y, z, n, shade, sp = 1) {
  const w = world, sh = A.SHADES[shade];
  for (let i = 0; i < n && w.parts.length < Q[q].parts; i++) {
    const a = R() * TAU;
    w.parts.push({ k: 1, x, y, z, vx: Math.cos(a) * sp * (0.4 + R()), vy: (0.5 + R() * 1.4) * sp, vz: (R() - 0.5) * sp, g: 9 + z * 0.4, life: 1.6, age: 0, col: R() < 0.5 ? sh.crust : sh.inner, size: 0.03 + R() * 0.035, drag: 0.4 });
  }
}
function smoke(x, y, z, big = 1) {
  const w = world; if (!Q[q].smoke || w.parts.length >= Q[q].parts) return;
  w.parts.push({ k: 2, x: x + (R() - 0.5) * 0.2, y, z, vx: (R() - 0.5) * 0.3, vy: 0.6 + R() * 0.5, vz: 0, g: 0, life: 1.6 + R(), age: 0, size: 0.18 * big, drag: 0.3 });
}
function ember(x, y, z) { spark(x + (R() - 0.5) * 0.2, y, z, (R() - 0.5) * 0.5, 0.8 + R() * 1.2, (R() - 0.5) * 0.3, R() < 0.5 ? 'orange' : 'red', 0.6 + R() * 0.5, -0.5, 0.06); }

/* ======================================================================= crumbs and fires */
function nearestToaster(x, z) {
  const list = world.byZone[L.zoneOf(x, z)]; let best = null, bd = 1e9;
  for (const t of list) { const d = (t.x - x) ** 2 + (t.z - z) ** 2; if (d < bd) { bd = d; best = t; } }
  return best;
}
function addCrumbs(x, z, amount) {
  const zi = L.zoneOf(x, z), zn = world.zones[zi]; zn.crumbs += amount;
  const near = nearestToaster(x, z); if (near) near.pile = Math.min(60, near.pile + amount);
  if (zn.crumbs < L.fireAt(heatClock())) return;
  if (world.field.reduce((n, t) => n + (burning(t) ? 1 : 0), 0) >= L.fireMax(heatClock())) return;
  let best = null;
  for (const t of world.byZone[zi]) if (!(burning(t)) && (!best || t.pile > best.pile)) best = t;
  if (!best) return;
  zn.crumbs -= L.FIRE.cost; best.pile *= 0.5; ignite(best);
}
function ignite(tt) {
  tt.fire = T + lerp(L.FIRE.burn[0], L.FIRE.burn[1], R()); tt.nextFirePop = T + 0.7;
  const p = L.project(cam(), V, tt.x, L.TOASTER.h, tt.z);
  for (let i = 0; i < 14; i++) ember(tt.x, L.TOASTER.h, tt.z);
  if (world.demo) return;
  stats.fires++;
  Sound.fwoosh();
  if (p && (stats.fires === 1 || (stats.fires <= 4 && R() < 0.5))) addWord(stats.fires === 1 ? 'CRUMB FIRE!' : 'FWOOSH!', p.x, p.y - p.s * 0.8, ORANGE, stats.fires === 1 ? 30 : 24, stats.fires === 1);
}

/* ======================================================================= blasting */
function shoot(sx, sy) {
  if (mode !== 'play' || T < 0 || T >= L.HEAT_SECS) return;
  stats.shots++; seg().shots++;
  Sound.blast();
  fx.streaks.push({ x: sx, y: sy, t0: performance.now() });
  aim.recoil = 1;
  const rad = input.pointerAim ? 22 : 18, hits = [];
  for (const f of world.flyers) {
    if (f.dead || f.sx == null) continue;
    const d = Math.hypot(f.sx - sx, f.sy - sy);
    if (d < f.sr + rad) hits.push(f);
  }
  if (!hits.length) {
    if (stats.combo >= 5) addWord('COMBO DROPPED', sx, sy - 34, MUTE, 20);
    stats.combo = 0; Sound.miss();
    fx.rings.push({ x: sx, y: sy, t0: performance.now(), r0: 6, r1: 22, col: 'rgba(255,248,236,.6)', life: 220, w: 2 });
    return;
  }
  stats.hits++; seg().hits++;
  const before = L.comboMul(stats.combo);
  let total = 0;
  const n = hits.length, quiet = n >= 3;
  for (const f of hits) total += hitFly(f, quiet);
  const m = L.comboMul(stats.combo);
  if (n >= 2) {
    const bonus = L.multiBonus(n); total += bonus;
    addFloat(`+${L.fmt(quiet ? total : bonus)}`, sx, sy - 40, quiet ? total : bonus, true);
    addWord(L.callout(n), sx, sy - 86, n >= 5 ? PINK : TAPE, n >= 5 ? 34 : 28, n >= 3);
    Sound.multi(n); shakeIt(Math.min(12, n * 1.6));
  }
  if (m > before) { hudWord(`x${m} COMBO!`, m >= 4 ? PINK : TAPE); Sound.tier(m); }
  stats.score += total; seg().pts += total;
}
function hitFly(f, quiet = false) {
  const d = f.z - C.z;
  stats.combo++; stats.comboT = L.COMBO_WINDOW; stats.bestCombo = Math.max(stats.bestCombo, stats.combo);
  const pts = L.pointsFor({ level: f.level, kind: f.kind === 'loaf' ? 'loaf' : 'slice', d, combo: stats.combo, flaming: f.flaming, golden: f.golden, lob: f.lob });
  if (f.kind === 'loaf') stats.loaves++; else if (f.level === 0) stats.smashed++; else stats.air++;
  if (f.flaming) stats.flaming++;
  if (f.golden) stats.golden++;
  if (f.lob) stats.lobs++;
  if (!quiet) addFloat(`+${L.fmt(pts)}`, f.sx, f.sy - 8, pts, false);
  const pan = clamp(f.sx / W * 2 - 1, -1, 1);
  if (f.kind === 'loaf') burstLoaf(f, true); else breakFly(f, true);
  Sound.crunch(f.level, pan); Sound.ding(Math.min(13, Math.floor(stats.combo / 3)), pan);
  if (f.golden) { Sound.sparkle(); addWord('GOLDEN SLICE!', f.sx, f.sy - 44, TAPE, 30, true); flashIt(0.12, '#FFE680'); }
  if (f.lob) addWord(d < 5 ? 'POINT BLANK!' : 'DENIED!', f.sx, f.sy - 40, CYAN, 28, true);
  if (navigator.vibrate) try { navigator.vibrate(f.level === 0 ? 14 : 8); } catch { /* no buzz */ }
  return pts;
}
// toast breaks like extra crisp toast: a slice into two or three pieces, a piece into two bits, a bit into crumbs
function breakFly(f, scored) {
  f.dead = true;
  const kids = L.shatter(f.poly || A.POLY, f.level, R);
  const pc = f.cen || [0, 0], cr = Math.cos(f.rot), sr = Math.sin(f.rot);
  const kick = (1.3 + f.z * 0.085) * (f.size / L.TOAST.w > 1.2 ? 1.4 : 1);
  for (const poly of kids) {
    const cen = L.centroid(poly), dx = (cen[0] - pc[0]) * f.size, dy = (cen[1] - pc[1]) * f.size;
    const ox = dx * cr - dy * sr, oy = -(dx * sr + dy * cr), len = Math.hypot(ox, oy) || 1;
    const baked = A.bakePiece(ART.toast[f.golden ? 4 : f.shade].front[0], poly, cen);
    world.flyers.push({ kind: f.level === 0 ? 'piece' : 'bit', level: f.level + 1, x: f.x + ox, y: f.y + oy, z: f.z, vx: f.vx * 0.45 + (ox / len) * kick * (0.8 + R() * 0.5),
      vy: Math.max(f.vy * 0.35, 0) + (oy / len) * kick * 0.6 + kick * (0.7 + R() * 0.5), vz: f.vz * 0.5 + (R() - 0.5) * 0.6, g: f.g, rot: f.rot, vr: (R() - 0.5) * 16, flip: 0, vf: 0,
      poly, cen, baked, shade: f.shade, golden: f.golden, flaming: f.flaming, size: f.size, r: L.radius(poly, cen) * f.size, born: T, sx: null });
  }
  const sh = f.golden ? 4 : f.shade;
  crumbs(f.x, f.y, f.z, f.level === 2 ? 14 : 8, sh, 0.6 + f.z * 0.05);
  const col = f.golden ? ['gold', 'white', 'pink'] : f.flaming ? ['orange', 'red', 'gold'] : sh >= 3 ? ['orange', 'red'] : ['gold', 'orange', 'brown'];
  const ns = f.level === 2 ? 22 : 12, sp = 1.2 + f.z * 0.11;
  for (let i = 0; i < ns; i++) { const a = R() * TAU; spark(f.x, f.y, f.z, Math.cos(a) * sp * (0.4 + R()), Math.sin(a) * sp * (0.4 + R()) + sp * 0.2, (R() - 0.5) * sp * 0.3, col[i % col.length], 0.45 + R() * 0.45, 2 + f.z * 0.1, 0.07); }
  if (f.sx != null) {
    fx.rings.push({ x: f.sx, y: f.sy, t0: performance.now(), r0: f.sr * 0.4, r1: f.sr * 1.9 + 14, col: f.golden ? TAPE : CREAM, life: 260, w: 4 });
    if (scored && !world.demo && performance.now() - fx.lastWord > 700 && R() < (f.level === 2 ? 0.35 : 0.2)) {
      fx.lastWord = performance.now(); addWord(f.level === 2 ? 'CRUMBLED!' : L.BREAK_WORDS[Math.floor(R() * L.BREAK_WORDS.length)], f.sx + (R() - 0.5) * 30, f.sy - f.sr - 16, f.level === 2 ? TAPE : CREAM, 21);
    }
  }
  addCrumbs(f.x, f.z, L.CRUMBS[L.LEVELS[f.level]]);
}
function lensSplat(f) {
  f.dead = true;
  if (world.demo) return;
  stats.splats++;
  if (stats.combo >= 5) addWord('COMBO DROPPED', W / 2, H * 0.62, MUTE, 22);
  stats.combo = 0;
  Sound.thwack(); shakeIt(16);
  const x = f.sx ?? W / 2, y = f.sy ?? H / 2;
  fx.lens.push({ x: clamp(x, W * 0.2, W * 0.8), y: clamp(y, H * 0.25, H * 0.75), t0: performance.now(), shade: f.shade, rot: (R() - 0.5) * 0.8, s: 0.55 + R() * 0.2 });
  addWord('THWACK!', clamp(x, 80, W - 80), clamp(y, 80, H - 60) - 40, ALARM, 44, true);
}

/* ======================================================================= the world moves */
const cam = () => ({ x: C.x, z: C.z, h: C.h, f: V.f * (C.fm + C.punch) });
function update(dt) {
  const w = world;
  T += dt;
  while (w.evI < w.evq.length && w.evq[w.evI].ws <= T) attach(w.evq[w.evI++]);
  for (let i = w.pending.length - 1; i >= 0; i--) { const e = w.pending[i]; if (T >= e.t) { w.pending.splice(i, 1); fire(e); } }
  if (w.demo) demoShow();
  for (let i = fx.bannerQ.length - 1; i >= 0; i--) if (T >= fx.bannerQ[i].at) { banner(fx.bannerQ[i].i); fx.bannerQ.splice(i, 1); }
  const hc = heatClock(), base = L.seaHeat(hc);
  // toasters: heat, the lever, the jolt of a pop, fires
  for (const tt of w.field) {
    let h = tt.kind === 'mega' ? clamp(hc / 60, 0, 0.6) + (hc > 50 ? 0.25 : 0) : base * (0.55 + 0.9 * tt.noise);
    if (tt.pend) { const e = tt.pend, k = clamp(1 - (e.t - T) / Math.max(0.1, e.warm || 1), 0, 1); h = Math.max(h, k * k * (3 - 2 * k)); }
    const since = T - tt.popT; if (since < 0.7) h = Math.max(h, 1 - since / 0.7);
    if (burning(tt)) {
      h = Math.max(h, 0.85 + 0.1 * Math.sin(T * 9 + tt.noise * 6));
      if (!tt.pend && T > tt.nextFirePop && (mode === 'play' || w.demo) && w.flyers.length < 280) {
        const e = { t: T + 0.55, kind: 'pop', id: tt.id, n: tt.kind === 'party' ? 2 : R() < 0.5 ? 2 : 1, warm: 0.55, hang: 1.8 + R() * 0.5, k: 0.55 + R() * 0.4, flaming: true };
        attach(e); tt.nextFirePop = T + L.FIRE.popEvery * (0.7 + R() * 0.6);
      }
      tt.smokeT -= dt; if (tt.smokeT <= 0) { tt.smokeT = 0.18 + R() * 0.15; smoke(tt.x, L.TOASTER.h * L.scaleOf(tt) + 0.3, tt.z); if (R() < 0.5) ember(tt.x, L.TOASTER.h * L.scaleOf(tt), tt.z); }
    } else if (tt.fire && T > tt.fire) { tt.fire = 0; for (let i = 0; i < 4; i++) smoke(tt.x, L.TOASTER.h + 0.2, tt.z, 1.3); }
    tt.heat = h;
    const target = tt.pend ? 0 : 1; tt.lever += (target - tt.lever) * Math.min(1, dt * (target > tt.lever ? 30 : 7));
    tt.jolt = Math.max(0, tt.jolt - dt * 3.5);
  }
  // everything in the air
  const cz = C.z;
  for (const f of w.flyers) {
    if (f.dead) continue;
    f.vy -= f.g * dt;
    if (f.level > 0) { f.vx *= 1 - 0.35 * dt; f.vz *= 1 - 0.35 * dt; }
    if (f.lob && !f.dead) {
      const left = f.lobT - T;
      if (left > 0.12) { f.vx += ((C.x + f.lobDX - f.x) / left - f.vx) * Math.min(1, dt * 3); f.vz += ((C.z + 0.9 - f.z) / left - f.vz) * Math.min(1, dt * 3); }
    }
    f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.rot += f.vr * dt; f.flip += f.vf * dt;
    if (f.kind === 'loaf') {
      if (R() < 0.8) spark(f.x + (R() - 0.5) * f.size * 0.3, f.y - f.size * 0.2, f.z, (R() - 0.5) * 0.4, -0.5 - R(), 0, R() < 0.5 ? 'gold' : 'white', 0.4 + R() * 0.3, 1, 0.06);
      if (f.vy <= 0) burstLoaf(f, false);
      continue;
    }
    if (f.flaming && R() < 0.35) ember(f.x, f.y, f.z);
    if (f.lob && f.z - cz < 1.5) { lensSplat(f); continue; }
    if (f.y < -0.05) { f.dead = true; if (f.level === 0) flop(f); continue; }
    if (f.z - cz < L.NEAR) f.dead = true;
  }
  let j = 0; for (const f of w.flyers) if (!f.dead) w.flyers[j++] = f; w.flyers.length = j;
  // particles
  for (const p of w.parts) {
    p.age += dt;
    p.vy -= p.g * dt; const dr = 1 - p.drag * dt; p.vx *= dr; p.vy *= p.k === 2 ? 1 : dr; p.vz *= dr;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.k === 1 && p.y < 0) p.age = p.life + 1;
  }
  j = 0; for (const p of w.parts) if (p.age < p.life) w.parts[j++] = p; w.parts.length = j;
  if (stats && mode === 'play') { stats.comboT -= dt; if (stats.comboT <= 0 && stats.combo > 0) stats.combo = 0; }
  direct(dt);
}
function flop(f) {
  crumbs(f.x, 0.05, f.z, 5, f.shade, 0.5 + f.z * 0.03);
  addCrumbs(f.x, f.z, L.CRUMBS.flop);
}
// the attract show behind the menu: a gentle stream of pops, a loaf now and then, and toast blasting itself
function demoShow() {
  const w = world;
  if (T > w.demoNext) {
    for (let i = 0; i < 12; i++) {
      const tt = w.field[Math.floor(R() * w.field.length)];
      if (tt.kind === 'mega' || tt.pend) continue;
      const d = tt.z - C.z; if (d < 3 || Math.abs((tt.x - C.x) / d) > 0.7) continue;
      attach({ t: T + 1.3, kind: 'pop', id: tt.id, n: R() < 0.5 ? 1 : 2, warm: 1.3, hang: 2.2, k: 0.55 + R() * 0.35 }); break;
    }
    w.demoNext = T + 0.25 + R() * 0.35;
  }
  if (T > w.demoShell) {
    const tt = w.field[Math.floor(R() * w.field.length)];
    if (tt.kind !== 'mega' && !tt.pend && tt.z - C.z > 8 && Math.abs((tt.x - C.x) / (tt.z - C.z)) < 0.5) attach({ t: T + 1.2, kind: 'shell', id: tt.id, warm: 1.2, slices: 8, hang: 1.4 });
    w.demoShell = T + 5 + R() * 4;
  }
  if (T > w.demoShot) {
    const c = w.flyers.filter((f) => f.sx != null && !f.dead && f.kind !== 'loaf' && f.vy < 1.5 && f.sy > 40 && f.sx > 30 && f.sx < W - 30);
    if (c.length) { const f = c[Math.floor(R() * c.length)]; const pts = L.pointsFor({ level: f.level, d: f.z - C.z, combo: 12 }); addFloat(`+${L.fmt(pts)}`, f.sx, f.sy - 8, pts, false); breakFly(f, false); }
    w.demoShot = T + 0.22 + R() * 0.4;
  }
}

/* ======================================================================= the camera: an arcade director */
// It drifts over the sea, flies in to a zone just before it bursts at the seams, pulls back wide for the finale.
function camTarget() {
  const t = T, h0 = V.h;
  if (mode === 'count' || (t < 0 && !world.demo)) { const k = clamp((t + 3) / 3, 0, 1), e = 1 - Math.pow(1 - k, 3); return { x: lerp(-3, 0, e), z: lerp(-16, 0, e), h: lerp(h0 * 4, h0, e), fm: lerp(0.85, 1, e) }; }
  const roam = { x: Math.sin(t * 0.21) * 1.4 + Math.sin(t * 0.067) * 1.1, z: Math.sin(t * 0.13) * 0.6, h: h0, fm: 1 };
  if (world.demo) return roam;
  if (t >= 50) { const k = clamp((t - 50) / 2.5, 0, 1); return { x: Math.sin(t * 0.45) * 0.8 * k, z: lerp(roam.z, -2.2, k), h: lerp(h0, h0 * 1.3, k), fm: lerp(1, 0.9, k) }; }
  for (const v of world.volleys) {
    if (t >= v.t - 1.5 && t <= v.end + 1.7) { const c = L.zoneCenter(v.zone); return { x: c.x * 0.9, z: Math.max(0, c.z - 8.5), h: h0 * 0.85, fm: 1.06 }; }
  }
  return roam;
}
function direct(dt) {
  const tg = camTarget(), k = mode === 'count' ? 3.2 : 2.4;
  for (const [p, v] of [['x', 'vx'], ['z', 'vz'], ['h', 'vh'], ['fm', 'vfm']]) {
    C[v] += ((tg[p] - C[p]) * k * k - 2 * k * C[v]) * dt; C[p] += C[v] * dt;
  }
  C.punch *= Math.exp(-dt * 5);
}

/* ======================================================================= drawing */
function renderGround(cm) {
  const g = gctx, gw = GROUND.width, gh = GROUND.height, tile = 2.4;
  g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, gw, gh);
  g.fillStyle = '#000';
  const yOf = (z) => (cm.h * cm.f) / (z - cm.z);
  const zNear = cm.z + cm.h * cm.f / gh, zFar = cm.z + 90;
  for (let k = Math.floor(zNear / tile); k * tile < zFar; k++) {
    if (k % 2) continue;
    const a = Math.max(zNear, k * tile), b = (k + 1) * tile;
    if (b <= a) continue;
    const y0 = yOf(b), y1 = Math.min(gh, yOf(a)); g.fillRect(0, y0, gw, y1 - y0 + 0.5);
  }
  g.globalCompositeOperation = 'xor';
  const dB = cm.h * cm.f / gh, half = (V.cx / cm.f) * dB + 6;
  for (let j = Math.floor((cm.x - half) / tile); j * tile < cm.x + half; j++) {
    if (j % 2) continue;
    const x0 = j * tile, x1 = x0 + tile;
    g.beginPath(); g.moveTo(V.cx, 0);
    g.lineTo(V.cx + (x0 - cm.x) * cm.f / dB, gh); g.lineTo(V.cx + (x1 - cm.x) * cm.f / dB, gh); g.closePath(); g.fill();
  }
  g.globalCompositeOperation = 'source-in'; g.fillStyle = '#33255A'; g.fillRect(0, 0, gw, gh);
  g.globalCompositeOperation = 'source-over';
}
function drawToaster(tt, cm, p) {
  const sc = L.scaleOf(tt), set = ART.toasters[A.toasterKey(tt)];
  const wpx = set.span * sc * p.s, hpx = (A.TOASTER_ART.top + A.TOASTER_ART.foot) * sc * p.s;
  if (wpx < 3 || p.x + wpx < 0 || p.x - wpx > W) return;
  const h = tt.heat;
  const rattle = h > 0.8 && tt.pend ? Math.sin(T * 70 + tt.noise * 10) * (h - 0.8) * 0.06 * wpx : 0;
  const js = 1 + 0.2 * Math.sin((1 - tt.jolt) * Math.PI * 3) * tt.jolt;
  const x = p.x - wpx / 2 + rattle, top = A.TOASTER_ART.top * sc * p.s * js, y = p.y - top, hh = hpx * js;
  const dev = wpx * DPR;
  ctx.drawImage(A.mip(tt.loaded ? set.normal : set.empty, dev), x, y, wpx, hh);
  if (h > 0.03 && wpx > 5) { ctx.globalAlpha = Math.min(1, h * 1.05); ctx.drawImage(A.mip(tt.loaded ? set.hot : set.hotEmpty, dev), x, y, wpx, hh); ctx.globalAlpha = 1; }
  const hw = (tt.kind === 'party' ? 0.82 : 0.55) * sc;
  if (wpx > 34) { // the lever: down while it toasts, it snaps up on the pop
    const ly = p.y - lerp(0.26, 0.64, tt.lever) * sc * p.s * js, kw = 0.13 * sc * p.s, kh = 0.06 * sc * p.s;
    ctx.fillStyle = '#2A2433'; A.rrect(ctx, p.x + (hw - 0.07 * sc) * p.s + rattle, ly - kh / 2, kw, kh, kh / 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, p.s * 0.02); ctx.stroke();
  }
  if (tt.pile > 4 && wpx > 16) { // crumbs piling up around it
    const pw = wpx * Math.min(1.35, 0.35 + tt.pile / 45), ph = pw * 0.22;
    ctx.fillStyle = '#9A6A35'; ctx.beginPath(); ctx.ellipse(p.x, p.y - ph * 0.2, pw / 2, ph / 2, 0, Math.PI, 0); ctx.lineTo(p.x + pw / 2, p.y); ctx.lineTo(p.x - pw / 2, p.y); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(0.8, p.s * 0.015); ctx.stroke();
    ctx.fillStyle = '#C98F4A'; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI + tt.noise; ctx.fillRect(p.x + Math.cos(a) * pw * 0.32, p.y - Math.abs(Math.sin(a)) * ph * 0.5 - 1, Math.max(1, p.s * 0.03), Math.max(1, p.s * 0.03)); }
  }
  // the hot glow over the slots, and fire
  const slotY = y + (A.TOASTER_ART.top - 0.86) * sc * p.s * js;
  if (h > 0.22 && wpx > 14) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, (h - 0.22) * 1.2); const gw2 = wpx * 1.1; ctx.drawImage(ART.glowHot, p.x - gw2 / 2, slotY - gw2 * 0.45, gw2, gw2 * 0.75); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  if (burning(tt) && wpx > 6) {
    const fs = Math.min(wpx * 0.55, 0.62 * sc * p.s), xs = tt.kind === 'party' ? [-0.42, 0.42] : [0];
    for (const xo of xs) A.drawFlame(ctx, p.x + xo * sc * p.s, slotY + 0.04 * p.s, fs, T * (1 + tt.noise * 0.3), tt.noise * 20 + xo, clamp((T - (tt.fire - 11)) * 2, 0.3, 1));
  }
}
function drawFlyer(f, cm) {
  const p = L.project(cm, V, f.x, f.y, f.z);
  if (!p) { f.sx = null; return; }
  const sp = f.size * p.s;
  f.sx = p.x; f.sy = p.y; f.d = p.d;
  f.sr = Math.max(7, f.kind === 'slice' ? sp * 0.55 : f.kind === 'loaf' ? sp * 0.5 : f.r * p.s * 1.05);
  if (p.x < -sp * 2 || p.x > W + sp * 2 || p.y < -sp * 2 || p.y > H + sp * 2) return;
  const m = DPR;
  if (f.flaming && f.kind === 'slice' && sp > 9) A.drawFlame(ctx, p.x, p.y + sp * 0.1, sp * 0.95, T * 1.3, f.born * 7, 1);
  if (f.lob) { // INCOMING: a red ring that pulses as it closes in
    const rr = sp * 0.75 + 6 + Math.sin(T * 18) * 3;
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, TAU); ctx.stroke();
    ctx.strokeStyle = ALARM; ctx.lineWidth = 2.5; ctx.stroke();
    if (sp > 20) { const c = word('INCOMING!', 18, { color: ALARM }); ctx.drawImage(c, p.x - c.width / 2, p.y - rr - c.height); }
  }
  if (f.kind === 'slice') {
    const set = ART.toast[f.golden ? 4 : f.shade], cf = Math.cos(f.flip), face = cf >= 0 ? set.front : set.back;
    const span = A.TOAST_ART.span * sp, img = A.mip(face, span * m), sx = Math.max(0.12, Math.abs(cf));
    const c = Math.cos(f.rot), s = Math.sin(f.rot);
    ctx.setTransform(c * sx * m, s * sx * m, -s * m, c * m, (p.x + shk.x) * m, (p.y + shk.y) * m);
    ctx.drawImage(img, -span / 2, -span / 2, span, span);
    ctx.setTransform(m, 0, 0, m, shk.x * m, shk.y * m);
    if (f.golden) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 + 0.3 * Math.sin(T * 10); ctx.drawImage(ART.glowGold, p.x - sp, p.y - sp, sp * 2, sp * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  } else if (f.kind === 'loaf') {
    const img = A.mip(ART.loaf, sp * m), hgt = sp * A.LOAF_ART.h / A.LOAF_ART.w, c = Math.cos(f.rot), s = Math.sin(f.rot);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.45; ctx.drawImage(ART.glowGold, p.x - sp, p.y - sp, sp * 2, sp * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.setTransform(c * m, s * m, -s * m, c * m, (p.x + shk.x) * m, (p.y + shk.y) * m);
    ctx.drawImage(img, -sp / 2, -hgt / 2, sp, hgt);
    ctx.setTransform(m, 0, 0, m, shk.x * m, shk.y * m);
  } else {
    const b = f.baked, k = sp / A.TOAST_ART.px, c = Math.cos(f.rot), s = Math.sin(f.rot);
    ctx.setTransform(c * m, s * m, -s * m, c * m, (p.x + shk.x) * m, (p.y + shk.y) * m);
    ctx.drawImage(b.c, -b.cx * k, -b.cy * k, b.c.width * k, b.c.height * k);
    ctx.setTransform(m, 0, 0, m, shk.x * m, shk.y * m);
  }
}
const shk = { x: 0, y: 0 };
function render(now) {
  const cm = cam(), m = DPR, w = world;
  fx.shake *= 0.88; shk.x = (R() - 0.5) * 2 * fx.shake; shk.y = (R() - 0.5) * 2 * fx.shake;
  ctx.setTransform(m, 0, 0, m, 0, 0);
  // the night
  ctx.drawImage(SKY, 0, 0, W, V.hy + 1);
  ctx.setTransform(m, 0, 0, m, shk.x * m, shk.y * m);
  const mx = W * 0.8 - cm.x * 3, my = V.hy * 0.3; ctx.drawImage(MOON, mx - MOON.width / 2, my - MOON.height / 2);
  const hc = heatClock(), seaH = L.seaHeat(hc), fires = w.field.reduce((n, t) => n + (burning(t) ? 1 : 0), 0);
  if (fx.sky > 0.01) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fx.sky * 0.35; ctx.fillStyle = fx.skyCol || '#FFD23F'; ctx.fillRect(-20, -20, W + 40, V.hy + 20); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; fx.sky *= 0.9; }
  const glow = ctx.createLinearGradient(0, V.hy - H * 0.22, 0, V.hy);
  glow.addColorStop(0, 'rgba(255,90,40,0)'); glow.addColorStop(1, `rgba(255,110,40,${clamp(0.12 + seaH * 0.55 + fires * 0.025, 0, 0.75).toFixed(3)})`);
  ctx.fillStyle = glow; ctx.fillRect(-20, V.hy - H * 0.22, W + 40, H * 0.22);
  const hx = -(((cm.x * 14) % W) + W) % W; ctx.drawImage(HILLS, hx - W * 0.5, V.hy - HILLS.height + 2); ctx.drawImage(HILLS, hx + W * 1.5, V.hy - HILLS.height + 2);
  // the floor: a diner checker running to the horizon
  ctx.fillStyle = '#251A40'; ctx.fillRect(-20, V.hy, W + 40, H - V.hy + 20);
  renderGround(cm); ctx.drawImage(GROUND, 0, V.hy);
  const haze = ctx.createLinearGradient(0, V.hy, 0, V.hy + (H - V.hy) * 0.45);
  haze.addColorStop(0, `rgba(120,46,90,${(0.95).toFixed(2)})`); haze.addColorStop(1, 'rgba(120,46,90,0)');
  ctx.fillStyle = haze; ctx.fillRect(-20, V.hy, W + 40, (H - V.hy) * 0.45);
  // light pools under the hot ones
  const items = [];
  for (const tt of w.field) {
    const p = L.project(cm, V, tt.x, 0, tt.z); if (!p) continue;
    const wpx = L.widthOf(tt) * p.s; if (p.x + wpx < -40 || p.x - wpx > W + 40) continue;
    if (Q[q].pools && tt.heat > 0.12) {
      const gw2 = wpx * (1.6 + tt.heat * 1.4) * (burning(tt) ? 1.5 : 1);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(0.85, tt.heat * 0.55);
      ctx.drawImage(burning(tt) ? ART.glowHot : ART.glowWarm, p.x - gw2 / 2, p.y - gw2 * 0.16, gw2, gw2 * 0.32);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    items.push({ d: p.d, t: 0, o: tt, p });
  }
  for (const f of w.flyers) items.push({ d: f.z - cm.z, t: 1, o: f });
  items.sort((a, b) => b.d - a.d);
  for (const it of items) { if (it.t === 0) drawToaster(it.o, cm, it.p); else drawFlyer(it.o, cm); }
  // particles: crumbs and smoke as they are, sparks as light
  for (const p of w.parts) {
    if (p.k === 0) continue;
    const s = L.project(cm, V, p.x, p.y, p.z); if (!s) continue;
    if (p.k === 1) { const z = Math.max(1.2, p.size * s.s); ctx.fillStyle = p.col; ctx.fillRect(s.x - z / 2, s.y - z / 2, z, z); }
    else { const k = p.age / p.life, r = p.size * s.s * (1 + k * 2.2); ctx.globalAlpha = (1 - k) * 0.55; ctx.fillStyle = '#3B3249'; ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const p of w.parts) {
    if (p.k !== 0) continue;
    const s = L.project(cm, V, p.x, p.y, p.z); if (!s) { p.px = null; continue; }
    const k = p.age / p.life, a = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3, z = Math.max(3, p.size * s.s * 2.2);
    if (p.px != null && Math.abs(p.px - s.x) + Math.abs(p.py - s.y) > 2) {
      ctx.strokeStyle = A.SPARK_COLORS[p.col] || '#FFD23F'; ctx.globalAlpha = a * 0.55; ctx.lineWidth = Math.max(1, z * 0.3);
      ctx.beginPath(); ctx.moveTo(p.px, p.py); ctx.lineTo(s.x, s.y); ctx.stroke();
    }
    ctx.globalAlpha = a; ctx.drawImage(ART.sparks[p.col] || ART.sparks.gold, s.x - z / 2, s.y - z / 2, z, z);
    p.px = s.x; p.py = s.y;
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  drawEffects(now);
  ctx.setTransform(m, 0, 0, m, 0, 0);
  drawLens(now);
  if (fx.flash > 0.01) { ctx.globalAlpha = fx.flash; ctx.fillStyle = fx.flashCol; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; fx.flash *= 0.86; }
  if (mode === 'count' || mode === 'play' || mode === 'end') drawHud(now);
}
function drawEffects(now) {
  // hit rings
  for (let i = fx.rings.length - 1; i >= 0; i--) {
    const r = fx.rings[i], k = Math.max(0, (now - r.t0) / r.life); if (k >= 1) { fx.rings.splice(i, 1); continue; }
    const e = 1 - Math.pow(1 - k, 2), rad = lerp(r.r0, r.r1, e);
    ctx.globalAlpha = (1 - k) * 0.9; ctx.strokeStyle = INK; ctx.lineWidth = r.w + 2; ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, TAU); ctx.stroke();
    ctx.strokeStyle = r.col; ctx.lineWidth = r.w; ctx.stroke(); ctx.globalAlpha = 1;
  }
  // the butter blaster's streak
  for (let i = fx.streaks.length - 1; i >= 0; i--) {
    const s = fx.streaks[i], k = Math.max(0, (now - s.t0) / 110); if (k >= 1) { fx.streaks.splice(i, 1); continue; }
    const bx = input.pointerAim ? s.x : W / 2, by = input.pointerAim ? H + 20 : H + 10, a = 1 - k;
    if (!input.pointerAim) {
      const dx = s.x - bx, dy = s.y - by, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
      ctx.globalAlpha = a; ctx.fillStyle = TAPE_HI; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(bx + nx * 9, by + ny * 9); ctx.lineTo(s.x + nx * 1.5, s.y + ny * 1.5); ctx.lineTo(s.x - nx * 1.5, s.y - ny * 1.5); ctx.lineTo(bx - nx * 9, by - ny * 9); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.globalAlpha = a; ctx.fillStyle = CREAM; A.burstPath(ctx, s.x, s.y, 14 + k * 10, 8, k * 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1;
  }
  // points and words: pop in, float up, fade
  for (const list of [fx.floats, fx.words]) for (let i = list.length - 1; i >= 0; i--) {
    const f = list[i], k = Math.max(0, (now - f.t0) / f.life); if (k >= 1) { list.splice(i, 1); continue; }
    const pop = k < 0.12 ? 0.4 + (k / 0.12) * 0.85 : k < 0.22 ? 1.25 - ((k - 0.12) / 0.1) * 0.25 : 1;
    const a = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1, c = f.c, wdt = c.width * pop * f.sc, hgt = c.height * pop * f.sc;
    ctx.globalAlpha = a;
    ctx.save(); ctx.translate(f.x, f.y - k * f.rise); ctx.rotate(f.rot); ctx.drawImage(c, -wdt / 2, -hgt / 2, wdt, hgt); ctx.restore();
    ctx.globalAlpha = 1;
  }
}
function drawLens(now) {
  for (let i = fx.lens.length - 1; i >= 0; i--) {
    const l = fx.lens[i], age = Math.max(0, (now - l.t0) / 1000); if (age > 1.1) { fx.lens.splice(i, 1); continue; }
    const k = Math.min(1, age / 0.08), size = lerp(60, Math.min(W, H) * l.s * 0.75, k), a = age < 0.45 ? 0.9 : 0.9 * (1 - (age - 0.45) / 0.65), y = l.y + Math.max(0, age - 0.25) * 160;
    ctx.globalAlpha = a * 0.7;
    ctx.fillStyle = '#FFE08A'; ctx.beginPath();
    for (let j = 0; j < 14; j++) { const ang = (j / 14) * TAU, rr = size * (0.55 + 0.18 * Math.sin(j * 2.7 + l.rot * 9)); ctx.lineTo(l.x + Math.cos(ang) * rr, y + Math.sin(ang) * rr * 0.8); }
    ctx.closePath(); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.save(); ctx.translate(l.x, y); ctx.rotate(l.rot); const img = A.mip(ART.toast[l.shade].front, size); ctx.globalAlpha = a; ctx.drawImage(img, -size * 0.6, -size * 0.6, size * 1.2, size * 1.2); ctx.restore();
    ctx.globalAlpha = a; ctx.fillStyle = '#8A4A1C';
    for (let j = 0; j < 22; j++) { const ang = j * 2.39, rr = size * (0.75 + (j % 5) * 0.12); ctx.fillRect(l.x + Math.cos(ang) * rr, y + Math.sin(ang) * rr * 0.8, 4 + (j % 3) * 2, 4 + (j % 3) * 2); }
    ctx.globalAlpha = 1;
  }
}
function drawHud(now) {
  const top = ins.t + 8, hudL = Math.max(12, ins.l) + 54, right = W - Math.max(14, ins.r), wide = W >= 560;
  // score
  const sTxt = L.fmt(stats.shown); ctx.font = big(30); const sw = Math.max(118, ctx.measureText(sTxt).width + 26);
  A.comicBox(ctx, hudL, top, sw, 46, CREAM, { r: 10, shadow: 3 });
  ctx.textAlign = 'left'; ctx.fillStyle = INK; ctx.fillText(sTxt, hudL + 12, top + 34);
  ctx.fillStyle = MUTE; ctx.font = font(900, 8); ctx.fillText('PTS', hudL + sw - 26, top + 40);
  // combo: the multiplier, the count and its cooling bar
  if (stats.combo >= 2) {
    const mm = L.comboMul(stats.combo), col = mm >= 5 ? PINK : mm >= 4 ? ALARM : mm >= 3 ? ORANGE : mm >= 2 ? TAPE : CREAM;
    const cw = 132, cy = top + 54, pulse = 1 + 0.06 * Math.sin(now / 80) * (mm >= 3 ? 1 : 0);
    A.comicBox(ctx, hudL, cy, cw, 34, col, { r: 9, shadow: 3 });
    ctx.save(); ctx.translate(hudL + 28, cy + 25); ctx.scale(pulse, pulse); ctx.fillStyle = INK; ctx.font = big(26); ctx.textAlign = 'center'; ctx.fillText(`x${mm}`, 0, 0); ctx.restore();
    ctx.textAlign = 'left'; ctx.fillStyle = INK; ctx.font = font(900, 11); ctx.fillText(`${stats.combo} COMBO`, hudL + 52, cy + 17);
    const k = clamp(stats.comboT / L.COMBO_WINDOW, 0, 1); ctx.fillStyle = 'rgba(18,14,24,.2)'; ctx.fillRect(hudL + 52, cy + 22, cw - 62, 5); ctx.fillStyle = INK; ctx.fillRect(hudL + 52, cy + 22, (cw - 62) * k, 5);
  }
  // the clock, and a burning fuse under it
  const left = clamp(L.HEAT_SECS - T, 0, L.HEAT_SECS), secs = Math.ceil(left - 1e-6), low = left <= 10 && mode === 'play';
  // upright the clock moves to the right so it clears the score
  const tw = 84, tcx = wide ? W / 2 : right - tw / 2, tx = tcx - tw / 2, bump = low ? 1 + 0.08 * Math.max(0, Math.cos((left % 1) * TAU)) : 1;
  A.comicBox(ctx, tx, top, tw, 46, low ? ALARM : CREAM, { r: 10, shadow: 3 });
  ctx.save(); ctx.translate(tcx, top + 36); ctx.scale(bump, bump); ctx.textAlign = 'center'; ctx.fillStyle = INK; ctx.font = big(34); ctx.fillText(mode === 'count' ? '60' : String(secs), 0, 0); ctx.restore();
  const fw = wide ? Math.min(260, W * 0.36) : tw + 20, fx0 = Math.min(right - fw, tcx - fw / 2), fy = top + 58, k = left / L.HEAT_SECS, burnX = fx0 + fw * (1 - k);
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(burnX, fy); for (let x = burnX; x <= fx0 + fw; x += 6) ctx.lineTo(x, fy + Math.sin(x * 0.35) * 1.6); ctx.stroke();
  ctx.strokeStyle = '#C9A26B'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.lineCap = 'butt';
  if (mode === 'play' && k > 0) {
    ctx.globalCompositeOperation = 'lighter'; const gz = 26 + Math.sin(now / 40) * 4; ctx.drawImage(ART.glowGold, burnX - gz / 2, fy - gz / 2, gz, gz); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#FFFFFF'; A.burstPath(ctx, burnX, fy, 6 + Math.sin(now / 30) * 1.5, 6, now / 200); ctx.fill();
  }
  // the phase, top right
  if (wide && mode !== 'count') {
    const ph = L.PHASES[L.phaseAt(Math.max(0, T))].name; ctx.font = big(16); const pw = ctx.measureText(ph).width + 18;
    A.comicBox(ctx, right - pw, top + 6, pw, 28, L.phaseAt(Math.max(0, T)) === 4 ? PINK : TAPE, { r: 6, shadow: 3, line: 2.5 });
    ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.fillText(ph, right - pw / 2, top + 26);
  }
  // the phase banner: a strip of tape across the sky
  if (fx.banner) {
    const b = fx.banner, a = Math.max(0, (now - b.t0) / 1700);
    if (a >= 1) fx.banner = null;
    else {
      const slide = a < 0.15 ? (1 - a / 0.15) * W : a > 0.85 ? -((a - 0.85) / 0.15) * W : 0, y = Math.max(top + 92, H * 0.3);
      ctx.save(); ctx.translate(W / 2 + slide, y); ctx.rotate(-0.05);
      const bw = W * 1.3, bh = 64;
      ctx.fillStyle = '#05030A'; ctx.fillRect(-bw / 2 + 5, -bh / 2 + 6, bw, bh);
      ctx.fillStyle = b.i === 4 ? PINK : TAPE; ctx.fillRect(-bw / 2, -bh / 2, bw, bh); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
      const c = word(L.PHASES[b.i].name, 50, { color: INK, plain: true }); const scl = Math.min(1, (W * 0.9) / c.width);
      ctx.drawImage(c, -c.width * scl / 2, -c.height * scl / 2 - 2, c.width * scl, c.height * scl);
      const s = word(L.PHASES[b.i].sub.toUpperCase(), 18, { color: CREAM }); const s2 = Math.min(1, (W * 0.9) / s.width);
      ctx.drawImage(s, -s.width * s2 / 2, bh / 2 + 4, s.width * s2, s.height * s2);
      ctx.restore();
    }
  }
  // 3, 2, 1, TOAST!
  if (mode === 'count' || (mode === 'play' && T < 0.7)) {
    const n = Math.ceil(-T), k = T < 0 ? 1 - ((-T) % 1) : T / 0.7;
    const c = T < 0 ? word(String(Math.max(1, n)), 130, { chroma: true }) : word('TOAST!', 84, { burst: TAPE });
    const s = (T < 0 ? 1.5 - 0.5 * Math.min(1, k * 3) : 0.6 + Math.min(1, k * 4) * 0.5) * Math.min(1, H / 420);
    ctx.globalAlpha = T < 0 ? 1 : 1 - k; ctx.drawImage(c, W / 2 - c.width * s / 2, H * 0.46 - c.height * s / 2, c.width * s, c.height * s); ctx.globalAlpha = 1;
    if (T < 0) { const hint = word(aimMode() === 'motion' ? 'POINT THE PHONE TO AIM · TAP ANYWHERE TO BLAST' : 'TAP THE TOAST TO BLAST IT', 20, { color: CREAM }); const s3 = Math.min(1, (W - 30) / hint.width); ctx.drawImage(hint, W / 2 - hint.width * s3 / 2, H * 0.68, hint.width * s3, hint.height * s3); }
  }
  // time's up, then the title
  if (mode === 'end') {
    const e = (now - endAt) / 1000;
    if (e < 1.9) { const c = word('TIME!', 96, { burst: ALARM }), s = Math.min(1, e * 6) * Math.min(1.1, H / 380); ctx.drawImage(c, W / 2 - c.width * s / 2, H * 0.45 - c.height * s / 2, c.width * s, c.height * s); }
    else {
      const k = Math.min(1, (e - 1.9) / 0.25), s = (2 - k) * Math.min(1, W / 700, H / 380);
      const c = word('YOU TOAST!', 92, { chroma: true, color: TAPE }); ctx.globalAlpha = k; ctx.drawImage(c, W / 2 - c.width * s / 2, H * 0.4 - c.height * s / 2, c.width * s, c.height * s);
      const sc = word(`${L.fmt(stats.score)} PTS`, 48, { color: CREAM }); ctx.drawImage(sc, W / 2 - sc.width / 2 * Math.min(1, s), H * 0.4 + c.height * s * 0.45, sc.width * Math.min(1, s), sc.height * Math.min(1, s)); ctx.globalAlpha = 1;
    }
  }
  // the crosshair
  if (mode === 'play' && aimMode() !== 'touch') {
    aim.recoil *= 0.82;
    let lock = false; for (const f of world.flyers) if (f.sx != null && Math.hypot(f.sx - aim.x, f.sy - aim.y) < f.sr + 20) { lock = true; break; }
    const r = (lock ? 17 : 22) * (1 + aim.recoil * 0.45), col = lock ? PINK : CREAM;
    ctx.save(); ctx.translate(aim.x, aim.y);
    ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.rotate(lock ? now / 300 : 0);
    for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(r - 5, 0); ctx.lineTo(r + 9, 0); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 2.6; ctx.stroke(); }
    ctx.restore();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(aim.x, aim.y, 4.5, 0, TAU); ctx.fill(); ctx.fillStyle = TAPE; ctx.beginPath(); ctx.arc(aim.x, aim.y, 2.8, 0, TAU); ctx.fill();
  }
  if (mode === 'play' && T < 6) {
    const hint = word(aimMode() === 'motion' ? 'TURN AND TILT THE PHONE TO AIM · TAP ANYWHERE TO BLAST' : 'TAP THE TOAST · THEN TAP THE PIECES', 16, { color: CREAM });
    const s = Math.min(1, (W - 30) / hint.width); ctx.globalAlpha = T > 5 ? 6 - T : 1; ctx.drawImage(hint, W / 2 - hint.width * s / 2, H - Math.max(14, ins.b) - hint.height * s - 4, hint.width * s, hint.height * s); ctx.globalAlpha = 1;
  }
  if (fx.note && now < fx.note.until) { const c = word(fx.note.text, 18, { color: TAPE }); const s = Math.min(1, (W - 30) / c.width); ctx.drawImage(c, W / 2 - c.width * s / 2, H - Math.max(14, ins.b) - 60, c.width * s, c.height * s); }
}
function addFloat(text, x, y, pts, big) {
  if (fx.floats.length > 40) fx.floats.shift();
  const size = big ? 40 : pts >= 3000 ? 38 : pts >= 1000 ? 32 : pts >= 400 ? 27 : 22;
  const color = big ? TAPE : pts >= 3000 ? PINK : pts >= 1000 ? ORANGE : pts >= 400 ? TAPE : CREAM;
  fx.floats.push({ c: word(text, size, { color, chroma: big || pts >= 3000 }), x: clamp(x, 40, W - 40), y: clamp(y, 30, H - 20), t0: performance.now(), life: big ? 1200 : 950, rise: big ? 60 : 46, rot: (R() - 0.5) * 0.2, sc: 1 });
}
function addWord(text, x, y, color, size = 28, burst = false) {
  while (fx.words.length >= 5) fx.words.shift();
  const c = burst ? word(text, size, { burst: color }) : word(text, size, { color });
  const topEdge = ins.t + 100 + c.height * 0.35;
  fx.words.push({ c, x: clamp(x, c.width * 0.4, W - c.width * 0.4), y: clamp(y, topEdge, H - 30), t0: performance.now(), life: 800, rise: 24, rot: (R() - 0.5) * 0.22, sc: Math.min(1, (W * 0.7) / c.width) });
}
// a word that belongs to the HUD: under the combo badge
function hudWord(text, color) {
  const c = word(text, 26, { burst: color }), x = Math.max(12, ins.l) + 54 + c.width * 0.42, y = ins.t + 8 + 112;
  fx.words = fx.words.filter((w) => !w.hud);
  fx.words.push({ c, x, y, t0: performance.now(), life: 900, rise: 6, rot: -0.06, sc: 1, hud: true });
}
function wordWorld(text, x, y, z, color, size) { const p = L.project(cam(), V, x, y, z); if (p && p.x > 0 && p.x < W) addWord(text, p.x, p.y, color, size, true); }
function bigWord(text, size, color) { addWord(text, W / 2, H * 0.36, color, size, true); }
function banner(i) { fx.banner = { i, t0: performance.now() }; }
// gentler for anyone whose phone asks for less motion
const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.3 : 1;
const shakeIt = (a) => { fx.shake = Math.max(fx.shake, a * calm); };
const flashIt = (a, col) => { fx.flash = Math.max(fx.flash, a * calm); fx.flashCol = col; };

/* ======================================================================= aiming: point the phone */
// The phone is an air mouse: turning it left and right (around the way gravity points, so it works however it's held)
// moves the crosshair across, tilting it moves it up and down. The crosshair stops at the edges, so turning past an
// edge brings it back to where you're comfortable.
const motion = { ok: false, asked: false, up: [0, 1, 0], orientUp: null, grav: null, gSign: 0, last: 0, yaw: 0, pitch: 0, seen: 0 };
const D2R = Math.PI / 180;
// Which order the phone hands over its spin in (JC, Dec 9 2026: "Up and down is going left and right"). The standard
// says alpha is the spin around the screen's face (z), beta around its width (x), gamma around its length (y), and
// Android does that; Safari on iPhone and iPad (so every browser there) hands them over as x, y, z instead. Start from
// the phone's kind, then check it: the way gravity moves across the phone has to match the spin, and only one order
// does. "Swap directions" on the menu overrides both.
const APPLE = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
motion.order = APPLE ? 'xyz' : 'std'; motion.votes = APPLE ? 2 : -2; motion.win = null;
const spinOf = (r, order) => (order === 'xyz' ? [r.alpha || 0, r.beta || 0, r.gamma || 0] : [r.beta || 0, r.gamma || 0, r.alpha || 0]);
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function checkOrder(r, gv, dt) {
  // over about an eighth of a second, gravity seen from the phone moves by -(spin × gravity): see which order agrees
  const w = motion.win || (motion.win = { g0: gv, a: [0, 0, 0], b: [0, 0, 0], t: 0 });
  for (const [k, order] of [['a', 'std'], ['b', 'xyz']]) { const c = cross3(spinOf(r, order), gv); for (let i = 0; i < 3; i++) w[k][i] -= c[i] * D2R * dt; }
  w.t += dt;
  if (w.t < 0.1) return;
  const m = [gv[0] - w.g0[0], gv[1] - w.g0[1], gv[2] - w.g0[2]], mag = Math.hypot(...m);
  // a turn around gravity leaves gravity still: the right order predicts that, the wrong one predicts a sweep
  if (Math.max(mag, Math.hypot(...w.a), Math.hypot(...w.b)) > 0.04) {
    const ea = Math.hypot(m[0] - w.a[0], m[1] - w.a[1], m[2] - w.a[2]), eb = Math.hypot(m[0] - w.b[0], m[1] - w.b[1], m[2] - w.b[2]);
    if (ea < eb * 0.6) motion.votes = Math.max(-10, motion.votes - 1); else if (eb < ea * 0.6) motion.votes = Math.min(10, motion.votes + 1);
    if (motion.votes >= 4) motion.order = 'xyz'; else if (motion.votes <= -4) motion.order = 'std';
  }
  motion.win = null;
}
function screenAxes() {
  const ang = (screen.orientation && typeof screen.orientation.angle === 'number') ? screen.orientation.angle : (window.orientation || 0);
  const a = ((ang % 360) + 360) % 360;
  // the screen's right in the phone's own axes
  return a === 90 ? [0, -1, 0] : a === 270 ? [0, 1, 0] : a === 180 ? [-1, 0, 0] : [1, 0, 0];
}
function screenUp() {
  const ang = (screen.orientation && typeof screen.orientation.angle === 'number') ? screen.orientation.angle : (window.orientation || 0);
  const a = ((ang % 360) + 360) % 360;
  return a === 90 ? [1, 0, 0] : a === 270 ? [-1, 0, 0] : a === 180 ? [0, -1, 0] : [0, 1, 0];
}
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function onOrient(e) {
  if (e.beta == null || e.gamma == null) return;
  // the angles say which way is up, except with the phone standing exactly sideways, where they flip about
  if (Math.abs(e.gamma) > 70) return;
  const b = e.beta * D2R, g = e.gamma * D2R;
  motion.orientUp = [-Math.sin(g) * Math.cos(b), Math.sin(b), Math.cos(g) * Math.cos(b)];
  // learn which sign this phone's accelerometer uses (iPhone and Android disagree)
  if (motion.grav) { const d = dot3(motion.grav, motion.orientUp); if (Math.abs(d) > 0.75) motion.gSign = Math.sign(d); }
}
function upNow() {
  if (motion.grav) {
    if (!motion.gSign) { const su = screenUp(); motion.gSign = Math.sign(dot3(motion.grav, [su[0], su[1], su[2] + 1])) || 1; } // held like a phone: up is toward the screen's top and face
    return motion.grav.map((v) => v * motion.gSign);
  }
  return motion.orientUp || [0, 1, 0];
}
function onMotion(e) {
  const r = e.rotationRate; if (!r || r.alpha == null) return;
  const now = performance.now(), dt = motion.last ? clamp((now - motion.last) / 1000, 0, 0.05) : 0; motion.last = now;
  motion.ok = true; motion.seen = now;
  const ag = e.accelerationIncludingGravity;
  if (ag && ag.x != null) { const n = Math.hypot(ag.x, ag.y, ag.z); if (n > 4) { const gv = [ag.x / n, ag.y / n, ag.z / n]; if (dt > 0 && !prefs.swap) checkOrder(r, gv, dt); motion.grav = motion.grav ? motion.grav.map((v, i) => v * 0.8 + gv[i] * 0.2) : gv; const l = Math.hypot(...motion.grav) || 1; motion.grav = motion.grav.map((v) => v / l); } }
  const order = prefs.swap ? (APPLE ? 'std' : 'xyz') : motion.order;
  const w = spinOf(r, order), u = upNow();
  const s = screenAxes(), sd = s[0] * u[0] + s[1] * u[1] + s[2] * u[2];
  let rx = s[0] - sd * u[0], ry = s[1] - sd * u[1], rz = s[2] - sd * u[2]; const rl = Math.hypot(rx, ry, rz) || 1; rx /= rl; ry /= rl; rz /= rl;
  let yaw = -(w[0] * u[0] + w[1] * u[1] + w[2] * u[2]), pitch = w[0] * rx + w[1] * ry + w[2] * rz;
  motion.yaw = motion.yaw * 0.45 + yaw * 0.55; motion.pitch = motion.pitch * 0.45 + pitch * 0.55;
  yaw = Math.abs(motion.yaw) < 0.7 ? 0 : motion.yaw; pitch = Math.abs(motion.pitch) < 0.7 ? 0 : motion.pitch;
  if (aimMode() !== 'motion' || mode === 'menu' || mode === 'results') return;
  const k = (Math.min(W, H * 2.2) / 52) * [0.6, 0.85, 1.15, 1.5][prefs.sens] ;
  aim.x = clamp(aim.x + yaw * k * dt, 6, W - 6);
  aim.y = clamp(aim.y - (prefs.invert ? -pitch : pitch) * k * dt, 6, H - 6);
  aim.has = true;
}
async function askMotion() {
  if (motion.asked) return motion.ok || true;
  motion.asked = true;
  try {
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      // iPhone: both questions go out inside the tap, before any waiting, or Safari won't ask
      const asks = [DeviceMotionEvent.requestPermission().catch(() => 'denied')];
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') asks.push(DeviceOrientationEvent.requestPermission().catch(() => 'denied'));
      const [r] = await Promise.all(asks);
      if (r === 'denied') { prefs.aim = 'touch'; savePrefs(); paintAim(); note('Motion is off, so tap the toast instead. (Allow Motion & Orientation for this site to aim with the phone.)'); return false; }
    }
  } catch { /* desktop, or the question failed: touch takes over below if nothing arrives */ }
  window.addEventListener('deviceorientation', onOrient);
  window.addEventListener('devicemotion', onMotion);
  return true;
}
const aimMode = () => (prefs.aim === 'motion' && !motion.failed ? 'motion' : 'touch');
function note(text) { fx.note = { text: text.toUpperCase(), until: performance.now() + 3500 }; $('motionNote').textContent = text; }

/* ======================================================================= input */
const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
cv.addEventListener('pointerdown', (e) => {
  e.preventDefault(); Sound.unlock();
  if (mode !== 'play' && mode !== 'count') return;
  const p = pos(e);
  input.pointerAim = aimMode() === 'touch' || e.pointerType === 'mouse';
  if (input.pointerAim) { aim.x = p.x; aim.y = p.y; aim.has = true; }
  input.down = true; input.nextAuto = performance.now() + 170;
  shoot(aim.x, aim.y);
});
cv.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse' || (input.down && aimMode() === 'touch')) { const p = pos(e); aim.x = p.x; aim.y = p.y; aim.has = true; if (e.pointerType === 'mouse') input.pointerAim = true; }
});
const up = () => { input.down = false; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'mouse') up(); });
window.addEventListener('keydown', (e) => {
  if (mode !== 'play') return;
  if (e.code === 'Space') { e.preventDefault(); shoot(aim.x, aim.y); }
  const step = 26; if (e.code === 'ArrowLeft') aim.x -= step; if (e.code === 'ArrowRight') aim.x += step; if (e.code === 'ArrowUp') aim.y -= step; if (e.code === 'ArrowDown') aim.y += step;
  aim.x = clamp(aim.x, 0, W); aim.y = clamp(aim.y, 0, H);
});

/* ======================================================================= the loop */
let last = performance.now(), frames = 0, slow = 0, fastFor = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden || !ART) { last = now; return; }
  const real = Math.min(0.05, (now - last) / 1000); last = now;
  // the phone struggling? draw less
  frames++; if (real > 0.026) slow++;
  if (frames >= 45) { if (slow > 20 && q > 0) { q--; fit(); } else if (slow < 3) { fastFor++; if (fastFor > 6 && q < Q.length - 1 && ins) { q++; fastFor = 0; fit(); } } else fastFor = 0; frames = 0; slow = 0; }
  if (mode === 'end') { const e = (now - endAt) / 1000; timeScale = e < 1.3 ? 0.2 : Math.min(1, 0.2 + (e - 1.3) * 1.6); if (e > 4.2) showResults(); }
  else timeScale = 1;
  if (mode === 'count' && T >= 0) { mode = 'play'; Sound.tick(true); }
  if (mode === 'count') { const n = Math.ceil(-T); if (n !== frame.lastN) { frame.lastN = n; if (n >= 1 && n <= 3) Sound.tick(false); } }
  if (mode === 'count' && aimMode() === 'motion' && T > -1.6 && !motion.ok) { motion.failed = true; input.pointerAim = true; note('No motion sensor here: tap the toast to blast it.'); }
  update(real * timeScale);
  if (mode === 'play') {
    if (input.down && now >= input.nextAuto) { input.nextAuto = now + 170; shoot(aim.x, aim.y); }
    if (T >= L.HEAT_SECS) endHeat(now);
    if (T > L.HEAT_SECS - 5.5 && T < L.HEAT_SECS) { const n = Math.ceil(L.HEAT_SECS - T); if (n !== frame.lastTick) { frame.lastTick = n; Sound.tick(n <= 1); } }
  }
  if (stats) stats.shown += (stats.score - stats.shown) * Math.min(1, real * 10) + (stats.score > stats.shown ? 1 : 0);
  if (stats && stats.shown > stats.score) stats.shown = stats.score;
  render(now);
}

/* ======================================================================= a heat */
async function start() {
  Sound.unlock();
  if (prefs.aim === 'motion') { motion.failed = false; await askMotion(); }
  try { await document.fonts.load('40px Bangers'); } catch { /* fallback lettering */ }
  wordCache.clear();
  world = makeWorld((Math.random() * 2 ** 31) >>> 0, false);
  stats = newStats(); runId = Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
  Object.assign(fx, { floats: [], words: [], rings: [], streaks: [], lens: [], banner: null, bannerQ: [], flash: 0, shake: 0, sky: 0 });
  T = -L.COUNT_SECS; timeScale = 1; frame.lastN = 0; frame.lastTick = 0;
  Object.assign(C, { x: -3, z: -16, h: V.h * 4, fm: 0.85, vx: 0, vz: 0, vh: 0, vfm: 0, punch: 0 });
  aim.x = W / 2; aim.y = H * 0.42; aim.has = true; input.pointerAim = aimMode() === 'touch';
  mode = 'count';
  show('play');
  Sound.music.start(0);
}
function endHeat(now) {
  mode = 'end'; endAt = now; input.down = false;
  Sound.buzzer(); Sound.music.stop(); shakeIt(8);
}
function show(which) {
  $('menu').hidden = which !== 'menu'; $('menuBar').hidden = which === 'play';
  $('results').hidden = which !== 'results'; $('quitBtn').hidden = which !== 'play';
  $('menuShade').hidden = which === 'play';
}
function toMenu() {
  Sound.music.stop();
  if (world && !world.demo) { world.demo = true; world.evq = []; world.evI = 0; world.pending = world.pending.filter((e) => e.kind === 'pop' || e.kind === 'shell'); }
  mode = 'menu'; show('menu'); paintMenu();
}

/* ======================================================================= results */
function showResults() {
  if (mode === 'results') return;
  mode = 'results';
  world.demo = true; world.evq = []; world.evI = 0;
  const s = stats, b = store.get(bestKey(), {}), pb = s.score > 0 && s.score > (b.score || 0);
  if (pb) { b.score = s.score; store.set(bestKey(), b); }
  if (s.bestCombo > (b.combo || 0)) { b.combo = s.bestCombo; store.set(bestKey(), b); }
  const aimPct = s.shots ? Math.round((s.hits / s.shots) * 100) : 0;
  $('resTitle').textContent = L.titleFor(s.score);
  $('resTotal').textContent = L.fmt(s.score);
  $('resPb').hidden = !pb;
  const rows = [
    ['🍞', 'TOAST SMASHED', 'Whole slices blasted', s.smashed],
    ['💥', 'AIR CRUNCHES', 'Pieces and bits blasted again', s.air],
    ['⚡', 'BEST COMBO', `${aimPct}% of your shots hit`, `x${L.comboMul(s.bestCombo)} · ${s.bestCombo}`],
    ['🔥', 'FLAMING TOAST', `${s.fires} crumb fire${s.fires === 1 ? '' : 's'} started`, s.flaming],
    ['✨', 'GOLDEN SLICES', `${s.loaves} ${s.loaves === 1 ? 'loaf' : 'loaves'} sniped before the burst`, s.golden],
    ['🎯', 'POINT BLANK', `${s.splats} slice${s.splats === 1 ? '' : 's'} to the face`, s.lobs],
  ];
  $('resRows').innerHTML = rows.map(([e, t, sub, v]) => `<div class="row"><i aria-hidden="true">${e}</i><div><b>${t}</b><small>${esc(sub)}</small></div><strong>${esc(v)}</strong></div>`).join('');
  $('resBest').textContent = pb ? 'Your best heat yet!' : b.score ? `Your best: ${L.fmt(b.score)} pts` : '';
  $('resPaid').textContent = player() ? '' : 'Make a Capra Lab profile on the hub to earn amber for every heat.';
  if (window.CapraWallet) {
    CapraWallet.earn('you-toast', 'heat', runId);
    if (pb && s.score >= 100000) CapraWallet.earn('you-toast', 'best', runId);
  }
  const boxEl = $('resShare'); boxEl.innerHTML = '';
  if (window.CapraShare) {
    const text = CapraShare.text({ emoji: '🍞', game: 'You Toast', sub: '60-second heat',
      lines: [`${L.fmt(s.score)} pts${pb ? ' 👑 new best' : ''} · ${L.titleFor(s.score).toLowerCase()}`, `${s.smashed + s.air + s.loaves} smashed · best combo ${s.bestCombo} · ${aimPct}% aim`],
      grid: [L.shareRow(s.segs)] });
    boxEl.innerHTML = '<lab-text-share></lab-text-share>';
    boxEl.firstChild.set({ emoji: '🍞', title: 'You Toast', text, url: `${location.origin}/you-toast/` });
  }
  show('results');
}

/* ======================================================================= the menu */
function paintMenu() {
  const b = store.get(bestKey(), {});
  $('bestLine').textContent = b.score ? `Your best heat: ${L.fmt(b.score)} pts${b.combo ? ` · best combo ${b.combo}` : ''}` : 'Sixty seconds. How much toast can you blast?';
  paintAim();
}
function paintAim() {
  document.querySelectorAll('[data-aim]').forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.aim === prefs.aim)));
  document.querySelectorAll('[data-sens]').forEach((el) => el.setAttribute('aria-pressed', String(Number(el.dataset.sens) === prefs.sens)));
  $('sensRow').hidden = prefs.aim !== 'motion';
  $('invertBtn').setAttribute('aria-pressed', String(!!prefs.invert));
  $('swapBtn').setAttribute('aria-pressed', String(!!prefs.swap));
}
document.querySelectorAll('[data-aim]').forEach((el) => { el.onclick = () => { prefs.aim = el.dataset.aim; savePrefs(); Sound.unlock(); paintAim(); }; });
document.querySelectorAll('[data-sens]').forEach((el) => { el.onclick = () => { prefs.sens = Number(el.dataset.sens); savePrefs(); paintAim(); }; });
$('invertBtn').onclick = () => { prefs.invert = !prefs.invert; savePrefs(); paintAim(); };
$('swapBtn').onclick = () => { prefs.swap = !prefs.swap; savePrefs(); paintAim(); };
$('goBtn').onclick = () => { if (!prefs.seen) { prefs.seen = true; savePrefs(); openHelp(start); return; } start(); };
$('againBtn').onclick = () => start();
$('menuBtn').onclick = toMenu;
$('quitBtn').onclick = toMenu;
let afterHelp = null;
function openHelp(then = null) { afterHelp = then; $('help').hidden = false; $('helpClose').focus(); }
$('helpBtn').onclick = () => openHelp();
$('helpClose').onclick = () => { $('help').hidden = true; const f = afterHelp; afterHelp = null; if (f) f(); };
const SOUND_ON = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>';
const SOUND_OFF = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
function paintSound() { $('soundBtn').innerHTML = prefs.sound ? SOUND_ON : SOUND_OFF; $('soundBtn').setAttribute('aria-pressed', String(prefs.sound)); }
$('soundBtn').onclick = () => { prefs.sound = !prefs.sound; savePrefs(); paintSound(); Sound.unlock(); Sound.set(prefs.sound); };
document.addEventListener('visibilitychange', () => { last = performance.now(); });

/* ======================================================================= boot */
Sound.set(prefs.sound); paintSound(); paintMenu();
fit();
document.fonts && document.fonts.ready.then(() => wordCache.clear());
bakeArt();
world = makeWorld(20261209, true); T = 0;
Object.assign(C, { x: 0, z: 0, h: V.h, fm: 1 });
show('menu');
requestAnimationFrame(frame);

// test hooks
window.__toast = {
  mode: () => mode, T: () => T, stats: () => stats, world: () => world, cam: () => ({ ...C }), aim, motion, start, shoot, toMenu, q: (v) => { if (v != null) { q = v; fit(); } return q; },
  // jump the heat ahead (no drawing) for checks and pictures
  skipTo(t) { if (!world || world.demo) return; while (T < t) update(1 / 30); if (mode === 'count' && T >= 0) mode = 'play'; },
  // blast whatever is up there, like a very good player
  autoplay(on, every = 120, acc = 1) { clearInterval(this._ap); if (!on) return; this._ap = setInterval(() => { if (mode !== 'play') return; const c = world.flyers.filter((f) => f.sx != null && !f.dead && f.sx > 10 && f.sx < W - 10 && f.sy > 10 && f.sy < H - 10); if (!c.length) return; const f = c[Math.floor(Math.random() * c.length)]; const off = Math.random() < acc ? 0 : 50; aim.x = f.sx + off; aim.y = f.sy - off; shoot(aim.x, aim.y); }, every); },
};
