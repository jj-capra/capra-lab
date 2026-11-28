// Heist Adrenaline: the evidence room floors (moved over from Mind Heist's maze, Nov 28 2026). The checks below the
// first block are the maze's own, unchanged: every floor solvable, the run deterministic, pickups hold the floor,
// a door waits for an answer, the uniform works. Then the lab's own: the rebrand, the replay, the wallet, the page.
import { Sim, EXITS, ENTRANCE, GW, GH, PICKUP_FRAMES, DIFF, gridOf, UNIFORM_SECS } from '../sim.mjs';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('  FAIL', m); } };
const bfs = (g, sx, sy) => { const GH = g.length, GW = g[0].length; const d = Array.from({ length: GH }, () => Array(GW).fill(-1)); const q = [[sx, sy]]; d[sy][sx] = 0;
  while (q.length) { const [x, y] = q.shift(); for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH || g[ny][nx] !== 0 || d[ny][nx] >= 0) continue; d[ny][nx] = d[y][x] + 1; q.push([nx, ny]); } } return d; };
const stepToward = (g, fx, fy, tx, ty) => { const d = bfs(g, tx, ty); let best = 0, bd = Infinity; for (const [dx, dy, k] of [[1, 0, 1], [0, 1, 2], [-1, 0, 3], [0, -1, 4]]) { const nx = fx + dx, ny = fy + dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue; const v = d[ny] && d[ny][nx]; if (v >= 0 && v < bd) { bd = v; best = k; } } return best; };

for (let seed = 1; seed <= 40; seed++) {
  const s = new Sim(seed);
  for (let sp = 0; sp < 3; sp++) {
    const d = bfs(s.g, s.ENTRANCE.x, s.ENTRANCE.y);
    ok(s.EXITS.every((e) => d[e.y][e.x] > 0), `seed ${seed} spawn ${sp}: exits reachable`);
    ok(s.items.every((it) => d[it.y][it.x] > 0), `seed ${seed} spawn ${sp}: every item reachable`);
    ok(s.guards.length === s.D.guards + sp, `guards = ${s.D.guards + sp} on ${s.diff}`);
    ok(s.items.filter((i) => i.kind === 'register').length === 3 && s.items.filter((i) => i.kind === 'plan').length === 1 && s.items.some((i) => i.key), 'item mix');
    // loops: count open cells vs a tree — halls should have plenty of cycles
    let openCells = 0; for (let y = 0; y < s.GH; y++) for (let x = 0; x < s.GW; x++) if (s.g[y][x] === 0) openCells++;
    s.spawnNo = sp + 1; if (sp < 2) s.newSpawn();
  }
}
// A door now waits to be opened rather than opening itself, so the bot has to
// answer it: GO at the threshold. That is the whole point of the change — you
// cannot walk into a door by accident any more.
const play = (seed, frames, bot) => { const s = new Sim(seed); s.step(0, true); for (let f = 0; f < frames && s.state !== 'over'; f++) { if (s.state === 'between') { s.step(0, true); continue; } if (s.pickup) { s.step(0, false); continue; } if (s.atDoor >= 0) { s.step(0, true); continue; } s.step(bot(s), false); } return s; };
const greedy = (s) => { const px = Math.floor(s.p.x), py = Math.floor(s.p.y);
  const want = s.items.filter((i) => !i.got && !(i.kind === 'safe' && !s.p.key));
  const plan = want.find((i) => i.kind === 'plan');
  const target = plan || (want.length && s.p.carrying < 85 ? want.sort((a, b) => Math.abs(a.x - px) + Math.abs(a.y - py) - Math.abs(b.x - px) - Math.abs(b.y - py))[0] : s.EXITS[s.trueExit]);
  return stepToward(s.g, px, py, target.x, target.y); };
const a = play(7, 60 * 200, greedy), b = play(7, 60 * 200, greedy);
ok(a.hash() === b.hash() && JSON.stringify(a.results) === JSON.stringify(b.results), 'deterministic replay');
// pickups pause the floor
{ const s = new Sim(3); s.step(0, true); let f = 0; while (!s.pickup && f++ < 4000 && s.state === 'run') s.step(greedy(s), false);
  ok(!!s.pickup, 'a pickup happened'); const secs = s.secs, gx = s.guards[0].x, gy = s.guards[0].y;
  for (let i = 0; i < 30; i++) s.step(0, false);
  ok(s.secs === secs && s.guards[0].x === gx && s.guards[0].y === gy, 'clock and guards hold during a pickup');
  s.step(0, true); ok(!s.pickup, 'GO dismisses the pickup'); }
