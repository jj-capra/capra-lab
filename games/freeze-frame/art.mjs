// Freeze Frame's poster kit (JC, Jan 1 2027: "I need this level of detail in the posters"). Flat, layered, minimalist
// movie posters drawn as SVG from a spec: a list of layers, each [kind, ...args], drawn in order on a 200 x 300 sheet.
// Everything here is our own drawing: places, props, weather, vehicles, faceless figures and animals. Never a movie's
// character, logo, title or a real actor's likeness, and never a copy of a real poster's layout.
//
//   drawPoster({ L: [[kind, ...args], ...] }, id) -> '<svg ...>'
//
// The kinds are the keys of K below; each says its arguments. Colors are '#rrggbb' or [top, bottom] for a gradient
// (add 'h' as a third item for left to right). Numbers are in sheet units (the sheet is 200 wide, 300 tall).

const f = (n) => Math.round(n * 10) / 10;
export function rng(seed) {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hex = (c) => { let s = String(c).replace('#', ''); if (s.length === 3) s = s.split('').map((x) => x + x).join(''); return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16) || 0); };
export const mix = (a, b, t) => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
const lt = (c, t = 0.25) => mix(c, '#ffffff', t), dk = (c, t = 0.25) => mix(c, '#000000', t);
const op = (o) => (o != null && o > 0 && o < 1 ? ` opacity="${o}"` : '');
const pts = (a) => a.map((v, i) => (i % 2 ? ',' : i ? ' ' : '') + f(v)).join('');
const rad = (d) => (d * Math.PI) / 180;

function paint(X, c) {
  if (!Array.isArray(c)) return c;
  const id = X.uid('g'); const [a, b, dir] = c;
  X.defs.push(`<linearGradient id="${id}" x1="0" y1="0" x2="${dir === 'h' ? 1 : 0}" y2="${dir === 'h' ? 0 : 1}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`);
  return `url(#${id})`;
}
// the basic shapes, used by everything below and usable straight from a spec
// rot turns it about its middle, or about px, py when given
const rect = (X, x, y, w, h, c, rx = 0, o, rot = 0, px = null, py = null) => `<rect x="${f(x)}" y="${f(y)}" width="${f(Math.max(0, w))}" height="${f(Math.max(0, h))}"${rx ? ` rx="${f(rx)}"` : ''}${rot ? ` transform="rotate(${f(rot)} ${f(px ?? x + w / 2)} ${f(py ?? y + h / 2)})"` : ''} fill="${paint(X, c)}"${op(o)}/>`;
const ring = (X, x, y, r, c, w = 1, o) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="none" stroke="${c}" stroke-width="${f(w)}"${op(o)}/>`;
const circ = (X, x, y, r, c, o) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(Math.max(0, r))}" fill="${paint(X, c)}"${op(o)}/>`;
const ell = (X, x, y, rx, ry, c, rot = 0, o) => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}"${rot ? ` transform="rotate(${f(rot)} ${f(x)} ${f(y)})"` : ''} fill="${paint(X, c)}"${op(o)}/>`;
const poly = (X, p, c, o) => `<polygon points="${pts(p)}" fill="${paint(X, c)}"${op(o)}/>`;
const path = (X, d, c, o) => `<path d="${d}" fill="${paint(X, c)}"${op(o)}/>`;
const line = (X, x1, y1, x2, y2, c, w = 1, o, cap = 'round') => `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${c}" stroke-width="${f(w)}" stroke-linecap="${cap}"${op(o)}/>`;
const stroke = (X, d, c, w = 1, o) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${f(w)}" stroke-linecap="round" stroke-linejoin="round"${op(o)}/>`;
// a dashed line along a path (stripes on a creature, lane marks, stitching)
const dash = (X, d, c, w = 1, pattern = '4 4', o) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${f(w)}" stroke-dasharray="${pattern}"${op(o)}/>`;
const glow = (X, x, y, r, c, o = 0.55) => { const id = X.uid('r'); X.defs.push(`<radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`); return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="url(#${id})"/>`; };
const g = (X, tf, layers) => `<g transform="${tf}">${draw(X, layers)}</g>`;
// an object drawn in a 100 x 100 box, centered on x, y and s wide
const place = (x, y, s, rot = 0, flip = false) => `translate(${f(x)} ${f(y)})${rot ? ` rotate(${f(rot)})` : ''} scale(${f((flip ? -s : s) / 100)} ${f(s / 100)}) translate(-50 -50)`;

/* ------------------------------------------------------------------ sky, light and weather */
function sky(X, top, bottom, mid) {
  if (!mid) return rect(X, 0, 0, 200, 300, [top, bottom]);
  const id = X.uid('g');
  X.defs.push(`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset=".55" stop-color="${mid}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>`);
  return `<rect width="200" height="300" fill="url(#${id})"/>`;
}
const sun = (X, x, y, r, c, o = 0.4) => glow(X, x, y, r * 2.4, c, o) + circ(X, x, y, r, c);
function moon(X, x, y, r, c, cut = 0, o = 0.3) {
  if (!cut) return glow(X, x, y, r * 2.2, c, o) + circ(X, x, y, r, c);
  const id = X.uid('m');
  X.defs.push(`<mask id="${id}"><rect x="${f(x - r - 1)}" y="${f(y - r - 1)}" width="${f(2 * r + 2)}" height="${f(2 * r + 2)}" fill="#fff"/><circle cx="${f(x + cut * r)}" cy="${f(y - cut * r * 0.35)}" r="${f(r)}" fill="#000"/></mask>`);
  return glow(X, x, y, r * 2.2, c, o * 0.6) + `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${c}" mask="url(#${id})"/>`;
}
function stars(X, n = 40, c = '#ffffff', seed = 1, ymax = 170) {
  const r = rng(seed); let s = '';
  for (let i = 0; i < n; i++) { const big = r() > 0.9; s += circ(X, r() * 200, r() * ymax, big ? 1.1 : 0.3 + r() * 0.5, c, big ? 1 : 0.4 + r() * 0.6); }
  return s;
}
function rays(X, x, y, c, n = 16, o = 0.14) {
  let s = '';
  for (let i = 0; i < n; i += 2) { const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI; s += poly(X, [x, y, x + Math.cos(a) * 400, y + Math.sin(a) * 400, x + Math.cos(b) * 400, y + Math.sin(b) * 400], c, o); }
  return s;
}
// a beam of light from a point down to a spread (spotlights, flashlights, searchlights, light through a window)
const beam = (X, x, y, x2, y2, w, c, o = 0.3) => poly(X, [x - 1, y, x + 1, y, x2 + w / 2, y2, x2 - w / 2, y2], [c, mix(c, c, 0)], o);
function cloud(X, x, y, s, c, o) {
  return `<g${op(o)}>` + [[0, 0, 0.5], [0.45, -0.25, 0.55], [0.95, 0.02, 0.42], [-0.45, 0.05, 0.38]].map(([dx, dy, r]) => circ(X, x + dx * s, y + dy * s, r * s, c)).join('') + rect(X, x - 0.8 * s, y, 2.2 * s, 0.42 * s, c, 0.2 * s) + '</g>';
}
function clouds(X, y, c, seed = 1, n = 3, s = 14, o) {
  const r = rng(seed); let out = '';
  for (let i = 0; i < n; i++) out += cloud(X, 10 + r() * 170, y + (r() - 0.5) * 30, s * (0.7 + r() * 0.6), c, o);
  return out;
}
function rain(X, c = '#ffffff', seed = 1, o = 0.35, n = 70) {
  const r = rng(seed); let s = '';
  for (let i = 0; i < n; i++) { const x = r() * 220, y = r() * 300, l = 6 + r() * 8; s += line(X, x, y, x - l * 0.35, y + l, c, 0.5, o); }
  return s;
}
function snow(X, c = '#ffffff', seed = 1, n = 70, o = 0.9) {
  const r = rng(seed); let s = '';
  for (let i = 0; i < n; i++) s += circ(X, r() * 200, r() * 300, 0.4 + r() * 1.2, c, o * (0.4 + r() * 0.6));
  return s;
}
// retro sunset stripes across a disc or the sky
function bands(X, y, h, cols) {
  let s = '', yy = y;
  cols.forEach((c, i) => { const hh = (h / cols.length) * (1 - i * 0.12); s += rect(X, 0, yy, 200, hh, c); yy += hh + 2 + i * 1.2; });
  return s;
}
function aurora(X, y, c1, c2, seed = 1) {
  const r = rng(seed); let s = '';
  for (let k = 0; k < 3; k++) {
    let d = `M -10 ${y + k * 14}`; for (let x = 0; x <= 220; x += 40) d += ` Q ${x + 20} ${y + k * 14 - 20 + r() * 40} ${x + 40} ${y + k * 14 + (r() - 0.5) * 20}`;
    d += ` L 210 ${y + k * 14 + 50} L -10 ${y + k * 14 + 50} Z`;
    s += path(X, d, [k % 2 ? c2 : c1, mix(c1, c2, 0.5)], 0.22);
  }
  return s;
}
function fog(X, y, h, c, o = 0.75) {
  const id = X.uid('g');
  X.defs.push(`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity="0"/><stop offset=".5" stop-color="${c}" stop-opacity="${o}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient>`);
  return `<rect x="0" y="${f(y)}" width="200" height="${f(h)}" fill="url(#${id})"/>`;
}
function lightning(X, x, y, len, c = '#ffffff', seed = 1) {
  const r = rng(seed); let d = `M ${x} ${y}`, cx = x, cy = y;
  while (cy < y + len) { cx += (r() - 0.5) * 18; cy += 8 + r() * 10; d += ` L ${f(cx)} ${f(cy)}`; }
  return stroke(X, d, c, 1.6) + stroke(X, d, c, 5, 0.18);
}
// a flat scatter of little marks (petals, embers, confetti, fireflies, leaves)
function bits(X, x0, y0, x1, y1, n, c, seed = 1, r0 = 0.6, r1 = 1.6) {
  const r = rng(seed); let s = '';
  const cols = Array.isArray(c) ? c : [c];
  for (let i = 0; i < n; i++) s += ell(X, x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), r0 + r() * (r1 - r0), (r0 + r() * (r1 - r0)) * 0.6, cols[i % cols.length], r() * 180, 0.6 + r() * 0.4);
  return s;
}

