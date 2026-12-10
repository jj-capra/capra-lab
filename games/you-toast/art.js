// You Toast: every drawing, baked once into small canvases (with smaller copies for far away) so a sea of 140 toasters
// and a sky full of toast draw fast on a phone. Our own art: chrome and pastel toasters, toast in five shades, a loaf,
// the butter moon. The lab's comic look: ink outlines, flat colors, halftone dots, Bangers.
import { slicePoly, RETRO } from './logic.mjs';

export const INK = '#120E18', CREAM = '#FFF8EC', SHADOW = '#05030A', TAPE = '#FFD23F', TAPE_HI = '#FFE680', PINK = '#FF5FA2',
  CYAN = '#29D3F0', GREEN = '#5BE38A', ALARM = '#FF5A5A', ORANGE = '#FF8A3D', MUTE = '#7A6A8A';
export const DISPLAY = 'Bangers, Impact, "Arial Narrow Bold", sans-serif', BODY = 'Inter, system-ui, -apple-system, sans-serif';
export const font = (w, px) => `${w} ${px}px ${BODY}`, big = (px) => `${px}px ${DISPLAY}`;

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
// smaller copies, each half the last, so a far toaster isn't a shimmering 256-pixel picture squashed to 16
function mips(c, min = 12) {
  const out = [c];
  while (out[out.length - 1].width / 2 >= min) {
    const p = out[out.length - 1], n = mk(p.width / 2, p.height / 2), g = n.getContext('2d');
    g.imageSmoothingQuality = 'high'; g.drawImage(p, 0, 0, n.width, n.height); out.push(n);
  }
  return out;
}
// the copy closest to (but not smaller than) the size it will be drawn at
export function mip(list, px) { let i = 0; while (i + 1 < list.length && list[i + 1].width >= px) i++; return list[i]; }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function rr(g, x, y, w, h, r) {
  const rt = typeof r === 'number' ? [r, r, r, r] : r;
  g.beginPath(); g.moveTo(x + rt[0], y); g.lineTo(x + w - rt[1], y); g.quadraticCurveTo(x + w, y, x + w, y + rt[1]);
  g.lineTo(x + w, y + h - rt[2]); g.quadraticCurveTo(x + w, y + h, x + w - rt[2], y + h); g.lineTo(x + rt[3], y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - rt[3]); g.lineTo(x, y + rt[0]); g.quadraticCurveTo(x, y, x + rt[0], y); g.closePath();
}
const shade = (hex, k) => { // k < 0 darker, > 0 lighter
  const n = parseInt(hex.slice(1), 16), r = n >> 16, gg = (n >> 8) & 255, b = n & 255;
  const f = (v) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
  return `rgb(${f(r)},${f(gg)},${f(b)})`;
};