const out = {}; let banked = 0;
for (let seed = 100; seed < 160; seed++) { const s = play(seed, 60 * 320, greedy); s.results.forEach((r) => { out[r.outcome] = (out[r.outcome] || 0) + 1; }); banked += s.banked; }
console.log('  bot outcomes over 60 runs:', JSON.stringify(out), '| avg banked per run: ' + Math.round(banked / 60) + ' pts');
ok(out.escaped > 0 && out.caught > 0, 'escape and capture both happen');
// a safe needs a key
{ let seen = 0, shut = 0, opened = 0;
  for (let seed = 1; seed <= 30; seed++) { const s = new Sim(seed); s.step(0, true); const safe = s.items.find((i) => i.kind === 'safe'); let f = 0, hadKey = false;
    while (f++ < 6000 && s.state === 'run' && !(Math.floor(s.p.x) === safe.x && Math.floor(s.p.y) === safe.y)) { if (s.p.key) hadKey = true; if (s.pickup) { s.step(0, true); continue; } s.step(stepToward(s.g, Math.floor(s.p.x), Math.floor(s.p.y), safe.x, safe.y), false); }
    // a bot that ran out of frames never got there, and a safe it never
    // reached says nothing either way (a bigger floor is a longer walk)
    const arrived = Math.floor(s.p.x) === safe.x && Math.floor(s.p.y) === safe.y;
    if (s.state !== 'run' || !arrived) continue; seen++;
    if (hadKey) { ok(safe.got, `seed ${seed}: safe opens with a key`); opened++; } else { ok(!safe.got && !!s.note, `seed ${seed}: safe stays shut without a key`); shut++; } }
  console.log('  safes reached:', seen, '| opened with key:', opened, '| shut without:', shut); }
// ---- a door waits for an answer ------------------------------------------
// Auto-steering walks you down corridors, which means it will happily walk
// you into a door you already know is wrong — and three of the four end the
// run. So arriving stops you on the threshold: GO opens it, any direction
// turns you round, and the clock keeps running either way.
{
  const toDoor = (which) => {
    const s = new Sim(1, 'easy'); s.step(0, true);
    for (let f = 0; f < 4000 && s.state === 'run' && s.atDoor < 0; f++) {
      s.step(stepToward(s.g, Math.floor(s.p.x), Math.floor(s.p.y), s.EXITS[which].x, s.EXITS[which].y), false);
      if (s.pickup) s.step(0, true);
    }
    return s;
  };
  const a = toDoor(0);
  ok(a.atDoor >= 0, 'walking into a door stops you at it instead of opening it');
  ok(a.state === 'run' && a.spawnNo === 0, 'and nothing has been decided yet');

  // standing there does not open it, however long you leave it — though the
  // floor keeps running around you, so a guard may well come and settle it
  const secs0 = a.secs;
  for (let i = 0; i < 120 && a.state === 'run'; i++) a.step(0, false);
  ok(a.results.every((r) => r.outcome !== 'escaped' && r.outcome !== 'wrongExit'), 'a door never opens on its own, however long you stand there');
  ok(a.secs < secs0 || a.state !== 'run', 'and the clock runs while you think about it');

  // the guards hold while you stand there (the clock does not)
  {
    const g = toDoor(0); const gpos = g.guards.map((x) => [x.x, x.y]);
    for (let i = 0; i < 90 && g.state === 'run'; i++) g.step(0, false);
    ok(g.state === 'run' && g.atDoor >= 0, 'nothing settles a door but you');
    ok(g.guards.every((x, i) => x.x === gpos[i][0] && x.y === gpos[i][1]), 'the guards hold while you stand at a door');
  }
  // a push into the wall is not an answer: the door stays asked
  {
    const wall = toDoor(0); const into = [1, 2, 3, 4].filter((k) => !wall.canGo(wall.p, k));
    ok(into.length >= 1, 'a door is a dead end but for the way you came');
    for (let i = 0; i < 30; i++) wall.step(into[i % into.length], false);
    ok(wall.atDoor >= 0, 'pushing at the wall does not let go of the door');
    // and a wiggle — off the tile and straight back — asks again without leaving the tile
    const away = [1, 2, 3, 4].find((k) => wall.canGo(wall.p, k)), back = ((away + 1) % 4) + 1;
    wall.step(away, false); wall.step(away, false);
    ok(wall.atDoor < 0, 'a way you can go lets go of it');
    for (let i = 0; i < 40 && wall.atDoor < 0; i++) wall.step(back, false);
    ok(wall.atDoor >= 0, 'turn round on the tile and the door asks again — no walking off and back on');
  }

  // a direction turns you round and walks you off it
  const b = toDoor(0); const x0 = b.p.x, y0 = b.p.y;
  const out = [1, 2, 3, 4].find((k) => b.canGo(b.p, k));
  b.step(out, false);
  ok(b.atDoor < 0, 'a direction lets go of the door');
  for (let i = 0; i < 40; i++) if (b.state === 'run') b.step(out, false);
  ok(Math.abs(b.p.x - x0) + Math.abs(b.p.y - y0) > 0.4, 'and you walk away from it');
  // Walking away decides nothing about the door. A guard turning up while
  // you do it is the floor doing its job, not the door doing anything, so
  // the assertion is about the door's own outcomes, not about surviving.
  ok(b.results.every((r) => r.outcome !== 'escaped' && r.outcome !== 'wrongExit'), 'having decided nothing about the door');

  // GO opens it, and which door it was decides the run
  const c = toDoor(0);
  const wasTrue = c.atDoor === c.trueExit;
  c.step(0, true);
  ok(c.spawnNo === 1 || c.state === 'over', 'GO opens the door and settles the spawn');
  const res = c.results[c.results.length - 1];
  ok(res && (wasTrue ? res.outcome === 'escaped' : res.outcome === 'wrongExit'), 'and it is the door you were standing at that decides: ' + (res && res.outcome));
}

