// Ball IQ: every term holds together and every play runs (Nov 29 2026).
import { readFileSync } from 'node:fs';
import { TRACKS, allTerms } from '../plays.mjs';
import { runToEnd, PlayRun } from '../court.mjs';
import { EARN } from '../../../public/lab/wallet-catalog.mjs';

let fails = 0;
const ok = (c, m) => { if (c) console.log('  ok   ' + m); else { fails++; console.log('  FAIL ' + m); } };
const here = new URL('..', import.meta.url);

// ---- the playbook
const terms = allTerms();
ok(Object.keys(TRACKS).join() === 'o,d', 'two tracks, offense and defense');
for (const [k, tr] of Object.entries(TRACKS)) {
  ok(tr.levels[0].name === 'The Basics', `${tr.name} starts with The Basics`);
  tr.levels.forEach((lv, i) => {
    ok(lv.terms.length >= 5 && lv.intro && lv.blurb, `${tr.name} ${i + 1} (${lv.name}): ${lv.terms.length} terms, an intro`);
    for (const t of lv.terms) {
      // the choices a name question gets: the term and three others from the level (or its own list)
      const others = lv.terms.filter((x) => x !== t && !(t.not || []).includes(x.name) && !(x.not || []).includes(t.name));
      if (t.opts) ok(t.opts.length === 4 && new Set(t.opts).size === 4 && t.opts.includes(t.name), `${t.name}: its own four choices include it`);
      else ok(others.length >= 3, `${t.name}: three other terms to choose from`);
      for (const n of t.not || []) ok(lv.terms.some((x) => x.name === n), `${t.name}: "not ${n}" is a term in its level`);
    }
  });
}
ok(terms.some((t) => t.name === 'Cut') && terms.some((t) => t.name === 'Press'), 'the basics JC named: what is a cut, what is a press');
ok(new Set(terms.map((t) => t.id)).size === terms.length, 'every term id is unique');
ok(new Set(terms.map((t) => t.name)).size === terms.length, 'every term name is unique');
for (const t of terms) {
  if (!(t.def && t.def.length > 20 && /[.!]$/.test(t.def) && t.q && t.q.endsWith('?'))) ok(false, `${t.name}: a definition and a question`);
  if (/\bmeters?\b|\bmetres?\b|\bkm\b|\bcm\b/i.test(t.def)) ok(false, `${t.name}: US measures only`);
}
ok(terms.every((t) => t.def && t.q), 'every term has a definition and a question');

// ---- every play runs, both ways, and stays on the floor
let bad = 0;
for (const t of terms) {
  for (const mirror of [false, true]) {
    try {
      const r = runToEnd(t.play, { mirror });
      const full = t.play.court === 'full';
      for (const a of Object.values(r.actors)) {
        const [x, y] = a.pos;
        if (![x, y].every(Number.isFinite) || Math.abs(x) > 26 || y < -1.5 || y > (full ? 88 : 35)) throw new Error(`${a.id} off the picture at ${x.toFixed(1)},${y.toFixed(1)}`);
      }
      for (const w of t.watch || []) if (!r.actors[w]) throw new Error(`watches ${w}, who isn't on the floor`);
      if (t.read) {
        if (!(t.read.stop > 0 && t.read.stop < t.play.beats.length)) throw new Error('the read stops outside the play');
        const p = new PlayRun(t.play, { mirror }); const at = p.stopAt(t.read.stop);
        while (p.time < at - 20) p.step(Math.min(1 / 60, (at - p.time - 10) / 1000));
        if (p.next > t.read.stop) throw new Error('the play went past the decision');
      }
    } catch (e) { bad++; console.log(`  FAIL ${t.track}${t.level + 1} ${t.name}${mirror ? ' (mirrored)' : ''}: ${e.message}`); }
  }
}
ok(bad === 0, `all ${terms.length} plays run to the end, both sides of the floor, on the picture`);
const reads = terms.filter((t) => t.read);
ok(reads.length >= 6, `${reads.length} read-and-react questions`);
for (const t of reads) ok(t.read.opts.length === 4 && new Set(t.read.opts).size === 4 && t.read.q.endsWith('?') && t.read.why, `${t.name}: its read has four choices and a why`);

