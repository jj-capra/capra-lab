// You Toast: the field, the show, the toast breaking, the points and the lab's rules (Dec 9 2026).
import { readFileSync } from 'node:fs';
import * as L from '../logic.mjs';
import { EARN } from '../../../public/lab/wallet-catalog.mjs';

let fails = 0;
const ok = (c, m) => { if (c) console.log('  ok   ' + m); else { fails++; console.log('  FAIL ' + m); } };

// ---- the sea of toasters
const field = L.makeField(7), v = L.view(852, 393);
ok(field.length >= 110 && field.length <= 180, `a sea of toasters (${field.length})`);
ok(field.filter((t) => t.kind === 'golden').length === 3 && field.filter((t) => t.kind === 'mega').length === 1, 'three golden toasters and one Mega Toaster');
ok(['chrome', 'retro', 'party'].every((k) => field.some((t) => t.kind === k)), 'chrome, pastel and party toasters');
ok(Array.from({ length: L.ZONES }, (_, z) => field.filter((t) => t.zone === z).length).every((n) => n >= 3), 'every zone has toasters to burst');
ok(new Set(field.map((t) => t.row)).size === L.ROWS.length + 1, 'rows at every distance, near to far');
const near = L.project(L.baseCam(v), v, 0, 0, L.ROWS[0]), far = L.project(L.baseCam(v), v, 0, 0, L.ROWS[L.ROWS.length - 1]);
ok(near && far && near.y > far.y && near.s > far.s * 3 && near.y < v.H, 'near toasters stand lower and bigger, the nearest row on the screen');
ok(L.project(L.baseCam(v), v, 0, 0, 0.5) === null, 'nothing at the lens is drawn');

// ---- the show: it builds like fireworks
const show = L.makeShow(42, field, v);
const pops = show.filter((e) => e.kind === 'pop'), slices = (a, b) => pops.filter((e) => e.t >= a && e.t < b).reduce((s, e) => s + e.n, 0);
ok(show.every((e) => e.t >= 0 && e.t < L.HEAT_SECS), 'everything happens inside the 60 seconds');
ok(slices(50, 60) > slices(0, 10) * 5, `the finale spams toast (${slices(0, 10)} slices in the first ten seconds, ${slices(50, 60)} in the last ten)`);
ok([0, 10, 20, 30, 40].every((a) => slices(a + 10, a + 20) >= slices(a, a + 10) * 0.9), 'every ten seconds as busy as the last, or busier');
ok(show.filter((e) => e.kind === 'volley').length === L.VOLLEYS.length && show.filter((e) => e.kind === 'volley').every((e) => e.n >= 4), 'zones burst at the seams, a ripple of four or more toasters');
ok(show.some((e) => e.kind === 'shell' && e.mega) && show.some((e) => e.kind === 'allpop') && show.filter((e) => e.kind === 'mega').length === 3, 'the grand finale: the Mega Toaster, its loaf, then everything pops');
ok(show.filter((e) => e.kind === 'shell' && !e.mega).length >= 8 && show.filter((e) => e.kind === 'shell').every((e) => e.t >= 22), 'loaf shells from 22 seconds on');
ok(pops.filter((e) => e.lob).length >= 4 && pops.filter((e) => e.lob).every((e) => e.t >= 18), 'toast comes right at you from 18 seconds on');
ok(pops.filter((e) => e.golden).length >= 3, 'golden slices');
ok(L.PHASES.map((p) => p.t).every((t, i, a) => i === 0 || t > a[i - 1]) && show.filter((e) => e.kind === 'phase').length === L.PHASES.length, 'five phases, in order');
// a toaster glows red before it pops and never warms for two pops at once
const byToaster = new Map();
for (const e of show) if (e.id != null && (e.kind === 'pop' || e.kind === 'shell' || e.kind === 'mega')) { if (!byToaster.has(e.id)) byToaster.set(e.id, []); byToaster.get(e.id).push(e); }
let overlap = 0;
for (const list of byToaster.values()) { list.sort((a, b) => a.t - b.t); for (let i = 1; i < list.length; i++) if (list[i].t - list[i].warm < list[i - 1].t - 0.01 && list[i].kind !== 'mega') overlap++; }
ok(overlap === 0, 'a toaster warms up for one pop at a time');
ok(pops.every((e) => e.warm >= 0.5), 'every pop glows first (half a second or more)');
ok(JSON.stringify(L.makeShow(42, field, v)) === JSON.stringify(show), 'the same seed makes the same show');
ok(L.seaHeat(55) > L.seaHeat(30) && L.seaHeat(30) > L.seaHeat(2), 'the sea glows redder as the show goes on');