/* ======================================================================= toasters */
// A toaster sprite is drawn in feet with y up: the body stands on y = 0, 1.1 ft wide (a party toaster 1.65), its top
// face and slots above that. `TOASTER_ART.px` canvas pixels a foot; the base's middle is at (ox, oy) in the canvas.
export const TOASTER_ART = { px: 168, spanN: 1.5, spanP: 2.05, top: 1.12, foot: 0.08 };
const HOT = ['#5A120C', '#B32A1A', '#FF6A3D', '#FFD0A0', '#FF6A3D', '#C2301C', '#5A120C'];
function bodyGradient(g, hw, kind, color, hot) {
  const gr = g.createLinearGradient(-hw, 0, hw, 0);
  let stops;
  if (hot) stops = HOT;
  else if (kind === 'golden') stops = ['#8A5A00', '#E8A100', '#FFE680', '#FFF6C8', '#FFD23F', '#C98A00', '#7A4E00'];
  else if (kind === 'retro') stops = [shade(color, -0.45), shade(color, -0.12), color, shade(color, 0.55), color, shade(color, -0.18), shade(color, -0.5)];
  else stops = ['#5E6884', '#A9B4C9', '#D7DEEC', '#FFFFFF', '#C3CCDD', '#8E9AB4', '#59637E'];
  stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c));
  return gr;
}
function drawToaster(kind, color, hot, loaded) {
  const A = TOASTER_ART, wide = kind === 'party', span = wide ? A.spanP : A.spanN, px = A.px;
  const c = mk(span * px, (A.top + A.foot) * px), g = c.getContext('2d');
  g.setTransform(px, 0, 0, -px, span * px / 2, A.top * px); // feet, y up, base middle at (0, 0)
  const hw = wide ? 0.82 : 0.55, H = 0.74, lw = 0.024;
  g.lineJoin = 'round'; g.lineCap = 'round';
  // shadow on the floor
  g.fillStyle = 'rgba(5,3,10,.45)'; g.beginPath(); g.ellipse(0.04, 0.0, hw * 1.08, 0.07, 0, 0, Math.PI * 2); g.fill();
  // feet
  g.fillStyle = '#1C1726'; rr(g, -hw + 0.06, -0.05, 0.16, 0.1, 0.04); g.fill(); rr(g, hw - 0.22, -0.05, 0.16, 0.1, 0.04); g.fill();
  // the lever's groove on the right side (the knob itself is drawn live, it moves)
  // the body
  const by = 0.03;
  rr(g, -hw, by, hw * 2, H, [0.1, 0.1, 0.24, 0.24]); // (rr in y-up: "top" arg is the bottom)
  g.fillStyle = bodyGradient(g, hw, kind, color, hot); g.fill();
  // a chrome band low on the pastel ones
  if (kind === 'retro' && !hot) { g.save(); g.clip(); g.fillStyle = bodyGradient(g, hw, 'chrome', null, false); g.fillRect(-hw, by, hw * 2, 0.13); g.restore(); rr(g, -hw, by, hw * 2, H, [0.1, 0.1, 0.24, 0.24]); }
  g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
  if (kind === 'retro' && !hot) { g.beginPath(); g.moveTo(-hw, by + 0.13); g.lineTo(hw, by + 0.13); g.lineWidth = lw * 0.8; g.stroke(); }
  // the crumb tray line and the dial
  g.lineWidth = lw * 0.7; g.beginPath(); g.moveTo(-hw * 0.82, by + 0.06); g.lineTo(hw * 0.82, by + 0.06); g.stroke();
  g.fillStyle = hot ? '#3A0A06' : '#2A2433'; g.beginPath(); g.arc(-hw * 0.62, by + 0.3, 0.075, 0, Math.PI * 2); g.fill(); g.lineWidth = lw * 0.8; g.stroke();
  g.strokeStyle = hot ? '#FFD0A0' : CREAM; g.lineWidth = lw * 0.7; g.beginPath(); g.moveTo(-hw * 0.62, by + 0.3); g.lineTo(-hw * 0.62 + 0.04, by + 0.36); g.stroke();
  g.strokeStyle = INK;
  // shine: a tall white streak and a glint, comic style
  if (!hot) {
    g.fillStyle = 'rgba(255,255,255,.75)'; rr(g, -hw * 0.42, by + 0.16, 0.07, H - 0.3, 0.035); g.fill();
    g.fillStyle = 'rgba(255,255,255,.55)'; rr(g, -hw * 0.28, by + 0.36, 0.035, H - 0.52, 0.017); g.fill();
  } else {
    g.fillStyle = 'rgba(255,230,160,.6)'; rr(g, -hw * 0.42, by + 0.16, 0.07, H - 0.3, 0.035); g.fill();
  }
  // halftone on the shaded right side
  g.save(); rr(g, -hw, by, hw * 2, H, [0.1, 0.1, 0.24, 0.24]); g.clip();
  g.fillStyle = hot ? 'rgba(90,10,0,.35)' : 'rgba(18,14,24,.22)';
  for (let y = by + 0.03; y < by + H; y += 0.05) for (let x = hw * 0.35 + ((y * 20) % 2) * 0.025; x < hw; x += 0.05) { g.beginPath(); g.arc(x, y, 0.009 + (x - hw * 0.35) * 0.02, 0, Math.PI * 2); g.fill(); }
  g.restore();
  // the top: a lid with the slots in it, seen a little from above
  const ty = by + H - 0.02, tw = hw - 0.08;
  rr(g, -tw, ty, tw * 2, 0.13, 0.06);
  g.fillStyle = hot ? '#E8432A' : kind === 'golden' ? '#FFE680' : kind === 'retro' ? shade(color, 0.35) : '#E6EBF5'; g.fill(); g.lineWidth = lw; g.stroke();
  const slots = wide ? [[-tw * 0.5, tw * 0.42], [tw * 0.5, tw * 0.42]] : [[0, tw * 0.78]];
  for (const [sx, sl] of slots) for (const sy of [ty + 0.035, ty + 0.085]) {
    if (loaded) { // toast waiting in the slot: its top peeks out
      g.fillStyle = hot ? '#FFB060' : '#E9B25E'; rr(g, sx - sl + 0.03, sy - 0.005, (sl - 0.03) * 2, 0.07, 0.03); g.fill(); g.lineWidth = lw * 0.7; g.stroke();
    }
    g.fillStyle = hot ? '#FFF2B0' : '#1A1424'; rr(g, sx - sl, sy - 0.012, sl * 2, 0.026, 0.013); g.fill();
    if (hot) { g.strokeStyle = '#FF5A1F'; g.lineWidth = lw * 0.6; g.stroke(); g.strokeStyle = INK; }
  }
  // the lever's slot down the right end
  g.fillStyle = '#1A1424'; rr(g, hw - 0.06, by + 0.18, 0.035, H - 0.3, 0.017); g.fill();
  if (kind === 'golden' && !hot) { // sparkles on gold
    g.fillStyle = '#FFFFFF';
    for (const [sx, sy, s] of [[hw * 0.5, by + 0.55, 0.05], [-hw * 0.2, by + 0.2, 0.035]]) { g.beginPath(); g.moveTo(sx, sy + s); g.lineTo(sx + s * 0.25, sy + s * 0.25); g.lineTo(sx + s, sy); g.lineTo(sx + s * 0.25, sy - s * 0.25); g.lineTo(sx, sy - s); g.lineTo(sx - s * 0.25, sy - s * 0.25); g.lineTo(sx - s, sy); g.lineTo(sx - s * 0.25, sy + s * 0.25); g.closePath(); g.fill(); }
  }
  return c;
}
// toasters[key] = { normal: [mips], empty, hot, hotEmpty, span, ox (px), oy (px) } for key chrome, retro0..4, party, golden
export function bakeToasters() {
  const out = {};
  const kinds = [['chrome', 'chrome', null], ['party', 'party', null], ['golden', 'golden', null], ...RETRO.map((c, i) => ['retro' + i, 'retro', c])];
  for (const [key, kind, color] of kinds) {
    const span = kind === 'party' ? TOASTER_ART.spanP : TOASTER_ART.spanN;
    out[key] = { span, normal: mips(drawToaster(kind, color, false, true)), empty: mips(drawToaster(kind, color, false, false)),
      hot: mips(drawToaster(kind, color, true, true)), hotEmpty: mips(drawToaster(kind, color, true, false)) };
  }
  return out;
}
export const toasterKey = (t) => (t.kind === 'retro' ? 'retro' + Math.max(0, RETRO.indexOf(t.color)) : t.kind === 'mega' ? 'chrome' : t.kind);

