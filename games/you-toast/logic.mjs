// You Toast (Dec 9 2026): the rules, the field and the show. No DOM, so the test (and a daily board one day) can run it.
// JC: "Toast hunt but call it 'You Toast'. Put a sea of toasters that glow more red as they get close to popping.
// Different distances and an arcade-like camera zooming into areas that are bursting at the seams with toast. It should
// look like a fireworks show that gradually gets more and more active with a grand finale. It is a timed 60 second
// heat... 'spamming' toast by the end. Playfully spinning in the air. Breaking like extra crisp toast with a chance to
// hit it again in the air breaking it again. Then areas have so much crumbs filling the toasters small fires break out."
//
// Units are feet (US measures only). x across, y up, z away from the camera. A toaster is about a foot wide.

export const HEAT_SECS = 60;        // the heat
export const COUNT_SECS = 3;        // 3, 2, 1, TOAST!
export const GRAVITY_MIN = 4;       // ft/s² floor so a low hop still falls

export function mulberry32(a) {
  a >>>= 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const lerp = (a, b, k) => a + (b - a) * k;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length) % arr.length];

/* ======================================================================= the field: a sea of toasters */
export const TOASTER = { w: 1.1, h: 0.78 };              // a regular toaster, feet
export const TOAST = { w: 0.48, h: 0.5 };                 // a slice
export const ROWS = [6, 7.6, 9.4, 11.4, 13.6, 16, 18.8, 22, 25.6, 29.6];
export const MEGA_Z = 38;                                 // the Mega Toaster at the back, four times the size
export const RETRO = ['#8FE3C8', '#FF9EC4', '#FFE08A', '#8CC8FF', '#C9A8FF'];
// zones: five lanes by bearing (x / z, so a lane is a wedge as the camera sees it) and two depths
export const LANES = [-0.48, -0.16, 0.16, 0.48];
export const NEAR_Z = 14;
export function laneOf(x, z) { const b = x / Math.max(1, z); let l = 0; while (l < LANES.length && b > LANES[l]) l++; return l; }
export function zoneOf(x, z) { return laneOf(x, z) + (z >= NEAR_Z ? 5 : 0); }
export const ZONES = 10;
export function zoneCenter(zone) {
  const lane = zone % 5, far = zone >= 5, b = [-0.68, -0.32, 0, 0.32, 0.68][lane], z = far ? 21 : 9.5;
  return { x: b * z, z };
}

export function makeField(seed = 1) {
  const rng = mulberry32(seed ^ 0x51ED);
  const list = [];
  ROWS.forEach((z0, r) => {
    const sp = 1.55 + z0 * 0.07, half = 2.5 + z0 * 1.05, off = (r % 2) * sp * 0.5;
    for (let x = -half + off; x <= half; x += sp) {
      const z = z0 + (rng() - 0.5) * 0.8, xx = x + (rng() - 0.5) * sp * 0.5;
      const roll = rng();
      const kind = roll < 0.12 ? 'party' : roll < 0.42 ? 'retro' : 'chrome';
      list.push({ id: list.length, x: xx, z, kind, color: kind === 'retro' ? pick(rng, RETRO) : null, zone: zoneOf(xx, z), row: r, phase: rng() * 6.28 });
    }
  });
  // three golden toasters somewhere you can see them, middle distance
  const mids = list.filter((t) => t.row >= 3 && t.row <= 7 && Math.abs(t.x / t.z) < 0.5);
  for (let i = 0; i < 3 && mids.length; i++) { const t = mids.splice(Math.floor(rng() * mids.length), 1)[0]; t.kind = 'golden'; t.color = null; }
  list.push({ id: list.length, x: 0, z: MEGA_Z, kind: 'mega', color: null, zone: zoneOf(0, MEGA_Z), row: ROWS.length, phase: 0 });
  return list;
}
export const scaleOf = (t) => (t.kind === 'mega' ? 4 : t.kind === 'party' ? 1.05 : 1);
export const slotsOf = (t) => (t.kind === 'party' ? 4 : t.kind === 'mega' ? 2 : 2);
// how wide the toaster stands (party toasters are wider)
export const widthOf = (t) => TOASTER.w * scaleOf(t) * (t.kind === 'party' ? 1.5 : 1);

