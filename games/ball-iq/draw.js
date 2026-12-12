// Ball IQ's drawing: the court and a play on it, the way a coach draws on a whiteboard (Nov 29 2026).
// Offense is numbered circles, defense X1 to X5. A cut leaves a solid line, a dribble a zigzag, a pass a dashed line,
// a screen a line ending in a T, a defender's slide a red dotted line. Pure canvas, reads a PlayRun, decides nothing.
import { HOOP, COURT, V } from './court.mjs';

const INK = '#120E18', PAPER = '#FFF8EC', TAPE = '#FFD23F', RED = '#E8433A', DRED = '#B8242B';
const WOOD = '#E4B57E', WOOD2 = '#D9A56C', LANE = '#3B6BD9', OUT = '#241C33';
const DISPLAY = 'Bangers, Impact, "Arial Narrow Bold", sans-serif';

// Fit the court into a box. Half court: the basket at the top, the half-court line at the bottom. Full court: on its
// side, the basket the offense attacks on the right.
// The half court is cropped 35 feet out (past the top of the key, where every half-court play happens); the full
// court runs a little past the far baseline so an inbounder standing out of bounds is on the picture.
export const VIEW = { half: [52, 36.5], full: [90, 52] };
export function makeView(box, full) {
  const [fw, fh] = full ? VIEW.full : VIEW.half;
  const s = Math.min(box.w / fw, box.h / fh);
  const ox = box.x + (box.w - fw * s) / 2, oy = box.y + (box.h - fh * s) / 2;
  const P = full ? (x, y) => [ox + (88.5 - y) * s, oy + (x + 26) * s] : (x, y) => [ox + (x + 26) * s, oy + (y + 1.5) * s];
  const M = full ? [0, s, -s, 0, ox + 88.5 * s, oy + 26 * s] : [s, 0, 0, s, ox + 26 * s, oy + 1.5 * s];
  return { s, P, M, full, rect: { x: ox, y: oy, w: fw * s, h: fh * s } };
}

function courtEnd(ctx, flip) {
  // one end of the floor in feet, drawn on the baseline at y = 0 (flip draws the far end at y = 84)
  const Y = (y) => (flip ? COURT.FULL - y : y);
  const H = [0, Y(HOOP[1])];
  ctx.fillStyle = LANE; ctx.fillRect(-6, Math.min(Y(0), Y(19)), 12, 19);
  // halftone on the paint
  ctx.fillStyle = 'rgba(255,255,255,.08)';
  for (let x = -5.5; x < 6; x += 1.2) for (let y = 0.6; y < 19; y += 1.2) { ctx.beginPath(); ctx.arc(x + ((Math.round(y / 1.2) % 2) * 0.6), Y(y), 0.18, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = PAPER; ctx.lineWidth = 0.22;
  ctx.strokeRect(-6, Math.min(Y(0), Y(19)), 12, 19);
  // free-throw circle: the top half solid, the half in the lane dashed
  ctx.beginPath(); ctx.arc(0, Y(19), 6, flip ? Math.PI : 0, flip ? Math.PI * 2 : Math.PI, false); ctx.stroke();
  ctx.setLineDash([0.9, 0.9]); ctx.beginPath(); ctx.arc(0, Y(19), 6, flip ? 0 : Math.PI, flip ? Math.PI : Math.PI * 2, false); ctx.stroke(); ctx.setLineDash([]);
  // the blocks and the lane-space marks
  ctx.fillStyle = PAPER;
  for (const sx of [-1, 1]) {
    ctx.fillRect(sx > 0 ? 6 : -6.67, Math.min(Y(7), Y(8)), 0.67, 1);
    for (const y of [11, 14, 17]) ctx.fillRect(sx > 0 ? 6 : -6.67, Y(y) - 0.08, 0.67, 0.16);
  }
  // the three-point arc (19 ft 9 in) meeting the baseline
  const a0 = Math.asin(HOOP[1] / COURT.ARC);
  ctx.beginPath();
  if (!flip) ctx.arc(0, HOOP[1], COURT.ARC, -a0, Math.PI + a0, false);
  else ctx.arc(0, COURT.FULL - HOOP[1], COURT.ARC, Math.PI - a0, Math.PI * 2 + a0, false);
  ctx.stroke();
  // backboard, rim, net
  ctx.strokeStyle = PAPER; ctx.lineWidth = 0.35; ctx.beginPath(); ctx.moveTo(-3, Y(4)); ctx.lineTo(3, Y(4)); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,248,236,.55)'; ctx.lineWidth = 0.12; ctx.beginPath(); ctx.moveTo(0, Y(4)); ctx.lineTo(0, Y(4.5)); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(H[0], H[1], 0.75, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#FF7A1A'; ctx.lineWidth = 0.22; ctx.beginPath(); ctx.arc(H[0], H[1], 0.75, 0, Math.PI * 2); ctx.stroke();
}

export function drawCourt(ctx, v) {
  ctx.save();
  ctx.transform(...v.M);
  const L = v.full ? COURT.FULL : 42;
  ctx.fillStyle = OUT; ctx.fillRect(-26, -1.5, 52, v.full ? 90 : 45);
  ctx.fillStyle = WOOD; ctx.fillRect(-25, 0, 50, L + (v.full ? 0 : 1.5));
  // floorboards running the length of the court
  ctx.fillStyle = WOOD2;
  for (let x = -25, i = 0; x < 25; x += 2.5, i++) if (i % 3 === 1) ctx.fillRect(x, 0, 2.5, L + (v.full ? 0 : 1.5));
  ctx.strokeStyle = 'rgba(110,60,20,.16)'; ctx.lineWidth = 0.08;
  for (let x = -25; x <= 25; x += 2.5) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, L + (v.full ? 0 : 1.5)); ctx.stroke(); }
  courtEnd(ctx, false);
  if (v.full) courtEnd(ctx, true);
  ctx.strokeStyle = PAPER; ctx.lineWidth = 0.25;
  ctx.strokeRect(-25, 0, 50, v.full ? COURT.FULL : 44);
  ctx.beginPath(); ctx.moveTo(-25, 42); ctx.lineTo(25, 42); ctx.stroke();
  ctx.fillStyle = LANE; ctx.beginPath(); ctx.arc(0, 42, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 42, 6, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 42, 2, 0, Math.PI * 2); ctx.stroke();
  if (!v.full) { // the half-court view ends just past the line
    ctx.fillStyle = OUT; ctx.fillRect(-26, 43.5, 52, 4);
  }
  ctx.restore();
}