/* ------------------------------------------------------------------ land and water */
function hills(X, y, c, seed = 1, amp = 12, n = 3) {
  const r = rng(seed); const step = 200 / n; let d = `M -5 ${f(y + (r() - 0.5) * amp)}`;
  for (let i = 0; i < n; i++) { const x = i * step; d += ` Q ${f(x + step / 2)} ${f(y - amp * (0.4 + r()))} ${f(x + step + 5)} ${f(y + (r() - 0.5) * amp)}`; }
  return path(X, d + ' L 205 305 L -5 305 Z', c);
}
function mtn(X, y, c, seed = 1, n = 3, hgt = 70, snowc = null) {
  const r = rng(seed); const p = [-10, y], caps = [];
  let x = -10; const w = 220 / n;
  for (let i = 0; i < n; i++) {
    const px = x + w * (0.3 + r() * 0.4), ph = y - hgt * (0.55 + r() * 0.45), vx = x + w, vy = y - hgt * r() * 0.3;
    p.push(px, ph, vx, vy);
    if (snowc) caps.push([px, ph, px - (px - x) * 0.28, ph + (y - ph) * 0.28, px - (px - x) * 0.1, ph + (y - ph) * 0.2, px + 2, ph + (y - ph) * 0.3, px + (vx - px) * 0.22, ph + (vy - ph) * 0.3 + 4]);
    x = vx;
  }
  p.push(210, y, 210, 305, -10, 305);
  return poly(X, p, c) + caps.map((q) => poly(X, q, snowc)).join('');
}
const mesa = (X, x, y, w, h, c) => poly(X, [x - w / 2, y, x - w * 0.36, y - h * 0.9, x - w * 0.3, y - h, x + w * 0.32, y - h, x + w * 0.38, y - h * 0.88, x + w / 2, y], c);
function peaks(X, y, c, seed = 1, n = 5, hgt = 120) {
  const r = rng(seed); let s = '';
  for (let i = 0; i < n; i++) { const x = (i + 0.5) * (200 / n) + (r() - 0.5) * 20, w = 16 + r() * 18, h = hgt * (0.5 + r() * 0.5); s += path(X, `M ${f(x - w)} ${y} C ${f(x - w * 0.9)} ${f(y - h)} ${f(x + w * 0.9)} ${f(y - h)} ${f(x + w)} ${y} Z`, c); }
  return s;
}
function dunes(X, y, c, seed = 1) {
  const r = rng(seed); const a = y - 10 - r() * 14, b = y + 6 + r() * 10;
  return path(X, `M -5 ${f(b)} Q 60 ${f(a)} 120 ${f(y)} T 205 ${f(a + 8)} L 205 305 L -5 305 Z`, c) + path(X, `M 40 ${f(y + 30)} Q 110 ${f(y + 8)} 205 ${f(y + 26)} L 205 305 L 40 305 Z`, dk(c, 0.12));
}
function sea(X, y, c, lc = null, seed = 1) {
  let s = rect(X, 0, y, 200, 300 - y, c);
  if (lc) { const r = rng(seed); for (let i = 0; i < 14; i++) { const yy = y + 4 + i * i * 0.9, x = r() * 180, w = 6 + r() * 20 + i * 2; if (yy < 300) s += line(X, x, yy, x + w, yy, lc, 0.7, 0.55); } }
  return s;
}
function wave(X, x, y, s, c, foam = '#ffffff') {
  return g(X, place(x, y, s), [['path', 'M0 90 C 10 40 40 10 70 15 C 95 20 100 45 85 55 C 75 60 68 50 74 44 C 62 40 48 55 52 90 Z', c], ['path', 'M70 15 C 95 20 100 45 85 55 C 92 40 86 25 70 22 Z', foam, 0.8]]);
}
const ground = (X, y, c) => rect(X, -1, y, 202, 302 - y, c);
function road(X, y, c, lc = '#ffffff', vx = 100, wb = 200, dash = true) {
  let s = poly(X, [vx - 2, y, vx + 2, y, 100 + wb / 2, 300, 100 - wb / 2, 300], c);
  if (lc && dash) for (let i = 0; i < 9; i++) { const t0 = Math.pow(i / 9, 1.8), t1 = Math.pow((i + 0.5) / 9, 1.8); const y0 = y + (300 - y) * t0, y1 = y + (300 - y) * t1, x0 = vx + (100 - vx) * t0, x1 = vx + (100 - vx) * t1, w0 = 0.4 + t0 * 4, w1 = 0.4 + t1 * 4; s += poly(X, [x0 - w0 / 2, y0, x0 + w0 / 2, y0, x1 + w1 / 2, y1, x1 - w1 / 2, y1], lc); }
  return s;
}
function rails(X, y, c, vx = 100, ties = '#5A3E2B', half = 34) {
  let s = '';
  for (let i = 0; i < 18; i++) { const t = Math.pow(i / 18, 1.8), yy = y + (300 - y) * t, hw = 0.4 + t * half, xx = vx + (100 - vx) * t; s += rect(X, xx - hw * 1.35, yy, hw * 2.7, 0.4 + t * 5, ties); }
  s += poly(X, [vx - 0.5, y, vx - 0.2, y, 100 - half + 2, 300, 100 - half - 2, 300], c) + poly(X, [vx + 0.2, y, vx + 0.5, y, 100 + half + 2, 300, 100 + half - 2, 300], c);
  return s;
}
function rows(X, y, c, lc, vx = 100, n = 14) {
  let s = rect(X, 0, y, 200, 300 - y, c);
  for (let i = 0; i <= n; i++) { const bx = -100 + (400 / n) * i; s += poly(X, [vx, y, vx + 0.3, y, bx + 5, 300, bx - 5, 300], lc, 0.8); }
  return s;
}
function treeShape(X, x, y, h, c, kind = 'oak') {
  switch (kind) {
    case 'pine': return poly(X, [x, y - h, x + h * 0.2, y - h * 0.6, x + h * 0.12, y - h * 0.6, x + h * 0.28, y - h * 0.25, x + h * 0.16, y - h * 0.25, x + h * 0.34, y - h * 0.06, x - h * 0.34, y - h * 0.06, x - h * 0.16, y - h * 0.25, x - h * 0.28, y - h * 0.25, x - h * 0.12, y - h * 0.6, x - h * 0.2, y - h * 0.6], c) + rect(X, x - h * 0.03, y - h * 0.08, h * 0.06, h * 0.08, c);
    case 'round': return rect(X, x - h * 0.04, y - h * 0.5, h * 0.08, h * 0.5, c) + circ(X, x, y - h * 0.62, h * 0.32, c);
    case 'acacia': return stroke(X, `M ${x} ${y} L ${x} ${y - h * 0.55} L ${x - h * 0.25} ${y - h * 0.8} M ${x} ${y - h * 0.55} L ${x + h * 0.3} ${y - h * 0.82}`, c, h * 0.05) + ell(X, x, y - h * 0.86, h * 0.55, h * 0.13, c);
    case 'bare': return stroke(X, `M ${x} ${y} L ${x} ${y - h * 0.5} L ${x - h * 0.3} ${y - h * 0.9} M ${x} ${y - h * 0.5} L ${x + h * 0.25} ${y - h} M ${x} ${y - h * 0.62} L ${x + h * 0.05} ${y - h * 0.95} M ${x - h * 0.15} ${y - h * 0.7} L ${x - h * 0.35} ${y - h * 0.72} M ${x + h * 0.12} ${y - h * 0.75} L ${x + h * 0.34} ${y - h * 0.78}`, c, h * 0.035);
    case 'willow': {
      let s = rect(X, x - h * 0.05, y - h * 0.55, h * 0.1, h * 0.55, c) + ell(X, x, y - h * 0.72, h * 0.55, h * 0.3, c);
      for (let i = -5; i <= 5; i++) s += path(X, `M ${f(x + i * h * 0.1 - h * 0.05)} ${f(y - h * 0.7)} Q ${f(x + i * h * 0.11)} ${f(y - h * 0.3)} ${f(x + i * h * 0.12)} ${f(y - h * 0.08 - Math.abs(i) * h * 0.03)} L ${f(x + i * h * 0.1 + h * 0.05)} ${f(y - h * 0.7)} Z`, c);
      return s;
    }
    case 'xmas': { let s = ''; for (let i = 0; i < 4; i++) { const yy = y - h * 0.15 - i * h * 0.22, w = h * (0.42 - i * 0.09); s += poly(X, [x, yy - h * 0.3, x + w, yy, x - w, yy], c); } return s + rect(X, x - h * 0.04, y - h * 0.15, h * 0.08, h * 0.15, dk(c, 0.3)); }
    default: return rect(X, x - h * 0.045, y - h * 0.45, h * 0.09, h * 0.45, c) + circ(X, x - h * 0.16, y - h * 0.55, h * 0.22, c) + circ(X, x + h * 0.16, y - h * 0.58, h * 0.24, c) + circ(X, x, y - h * 0.78, h * 0.26, c);
  }
}
const tree = (X, x, y, h, c, kind) => treeShape(X, x, y, h, c, kind);
function trees(X, y, c, seed = 1, h = 30, kind = 'pine', n = 0) {
  const r = rng(seed); const k = n || Math.ceil(220 / (h * 0.45)); let s = '';
  for (let i = 0; i < k; i++) s += treeShape(X, -10 + (i / k) * 220 + r() * 6, y + r() * 3, h * (0.7 + r() * 0.5), c, kind);
  return s + rect(X, -1, y, 202, 302 - y, c);
}
function palm(X, x, y, h, c, lean = 8) {
  const tx = x + lean, ty = y - h;
  let s = stroke(X, `M ${x} ${y} Q ${f(x + lean * 0.2)} ${f(y - h * 0.5)} ${f(tx)} ${f(ty)}`, c, h * 0.05);
  [[-1, 0.2], [-0.7, -0.35], [0.1, -0.5], [0.75, -0.3], [1, 0.25], [-0.3, 0.35], [0.45, 0.4]].forEach(([dx, dy]) => {
    const ex = tx + dx * h * 0.42, ey = ty + dy * h * 0.32 + h * 0.05;
    s += path(X, `M ${f(tx)} ${f(ty)} Q ${f(tx + dx * h * 0.25)} ${f(ty + dy * h * 0.35 - h * 0.12)} ${f(ex)} ${f(ey)} Q ${f(tx + dx * h * 0.22)} ${f(ty + dy * h * 0.3 - h * 0.04)} ${f(tx)} ${f(ty + 1)} Z`, c);
  });
  return s;
}
function grass(X, y, c, seed = 1, h = 12, n = 60) {
  const r = rng(seed); let s = rect(X, -1, y, 202, 302 - y, c);
  for (let i = 0; i < n; i++) { const x = r() * 200, hh = h * (0.4 + r()), b = x + (r() - 0.5) * 6; s += poly(X, [x - 1.2, y + 1, x + 1.2, y + 1, b, y - hh], c); }
  return s;
}
function flowers(X, y0, y1, c, seed = 1, n = 60) { return bits(X, 0, y0, 200, y1, n, c, seed, 0.8, 2); }
const rocks = (X, x, y, w, c) => path(X, `M ${f(x - w / 2)} ${f(y)} Q ${f(x - w * 0.45)} ${f(y - w * 0.35)} ${f(x - w * 0.15)} ${f(y - w * 0.32)} Q ${f(x)} ${f(y - w * 0.5)} ${f(x + w * 0.22)} ${f(y - w * 0.3)} Q ${f(x + w * 0.5)} ${f(y - w * 0.25)} ${f(x + w / 2)} ${f(y)} Z`, c) + path(X, `M ${f(x - w * 0.15)} ${f(y - w * 0.32)} Q ${f(x)} ${f(y - w * 0.5)} ${f(x + w * 0.22)} ${f(y - w * 0.3)} L ${f(x + w * 0.05)} ${f(y)} Z`, lt(c, 0.12));
const island = (X, x, y, w, c) => path(X, `M ${f(x - w / 2)} ${f(y)} Q ${f(x - w * 0.2)} ${f(y - w * 0.18)} ${f(x)} ${f(y - w * 0.2)} Q ${f(x + w * 0.25)} ${f(y - w * 0.18)} ${f(x + w / 2)} ${f(y)} Z`, c);
const iceberg = (X, x, y, w, c) => poly(X, [x - w / 2, y, x - w * 0.3, y - w * 0.35, x - w * 0.1, y - w * 0.3, x + w * 0.05, y - w * 0.7, x + w * 0.25, y - w * 0.4, x + w / 2, y], c) + poly(X, [x + w * 0.05, y - w * 0.7, x + w * 0.25, y - w * 0.4, x + w / 2, y, x + w * 0.1, y], dk(c, 0.12)) + poly(X, [x - w * 0.55, y, x + w * 0.6, y, x + w * 0.35, y + w * 0.45, x - w * 0.3, y + w * 0.5], dk(c, 0.35), 0.45);
function cliff(X, side, y, w, c, seed = 1) {
  const r = rng(seed); const x0 = side === 'l' ? -2 : 202, dir = side === 'l' ? 1 : -1; const p = [x0, 305, x0, y];
  for (let i = 1; i <= 6; i++) p.push(x0 + dir * w * (i / 6) * (0.9 + r() * 0.2), y + i * i * 3 + r() * 6);
  p.push(x0 + dir * w * 0.8, 305);
  return poly(X, p, c);
}
const volcano = (X, x, y, w, h, c, gc = '#FF6B1A') => glow(X, x, y - h, w * 0.6, gc, 0.6) + poly(X, [x - w / 2, y, x - w * 0.1, y - h, x + w * 0.1, y - h, x + w / 2, y], c) + poly(X, [x - w * 0.1, y - h, x + w * 0.1, y - h, x + w * 0.04, y - h * 0.7, x - w * 0.02, y - h * 0.82], gc, 0.9);
const waterfall = (X, x, y, w, h, c) => rect(X, x - w / 2, y, w, h, [c, lt(c, 0.5)]) + [0.2, 0.5, 0.8].map((t) => line(X, x - w / 2 + w * t, y, x - w / 2 + w * t, y + h, lt(c, 0.6), 0.6, 0.7)).join('') + ell(X, x, y + h, w * 0.9, w * 0.25, lt(c, 0.7), 0, 0.8);