/* ======================================================================= the camera */
export const NEAR = 1.4;                       // nearer than this to the lens and it isn't drawn
export function view(W, H) {
  const upright = H > W * 1.1;
  const f = Math.min(H * 1.6, W * 1.25);
  const hy = H * (upright ? 0.44 : 0.38);          // the horizon
  // camera height puts the nearest row's feet near the bottom of the screen
  const h = ((H * (upright ? 0.84 : 0.9)) - hy) * ROWS[0] / f;
  return { W, H, f, hy, cx: W / 2, h, top: Math.max(28, H * 0.06), upright };
}
// cam: { x, z, h, f } (f already includes any zoom); v from view()
export function project(cam, v, x, y, z) {
  const d = z - cam.z;
  if (d < NEAR) return null;
  const s = cam.f / d;
  return { x: v.cx + (x - cam.x) * s, y: v.hy + (cam.h - y) * s, s, d };
}
export const baseCam = (v) => ({ x: 0, z: 0, h: v.h, f: v.f });

/* ======================================================================= a launch */
// How high a slice goes and how long it hangs. The apex is a share of the sky above the toaster as the wide camera sees
// it, so near and far toast both fill the sky; gravity is set from the hang time so every slice hangs about as long.
export function launchFor(v, t, kApex, hang) {
  const cam = baseCam(v), top = TOASTER.h * scaleOf(t);
  const p = project(cam, v, t.x, top, t.z);
  const room = p ? Math.max(40, p.y - v.top) * (t.z - cam.z) / cam.f : 4;
  const apex = Math.max(0.6, room * kApex);
  const g = Math.max(GRAVITY_MIN, (8 * apex) / (hang * hang));
  return { y0: top, vy: (4 * apex) / hang, g, apex };
}

/* ======================================================================= the show: a fireworks show of toast */
export const PHASES = [
  { t: 0, name: 'WARM UP', sub: 'Blast the toast before it lands' },
  { t: 12, name: 'GOLDEN BROWN', sub: 'Pieces can break again!' },
  { t: 25, name: 'EXTRA CRISPY', sub: 'Crumbs start fires: flaming toast pays double' },
  { t: 38, name: 'BURNT!', sub: 'Watch for toast coming at you' },
  { t: 50, name: 'GRAND FINALE', sub: 'Everything pops!' },
];
export const phaseAt = (t) => { let i = 0; while (i + 1 < PHASES.length && t >= PHASES[i + 1].t) i++; return i; };
// pops a second, by the clock: a slow start, then it builds, then the finale spams
export const RATE = [[0, 1.4], [6, 1.8], [12, 2.6], [20, 3.4], [25, 4.2], [32, 5.2], [38, 6.4], [44, 7.8], [50, 10.5], [54, 15], [57, 22], [59.5, 28], [60, 28]];
export function rateAt(t) {
  if (t <= RATE[0][0]) return RATE[0][1];
  for (let i = 1; i < RATE.length; i++) if (t <= RATE[i][0]) { const [a, ra] = RATE[i - 1], [b, rb] = RATE[i]; return lerp(ra, rb, (t - a) / (b - a)); }
  return RATE[RATE.length - 1][1];
}
// the base glow of the whole sea: dull at the start, every toaster red in the finale
export const seaHeat = (t) => clamp(0.04 + 0.22 * Math.pow(clamp(t / 50, 0, 1), 2) + (t > 50 ? 0.45 * clamp((t - 50) / 6, 0, 1) : 0), 0, 0.75);
export const VOLLEYS = [9, 16.5, 23, 30, 36, 42, 47];      // a zone bursting at the seams; the camera flies in first
export const MEGA_POPS = [52.0, 53.8, 57.0];               // after the finale's banner has gone by               // the Mega Toaster joins the finale
export const MEGA_SHELL = 55.6;                            // the grand finale shell: a whole loaf that bursts into a ring of toast
export const ALL_POP = 58.3;                               // every toaster in sight pops at once
export const GOLDEN_AT = [15, 33, 46];

