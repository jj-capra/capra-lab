// Ball IQ's court and play engine (Capra Lab, Nov 29 2026). Pure: no DOM, so the page draws it and the test runs it.
//
// The court is a high school court in feet (US measures only): 50 wide, 84 long, the basket the offense attacks at
// (0, 5.25) with the baseline at y = 0, x running from -25 (the offense's left as it faces that basket) to +25.
// A half-court play lives in y 0..42; a full-court one (presses, the fast break, an outlet) runs out to y = 84.
//
// A play is a cast (where everyone starts) and beats (what happens next, a beat at a time). A beat moves players
// (a cut, a dribble, a screen, a defender's slide), throws a pass, takes a shot. Defenders no beat mentions guard by
// themselves: man-to-man (between the man and the basket, denying one pass away, sagging to help two passes away) or a
// zone (home spots that shift with the ball, the nearest one stepping out to it). So a play only spells out what the
// question is about.

export const HOOP = [0, 5.25];
export const HOOP2 = [0, 84 - 5.25];   // the far basket, where a full-court play's rebound comes off
export const COURT = { W: 50, HALF: 42, FULL: 84, LANE: 6, FT: 19, ARC: 19.75, BOARD: 4 };

// Spots on the floor, the offense's own words (l = left, r = right as the offense faces the basket).
export const SPOT = {
  top: [0, 27], ls: [-10, 25.5], rs: [10, 25.5], lw: [-17, 18], rw: [17, 18], lc: [-21, 3], rc: [21, 3],
  le: [-7.5, 19.5], re: [7.5, 19.5], lb: [-7.5, 8], rb: [7.5, 8], lsc: [-12.5, 4.5], rsc: [12.5, 4.5],
  mid: [0, 12], hp: [0, 18.5], rim: [0, 6.5], llp: [-7.5, 12], rlp: [7.5, 12],
  lft: [-6, 19], rft: [6, 19], lh: [-3.5, 7.5], rh: [3.5, 7.5],
  half: [0, 40], lhalf: [-16, 41], rhalf: [16, 41],
  // the backcourt, for presses and the break (the offense brings it up from its own baseline at y = 84)
  inb: [3, 86], binb: [-3, 85.6], bl: [-14, 74], br: [14, 74], bft: [0, 65], blw: [-19, 62], brw: [19, 62],
  btop: [0, 57], blsl: [-22, 50], brsl: [22, 50], bmid: [0, 48], lbox: [-6, 78], rbox: [6, 78],
};

// Zone homes (where each defender lives when the ball is at the top) and how much each slides with the ball.
export const ZONES = {
  '23': [[-6.5, 21.5], [6.5, 21.5], [-11.5, 9], [0, 7.5], [11.5, 9]],
  '32': [[0, 26], [-13, 20.5], [13, 20.5], [-7.5, 8.5], [7.5, 8.5]],
  '131': [[0, 28], [-14.5, 18], [0, 16.5], [14.5, 18], [0, 6.5]],
  box: [[-6.5, 18.5], [6.5, 18.5], [-6.5, 8], [6.5, 8]],
  tri: [[0, 18.5], [-6.5, 8], [6.5, 8]],
  // full court
  p221: [[-8, 64], [8, 64], [-15, 46], [15, 46], [0, 24]],
  p1211: [[0, 80], [-11, 67], [11, 67], [0, 50], [0, 26]],
  p131: [[0, 46], [-15, 36], [0, 30], [15, 36], [0, 12]],
};

const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const len = (a) => Math.hypot(a[0], a[1]);
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
export const V = { add, sub, mul, len, unit, lerp };
const clampPt = (p, full) => [Math.max(-24.2, Math.min(24.2, p[0])), Math.max(0.6, Math.min(full ? 83.4 : 41.5, p[1]))];
export const ease = (s, kind) => kind === 'lin' ? s : kind === 'out' ? 1 - (1 - s) * (1 - s) : kind === 'in' ? s * s : 0.5 - 0.5 * Math.cos(Math.PI * s);

export const isD = (id) => id[0] === 'x';