/* ------------------------------------------------------------------ cities and buildings */
function skyline(X, y, c, seed = 1, h = 80, lit = null, n = 14, x0 = -4, x1 = 204, spire = 0) {
  const r = rng(seed); let s = '', x = x0; const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const bw = w * (0.7 + r() * 0.6), bh = h * (0.35 + r() * 0.65);
    s += rect(X, x, y - bh, bw + 0.5, bh + 1, c);
    if (r() > 0.75) s += poly(X, [x + bw * 0.2, y - bh, x + bw * 0.5, y - bh - bh * 0.15, x + bw * 0.8, y - bh], c);
    else if (r() > 0.7) s += rect(X, x + bw * 0.45, y - bh - 8, 1, 8, c);
    if (lit) for (let wy = y - bh + 4; wy < y - 3; wy += 5) for (let wx = x + 2; wx < x + bw - 2; wx += 4) if (r() > 0.6) s += rect(X, wx, wy, 1.6, 2.2, lit, 0, 0.5 + r() * 0.5);
    x += bw;
  }
  if (spire) { const sx = x0 + (x1 - x0) * spire; s += poly(X, [sx - 5, y - h + 4, sx, y - h * 1.5, sx + 5, y - h + 4], c) + rect(X, sx - 6, y - h + 2, 12, h, c); }
  return s;
}
function house(X, x, y, w, c, roof = null, lit = null, style = 'plain') {
  const h = w * (style === 'two' ? 0.8 : 0.55), rf = roof || dk(c, 0.3);
  let s = rect(X, x - w / 2, y - h, w, h, c) + poly(X, [x - w * 0.58, y - h, x, y - h - w * 0.38, x + w * 0.58, y - h], rf);
  s += rect(X, x + w * 0.18, y - h - w * 0.32, w * 0.1, w * 0.2, rf);
  const wc = lit || dk(c, 0.35);
  if (style === 'two') { s += rect(X, x - w * 0.34, y - h * 0.9, w * 0.2, w * 0.16, wc) + rect(X, x + w * 0.14, y - h * 0.9, w * 0.2, w * 0.16, wc) + rect(X, x - w * 0.34, y - h * 0.45, w * 0.2, w * 0.16, wc); }
  else s += rect(X, x - w * 0.36, y - h * 0.7, w * 0.22, w * 0.18, wc) + rect(X, x + w * 0.14, y - h * 0.7, w * 0.22, w * 0.18, wc);
  s += rect(X, x - w * 0.06, y - h * 0.5, w * 0.14, h * 0.5, dk(c, 0.45));
  if (lit) s += glow(X, x, y - h * 0.5, w * 0.6, lit, 0.25);
  return s;
}
function cabin(X, x, y, w, c, lit = null) {
  const h = w * 0.45; let s = rect(X, x - w / 2, y - h, w, h, c);
  for (let i = 1; i < 5; i++) s += line(X, x - w / 2, y - h + (h * i) / 5, x + w / 2, y - h + (h * i) / 5, dk(c, 0.3), 0.6);
  s += poly(X, [x - w * 0.62, y - h, x, y - h - w * 0.35, x + w * 0.62, y - h], dk(c, 0.35)) + rect(X, x + w * 0.2, y - h - w * 0.35, w * 0.1, w * 0.25, dk(c, 0.2));
  s += rect(X, x - w * 0.3, y - h * 0.7, w * 0.2, h * 0.35, lit || dk(c, 0.5)) + rect(X, x + w * 0.08, y - h * 0.75, w * 0.14, h * 0.75, dk(c, 0.5));
  if (lit) s += glow(X, x - w * 0.2, y - h * 0.55, w * 0.5, lit, 0.35);
  return s;
}
function barn(X, x, y, w, c, trim = '#ffffff') {
  const h = w * 0.55;
  return rect(X, x - w / 2, y - h, w, h, c) + poly(X, [x - w / 2 - 2, y - h, x - w * 0.36, y - h - w * 0.3, x, y - h - w * 0.45, x + w * 0.36, y - h - w * 0.3, x + w / 2 + 2, y - h], dk(c, 0.25))
    + rect(X, x - w * 0.18, y - h * 0.62, w * 0.36, h * 0.62, dk(c, 0.15)) + stroke(X, `M ${f(x - w * 0.18)} ${f(y - h * 0.62)} L ${f(x + w * 0.18)} ${f(y)} M ${f(x + w * 0.18)} ${f(y - h * 0.62)} L ${f(x - w * 0.18)} ${f(y)}`, trim, 1) + rect(X, x - w * 0.07, y - h - w * 0.2, w * 0.14, w * 0.1, trim);
}
function church(X, x, y, w, c, lit = null) {
  const h = w * 0.6;
  return rect(X, x - w / 2, y - h, w, h, c) + poly(X, [x - w * 0.55, y - h, x, y - h - w * 0.3, x + w * 0.55, y - h], dk(c, 0.2))
    + rect(X, x - w * 0.15, y - h - w * 0.75, w * 0.3, w * 0.75, c) + poly(X, [x - w * 0.18, y - h - w * 0.75, x, y - h - w * 1.25, x + w * 0.18, y - h - w * 0.75], dk(c, 0.2))
    + rect(X, x - w * 0.01, y - h - w * 1.4, w * 0.02, w * 0.16, dk(c, 0.2)) + rect(X, x - w * 0.06, y - h - w * 1.34, w * 0.12, w * 0.02, dk(c, 0.2))
    + path(X, `M ${f(x - w * 0.12)} ${f(y)} L ${f(x - w * 0.12)} ${f(y - h * 0.45)} Q ${f(x)} ${f(y - h * 0.7)} ${f(x + w * 0.12)} ${f(y - h * 0.45)} L ${f(x + w * 0.12)} ${f(y)} Z`, lit || dk(c, 0.4))
    + circ(X, x, y - h - w * 0.5, w * 0.07, lit || dk(c, 0.4));
}
function castle(X, x, y, w, c, roof = null, lit = null) {
  const h = w * 0.5; let s = '';
  const tw = w * 0.16, th = h * 1.6;
  const crenel = (x0, y0, ww) => { let q = ''; for (let i = 0; i < 4; i++) q += rect(X, x0 + (ww / 4) * i, y0 - 3, ww / 8, 3, c); return q; };
  s += rect(X, x - w / 2, y - h, w, h, c) + crenel(x - w / 2, y - h, w);
  [[-0.5, 1], [0.5 - 0.16, 1], [-0.08, 1.35]].forEach(([dx, k]) => {
    const tx = x + dx * w, hh = th * k; s += rect(X, tx, y - hh, tw, hh, c);
    s += roof ? poly(X, [tx - 2, y - hh, tx + tw / 2, y - hh - tw * 1.6, tx + tw + 2, y - hh], roof) : crenel(tx, y - hh, tw);
    s += rect(X, tx + tw * 0.38, y - hh + 6, tw * 0.24, tw * 0.4, lit || dk(c, 0.4));
  });
  s += path(X, `M ${f(x - w * 0.09)} ${f(y)} L ${f(x - w * 0.09)} ${f(y - h * 0.45)} Q ${f(x)} ${f(y - h * 0.65)} ${f(x + w * 0.09)} ${f(y - h * 0.45)} L ${f(x + w * 0.09)} ${f(y)} Z`, dk(c, 0.45));
  if (lit) s += glow(X, x, y - h, w * 0.5, lit, 0.2);
  return s;
}
function tower(X, x, y, w, h, c, roof = null, lit = null) {
  return rect(X, x - w / 2, y - h, w, h, c) + rect(X, x - w * 0.62, y - h, w * 1.24, w * 0.35, dk(c, 0.15)) + poly(X, [x - w * 0.75, y - h, x, y - h - w * 1.4, x + w * 0.75, y - h], roof || dk(c, 0.3))
    + rect(X, x - w * 0.16, y - h + w * 0.55, w * 0.32, w * 0.42, lit || dk(c, 0.45)) + (lit ? glow(X, x, y - h + w * 0.75, w, lit, 0.35) : '');
}
function clocktower(X, x, y, h, c, face = '#F4E9C8') {
  const w = h * 0.16;
  return rect(X, x - w / 2, y - h * 0.82, w, h * 0.82, c) + rect(X, x - w * 0.62, y - h * 0.85, w * 1.24, w * 1.3, c) + poly(X, [x - w * 0.62, y - h * 0.85, x, y - h, x + w * 0.62, y - h * 0.85], dk(c, 0.2))
    + rect(X, x - 0.6, y - h * 1.08, 1.2, h * 0.08, dk(c, 0.2)) + circ(X, x, y - h * 0.85 + w * 0.65, w * 0.42, face)
    + line(X, x, y - h * 0.85 + w * 0.65, x, y - h * 0.85 + w * 0.36, c, 0.8) + line(X, x, y - h * 0.85 + w * 0.65, x + w * 0.2, y - h * 0.85 + w * 0.7, c, 0.8)
    + [0.35, 0.55, 0.75].map((t) => rect(X, x - w * 0.2, y - h * 0.82 + h * 0.82 * t, w * 0.4, w * 0.5, dk(c, 0.25))).join('');
}
const lighthouse = (X, x, y, h, c, bc = '#FFE9A8', stripe = '#E63946') => {
  const w = h * 0.16;
  return beam(X, x, y - h * 0.9, x - 160, y - h * 1.1, 60, bc, 0.25) + poly(X, [x - w / 2, y, x - w * 0.34, y - h * 0.8, x + w * 0.34, y - h * 0.8, x + w / 2, y], c)
    + [0.2, 0.5].map((t) => poly(X, [x - w * (0.5 - t * 0.2), y - h * 0.8 * t, x - w * (0.5 - (t + 0.15) * 0.2), y - h * 0.8 * (t + 0.15), x + w * (0.5 - (t + 0.15) * 0.2), y - h * 0.8 * (t + 0.15), x + w * (0.5 - t * 0.2), y - h * 0.8 * t], stripe)).join('')
    + rect(X, x - w * 0.3, y - h * 0.92, w * 0.6, h * 0.12, bc) + poly(X, [x - w * 0.42, y - h * 0.92, x, y - h, x + w * 0.42, y - h * 0.92], c) + glow(X, x, y - h * 0.86, w * 1.6, bc, 0.6);
};
function dome(X, x, y, w, c) {
  let s = rect(X, x - w / 2, y - w * 0.2, w, w * 0.2, c) + rect(X, x - w * 0.36, y - w * 0.32, w * 0.72, w * 0.12, c);
  for (let i = 0; i < 8; i++) s += rect(X, x - w * 0.3 + i * w * 0.08, y - w * 0.48, w * 0.03, w * 0.16, c);
  s += rect(X, x - w * 0.33, y - w * 0.5, w * 0.66, w * 0.03, c) + path(X, `M ${f(x - w * 0.27)} ${f(y - w * 0.5)} Q ${f(x - w * 0.26)} ${f(y - w * 0.82)} ${f(x)} ${f(y - w * 0.84)} Q ${f(x + w * 0.26)} ${f(y - w * 0.82)} ${f(x + w * 0.27)} ${f(y - w * 0.5)} Z`, c)
    + rect(X, x - w * 0.04, y - w * 0.95, w * 0.08, w * 0.12, c) + circ(X, x, y - w * 0.97, w * 0.03, c);
  return s;
}
function temple(X, x, y, w, c, n = 6) {
  let s = rect(X, x - w / 2, y - w * 0.06, w, w * 0.06, c) + rect(X, x - w * 0.46, y - w * 0.1, w * 0.92, w * 0.04, c);
  for (let i = 0; i < n; i++) s += rect(X, x - w * 0.42 + (i * w * 0.84) / (n - 1) - w * 0.03, y - w * 0.46, w * 0.06, w * 0.36, c);
  return s + rect(X, x - w * 0.48, y - w * 0.52, w * 0.96, w * 0.06, c) + poly(X, [x - w * 0.5, y - w * 0.52, x, y - w * 0.72, x + w * 0.5, y - w * 0.52], c);
}
function arena(X, x, y, w, c, hole = null) {
  const h = w * 0.42; let s = rect(X, x - w / 2, y - h, w, h, c) + rect(X, x - w / 2, y - h - 3, w * 0.7, 3, c);
  const hc = hole || dk(c, 0.35);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) { const ax = x - w / 2 + 3 + i * (w - 6) / 9, ay = y - h + 4 + r * (h / 3); s += path(X, `M ${f(ax)} ${f(ay + h / 3 - 3)} L ${f(ax)} ${f(ay + 3)} Q ${f(ax + (w - 6) / 18)} ${f(ay)} ${f(ax + (w - 6) / 9 - 2)} ${f(ay + 3)} L ${f(ax + (w - 6) / 9 - 2)} ${f(ay + h / 3 - 3)} Z`, hc); }
  return s;
}
function eiffel(X, x, y, h, c) {
  const w = h * 0.42;
  return path(X, `M ${f(x - w / 2)} ${f(y)} Q ${f(x - w * 0.18)} ${f(y - h * 0.35)} ${f(x - w * 0.06)} ${f(y - h * 0.78)} L ${f(x - 1)} ${f(y - h)} L ${f(x + 1)} ${f(y - h)} L ${f(x + w * 0.06)} ${f(y - h * 0.78)} Q ${f(x + w * 0.18)} ${f(y - h * 0.35)} ${f(x + w / 2)} ${f(y)} L ${f(x + w * 0.3)} ${f(y)} Q ${f(x)} ${f(y - h * 0.22)} ${f(x - w * 0.3)} ${f(y)} Z`, c)
    + rect(X, x - w * 0.32, y - h * 0.3, w * 0.64, h * 0.025, c) + rect(X, x - w * 0.16, y - h * 0.58, w * 0.32, h * 0.02, c);
}
function pagoda(X, x, y, w, c, roof = null) {
  let s = ''; const rf = roof || dk(c, 0.3);
  for (let i = 0; i < 3; i++) { const ww = w * (1 - i * 0.22), yy = y - i * w * 0.32; s += rect(X, x - ww * 0.35, yy - w * 0.22, ww * 0.7, w * 0.22, c) + path(X, `M ${f(x - ww * 0.62)} ${f(yy - w * 0.2)} Q ${f(x - ww * 0.4)} ${f(yy - w * 0.26)} ${f(x)} ${f(yy - w * 0.36)} Q ${f(x + ww * 0.4)} ${f(yy - w * 0.26)} ${f(x + ww * 0.62)} ${f(yy - w * 0.2)} Z`, rf); }
  return s + rect(X, x - 0.7, y - w * 1.18, 1.4, w * 0.2, rf);
}
function watertower(X, x, y, h, c) {
  const w = h * 0.5;
  return stroke(X, `M ${f(x - w * 0.35)} ${y} L ${f(x - w * 0.25)} ${f(y - h * 0.55)} M ${f(x + w * 0.35)} ${y} L ${f(x + w * 0.25)} ${f(y - h * 0.55)} M ${f(x - w * 0.32)} ${f(y - h * 0.15)} L ${f(x + w * 0.3)} ${f(y - h * 0.4)} M ${f(x + w * 0.32)} ${f(y - h * 0.15)} L ${f(x - w * 0.3)} ${f(y - h * 0.4)}`, c, 1.2)
    + rect(X, x - w * 0.4, y - h * 0.85, w * 0.8, h * 0.32, c, 2) + poly(X, [x - w * 0.44, y - h * 0.85, x, y - h, x + w * 0.44, y - h * 0.85], c);
}
const tent = (X, x, y, w, c) => poly(X, [x - w / 2, y, x, y - w * 0.6, x + w / 2, y], c) + poly(X, [x - w * 0.1, y, x, y - w * 0.3, x + w * 0.1, y], dk(c, 0.4));
function skyscraper(X, x, y, w, h, c, lit = null, seed = 1) {
  const r = rng(seed); let s = rect(X, x - w / 2, y - h, w, h, c) + rect(X, x - w * 0.3, y - h - h * 0.06, w * 0.6, h * 0.06, c) + rect(X, x - 0.6, y - h * 1.16, 1.2, h * 0.1, c);
  if (lit) for (let wy = y - h + 3; wy < y - 2; wy += 4) for (let wx = x - w / 2 + 2; wx < x + w / 2 - 2; wx += 3.5) if (r() > 0.55) s += rect(X, wx, wy, 1.8, 2, lit, 0, 0.5 + r() * 0.5);
  return s;
}
function stadium(X, x, y, w, c, lights = '#FFF6D5', seed = 1) {
  const r = rng(seed); const h = w * 0.2;
  let s = poly(X, [x - w / 2, y, x - w * 0.42, y - h, x + w * 0.42, y - h, x + w / 2, y], c) + rect(X, x - w * 0.44, y - h - 2, w * 0.88, 2.5, dk(c, 0.3));
  for (let i = 0; i < w * 0.9; i++) s += circ(X, x - w * 0.42 + r() * w * 0.84, y - h + 3 + r() * (h - 5), 0.5, lights, 0.35 + r() * 0.4);
  [-0.5, 0.5].forEach((t) => { const lx = x + t * w * 0.92; s += rect(X, lx - 0.8, y - w * 0.62, 1.6, w * 0.62, c) + rect(X, lx - 7, y - w * 0.66, 14, 7, c) + glow(X, lx, y - w * 0.63, 26, lights, 0.75) + beam(X, lx, y - w * 0.62, x - t * w * 0.2, y + 10, w * 0.5, lights, 0.1); });
  return s;
}
function hoop(X, x, y, h, c, net = '#ffffff') {
  return rect(X, x - 1, y - h, 2, h, c) + rect(X, x - 1, y - h, h * 0.22, 2, c) + rect(X, x + h * 0.16, y - h * 1.12, h * 0.24, h * 0.18, c) + rect(X, x + h * 0.22, y - h * 1.06, h * 0.12, h * 0.08, 'none')
    + line(X, x + h * 0.2, y - h * 0.94, x + h * 0.38, y - h * 0.94, '#E85D04', 1.2) + stroke(X, `M ${f(x + h * 0.21)} ${f(y - h * 0.94)} L ${f(x + h * 0.25)} ${f(y - h * 0.84)} L ${f(x + h * 0.33)} ${f(y - h * 0.84)} L ${f(x + h * 0.37)} ${f(y - h * 0.94)}`, net, 0.5);
}
function boxring(X, x, y, w, c, rope = '#E63946') {
  let s = rect(X, x - w / 2, y - w * 0.08, w, w * 0.08, c) + rect(X, x - w / 2 - 1, y - w * 0.45, 3, w * 0.4, dk(c, 0.2)) + rect(X, x + w / 2 - 2, y - w * 0.45, 3, w * 0.4, dk(c, 0.2));
  for (let i = 1; i <= 3; i++) s += line(X, x - w / 2, y - w * 0.08 - i * w * 0.1, x + w / 2, y - w * 0.08 - i * w * 0.1, rope, 1);
  return s;
}
function bridge(X, y, c, x0 = 0, x1 = 200, h = 60) {
  const tA = x0 + (x1 - x0) * 0.25, tB = x0 + (x1 - x0) * 0.75;
  let s = rect(X, x0, y, x1 - x0, 3, c) + rect(X, tA - 3, y - h, 6, h + 20, c) + rect(X, tB - 3, y - h, 6, h + 20, c);
  s += stroke(X, `M ${f(x0)} ${f(y - h * 0.2)} Q ${f((x0 + tA) / 2)} ${f(y - h * 0.15)} ${f(tA)} ${f(y - h)} Q ${f((tA + tB) / 2)} ${f(y + 4)} ${f(tB)} ${f(y - h)} Q ${f((tB + x1) / 2)} ${f(y - h * 0.15)} ${f(x1)} ${f(y - h * 0.2)}`, c, 1.2);
  for (let x = x0 + 6; x < x1; x += 6) { const t = x < tA ? (x - x0) / (tA - x0) : x < tB ? 1 - 4 * ((x - tA) / (tB - tA) - 0.5) ** 2 : (x1 - x) / (x1 - tB); s += line(X, x, y, x, y - h * Math.max(0.05, t * 0.95), c, 0.4, 0.8); }
  return s;
}
const archbridge = (X, x, y, w, c) => path(X, `M ${f(x - w / 2)} ${f(y)} L ${f(x - w / 2)} ${f(y - w * 0.22)} L ${f(x + w / 2)} ${f(y - w * 0.22)} L ${f(x + w / 2)} ${f(y)} L ${f(x + w * 0.38)} ${f(y)} Q ${f(x)} ${f(y - w * 0.36)} ${f(x - w * 0.38)} ${f(y)} Z`, c);
function gate(X, x, y, w, h, c, fire = '#FF9F1C') {
  return rect(X, x - w / 2, y - h, w * 0.14, h, c) + rect(X, x + w / 2 - w * 0.14, y - h, w * 0.14, h, c) + rect(X, x - w / 2 - 4, y - h - 6, w + 8, 10, c)
    + rect(X, x - w * 0.36, y - h * 0.86, w * 0.72, h * 0.86, dk(c, 0.2)) + line(X, x, y - h * 0.86, x, y, dk(c, 0.45), 1)
    + [x - w / 2 - 6, x + w / 2 + 6].map((tx) => rect(X, tx - 1, y - h * 0.55, 2, h * 0.55, c) + glow(X, tx, y - h * 0.58, 10, fire, 0.9) + circ(X, tx, y - h * 0.58, 1.8, fire)).join('');
}
function fence(X, y, c, x0 = -2, x1 = 202, h = 10) {
  let s = rect(X, x0, y - h * 0.75, x1 - x0, 1.2, c) + rect(X, x0, y - h * 0.35, x1 - x0, 1.2, c);
  for (let x = x0; x < x1; x += 7) s += poly(X, [x, y, x, y - h, x + 1.5, y - h - 2, x + 3, y - h, x + 3, y], c);
  return s;
}
const bench = (X, x, y, w, c) => rect(X, x - w / 2, y - w * 0.28, w, w * 0.06, c) + rect(X, x - w / 2, y - w * 0.5, w, w * 0.06, c) + rect(X, x - w * 0.42, y - w * 0.28, w * 0.05, w * 0.28, c) + rect(X, x + w * 0.37, y - w * 0.28, w * 0.05, w * 0.28, c) + rect(X, x - w * 0.42, y - w * 0.5, w * 0.04, w * 0.25, c) + rect(X, x + w * 0.38, y - w * 0.5, w * 0.04, w * 0.25, c);
const lamp = (X, x, y, h, c, gc = '#FFE9A8') => glow(X, x + h * 0.14, y - h * 0.95, h * 0.5, gc, 0.55) + rect(X, x - 0.8, y - h, 1.6, h, c) + stroke(X, `M ${x} ${y - h} Q ${f(x + h * 0.02)} ${f(y - h * 1.06)} ${f(x + h * 0.16)} ${f(y - h * 1.02)}`, c, 1.4) + poly(X, [x + h * 0.1, y - h * 0.98, x + h * 0.22, y - h * 0.98, x + h * 0.19, y - h * 0.93, x + h * 0.13, y - h * 0.93], gc);
const sign = (X, x, y, w, h, c, post = null, border = null) => (post ? rect(X, x - w * 0.3, y - h * 0.2, 2, h * 1.2 + (y - y), post) + rect(X, x + w * 0.3 - 2, y - h * 0.2, 2, h * 1.2, post) : '') + rect(X, x - w / 2, y - h * 1.4, w, h, c, 1.5) + (border ? `<rect x="${f(x - w / 2 + 1.5)}" y="${f(y - h * 1.4 + 1.5)}" width="${f(w - 3)}" height="${f(h - 3)}" rx="1" fill="none" stroke="${border}" stroke-width="0.8"/>` : '');
function windowf(X, x, y, w, h, frame, glass, panes = 4) {
  let s = rect(X, x - w / 2, y - h, w, h, frame) + rect(X, x - w / 2 + 2, y - h + 2, w - 4, h - 4, glass);
  if (panes >= 2) s += rect(X, x - 0.8, y - h, 1.6, h, frame);
  if (panes >= 4) s += rect(X, x - w / 2, y - h / 2 - 0.8, w, 1.6, frame);
  return s;
}
const door = (X, x, y, w, h, c, knob = '#F2C14E') => rect(X, x - w / 2, y - h, w, h, c, 1) + rect(X, x - w * 0.36, y - h * 0.9, w * 0.72, h * 0.36, dk(c, 0.15), 1) + rect(X, x - w * 0.36, y - h * 0.46, w * 0.72, h * 0.36, dk(c, 0.15), 1) + circ(X, x + w * 0.3, y - h * 0.5, w * 0.06, knob);
function shelves(X, x, y, w, h, c, seed = 1, cols = ['#C0392B', '#2E86AB', '#F2C14E', '#3A7D44', '#8E44AD', '#E67E22']) {
  const r = rng(seed); let s = rect(X, x - w / 2, y - h, w, h, c); const rowsN = Math.max(2, Math.round(h / 22));
  for (let i = 0; i < rowsN; i++) { const yy = y - h + (i + 1) * (h / rowsN); s += rect(X, x - w / 2, yy - 2, w, 2, dk(c, 0.3)); let bx = x - w / 2 + 2; while (bx < x + w / 2 - 4) { const bw = 2 + r() * 3, bh = h / rowsN * (0.55 + r() * 0.35); s += rect(X, bx, yy - 2 - bh, bw, bh, cols[Math.floor(r() * cols.length)]); bx += bw + 0.6; } }
  return s;
}
function lockers(X, x, y, w, h, c) {
  let s = ''; const n = Math.round(w / 12);
  for (let i = 0; i < n; i++) { const lx = x - w / 2 + (w / n) * i; s += rect(X, lx + 0.4, y - h, w / n - 0.8, h, c) + [0.12, 0.16, 0.2].map((t) => rect(X, lx + 2, y - h + h * t, w / n - 4, 0.8, dk(c, 0.3))).join('') + rect(X, lx + w / n - 3.5, y - h * 0.55, 1.2, 4, dk(c, 0.35)); }
  return s;
}
const table = (X, x, y, w, c) => rect(X, x - w / 2, y - w * 0.36, w, w * 0.05, c) + rect(X, x - w * 0.44, y - w * 0.32, w * 0.04, w * 0.32, c) + rect(X, x + w * 0.4, y - w * 0.32, w * 0.04, w * 0.32, c);
function curtains(X, c, open = 0.3, top = 0) {
  let s = ''; const w = 100 * (1 - open);
  [[0, 1], [200, -1]].forEach(([x0, dir]) => { let d = `M ${x0} ${top} L ${x0 + dir * w} ${top} Q ${x0 + dir * w * 0.7} 170 ${x0 + dir * w * 0.45} 300 L ${x0} 300 Z`; s += path(X, d, c); for (let i = 1; i < 6; i++) s += stroke(X, `M ${f(x0 + dir * w * (i / 6))} ${top} Q ${f(x0 + dir * w * (i / 6) * 0.8)} 170 ${f(x0 + dir * w * (i / 6) * 0.5)} 300`, dk(c, 0.25), 1.2, 0.8); });
  return s + rect(X, 0, top, 200, 14, dk(c, 0.1)) + path(X, `M 0 ${top + 14} Q 25 ${top + 24} 50 ${top + 14} Q 75 ${top + 24} 100 ${top + 14} Q 125 ${top + 24} 150 ${top + 14} Q 175 ${top + 24} 200 ${top + 14} Z`, dk(c, 0.1));
}
const spot = (X, x, y, c = '#FFF6D5', w = 70, o = 0.28) => beam(X, x, 0, x, y, w, c, o) + ell(X, x, y, w / 2, w * 0.1, c, 0, o * 1.4);