// Every pop is scheduled ahead so its toaster can glow red first ("warm"). A toaster is busy from the moment it starts
// warming until just after it pops, so it never warms for two pops at once.
export function makeShow(seed, field, v) {
  const rng = mulberry32(seed);
  const busy = new Float64Array(field.length).fill(-1);
  const ev = [];
  const visible = field.filter((t) => t.kind !== 'mega' && Math.abs(t.x / t.z) < 0.62);
  const byZone = Array.from({ length: ZONES }, (_, z) => field.filter((t) => t.kind !== 'mega' && t.zone === z));
  const warmAt = (t) => lerp(2.1, 0.95, clamp(t / 55, 0, 1)) + rng() * 0.45;
  const hangAt = (t) => lerp(2.5, 1.7, clamp(t / 55, 0, 1)) + rng() * 0.45;
  const free = (t, tw) => busy[t.id] < tw;
  function pop(t, at, o = {}) {
    const warm = o.warm ?? warmAt(at);
    if (!free(t, at - warm)) return false;
    busy[t.id] = at + 0.3;
    const n = o.n ?? (t.kind === 'party' ? (rng() < 0.5 ? 4 : 2) : rng() < lerp(0.35, 0.85, at / 60) ? 2 : 1);
    ev.push({ t: at, kind: 'pop', id: t.id, n, warm, hang: o.hang ?? hangAt(at), k: o.k ?? lerp(0.5, 0.9, rng()), lob: !!o.lob, golden: !!o.golden || (t.kind === 'golden' && rng() < 0.5), spin: rng() });
    return true;
  }
  // a toaster from the list that is free to warm up before `at`
  const choose = (list, at, warm = 2.6) => { for (let i = 0; i < 14; i++) { const c = list[Math.floor(rng() * list.length)]; if (c && free(c, at - warm)) return c; } return null; };
  // 1. volleys: one zone goes off in a ripple, toaster after toaster
  for (const at of VOLLEYS) {
    const lanes = rng() < 0.75 ? [1, 2, 3] : [0, 4];
    const zone = pick(rng, lanes) + (rng() < 0.55 ? 0 : 5);
    const list = byZone[zone].slice().sort((a, b) => a.x - b.x);
    const count = Math.min(list.length, Math.round(lerp(7, 14, at / 50)));
    const start = Math.floor(rng() * Math.max(1, list.length - count));
    const dir = rng() < 0.5 ? 1 : -1;
    const chosen = list.slice(start, start + count);
    if (dir < 0) chosen.reverse();
    let k = 0;
    chosen.forEach((t, i) => { if (pop(t, at + i * lerp(0.13, 0.07, at / 50), { n: 2, warm: 1.5 })) k++; });
    ev.push({ t: at, kind: 'volley', zone, n: k, end: at + chosen.length * lerp(0.13, 0.07, at / 50) });
  }
  // 2. toast coming right at you (from 18 s), more in the finale
  for (let t = 18; t < HEAT_SECS - 2;) {
    const c = choose(visible.filter((x) => x.z < 17 && Math.abs(x.x / x.z) < 0.35), t);
    if (c) pop(c, t, { n: 1, lob: true, hang: 1.9 + rng() * 0.4 });
    t += lerp(9, 3.2, clamp((t - 18) / 38, 0, 1)) * (0.7 + rng() * 0.6);
  }
  // 3. loaf shells: a whole loaf goes up and bursts into a ring of slices, like a firework (from 22 s)
  for (let t = 22; t < HEAT_SECS - 1.5;) {
    const c = choose(visible.filter((x) => x.z > 9), t, 1.2);
    if (c) { busy[c.id] = t + 0.3; ev.push({ t, kind: 'shell', id: c.id, warm: 1.2, slices: Math.round(lerp(6, 10, t / 60)), hang: 1.3 + rng() * 0.3, spin: rng() }); }
    t += lerp(6, 1.0, clamp((t - 22) / 34, 0, 1)) * (0.7 + rng() * 0.6);
  }
  // 4. golden slices from the golden toasters
  const golds = field.filter((t) => t.kind === 'golden');
  GOLDEN_AT.forEach((at, i) => { for (let k = 0; k < 8; k++) { const g = golds[(i + k) % Math.max(1, golds.length)]; if (g && pop(g, at + Math.floor(k / 3) * 0.6, { n: 1, golden: true, warm: 1.6, k: 0.8 })) break; } });
  // 5. the finale: the Mega Toaster, the grand finale loaf, then everything at once
  const mega = field.find((t) => t.kind === 'mega');
  MEGA_POPS.forEach((at) => ev.push({ t: at, kind: 'mega', id: mega.id, n: 6, warm: 1.4, hang: 2.0 }));
  ev.push({ t: MEGA_SHELL, kind: 'shell', id: mega.id, warm: 1.6, slices: 24, hang: 1.9, mega: true, spin: 0.5 });
  ev.push({ t: ALL_POP, kind: 'allpop', warm: 1.4 });
  // 7. the steady pops around all that, building like a fireworks show (the set pieces above already hold their toasters)
  for (let t = 0.6; t < HEAT_SECS - 0.4;) {
    const c = rng() < 0.82 ? choose(visible, t) : choose(field.filter((x) => x.kind !== 'mega'), t);
    if (c) pop(c, t);
    t += -Math.log(1 - rng() * 0.999) / rateAt(t);
  }
  PHASES.forEach((p, i) => ev.push({ t: p.t, kind: 'phase', i }));
  ev.sort((a, b) => a.t - b.t);
  return ev;
}