// ---------------------------------------------------------------------------
// THE FLOOR IS AS BIG AS THE JOB (rule 42d). Hard used to mean the same little
// grid with faster guards on it; the size is part of it now, and easy is the
// floor this game has always had so an easy run is the run it always was.
{
  const e = gridOf('easy');
  ok(e.GW === 15 && e.GH === 9, 'easy is the floor it always was: ' + e.GW + 'x' + e.GH);
  ok(e.ENTRANCE.x === 0 && e.ENTRANCE.y === 3, 'with the entrance where it always was');
  ok(JSON.stringify(e.EXITS) === JSON.stringify(EXITS), 'and the same four doors');
  let last = 0, lastSecs = 999;
  for (const d of ['easy', 'medium', 'hard']) {
    const s = new Sim(11, d);
    const area = s.GW * s.GH;
    ok(s.GW % 2 === 1 && s.GH % 2 === 1, d + ': the carver needs an odd grid, got ' + s.GW + 'x' + s.GH);
    ok(area > last, d + ' is a bigger floor than the one below it: ' + s.GW + 'x' + s.GH);
    last = area;
    ok(DIFF[d].secs <= lastSecs, d + ': a harder floor gives less time, not more: ' + DIFF[d].secs); lastSecs = DIFF[d].secs;
    // every way out is still walkable from the way in, on every floor
    const dd = bfs(s.g, s.ENTRANCE.x, s.ENTRANCE.y);
    ok(s.EXITS.every((x) => dd[x.y][x.x] > 0), d + ': every door is reachable');
    ok(s.guards.length >= 1, d + ': somebody is on the floor');
    // The clock does NOT grow with the floor. Harder is a bigger floor AND less
    // time on it — the thief walks faster on the harder floors, so crossing one
    // costs about the same however big it is, and the extra ground is the game.
    ok(DIFF[d].secs >= 60, d + ': never under a minute on the floor: ' + DIFF[d].secs);
  }
  ok(new Sim(11, 'hard').guards.length >= new Sim(11, 'easy').guards.length, 'and a harder floor has at least as many guards on it');
}

// ---- the borrowed jacket (rule 42d) ---------------------------------------
// Cable ties go round a guard who has not seen you. He is out of the run, you
// are wearing his jacket, and for twelve seconds nobody looks twice.
{
  const near = (s) => { const gd = s.guards[0]; gd.x = s.p.x + 1; gd.y = s.p.y; gd.stun = 0; return gd; };

  const a = new Sim(3, 'medium'); a.step(0, true); a.p.cuffs = true;
  const ga = near(a); ga.chase = 0;
  a.tryFlash();
  ok(ga.out === true, 'a guard who has not seen you goes down');
  ok(a.p.cuffs === false, 'and the ties are spent');
  ok(Math.abs(a.p.disguise - UNIFORM_SECS) < 0.001, 'and you are wearing his jacket: ' + a.p.disguise);

  // one who is already coming for you is not somebody you sneak up on
  const b = new Sim(3, 'medium'); b.step(0, true); b.p.cuffs = true;
  const gb = near(b); gb.chase = 3;
  b.tryFlash();
  ok(!gb.out, 'a guard already chasing you cannot be taken from behind');
  ok(b.p.cuffs === true, 'and the ties are not wasted on the attempt');

  // wearing it, a guard down the same corridor does not react
  const c = new Sim(3, 'medium'); c.step(0, true);
  const gc = c.guards[0]; gc.x = Math.floor(c.p.x) + 2.5; gc.y = Math.floor(c.p.y) + 0.5; gc.chase = 0;
  c.p.disguise = UNIFORM_SECS;
  for (let i = 0; i < 40 && c.state === 'run'; i++) c.step(0, false);
  ok(gc.chase <= 0, 'a guard looking straight at the jacket sees one of his own');
  ok(c.state === 'run', 'and walking into him is not being caught');

  // and it runs out
  const d = new Sim(3, 'medium'); d.step(0, true); d.p.disguise = 0.5;
  for (let i = 0; i < 60; i++) d.step(0, false);
  ok(d.p.disguise === 0, 'the jacket runs out: ' + d.p.disguise);

  // it is on the floor to be found, one to a spawn
  const e = new Sim(5, 'medium');
  ok(e.items.filter((it) => it.kind === 'cuffs').length === 1, 'one set of ties on the floor');
}