/* ------------------------------------------------------------------ vehicles (side views, facing right; flip to face left) */
const wheel = (X, x, y, r, c = '#1B1B1B', hub = '#9AA0A6') => circ(X, x, y, r, c) + circ(X, x, y, r * 0.45, hub);
function car(X, x, y, w, c, style = 'sedan', glass = null, flip = false) {
  const gl = glass || mix(c, '#BFD7EA', 0.6), k = w / 100; let body = [];
  const S = {
    sedan: [['path', 'M2 70 L4 56 Q6 50 14 49 L30 47 L40 34 Q43 31 48 31 L70 31 Q75 31 78 35 L86 47 L94 49 Q99 51 99 58 L99 70 Z', c], ['path', 'M43 35 L49 35 L49 46 L35 46 Z', gl], ['path', 'M53 35 L69 35 Q72 35 74 38 L80 46 L53 46 Z', gl]],
    wagon: [['path', 'M2 70 L3 55 Q5 49 12 48 L26 46 L34 31 Q36 29 40 29 L92 29 Q96 29 97 33 L99 46 L99 70 Z', c], ['path', 'M37 33 L48 33 L48 45 L30 45 Z', gl], ['path', 'M52 33 L70 33 L70 45 L52 45 Z', gl], ['path', 'M74 33 L93 33 L95 45 L74 45 Z', gl], ['rect', 2, 56, 97, 3, lt(c, 0.25)]],
    sports: [['path', 'M1 68 L2 58 Q4 52 14 50 L38 46 L50 36 Q54 33 60 33 L74 33 Q80 34 85 40 L92 46 Q99 49 99 56 L99 68 Z', c], ['path', 'M53 38 L61 37 L61 45 L45 46 Z', gl], ['path', 'M64 37 L73 37 Q77 38 80 42 L82 45 L64 45 Z', gl], ['rect', 1, 57, 98, 2, lt(c, 0.3)]],
    race: [['path', 'M2 66 L10 60 L40 58 L48 50 L60 50 L66 57 L92 58 L99 62 L99 68 L2 68 Z', c], ['rect', 86, 46, 12, 3, c], ['rect', 92, 46, 2, 12, c], ['circle', 57, 49, 4, '#1B1B1B'], ['rect', 0, 60, 12, 3, c]],
    gt: [['path', 'M1 66 L2 58 Q5 53 16 52 L40 48 L52 38 Q56 36 62 36 L76 37 Q84 40 90 48 Q99 51 99 58 L99 66 Z', c], ['path', 'M55 40 L63 39 L63 47 L48 48 Z', gl], ['path', 'M66 39 L75 40 Q80 42 84 47 L66 47 Z', gl], ['circle', 30, 57, 5, '#ffffff'], ['rect', 1, 56, 98, 2.5, '#ffffff']],
    pickup: [['path', 'M2 70 L2 56 L48 56 L48 40 Q48 32 56 32 L72 32 Q77 32 80 37 L88 50 L96 52 Q99 54 99 60 L99 70 Z', c], ['path', 'M54 36 L70 36 Q73 36 75 39 L81 49 L54 49 Z', gl], ['rect', 2, 52, 46, 4, dk(c, 0.2)]],
    van: [['path', 'M2 72 L2 28 Q2 22 8 22 L78 22 Q84 22 88 30 L96 46 Q99 50 99 56 L99 72 Z', c], ['path', 'M80 28 L86 30 L93 46 L80 46 Z', gl], ['rect', 10, 30, 14, 12, gl], ['rect', 30, 30, 14, 12, gl], ['rect', 50, 30, 14, 12, gl], ['rect', 2, 50, 97, 4, lt(c, 0.3)]],
    bus: [['path', 'M1 72 L1 26 Q1 20 7 20 L94 20 Q99 20 99 26 L99 72 Z', c], ...[0, 1, 2, 3, 4, 5].map((i) => ['rect', 5 + i * 13, 27, 10, 12, gl]), ['rect', 85, 27, 11, 20, gl], ['rect', 1, 50, 98, 3, dk(c, 0.3)]],
    jeep: [['path', 'M4 70 L4 50 L30 48 L34 36 L36 36 L36 47 L78 47 L80 42 L96 44 Q99 46 99 52 L99 70 Z', c], ['rect', 36, 30, 2, 18, dk(c, 0.3)], ['rect', 30, 28, 44, 3, dk(c, 0.3)], ['circle', 4, 54, 8, dk(c, 0.2)]],
    truck: [['path', 'M2 72 L2 20 L64 20 L64 72 Z', c], ['path', 'M66 72 L66 34 Q66 28 72 28 L86 28 Q90 28 93 34 L98 48 L99 72 Z', dk(c, 0.1)], ['path', 'M74 32 L86 32 L92 46 L74 46 Z', gl]],
    convertible: [['path', 'M1 68 L2 56 Q4 50 14 49 L46 47 L52 40 L55 40 L56 47 L90 47 Q99 49 99 56 L99 68 Z', c], ['rect', 1, 56, 98, 2, lt(c, 0.3)], ['path', 'M52 40 L55 40 L57 47 L50 47 Z', gl]],
  };
  body = S[style] || S.sedan;
  const wy = style === 'bus' || style === 'truck' || style === 'van' ? 72 : 68, wr = style === 'race' ? 9 : style === 'bus' || style === 'truck' ? 9 : 8.5;
  const wheels = style === 'bus' ? [16, 82] : style === 'race' ? [16, 84] : [22, 80];
  const shadow = ['ellipse', 50, wy + wr - 1, 50, 3, '#000000', 0, 0.25];
  const tf = `translate(${f(x)} ${f(y)}) scale(${f(flip ? -k : k)} ${f(k)}) translate(-50 ${-(wy + wr)})`;
  return `<g transform="${tf}">${draw(X, [shadow, ...body])}${wheels.map((wx) => wheel(X, wx, wy, wr)).join('')}</g>`;
}
function train(X, x, y, w, c, cars = 2, flip = false, smoke = '#CCCCCC') {
  const k = w / (100 + cars * 70), L = [];
  L.push(['path', 'M60 70 L60 30 L100 30 L100 70 Z', c], ['path', 'M20 70 L20 42 L60 42 L60 70 Z', dk(c, 0.1)], ['rect', 28, 24, 10, 18, c], ['rect', 24, 20, 18, 5, c], ['rect', 66, 36, 12, 12, mix(c, '#F2E9C8', 0.7)], ['rect', 84, 36, 12, 12, mix(c, '#F2E9C8', 0.7)], ['path', 'M10 70 L20 56 L20 70 Z', c], ['rect', 14, 66, 90, 4, dk(c, 0.3)]);
  for (let i = 0; i < cars; i++) { const cx = 106 + i * 70; L.push(['rect', cx, 34, 66, 36, i % 2 ? lt(c, 0.12) : dk(c, 0.05), 2]); for (let j = 0; j < 4; j++) L.push(['rect', cx + 6 + j * 15, 40, 10, 10, mix(c, '#F2E9C8', 0.7)]); }
  const wh = [30, 50, 78, 94, ...Array.from({ length: cars }, (_, i) => [116 + i * 70, 160 + i * 70]).flat()];
  const tf = `translate(${f(x)} ${f(y)}) scale(${f(flip ? -k : k)} ${f(k)}) translate(${-(100 + cars * 70) / 2} -78)`;
  return `<g transform="${tf}">${draw(X, L)}${wh.map((wx) => wheel(X, wx, 72, 6)).join('')}${[0, 1, 2].map((i) => circ(X, 30 - i * 12, 14 - i * 8, 8 + i * 3, smoke, 0.6 - i * 0.15)).join('')}</g>`;
}
function plane(X, x, y, w, c, rot = 0, flip = false) {
  return g(X, place(x, y, w, rot, flip), [['path', 'M4 52 Q2 48 8 46 L80 44 Q94 44 98 50 Q94 56 80 56 L8 55 Q2 55 4 52 Z', c], ['path', 'M40 50 L62 50 L44 80 L36 80 Z', dk(c, 0.15)], ['path', 'M44 48 L58 48 L46 30 L40 30 Z', dk(c, 0.05)], ['path', 'M8 47 L20 46 L12 30 L6 30 Z', c], ['path', 'M6 52 L18 52 L10 60 L4 60 Z', dk(c, 0.15)]]);
}
function jet(X, x, y, w, c, rot = 0, flip = false) {
  return g(X, place(x, y, w, rot, flip), [['path', 'M2 52 L30 48 L60 44 Q85 43 99 50 Q85 56 60 55 L30 54 Z', c], ['path', 'M34 52 L62 52 L40 78 L28 78 Z', dk(c, 0.15)], ['path', 'M34 50 L56 48 L38 30 L30 30 Z', dk(c, 0.05)], ['path', 'M4 50 L16 49 L8 32 L2 32 Z', c], ['path', 'M66 45 Q74 42 82 46 L66 48 Z', '#9AD1FF'], ['path', 'M0 50 L4 50 L4 54 L0 54 Z', '#FF9F1C']]);
}
function prop(X, x, y, w, c, rot = 0, flip = false) {
  return g(X, place(x, y, w, rot, flip), [['path', 'M6 52 Q10 44 30 45 L78 46 Q90 47 94 52 Q90 57 78 57 L30 57 Q10 58 6 52 Z', c], ['path', 'M40 50 L64 50 L60 84 L48 84 Z', dk(c, 0.15)], ['path', 'M44 48 L60 48 L56 20 L50 20 Z', dk(c, 0.05)], ['path', 'M8 50 L18 48 L12 34 L6 34 Z', c], ['rect', 94, 38, 2, 28, dk(c, 0.3)], ['path', 'M62 45 Q68 40 74 45 Z', '#BFD7EA']]);
}
function heli(X, x, y, w, c, flip = false) {
  return g(X, place(x, y, w, 0, flip), [['path', 'M40 44 Q46 34 66 34 Q84 34 88 48 Q88 58 74 60 L46 60 Q40 56 40 44 Z', c], ['path', 'M2 44 L40 46 L40 52 L2 48 Z', c], ['rect', 0, 38, 4, 12, c], ['rect', 30, 30, 80, 2.5, dk(c, 0.2)], ['rect', 62, 30, 3, 5, c], ['path', 'M68 38 Q80 38 84 48 L68 48 Z', '#BFD7EA'], ['rect', 46, 64, 38, 2.5, c], ['rect', 52, 59, 2, 6, c], ['rect', 76, 59, 2, 6, c]]);
}
function ship(X, x, y, w, c, fc = '#1B1B1B', fun = 4, lit = null) {
  const L = [['path', 'M2 60 L8 76 L94 76 L99 58 Z', c], ['rect', 14, 50, 76, 10, lt(c, 0.7)], ['rect', 22, 42, 58, 8, lt(c, 0.7)]];
  for (let i = 0; i < fun; i++) L.push(['path', `M${30 + i * 13} 42 L${32 + i * 13} 22 L${40 + i * 13} 22 L${40 + i * 13} 42 Z`, i === fun - 1 ? dk(fc, 0.3) : fc], ['rect', 32 + i * 13, 22, 8, 4, '#000000', 0, 0.3]);
  if (lit) for (let i = 0; i < 18; i++) L.push(['rect', 10 + i * 4.6, 64, 1.6, 1.6, lit]);
  return g(X, place(x, y - w * 0.26, w), L);
}
function galleon(X, x, y, w, c, sail = '#F4E9C8', flag = null) {
  const L = [['path', 'M6 64 Q10 80 30 82 L78 82 Q92 80 98 60 L88 62 L14 62 Z', c], ['path', 'M78 62 L98 50 L96 62 Z', c], ['path', 'M6 64 L4 50 L16 52 L14 62 Z', c], ['rect', 30, 8, 2.4, 56, dk(c, 0.2)], ['rect', 56, 2, 2.4, 62, dk(c, 0.2)], ['rect', 78, 16, 2, 46, dk(c, 0.2)]];
  [[31, 12, 18, 20], [31, 36, 22, 22], [57, 6, 20, 22], [57, 32, 24, 26], [79, 20, 14, 18], [79, 42, 16, 16]].forEach(([mx, my, hw, h]) => L.push(['path', `M${mx - hw} ${my} Q${mx} ${my + 4} ${mx + hw} ${my} L${mx + hw - 2} ${my + h} Q${mx} ${my + h + 5} ${mx - hw + 2} ${my + h} Z`, sail]));
  if (flag) L.push(['path', 'M58 2 L70 4 L58 7 Z', flag]);
  for (let i = 0; i < 6; i++) L.push(['rect', 24 + i * 10, 68, 3, 3, '#000000', 0, 0.35]);
  return g(X, place(x, y - w * 0.35, w), L);
}
const sailboat = (X, x, y, w, c, sail = '#F4E9C8') => g(X, place(x, y - w * 0.3, w), [['path', 'M8 66 L92 66 L82 80 L18 80 Z', c], ['rect', 48, 8, 2, 58, dk(c, 0.2)], ['path', 'M52 10 L52 62 L86 62 Z', sail], ['path', 'M46 14 L46 62 L20 62 Z', lt(sail, 0.1)]]);
const boat = (X, x, y, w, c, cabin = null) => g(X, place(x, y - w * 0.2, w), [['path', 'M4 56 L96 52 L86 72 L14 72 Z', c], ...(cabin ? [['rect', 30, 36, 30, 18, cabin], ['rect', 34, 40, 8, 6, '#BFD7EA'], ['rect', 46, 40, 8, 6, '#BFD7EA'], ['rect', 64, 20, 1.5, 34, dk(c, 0.3)]] : [])]);
const bike = (X, x, y, w, c, flip = false) => g(X, place(x, y - w * 0.34, w, 0, flip), [['ring', 22, 66, 17, c, 3.2], ['ring', 80, 66, 17, c, 3.2], ['stroke', 'M22 66 L44 40 L74 40 L80 66 M44 40 L56 66 L80 66 M40 34 L50 34 M74 40 L72 30 L80 28', c, 3.2]]);
const moto = (X, x, y, w, c, flip = false) => g(X, place(x, y - w * 0.32, w, 0, flip), [['circle', 20, 68, 14, '#1B1B1B'], ['circle', 82, 68, 14, '#1B1B1B'], ['circle', 20, 68, 6, '#9AA0A6'], ['circle', 82, 68, 6, '#9AA0A6'], ['path', 'M20 68 L36 50 L62 48 L72 40 L82 68 L70 64 L58 58 L40 60 Z', c], ['path', 'M34 46 Q46 40 58 46 L56 50 L36 50 Z', dk(c, 0.2)], ['stroke', 'M70 40 L78 30 L84 30', c, 2.5]]);
function rocket(X, x, y, h, c, rot = 0, flame = '#FF9F1C', fin = null) {
  return g(X, place(x, y, h, rot), [['path', 'M50 2 Q66 20 66 50 L66 78 L34 78 L34 50 Q34 20 50 2 Z', c], ['circle', 50, 36, 7, '#BFD7EA'], ['path', 'M34 60 L20 84 L34 80 Z', fin || dk(c, 0.3)], ['path', 'M66 60 L80 84 L66 80 Z', fin || dk(c, 0.3)], ['rect', 46, 62, 8, 20, fin || dk(c, 0.3)], ...(flame ? [['path', 'M38 80 Q50 112 62 80 Z', flame], ['path', 'M44 80 Q50 98 56 80 Z', '#FFE9A8']] : [])]);
}
const ufo = (X, x, y, w, c, bc = null) => (bc ? beam(X, x, y, x, 300, w * 1.3, bc, 0.25) : '') + g(X, place(x, y, w), [['ellipse', 50, 56, 48, 12, c], ['ellipse', 50, 46, 22, 14, lt(c, 0.4)], ['ellipse', 50, 60, 30, 5, dk(c, 0.3)], ...[20, 35, 50, 65, 80].map((cx) => ['circle', cx, 57, 2.5, bc || '#FFE9A8'])]);
const sled = (X, x, y, w, c) => g(X, place(x, y - w * 0.15, w), [['path', 'M4 50 Q6 36 30 34 L84 32 Q98 34 98 48 Q98 60 84 60 L14 60 Q4 60 4 50 Z', c], ['rect', 10, 62, 84, 2.5, '#9AA0A6'], ['path', 'M60 34 Q66 24 76 32 Z', '#BFD7EA']]);
const dozer = (X, x, y, w, c) => g(X, place(x, y - w * 0.32, w), [['rect', 18, 30, 50, 34, c, 3], ['rect', 30, 14, 26, 18, c], ['rect', 34, 18, 18, 10, '#BFD7EA'], ['rect', 10, 62, 70, 18, '#2B2B2B', 8], ['path', 'M78 30 L96 26 L98 80 L80 78 Z', dk(c, 0.2)], ['rect', 60, 36, 24, 4, dk(c, 0.3)], ['rect', 44, 4, 3, 12, '#2B2B2B']]);
const carpet = (X, x, y, w, c, c2 = '#F2C14E', rot = -6) => g(X, place(x, y, w, rot), [['path', 'M4 50 Q30 42 50 50 Q70 58 96 50 L96 60 Q70 68 50 60 Q30 52 4 60 Z', c], ['path', 'M4 53 Q30 45 50 53 Q70 61 96 53 L96 55 Q70 63 50 55 Q30 47 4 55 Z', c2]]);