/* ======================================================================= the toast: a slice, its pieces and their bits */
// The slice's outline in its own units: 1 wide, a flat-ish bottom with round corners and a domed top. Convex, so every
// cut by a straight line leaves two clean pieces before the crack is roughed up.
export function slicePoly() {
  const pts = [], r = 0.14;
  const corner = (cx, cy, a0) => { for (let i = 0; i <= 4; i++) { const a = a0 + (i / 4) * (Math.PI / 2); pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
  corner(0.5 - r, 0.48 - r, 0);                // bottom right (y down)
  corner(-0.5 + r, 0.48 - r, Math.PI / 2);     // bottom left
  pts.push([-0.5, 0.02]);
  for (let i = 0; i <= 12; i++) { const a = Math.PI + (i / 12) * Math.PI; pts.push([Math.cos(a) * 0.5, -0.02 + Math.sin(a) * 0.5 * 1.04]); }
  pts.push([0.5, 0.02]);
  return pts;
}
export function area(poly) { let s = 0; for (let i = 0; i < poly.length; i++) { const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % poly.length]; s += x1 * y2 - x2 * y1; } return Math.abs(s) / 2; }
export function centroid(poly) {
  let cx = 0, cy = 0, a = 0;
  for (let i = 0; i < poly.length; i++) { const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % poly.length]; const c = x1 * y2 - x2 * y1; a += c; cx += (x1 + x2) * c; cy += (y1 + y2) * c; }
  if (Math.abs(a) < 1e-9) { const n = poly.length; return [poly.reduce((s, p) => s + p[0], 0) / n, poly.reduce((s, p) => s + p[1], 0) / n]; }
  return [cx / (3 * a), cy / (3 * a)];
}
export function radius(poly, c = centroid(poly)) { let r = 0; for (const [x, y] of poly) r = Math.max(r, Math.hypot(x - c[0], y - c[1])); return r; }
// Crack a polygon in two along a line through (about) its middle, the crack roughed up like snapped crispy toast. The
// rough points are shared, so the two pieces fit back together exactly.
export function crack(poly, rng) {
  const c = centroid(poly), r = radius(poly, c);
  const ang = rng() * Math.PI, nx = Math.cos(ang), ny = Math.sin(ang);
  const px = c[0] + (rng() - 0.5) * r * 0.3, py = c[1] + (rng() - 0.5) * r * 0.3;
  const side = ([x, y]) => (x - px) * nx + (y - py) * ny;
  const A = [], B = [], cut = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], sp = side(p), sq = side(q);
    if (sp >= 0) A.push(p); else B.push(p);
    if ((sp >= 0) !== (sq >= 0)) {
      const k = sp / (sp - sq), I = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
      A.push(I); B.push(I); cut.push(I);
    }
  }
  if (cut.length !== 2 || A.length < 3 || B.length < 3) return null;
  // rough up the crack: points along it, nudged sideways (perpendicular to the crack is the cut's normal)
  const [I1, I2] = cut, len = Math.hypot(I2[0] - I1[0], I2[1] - I1[1]), n = Math.max(3, Math.round(len / 0.07));
  const jag = [];
  for (let i = 1; i < n; i++) { const k = i / n, j = (rng() - 0.5) * Math.min(0.09, len * 0.16) * (i % 2 ? 1 : -0.7); jag.push([I1[0] + (I2[0] - I1[0]) * k + nx * j, I1[1] + (I2[1] - I1[1]) * k + ny * j]); }
  const rough = (P) => {
    const out = [];
    for (let i = 0; i < P.length; i++) {
      out.push(P[i]);
      const a = P[i], b = P[(i + 1) % P.length];
      if (a === I1 && b === I2) out.push(...jag);
      else if (a === I2 && b === I1) out.push(...jag.slice().reverse());
    }
    return out;
  };
  return [rough(A), rough(B)];
}
// A slice breaks into two or three pieces; a piece into two bits; a bit into crumbs.
export const LEVELS = ['slice', 'piece', 'bit'];
export function shatter(poly, level, rng) {
  if (level >= 2) return [];
  const halves = crack(poly, rng);
  if (!halves) return [];
  let out = halves;
  if (level === 0 && rng() < 0.55) { // crispy: the bigger half snaps again
    const big = area(out[0]) >= area(out[1]) ? 0 : 1, again = crack(out[big], rng);
    if (again) out = [out[1 - big], ...again];
  }
  return out.filter((p) => p.length >= 3 && area(p) > 0.012);
}