// ---- the automatic defense
{
  const r = runToEnd({ cast: { 1: 'top', 2: 'lw', 3: 'rw', 4: 'lc', 5: 'rc' }, d: 'man', ball: '1', beats: [{ t: 900, p: '3' }] });
  const x2 = r.actors.x2.pos;
  ok(x2[0] > -14 && x2[1] < 17, 'man-to-man: the far-side defender sags to help when the ball swings away');
  const z = runToEnd({ cast: { 1: 'top', 2: 'lw', 3: 'rw', 4: 'lc', 5: 'rc' }, d: 'z23', ball: '1', beats: [{ t: 800, p: '2' }, { t: 800, p: '4' }] });
  const near = Object.values(z.actors).filter((a) => a.id[0] === 'x').map((a) => Math.hypot(a.pos[0] - z.actors['4'].pos[0], a.pos[1] - z.actors['4'].pos[1])).sort((a, b) => a - b)[0];
  ok(near < 5, 'a zone: someone steps out to the ball in the corner');
}

// ---- football (Nov 29 2026: "Now make one for football. So ball IQ splits into asking which sport first")
{
  const { TRACKS: FB } = await import('../football.mjs');
  const { runFieldToEnd, FieldRun, FIELD } = await import('../field.mjs');
  const fterms = [];
  for (const [k, tr] of Object.entries(FB)) tr.levels.forEach((lv, i) => lv.terms.forEach((t) => fterms.push({ track: k, level: i, lv, ...t })));
  ok(Object.keys(FB).join() === 'o,d' && FB.o.levels[0].name === 'The Basics' && FB.d.levels[0].name === 'The Basics', 'football: offense and defense, each starting with The Basics');
  ok(new Set(fterms.map((t) => t.name)).size === fterms.length && new Set(fterms.map((t) => t.id)).size === fterms.length, `football: ${fterms.length} terms, names and ids unique`);
  for (const [k, tr] of Object.entries(FB)) tr.levels.forEach((lv, i) => ok(lv.terms.length >= 5 && lv.intro && lv.blurb, `football ${tr.name} ${i + 1} (${lv.name}): ${lv.terms.length} terms`));
  let fbad = 0;
  for (const t of fterms) {
    const others = t.lv.terms.filter((x) => x !== t && !(t.not || []).includes(x.name) && !(x.not || []).includes(t.name));
    if (t.opts ? !(t.opts.length === 4 && new Set(t.opts).size === 4 && t.opts.includes(t.name)) : others.length < 3) { fbad++; console.log(`  FAIL football ${t.name}: not four good choices`); }
    if (!(t.def && /[.!]$/.test(t.def) && t.q && t.q.endsWith('?'))) { fbad++; console.log(`  FAIL football ${t.name}: a definition and a question`); }
    if (/\bmeters?\b|\bmetres?\b/i.test(t.def)) { fbad++; console.log(`  FAIL football ${t.name}: US measures only`); }
    for (const mirror of [false, true]) {
      try {
        const r = runFieldToEnd(t.play, { mirror });
        for (const a of Object.values(r.actors)) {
          const [x, y] = a.pos;
          if (![x, y].every(Number.isFinite) || Math.abs(x) > 27.7 || y < FIELD.Y0 || y > FIELD.Y1) throw new Error(`${a.id} off the picture at ${x.toFixed(1)},${y.toFixed(1)}`);
        }
        for (const w of t.watch || []) if (!r.actors[w]) throw new Error(`watches ${w}, who isn't on the field`);
        const n = (side) => Object.keys(t.play.cast).filter((id) => r.actors[id] && (side === 'd') === ['de1', 'de2', 'dt1', 'dt2', 'nt', 'wlb', 'mlb', 'slb', 'ilb1', 'ilb2', 'olb1', 'olb2', 'cb1', 'cb2', 'nb', 'db', 'fs', 'ss', 'd1', 'd2'].includes(id)).length;
        if (n('o') !== 11 || n('d') !== 11) throw new Error(`${n('o')} on offense and ${n('d')} on defense, not 11 and 11`);
        if (t.read) {
          if (!(t.read.stop > 0 && t.read.stop < t.play.beats.length && t.read.opts.length === 4 && t.read.why)) throw new Error('a read needs a stop inside the play, four choices and a why');
          const p = new FieldRun(t.play, { mirror }); const at = p.stopAt(t.read.stop);
          while (p.time < at - 20) p.step(Math.min(1 / 60, (at - p.time - 10) / 1000));
          if (p.next > t.read.stop) throw new Error('the play went past the decision');
        }
      } catch (e) { fbad++; console.log(`  FAIL football ${t.track}${t.level + 1} ${t.name}${mirror ? ' (mirrored)' : ''}: ${e.message}`); }
    }
  }
  ok(fbad === 0, `football: all ${fterms.length} plays run both ways, 11 on 11, on the picture, with good choices`);
  // the action camera (Dec 11 2026, JC: "It needs to zoom in on snap. I want way closer action camera shot."): every
  // play filmed through the 3D board's football camera (board3d.js frameCam, three.js math without a screen) in the
  // upright and the sideways boards: the players the question is about always in the picture, the ball too unless the
  // camera is following a circled player away from it, the circled players' whole paths when the question comes up,
  // much closer than the fixed camera that framed the whole play, and a push in on the snap
  {
    const THREE = await import('three');
    const { Stage } = await import('../board3d.js');
    const lamp = () => ({ position: new THREE.Vector3(), target: { position: new THREE.Vector3() } });
    const world = { u: 1 / 3, key: lamp(), rim: lamp(), W: (x, y) => [x, -y] };
    const stage = (w, h) => Object.assign(Object.create(Stage.prototype), { cam: new THREE.PerspectiveCamera(30, 1, 1, 3000), pv: new THREE.Matrix4(), frameKey: '', size: [w, h] });
    const boards = [[361, 289], [560, 370]].map(([w, h]) => ({ w, h, st: stage(w, h) }));
    const yardPx = (st) => { const t = st.tgt, a = st.P3(t.x - 0.5, -t.z, 0, world.W), b = st.P3(t.x + 0.5, -t.z, 0, world.W); return Math.hypot(b[0] - a[0], b[1] - a[1]); };
    const extent = (play, mirror) => {   // what the fixed camera framed: everywhere anybody or the ball went (game.js extentOf)
      const r = new FieldRun(play, { mirror }), e = [Infinity, -Infinity, Infinity, -Infinity];
      const add = (p) => { e[0] = Math.min(e[0], p[0]); e[1] = Math.max(e[1], p[0]); e[2] = Math.min(e[2], p[1]); e[3] = Math.max(e[3], p[1]); };
      for (;;) { for (const a of Object.values(r.actors)) add(a.pos); add(r.ball); if (r.done) break; r.step(1 / 20); }
      return e;
    };
    let cbad = 0; const closer = [], snapPunch = [];
    for (const t of fterms) for (const mirror of [false, true]) {
      const old = stage(361, 289); old.frame('field', 361, 289, world, extent(t.play, mirror));
      const oldPx = yardPx(old);
      const r = new FieldRun(t.play, { mirror });
      let err = null, pre = null;
      while (!r.done && !err) {
        r.step(1 / 30);
        for (const b of boards) {
          b.st.frameCam(b.w, b.h, world, r.cam);
          const inside = (p) => { const q = b.st.P3(p[0], p[1], 0, world.W); return q && q[0] >= 0 && q[0] <= b.w && q[1] >= 0 && q[1] <= b.h; };
          for (const id of t.play.cam.ends && r.live ? t.play.cam.watch : r.framed()) if (r.actors[id] && !inside(r.actors[id].pos)) err = `${id} out of the picture at ${(r.time / 1000).toFixed(2)} s`;
          if (r.live && !r.subjects().length && !inside(r.ball)) err = `the ball out of the picture at ${(r.time / 1000).toFixed(2)} s`;
          if (b === boards[0]) {
            const px = yardPx(b.st);
            if (!r.live) pre = px;
            else { closer.push(px / oldPx); if (r.snapAt != null && r.time - r.snapAt > 900 && r.time - r.snapAt < 960 && pre) snapPunch.push(px / pre); }
          }
        }
      }
      // the question comes up a moment after the whistle (the board runs 350 ms past the end)
      if (!err) {
        r.step(0.35);
        for (const b of boards) {
          b.st.frameCam(b.w, b.h, world, r.cam);
          const inside = (p, k = 0) => { const q = b.st.P3(p[0], p[1], 0, world.W); return q && q[0] >= -k && q[0] <= b.w + k && q[1] >= -k && q[1] <= b.h + k; };
          for (const id of r.framed()) if (r.actors[id] && !inside(r.actors[id].pos)) err = `${id} out of the picture when the question comes up`;
          for (const tr of r.trails) if (tr.id && t.play.cam.watch.includes(tr.id)) for (const p of tr.pts) if (!inside(p, 8)) err = `${tr.id}'s path out of the picture when the question comes up`;
        }
      }
      if (err) { cbad++; console.log(`  FAIL football camera ${t.track}${t.level + 1} ${t.name}${mirror ? ' (mirrored)' : ''}: ${err}`); }
    }
    closer.sort((a, b) => a - b); snapPunch.sort((a, b) => a - b);
    const med = closer[closer.length >> 1], punch = snapPunch[snapPunch.length >> 1];
    ok(cbad === 0, 'football camera: the circled players and the ball stay in the picture, both ways, upright and sideways');
    ok(med > 1.6, `football camera: ${med.toFixed(1)}x closer than the fixed camera that framed the whole play (median, during the play)`);
    ok(punch > 1.25, `football camera: it pushes in on the snap (${punch.toFixed(2)}x closer a second after it, median)`);
  }
  ok(fterms.some((t) => t.name === 'Cover 2') && fterms.some((t) => t.name === 'Slant') && fterms.some((t) => t.name === 'Blitz'), 'football: the official words (Cover 2, slant, blitz)');
  const html2 = readFileSync(new URL('index.html', here), 'utf8');
  ok(/id="sports"/.test(html2) && /WHICH SPORT\?/.test(html2) && !/id="sports"[^>]*hidden/.test(html2), 'Ball IQ opens by asking which sport');
}

