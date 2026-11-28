// Heist Adrenaline: the simulation. Brought over from Mind Heist's maze (Sept 2026) to Capra Lab on Nov 28 2026,
// rebranded as a break-in at the precinct's evidence room (JC: "break into the evidence room and steal evidence
// without the guards catching you").
// A pure function of (seed, difficulty, input log): no Date.now, no Math.random, no DOM, a fixed 60 Hz step, and
// only exact math in anything that decides what happens (squared distances, never Math.hypot or trig), so a run
// can be ridden again from its log move for move (replayRun) if a server ever needs to check one.

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// THE FLOOR IS AS BIG AS THE JOB. Every floor used to be the same
// fifteen by nine whatever you picked, so "hard" only meant faster guards on
// the same little grid. The size is part of the difficulty now, and GW/GH stay
// exported as the easy floor because that is what they always were — anything
// that needs the floor it is actually standing on reads it off the Sim.
const GW = 15, GH = 9;
const TICK = 1 / 60;
const SPAWNS = 3;
const PICKUP_FRAMES = 110;               // the game holds while you look at what you found
// Three floors, and all of them a step slower than they were. The run is now
// two panels — the corridor in front of you and the plan of the floor beside
// it — and a plan you never have time to read is not a plan. Guards
// come down with you so the chase is no easier, and the clock is longer so a
// slower walk covers the same ground. Harder still pays more.
// `w`/`h` are the grid (odd by odd, the carver needs it), `guards` the number
// on the first spawn, `bonus` the extra lockers a bigger floor can hide. The
// clock grows with the floor: the same seconds on half again the corridors is
// not a harder game, it is an impossible one.
const DIFF = {
  easy:   { label: 'Easy',   thief: 1.7, patrol: 1.0, chase: 1.45, secs: 82, sight: 5, pay: 1.1, w: 15, h: 9,  guards: 1, bonus: 0 },
  medium: { label: 'Medium', thief: 2.3, patrol: 1.45, chase: 2.05, secs: 78, sight: 6, pay: 1.5, w: 19, h: 11, guards: 2, bonus: 1 },
  hard:   { label: 'Hard',   thief: 2.65, patrol: 1.7, chase: 2.4, secs: 74, sight: 7, pay: 2.0, w: 23, h: 13, guards: 3, bonus: 2 }
};
const UNIFORM_SECS = 12;                 // how long a borrowed uniform is worth
const FLASH_STUN = 6;                    // seconds a blinded guard stands still
const DIRS = [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]];
// The way in and the four ways out, worked out from the size rather than
// written down — the fifteen by nine floor comes out exactly where it always
// was, and every bigger floor gets the same shape.
function gridOf(diff) {
  const D = DIFF[diff] || DIFF.medium;
  const W = D.w || GW, H = D.h || GH;
  const cw = (W - 1) / 2, ch = (H - 1) / 2;
  const entCell = Math.floor((ch - 1) / 2);
  const midX = Math.floor((cw - 1) / 2) * 2 + 1;
  return {
    GW: W, GH: H,
    ENTRANCE: { x: 0, y: entCell * 2 + 1 },
    EXITS: [{ x: W - 1, y: 1 }, { x: W - 1, y: H - 2 }, { x: midX, y: 0 }, { x: midX, y: H - 1 }]
  };
}
const ENTRANCE = gridOf('easy').ENTRANCE;
const EXITS = gridOf('easy').EXITS;

// What's on the shelves, and what it's worth in evidence points. Only the names moved from Mind Heist's science
// block (a reagent shelf, a glassware case, the chemical store): the values, the key and the tools do exactly
// what they always did. The kinds keep their old ids (register, case, safe...) because the rolls hang off them.
const ITEM_KINDS = {
  register: { label: 'Evidence shelf',  min: 10, max: 30 },     // boxes of evidence; one has the cage key taped to it
  case:     { label: 'Evidence locker', min: 20, max: 45 },
  safe:     { label: 'The evidence cage', min: 50, max: 85 },   // needs the cage key
  plan:     { label: 'Floor plan',      min: 0,  max: 0 },       // lights the real way out
  flash:    { label: 'Road flare',      min: 0, max: 0 },        // blinds one guard, once
  cuffs:    { label: 'Zip cuffs',       min: 0, max: 0 }         // takes one guard who hasn't seen you, and his uniform
};