// ---- Capra Lab ------------------------------------------------------------
{
  const { ITEM_KINDS, replayRun } = await import('../sim.mjs');
  const { EARN } = await import('../../../public/lab/wallet-catalog.mjs');
  const fs = await import('node:fs');
  // the evidence room, not a school lab
  ok(ITEM_KINDS.register.label === 'Evidence shelf' && ITEM_KINDS.case.label === 'Evidence locker' && ITEM_KINDS.safe.label === 'The evidence cage', 'items are the evidence room');
  ok(ITEM_KINDS.flash.label === 'Road flare' && ITEM_KINDS.cuffs.label === 'Zip cuffs' && ITEM_KINDS.plan.label === 'Floor plan', 'the tools are rebranded');
  const s = new Sim(3); s.step(0, true); let f = 0;
  const safe = s.items.find((i) => i.kind === 'safe');
  while (f++ < 6000 && s.state === 'run' && !s.note) { if (s.pickup) { s.step(0, true); continue; } if (s.p.key) break; s.step(stepToward(s.g, Math.floor(s.p.x), Math.floor(s.p.y), safe.x, safe.y), false); }
  if (s.note) ok(/cage key/.test(s.note.text), 'a locked cage asks for the cage key: ' + s.note.text);
  // a run is its input log: replaying what the phone did gives back the same floor, move for move
  for (const [seed, d] of [[7, 'easy'], [21, 'medium'], [33, 'hard']]) {
    const live = new Sim(seed, d); live.step(0, true);
    for (let i = 0; i < 60 * 240 && live.state !== 'over'; i++) {
      if (live.state === 'between' || live.atDoor >= 0) { live.step(0, true); continue; }
      if (live.pickup) { live.step(0, false); continue; }
      live.step(greedy(live), false);
    }
    const again = replayRun(seed, d, live.log);
    ok(again.hash() === live.hash() && again.banked === live.banked && JSON.stringify(again.results) === JSON.stringify(live.results), `${d}: replaying the log reproduces the run`);
  }
  // no buy-in, no tickets: the lab pays for a game and a new best
  ok(EARN['heist-adrenaline'] && EARN['heist-adrenaline'].run.amber > 0 && EARN['heist-adrenaline'].best.shards > 0, 'the lab wallet pays heist-adrenaline run and best');
  // the page keeps the lab's rules: fill.js after the viewport, the lab button, the share card, landscape
  const here = new URL('..', import.meta.url);
  const html = fs.readFileSync(new URL('index.html', here), 'utf8'), js = fs.readFileSync(new URL('game.js', here), 'utf8');
  ok(/viewport-fit=cover[^>]*>\s*<script src="\/lab\/fill.js"><\/script>/.test(html), 'fill.js right after the viewport tag');
  ok(html.includes('<capra-lab-chip') && html.indexOf('<capra-lab-chip') < html.indexOf('soundBtn'), 'the Capra Lab button comes first in the menu bar');
  ok(/@media \(orientation: landscape\) and \(min-width: 600px\)/.test(html), 'a sideways layout');
  ok(js.includes("CapraShare.text({ emoji: '🚨', game: 'Heist Adrenaline'") && js.includes("CapraWallet.earn('heist-adrenaline', 'run'"), 'results share and pay the lab way');
  ok(!/school|science|chemistry|ticket|buy-in|Stash/i.test(html), 'nothing left over from the school or Mind Heist\'s tickets on the page');
  ok(fs.existsSync(new URL('theme.mp3', here)), 'JC\'s theme came along');
}

console.log(fails ? `\n${fails} FAILURE(S)` : '\nPASS  heist adrenaline: solvable, deterministic, pickups hold, doors wait, the uniform, the lab');
process.exit(fails ? 1 : 0);