/* ======================================================================= toast */
// Five shades, darker as the show goes on, plus the golden slice. A toast sprite is the slice 1 unit wide, centred.
export const SHADES = [
  { name: 'golden', crust: '#B5702E', inner: '#F2C46D', mid: '#FADB8F', pore: 'rgba(150,90,30,.35)' },
  { name: 'toasted', crust: '#8A4A1C', inner: '#D99540', mid: '#EDB25E', pore: 'rgba(110,55,15,.4)' },
  { name: 'crispy', crust: '#5C2F12', inner: '#B86A2A', mid: '#D08A3C', pore: 'rgba(70,30,8,.45)' },
  { name: 'burnt', crust: '#24160D', inner: '#553524', mid: '#6E4A32', pore: 'rgba(15,8,4,.5)' },
  { name: 'gold', crust: '#B87800', inner: '#FFD23F', mid: '#FFF1A8', pore: 'rgba(200,120,0,.35)' },
];
export const TOAST_ART = { px: 120, span: 1.16 };   // canvas pixels per slice-width; the canvas is 1.16 slices square
export const POLY = slicePoly();
function pathPoly(g, poly) { g.beginPath(); poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); }
function drawSlice(sh, back) {
  const A = TOAST_ART, n = A.span * A.px, c = mk(n, n), g = c.getContext('2d');
  g.setTransform(A.px, 0, 0, A.px, n / 2, n / 2);
  g.lineJoin = 'round';
  pathPoly(g, POLY); g.fillStyle = sh.crust; g.fill();
  // the soft middle, inset from the crust, lighter in the centre
  g.save(); g.translate(0, 0.02); g.scale(0.84, 0.84);
  pathPoly(g, POLY);
  const gr = g.createRadialGradient(-0.06, -0.05, 0.05, 0, 0, 0.6);
  gr.addColorStop(0, back ? sh.inner : sh.mid); gr.addColorStop(0.7, sh.inner); gr.addColorStop(1, shade(sh.inner.startsWith('#') ? sh.inner : '#C08040', -0.18));
  g.fillStyle = gr; g.fill(); g.restore();
  // pores
  const r = rng(back ? 77 : 31); g.fillStyle = sh.pore;
  for (let i = 0; i < 46; i++) { const x = (r() - 0.5) * 0.7, y = (r() - 0.5) * 0.72; if (Math.hypot(x, y * 0.9) > 0.37) continue; g.beginPath(); g.ellipse(x, y, 0.012 + r() * 0.02, 0.01 + r() * 0.012, r() * 3, 0, Math.PI * 2); g.fill(); }
  if (sh.name === 'gold') { // a gleam
    g.fillStyle = '#FFFFFF';
    for (const [x, y, s] of [[-0.18, -0.22, 0.09], [0.2, 0.12, 0.06]]) { g.beginPath(); g.moveTo(x, y - s); g.quadraticCurveTo(x, y, x + s, y); g.quadraticCurveTo(x, y, x, y + s); g.quadraticCurveTo(x, y, x - s, y); g.quadraticCurveTo(x, y, x, y - s); g.fill(); }
  } else if (!back) { // a comic shine on the crust
    g.strokeStyle = 'rgba(255,248,236,.55)'; g.lineWidth = 0.035; g.lineCap = 'round'; g.beginPath(); g.arc(0, -0.02, 0.43, Math.PI * 1.15, Math.PI * 1.42); g.stroke();
  }
  if (sh.name === 'burnt') { g.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 10; i++) { g.beginPath(); g.arc((r() - 0.5) * 0.6, (r() - 0.5) * 0.6, 0.03 + r() * 0.05, 0, Math.PI * 2); g.fill(); } }
  pathPoly(g, POLY); g.strokeStyle = INK; g.lineWidth = 0.045; g.stroke();
  return c;
}
// toast[shade] = { front: [mips], back: [mips] }
export function bakeToast() { return SHADES.map((sh) => ({ front: mips(drawSlice(sh, false), 10), back: mips(drawSlice(sh, true), 10) })); }
// A piece of a slice: its own little canvas cut from the slice's picture along the crack, inked all round.
// poly is in slice units (centred on the slice); the canvas's (cx, cy) is the piece's centroid.
export function bakePiece(front, poly, cen) {
  const A = TOAST_ART, px = A.px;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of poly) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const pad = 0.05, c = mk((x1 - x0 + pad * 2) * px, (y1 - y0 + pad * 2) * px), g = c.getContext('2d');
  g.setTransform(px, 0, 0, px, (pad - x0) * px, (pad - y0) * px);
  g.lineJoin = 'round';
  g.save(); pathPoly(g, poly); g.clip();
  const n = A.span; g.drawImage(front, -n / 2, -n / 2, n, n);
  // the broken face shows a lighter crumb edge
  g.restore();
  pathPoly(g, poly); g.strokeStyle = INK; g.lineWidth = 0.05; g.stroke();
  return { c, cx: (cen[0] - x0 + pad) * px, cy: (cen[1] - y0 + pad) * px };
}