function arrowHead(ctx, p, dir, size, color) {
  const [ux, uy] = dir, px = -uy, py = ux;
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(p[0] + ux * size, p[1] + uy * size);
  ctx.lineTo(p[0] - ux * size * 0.6 + px * size * 0.75, p[1] - uy * size * 0.6 + py * size * 0.75);
  ctx.lineTo(p[0] - ux * size * 0.6 - px * size * 0.75, p[1] - uy * size * 0.6 - py * size * 0.75);
  ctx.closePath(); ctx.fill();
}
function lastDir(pts) {
  const b = pts[pts.length - 1];
  for (let i = pts.length - 2; i >= 0; i--) { const d = [b[0] - pts[i][0], b[1] - pts[i][1]]; if (Math.hypot(d[0], d[1]) > 4) return V.unit(d); }
  return null;
}
export function drawTrail(ctx, v, tr, run) {
  const s = v.s, P = (p) => v.P(p[0], p[1]);
  let pts = tr.pts.map(P);
  const w = Math.max(2, s * 0.26);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (tr.pkind === 'snap') return;   // the snap is too short to draw
  if (tr.kind === 'pass' || tr.kind === 'reb' || tr.kind === 'shot') {
    const end = tr.end || (tr.flight ? tr.flight.pos : tr.pts[0]);
    const a = P(tr.pts[0]), b = P(end);
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 3) return;
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.6, s * 0.2);
    ctx.setLineDash(tr.kind === 'reb' ? [2, 5] : [s * 0.9, s * 0.6]);
    ctx.beginPath(); ctx.moveTo(a[0], a[1]);
    if (tr.pkind === 'lob' || tr.pkind === 'throw' || tr.kind === 'shot') { // a lob bows out to show it went up and over
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d = V.unit([b[0] - a[0], b[1] - a[1]]), bow = Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.18;
      ctx.quadraticCurveTo(m[0] - d[1] * bow, m[1] + d[0] * bow, b[0], b[1]);
    } else ctx.lineTo(b[0], b[1]);
    ctx.stroke(); ctx.setLineDash([]);
    if (tr.pkind === 'bounce') { const m = [a[0] + (b[0] - a[0]) * 0.62, a[1] + (b[1] - a[1]) * 0.62]; ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(m[0], m[1], Math.max(2.5, s * 0.3), 0, Math.PI * 2); ctx.fill(); }
    if (tr.end && tr.kind !== 'shot') { const d = V.unit([b[0] - a[0], b[1] - a[1]]); arrowHead(ctx, [b[0] - d[0] * s * 1.9, b[1] - d[1] * s * 1.9], d, Math.max(5, s * 0.6), INK); }
    return;
  }
  if (pts.length < 2) { if (tr.bar) drawBar(ctx, v, tr); return; }
  const color = tr.d ? DRED : INK;
  ctx.strokeStyle = color; ctx.lineWidth = tr.d ? Math.max(1.6, s * (tr.kind === 'blitz' ? 0.26 : 0.2)) : tr.kind === 'carry' ? w * 1.35 : w;
  if (tr.kind === 'dribble' || tr.kind === 'motion') {   // a dribble, or a football player's motion before the snap
    // a zigzag along the path
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    let acc = 0, side = 1; const step = Math.max(5, s * 0.9);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], dl = Math.hypot(b[0] - a[0], b[1] - a[1]); if (dl < 0.01) continue;
      const u = [(b[0] - a[0]) / dl, (b[1] - a[1]) / dl];
      acc += dl;
      if (acc >= step) { acc = 0; side = -side; ctx.lineTo(b[0] - u[1] * step * 0.45 * side, b[1] + u[0] * step * 0.45 * side); }
    }
    ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]); ctx.stroke();
  } else {
    if (tr.d && tr.kind !== 'blitz') ctx.setLineDash([2, 4]);
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const p of pts) ctx.lineTo(p[0], p[1]); ctx.stroke(); ctx.setLineDash([]);
  }
  const d = lastDir(pts), end = pts[pts.length - 1];
  if (tr.kind === 'screen' || tr.kind === 'block') { if (tr.bar) drawBar(ctx, v, tr); }
  else if (d && Math.hypot(end[0] - pts[0][0], end[1] - pts[0][1]) > s * 2) arrowHead(ctx, [end[0] - d[0] * s * 1.7, end[1] - d[1] * s * 1.7], d, Math.max(5, s * (tr.d ? 0.5 : 0.62)), color);
}
function drawBar(ctx, v, tr) {
  // the screen: a bar across the screener, square to the man he's screening
  const at = tr.bar.at, dir = tr.bar.dir, per = [-dir[1], dir[0]], k = tr.barK || 1;
  const a = v.P(at[0] + (per[0] * 1.8 + dir[0] * 1.6) * k, at[1] + (per[1] * 1.8 + dir[1] * 1.6) * k), b = v.P(at[0] + (-per[0] * 1.8 + dir[0] * 1.6) * k, at[1] + (-per[1] * 1.8 + dir[1] * 1.6) * k);
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(3, v.s * 0.42); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
}

