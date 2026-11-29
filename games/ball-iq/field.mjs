// Ball IQ's football field and play engine (Capra Lab, Nov 29 2026). Pure: no DOM, so the page draws it and the
// test runs it. The same idea as court.mjs (a cast, then beats), on a football field.
//
// Yards (US measures only): x across the field (-26.67 to 26.67, a high school field is 53 1/3 yards wide), y downfield
// from the line of scrimmage (0), the offense below it attacking up. Offense ids: qb, rb, fb, te, w1..w4 (receivers),
// c, lg, rg, lt, rt (the line). Defense ids are in DEF. Nobody moves on his own until the snap (`snap: true` on a
// beat, or `live: true`); then defenders with a job do it: 'rush' the passer, 'pursue' the ball, 'man:w1' cover a man,
// 'spy' the quarterback, or [x, y] drop to that zone and slide with the ball.
import { pathOf, along, ease, V } from './court.mjs';

const { add, sub, mul, len, unit, lerp } = V;
export const FIELD = { HALF_W: 26.67, HASH: 8.89, Y0: -13, Y1: 27 };
export const DEF = new Set(['de1', 'de2', 'dt1', 'dt2', 'nt', 'wlb', 'mlb', 'slb', 'ilb1', 'ilb2', 'olb1', 'olb2', 'cb1', 'cb2', 'nb', 'db', 'fs', 'ss', 'd1', 'd2']);
export const isDF = (id) => DEF.has(id);
export const LABEL = {
  qb: 'QB', rb: 'RB', fb: 'FB', te: 'TE', w1: 'WR', w2: 'WR', w3: 'WR', w4: 'WR', c: '', lg: '', rg: '', lt: '', rt: '', t2: 'TE',
  de1: 'DE', de2: 'DE', dt1: 'DT', dt2: 'DT', nt: 'NT', wlb: 'LB', mlb: 'LB', slb: 'LB', ilb1: 'LB', ilb2: 'LB', olb1: 'LB', olb2: 'LB',
  cb1: 'CB', cb2: 'CB', nb: 'NB', db: 'DB', fs: 'S', ss: 'S', d1: 'DL', d2: 'DL',
};

// Where everybody lines up (l = left, r = right as the offense looks downfield).
export const SPOT = {
  c: [0, -0.9], lg: [-1.8, -0.9], rg: [1.8, -0.9], lt: [-3.6, -1.1], rt: [3.6, -1.1],
  qb: [0, -1.9], gun: [0, -5], pqb: [0, -4], ifb: [0, -4.6], irb: [0, -7], srb: [0, -6], grb: [1.9, -5], prb: [0, -7],
  te: [5.4, -1.1], lte: [-5.4, -1.1], wte: [7.4, -1.4],
  xl: [-20, -0.9], xr: [20, -0.9], zr: [18.5, -1.9], zl: [-18.5, -1.9], sl: [-11, -1.9], sr: [11, -1.9], tr1: [8.5, -1.9], tr2: [13.5, -1.9],
  // a 4-3
  de1: [-5.6, 1], dt1: [-1.3, 1], dt2: [1.5, 1], de2: [5.8, 1], wlb: [-4.5, 4.6], mlb: [0, 5], slb: [4.8, 4.6],
  cb1: [-20, 6], cb2: [18.5, 6.5], fs: [-5, 13], ss: [6.5, 10.5],
};

// a route's cuts are sharp: straight legs, no curve through the corners
function linePath(pts) {
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + len(sub(pts[i], pts[i - 1])));
  return { pts: pts.length > 1 ? pts : [pts[0], pts[0]], acc: pts.length > 1 ? acc : [0, 0], total: acc[acc.length - 1] };
}