/* ======================================================================= the loaf (a firework shell made of bread) */
export const LOAF_ART = { px: 150, w: 1.1, h: 0.66 };
export function bakeLoaf() {
  const A = LOAF_ART, c = mk(A.w * A.px, A.h * A.px), g = c.getContext('2d');
  g.setTransform(A.px, 0, 0, A.px, A.w * A.px / 2, A.h * A.px / 2);
  g.lineJoin = 'round';
  const path = () => { g.beginPath(); g.moveTo(-0.48, 0.24); g.lineTo(-0.5, 0.02); g.bezierCurveTo(-0.5, -0.3, 0.5, -0.3, 0.5, 0.02); g.lineTo(0.48, 0.24); g.quadraticCurveTo(0.47, 0.28, 0.42, 0.28); g.lineTo(-0.42, 0.28); g.quadraticCurveTo(-0.47, 0.28, -0.48, 0.24); g.closePath(); };
  path(); const gr = g.createLinearGradient(0, -0.26, 0, 0.28); gr.addColorStop(0, '#9A541E'); gr.addColorStop(0.45, '#C9802F'); gr.addColorStop(1, '#E7B062'); g.fillStyle = gr; g.fill();
  g.strokeStyle = INK; g.lineWidth = 0.035;
  for (const x of [-0.26, 0, 0.26]) { g.fillStyle = '#F2CF8A'; g.beginPath(); g.ellipse(x, -0.08, 0.1, 0.035, -0.6, 0, Math.PI * 2); g.fill(); g.lineWidth = 0.02; g.stroke(); }
  g.strokeStyle = 'rgba(255,248,236,.55)'; g.lineWidth = 0.03; g.lineCap = 'round'; g.beginPath(); g.moveTo(-0.36, -0.06); g.quadraticCurveTo(-0.2, -0.22, 0.04, -0.23); g.stroke();
  path(); g.strokeStyle = INK; g.lineWidth = 0.04; g.stroke();
  return mips(c);
}