/* ------------------------------------------------------------------ people: faceless figures in poses */
// angles in degrees from straight down, positive toward where the figure faces: arms [upper, fore] front then back,
// legs [thigh, shin] front then back; t leans the body.
const POSES = {
  stand: { t: 0, a: [[8, 4], [-8, -4]], l: [[4, 1], [-4, -1]] },
  walk: { t: 3, a: [[-22, 10], [26, 40]], l: [[22, 4], [-20, -34]] },
  run: { t: 14, a: [[-50, 25], [60, 120]], l: [[62, 0], [-38, -95]] },
  armsup: { t: 0, a: [[162, 176], [-162, -176]], l: [[7, 2], [-7, -2]] },
  wave: { t: 0, a: [[135, 168], [-8, -3]], l: [[4, 1], [-4, -1]] },
  point: { t: 0, a: [[90, 92], [-6, -2]], l: [[6, 2], [-5, -2]] },
  reach: { t: 0, a: [[150, 160], [-10, -4]], l: [[5, 1], [-4, -1]] },
  sit: { t: -4, a: [[15, 75], [5, 70]], l: [[88, 4], [84, -2]] },
  kneel: { t: 4, a: [[20, 60], [-5, 20]], l: [[82, 2], [8, -96]] },
  hips: { t: 0, a: [[-40, 50], [40, -50]], l: [[6, 2], [-6, -2]] },
  hold: { t: 2, a: [[35, 85], [25, 80]], l: [[5, 1], [-4, -1]] },
  swing: { t: -6, a: [[125, 150], [105, 140]], l: [[22, 6], [-20, -4]] },
  pitch: { t: 14, a: [[160, 150], [-60, -20]], l: [[40, 0], [-30, -20]] },
  dance: { t: -4, a: [[130, 70], [-120, -60]], l: [[28, -6], [-32, -70]] },
  lean: { t: -10, a: [[10, 60], [-10, -40]], l: [[10, 2], [-12, -4]] },
  fall: { t: 40, a: [[140, 110], [-140, -100]], l: [[30, 60], [-20, 30]] },
  crane: { t: 0, a: [[110, 160], [-110, -160]], l: [[0, 0], [80, -40]] },
  shoot: { t: 0, a: [[90, 90], [86, 150]], l: [[14, 2], [-14, -2]] },
};
function fig(X, x, y, h, c, pose = 'stand', o = {}) {
  const P = typeof pose === 'string' ? POSES[pose] || POSES.stand : pose;
  const kid = !!o.kid, bulk = o.bulk || 1, hr = h * (kid ? 0.085 : 0.068);
  const arm1 = h * 0.17, arm2 = h * 0.16, leg1 = h * (kid ? 0.22 : 0.25), leg2 = h * (kid ? 0.21 : 0.24), torso = h * (kid ? 0.26 : 0.29);
  const dv = (a, l) => [Math.sin(rad(a)) * l, Math.cos(rad(a)) * l];
  const legs = P.l.map(([a1, a2]) => { const k = dv(a1, leg1), ft = dv(a2, leg2); return { k, f: [k[0] + ft[0], k[1] + ft[1]] }; });
  const drop = Math.max(...legs.map((L) => L.f[1])) + h * 0.012;
  const hip = [x, y - drop];
  const tv = dv(180 + P.t, torso); const sh = [hip[0] + tv[0], hip[1] + tv[1]];
  const head = [sh[0] + Math.sin(rad(P.t)) * hr * 1.5 + hr * 0.12, sh[1] - hr * 1.5];
  const lw = h * (kid ? 0.06 : 0.058) * bulk, aw = h * 0.042 * bulk;
  const legc = o.legs || c, skin = o.skin || c, armc = o.arms || o.coat || o.top || c;
  const back = (col) => o.flat ? col : dk(col, 0.2);
  let s = '';
  const limb = (from, a1, a2, l1, l2, foot) => { const e = dv(a1, l1), e2 = dv(a2, l2); const m = [from[0] + e[0], from[1] + e[1]], end = [m[0] + e2[0], m[1] + e2[1]]; let d = `M ${f(from[0])} ${f(from[1])} L ${f(m[0])} ${f(m[1])} L ${f(end[0])} ${f(end[1])}`; if (foot) { const fa = a2 + 90; const fv = dv(fa > 180 ? 180 : fa, h * 0.055); d += ` L ${f(end[0] + Math.abs(fv[0]))} ${f(end[1] + fv[1] * 0.2)}`; } return { d, end }; };
  const A = P.a.map(([a1, a2], i) => limb([sh[0] + (i ? -1 : 1) * h * 0.015, sh[1] + h * 0.015], a1, a2, arm1, arm2));
  const Lg = P.l.map(([a1, a2], i) => limb([hip[0] + (i ? -1 : 1) * h * 0.018, hip[1]], a1, a2, leg1, leg2, true));
  // behind the body: the back arm and leg, a cape, long hair
  if (o.cape) s += path(X, `M ${f(sh[0] - h * 0.08)} ${f(sh[1])} L ${f(sh[0] + h * 0.08)} ${f(sh[1])} L ${f(hip[0] - h * 0.02)} ${f(hip[1] + h * 0.28)} L ${f(hip[0] - h * 0.26)} ${f(hip[1] + h * 0.24)} Z`, o.cape);
  if (o.hair === 'long') s += path(X, `M ${f(head[0] - hr * 1.05)} ${f(head[1])} Q ${f(head[0] - hr * 1.3)} ${f(head[1] + hr * 2.6)} ${f(head[0] - hr * 0.2)} ${f(head[1] + hr * 2.8)} L ${f(head[0] + hr * 0.6)} ${f(head[1] + hr * 1.2)} Z`, o.hairc || dk(c, 0.3));
  s += stroke(X, Lg[1].d, back(legc), lw) + stroke(X, A[1].d, back(armc), aw);
  // the body
  const sw = h * (kid ? 0.078 : 0.09) * bulk, hw = h * 0.062 * bulk, wy = (sh[1] + hip[1]) / 2, wx = (sh[0] + hip[0]) / 2;
  const torsoC = o.top || o.coat || c;
  s += path(X, `M ${f(sh[0] - sw)} ${f(sh[1] + h * 0.012)} Q ${f(sh[0] - sw)} ${f(sh[1] - h * 0.018)} ${f(sh[0])} ${f(sh[1] - h * 0.02)} Q ${f(sh[0] + sw)} ${f(sh[1] - h * 0.018)} ${f(sh[0] + sw)} ${f(sh[1] + h * 0.012)} Q ${f(wx + hw * 1.05)} ${f(wy)} ${f(hip[0] + hw)} ${f(hip[1] + h * 0.025)} L ${f(hip[0] - hw)} ${f(hip[1] + h * 0.025)} Q ${f(wx - hw * 1.05)} ${f(wy)} ${f(sh[0] - sw)} ${f(sh[1] + h * 0.012)} Z`, torsoC);
  s += stroke(X, Lg[0].d, legc, lw);
  if (o.coat) s += path(X, `M ${f(sh[0] - sw)} ${f(sh[1])} L ${f(sh[0] + sw)} ${f(sh[1])} L ${f(hip[0] + hw * 1.5)} ${f(hip[1] + h * 0.2)} L ${f(hip[0] - hw * 1.6)} ${f(hip[1] + h * 0.2)} Z`, o.coat);
  if (o.dress) s += path(X, `M ${f(hip[0] - hw * 0.9)} ${f(hip[1] - h * 0.06)} L ${f(hip[0] + hw * 0.9)} ${f(hip[1] - h * 0.06)} L ${f(hip[0] + hw * 2.4)} ${f(hip[1] + h * (o.long ? 0.42 : 0.24))} L ${f(hip[0] - hw * 2.4)} ${f(hip[1] + h * (o.long ? 0.42 : 0.24))} Z`, o.dress);
  s += rect(X, head[0] - hr * 0.35, head[1] + hr * 0.6, hr * 0.7, sh[1] - head[1] - hr * 0.4, skin) + circ(X, head[0], head[1], hr, skin);
  // hair and hats
  const hc = o.hairc || dk(c, 0.3);
  if (o.hair === 'bun') s += circ(X, head[0] - hr * 0.5, head[1] - hr * 0.9, hr * 0.55, hc) + path(X, `M ${f(head[0] - hr)} ${f(head[1])} A ${f(hr)} ${f(hr)} 0 0 1 ${f(head[0] + hr)} ${f(head[1])} Z`, hc);
  if (o.hair === 'short' || o.hair === 'long') s += path(X, `M ${f(head[0] - hr * 1.02)} ${f(head[1] + hr * 0.1)} A ${f(hr * 1.02)} ${f(hr * 1.02)} 0 0 1 ${f(head[0] + hr * 1.02)} ${f(head[1] + hr * 0.1)} Q ${f(head[0])} ${f(head[1] - hr * 0.35)} ${f(head[0] - hr * 1.02)} ${f(head[1] + hr * 0.1)} Z`, hc);
  if (o.hair === 'pony') s += path(X, `M ${f(head[0] - hr * 0.8)} ${f(head[1] - hr * 0.2)} Q ${f(head[0] - hr * 2.2)} ${f(head[1] + hr * 0.4)} ${f(head[0] - hr * 1.6)} ${f(head[1] + hr * 1.8)} L ${f(head[0] - hr * 0.9)} ${f(head[1] + hr * 0.4)} Z`, hc);
  const hat = o.hat, hx = head[0], hy = head[1], hatc = o.hatc || dk(c, 0.35);
  if (hat === 'fedora') s += ell(X, hx, hy - hr * 0.55, hr * 1.7, hr * 0.3, hatc) + path(X, `M ${f(hx - hr * 0.95)} ${f(hy - hr * 0.55)} L ${f(hx - hr * 0.8)} ${f(hy - hr * 1.6)} Q ${f(hx)} ${f(hy - hr * 1.3)} ${f(hx + hr * 0.8)} ${f(hy - hr * 1.6)} L ${f(hx + hr * 0.95)} ${f(hy - hr * 0.55)} Z`, hatc);
  if (hat === 'cap') s += path(X, `M ${f(hx - hr)} ${f(hy - hr * 0.1)} A ${f(hr)} ${f(hr * 1.05)} 0 0 1 ${f(hx + hr)} ${f(hy - hr * 0.1)} L ${f(hx + hr * 2)} ${f(hy - hr * 0.05)} L ${f(hx + hr)} ${f(hy + hr * 0.15)} Z`, hatc);
  if (hat === 'top') s += ell(X, hx, hy - hr * 0.7, hr * 1.5, hr * 0.25, hatc) + rect(X, hx - hr * 0.85, hy - hr * 2.6, hr * 1.7, hr * 1.95, hatc);
  if (hat === 'cowboy') s += path(X, `M ${f(hx - hr * 2)} ${f(hy - hr * 0.7)} Q ${f(hx)} ${f(hy - hr * 0.2)} ${f(hx + hr * 2)} ${f(hy - hr * 0.7)} Q ${f(hx)} ${f(hy - hr * 0.5)} ${f(hx - hr * 2)} ${f(hy - hr * 0.7)} Z`, hatc) + path(X, `M ${f(hx - hr * 0.9)} ${f(hy - hr * 0.6)} Q ${f(hx - hr)} ${f(hy - hr * 1.9)} ${f(hx)} ${f(hy - hr * 1.5)} Q ${f(hx + hr)} ${f(hy - hr * 1.9)} ${f(hx + hr * 0.9)} ${f(hy - hr * 0.6)} Z`, hatc);
  if (hat === 'helmet') s += path(X, `M ${f(hx - hr * 1.2)} ${f(hy + hr * 0.2)} A ${f(hr * 1.2)} ${f(hr * 1.25)} 0 0 1 ${f(hx + hr * 1.2)} ${f(hy + hr * 0.2)} Z`, hatc) + rect(X, hx - hr * 1.35, hy + hr * 0.1, hr * 2.7, hr * 0.25, hatc);
  if (hat === 'football') s += circ(X, hx, hy - hr * 0.05, hr * 1.2, hatc) + stroke(X, `M ${f(hx + hr * 0.5)} ${f(hy + hr * 0.2)} L ${f(hx + hr * 1.4)} ${f(hy + hr * 0.3)} M ${f(hx + hr * 0.5)} ${f(hy + hr * 0.6)} L ${f(hx + hr * 1.3)} ${f(hy + hr * 0.7)}`, lt(hatc, 0.6), hr * 0.2);
  if (hat === 'crown') s += poly(X, [hx - hr, hy - hr * 0.6, hx - hr, hy - hr * 1.7, hx - hr * 0.5, hy - hr * 1.2, hx, hy - hr * 1.9, hx + hr * 0.5, hy - hr * 1.2, hx + hr, hy - hr * 1.7, hx + hr, hy - hr * 0.6], o.hatc || '#F2C14E');
  if (hat === 'pointy') s += path(X, `M ${f(hx - hr * 1.05)} ${f(hy - hr * 0.3)} Q ${f(hx)} ${f(hy - hr * 0.8)} ${f(hx + hr * 1.05)} ${f(hy - hr * 0.3)} L ${f(hx - hr * 1.4)} ${f(hy - hr * 3)} Z`, hatc) + circ(X, hx - hr * 1.4, hy - hr * 3, hr * 0.3, o.hatc2 || '#ffffff');
  if (hat === 'beanie') s += path(X, `M ${f(hx - hr * 1.05)} ${f(hy)} A ${f(hr * 1.05)} ${f(hr * 1.2)} 0 0 1 ${f(hx + hr * 1.05)} ${f(hy)} Z`, hatc);
  if (hat === 'habit') s += path(X, `M ${f(hx - hr * 1.3)} ${f(hy + hr * 2.2)} L ${f(hx - hr * 1.3)} ${f(hy - hr * 0.2)} A ${f(hr * 1.3)} ${f(hr * 1.3)} 0 0 1 ${f(hx + hr * 1.3)} ${f(hy - hr * 0.2)} L ${f(hx + hr * 1.3)} ${f(hy + hr * 2.2)} Z`, hatc) + circ(X, hx + hr * 0.15, hy + hr * 0.15, hr * 0.75, o.face || lt(c, 0.5));
  if (hat === 'space') s += circ(X, hx, hy, hr * 1.6, o.hatc || '#E6E6E6') + circ(X, hx + hr * 0.3, hy, hr * 1.05, '#1B2A41');
  // the front arm last, so it reads over the body, then what the hand holds
  s += stroke(X, A[0].d, armc, aw);
  const [hx2, hy2] = A[0].end, [bx, by] = A[1].end;
  const held = o.holds;
  if (held === 'bat') s += line(X, hx2, hy2, hx2 - h * 0.05, hy2 - h * 0.36, o.hc || '#C8A165', h * 0.035);
  if (held === 'sword') s += line(X, hx2, hy2, hx2 + h * 0.25, hy2 - h * 0.34, o.hc || '#D9D9D9', h * 0.02) + line(X, hx2 - h * 0.04, hy2 + h * 0.02, hx2 + h * 0.04, hy2 - h * 0.04, o.hc || '#D9D9D9', h * 0.02);
  if (held === 'bow') s += stroke(X, `M ${f(hx2)} ${f(hy2 - h * 0.2)} Q ${f(hx2 + h * 0.14)} ${f(hy2)} ${f(hx2)} ${f(hy2 + h * 0.2)}`, o.hc || c, h * 0.02) + line(X, hx2, hy2 - h * 0.2, hx2, hy2 + h * 0.2, o.hc || c, h * 0.006);
  if (held === 'umbrella') s += line(X, hx2, hy2, hx2, hy2 - h * 0.35, o.hc || c, h * 0.012) + path(X, `M ${f(hx2 - h * 0.28)} ${f(hy2 - h * 0.32)} Q ${f(hx2)} ${f(hy2 - h * 0.62)} ${f(hx2 + h * 0.28)} ${f(hy2 - h * 0.32)} Z`, o.hc || c);
  if (held === 'light') s += beam(X, hx2, hy2, hx2 + h * 1.6, hy2 + h * 0.5, h * 0.9, o.hc || '#FFF3B0', 0.35);
  if (held === 'case') s += rect(X, bx - h * 0.07, by, h * 0.14, h * 0.1, o.hc || dk(c, 0.2), 1);
  if (held === 'guitar') s += ell(X, sh[0] + h * 0.02, hip[1] - h * 0.02, h * 0.1, h * 0.08, o.hc || '#C8553D', -30) + line(X, sh[0] + h * 0.02, hip[1] - h * 0.02, sh[0] + h * 0.26, sh[1] - h * 0.04, o.hc || '#C8553D', h * 0.025);
  if (held === 'shovel') s += line(X, hx2, hy2 - h * 0.1, hx2 + h * 0.06, hy2 + h * 0.42, o.hc || '#8D99AE', h * 0.018) + path(X, `M ${f(hx2 + h * 0.02)} ${f(hy2 + h * 0.4)} L ${f(hx2 + h * 0.1)} ${f(hy2 + h * 0.4)} L ${f(hx2 + h * 0.08)} ${f(hy2 + h * 0.52)} L ${f(hx2 + h * 0.03)} ${f(hy2 + h * 0.52)} Z`, o.hc || '#8D99AE');
  if (held === 'stick') s += stroke(X, `M ${f(hx2)} ${f(hy2 - h * 0.1)} L ${f(hx2 + h * 0.1)} ${f(y - 1)} L ${f(hx2 + h * 0.24)} ${f(y - 1)}`, o.hc || '#E0E0E0', h * 0.02);
  if (held === 'balloon') s += line(X, hx2, hy2, hx2 + h * 0.08, hy2 - h * 0.6, '#ffffff', 0.4, 0.8) + ell(X, hx2 + h * 0.08, hy2 - h * 0.7, h * 0.08, h * 0.1, o.hc || '#E63946');
  if (held === 'mic') s += line(X, hx2, hy2, hx2 + h * 0.03, hy2 - h * 0.08, '#333333', h * 0.02) + circ(X, hx2 + h * 0.035, hy2 - h * 0.1, h * 0.025, '#333333');
  if (held === 'ball') s += circ(X, hx2 + h * 0.03, hy2 - h * 0.04, h * 0.055, o.hc || '#E85D04');
  if (held === 'book') s += rect(X, hx2 - h * 0.02, hy2 - h * 0.08, h * 0.12, h * 0.09, o.hc || '#F4E9C8');
  if (held === 'mop') s += line(X, hx2, hy2 - h * 0.15, hx2 + h * 0.1, y - h * 0.04, o.hc || '#C8A165', h * 0.018) + path(X, `M ${f(hx2 + h * 0.04)} ${f(y - h * 0.05)} L ${f(hx2 + h * 0.16)} ${f(y - h * 0.05)} L ${f(hx2 + h * 0.2)} ${f(y)} L ${f(hx2)} ${f(y)} Z`, o.hc2 || '#D9D9D9');
  if (held === 'lantern') s += glow(X, bx, by + h * 0.05, h * 0.3, o.hc || '#FFD166', 0.7) + rect(X, bx - h * 0.025, by, h * 0.05, h * 0.08, o.hc || '#FFD166');
  return o.flip ? `<g transform="translate(${f(2 * x)} 0) scale(-1 1)">${s}</g>` : s;
}
// a line of faceless figures: [x, y, h, color, pose, opts] each
const figs = (X, list) => list.map((a) => fig(X, ...a)).join('');
function crowd(X, y, c, seed = 1, n = 30, h = 20, x0 = -5, x1 = 205) {
  const r = rng(seed); let s = '';
  for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * (i / n) + r() * 4, hh = h * (0.8 + r() * 0.4); s += circ(X, x, y - hh * 0.75, hh * 0.16, c) + path(X, `M ${f(x - hh * 0.26)} ${f(y + 2)} Q ${f(x - hh * 0.26)} ${f(y - hh * 0.55)} ${f(x)} ${f(y - hh * 0.55)} Q ${f(x + hh * 0.26)} ${f(y - hh * 0.55)} ${f(x + hh * 0.26)} ${f(y + 2)} Z`, c); if (r() > 0.8) s += stroke(X, `M ${f(x + hh * 0.18)} ${f(y - hh * 0.45)} L ${f(x + hh * 0.35)} ${f(y - hh * 1.05)}`, c, hh * 0.1); }
  return s + rect(X, x0, y, x1 - x0, 300 - y, c);
}