// A smooth path through the points (Catmull-Rom), as a polyline with its running length.
export function pathOf(pts) {
  let out = [pts[0]];
  if (pts.length > 2) {
    out = [];
    const P = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
      for (let k = 0; k < 12; k++) {
        const t = k / 12, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map((j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
      }
    }
    out.push(pts[pts.length - 1]);
  } else out.push(pts[pts.length - 1]);
  const acc = [0];
  for (let i = 1; i < out.length; i++) acc.push(acc[i - 1] + len(sub(out[i], out[i - 1])));
  return { pts: out, acc, total: acc[acc.length - 1] };
}
export function along(path, s) {
  if (path.total <= 0) return path.pts[path.pts.length - 1];
  const d = s * path.total;
  let i = 1; while (i < path.acc.length - 1 && path.acc[i] < d) i++;
  const a = path.acc[i - 1], b = path.acc[i], k = b > a ? (d - a) / (b - a) : 1;
  return lerp(path.pts[i - 1], path.pts[i], k);
}

// Where a man-to-man defender stands: on the ball, a long step off toward the basket; one pass away on the ball's
// side, in the passing lane (deny); on the far side, sagged toward the paint where he can see man and ball (help).
export function manSpot(man, ball, onBall, full) {
  if (onBall) return add(man, mul(unit(sub(HOOP, man)), 3.2));
  if (full && man[1] > 46) return add(man, add(mul(unit(sub(ball, man)), 2.6), mul(unit(sub(HOOP, man)), 1.2)));   // a press: face-guard in the lane
  const far = Math.abs(man[0]) > 5 && Math.abs(ball[0]) > 5 && Math.sign(man[0]) !== Math.sign(ball[0]);
  if (!far) return add(man, add(mul(unit(sub(HOOP, man)), 2.2), mul(unit(sub(ball, man)), 3)));
  const sag = lerp(man, HOOP, 0.45);
  return [Math.sign(man[0]) * Math.max(3, Math.abs(sag[0]) * 0.6), Math.min(sag[1] + 2, 16) + (ball[1] - 20) * 0.08];
}
export class PlayRun {
  // spec: { court, cast: { id: spot|[x,y] }, d: 'man'|'z23'|'z32'|'z131'|'box:<id>'|'tri:<a>,<b>'|'p221'|'p1211'|'p131'|'pman', ball, beats }
  constructor(spec, opts = {}) {
    this.spec = spec;
    this.mx = opts.mirror ? -1 : 1;
    this.full = spec.court === 'full';
    this.beats = [];
    let t = 0;
    for (const b of spec.beats || []) { const d = b.t || 900; this.beats.push({ ...b, t0: t, t1: t + d }); t += d; }
    this.duration = t;
    this.reset();
  }
  at(p) {
    if (p == null) return null;
    const v = typeof p === 'string' ? SPOT[p] : p;
    if (!v) throw new Error(`no spot ${p}`);
    return [v[0] * this.mx, v[1]];
  }
  reset() {
    const s = this.spec;
    this.time = 0; this.next = 0; this.trails = []; this.calls = []; this.swish = -1; this.flight = null;
    this.actors = {};
    for (const [id, p] of Object.entries(s.cast || {})) this.actors[id] = { id, pos: this.at(p), mode: 'hold', move: null };
    this.holder = s.ball || null;
    this.ballAt = s.ballAt === 'hoop2' ? HOOP2 : s.ballAt ? this.at(s.ballAt) : null;
    // the automatic defense
    const d = s.d || '';
    const offense = Object.keys(this.actors).filter((id) => !isD(id));
    // a defender the cast places by hand holds his spot until a beat sends him ('man', 'man:5'); the rest guard at once
    const guard = (n) => { const id = 'x' + n; const a = this.actors[id] || (this.actors[id] = { id, pos: null, move: null }); a.of = n; a.mode = s.cast[id] ? 'hold' : 'man'; if (d === 'pack') a.pack = true; };
    const zone = (homes, ids) => ids.forEach((id, i) => { if (!homes[i]) return; const a = this.actors[id] || (this.actors[id] = { id, pos: null, move: null }); a.mode = 'zone'; a.home = [homes[i][0] * this.mx, homes[i][1]]; });
    const ALL = ['x1', 'x2', 'x3', 'x4', 'x5'];
    if (d === 'man' || d === 'pman' || d === 'pack') offense.forEach(guard);
    if (d === 'z23') zone(ZONES['23'], ['x1', 'x2', 'x3', 'x5', 'x4']);
    if (d === 'z32') zone(ZONES['32'], ['x1', 'x2', 'x3', 'x4', 'x5']);
    if (d === 'z131') zone(ZONES['131'], ['x1', 'x2', 'x5', 'x3', 'x4']);
    if (d === 'p221') zone(ZONES.p221, ['x1', 'x2', 'x3', 'x4', 'x5']);
    if (d === 'p1211') zone(ZONES.p1211, ['x5', 'x1', 'x2', 'x3', 'x4']);
    if (d === 'p131') zone(ZONES.p131, ['x1', 'x2', 'x5', 'x3', 'x4']);
    if (d.startsWith('box:')) { const star = d.slice(4); zone(ZONES.box, ALL.filter((x) => x !== 'x' + star)); guard(star); }
    if (d.startsWith('tri:')) { const two = d.slice(4).split(','); zone(ZONES.tri, ALL.filter((x) => !two.includes(x.slice(1)))); two.forEach(guard); }
    // the defenders no one placed start where their rule puts them
    for (const a of Object.values(this.actors)) if (!a.pos) a.pos = this.autoSpot(a) || [0, 20];
    this.ball = this.ballPos();
  }
  ballPos() {
    if (this.flight) return this.flight.pos;
    if (this.holder && this.actors[this.holder]) { const p = this.actors[this.holder].pos; return [p[0] + 1.0, p[1] - 0.7]; }
    return this.ballAt || HOOP;
  }
  autoSpot(a) {
    const ball = this.ball || this.ballPos();
    if (a.mode === 'man') {
      const man = this.actors[a.of]; if (!man || !man.pos) return null;
      const onBall = this.holder === a.of && !this.flight;
      let p = manSpot(man.pos, ball, onBall, this.full);
      // the pack line: off the ball, nobody stands more than 16 feet from the basket
      if (a.pack && !onBall) { const d = sub(p, HOOP), l = len(d); if (l > 15) p = add(HOOP, mul(d, 15 / l)); }
      return clampPt(p, this.full);
    }
    if (a.mode === 'zone') {
      // the zone defender nearest the ball (by home) takes it
      const zs = Object.values(this.actors).filter((z) => z.mode === 'zone');
      let best = null, bd = 1e9;
      for (const z of zs) { const dd = len(sub(this.homeShift(z.home, ball), ball)); if (dd < bd) { bd = dd; best = z; } }
      const ballMan = best === a && bd < 16 && !this.flight && this.holder;
      if (ballMan) return clampPt(add(ball, mul(unit(sub(this.full && ball[1] > 44 ? [ball[0] * 0.5, ball[1] - 10] : HOOP, ball)), 3.4)), this.full);
      return clampPt(this.homeShift(a.home, ball), this.full);
    }
    return null;
  }
  homeShift(home, ball) {
    const k = this.full ? [0.28, 0.22] : [0.36, 0.14];
    return [home[0] + ball[0] * k[0], home[1] + (ball[1] - (this.full ? 60 : 22)) * k[1]];
  }
  // a beat starts: its moves, its pass or shot, its calls
  begin(b) {
    for (const [id, m] of Object.entries(b.m || {})) {
      const a = this.actors[id];
      if (!a) throw new Error(`beat moves ${id}, who isn't on the floor`);
      if (m === 'man' || m === 'zone') { a.mode = m; a.move = null; continue; }
      if (typeof m === 'string' && m.startsWith('man:')) { a.mode = 'man'; a.of = m.slice(4); a.move = null; continue; }
      // a spot, [x, y], [spot, kind], [[x, y], kind] or { to, via, k, on, w, ease, then }
      const o = typeof m === 'string' ? { to: m } : Array.isArray(m) ? (typeof m[0] === 'number' ? { to: m } : { to: m[0], k: m[1] }) : m;
      const kind = o.k || (isD(id) ? 'slide' : this.holder === id ? 'dribble' : 'cut');
      const from = a.pos.slice();
      const to = o.to ? this.at(o.to) : from;
      const via = (o.via || []).map((p) => this.at(p));
      const w = o.w || [0, 1];
      const t0 = b.t0 + (b.t1 - b.t0) * w[0], t1 = b.t0 + (b.t1 - b.t0) * w[1];
      const trail = kind === 'walk' ? null : { kind, d: isD(id), id, pts: [from], bar: null, on: o.on || null, t0 };
      if (trail) this.trails.push(trail);
      a.move = { path: pathOf([from, ...via, to]), t0, t1, ease: o.ease || 'io', trail, then: o.then || null, kind };
      a.mode = 'hold';
    }
    if (b.p) {
      const p = Array.isArray(b.p) ? b.p : [this.holder, b.p];
      const [fromId, toId, kind = 'chest'] = p.length === 2 ? [p[0], p[1]] : p;
      const w = b.pw || [0, 1];
      if (!fromId) throw new Error(`a pass to ${toId} with nobody holding the ball`);
      const from = fromId === 'hoop' ? HOOP : fromId === 'hoop2' ? HOOP2 : (this.holder === fromId ? this.ballPos() : this.actors[fromId].pos);
      if (!this.actors[toId]) throw new Error(`pass to ${toId}, who isn't on the floor`);
      this.holder = null;
      this.flight = { from, to: toId, kind, t0: b.t0 + (b.t1 - b.t0) * w[0], t1: b.t0 + (b.t1 - b.t0) * w[1], pos: from, h: 0 };
      this.trails.push({ kind: fromId.startsWith('hoop') ? 'reb' : 'pass', pkind: kind, pts: [from], to: toId, end: null, t0: this.flight.t0, flight: this.flight });
    }
    if (b.shot) {
      const from = this.ballPos();
      const w = b.sw || [0, 1];
      this.holder = null;
      this.flight = { from, to: 'hoop', kind: 'shot', make: b.shot !== 'miss', t0: b.t0 + (b.t1 - b.t0) * w[0], t1: b.t0 + (b.t1 - b.t0) * w[1], pos: from, h: 0 };
      this.trails.push({ kind: 'shot', pts: [from], to: 'hoop', end: HOOP, t0: this.flight.t0, flight: this.flight });
    }
    if (b.call) for (const [id, text] of Object.entries(b.call)) this.calls.push({ id, text, t0: b.t0, t1: b.t0 + Math.max(1100, b.t1 - b.t0) });
    if (b.cap) this.calls.push({ cap: b.cap, t0: b.t0, t1: b.t1 + 400 });
  }
  // move time forward (in seconds); the page calls it every frame, the test until the play is over
  step(dt) {
    const T = Math.min(this.time + dt * 1000, this.duration + 600);
    // fixed small steps so the automatic defenders move the same at any frame rate
    while (this.time < T) {
      const h = Math.min(1000 / 60, T - this.time);
      this.time += h;
      // finish what the last beat started (a pass lands) before the next beat begins
      this.advance(h / 1000);
      while (this.next < this.beats.length && this.beats[this.next].t0 <= this.time) this.begin(this.beats[this.next++]);
    }
  }
  stopAt(beatIx) { return beatIx >= this.beats.length ? this.duration : this.beats[beatIx].t0; }
  advance(dt) {
    // the scripted moves
    for (const a of Object.values(this.actors)) {
      const m = a.move; if (!m) continue;
      const s = m.t1 > m.t0 ? Math.max(0, Math.min(1, (this.time - m.t0) / (m.t1 - m.t0))) : 1;
      if (this.time < m.t0) continue;
      a.pos = along(m.path, ease(s, m.ease));
      if (m.trail) { const last = m.trail.pts[m.trail.pts.length - 1]; if (len(sub(a.pos, last)) > 0.25 || s >= 1) m.trail.pts.push(a.pos.slice()); }
      if (s >= 1) {
        if (m.trail && m.kind === 'screen') {
          const tgt = m.trail.on && this.actors[m.trail.on];
          const pts = m.trail.pts;
          let dir = tgt ? sub(tgt.pos, a.pos) : sub(pts[pts.length - 1], pts[Math.max(0, pts.length - 4)]);
          if (len(dir) < 0.1) dir = [0, -1];
          m.trail.bar = { at: a.pos.slice(), dir: unit(dir) };
        }
        a.move = null;
        if (m.then) { if (m.then.startsWith('man:')) { a.mode = 'man'; a.of = m.then.slice(4); } else a.mode = m.then; }
      }
    }
    // the ball
    this.ball = this.ballPos();
    const f = this.flight;
    if (f && this.time >= f.t0) {
      const s = f.t1 > f.t0 ? Math.max(0, Math.min(1, (this.time - f.t0) / (f.t1 - f.t0))) : 1;
      const end = f.to === 'hoop' ? HOOP : add(this.actors[f.to].pos, [1.0, -0.7]);
      f.pos = lerp(f.from, end, f.kind === 'shot' ? s : ease(s, 'out'));
      f.h = f.kind === 'lob' || f.kind === 'shot' ? Math.sin(Math.PI * s) : f.kind === 'bounce' ? (s < 0.62 ? 0.35 * (1 - s / 0.62) : 0.3 * ((s - 0.62) / 0.38)) : 0.15 * Math.sin(Math.PI * s);
      f.s = s;
      this.ball = f.pos;
      if (s >= 1) {
        this.flight = null;
        if (f.to === 'hoop') { this.ballAt = HOOP; this.holder = null; if (f.make) this.swish = this.time; }
        else this.holder = f.to;
        for (const tr of this.trails) if (tr.flight === f) { tr.end = end; tr.flight = null; }
        this.ball = this.ballPos();
      }
    }
    // the automatic defenders
    const kk = 1 - Math.exp(-dt * 6);
    for (const a of Object.values(this.actors)) {
      if (a.move || (a.mode !== 'man' && a.mode !== 'zone')) continue;
      const tgt = this.autoSpot(a); if (!tgt) continue;
      const d = sub(tgt, a.pos), step = mul(d, kk), cap = 24 * dt;
      a.pos = len(step) > cap ? add(a.pos, mul(unit(d), cap)) : add(a.pos, step);
    }
  }
  get done() { return this.time >= this.duration; }
}

// Run a play to its end (the test's way of checking it holds together).
export function runToEnd(spec, opts) {
  const r = new PlayRun(spec, opts);
  let guard = 0;
  while (!r.done && guard++ < 4000) r.step(1 / 60);
  return r;
}