/* ======================================================================= points */
export const BASE = { slice: 100, piece: 150, bit: 250, loaf: 1500, golden: 2000, lob: 300 };
export const COMBO_TIERS = [[50, 5], [30, 4], [15, 3], [5, 2], [0, 1]];
export const COMBO_WINDOW = 1.8;       // seconds between hits before the combo cools off
export const comboMul = (c) => { for (const [n, m] of COMBO_TIERS) if (c >= n) return m; return 1; };
// farther from the lens pays more: 1x up close to 3x at 30 feet and beyond
export const depthMul = (d) => 1 + 2 * clamp((d - 6) / 24, 0, 1);
export function pointsFor({ level = 0, kind = 'slice', d = 8, combo = 0, flaming = false, golden = false, lob = false }) {
  const base = golden ? BASE.golden : kind === 'loaf' ? BASE.loaf : lob ? BASE.lob : BASE[LEVELS[level]] || 100;
  const p = base * depthMul(d) * comboMul(combo) * (flaming ? 2 : 1);
  return Math.round(p / 10) * 10;
}
// several in one blast: 200, 600, 1,200, 2,000, 3,000, then 600 more for each one past six
export const multiBonus = (n) => (n < 2 ? 0 : 100 * (n - 1) * Math.min(n, 6) + Math.max(0, n - 6) * 600);
export function callout(n) {
  return n >= 8 ? 'TOAST-ASTROPHE!' : n >= 5 ? 'TOASTAL CHAOS!' : n === 4 ? 'QUAD!' : n === 3 ? 'TRIPLE!' : n === 2 ? 'DOUBLE!' : '';
}
export const BREAK_WORDS = ['CRUNCH!', 'KRAK!', 'SNAP!', 'CRISP!', 'KRUNCH!', 'SMASH!'];

/* ======================================================================= crumbs and fires */
// Every break drops crumbs into the toasters below; a slice that falls back unhit flops and crumbles too. When a zone's
// crumbs pass FIRE.at a toaster there catches fire (costing FIRE.cost crumbs); a burning toaster pops more often and
// what it pops is flaming toast, worth double. In the finale fires catch sooner.
export const CRUMBS = { slice: 6, piece: 4, bit: 5, flop: 3, loaf: 12, lob: 6 };
export const FIRE = { at: 140, finaleAt: 90, cost: 140, burn: [6, 9], popEvery: 1.8, max: 12, finaleMax: 16 };
export const fireAt = (t) => (t >= 50 ? FIRE.finaleAt : FIRE.at);
export const fireMax = (t) => (t >= 50 ? FIRE.finaleMax : FIRE.max);

/* ======================================================================= the share */
// six ten-second stretches of the heat, by aim: 🟩 70% or better, 🟨 40%+, 🟥 below, ⬛ no shots; ⚡ the best stretch
export function shareRow(segs) {
  let best = -1, bi = -1;
  segs.forEach((s, i) => { if (s.pts > best) { best = s.pts; bi = i; } });
  return segs.map((s, i) => {
    if (!s.shots) return '⬛';
    if (i === bi && s.pts > 0) return '⚡';
    const a = s.hits / s.shots;
    return a >= 0.7 ? '🟩' : a >= 0.4 ? '🟨' : '🟥';
  }).join('');
}
export const fmt = (n) => Math.round(n).toLocaleString('en-US');
export function titleFor(score) {
  // a steady player lands in the hundreds of thousands; a sharp one past a million
  return score >= 1000000 ? 'TOAST LEGEND' : score >= 600000 ? 'BURNT TO PERFECTION' : score >= 300000 ? 'EXTRA CRISPY'
    : score >= 150000 ? 'GOLDEN BROWN' : score >= 50000 ? 'LIGHTLY TOASTED' : 'STILL BREAD';
}