export function bubble(ctx, x, y, text, fs, color) {
  ctx.font = `${fs}px ${DISPLAY}`;
  const w = ctx.measureText(text).width + fs * 0.9, h = fs * 1.35;
  const bx = Math.round(x - w / 2), by = Math.round(y - h);
  ctx.fillStyle = color || PAPER; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, w, h, h * 0.35) : ctx.rect(bx, by, w, h); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, by + h / 2 + 1); ctx.textBaseline = 'alphabetic';
}

// The watch ring: a turning dashed ring round the player to watch (on the floor in 3D).
export function watchRing(ctx, x, y, r, now) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(now / 900);
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(5, r * 0.3); ctx.setLineDash([r * 0.5, r * 0.32]);
  ctx.beginPath(); ctx.arc(0, 0, r * 1.62 + Math.sin(now / 200) * r * 0.1, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = TAPE; ctx.lineWidth = Math.max(3, r * 0.18); ctx.stroke(); ctx.restore(); ctx.setLineDash([]);
}

// In 3D (Dec 2026) each player wears a tag over his head: his number (X3 on defense), or his position in football.
export function tag(ctx, x, y, text, d, r) {
  ctx.font = `800 ${Math.round(r * 1.15)}px Inter, system-ui, sans-serif`;
  const w = Math.max(r * 2, ctx.measureText(text).width + r * 0.9), h = r * 2;
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - w / 2 + 1.5, y - h / 2 + 2, w, h, r) : ctx.rect(x - w / 2 + 1.5, y - h / 2 + 2, w, h); ctx.fill();
  ctx.fillStyle = d ? RED : TAPE; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2, r * 0.2);
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - w / 2, y - h / 2, w, h, r) : ctx.rect(x - w / 2, y - h / 2, w, h); ctx.fill(); ctx.stroke();
  ctx.fillStyle = d ? PAPER : INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + 1); ctx.textBaseline = 'alphabetic';
}
// tags for every player, the farthest first; v.head(id) is the screen point over his head
export function drawTags(ctx, v, run, label) {
  const list = [];
  for (const a of Object.values(run.actors)) {
    const at = a.pos && v.head(a.id); if (!at) continue;
    const t = label(a); if (t) list.push([at, t]);
  }
  list.sort((p, q) => p[0][1] - q[0][1]);
  const r = Math.max(8, Math.min(13, v.s * v.tagK));
  for (const [at, t] of list) tag(ctx, at[0], at[1] - r * 1.1, t.text, t.d, r);
  return r;
}
// the calls: a bubble over the player (over his tag in 3D), a caption across the top
export function drawCalls(ctx, v, run, fs, lift) {
  for (const c of run.calls) {
    if (run.time < c.t0 || run.time > c.t1) continue;
    if (c.cap) { bubble(ctx, v.rect.x + v.rect.w / 2, v.rect.y + fs * 1.6, c.cap, fs, TAPE); continue; }
    const a = run.actors[c.id]; if (!a || !a.pos) continue;
    const at = v.head ? v.head(c.id) : v.P(a.pos[0], a.pos[1]); if (!at) continue;
    bubble(ctx, Math.max(v.rect.x + 50, Math.min(v.rect.x + v.rect.w - 50, at[0])), Math.max(v.rect.y + fs * 1.5, at[1] - lift), c.text, fs);
  }
}