// ---- a launch: near and far toast both fill the sky and hang about as long
const ln = L.launchFor(v, field[0], 0.8, 2.2), lf = L.launchFor(v, field.find((t) => t.row === 9), 0.8, 2.2);
const top = (t, l) => { const p = L.project(L.baseCam(v), v, t.x, l.y0 + l.vy * l.vy / (2 * l.g), t.z); return p.y; };
ok(top(field[0], ln) > 0 && top(field.find((t) => t.row === 9), lf) > 0, 'the top of every arc stays on the screen');
ok(lf.apex > ln.apex * 2, 'far toast goes higher (in feet) so it reaches the same sky');

// ---- toast breaks like extra crisp toast
const rng = L.mulberry32(3), slice = L.slicePoly();
let worst = 0, counts = new Set(), minPts = 99;
for (let i = 0; i < 400; i++) {
  const parts = L.shatter(slice, 0, rng); counts.add(parts.length);
  worst = Math.max(worst, Math.abs(parts.reduce((s, p) => s + L.area(p), 0) - L.area(slice)) / L.area(slice));
  for (const p of parts) { minPts = Math.min(minPts, p.length); const bits = L.shatter(p, 1, rng); worst = Math.max(worst, Math.abs(bits.reduce((s, q) => s + L.area(q), 0) - L.area(p)) / L.area(p) * (bits.length ? 1 : 0)); }
}
ok(counts.has(2) && counts.has(3), 'a slice breaks into two or three pieces');
ok(worst < 0.04, `the pieces add back up to the slice (worst ${(worst * 100).toFixed(1)}%)`);
ok(minPts >= 6, 'every crack is rough, not a straight cut');
ok(L.shatter(slice, 2, rng).length === 0, 'a bit breaks into crumbs, nothing more');

// ---- points
ok(L.pointsFor({ level: 0, d: 6 }) === 100 && L.pointsFor({ level: 1, d: 6 }) === 150 && L.pointsFor({ level: 2, d: 6 }) === 250, 'a slice 100, a piece 150, a bit 250');
ok(L.pointsFor({ level: 0, d: 30 }) === 300, 'far toast pays three times');
ok(L.pointsFor({ level: 0, d: 6, combo: 50 }) === 500 && L.pointsFor({ level: 0, d: 6, combo: 4 }) === 100 && L.pointsFor({ level: 0, d: 6, combo: 5 }) === 200, 'the combo climbs from x1 to x5');
ok(L.pointsFor({ level: 0, d: 6, flaming: true }) === 200, 'flaming toast pays double');
ok(L.pointsFor({ golden: true, d: 6 }) === 2000 && L.pointsFor({ kind: 'loaf', d: 6 }) === 1500, 'a golden slice 2,000, a sniped loaf 1,500');
ok([2, 3, 4, 5, 6, 8].map(L.multiBonus).every((b, i, a) => i === 0 || b > a[i - 1]) && L.multiBonus(1) === 0, 'more at once, a bigger bonus');
ok(L.callout(2) === 'DOUBLE!' && L.callout(3) === 'TRIPLE!' && L.callout(4) === 'QUAD!' && L.callout(9) === 'TOAST-ASTROPHE!', 'DOUBLE!, TRIPLE!, QUAD! and beyond');

// ---- crumbs and fires
ok(L.CRUMBS.slice > L.CRUMBS.flop && L.fireAt(55) < L.fireAt(20) && L.fireMax(55) >= L.fireMax(20), 'blasting makes more crumbs than a flop; fires catch sooner in the finale');

