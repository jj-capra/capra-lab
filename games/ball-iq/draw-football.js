// Ball IQ's football drawing (Nov 29 2026): the field and a play on it, like a coach's whiteboard. Offense yellow,
// defense red, each lettered by position (QB, RB, WR, TE; DE, DT, LB, CB, S), the center a square. The marks are
// basketball's (draw.js): a route solid, a motion zigzag, a pass dashed, a block a T, a defender's move red dots
// (a blitz solid red).
import { FIELD, LABEL, isDF } from './field.mjs';
import { drawTrail, watchRing, drawTags, drawCalls } from './draw.js';

const INK = '#120E18', PAPER = '#FFF8EC', TAPE = '#FFD23F', RED = '#E8433A';
const TURF = '#3F8F3B', TURF2 = '#37833A', OUT = '#2C5E2C';
const DISPLAY = 'Bangers, Impact, "Arial Narrow Bold", sans-serif';
export const FVIEW = [55.4, FIELD.Y1 - FIELD.Y0];

// The flat board (no WebGL, or ?flat) follows the same action camera as the 3D one (Dec 11 2026, JC: "It needs to zoom
// in on snap. I want way closer action camera shot."), seen from straight above: the frame the play's camera wants
// (run.cam in field.mjs) fills the board, never closer than 15 yards across, kept on the drawn field where it can be.
export const FLAT_CLOSEST = 15;
export function makeFieldView(box, run) {
  const c = run && run.cam;
  if (c) {
    let w = Math.max(c.w, FLAT_CLOSEST), h = c.h;
    if (w / h > box.w / box.h) h = (w * box.h) / box.w; else w = (h * box.w) / box.h;   // the board's shape
    const s = box.w / w, hw = w / 2, hh = h / 2;
    const cx = hw < 27.7 ? Math.max(-27.7 + hw, Math.min(27.7 - hw, c.x)) : 0;
    const cy = hh < (FIELD.Y1 - FIELD.Y0) / 2 ? Math.max(FIELD.Y0 + hh, Math.min(FIELD.Y1 - hh, c.y)) : (FIELD.Y0 + FIELD.Y1) / 2;
    const ox = box.x + box.w / 2 - cx * s, oy = box.y + box.h / 2 + cy * s;
    return { s, P: (x, y) => [ox + x * s, oy - y * s], M: [s, 0, 0, -s, ox, oy], full: false, rect: { x: box.x, y: box.y, w: box.w, h: box.h } };
  }
  // the whole field: the offense at the bottom attacking up, 1 yard of sideline each side
  const [fw, fh] = FVIEW;
  const s = Math.min(box.w / fw, box.h / fh);
  const ox = box.x + (box.w - fw * s) / 2, oy = box.y + (box.h - fh * s) / 2;
  const P = (x, y) => [ox + (x + 27.7) * s, oy + (FIELD.Y1 - y) * s];
  const M = [s, 0, 0, -s, ox + 27.7 * s, oy + FIELD.Y1 * s];
  return { s, P, M, full: false, rect: { x: ox, y: oy, w: fw * s, h: fh * s } };
}