/* ------------------------------------------------------------------ animals (side silhouettes in a 100 box, facing right) */
const ANIMALS = {
  dog: [['ellipse', 46, 54, 26, 11], ['circle', 74, 42, 9], ['path', 'M78 40 L94 46 L92 52 L78 50 Z'], ['path', 'M68 36 L72 26 L78 36 Z'], ['rect', 26, 58, 5, 22], ['rect', 36, 60, 5, 20], ['rect', 56, 60, 5, 20], ['rect', 64, 58, 5, 22], ['path', 'M22 52 Q10 44 12 32 Q16 44 24 48 Z']],
  cat: [['ellipse', 44, 60, 22, 11], ['circle', 70, 46, 9], ['path', 'M64 40 L64 30 L70 38 Z'], ['path', 'M74 38 L78 30 L78 40 Z'], ['rect', 28, 62, 4, 18], ['rect', 36, 64, 4, 16], ['rect', 52, 64, 4, 16], ['rect', 58, 62, 4, 18], ['path', 'M24 58 Q8 56 10 36 Q12 30 16 34 Q14 50 26 54 Z']],
  horse: [['ellipse', 46, 50, 28, 13], ['path', 'M66 44 L74 22 Q78 16 86 20 L94 30 L90 34 L80 30 L76 48 Z'], ['path', 'M72 20 L70 30 L66 28 Z'], ['rect', 24, 56, 5, 30], ['rect', 32, 58, 5, 28], ['rect', 58, 58, 5, 28], ['rect', 66, 56, 5, 30], ['path', 'M20 46 Q6 52 8 72 Q14 58 22 52 Z']],
  sheep: [['ellipse', 46, 52, 24, 15], ['circle', 30, 44, 9], ['circle', 44, 39, 10], ['circle', 58, 41, 9], ['circle', 64, 52, 10], ['ellipse', 76, 46, 7, 6, '#2B2B2B'], ['rect', 32, 62, 4, 18, '#2B2B2B'], ['rect', 58, 62, 4, 18, '#2B2B2B']],
  pig: [['ellipse', 46, 54, 28, 16], ['ellipse', 76, 52, 9, 8], ['rect', 82, 48, 6, 8], ['path', 'M70 40 L74 34 L78 42 Z'], ['rect', 28, 64, 6, 14], ['rect', 58, 64, 6, 14], ['path', 'M18 50 Q12 46 16 42 Q18 46 20 48 Z']],
  goat: [['ellipse', 46, 52, 24, 11], ['path', 'M66 46 L74 30 Q80 28 84 34 L86 40 L78 44 L74 52 Z'], ['path', 'M74 30 Q70 18 60 16 Q70 22 72 32 Z'], ['path', 'M82 42 L84 52 L80 44 Z'], ['rect', 28, 56, 4, 24], ['rect', 36, 58, 4, 22], ['rect', 56, 58, 4, 22], ['rect', 62, 56, 4, 24], ['path', 'M22 48 L16 40 L24 44 Z']],
  bear: [['path', 'M14 74 L16 46 Q20 30 44 30 Q60 30 68 38 L80 40 Q90 42 92 48 L88 52 L76 54 L70 74 L60 74 L58 60 L30 62 L28 74 Z'], ['circle', 72, 36, 4]],
  rat: [['ellipse', 50, 60, 18, 9], ['path', 'M64 56 L82 60 L66 66 Z'], ['circle', 62, 52, 4], ['path', 'M32 62 Q14 66 6 58 Q16 62 32 58 Z']],
  bird: [['path', 'M10 50 Q30 30 48 48 Q52 44 56 48 Q72 30 90 50 Q72 40 56 54 Q52 52 48 54 Q30 40 10 50 Z']],
  heron: [['path', 'M10 52 Q34 30 48 46 L70 44 Q80 40 90 42 L98 40 L92 46 L74 50 L60 56 Q46 60 36 56 Q24 60 10 52 Z'], ['path', 'M36 50 Q30 70 14 76 Q36 74 48 54 Z'], ['rect', 24, 54, 30, 1.5]],
  fish: [['path', 'M20 50 Q44 28 74 44 Q82 48 84 50 Q82 52 74 56 Q44 72 20 50 Z'], ['path', 'M24 50 L6 36 L10 50 L6 64 Z'], ['circle', 72, 48, 2.5, '#1B1B1B']],
  fin: [['path', 'M30 80 Q44 40 64 24 Q60 50 76 80 Z']],
  shark: [['path', 'M4 54 Q30 38 70 44 Q88 46 98 54 Q86 60 70 60 Q40 66 18 58 L4 66 L8 54 L2 44 Z'], ['path', 'M46 44 L56 24 L62 44 Z'], ['path', 'M52 58 L58 70 L62 58 Z']],
  whale: [['path', 'M6 56 Q20 34 56 38 Q86 40 94 54 Q86 66 50 64 Q30 64 18 58 L4 70 L8 56 L0 48 Z']],
  penguin: [['ellipse', 50, 56, 16, 26], ['circle', 50, 28, 11], ['path', 'M60 26 L70 30 L60 32 Z', '#F2A541'], ['ellipse', 54, 60, 9, 18, '#ffffff'], ['path', 'M36 50 L28 70 L38 62 Z'], ['rect', 42, 80, 7, 4, '#F2A541'], ['rect', 52, 80, 7, 4, '#F2A541']],
  owl: [['ellipse', 50, 58, 20, 24], ['path', 'M32 40 L36 26 L44 36 L56 36 L64 26 L68 40 Z'], ['circle', 42, 44, 6, '#F2C14E'], ['circle', 58, 44, 6, '#F2C14E'], ['circle', 42, 44, 2.5, '#1B1B1B'], ['circle', 58, 44, 2.5, '#1B1B1B']],
  dino: [['path', 'M2 56 Q24 50 40 46 Q52 30 64 30 L80 26 Q94 24 96 32 L94 38 L80 40 L72 42 Q70 52 66 58 L72 74 L66 76 L60 62 L50 64 L54 82 L46 84 L40 64 Q20 64 2 56 Z'], ['path', 'M66 46 L74 50 L70 54 Z'], ['circle', 84, 30, 1.5, '#ffffff']],
  rhino: [['path', 'M8 50 Q12 32 40 32 Q64 30 74 40 L86 42 L92 30 L94 44 Q98 50 92 56 L80 58 L74 60 L72 76 L64 76 L62 62 L30 62 L28 76 L20 76 L18 60 Q8 58 8 50 Z'], ['path', 'M80 36 L82 28 L86 38 Z']],
  lion: [['ellipse', 44, 54, 26, 11], ['circle', 72, 42, 14], ['circle', 78, 44, 8, '#000000'], ['rect', 24, 58, 5, 22], ['rect', 32, 60, 5, 20], ['rect', 56, 60, 5, 20], ['rect', 62, 58, 5, 22], ['path', 'M18 50 Q6 60 8 66 Q12 58 20 54 Z']],
  bat: [['path', 'M50 46 Q44 38 34 40 Q24 34 8 40 Q16 44 18 52 Q26 46 34 52 Q40 48 46 54 Q48 52 50 56 Q52 52 54 54 Q60 48 66 52 Q74 46 82 52 Q84 44 92 40 Q76 34 66 40 Q56 38 50 46 Z'], ['path', 'M46 42 L47 36 L49 42 Z'], ['path', 'M51 42 L53 36 L54 42 Z']],
  bee: [['ellipse', 50, 54, 18, 12, '#F2C14E'], ['rect', 44, 42, 4, 24, '#1B1B1B'], ['rect', 54, 42, 4, 24, '#1B1B1B'], ['ellipse', 44, 36, 10, 7, '#ffffff', -20, 0.8], ['ellipse', 56, 34, 10, 7, '#ffffff', 20, 0.8], ['circle', 68, 52, 6, '#1B1B1B']],
  butterfly: [['path', 'M50 50 Q36 20 18 30 Q14 44 34 52 Q16 60 24 74 Q40 74 50 56 Q60 74 76 74 Q84 60 66 52 Q86 44 82 30 Q64 20 50 50 Z'], ['rect', 49, 38, 2, 30, '#1B1B1B']],
  deer: [['ellipse', 46, 50, 24, 10], ['path', 'M64 46 L72 28 Q78 24 84 28 L88 34 L80 36 L72 50 Z'], ['path', 'M74 26 L70 12 M72 18 L64 14 M78 26 L84 12 M82 18 L90 16', 'none'], ['rect', 28, 54, 3.5, 28], ['rect', 34, 56, 3.5, 26], ['rect', 56, 56, 3.5, 26], ['rect', 62, 54, 3.5, 28]],
  ant: [['ellipse', 26, 54, 14, 10], ['ellipse', 50, 52, 9, 7], ['circle', 68, 46, 9], ['path', 'M74 40 Q84 26 94 30 M70 38 Q76 24 86 22 M34 60 L26 76 M46 58 L46 78 M54 58 L64 76 M40 48 L30 36 M50 46 L54 34', 'none']],
  crab: [['ellipse', 50, 56, 24, 14], ['circle', 22, 40, 8], ['circle', 78, 40, 8], ['path', 'M30 60 L14 74 M36 64 L26 80 M70 60 L86 74 M64 64 L74 80 M30 50 L22 46 M70 50 L78 46', 'none']],
  octopus: [['ellipse', 50, 38, 20, 18], ...[20, 32, 44, 56, 68, 80].map((x, i) => ['path', `M${44 + i * 2} 50 Q${x} 64 ${x + (i % 2 ? 6 : -6)} 86`, 'none'])],
  turtle: [['path', 'M18 60 Q24 34 50 34 Q76 34 82 60 Z'], ['ellipse', 88, 56, 8, 6], ['rect', 24, 58, 8, 10], ['rect', 66, 58, 8, 10]],
  cow: [['rect', 24, 40, 50, 24, null, 8], ['path', 'M72 40 L88 38 Q94 40 94 48 L90 56 L76 56 Z'], ['rect', 28, 62, 5, 18], ['rect', 38, 62, 5, 18], ['rect', 60, 62, 5, 18], ['rect', 68, 62, 5, 18], ['path', 'M84 38 L90 30 L88 40 Z']],
};
function an(X, x, y, s, c, kind = 'dog', flip = false, rot = 0) {
  const parts = ANIMALS[kind] || ANIMALS.dog;
  const L = parts.map((p) => {
    const q = p.slice(); const k = q[0];
    if (k === 'path' && q[2] === 'none') return ['stroke', q[1], c, 3];
    const colIdx = { ellipse: 5, circle: 4, rect: 5, path: 2 }[k];
    if (q[colIdx] == null) q[colIdx] = c;
    return q;
  });
  return g(X, place(x, y - s * 0.32, s, rot, flip), L);
}
function flock(X, x, y, n, s, c, seed = 1, v = false) {
  const r = rng(seed); let out = '';
  for (let i = 0; i < n; i++) { const dx = v ? (i % 2 ? 1 : -1) * Math.ceil(i / 2) * s * 0.9 : (r() - 0.5) * s * 8, dy = v ? Math.ceil(i / 2) * s * 0.5 : (r() - 0.5) * s * 4; out += an(X, x + dx, y + dy, s * (v ? 1 : 0.7 + r() * 0.5), c, 'bird'); }
  return out;
}