// ---- the lab
ok(EARN['ball-iq'] && EARN['ball-iq'].level.amber > 0 && EARN['ball-iq'].perfect.shards > 0, 'the wallet pays a level and a perfect level');
const html = readFileSync(new URL('index.html', here), 'utf8'), js = readFileSync(new URL('game.js', here), 'utf8');
ok(/viewport-fit=cover[^>]*>\s*<script src="\/lab\/fill.js"><\/script>/.test(html), 'fill.js right after the viewport tag');
ok(html.indexOf('<capra-lab-chip') > 0 && html.indexOf('<capra-lab-chip') < html.indexOf('id="soundBtn"'), 'the Capra Lab button first in the menu bar');
ok(/@media \(orientation: landscape\) and \(min-width: 600px\)/.test(html), 'a sideways layout');
ok(/env\(safe-area-inset-top\)/.test(html) && /var\(--lab-h/.test(html), 'status bar and fill rules');
ok(js.includes("CapraShare.text({ emoji: sport.emoji, game: 'Ball IQ'") && js.includes("CapraWallet.earn('ball-iq', 'level'"), 'results share and pay the lab way');
ok(/CLOCK = 5\b/.test(js), 'five seconds on the clock');

console.log(fails ? `\n${fails} FAILURE(S)` : `\nPASS  ball iq: ${terms.length} terms, every play runs, the lab rules`);
process.exit(fails ? 1 : 0);