// ---- the share
ok(L.shareRow([{ shots: 10, hits: 9, pts: 5 }, { shots: 10, hits: 5, pts: 4 }, { shots: 10, hits: 2, pts: 3 }, { shots: 0, hits: 0, pts: 0 }, { shots: 4, hits: 4, pts: 99 }, { shots: 3, hits: 3, pts: 1 }]) === '🟩🟨🟥⬛⚡🟩', 'the share row: 🟩 🟨 🟥 ⬛ by aim, ⚡ the best ten seconds');
ok(L.titleFor(0) === 'STILL BREAD' && L.titleFor(200000) === 'GOLDEN BROWN' && L.titleFor(1200000) === 'TOAST LEGEND', 'titles from Still Bread to Toast Legend');

// ---- the page and the lab
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), js = readFileSync(new URL('../game.js', import.meta.url), 'utf8');
ok(/viewport-fit=cover[^>]*>\s*<script src="\/lab\/fill.js"><\/script>/.test(html), 'fill.js right after the viewport tag');
ok(html.indexOf('<capra-lab-chip') > 0, 'the Capra Lab button on the main menu');
ok(/@media \(orientation: landscape\) and \(min-width: 600px\)/.test(html), 'a sideways layout');
ok(js.includes("CapraShare.text({ emoji: '🍞', game: 'You Toast'") && js.includes("CapraWallet.earn('you-toast', 'heat'"), 'results share and pay the lab way');
ok(js.includes('DeviceMotionEvent.requestPermission') && js.includes("prefs.aim === 'motion'"), 'aims with the phone, asks the iPhone first, falls back to tapping');
ok(js.includes("motion.order = APPLE ? 'xyz' : 'std'") && js.includes('function checkOrder') && html.includes('id="swapBtn"'), 'reads the iPhone\'s spin in its own order, checks it against gravity, and can be swapped by hand');
ok(EARN['you-toast'] && EARN['you-toast'].heat.amber > 0 && EARN['you-toast'].best.shards > 0, 'the wallet pays a heat and a best');
ok(!/\b(meters?|metres?|km|kph|celsius)\b/i.test(js + html), 'US measures only');

// ---- the 3D picture lines up with the game's aim
const THREE = await import('three');
const { aimCamera } = await import('../scene.js');
for (const [W, H] of [[852, 393], [393, 852]]) {
  const vv = L.view(W, H), camera = new THREE.PerspectiveCamera(40, 1, 0.08, 700), cam = { x: 1.3, z: 2.5, h: vv.h * 1.2, fm: 1.07 };
  aimCamera(camera, vv, cam);
  let worst = 0;
  for (const [x, y, z] of [[0, 0, 8], [3, 2, 14], [-6, 4.5, 30], [1, 0.5, 6]]) {
    const pg = L.project({ x: cam.x, z: cam.z, h: cam.h, f: vv.f * cam.fm }, vv, x, y, z), p3 = new THREE.Vector3(x, y, -z).project(camera);
    worst = Math.max(worst, Math.hypot((p3.x + 1) / 2 * W - pg.x, (1 - p3.y) / 2 * H - pg.y));
  }
  ok(worst < 0.5, `${W}×${H}: the 3D camera draws every point where the game aims (worst ${worst.toFixed(3)} px)`);
}
const scene = readFileSync(new URL('../scene.js', import.meta.url), 'utf8');
ok(js.includes("import { createScene } from './scene.js'") && /InstancedMesh/.test(scene) && /ExtrudeGeometry\(shapeOf\(f\.poly\)/.test(scene), 'a 3D world: instanced toasters, toast pieces cut along the cracks');
ok(!/EffectComposer|UnrealBloom/.test(scene), 'no bloom pass (it washed out the chrome); glow halos instead');

console.log(fails ? `\n${fails} FAILURE(S)` : '\nPASS  you toast: the sea, the show, crispy breaks, points, the lab');
process.exit(fails ? 1 : 0);