function buildMaze(rand, spawnNo, dim) {
  const { GW, GH, ENTRANCE, EXITS } = dim || gridOf('easy');
  const g = Array.from({ length: GH }, () => Array(GW).fill(1));
  const cw = (GW - 1) / 2, ch = (GH - 1) / 2;
  const seen = Array.from({ length: ch }, () => Array(cw).fill(false));
  const entCell = (ENTRANCE.y - 1) / 2;
  const stack = [[0, entCell]]; seen[entCell][0] = true; g[ENTRANCE.y][1] = 0;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const nbrs = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([dx, dy]) => [cx + dx, cy + dy])
      .filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < cw && ny < ch && !seen[ny][nx]);
    if (!nbrs.length) { stack.pop(); continue; }
    const [nx, ny] = nbrs[Math.floor(rand() * nbrs.length)];
    seen[ny][nx] = true; g[ny * 2 + 1][nx * 2 + 1] = 0; g[cy + ny + 1][cx + nx + 1] = 0; stack.push([nx, ny]);
  }
  // plenty of loops: halls, not a puzzle. Slightly fewer each spawn.
  const loopRate = [0.42, 0.34, 0.27][Math.min(spawnNo, 2)];
  for (let y = 1; y < GH - 1; y++) for (let x = 1; x < GW - 1; x++) {
    if (g[y][x] !== 1) continue;
    const h = g[y][x - 1] === 0 && g[y][x + 1] === 0 && g[y - 1][x] === 1 && g[y + 1][x] === 1;
    const v = g[y - 1][x] === 0 && g[y + 1][x] === 0 && g[y][x - 1] === 1 && g[y][x + 1] === 1;
    if ((h || v) && rand() < loopRate) g[y][x] = 0;
  }
  g[ENTRANCE.y][ENTRANCE.x] = 0;
  EXITS.forEach((e) => { g[e.y][e.x] = 0; });
  return g;
}

function bfs(g, sx, sy) {
  const GH = g.length, GW = g[0].length;
  const d = Array.from({ length: GH }, () => Array(GW).fill(-1));
  const q = [[sx, sy]]; d[sy][sx] = 0;
  while (q.length) {
    const [x, y] = q.shift();
    for (let k = 1; k <= 4; k++) {
      const nx = x + DIRS[k][0], ny = y + DIRS[k][1];
      if (nx < 0 || ny < 0 || nx >= GW || ny >= GH || g[ny][nx] !== 0 || d[ny][nx] >= 0) continue;
      d[ny][nx] = d[y][x] + 1; q.push([nx, ny]);
    }
  }
  return d;
}