/* ------------------------------------------------------------------ props (each in a 100 box) */
const OBJ = {
  balloon: (c) => [['ellipse', 50, 40, 22, 28, c], ['path', 'M46 67 L54 67 L50 72 Z', c], ['stroke', 'M50 72 Q44 84 52 98', '#ffffff', 1]],
  guitar: (c, c2) => [['stroke', 'M46 56 L74 8', c2 || '#5A3E2B', 6], ['rect', 68, 0, 12, 12, c2 || '#5A3E2B', 2, 0, 30], ['ellipse', 36, 74, 22, 19, c, -30], ['ellipse', 48, 56, 15, 13, c, -30], ['circle', 42, 64, 5, '#1B1B1B']],
  piano: (c, c2) => [['rect', 4, 30, 92, 40, c2 || '#ffffff'], ...Array.from({ length: 13 }, (_, i) => ['rect', 4 + i * 7.1, 30, 0.8, 40, '#1B1B1B']), ...[0, 1, 3, 4, 5, 7, 8, 10, 11].map((i) => ['rect', 8.5 + i * 7.1, 30, 4, 24, c || '#1B1B1B'])],
  mic: (c, c2) => [['stroke', 'M50 48 L50 92 M36 92 L64 92', c2 || '#888888', 3], ['rect', 42, 20, 16, 30, c, 8], ['rect', 42, 34, 16, 2, '#000000']],
  book: (c, c2) => [['path', 'M50 28 Q30 20 8 26 L8 76 Q30 70 50 78 Z', c2 || '#F4E9C8'], ['path', 'M50 28 Q70 20 92 26 L92 76 Q70 70 50 78 Z', lt(c2 || '#F4E9C8', 0.2)], ['path', 'M6 30 L6 80 Q30 74 50 82 Q70 74 94 80 L94 30 L92 76 Q70 70 50 78 Q30 70 8 76 Z', c], ...[36, 44, 52, 60].map((y) => ['stroke', `M14 ${y} Q30 ${y - 4} 44 ${y + 2}`, '#00000033', 1.2]), ...[36, 44, 52, 60].map((y) => ['stroke', `M56 ${y + 2} Q70 ${y - 4} 86 ${y}`, '#00000033', 1.2])],
  letter: (c, c2) => [['rect', 14, 30, 72, 44, c], ['stroke', 'M14 30 L50 56 L86 30', dk(c, 0.25), 2], ['circle', 50, 56, 5, c2 || '#C0392B']],
  ticket: (c, c2) => [['path', 'M8 34 L92 34 L92 46 Q86 50 92 54 L92 66 L8 66 L8 54 Q14 50 8 46 Z', c], ['rect', 70, 34, 1.5, 32, c2 || '#00000055'], ['rect', 18, 44, 40, 4, c2 || '#00000055'], ['rect', 18, 52, 30, 3, c2 || '#00000055']],
  clock: (c, c2) => [['circle', 50, 50, 44, c2 || '#1B1B1B'], ['circle', 50, 50, 38, c], ...Array.from({ length: 12 }, (_, i) => ['rect', 49, 14, 2, 6, c2 || '#1B1B1B', 0, 0, i * 30, 50, 50]), ['stroke', 'M50 50 L50 24 M50 50 L66 58', c2 || '#1B1B1B', 3.5], ['circle', 50, 50, 3, c2 || '#1B1B1B']],
  alarm: (c, c2) => [['circle', 50, 56, 32, c], ['circle', 50, 56, 25, c2 || '#F4E9C8'], ['circle', 26, 24, 10, c], ['circle', 74, 24, 10, c], ['stroke', 'M50 56 L50 40 M50 56 L62 62', c, 3], ['stroke', 'M30 84 L24 94 M70 84 L76 94', c, 4]],
  key: (c) => [['circle', 24, 50, 16, c], ['circle', 24, 50, 7, '#00000088'], ['rect', 38, 46, 56, 8, c], ['rect', 80, 54, 6, 12, c], ['rect', 68, 54, 6, 8, c]],
  crown: (c) => [['path', 'M12 74 L8 30 L30 50 L50 20 L70 50 L92 30 L88 74 Z', c], ['rect', 12, 74, 76, 8, c], ['circle', 50, 60, 5, '#C0392B']],
  sword: (c, c2) => [['path', 'M48 4 L52 4 L54 70 L46 70 Z', c], ['rect', 30, 70, 40, 5, c2 || '#F2C14E'], ['rect', 47, 75, 6, 16, c2 || '#5A3E2B'], ['circle', 50, 94, 4, c2 || '#F2C14E']],
  helmet: (c) => [['path', 'M12 66 Q12 24 50 24 Q88 24 88 66 Z', c], ['rect', 6, 64, 88, 8, c, 4], ['stroke', 'M22 54 Q50 46 78 54', dk(c, 0.25), 2]],
  football: (c, c2) => [['ellipse', 50, 50, 42, 24, c, -25], ['stroke', 'M34 58 L66 42', c2 || '#ffffff', 2.5], ...[38, 46, 54, 62].map((x, i) => ['stroke', `M${x - 4} ${44 + i * -1.6 + 12 - 8} l6 4`, c2 || '#ffffff', 2])],
  basketball: (c, c2) => [['circle', 50, 50, 40, c], ['stroke', 'M10 50 L90 50 M50 10 L50 90 M22 22 Q40 50 22 78 M78 22 Q60 50 78 78', c2 || '#1B1B1B', 2.5]],
  baseball: (c, c2) => [['circle', 50, 50, 40, c || '#F4F4F4'], ['stroke', 'M26 20 Q40 50 26 80 M74 20 Q60 50 74 80', c2 || '#C0392B', 2.5]],
  gloves: (c) => [['path', 'M14 40 Q14 20 34 20 Q50 20 50 40 L48 66 L20 66 Z', c], ['rect', 20, 66, 28, 14, lt(c, 0.6), 2], ['path', 'M52 44 Q52 24 72 24 Q88 24 88 44 L86 70 L58 70 Z', dk(c, 0.15)], ['rect', 58, 70, 28, 14, lt(c, 0.6), 2]],
  trophy: (c) => [['path', 'M26 14 L74 14 Q74 52 50 58 Q26 52 26 14 Z', c], ['stroke', 'M26 22 Q8 24 14 38 Q20 46 30 44 M74 22 Q92 24 86 38 Q80 46 70 44', c, 5], ['rect', 45, 56, 10, 20, c], ['rect', 30, 76, 40, 10, c, 2]],
  coin: (c, c2) => [['circle', 50, 50, 42, dk(c, 0.2)], ['circle', 50, 50, 36, c], ['circle', 50, 50, 28, 'none'], ['stroke', 'M50 30 L50 70 M40 38 Q50 30 60 40 Q60 50 50 50 Q40 50 40 60 Q50 70 60 62', c2 || dk(c, 0.3), 3]],
  card: (c, c2) => [['rect', 22, 10, 56, 80, c || '#ffffff', 5], ['path', 'M50 36 L62 50 L50 64 L38 50 Z', c2 || '#C0392B'], ['rect', 28, 16, 6, 8, c2 || '#C0392B'], ['rect', 66, 76, 6, 8, c2 || '#C0392B']],
  pill: (c, c2) => [['rect', 30, 10, 40, 80, c, 20], ['rect', 30, 50, 40, 40, c2 || '#ffffff', 0], ['rect', 30, 70, 40, 20, c2 || '#ffffff', 20]],
  lantern: (c, c2) => [['stroke', 'M38 14 Q50 2 62 14', c2 || '#333333', 3], ['rect', 34, 14, 32, 8, c2 || '#333333'], ['rect', 30, 22, 40, 50, c, 4], ['rect', 34, 72, 32, 8, c2 || '#333333']],
  candle: (c, c2) => [['rect', 40, 40, 20, 50, c], ['path', 'M50 14 Q60 28 50 38 Q40 28 50 14 Z', c2 || '#FFB703'], ['rect', 49, 36, 2, 5, '#333333']],
  umbrella: (c, c2) => [['path', 'M6 50 Q50 0 94 50 Q82 44 72 50 Q62 44 50 50 Q38 44 28 50 Q18 44 6 50 Z', c], ['stroke', 'M50 48 L50 86 Q50 94 42 92', c2 || '#333333', 3]],
  tophat: (c, c2) => [['ellipse', 50, 80, 44, 8, c], ['rect', 26, 20, 48, 60, c, 3], ['rect', 26, 64, 48, 8, c2 || '#C0392B']],
  glasses: (c) => [['circle', 30, 52, 16, c], ['circle', 70, 52, 16, c], ['rect', 44, 48, 12, 4, c], ['stroke', 'M14 50 L4 44 M86 50 L96 44', c, 3]],
  camera: (c, c2) => [['rect', 8, 30, 84, 52, c, 6], ['rect', 28, 20, 24, 12, c, 3], ['circle', 50, 56, 20, c2 || '#333333'], ['circle', 50, 56, 12, lt(c2 || '#333333', 0.3)], ['rect', 74, 36, 12, 6, '#F2C14E']],
  radio: (c, c2) => [['rect', 8, 34, 84, 52, c, 6], ['circle', 32, 62, 16, c2 || '#333333'], ['rect', 56, 46, 28, 10, c2 || '#F4E9C8'], ['circle', 64, 72, 5, c2 || '#333333'], ['circle', 78, 72, 5, c2 || '#333333'], ['stroke', 'M70 34 L84 10', c2 || '#333333', 2.5]],
  tv: (c, c2) => [['rect', 8, 20, 84, 62, c, 8], ['rect', 16, 28, 56, 46, c2 || '#9AD1FF', 6], ['circle', 82, 40, 4, '#333333'], ['circle', 82, 54, 4, '#333333'], ['stroke', 'M38 20 L28 4 M56 20 L66 4', c, 2.5], ['rect', 20, 82, 8, 8, c], ['rect', 72, 82, 8, 8, c]],
  phone: (c) => [['path', 'M14 44 Q14 26 50 26 Q86 26 86 44 L74 48 L66 40 L34 40 L26 48 Z', c], ['path', 'M30 52 L70 52 L80 84 L20 84 Z', c], ['circle', 50, 68, 9, lt(c, 0.5)]],
  typewriter: (c, c2) => [['rect', 10, 50, 80, 30, c, 6], ['rect', 20, 20, 60, 30, c2 || '#F4E9C8'], ['rect', 14, 46, 72, 6, dk(c, 0.3)], ...Array.from({ length: 8 }, (_, i) => ['circle', 20 + i * 8.5, 64, 3, lt(c, 0.5)])],
  map: (c, c2) => [['path', 'M8 20 L34 28 L66 18 L92 26 L92 84 L66 76 L34 86 L8 78 Z', c], ['stroke', 'M34 28 L34 86 M66 18 L66 76', dk(c, 0.15), 1.2], ['stroke', 'M18 66 Q30 50 44 58 Q56 66 64 48', c2 || '#C0392B', 2.5], ['stroke', 'M68 38 L78 48 M78 38 L68 48', c2 || '#C0392B', 3]],
  compass: (c, c2) => [['circle', 50, 50, 40, c], ['circle', 50, 50, 32, c2 || '#F4E9C8'], ['path', 'M50 20 L56 50 L50 80 L44 50 Z', '#C0392B'], ['path', 'M50 50 L56 50 L50 80 L44 50 Z', '#333333']],
  rose: (c, c2) => [['stroke', 'M50 46 Q46 70 52 96', c2 || '#2D6A4F', 3], ['path', 'M52 74 Q66 64 70 70 Q62 80 52 78 Z', c2 || '#2D6A4F'], ['circle', 50, 34, 16, c], ['path', 'M38 30 Q50 18 62 30 Q56 24 50 28 Q44 24 38 30 Z', dk(c, 0.25)], ['stroke', 'M42 40 Q50 46 58 40', dk(c, 0.3), 1.5]],
  snowflake: (c) => [['stroke', 'M50 6 L50 94 M12 28 L88 72 M12 72 L88 28 M42 14 L50 22 L58 14 M42 86 L50 78 L58 86 M16 38 L26 34 L22 24 M84 62 L74 66 L78 76 M16 62 L26 66 L22 76 M84 38 L74 34 L78 24', c, 4]],
  flame: (c, c2) => [['path', 'M50 6 Q80 36 74 62 Q70 90 50 92 Q26 90 24 64 Q22 44 40 30 Q40 46 50 50 Q44 28 50 6 Z', c], ['path', 'M50 50 Q66 62 62 76 Q58 88 50 88 Q40 88 38 76 Q38 64 50 50 Z', c2 || '#FFE9A8']],
  bolt: (c) => [['path', 'M58 4 L20 56 L46 56 L38 96 L80 40 L54 40 Z', c]],
  web: (c) => [['stroke', 'M50 50 L50 0 M50 50 L100 50 M50 50 L0 50 M50 50 L50 100 M50 50 L86 14 M50 50 L14 86 M50 50 L14 14 M50 50 L86 86', c, 1], ...[12, 24, 36, 48].map((r) => ['stroke', `M50 ${50 - r} L${50 + r * 0.7} ${50 - r * 0.7} L${50 + r} 50 L${50 + r * 0.7} ${50 + r * 0.7} L50 ${50 + r} L${50 - r * 0.7} ${50 + r * 0.7} L${50 - r} 50 L${50 - r * 0.7} ${50 - r * 0.7} Z`, c, 0.8])],
  tornado: (c) => [['path', 'M6 8 Q50 0 94 8 Q80 22 74 30 Q62 44 60 56 Q56 70 52 80 Q50 92 56 96 Q44 94 46 82 Q44 70 38 58 Q26 44 18 30 Q10 18 6 8 Z', c], ...[16, 30, 44, 58, 72].map((y, i) => ['stroke', `M${10 + i * 7} ${y} Q50 ${y + 6} ${90 - i * 7} ${y - 2}`, dk(c, 0.2), 2])],
  planet: (c, c2) => [['circle', 50, 50, 26, c], ['ellipse', 50, 52, 46, 10, 'none'], ['path', 'M4 52 Q50 74 96 52 Q50 66 4 52 Z', c2 || lt(c, 0.4)], ['path', 'M4 52 Q50 30 96 52 Q50 40 4 52 Z', c2 || lt(c, 0.4), 0, 0.5]],
  satellite: (c, c2) => [['rect', 40, 40, 20, 20, c, 2], ['rect', 4, 44, 32, 12, c2 || '#2E86AB'], ['rect', 64, 44, 32, 12, c2 || '#2E86AB'], ['stroke', 'M50 40 L50 26 M44 22 L56 30', c, 2]],
  ring: (c, c2) => [['circle', 50, 64, 24, 'none'], ['stroke', 'M50 88 A24 24 0 1 1 50.1 88', c, 6], ['path', 'M40 38 L50 24 L60 38 L50 46 Z', c2 || '#BDE0FE']],
  briefcase: (c, c2) => [['rect', 10, 34, 80, 52, c, 5], ['path', 'M38 34 L38 24 Q38 20 42 20 L58 20 Q62 20 62 24 L62 34 L58 34 L58 25 L42 25 L42 34 Z', c], ['rect', 10, 52, 80, 3, dk(c, 0.3)], ['rect', 44, 48, 12, 10, c2 || '#F2C14E', 2]],
  pancakes: (c, c2) => [['ellipse', 50, 84, 46, 8, '#E6E6E6'], ...[0, 1, 2, 3, 4, 5].map((i) => ['rect', 12 + i % 2, 72 - i * 9, 76, 10, i % 2 ? c : dk(c, 0.1), 5]), ['rect', 40, 20, 20, 10, c2 || '#F2E27D', 2], ['path', 'M24 30 Q50 20 76 30 L70 40 Q50 34 30 40 Z', '#B5651D', 0, 0.8]],
  cake: (c, c2) => [['rect', 14, 50, 72, 36, c, 4], ['path', 'M14 56 Q24 64 32 56 Q42 64 50 56 Q58 64 68 56 Q78 64 86 56 L86 50 L14 50 Z', c2 || '#ffffff'], ['rect', 30, 30, 4, 20, '#F2C14E'], ['rect', 48, 30, 4, 20, '#4ECDC4'], ['rect', 66, 30, 4, 20, '#F2C14E'], ['path', 'M32 20 Q36 26 32 30 Q28 26 32 20 Z', '#FF9F1C'], ['path', 'M50 20 Q54 26 50 30 Q46 26 50 20 Z', '#FF9F1C'], ['path', 'M68 20 Q72 26 68 30 Q64 26 68 20 Z', '#FF9F1C']],
  pin: (c, c2) => [['path', 'M50 6 Q62 6 62 20 Q62 30 58 36 Q70 60 66 86 Q62 96 50 96 Q38 96 34 86 Q30 60 42 36 Q38 30 38 20 Q38 6 50 6 Z', c], ['rect', 40, 32, 20, 4, c2 || '#C0392B'], ['rect', 40, 40, 20, 4, c2 || '#C0392B']],
  dice: (c, c2) => [['rect', 14, 14, 72, 72, c, 12], ...[[34, 34], [66, 66], [50, 50], [66, 34], [34, 66]].map(([x, y]) => ['circle', x, y, 6, c2 || '#1B1B1B'])],
  controller: (c, c2) => [['path', 'M20 36 Q50 30 80 36 Q96 40 96 60 Q96 78 84 78 Q74 78 68 66 L32 66 Q26 78 16 78 Q4 78 4 60 Q4 40 20 36 Z', c], ['rect', 20, 48, 16, 5, c2 || '#333333'], ['rect', 25.5, 42.5, 5, 16, c2 || '#333333'], ['circle', 70, 46, 4, '#E63946'], ['circle', 78, 54, 4, '#2E86AB']],
  scales: (c) => [['rect', 48, 14, 4, 74, c], ['rect', 28, 86, 44, 6, c, 2], ['rect', 14, 20, 72, 3, c], ['stroke', 'M18 22 L8 54 M18 22 L28 54 M82 22 L72 54 M82 22 L92 54', c, 1.2], ['path', 'M4 54 Q18 64 32 54 Z', c], ['path', 'M68 54 Q82 64 96 54 Z', c], ['circle', 50, 12, 5, c]],
  feather: (c) => [['path', 'M80 8 Q40 20 24 70 L20 92 L26 74 Q66 60 80 8 Z', c], ['stroke', 'M78 12 Q44 40 22 90', dk(c, 0.2), 1.2]],
  potato: (c) => [['path', 'M20 50 Q18 24 48 22 Q80 20 84 46 Q88 74 56 80 Q22 82 20 50 Z', c], ['circle', 40, 40, 2, dk(c, 0.3)], ['circle', 62, 56, 2, dk(c, 0.3)], ['circle', 48, 64, 1.5, dk(c, 0.3)]],
  corn: (c, c2) => [['ellipse', 50, 48, 14, 36, c], ...Array.from({ length: 6 }, (_, i) => ['rect', 38, 20 + i * 9, 24, 1, dk(c, 0.2)]), ['path', 'M36 60 Q30 90 50 96 Q38 70 46 58 Z', c2 || '#6A994E'], ['path', 'M64 60 Q70 90 50 96 Q62 70 54 58 Z', c2 || '#6A994E']],
  egg: (c) => [['path', 'M50 10 Q78 10 80 56 Q80 90 50 90 Q20 90 20 56 Q22 10 50 10 Z', c]],
  pumpkin: (c, c2) => [['ellipse', 30, 56, 20, 28, c], ['ellipse', 70, 56, 20, 28, c], ['ellipse', 50, 56, 22, 30, lt(c, 0.1)], ['rect', 46, 18, 8, 12, c2 || '#2D6A4F', 2]],
  bell: (c) => [['path', 'M50 12 Q74 14 74 48 L82 74 L18 74 L26 48 Q26 14 50 12 Z', c], ['circle', 50, 80, 7, c], ['rect', 46, 4, 8, 8, c]],
  binoculars: (c, c2) => [['circle', 28, 58, 22, c], ['circle', 72, 58, 22, c], ['rect', 40, 36, 20, 24, c], ['circle', 28, 58, 14, c2 || '#F2A541'], ['circle', 72, 58, 14, c2 || '#F2A541']],
  hourglass: (c, c2) => [['rect', 20, 6, 60, 8, c], ['rect', 20, 86, 60, 8, c], ['path', 'M26 14 L74 14 Q74 40 54 50 Q74 60 74 86 L26 86 Q26 60 46 50 Q26 40 26 14 Z', c2 || '#BDE0FE'], ['path', 'M36 86 Q50 66 64 86 Z', c], ['path', 'M34 24 L66 24 Q60 38 50 44 Q40 38 34 24 Z', c]],
  chalkboard: (c, c2) => [['rect', 4, 14, 92, 64, c2 || '#5A3E2B'], ['rect', 8, 18, 84, 56, c], ...['M14 28 L40 28', 'M14 36 Q24 30 32 38 T50 36', 'M56 28 L86 28 M60 36 L82 36', 'M14 50 L30 50 M34 46 L34 54 M38 50 L60 50', 'M14 62 Q30 56 44 64 L62 60 L80 66'].map((d) => ['stroke', d, '#F4F4F4', 1.4])],
  fortune: (c) => [['path', 'M10 60 Q20 20 50 30 Q80 20 90 60 Q70 52 50 74 Q30 52 10 60 Z', c], ['rect', 46, 56, 30, 8, '#ffffff', 1, 0, -12]],
  boot: (c, c2) => [['path', 'M30 14 L56 14 L58 62 L88 68 Q94 70 94 80 L94 86 L26 86 Z', c], ['rect', 26, 82, 68, 6, dk(c, 0.3)], ['path', 'M44 14 Q40 0 30 2 Q44 6 44 14 Z', c2 || '#6A994E'], ['path', 'M44 12 Q54 -2 62 4 Q50 6 46 14 Z', c2 || '#6A994E']],
  plant: (c, c2) => [['path', 'M34 60 L66 60 L62 92 L38 92 Z', c2 || '#C8553D'], ['stroke', 'M50 60 L50 30', c, 3], ['path', 'M50 40 Q34 24 24 34 Q36 46 50 40 Z', c], ['path', 'M50 32 Q62 14 76 22 Q66 36 50 32 Z', c]],
  box: (c, c2) => [['path', 'M10 34 L50 20 L90 34 L50 48 Z', lt(c, 0.15)], ['path', 'M10 34 L50 48 L50 92 L10 78 Z', c], ['path', 'M90 34 L50 48 L50 92 L90 78 Z', dk(c, 0.15)], ['path', 'M30 27 L70 41 L70 50 L30 36 Z', c2 || '#E8D8B0', 0, 0.8]],
  gear: (c) => [...Array.from({ length: 8 }, (_, i) => ['rect', 44, 4, 12, 18, c, 2, 0, i * 45, 50, 50]), ['circle', 50, 50, 32, c], ['circle', 50, 50, 12, '#00000066']],
  disco: (c) => [['stroke', 'M50 0 L50 12', '#888888', 2], ['circle', 50, 52, 40, c], ...Array.from({ length: 7 }, (_, i) => ['rect', 12, 22 + i * 9, 76, 0.8, '#ffffff', 0, 0.5]), ...Array.from({ length: 7 }, (_, i) => ['rect', 22 + i * 9, 14, 0.8, 76, '#ffffff', 0, 0.5])],
  top: (c, c2) => [['path', 'M50 96 L20 50 Q20 36 50 34 Q80 36 80 50 Z', c], ['rect', 46, 12, 8, 24, c2 || dk(c, 0.3), 2], ['ellipse', 50, 46, 30, 6, lt(c, 0.2)]],
  cassette: (c, c2) => [['rect', 6, 22, 88, 58, c, 5], ['rect', 16, 30, 68, 28, c2 || '#F4E9C8', 3], ['circle', 34, 46, 7, '#333333'], ['circle', 66, 46, 7, '#333333'], ['path', 'M24 80 L30 66 L70 66 L76 80 Z', dk(c, 0.2)]],
  shovel: (c, c2) => [['rect', 47, 6, 6, 60, c2 || '#8B5E34'], ['rect', 38, 4, 24, 6, c2 || '#8B5E34', 2], ['path', 'M34 64 L66 64 L62 92 Q50 98 38 92 Z', c]],
  tune: (c) => [['ellipse', 38, 76, 15, 10, c, -20], ['rect', 48, 16, 6, 62, c], ['path', 'M54 16 Q76 24 78 46 Q70 36 54 34 Z', c]],
  note: (c) => [['rect', 18, 18, 64, 64, c, 2], ['stroke', 'M28 36 L70 36 M28 48 L62 48 M28 60 L54 60', '#00000066', 2]],
  fridge: (c, c2) => [['rect', 20, 4, 60, 92, c, 6], ['rect', 20, 34, 60, 2, dk(c, 0.2)], ['rect', 70, 14, 3, 14, dk(c, 0.3)], ['rect', 70, 44, 3, 20, dk(c, 0.3)], ['rect', 34, 46, 14, 14, c2 || '#F2E27D', 0, 0, -6]],
  chip: (c, c2) => [['circle', 50, 50, 40, c], ['circle', 50, 50, 28, c2 || '#ffffff'], ['circle', 50, 50, 22, c], ...Array.from({ length: 6 }, (_, i) => ['rect', 46, 10, 8, 10, c2 || '#ffffff', 0, 0, i * 60, 50, 50])],
  bottle: (c) => [['path', 'M42 6 L58 6 L58 28 Q72 36 72 52 L72 92 L28 92 L28 52 Q28 36 42 28 Z', c]],
  paper: (c, c2) => [['rect', 10, 10, 80, 80, c], ['rect', 16, 16, 68, 14, c2 || '#333333'], ...[38, 46, 54, 62, 70, 78].map((y) => ['rect', 16, y, 32, 3, '#00000055']), ['rect', 52, 38, 32, 26, '#00000033']],
  popcorn: (c, c2) => [['path', 'M24 40 L76 40 L68 96 L32 96 Z', c2 || '#C0392B'], ...[30, 40, 50, 60, 70].map((x, i) => ['path', `M${x - 2} 40 L${x + 4} 40 L${x + 2.5} 96 L${x + 0.5} 96 Z`, '#ffffff']), ...[[30, 34], [42, 28], [56, 30], [68, 34], [36, 22], [50, 18], [62, 22]].map(([x, y]) => ['circle', x, y, 8, c || '#FFF3C4'])],
  medal: (c, c2) => [['path', 'M34 4 L50 40 L66 4 L56 4 L50 20 L44 4 Z', c2 || '#E63946'], ['circle', 50, 62, 26, c], ['circle', 50, 62, 18, dk(c, 0.15)]],
  helmet2: (c) => [['path', 'M14 60 Q12 20 50 18 Q88 20 86 60 Q70 66 50 64 Q30 66 14 60 Z', c], ['path', 'M60 46 Q76 42 84 52 L80 60 Q70 54 60 56 Z', '#1B2A41']],
  hammer: (c, c2) => [['rect', 46, 30, 8, 64, c2 || '#8B5E34', 2], ['path', 'M20 14 L80 14 L80 34 L20 34 Q12 28 20 14 Z', c]],
  eggnest: (c) => [['ellipse', 50, 70, 40, 14, '#6B4F2A'], ['ellipse', 38, 58, 12, 16, c], ['ellipse', 56, 56, 12, 16, c], ['ellipse', 68, 62, 11, 14, c]],
  chandelier: (c) => [['stroke', 'M50 0 L50 30 M20 50 Q50 70 80 50 M20 50 L20 40 M50 60 L50 48 M80 50 L80 40', c, 2.5], ...[[20, 34], [50, 42], [80, 34]].map(([x, y]) => ['path', `M${x} ${y - 10} Q${x + 5} ${y - 4} ${x} ${y} Q${x - 5} ${y - 4} ${x} ${y - 10} Z`, '#FFD166'])],
};
function ob(X, x, y, s, c, kind, rot = 0, c2 = null, flip = false) {
  const fn = OBJ[kind]; if (!fn) return '';
  return g(X, place(x, y, s, rot, flip), fn(c, c2));
}
function balloons(X, x, y, n, r, cols, seed = 1, sx = null, sy = null) {
  const R = rng(seed); let s = '', b = '';
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, d = Math.sqrt(R()) * r * 2.6, bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d * 0.8;
    if (sx != null) s += line(X, bx, by + r, sx, sy, '#ffffff', 0.25, 0.6);
    b += ell(X, bx, by, r * 0.8, r, cols[i % cols.length]) + ell(X, bx - r * 0.3, by - r * 0.35, r * 0.18, r * 0.28, '#ffffff', 0, 0.35);
  }
  return s + b;
}