// goal: the line of scrimmage is this many yards from the goal line (an end zone shows); otherwise the ball is on
// the offense's own 40.
export function drawField(ctx, v, goal = null) {
  const s = v.s, W = FIELD.HALF_W;
  ctx.save(); ctx.transform(...v.M);
  ctx.fillStyle = OUT; ctx.fillRect(-27.7, FIELD.Y0, 55.4, FIELD.Y1 - FIELD.Y0);
  for (let y = Math.floor(FIELD.Y0 / 5) * 5; y < FIELD.Y1; y += 5) { ctx.fillStyle = ((y / 5) % 2 + 2) % 2 ? TURF2 : TURF; ctx.fillRect(-W, y, W * 2, 5); }
  if (goal != null) { // the end zone, with its color and a diagonal stripe
    ctx.fillStyle = '#2F6FB8'; ctx.fillRect(-W, goal, W * 2, 10);
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 0.3;
    for (let x = -W; x < W; x += 2) { ctx.beginPath(); ctx.moveTo(x, goal); ctx.lineTo(x + 3, goal + 10); ctx.stroke(); }
  }
  if (goal != null) { ctx.fillStyle = OUT; ctx.fillRect(-27.7, goal + 10, 55.4, FIELD.Y1 - goal - 10); }   // past the end line
  ctx.strokeStyle = 'rgba(255,255,255,.88)';
  for (let y = Math.ceil(FIELD.Y0); y <= FIELD.Y1; y++) {
    const yd = goal != null ? goal - y : 40 + y;          // the yard line this is, counted toward the far goal
    if (goal != null && y > goal + 10) continue;
    if (((goal != null ? goal - y : y) % 5 + 5) % 5 === 0) { ctx.lineWidth = 0.2; ctx.beginPath(); ctx.moveTo(-W, y); ctx.lineTo(W, y); ctx.stroke(); }
    else if (goal == null || y < goal) { // hash marks: the sidelines and the high school hashes (the field in thirds)
      ctx.lineWidth = 0.12;
      for (const x of [-W + 0.3, -FIELD.HASH, FIELD.HASH, W - 0.9]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 0.6, y); ctx.stroke(); }
    }
    void yd;
  }
  ctx.lineWidth = 0.35; ctx.strokeRect(-W, FIELD.Y0 - 1, W * 2, FIELD.Y1 - FIELD.Y0 + 2);
  // the line of scrimmage (blue) and the line to gain (yellow), as on TV
  ctx.fillStyle = 'rgba(80,150,255,.9)'; ctx.fillRect(-W, -0.12, W * 2, 0.24);
  if (goal == null) { ctx.fillStyle = 'rgba(255,214,0,.9)'; ctx.fillRect(-W, 9.88, W * 2, 0.24); }
  ctx.restore();
  // the yard numbers, every 10, standing up from the sideline
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = `${Math.round(s * 2.1)}px ${DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let y = Math.ceil(FIELD.Y0 / 5) * 5; y <= FIELD.Y1; y += 5) {
    const line = goal != null ? goal - y : 40 + y;
    if (goal != null && y >= goal) continue;
    const n = line > 50 ? 100 - line : line;
    if (n % 10 !== 0 || n <= 0) continue;
    for (const side of [-1, 1]) {
      const [px, py] = v.P(side * 18.5, y);
      ctx.save(); ctx.translate(px, py); ctx.rotate(side * Math.PI / 2); ctx.fillText(String(n).split('').join(' '), 0, 0); ctx.restore();
    }
  }
  if (goal != null) { const [px, py] = v.P(0, goal + 5); ctx.font = `${Math.round(s * 2.4)}px ${DISPLAY}`; ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillText('END ZONE', px, py); }
  ctx.restore();
}

// opts.layer (3D, Dec 2026): 'floor' the marks and the watch ring on the field's picture, 'top' the tags and calls
// over the 3D players (see drawPlay in draw.js)
export function drawFieldPlay(ctx, v, run, opts = {}) {
  const s = v.s, now = opts.now || 0, r = Math.max(7, Math.min(15, s * 1.12)), hide = run.spec.hide, layer = opts.layer;
  if (layer !== 'top') for (const tr of run.trails) if (tr.pkind !== 'handoff') drawTrail(ctx, v, tr, run);
  if (layer === 'floor') {
    for (const id of opts.watch || []) { const a = run.actors[id]; if (a && a.pos) { const [x, y] = v.P(a.pos[0], a.pos[1]); watchRing(ctx, x, y, s * 1.15, now); } }
    return;
  }
  if (layer === 'top') {
    // in 3D the positions are lettered on the jerseys (JC, Dec 12), so no tags over the heads
    const tr = v.persp && v.chest ? drawJerseys(ctx, v, run, hide) : drawTags(ctx, v, run, (a) => {
      const d = isDF(a.id), label = (hide === 'o' && !d) || (hide === 'd' && d) ? '' : LABEL[a.id] || '';
      return label ? { text: label, d } : null;
    });
    if (opts.calls) drawCalls(ctx, v, run, Math.max(12, Math.min(20, s * 1.25)), tr * 2.6);
    return;
  }
  const actors = Object.values(run.actors).sort((a, b) => isDF(b.id) - isDF(a.id));
  for (const a of actors) {
    const [x, y] = v.P(a.pos[0], a.pos[1]), d = isDF(a.id), line = ['c', 'lg', 'rg', 'lt', 'rt'].includes(a.id);
    const rr = line ? r * 0.92 : r;
    if (opts.watch && opts.watch.includes(a.id)) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(now / 900);
      ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.setLineDash([rr * 0.5, rr * 0.32]);
      ctx.beginPath(); ctx.arc(0, 0, rr * 1.7 + Math.sin(now / 200) * 1.5, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = TAPE; ctx.lineWidth = 3; ctx.stroke(); ctx.restore(); ctx.setLineDash([]);
    }
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(x + rr * 0.15, y + rr * 0.28, rr, rr * 0.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = d ? RED : TAPE; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.6, rr * 0.18);
    ctx.beginPath();
    if (a.id === 'c') ctx.rect(x - rr * 0.9, y - rr * 0.9, rr * 1.8, rr * 1.8); else ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    const label = (hide === 'o' && !d) || (hide === 'd' && d) ? '' : LABEL[a.id] || '';
    if (label) {
      ctx.fillStyle = d ? PAPER : INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `800 ${Math.round(rr * (label.length > 1 ? 0.82 : 1))}px Inter, system-ui, sans-serif`;
      ctx.fillText(label, x, y + 1); ctx.textBaseline = 'alphabetic';
    }
  }
  // the ball: a football, bigger in the air on a throw, pointed where it's going
  const b = run.ball, f = run.flight, h = f ? f.h || 0 : 0;
  const [bx, by] = v.P(b[0], b[1]), rx = Math.max(4.5, Math.min(9, s * 0.62)) * (1 + h * 0.9), ry = rx * 0.6;
  let ang = -Math.PI / 4;
  if (f) { const a = v.P(f.from[0], f.from[1]); ang = Math.atan2(by - a[1], bx - a[0]); }
  if (h > 0.05) { ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(bx + h * s * 1.2, by + h * s * 1.8, rx * 0.8, ry * 0.7, ang, 0, Math.PI * 2); ctx.fill(); }
  ctx.save(); ctx.translate(bx, by); ctx.rotate(ang);
  ctx.fillStyle = '#8A4A22'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = PAPER; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-rx * 0.35, 0); ctx.lineTo(rx * 0.35, 0); ctx.stroke();
  for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(k * rx * 0.18, -ry * 0.28); ctx.lineTo(k * rx * 0.18, ry * 0.28); ctx.stroke(); }
  ctx.restore();
  if (opts.calls) drawCalls(ctx, v, run, Math.max(12, Math.min(20, s * 1.25)), r * 1.6);
}

// The 3D board's jerseys (JC, Dec 12 2026: "The positions can be on the jersey where the number normally is so you can
// see the football players better"): each position in block letters over the player's chest, the linemen included,
// nearest last so it sits on top; dark on the yellow offense, white with an ink edge on the red defense. True-size
// lettering would be a few pixels tall on a phone, so the letters are a jersey's, blown up. Returns a tag's size for
// the calls.
const JERSEY = { c: 'C', lg: 'G', rg: 'G', lt: 'T', rt: 'T' };
function drawJerseys(ctx, v, run, hide) {
  const fs = Math.round(Math.max(11, Math.min(16, v.s * 1.3))), list = [];
  for (const a of Object.values(run.actors)) {
    if (!a.pos) continue;
    const d = isDF(a.id), text = (hide === 'o' && !d) || (hide === 'd' && d) ? '' : JERSEY[a.id] || LABEL[a.id] || '';
    const p = text && v.chest(a.id);
    if (p) list.push({ p, text, d });
  }
  list.sort((a, b) => a.p[1] - b.p[1]);
  ctx.save();
  ctx.font = `900 ${fs}px "Arial Black", "Helvetica Neue", Helvetica, Arial, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  for (const { p, text, d } of list) {
    const y = p[1] + fs * 0.06;
    ctx.lineWidth = Math.max(2.4, fs * (d ? 0.3 : 0.24)); ctx.strokeStyle = d ? INK : PAPER; ctx.strokeText(text, p[0], y);
    ctx.fillStyle = d ? PAPER : INK; ctx.fillText(text, p[0], y);
  }
  ctx.restore();
  return Math.max(8, Math.min(13, v.s * 0.75));
}