/* ======================================================================= light: glows and sparks */
export function bakeGlow(inner, outer) {
  const n = 96, c = mk(n, n), g = c.getContext('2d'), gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  gr.addColorStop(0, inner); gr.addColorStop(0.35, outer); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, n, n); return c;
}
export const SPARK_COLORS = { gold: '#FFD23F', orange: '#FF8A3D', red: '#FF4A2A', white: '#FFFFFF', pink: '#FF5FA2', cyan: '#29D3F0', green: '#5BE38A', brown: '#E0A050' };
export function bakeSparks() {
  const out = {};
  for (const [k, col] of Object.entries(SPARK_COLORS)) {
    const n = 32, c = mk(n, n), g = c.getContext('2d'), gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    gr.addColorStop(0, '#FFFFFF'); gr.addColorStop(0.18, col); gr.addColorStop(0.45, col + '66'); gr.addColorStop(1, col + '00');
    g.fillStyle = gr; g.fillRect(0, 0, n, n); out[k] = c;
  }
  return out;
}

/* ======================================================================= fire and smoke, drawn live (they flicker) */
export function drawFlame(g, x, y, s, t, seed, k = 1) {
  // three tongues of comic flame, red outside, yellow in, inked
  const f = (a) => Math.sin(t * a + seed);
  const layer = (sc, col, ink) => {
    g.beginPath();
    const w = s * 0.5 * sc, h = s * (1 + 0.15 * f(9)) * sc * k;
    g.moveTo(x - w, y);
    g.bezierCurveTo(x - w * 1.1, y - h * 0.45, x - w * 0.55 + f(7) * w * 0.15, y - h * 0.62, x - w * 0.45, y - h * 0.95);
    g.quadraticCurveTo(x - w * 0.2, y - h * 0.62, x - w * 0.02 + f(11) * w * 0.1, y - h * 0.62);
    g.quadraticCurveTo(x + w * 0.05, y - h * 1.08, x + w * 0.12 + f(8) * w * 0.12, y - h * 1.28);
    g.quadraticCurveTo(x + w * 0.4, y - h * 0.8, x + w * 0.5, y - h * 0.6);
    g.quadraticCurveTo(x + w * 0.62, y - h * 0.78, x + w * 0.72 + f(6) * w * 0.1, y - h * 0.9);
    g.bezierCurveTo(x + w * 1.15, y - h * 0.5, x + w * 1.05, y - h * 0.1, x + w, y);
    g.closePath(); g.fillStyle = col; g.fill();
    if (ink) { g.strokeStyle = INK; g.lineWidth = Math.max(1, s * 0.07); g.stroke(); }
  };
  layer(1, '#FF4A1F', true); layer(0.68, '#FF9A3D', false); layer(0.38, '#FFE680', false);
}