/* ------------------------------------------------------------------ the sheet */
const K = {
  rect, circ, ell, poly, path, line, stroke, dash, glow, g, ring, circle: circ, ellipse: ell,
  sky, sun, moon, stars, rays, beam, cloud, clouds, rain, snow, bands, aurora, fog, lightning, bits,
  hills, mtn, mesa, peaks, dunes, sea, wave, ground, road, rails, rows, tree, trees, palm, grass, flowers, rocks, island, iceberg, cliff, volcano, waterfall,
  skyline, house, cabin, barn, church, castle, tower, clocktower, lighthouse, dome, temple, arena, eiffel, pagoda, watertower, tent, skyscraper, stadium, hoop, boxring, bridge, archbridge, gate, fence, bench, lamp, sign, window: windowf, door, shelves, lockers, table, curtains, spot,
  car, train, plane, jet, prop, heli, ship, galleon, sailboat, boat, bike, moto, rocket, ufo, sled, dozer, carpet,
  fig, figs, crowd, an, flock, ob, balloons,
};
export const KINDS = Object.keys(K);
export const OB_KINDS = Object.keys(OBJ), AN_KINDS = Object.keys(ANIMALS);
export function draw(X, layers) {
  let s = '';
  for (const L of layers || []) {
    if (!Array.isArray(L) || !L.length) continue;
    const [k, ...a] = L;
    if (k === 'g') { s += g(X, a[0], a[1]); continue; }
    const fn = K[k];
    if (!fn) throw new Error('unknown poster layer ' + k);
    s += fn(X, ...a);
  }
  return s;
}
let count = 0;
// the whole poster: the layers, then paper grain and a soft vignette so every poster reads as printed
export function drawPoster(spec, id = 'p' + (count++).toString(36)) {
  const X = { id, n: 0, defs: [], uid(p) { return `${this.id}${p}${this.n++}`; } };
  const body = draw(X, spec.L);
  const vg = X.uid('v'), gr = X.uid('n');
  X.defs.push(`<radialGradient id="${vg}" cx=".5" cy=".45" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${spec.vig ?? 0.35}"/></radialGradient>`);
  X.defs.push(`<filter id="${gr}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .22 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>`);
  const ink = spec.ink || '#ffffff';
  let type = '';
  if (spec.line !== undefined) {
    const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const t = String(spec.line).toUpperCase(), fs = t.length > 30 ? 9.5 : t.length > 22 ? 10.5 : 12, est = t.length * (fs * 0.55 + 1.4);
    let fade = '';
    if (spec.fade) { const fid = X.uid('f'); X.defs.push(`<linearGradient id="${fid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${spec.fade}" stop-opacity="0"/><stop offset=".45" stop-color="${spec.fade}" stop-opacity=".92"/><stop offset="1" stop-color="${spec.fade}"/></linearGradient>`); fade = `<rect x="0" y="236" width="200" height="64" fill="url(#${fid})"/>`; }
    type += fade + (spec.band ? `<rect x="0" y="252" width="200" height="48" fill="${spec.band}"/>` : '')
      + `<text x="100" y="${spec.band ? 274 : 270}" text-anchor="middle" font-family="Oswald, 'Arial Narrow', Impact, sans-serif" font-weight="500" font-size="${fs}" letter-spacing="1.4" fill="${ink}"${est > 176 ? ' textLength="176" lengthAdjust="spacingAndGlyphs"' : ''}>${esc(t)}</text>`
      + `<rect x="48" y="${spec.band ? 281 : 277}" width="104" height="1.6" fill="${ink}" opacity=".55"/><rect x="62" y="${spec.band ? 285 : 281}" width="76" height="1.6" fill="${ink}" opacity=".55"/>`
      + [24, 76, 128].map((x2) => `<rect x="${x2}" y="12" width="48" height="2" fill="${spec.top || ink}" opacity=".6"/>`).join('');
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" role="img"><defs>${X.defs.join('')}</defs>${body}<rect width="200" height="300" fill="#ffffff" filter="url(#${gr})" opacity=".5"/><rect width="200" height="300" fill="url(#${vg})"/>${type}</svg>`;
}