// opts: { watch: [ids], calls: bool (show the teaching calls), now: ms for pulses, layer }
// layer (3D, Dec 2026): 'floor' draws what lies on the floor (the marks, the watch ring, the pack line) onto the
// floor's own picture; 'top' draws what floats over the 3D players (the swish, the tags, the calls). The players and
// the ball are 3D then. With no layer it's the whole flat diagram, as before.
export function drawPlay(ctx, v, run, opts = {}) {
  const s = v.s, now = opts.now || 0, r = Math.max(9, s * 1.45), layer = opts.layer;
  if (layer !== 'top') for (const tr of run.trails) drawTrail(ctx, v, tr, run);
  if (layer === 'floor') {
    for (const id of opts.watch || []) { const a = run.actors[id]; if (a && a.pos) { const [x, y] = v.P(a.pos[0], a.pos[1]); watchRing(ctx, x, y, s * 1.45, now); } }
    if (opts.calls && run.spec.arc16) packLine(ctx, v);
    return;
  }
  // the swish
  if (run.swish >= 0 && run.time - run.swish < 900) {
    const k = (run.time - run.swish) / 900, h = v.P3 ? v.P3(HOOP[0], HOOP[1], 10) : v.P(HOOP[0], HOOP[1]);
    ctx.strokeStyle = `rgba(255,210,63,${(1 - k).toFixed(2)})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(h[0], h[1], s * (1 + k * 3), 0, Math.PI * 2); ctx.stroke();
  }
  if (layer === 'top') {
    const tr = drawTags(ctx, v, run, (a) => (a.id[0] === 'x' ? { text: 'X' + a.id.slice(1), d: true } : { text: a.id, d: false }));
    if (opts.calls) drawCalls(ctx, v, run, Math.max(13, Math.min(22, s * 1.25)), tr * 2.6);
    return;
  }
  const actors = Object.values(run.actors).sort((a, b) => (a.id[0] === 'x') - (b.id[0] === 'x')).reverse();
  for (const a of actors) {
    const [x, y] = v.P(a.pos[0], a.pos[1]), d = a.id[0] === 'x';
    if (opts.watch && opts.watch.includes(a.id)) watchRing(ctx, x, y, r, now);
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(x + r * 0.15, y + r * 0.28, r, r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = d ? RED : TAPE; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2, r * 0.18);
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = d ? PAPER : INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (d) {
      ctx.font = `800 ${Math.round(r * 0.95)}px Inter, system-ui, sans-serif`;
      ctx.fillText('X' + a.id.slice(1), x, y + 1);
    } else { ctx.font = `800 ${Math.round(r * 1.15)}px Inter, system-ui, sans-serif`; ctx.fillText(a.id, x, y + 1); }
    ctx.textBaseline = 'alphabetic';
  }
  // the ball, bigger in the air on a lob or a shot, its shadow on the floor
  const b = run.ball, h = run.flight ? run.flight.h || 0 : 0;
  const [bx, by] = v.P(b[0], b[1]), br = Math.max(5, s * 0.78) * (1 + h * 0.85);
  if (h > 0.05) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(bx + h * s * 1.4, by + h * s * 2.2, br * 0.8, br * 0.5, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#F27B22'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(bx - br, by); ctx.lineTo(bx + br, by); ctx.moveTo(bx, by - br); ctx.lineTo(bx, by + br); ctx.stroke();
  // the teaching calls (in Chalk Talk and after you answer)
  if (opts.calls) {
    if (run.spec.arc16) packLine(ctx, v);
    drawCalls(ctx, v, run, Math.max(13, Math.min(22, s * 1.25)), r * 1.5);
  }
}
// the pack line, 16 feet out
function packLine(ctx, v) {
  ctx.save(); ctx.transform(...v.M); ctx.strokeStyle = 'rgba(232,67,58,.85)'; ctx.lineWidth = 0.3; ctx.setLineDash([0.9, 0.7]);
  ctx.beginPath(); ctx.arc(HOOP[0], HOOP[1], 16, -0.33, Math.PI + 0.33); ctx.stroke(); ctx.restore();
}