/* ======================================================================= the night: sky, butter moon, hills */
export function bakeSky(W, hy) {
  const c = mk(W, hy + 2), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, hy);
  gr.addColorStop(0, '#0A0720'); gr.addColorStop(0.55, '#22134A'); gr.addColorStop(0.85, '#4A1E5E'); gr.addColorStop(1, '#7A3060');
  g.fillStyle = gr; g.fillRect(0, 0, W, hy + 2);
  const r = rng(9);
  for (let i = 0; i < Math.round(W * hy / 2600); i++) {
    const x = r() * W, y = r() * hy * 0.85, s = r() < 0.12 ? 1.6 : 0.8 + r() * 0.6;
    g.fillStyle = `rgba(255,248,236,${(0.35 + r() * 0.55).toFixed(2)})`; g.fillRect(x, y, s, s);
  }
  // halftone over the sky
  g.fillStyle = 'rgba(255,248,236,.05)';
  for (let y = 4; y < hy; y += 9) for (let x = (y / 9) % 2 * 4.5; x < W; x += 9) { g.beginPath(); g.arc(x, y, 1, 0, Math.PI * 2); g.fill(); }
  return c;
}
export function bakeMoon(R) {
  // the butter moon: a pat of butter, glowing
  const n = Math.ceil(R * 3.2), c = mk(n, n), g = c.getContext('2d'), m = n / 2;
  const gl = g.createRadialGradient(m, m, R * 0.6, m, m, n / 2); gl.addColorStop(0, 'rgba(255,233,160,.32)'); gl.addColorStop(1, 'rgba(255,233,160,0)');
  g.fillStyle = gl; g.fillRect(0, 0, n, n);
  g.save(); g.translate(m, m); g.rotate(-0.12);
  rr(g, -R, -R * 0.78, R * 2, R * 1.56, R * 0.32); g.fillStyle = '#FFE9A0'; g.fill();
  rr(g, -R, -R * 0.78, R * 2, R * 0.42, [R * 0.32, R * 0.32, 0, 0]); g.fillStyle = '#FFF6D0'; g.fill();
  g.fillStyle = 'rgba(214,170,60,.35)'; for (const [x, y, s] of [[-0.4, 0.15, 0.16], [0.35, 0.3, 0.11], [0.1, -0.05, 0.08]]) { g.beginPath(); g.arc(x * R, y * R, s * R, 0, Math.PI * 2); g.fill(); }
  rr(g, -R, -R * 0.78, R * 2, R * 1.56, R * 0.32); g.strokeStyle = INK; g.lineWidth = Math.max(2, R * 0.08); g.stroke();
  g.restore();
  return c;
}
export function bakeHills(W, h) {
  const c = mk(W * 2, h), g = c.getContext('2d'), r = rng(4);
  for (const [col, amp, base] of [['#2A1648', 0.9, 0.35], ['#1E1036', 0.6, 0.62]]) {
    g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= W * 2; x += 24) g.lineTo(x, h * base - Math.sin(x / (W * 2) * Math.PI * 6) * h * 0.12 * amp - r() * h * 0.06 * amp);
    g.lineTo(W * 2, h); g.closePath(); g.fillStyle = col; g.fill();
  }
  return c;
}