export class FieldRun {
  constructor(spec, opts = {}) {
    this.spec = spec;
    this.mx = opts.mirror ? -1 : 1;
    this.full = false;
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
    this.time = 0; this.next = 0; this.trails = []; this.calls = []; this.swish = -1; this.flight = null; this.live = false;
    this.actors = {};
    for (const [id, p] of Object.entries(s.cast || {})) this.actors[id] = { id, pos: this.at(p), mode: 'hold', move: null };
    // jobs come from shared presets (a 4-3's and a nickel's), so a job for someone this play doesn't have is skipped
    for (const [id, job] of Object.entries(s.dm || {})) if (this.actors[id]) this.setJob(this.actors[id], job);
    this.holder = s.ball || 'c';
    this.ballAt = null;
    this.ball = this.ballPos();
  }
  setJob(a, job) {
    if (Array.isArray(job)) { a.mode = 'zone'; a.home = this.at(job); }
    else if (job.startsWith('man:')) { a.mode = 'man'; a.of = job.slice(4); }
    else a.mode = job;
  }
  ballPos() {
    if (this.flight) return this.flight.pos;
    const h = this.holder && this.actors[this.holder];
    if (h) return this.holder === 'c' && !this.live ? [h.pos[0], h.pos[1] + 0.75] : [h.pos[0] + 0.45, h.pos[1] + 0.3];
    return this.ballAt || [0, 0];
  }
  qbPos() { const q = this.actors.qb; return q ? q.pos : [0, -5]; }
  autoSpot(a) {
    if (!this.live) return null;
    const ball = this.ball;
    const carrier = this.holder && this.actors[this.holder] && !isDF(this.holder) ? this.actors[this.holder].pos : null;
    if (a.mode === 'man') {
      const m = this.actors[a.of]; if (!m) return null;
      if (this.holder === a.of) return add(m.pos, mul(unit(sub(a.pos, m.pos)), 1));
      return add(m.pos, mul(unit(sub(this.qbPos(), m.pos)), 1.1));
    }
    if (a.mode === 'zone') {
      // a ball carrier past the line: leave the zone and go make the tackle
      if (carrier && carrier[1] > 0.5 && this.holder !== 'qb') return add(carrier, mul(unit(sub(a.pos, carrier)), 1));
      // hold the zone, slide a little with the ball, and lean toward whoever comes into it (smoothly, never jumping
      // from one receiver to the next)
      const p = [a.home[0] + (ball[0] - a.home[0]) * 0.14, a.home[1]];
      let sx = 0, sy = 0, sw = 0;
      for (const o of Object.values(this.actors)) {
        if (isDF(o.id) || o.id === 'qb' || ['c', 'lg', 'rg', 'lt', 'rt'].includes(o.id)) continue;
        const w = Math.max(0, 1 - len(sub(o.pos, p)) / 9); if (!w) continue;
        sx += (o.pos[0] - p[0]) * w; sy += (o.pos[1] - p[1]) * w; sw += w;
      }
      return sw ? [p[0] + (sx / Math.max(1, sw)) * 0.3, p[1] + (sy / Math.max(1, sw)) * 0.2] : p;
    }
    if (a.mode === 'rush') {
      if (carrier && this.holder !== 'qb') return add(carrier, mul(unit(sub(a.pos, carrier)), 1));   // it's a run: chase it
      const q = this.qbPos(); return [a.pos[0] + (q[0] - a.pos[0]) * 0.15, Math.max(q[1] + 2.6, -0.7)];   // push the pocket
    }
    if (a.mode === 'pursue') { const q = carrier || ball; return add(q, mul(unit(sub(a.pos, q)), 1)); }
    if (a.mode === 'spy') { const q = this.qbPos(); return [q[0], Math.max(3, a.pos[1])]; }
    return null;
  }
  begin(b) {
    if (b.snap) { this.live = true; if (this.holder === 'c') b = { ...b, p: b.p || ['c', 'qb', 'snap'], pw: b.pw || [0, 0.35] }; }
    if (b.live) this.live = true;
    if (b.snap && this.spec.trailAuto) { // show the drops: every defender with a job leaves a faint trail
      for (const a of Object.values(this.actors)) if (isDF(a.id) && (a.mode === 'zone' || a.mode === 'man')) { a.autoTrail = { kind: 'slide', d: true, id: a.id, pts: [a.pos.slice()], t0: b.t0 }; this.trails.push(a.autoTrail); }
    }
    for (const [id, m] of Object.entries(b.m || {})) {
      const a = this.actors[id];
      if (!a) throw new Error(`beat moves ${id}, who isn't on the field`);
      if (typeof m === 'string' && (m === 'rush' || m === 'pursue' || m === 'spy' || m.startsWith('man:'))) { this.setJob(a, m); a.move = null; continue; }
      if (m && m.job) { this.setJob(a, m.job); a.move = null; continue; }
      const o = typeof m === 'string' ? { to: m } : Array.isArray(m) ? (typeof m[0] === 'number' ? { to: m } : { to: m[0], k: m[1] }) : m;
      const kind = o.k || (isDF(id) ? 'slide' : this.holder === id ? 'carry' : 'route');
      const from = a.pos.slice();
      const to = o.to ? this.at(o.to) : from;
      const via = (o.via || []).map((p) => this.at(p));
      const w = o.w || [0, 1];
      const t0 = b.t0 + (b.t1 - b.t0) * w[0], t1 = b.t0 + (b.t1 - b.t0) * w[1];
      const trail = kind === 'walk' ? null : { kind, d: isDF(id), id, pts: [from], bar: null, barK: 0.42, on: o.on || null, t0 };
      if (trail) this.trails.push(trail);
      if (a.autoTrail) a.autoTrail = null;
      a.move = { path: o.round ? pathOf([from, ...via, to]) : linePath([from, ...via, to]), t0, t1, ease: o.ease || (kind === 'route' || kind === 'carry' ? 'lin' : 'io'), trail, then: o.then || null, kind };
      a.mode = 'hold';
    }
    if (b.p) {
      const [fromId, toId, kind = 'throw'] = b.p;
      if (!this.actors[toId]) throw new Error(`a ball to ${toId}, who isn't on the field`);
      if (this.holder !== fromId) throw new Error(`${fromId} gives the ball away without having it`);
      const w = b.pw || [0, 1];
      const from = this.ballPos();
      this.holder = null;
      this.flight = { from, to: toId, kind, t0: b.t0 + (b.t1 - b.t0) * w[0], t1: b.t0 + (b.t1 - b.t0) * w[1], pos: from, h: 0 };
      this.trails.push({ kind: 'pass', pkind: kind, pts: [from], to: toId, end: null, t0: this.flight.t0, flight: this.flight });
    }
    for (const [id, job] of Object.entries(b.job || {})) this.setJob(this.actors[id], job);
    if (b.call) for (const [id, text] of Object.entries(b.call)) this.calls.push({ id, text, t0: b.t0, t1: b.t0 + Math.max(1100, b.t1 - b.t0) });
    if (b.cap) this.calls.push({ cap: b.cap, t0: b.t0, t1: b.t1 + 400 });
  }
  step(dt) {
    const T = Math.min(this.time + dt * 1000, this.duration + 600);
    while (this.time < T) {
      const h = Math.min(1000 / 60, T - this.time);
      this.time += h;
      this.advance(h / 1000);
      while (this.next < this.beats.length && this.beats[this.next].t0 <= this.time) this.begin(this.beats[this.next++]);
    }
  }
  stopAt(beatIx) { return beatIx >= this.beats.length ? this.duration : this.beats[beatIx].t0; }
  advance(dt) {
    for (const a of Object.values(this.actors)) {
      const m = a.move; if (!m || this.time < m.t0) continue;
      const s = m.t1 > m.t0 ? Math.max(0, Math.min(1, (this.time - m.t0) / (m.t1 - m.t0))) : 1;
      a.pos = along(m.path, ease(s, m.ease));
      if (m.trail) { const last = m.trail.pts[m.trail.pts.length - 1]; if (len(sub(a.pos, last)) > 0.2 || s >= 1) m.trail.pts.push(a.pos.slice()); }
      if (s >= 1) {
        if (m.trail && (m.kind === 'block' || m.kind === 'screen')) {
          const tgt = m.trail.on && this.actors[m.trail.on];
          const pts = m.trail.pts;
          let dir = tgt ? sub(tgt.pos, a.pos) : sub(pts[pts.length - 1], pts[Math.max(0, pts.length - 4)]);
          if (len(dir) < 0.05) dir = [0, 1];
          m.trail.bar = { at: a.pos.slice(), dir: unit(dir) };
        }
        a.move = null;
        if (m.then) this.setJob(a, m.then);
      }
    }
    this.ball = this.ballPos();
    const f = this.flight;
    if (f && this.time >= f.t0) {
      const s = f.t1 > f.t0 ? Math.max(0, Math.min(1, (this.time - f.t0) / (f.t1 - f.t0))) : 1;
      const end = add(this.actors[f.to].pos, [0.45, 0.3]);
      f.pos = lerp(f.from, end, f.kind === 'throw' ? s : ease(s, 'out'));
      f.h = f.kind === 'throw' ? Math.sin(Math.PI * s) * Math.min(1, len(sub(end, f.from)) / 18) : f.kind === 'pitch' ? 0.35 * Math.sin(Math.PI * s) : 0;
      f.s = s;
      this.ball = f.pos;
      if (s >= 1) {
        this.flight = null; this.holder = f.to;
        for (const tr of this.trails) if (tr.flight === f) { tr.end = end; tr.flight = null; }
        this.ball = this.ballPos();
      }
    }
    const kk = 1 - Math.exp(-dt * 5);
    const CAP = { man: 8.5, zone: 6.5, rush: 4.6, pursue: 7, spy: 6 };
    for (const a of Object.values(this.actors)) {
      if (a.move || !CAP[a.mode]) continue;
      const tgt = this.autoSpot(a); if (!tgt) continue;
      const d = sub(tgt, a.pos), step = mul(d, kk), cap = CAP[a.mode] * dt;
      a.pos = len(step) > cap ? add(a.pos, mul(unit(d), cap)) : add(a.pos, step);
      a.pos = [Math.max(-26, Math.min(26, a.pos[0])), Math.max(FIELD.Y0 + 0.5, Math.min(FIELD.Y1 - 0.5, a.pos[1]))];
      if (a.autoTrail) { const last = a.autoTrail.pts[a.autoTrail.pts.length - 1]; if (len(sub(a.pos, last)) > 0.3) a.autoTrail.pts.push(a.pos.slice()); }
    }
  }
  get done() { return this.time >= this.duration; }
}

export function runFieldToEnd(spec, opts) {
  const r = new FieldRun(spec, opts);
  let guard = 0;
  while (!r.done && guard++ < 4000) r.step(1 / 60);
  return r;
}