class Sim {
  constructor(seed, diff = 'medium', opts = {}) {
    this.seed = seed; this.rand = mulberry32(seed);
    this.diff = DIFF[diff] ? diff : 'medium'; this.D = DIFF[this.diff];
    // the floor this run is played on, and the doors in and out of it
    const dim = gridOf(this.diff);
    this.GW = dim.GW; this.GH = dim.GH; this.ENTRANCE = dim.ENTRANCE; this.EXITS = dim.EXITS;
    this.frame = 0; this.spawnNo = 0; this.banked = 0; this.results = [];
    this.state = 'ready'; this.log = []; this.lastInput = [0, 0];
    // Extra flare charges for the whole run (Mind Heist sold them; Capra Lab starts every run with none). Each one
    // puts a guard within three tiles down for good. A run parameter, kept out of the input log.
    this.carried = Math.max(0, Math.floor((opts && opts.flashes) || 0));
    this.flashesUsed = 0;
    this.newSpawn();
  }
  newSpawn() {
    const GW = this.GW, GH = this.GH, ENTRANCE = this.ENTRANCE, EXITS = this.EXITS;
    const g = this.g = buildMaze(this.rand, this.spawnNo, this);
    this.dist = bfs(g, ENTRANCE.x + 1, ENTRANCE.y);
    const open = [];
    for (let y = 1; y < GH - 1; y++) for (let x = 1; x < GW - 1; x++) if (g[y][x] === 0 && this.dist[y][x] >= 2 && !EXITS.some((e) => Math.abs(e.x - x) + Math.abs(e.y - y) <= 1)) open.push([x, y]);
    const take = () => open.splice(Math.floor(this.rand() * open.length), 1)[0];
    const val = (k) => Math.round((ITEM_KINDS[k].min + Math.round(this.rand() * (ITEM_KINDS[k].max - ITEM_KINDS[k].min) / 5) * 5) * this.D.pay / 5) * 5;
    this.items = [];
    const add = (kind, extra = {}) => { const p = take(); if (p) this.items.push({ kind, x: p[0], y: p[1], value: val(kind), got: false, ...extra }); };
    // shelves hand out evidence or the cage key; the key opens the cage
    for (let i = 0; i < 3; i++) add('register', { key: i === 0 });
    for (let i = 0; i < 2 + (this.D.bonus || 0); i++) add('case');
    for (let i = 0; i < 1 + Math.min(1, this.spawnNo); i++) add('safe');
    add('plan');
    add('flash');
    add('cuffs');
    this.trueExit = Math.floor(this.rand() * EXITS.length);
    this.tookAt = 0;
    const deep = open.filter(([x, y]) => this.dist[y][x] >= 6).sort((a, b) => this.dist[b[1]][b[0]] - this.dist[a[1]][a[0]]);
    this.guards = [];
    for (let i = 0; i < (this.D.guards || 1) + this.spawnNo; i++) {
      const [x, y] = deep[Math.floor(this.rand() * Math.min(deep.length, 4 + i * 3))] || [13, 1];
      this.guards.push({ x: x + 0.5, y: y + 0.5, dir: 1 + Math.floor(this.rand() * 4), chase: 0, stun: 0 });
    }
    this.p = { x: ENTRANCE.x + 0.5, y: ENTRANCE.y + 0.5, dir: 0, want: 0, carrying: 0, key: false, flash: false, cuffs: false, disguise: 0 };
    this.planFound = false; this.secs = this.D.secs; this.alarm = 0; this.outcome = null; this.pickup = null; this.note = null; this.flashAt = 0;
    this.atDoor = -1;     // the door you are standing at, waiting on your answer
    this.doorFree = -1;   // one you have already turned your back on, until you walk off it
  }
  open(x, y) { return x >= 0 && y >= 0 && x < this.GW && y < this.GH && this.g[y][x] === 0; }
  atCenter(e) { const fx = e.x - Math.floor(e.x), fy = e.y - Math.floor(e.y); return Math.abs(fx - 0.5) < 0.06 && Math.abs(fy - 0.5) < 0.06; }
  canGo(e, dir) { if (!dir) return false; return this.open(Math.floor(e.x) + DIRS[dir][0], Math.floor(e.y) + DIRS[dir][1]); }
  move(e, dir, speed) {
    if (!dir) return;
    const cx = Math.floor(e.x) + 0.5, cy = Math.floor(e.y) + 0.5;
    const nx = e.x + DIRS[dir][0] * speed * TICK, ny = e.y + DIRS[dir][1] * speed * TICK;
    if (!this.canGo(e, dir) && ((dir === 1 && nx > cx) || (dir === 3 && nx < cx) || (dir === 2 && ny > cy) || (dir === 4 && ny < cy))) { e.x = cx; e.y = cy; return; }
    e.x = nx; e.y = ny;
    if (dir === 1 || dir === 3) e.y = cy; else e.x = cx;
  }
  steer(p) {
    const cx = Math.floor(p.x), cy = Math.floor(p.y);
    const back = p.dir ? ((p.dir + 1) % 4) + 1 : 0;
    const opts = [1, 2, 3, 4].filter((k) => this.open(cx + DIRS[k][0], cy + DIRS[k][1]));
    if (p.want && p.want !== p.dir) {
      const near = Math.abs(p.x - (cx + 0.5)) < 0.42 && Math.abs(p.y - (cy + 0.5)) < 0.42;
      if (near && opts.includes(p.want)) { p.x = cx + 0.5; p.y = cy + 0.5; p.dir = p.want; p.want = 0; return; }
      if (p.want === back) { p.dir = p.want; p.want = 0; return; }
    }
    if (p.want === p.dir) p.want = 0;
    if (p.dir && opts.includes(p.dir)) return;
    if (!this.atCenter(p)) return;
    p.x = cx + 0.5; p.y = cy + 0.5;
    const fwd = opts.filter((k) => k !== back);
    if (p.want && opts.includes(p.want)) { p.dir = p.want; p.want = 0; return; }
    if (fwd.length === 1) { p.dir = fwd[0]; return; }
    p.dir = 0;
  }
  step(dir, go) {
    if (dir !== this.lastInput[0] || go !== this.lastInput[1]) { this.log.push([this.frame, dir, go ? 1 : 0]); this.lastInput = [dir, go]; }
    this.frame++;
    if (this.state === 'ready' || this.state === 'between') { if (go) this.state = 'run'; return; }
    if (this.state !== 'run') return;
    // a pickup holds the whole floor — guards, clock, everything
    if (this.pickup) { this.pickup.frames++; if (go || this.pickup.frames >= PICKUP_FRAMES) this.pickup = null; return; }
    if (this.note) { this.note.frames++; if (this.note.frames > 70) this.note = null; }

    this.secs -= TICK;
    if (this.alarm > 0) this.alarm -= TICK;
    // A borrowed uniform runs down whether you are moving or standing at a door
    if (this.p.disguise > 0) this.p.disguise = Math.max(0, this.p.disguise - TICK);
    const p = this.p;
    // A door is a decision, not an accident. Steering is automatic down a
    // corridor, which means it will happily walk you into a door you already
    // know is the wrong one — and three of the four end the run. So arriving
    // at one stops you on the threshold and waits: GO opens it, a direction
    // you can actually walk in turns you around. The clock keeps running, so
    // standing there thinking about it is not free — but the guards hold
    // (see below), because the question is yours to answer, not theirs.
    const sx0 = Math.floor(p.x), sy0 = Math.floor(p.y);
    const held = this.atDoor >= 0 && this.EXITS[this.atDoor] && this.EXITS[this.atDoor].x === sx0 && this.EXITS[this.atDoor].y === sy0;
    if (held) {
      if (go) { const ex = this.atDoor; this.atDoor = -1; this.endSpawn(ex === this.trueExit ? 'escaped' : 'wrongExit'); return; }
      // A push into the wall is not an answer. A thumb resting on the stick
      // sends a direction every frame, and a door is a dead end but for the
      // way you came, so most of what a thumb does at a door is push at a
      // wall. That used to let go of the door — the prompt went out, the
      // player was still on the tile, and it did not come back until they
      // walked off and back on. Only a way you can go lets go of the door.
      if (dir && this.canGo(p, dir)) { this.doorFree = this.atDoor; this.atDoor = -1; p.want = dir; p.dir = dir; }
    } else {
      if (go) this.tryFlash();
      if (dir) p.want = dir;
    }
    if (this.atDoor < 0) { this.steer(p); this.move(p, p.dir, this.D.thief); }

    const px = Math.floor(p.x), py = Math.floor(p.y);
    for (const it of this.items) {
      if (it.got || it.x !== px || it.y !== py) continue;
      if (it.kind === 'safe' && !p.key) { if (!this.note) this.note = { text: 'Locked. Find the cage key.', frames: 0 }; continue; }
      it.got = true;
      if (it.kind === 'safe') p.key = false;
      if (it.kind === 'plan') this.planFound = true;
      else if (it.kind === 'flash') p.flash = true;
      else if (it.kind === 'cuffs') p.cuffs = true;
      else if (it.key) p.key = true;
      else p.carrying += it.value;
      this.pickup = { item: it, frames: 0, cash: it.kind !== 'plan' && it.kind !== 'flash' && it.kind !== 'cuffs' && !it.key ? it.value : 0, key: !!it.key, plan: it.kind === 'plan', flash: it.kind === 'flash', cuffs: it.kind === 'cuffs' };
      return;
    }
    const ex = this.EXITS.findIndex((e) => e.x === px && e.y === py);
    if (ex >= 0) {
      // stop square on the threshold; opening it is the next press, never this one.
      // doorFree only holds while you are actually walking off it: turn round
      // on the tile and come to rest and the door asks again.
      if (this.atDoor !== ex && (this.doorFree !== ex || !p.dir)) { this.atDoor = ex; this.doorFree = -1; p.dir = 0; p.want = 0; p.x = px + 0.5; p.y = py + 0.5; }
    } else if (this.atDoor >= 0 || this.doorFree >= 0) { this.atDoor = -1; this.doorFree = -1; }
    if (this.frame % 4 === 0) this.pdist = bfs(this.g, px, py);
    // The guards hold while you stand at a door, the way they hold for a
    // pickup: JC's son was caught working out which door it was. The clock
    // does not — the floor is still timed, so a door is not a place to hide.
    if (this.atDoor >= 0) { if (this.secs <= 0) this.endSpawn('timeout'); return; }
    for (const gd of this.guards) {
      if (gd.out) continue;                                           // put down for good
      if (gd.stun > 0) { gd.stun -= TICK; gd.chase = 0; continue; }   // blinded: stands there
      this.guardStep(gd, px, py);
      const cdx = gd.x - p.x, cdy = gd.y - p.y;
      // in his colleague's uniform you can walk straight into him
      if (p.disguise <= 0 && cdx * cdx + cdy * cdy < 0.3025) { this.endSpawn('caught'); return; }   // 0.55 squared
    }
    if (this.secs <= 0) this.endSpawn('timeout');
  }
  nearestGuard(maxD2) {
    const p = this.p; let best = null;
    for (const gd of this.guards) { if (gd.out) continue; const dx = gd.x - p.x, dy = gd.y - p.y, d2 = dx * dx + dy * dy; if (d2 <= maxD2 && (!best || d2 < best.d2)) best = { gd, d2 }; }
    return best && best.gd;
  }
  tryFlash() {
    const p = this.p;
    // THE UNIFORM FIRST. Zip cuffs only go on a guard who has not seen you:
    // close enough to reach (a tile and a half) and not already coming for you.
    // That is what makes the two tools different jobs rather than two buttons
    // for the same one: the flare is for a guard who HAS seen you, and this is
    // for one who has not. He is out of the run and you are wearing his uniform
    // for twelve seconds, which is long enough to cross a floor nobody is
    // looking at and not long enough to be a way of life.
    if (p.cuffs) {
      const gd = this.nearestGuard(2.25);   // 1.5 tiles, squared
      if (gd && gd.chase <= 0) {
        gd.out = true; gd.chase = 0; p.cuffs = false; p.disguise = UNIFORM_SECS; this.tookAt = this.frame;
        return;
      }
    }
    // A carried charge goes first, and only when a guard is within three tiles —
    // close enough to matter — so it is never spent on an empty press. It puts
    // that guard down for the rest of the run.
    if (this.carried > 0) {
      const gd = this.nearestGuard(9);   // 3 tiles, squared
      if (gd) { gd.out = true; gd.chase = 0; this.carried--; this.flashesUsed++; this.flashAt = this.frame; return; }
    }
    // The flash found on the floor: a six-second blind of the nearest guard,
    // unchanged, and spent on the press whether or not one is near.
    if (p.flash) {
      const gd = this.nearestGuard(20.25);   // 4.5 tiles, squared
      p.flash = false; this.flashAt = this.frame;
      if (gd) { gd.stun = FLASH_STUN; gd.chase = 0; }
    }
  }
  guardStep(gd, px, py) {
    const gx = Math.floor(gd.x), gy = Math.floor(gd.y);
    let sees = false;
    // one of the staff, as far as he is concerned
    if (this.p.disguise > 0) { if (gd.chase > 0) gd.chase -= TICK; }
    else if (gx === px || gy === py) {
      const dx = Math.sign(px - gx), dy = Math.sign(py - gy), n = Math.abs(px - gx) + Math.abs(py - gy);
      if (n <= this.D.sight) { sees = true; for (let i = 1; i < n; i++) if (!this.open(gx + dx * i, gy + dy * i)) { sees = false; break; } }
    }
    if (sees) { gd.chase = 3; if (this.alarm <= 0) this.alarm = 0.6; } else if (gd.chase > 0) gd.chase -= TICK;
    if (this.atCenter(gd)) {
      const opts = [1, 2, 3, 4].filter((k) => this.canGo(gd, k)), back = ((gd.dir + 1) % 4) + 1;
      let choice;
      if (gd.chase > 0 && this.pdist) {
        const best = opts.reduce((b, k) => { const d = this.pdist[gy + DIRS[k][1]][gx + DIRS[k][0]]; return d >= 0 && (!b || d < b.d) ? { k, d } : b; }, null);
        choice = best ? best.k : gd.dir;
      } else {
        const fwd = opts.filter((k) => k !== back);
        choice = fwd.length ? fwd[Math.floor(this.rand() * fwd.length)] : back;
        if (fwd.includes(gd.dir) && this.rand() < 0.6) choice = gd.dir;
      }
      if (choice !== gd.dir) { gd.x = gx + 0.5; gd.y = gy + 0.5; gd.dir = choice; }
    }
    if (!this.canGo(gd, gd.dir) && this.atCenter(gd)) { gd.x = gx + 0.5; gd.y = gy + 0.5; gd.dir = ((gd.dir + 1) % 4) + 1; }
    this.move(gd, gd.dir, gd.chase > 0 ? this.D.chase : this.D.patrol);
  }
  endSpawn(outcome) {
    const carried = this.p.carrying;
    if (outcome === 'escaped') this.banked += carried;
    this.results.push({ outcome, cash: outcome === 'escaped' ? carried : 0, lost: outcome === 'escaped' ? 0 : carried, secs: Math.max(0, this.secs) });
    this.outcome = outcome; this.spawnNo++;
    if (outcome === 'wrongExit' || this.spawnNo >= SPAWNS) this.state = 'over';
    else { this.state = 'between'; this.newSpawn(); }
  }
  hash() { let h = 0; const mix = (v) => { h = (Math.imul(h ^ Math.round(v * 1000), 16777619) >>> 0); }; mix(this.p.x); mix(this.p.y); mix(this.banked); mix(this.frame); this.guards.forEach((g) => { mix(g.x); mix(g.y); }); return h; }
}
export { mulberry32, GW, GH, TICK, SPAWNS, PICKUP_FRAMES, DIFF, FLASH_STUN, UNIFORM_SECS, DIRS, ENTRANCE, EXITS, ITEM_KINDS, gridOf, buildMaze, bfs, Sim };

// Replay a recorded run. The log is exactly what Sim.step wrote — [frame, dir,
// go] at every input change — so feeding it back frame by frame reproduces the
// run move for move: a run can be checked from what the phone did, never from what it says it scored.
export function replayRun(seed, difficulty, log, opts = {}, maxFrames = 60 * 60 * 12) {
  const sim = new Sim(seed, difficulty, opts);
  let i = 0, dir = 0, go = false;
  for (let f = 0; f < maxFrames && sim.state !== 'over'; f++) {
    while (i < log.length && log[i][0] <= f) { dir = log[i][1]; go = !!log[i][2]; i++; }
    sim.step(dir, go);
  }
  return sim;
}