/* ======================================================================= the lab's comic kit, for a 2D context */
export function rrect(g, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
export function comicBox(g, x, y, w, h, fill, o = {}) {
  const r = o.r ?? 12, sh = o.shadow ?? 4;
  if (sh) { g.fillStyle = SHADOW; rrect(g, x + sh, y + sh + 1, w, h, r); g.fill(); }
  if (fill) { g.fillStyle = fill; rrect(g, x, y, w, h, r); g.fill(); }
  g.strokeStyle = INK; g.lineWidth = o.line ?? 3; rrect(g, x, y, w, h, r); g.stroke();
}
export function burstPath(g, x, y, r, spikes = 12, rot = 0, ry = r) {
  g.beginPath();
  for (let i = 0; i < spikes * 2; i++) { const a = rot + (i / (spikes * 2)) * Math.PI * 2, f = i % 2 ? 0.74 : 1; g.lineTo(x + Math.cos(a) * r * f, y + Math.sin(a) * ry * f); }
  g.closePath();
}
// a word baked onto its own canvas: Bangers, ink outline, an optional starburst behind and the pink and cyan edge
export function bakeWord(text, size, o = {}) {
  const t = mk(4, 4).getContext('2d'); t.font = big(size); const tw = t.measureText(text).width;
  const bw = o.burst ? tw + size * 2.2 : tw + size * 0.9, bh = o.burst ? size * 2.3 : size * 1.5;
  const c = mk(bw + 8, bh + 8), g = c.getContext('2d'), cx = c.width / 2, cy = c.height / 2;
  g.lineJoin = 'round';
  if (o.burst) {
    g.fillStyle = SHADOW; burstPath(g, cx + 3, cy + 4, tw / 2 + size * 0.95, 16, 0.2, size * 1.02); g.fill();
    burstPath(g, cx, cy, tw / 2 + size * 0.95, 16, 0.2, size * 1.02); g.fillStyle = o.burst; g.fill(); g.strokeStyle = INK; g.lineWidth = Math.max(2.5, size * 0.09); g.stroke();
  }
  g.font = big(size); g.textAlign = 'center'; g.textBaseline = 'middle';
  const y = cy + size * 0.06;
  if (!o.burst && !o.plain) { g.strokeStyle = INK; g.lineWidth = Math.max(3, size * 0.2); g.strokeText(text, cx, y); }
  if (o.chroma) { const d = Math.max(1.5, size * 0.06); g.fillStyle = PINK; g.fillText(text, cx + d, y); g.fillStyle = CYAN; g.fillText(text, cx - d, y); }
  g.fillStyle = o.color || (o.burst ? INK : CREAM); g.fillText(text, cx, y);
  return c;
}
