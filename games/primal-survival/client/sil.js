/* The silhouettes taken apart, for the 3D figurines (stage3d.js) and the
 * lines render.js draws over them. A silhouette is a list of subpaths: closed
 * ones are the body's areas, open ones are lines. A line that runs outside the
 * body is a leg, an antenna or a horn and stands up in 3D; one that runs over
 * the body (a wing case's split, a sail's ribs) is a groove, drawn in ink on
 * top. Only M, L, Q and Z appear in shapes.js. Pure: nothing here touches the
 * document. */
import { SHAPES } from './shapes.js';

export function parseSil(d) {
  const tok = d.match(/[MLQZ]|-?\d*\.?\d+/g) || [];
  const subs = [];
  let cur = null, cmd = null, i = 0;
  const num = () => parseFloat(tok[i++]);
  while (i < tok.length) {
    if (/^[MLQZ]$/.test(tok[i])) {
      cmd = tok[i++];
      if (cmd === 'Z') { if (cur) cur.closed = true; cur = null; continue; }
    }
    if (cmd === 'M') { cur = { start: [num(), num()], segs: [], closed: false }; subs.push(cur); cmd = 'L'; }
    else if (!cur) i++;
    else if (cmd === 'L') cur.segs.push(['L', num(), num()]);
    else if (cmd === 'Q') cur.segs.push(['Q', num(), num(), num(), num()]);
    else i++;
  }
  return subs.filter(s => s.segs.length && s.segs.every(g => g.every((v, k) => k === 0 || isFinite(v))));
}

/* points along a subpath, curves sampled */
export function silPoints(sub, steps) {
  const out = [sub.start.slice()];
  let p = sub.start;
  for (const g of sub.segs) {
    if (g[0] === 'L') { p = [g[1], g[2]]; out.push(p); continue; }
    for (let k = 1; k <= steps; k++) {
      const t = k / steps, u = 1 - t;
      out.push([u * u * p[0] + 2 * u * t * g[1] + t * t * g[3], u * u * p[1] + 2 * u * t * g[2] + t * t * g[4]]);
    }
    p = [g[3], g[4]];
  }
  return out;
}

function silInside(pt, poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) hit = !hit;
  }
  return hit;
}

function silD(subs) {
  return subs.map(s => 'M' + s.start.join(' ') + ' ' +
    s.segs.map(g => g[0] + g.slice(1).join(' ')).join(' ')).join(' ');
}

const SIL_CACHE = new Map();
/* { closed, outer, inner, innerD } for one shape: closed are the areas, outer the lines that stand out from the body,
   inner the lines over it */
export function splitSil(shape) {
  if (SIL_CACHE.has(shape)) return SIL_CACHE.get(shape);
  const subs = parseSil(SHAPES[shape] || SHAPES.cat);
  /* print fills every subpath, closing it: an open one that encloses real area (a fin, a wing, a frog's leg, the
     anteater's whole body) is an area too; only the thin ones are lines */
  const area = (s) => { const p = silPoints(s, 6); let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] + p[i][0]) * (p[j][1] - p[i][1]); return Math.abs(a / 2); };
  const closed = subs.filter(s => s.closed || area(s) >= 40), open = subs.filter(s => !closed.includes(s));
  const polys = closed.map(s => silPoints(s, 6));
  const outer = [], inner = [];
  for (const s of open) {
    const pts = silPoints(s, 6);
    /* most of the line over the body: a groove */
    const probe = [0.25, 0.5, 0.75].map(f => pts[Math.min(pts.length - 1, Math.round(f * (pts.length - 1)))]);
    const over = probe.filter(pt => polys.some(poly => silInside(pt, poly))).length;
    (over >= 2 ? inner : outer).push(s);
  }
  const out = { closed, outer, inner, innerD: inner.length ? silD(inner) : '' };
  SIL_CACHE.set(shape, out);
  return out;
}
