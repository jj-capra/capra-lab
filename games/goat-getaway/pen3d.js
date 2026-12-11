// Goat Getaway's pen in 3D (Dec 2026, JC: "I need most Capra lab games to be more realistic like You Toast").
// three.js draws a real barnyard pen behind the board: a straw floor with a trampled path to the gate, a weathered
// split-rail fence with a red gate that swings open, square hay bales tied with twine, slatted crates heaped with
// apples, glossy tractors on rubber tires, round fence posts, and a goat in the round that breathes, looks about and
// trots out when its path is clear. Golden-hour sun, soft shadows, reflections from a made-up sky.
//
// The page doesn't change how it plays. The pieces are still the page's buttons (game.js `Pen`): they take every
// touch, drag, glide and shake as before, with their drawings hidden. Each frame this reads where each button is on
// screen and puts its 3D piece there, so drags, the glide onto the grid, the shake, the hint and the goat's walk all
// come along by themselves. The camera looks straight down on the pen, so the floor lines up with the buttons
// exactly; what stands up rises toward the camera. If WebGL won't start, the comic pen stays.
//
// Dec 11 (JC on the first preview: "a happy medium between the two... It was hard to differentiate the objects and need
// more dramatic lighting"): every piece has the lab's ink outline, the floor is darker earth so the pieces stand off it,
// each kind keeps its own colour (gold bales, red-brown crates of red apples, bright tractors, grey posts), and the light
// is a low hard sun with long shadows, a cool rim light from the far side and the pen's corners falling into shade.
//
// World units are cells (a cell is one unit; the floor is x 0..6 right, z 0..6 down the screen, y up).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { pieceKind } from './art.js';

const TAU = Math.PI * 2;
const rng = (seed) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ======================================================================= canvas textures */
function cvs(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(c, color = true, repeat = false) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
// Draw the same thing twice from the same seed: once in colour, once in greys for the bump map.
function pair(w, h, seed, draw) {
  const c = cvs(w, h), b = cvs(w, h);
  draw(c.getContext('2d'), false, rng(seed));
  draw(b.getContext('2d'), true, rng(seed));
  return { map: tex(c), bump: tex(b, false) };
}
const hsl = (h, s, l, a = 1) => `hsla(${h.toFixed(1)},${s.toFixed(1)}%,${l.toFixed(1)}%,${a.toFixed(3)})`;
function strand(g, x, y, len, ang, w) {
  g.lineWidth = w; g.beginPath(); g.moveTo(x, y);
  const mx = x + Math.cos(ang) * len * 0.5 + Math.sin(ang) * len * 0.06, my = y + Math.sin(ang) * len * 0.5 - Math.cos(ang) * len * 0.06;
  g.quadraticCurveTo(mx, my, x + Math.cos(ang) * len, y + Math.sin(ang) * len); g.stroke();
}

// The pen's floor: golden straw bedding over packed earth, a trampled path along the goat's row to the gate with
// hoof prints in it, and the cells worn faintly into the straw so the board still reads.
function floorTex() {
  const n = 1024, cell = n / 6;
  return pair(n, n, 7, (g, bump, r) => {
    g.lineCap = 'round';
    g.fillStyle = bump ? '#5a5a5a' : '#4e3622'; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 260; i++) {   // the earth: soft patches
      const x = r() * n, y = r() * n, rad = 20 + r() * 90, gr = g.createRadialGradient(x, y, 0, x, y, rad), dk = r() < 0.5;
      gr.addColorStop(0, bump ? (dk ? 'rgba(0,0,0,.18)' : 'rgba(255,255,255,.12)') : (dk ? 'rgba(60,40,20,.25)' : 'rgba(170,130,80,.22)')); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    const lane = (y) => y > cell * 2 + 8 && y < cell * 3 - 8;
    for (let i = 0; i < 9000; i++) {   // straw, thinner on the path
      const x = r() * n, y = r() * n;
      if (lane(y) && r() < 0.72) { r(); r(); r(); r(); r(); continue; }
      const len = 10 + r() * 38, ang = r() * TAU, w = 1.1 + r() * 2.1, l = 30 + r() * 24, hue = 34 + r() * 10;
      g.strokeStyle = bump ? `rgba(${200 + r() * 55 | 0},${200 + r() * 55 | 0},${200 + r() * 55 | 0},.9)` : hsl(hue, 30 + r() * 25, l, 0.85);
      strand(g, x, y, len, ang, w);
      if (!bump && w > 1.8) { g.strokeStyle = hsl(hue, 70, Math.min(92, l + 22), 0.55); strand(g, x - 0.6, y - 0.6, len * 0.8, ang, w * 0.35); }
    }
    for (let i = 0; i < 26; i++) {   // hoof prints down the path (cloven: two halves)
      const x = 40 + i * 37 + r() * 10, y = cell * 2.5 + (i % 2 ? -18 : 18) + (r() - 0.5) * 8, a = (r() - 0.5) * 0.3;
      g.save(); g.translate(x, y); g.rotate(a);
      g.fillStyle = bump ? 'rgba(0,0,0,.55)' : 'rgba(55,36,18,.45)';
      for (const s of [-1, 1]) { g.beginPath(); g.ellipse(0, s * 4.2, 7.5, 3.6, s * 0.2, 0, TAU); g.fill(); }
      g.restore();
    }
    g.lineCap = 'butt';   // the cells, worn faintly into the straw
    for (let i = 1; i < 6; i++) {
      for (const [w, col] of [[7, bump ? 'rgba(0,0,0,.25)' : 'rgba(60,38,18,.16)'], [2.5, bump ? 'rgba(0,0,0,.35)' : 'rgba(60,38,18,.22)']]) {
        g.strokeStyle = col; g.lineWidth = w;
        g.beginPath(); g.moveTo(i * cell, 0); g.lineTo(i * cell, n); g.moveTo(0, i * cell); g.lineTo(n, i * cell); g.stroke();
      }
    }
  });
}
// The yard beyond the fence: dirt and tufts of grass.
function yardTex() {
  return pair(512, 512, 3, (g, bump, r) => {
    g.lineCap = 'round';
    g.fillStyle = bump ? '#606060' : '#5d4a30'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) {
      const x = r() * 512, y = r() * 512, len = 4 + r() * 12, ang = -Math.PI / 2 + (r() - 0.5) * 1.6, green = r() < 0.6;
      const v = 180 + r() * 70 | 0;
      g.strokeStyle = bump ? `rgba(${v},${v},${v},.8)` : green ? hsl(80 + r() * 30, 35 + r() * 25, 25 + r() * 18, 0.85) : hsl(35, 35, 30 + r() * 15, 0.7);
      strand(g, x, y, len, ang, 1 + r() * 1.5);
    }
  });
}
// A square bale: straw packed along its length, in flakes across it.
function hayTex(tone) {
  const [hue, sat, lit] = tone ? [46, 80, 62] : [42, 86, 55];
  return pair(512, 256, 11 + tone, (g, bump, r) => {
    g.lineCap = 'round';
    g.fillStyle = bump ? '#808080' : hsl(hue, sat, lit - 12); g.fillRect(0, 0, 512, 256);
    for (let f = 0; f < 512; f += 30 + r() * 14) {   // flakes
      g.fillStyle = bump ? 'rgba(0,0,0,.35)' : hsl(hue - 4, sat, lit - 26, 0.55); g.fillRect(f, 0, 2.5, 256);
      g.fillStyle = bump ? `rgba(255,255,255,${(r() * 0.12).toFixed(2)})` : hsl(hue, sat, lit + (r() - 0.5) * 10, 0.25); g.fillRect(f + 3, 0, 26, 256);
    }
    for (let i = 0; i < 6000; i++) {
      const x = r() * 512, y = r() * 256, len = 14 + r() * 60, ang = (r() - 0.5) * 0.7 + (r() < 0.12 ? Math.PI / 2 : 0), w = 0.9 + r() * 2.2, l = lit - 14 + r() * 32;
      g.strokeStyle = bump ? `rgba(${170 + r() * 85 | 0},${170 + r() * 85 | 0},${170 + r() * 85 | 0},.85)` : hsl(hue + (r() - 0.5) * 10, sat + (r() - 0.5) * 20, l, 0.92);
      strand(g, x, y, len, ang, w);
    }
  });
}
// Planks: grain along the length, a knot or two. `weather` greys them out (the fence).
function woodTex(seed, base, weather) {
  return pair(512, 512, seed, (g, bump, r) => {
    g.fillStyle = bump ? '#7a7a7a' : base; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 420; i++) {
      const y = r() * 512, a = 0.05 + r() * (weather ? 0.22 : 0.16), w = 0.6 + r() * 2.2, amp = 2 + r() * 6, k = 0.004 + r() * 0.01, ph = r() * TAU;
      g.strokeStyle = bump ? `rgba(0,0,0,${(a * 1.6).toFixed(2)})` : (r() < 0.75 ? `rgba(40,22,10,${a.toFixed(3)})` : `rgba(255,235,200,${(a * 0.6).toFixed(3)})`);
      g.lineWidth = w; g.beginPath();
      for (let x = 0; x <= 512; x += 16) { const yy = y + Math.sin(x * k + ph) * amp; x ? g.lineTo(x, yy) : g.moveTo(x, yy); }
      g.stroke();
    }
    for (let i = 0; i < 3; i++) {   // knots
      const x = r() * 512, y = r() * 512, rx = 6 + r() * 10;
      for (let k = 4; k > 0; k--) { g.strokeStyle = bump ? 'rgba(0,0,0,.4)' : 'rgba(50,28,12,.35)'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(x, y, rx * k / 2, rx * k / 4.5, 0, 0, TAU); g.stroke(); }
    }
    if (weather) for (let i = 0; i < 40; i++) {   // cracks and grey wear
      g.strokeStyle = bump ? 'rgba(0,0,0,.6)' : 'rgba(30,22,16,.4)'; g.lineWidth = 1 + r();
      const y = r() * 512, x = r() * 512; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 30 + r() * 90, y + (r() - 0.5) * 6); g.stroke();
    }
  });
}
// The top of a round post: end grain, rings and a check crack.
function endGrainTex() {
  const c = cvs(256), g = c.getContext('2d'), r = rng(23);
  g.fillStyle = '#a07a52'; g.fillRect(0, 0, 256, 256);
  for (let k = 1; k < 22; k++) {
    g.strokeStyle = `rgba(70,42,20,${(0.18 + r() * 0.25).toFixed(2)})`; g.lineWidth = 1 + r() * 2; g.beginPath();
    for (let a = 0; a <= TAU + 0.01; a += 0.2) { const rad = k * 5.6 + Math.sin(a * 3 + k) * 1.6; const x = 128 + Math.cos(a) * rad, y = 128 + Math.sin(a) * rad; a ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  }
  g.strokeStyle = 'rgba(30,18,10,.7)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(128, 128); g.lineTo(240, 110); g.stroke();
  const rim = g.createRadialGradient(128, 128, 96, 128, 128, 128); rim.addColorStop(0, 'rgba(60,35,18,0)'); rim.addColorStop(1, 'rgba(60,35,18,.85)'); g.fillStyle = rim; g.fillRect(0, 0, 256, 256);
  return tex(c);
}
function barkTex() {
  return pair(256, 512, 29, (g, bump, r) => {
    g.fillStyle = bump ? '#707070' : '#6f6a64'; g.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 700; i++) {
      const x = r() * 256, y = r() * 512, len = 30 + r() * 140;
      g.strokeStyle = bump ? `rgba(0,0,0,${(0.2 + r() * 0.5).toFixed(2)})` : `rgba(${30 + r() * 40 | 0},${18 + r() * 25 | 0},${10 + r() * 14 | 0},${(0.2 + r() * 0.5).toFixed(2)})`;
      g.lineWidth = 1 + r() * 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 8, y + len); g.stroke();
    }
  });
}
// A rubber tire's tread, wrapped round the wheel.
function treadTex() {
  return pair(512, 64, 31, (g, bump) => {
    g.fillStyle = bump ? '#505050' : '#151515'; g.fillRect(0, 0, 512, 64);
    g.strokeStyle = bump ? '#e0e0e0' : '#2b2b2b'; g.lineWidth = 9; g.lineCap = 'round';
    for (let x = -20; x < 540; x += 26) { g.beginPath(); g.moveTo(x, 6); g.lineTo(x + 14, 32); g.lineTo(x, 58); g.stroke(); }
  });
}
// A wheel's face: the sidewall and a painted rim with lug nuts.
function hubTex(rimCol) {
  const c = cvs(256), g = c.getContext('2d');
  g.fillStyle = '#121212'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#262626'; g.lineWidth = 3; for (const rad of [112, 100]) { g.beginPath(); g.arc(128, 128, rad, 0, TAU); g.stroke(); }
  const rim = g.createRadialGradient(110, 110, 10, 128, 128, 76); rim.addColorStop(0, '#ffffff'); rim.addColorStop(0.15, rimCol); rim.addColorStop(1, rimCol);
  g.fillStyle = rim; g.beginPath(); g.arc(128, 128, 74, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 4; g.beginPath(); g.arc(128, 128, 52, 0, TAU); g.stroke();
  g.fillStyle = '#3a3a3a'; g.beginPath(); g.arc(128, 128, 22, 0, TAU); g.fill();
  g.fillStyle = '#bdbdbd'; for (let i = 0; i < 6; i++) { const a = i * TAU / 6; g.beginPath(); g.arc(128 + Math.cos(a) * 36, 128 + Math.sin(a) * 36, 5, 0, TAU); g.fill(); }
  return tex(c);
}
// Goat hair: cream with fine strands and two caramel patches.
function furTex() {
  return pair(512, 256, 41, (g, bump, r) => {
    g.lineCap = 'round';
    g.fillStyle = bump ? '#8a8a8a' : '#efe8dc'; g.fillRect(0, 0, 512, 256);
    const patches = [[150, 70, 70, 34], [340, 150, 54, 30], [60, 190, 40, 22]];
    for (let i = 0; i < 9000; i++) {
      const x = r() * 512, y = r() * 256, len = 4 + r() * 10, ang = (r() - 0.5) * 0.9, w = 0.7 + r() * 1.3;
      let inPatch = false;
      for (const [px, py, rx, ry] of patches) { const dx = (x - px) / rx, dy = (y - py) / ry; if (dx * dx + dy * dy < 1 + (r() - 0.5) * 0.5) inPatch = true; }
      g.strokeStyle = bump ? `rgba(${150 + r() * 105 | 0},${150 + r() * 105 | 0},${150 + r() * 105 | 0},.7)` : inPatch ? hsl(28 + r() * 6, 50 + r() * 15, 38 + r() * 14, 0.9) : hsl(36 + r() * 10, 18 + r() * 14, 82 + r() * 14, 0.75);
      strand(g, x, y, len, ang, w);
    }
  });
}
function hornTex() {
  const c = cvs(64, 256), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#8d7656'); gr.addColorStop(1, '#c4ad86');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
  for (let y = 4; y < 256; y += 9) { g.fillStyle = 'rgba(60,44,26,.35)'; g.fillRect(0, y, 64, 2.5); }
  return tex(c);
}
function appleTex(green, seed) {
  const c = cvs(256, 128), g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = green ? '#78a83a' : '#a5161c'; g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 140; i++) {   // streaks from stem to bottom
    const x = r() * 256, w = 2 + r() * 7;
    g.fillStyle = green ? `rgba(220,215,90,${(r() * 0.3).toFixed(2)})` : (r() < 0.6 ? `rgba(230,120,40,${(r() * 0.32).toFixed(2)})` : `rgba(110,8,16,${(r() * 0.4).toFixed(2)})`);
    g.fillRect(x, 0, w, 128);
  }
  const blush = g.createLinearGradient(0, 0, 0, 128); blush.addColorStop(0, green ? 'rgba(160,190,60,.4)' : 'rgba(120,10,20,.25)'); blush.addColorStop(1, green ? 'rgba(230,220,110,.35)' : 'rgba(240,170,60,.35)');
  g.fillStyle = blush; g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 260; i++) { g.fillStyle = 'rgba(255,240,200,.45)'; g.fillRect(r() * 256, r() * 128, 1.4, 1.4); }
  return tex(c);
}
// The gate: red boards with a white cross brace.
function gateTex() {
  const c = cvs(128, 256), g = c.getContext('2d'), r = rng(51);
  g.fillStyle = '#b8321f'; g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(60,10,6,${(r() * 0.25).toFixed(2)})`; g.fillRect(r() * 128, r() * 256, 1 + r() * 2, 8 + r() * 30); }
  g.strokeStyle = '#efe6d3'; g.lineWidth = 16; g.strokeRect(8, 8, 112, 240);
  g.beginPath(); g.moveTo(14, 14); g.lineTo(114, 242); g.moveTo(114, 14); g.lineTo(14, 242); g.stroke();
  return tex(c);
}
// Soft shapes: a blurred rounded rectangle (contact shadows, glows) and a round puff (dust, sparkle).
function softRect(w, h, blur, ring) {
  const c = cvs(w, h), g = c.getContext('2d'), m = blur * 1.6;
  g.shadowColor = '#fff'; g.shadowBlur = blur; g.shadowOffsetX = w * 2;
  g.beginPath(); g.roundRect ? g.roundRect(m - w * 2, m, w - m * 2, h - m * 2, blur) : g.rect(m - w * 2, m, w - m * 2, h - m * 2);
  if (ring) { g.lineWidth = blur * 0.6; g.strokeStyle = '#fff'; g.stroke(); } else { g.fillStyle = '#fff'; g.fill(); }
  return tex(c, false);
}
function puffTex() {
  const c = cvs(128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return tex(c, false);
}

/* ======================================================================= shared look */
let KIT = null;
function kit() {
  if (KIT) return KIT;
  const std = (o) => new THREE.MeshStandardMaterial(o), phys = (o) => new THREE.MeshPhysicalMaterial(o);
  const floor = floorTex(), yard = yardTex(), pine = woodTex(61, '#a2582e', false), fence = woodTex(67, '#8d7a64', true), bark = barkTex(), tread = treadTex(), fur = furTex();
  for (const t of [yard.map, yard.bump]) t.repeat.set(5, 5), t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const hay = [hayTex(0), hayTex(1)];
  KIT = {
    floor: std({ map: floor.map, bumpMap: floor.bump, bumpScale: 1.6, roughness: 0.96 }),
    yard: std({ map: yard.map, bumpMap: yard.bump, bumpScale: 1.2, roughness: 1 }),
    hay: hay.map((h) => std({ map: h.map, bumpMap: h.bump, bumpScale: 2.2, roughness: 0.93 })),
    straw: std({ color: '#d9b25a', roughness: 0.8 }),
    twine: std({ color: '#a8692e', roughness: 0.85 }),
    pine: std({ map: pine.map, bumpMap: pine.bump, bumpScale: 1.2, roughness: 0.78 }),
    fence: std({ map: fence.map, bumpMap: fence.bump, bumpScale: 1.6, roughness: 0.9 }),
    post: [std({ map: bark.map, bumpMap: bark.bump, bumpScale: 2, roughness: 0.92 }), std({ map: endGrainTex(), roughness: 0.85 }), std({ color: '#5a3f28', roughness: 1 })],
    gate: std({ map: gateTex(), roughness: 0.6 }),
    tread: std({ map: tread.map, bumpMap: tread.bump, bumpScale: 3, roughness: 0.92 }),
    hubs: new Map(),
    apples: [phys({ map: appleTex(false, 71), roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.35 }), phys({ map: appleTex(true, 73), roughness: 0.36, clearcoat: 0.4, clearcoatRoughness: 0.4 })],
    stem: std({ color: '#4a3220', roughness: 0.9 }),
    leaf: std({ color: '#3f7a2c', roughness: 0.6, side: THREE.DoubleSide }),
    paints: new Map(),
    chrome: std({ color: '#dfe3ea', metalness: 1, roughness: 0.16 }),
    darkMetal: std({ color: '#2a2b30', metalness: 0.6, roughness: 0.45 }),
    leather: phys({ color: '#1b1716', roughness: 0.55, clearcoat: 0.3 }),
    glass: phys({ color: '#fff6dc', emissive: '#ffe7a8', emissiveIntensity: 1.2, roughness: 0.1 }),
    fur: phys({ map: fur.map, bumpMap: fur.bump, bumpScale: 1.4, roughness: 0.92, sheen: 1, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.55 }),
    legFur: phys({ color: '#ece4d6', roughness: 0.92, sheen: 1, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.6 }),
    skin: phys({ color: '#e4a592', roughness: 0.55, clearcoat: 0.15 }),
    horn: std({ map: hornTex(), roughness: 0.5 }),
    hoof: std({ color: '#2a2320', roughness: 0.4 }),
    eye: phys({ color: '#120d08', roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03 }),
    collar: phys({ color: '#c8331f', roughness: 0.45, clearcoat: 0.6 }),
    bell: std({ color: '#f3c544', metalness: 1, roughness: 0.22 }),
    shadow: softRect(256, 128, 18, false),
    ring: softRect(256, 128, 14, true),
    puff: puffTex(),
    geo: {},
  };
  return KIT;
}
const hubMat = (col) => { const k = kit(); if (!k.hubs.has(col)) k.hubs.set(col, new THREE.MeshStandardMaterial({ map: hubTex(col), roughness: 0.6, metalness: 0.2 })); return k.hubs.get(col); };
const paint = (col) => { const k = kit(); if (!k.paints.has(col)) k.paints.set(col, new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.32, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.12 })); return k.paints.get(col); };
function geo(key, make) { const g = kit().geo; return g[key] || (g[key] = make()); }
function mesh(g, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; }
// The comic ink line: a black shell a little bigger than the part, drawn from the inside, so only its rim shows.
const INKS = new Map();
function inkMat(w) {
  const key = Math.round(w * 1000);
  if (!INKS.has(key)) {
    const m = new THREE.MeshBasicMaterial({ color: '#120E18', side: THREE.BackSide });
    m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${(key / 1000).toFixed(3)};`); };
    m.customProgramCacheKey = () => 'ink' + key;
    INKS.set(key, m);
  }
  return INKS.get(key);
}
function ink(o, w = 0.028) {   // outline a mesh: w is in cells, whatever the mesh's own scale
  const sc = (Math.abs(o.scale.x) + Math.abs(o.scale.y) + Math.abs(o.scale.z)) / 3 || 1;
  const m = new THREE.Mesh(o.geometry, inkMat(w / sc));
  m.castShadow = m.receiveShadow = false;
  o.add(m);
  return o;
}
function inkBox(parent, w, h, d, x, y, z, line = 0.028) {   // outline a group of parts by its box
  const m = new THREE.Mesh(rbox(w, h, d, Math.min(w, h, d) * 0.12), inkMat(line));
  m.position.set(x, y, z); parent.add(m); return m;
}
const rbox = (w, h, d, r) => geo(`rb${w}|${h}|${d}|${r}`, () => new RoundedBoxGeometry(w, h, d, 3, r));
const box = (w, h, d) => geo(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d));

/* ======================================================================= the pieces
   Each is built lying along +x, centred on the origin, standing on y = 0. An upright piece is turned. */
function hayBale(len, tone, seed) {
  const k = kit(), g = new THREE.Group(), r = rng(seed), w = len - 0.1, d = 0.86, h = 0.6;
  g.add(ink(mesh(rbox(w, h, d, 0.07), k.hay[tone], 0, h / 2, 0), 0.032));
  for (const s of [-1, 1]) {   // two strings of twine round it
    const x = s * w * 0.24;
    g.add(mesh(box(0.035, 0.014, d + 0.012), k.twine, x, h + 0.005, 0));
    for (const z of [-1, 1]) g.add(mesh(box(0.035, h, 0.014), k.twine, x, h / 2, z * (d / 2 + 0.005)));
  }
  const sg = geo('straw', () => new THREE.CylinderGeometry(0.008, 0.006, 1, 4));
  for (let i = 0; i < 16; i++) {   // loose straws poking out
    const s = mesh(sg, k.straw, (r() - 0.5) * w * 0.95, h - 0.02 + r() * 0.03, (r() - 0.5) * d * 0.9);
    s.scale.y = 0.12 + r() * 0.22; s.rotation.set(Math.PI / 2 * (0.6 + r() * 0.4), r() * TAU, (r() - 0.5) * 0.6); s.castShadow = false;
    g.add(s);
  }
  return g;
}
function appleCrate(len, seed) {
  const k = kit(), g = new THREE.Group(), r = rng(seed), w = len - 0.1, d = 0.86, h = 0.5, t = 0.05;
  g.add(mesh(box(w, 0.04, d), k.pine, 0, 0.02, 0));
  for (const y of [0.13, 0.37]) {
    for (const s of [-1, 1]) {
      g.add(mesh(box(w, 0.17, t), k.pine, 0, y, s * (d / 2 - t / 2)));
      g.add(mesh(box(t, 0.17, d - t * 2), k.pine, s * (w / 2 - t / 2), y, 0));
    }
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(mesh(box(0.07, h, 0.07), k.pine, sx * (w / 2 - 0.035), h / 2, sz * (d / 2 - 0.035)));
  inkBox(g, w, h, d, 0, h / 2, 0, 0.032);
  const ag = geo('apple', () => new THREE.SphereGeometry(1, 22, 16)), stg = geo('stem', () => new THREE.CylinderGeometry(0.008, 0.01, 0.05, 5));
  const lg = geo('leaf', () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.03, 0.025, 0.07, 0); s.quadraticCurveTo(0.03, -0.025, 0, 0); return new THREE.ShapeGeometry(s); });
  const ar = 0.125, sp = 0.255, cols = Math.max(1, Math.floor((w - 0.14) / sp)), rows = 3, iw = (cols - 1) * sp, idd = (d - 0.16 - ar * 2);
  const put = (x, y, z) => {
    const green = r() < 0.22, a = mesh(ag, k.apples[green ? 1 : 0], x, y, z), rad = ar * (0.9 + r() * 0.16);
    a.scale.set(rad, rad * 0.9, rad); a.rotation.set((r() - 0.5) * 0.5, r() * TAU, (r() - 0.5) * 0.5);
    g.add(ink(a, 0.014));
    const st = mesh(stg, k.stem, x + (r() - 0.5) * 0.02, y + rad * 0.9, z); st.rotation.z = (r() - 0.5) * 0.6; st.castShadow = false; g.add(st);
    if (r() < 0.25) { const lf = mesh(lg, k.leaf, x, y + rad * 0.92, z); lf.rotation.set(-Math.PI / 2 + 0.3, r() * TAU, 0); lf.castShadow = false; g.add(lf); }
  };
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) put(-iw / 2 + i * sp + (r() - 0.5) * 0.03, 0.17, -idd / 2 + j * (idd / (rows - 1)) + (r() - 0.5) * 0.03);
  for (let i = 0; i < cols - 1; i++) for (let j = 0; j < rows - 1; j++) if (r() < 0.85) put(-iw / 2 + (i + 0.5) * sp, 0.36 + r() * 0.03, -idd / 2 + (j + 0.5) * (idd / (rows - 1)));
  return g;
}
function tractor(color, seed) {
  const k = kit(), g = new THREE.Group(), body = paint(color), r = rng(seed);
  const wheel = (rad, wid, x, z) => {
    const geom = geo(`wh${rad}|${wid}`, () => { const c = new THREE.CylinderGeometry(rad, rad, wid, 40, 1); c.rotateX(Math.PI / 2); return c; });
    const m = mesh(geom, [k.tread, hubMat(color === '#FF9F1C' ? '#f4f0e6' : '#f2c230'), hubMat(color === '#FF9F1C' ? '#f4f0e6' : '#f2c230')], x, rad, z);
    m.rotation.z = r() * TAU;
    return ink(m, 0.026);
  };
  for (const s of [-1, 1]) {
    g.add(wheel(0.42, 0.2, -0.72, s * 0.34));
    g.add(wheel(0.22, 0.13, 0.98, s * 0.33));
    g.add(ink(mesh(rbox(0.9, 0.045, 0.24, 0.02), body, -0.72, 0.88, s * 0.34), 0.022));          // fenders over the big wheels
    g.add(mesh(box(0.05, 0.3, 0.2), body, -0.3, 0.73, s * 0.34));
  }
  g.add(mesh(box(2.25, 0.18, 0.3), k.darkMetal, 0.05, 0.32, 0));                       // the frame
  g.add(ink(mesh(rbox(1.55, 0.42, 0.44, 0.09), body, 0.42, 0.56, 0), 0.028));                      // the hood
  g.add(mesh(box(0.03, 0.3, 0.36), k.darkMetal, 1.2, 0.55, 0));                         // the grille
  for (let i = 0; i < 5; i++) g.add(mesh(box(0.01, 0.26, 0.02), k.chrome, 1.215, 0.55, -0.13 + i * 0.065));
  for (const s of [-1, 1]) g.add(mesh(geo('lamp', () => new THREE.SphereGeometry(0.05, 14, 10)), k.glass, 1.19, 0.68, s * 0.15));
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.add(mesh(box(0.18, 0.012, 0.005), k.darkMetal, 0.55, 0.66 - i * 0.05, s * 0.222));   // side vents
  const ex = mesh(geo('exh', () => new THREE.CylinderGeometry(0.035, 0.035, 0.55, 14)), k.chrome, 0.82, 0.98, 0.12); g.add(ex);
  g.add(mesh(geo('exc', () => new THREE.CylinderGeometry(0.042, 0.042, 0.05, 14)), k.darkMetal, 0.82, 1.27, 0.12));
  g.add(mesh(box(0.72, 0.07, 0.62), k.darkMetal, -0.66, 0.64, 0));                    // the platform
  g.add(ink(mesh(rbox(0.3, 0.08, 0.32, 0.03), k.leather, -0.74, 0.74, 0), 0.018));                 // the seat
  g.add(mesh(rbox(0.06, 0.24, 0.32, 0.025), k.leather, -0.9, 0.86, 0));
  const col = mesh(geo('col', () => new THREE.CylinderGeometry(0.02, 0.02, 0.36, 8)), k.darkMetal, -0.33, 0.83, 0); col.rotation.z = 0.55; g.add(col);
  const sw = mesh(geo('sw', () => new THREE.TorusGeometry(0.12, 0.016, 8, 28)), k.leather, -0.43, 0.99, 0); sw.rotation.set(Math.PI / 2, 0.45, 0); g.add(sw);
  g.add(mesh(box(0.14, 0.08, 0.1), k.darkMetal, -1.36, 0.36, 0));                     // the hitch
  inkBox(g, 0.72, 0.07, 0.62, -0.66, 0.64, 0, 0.02);                                    // the platform's edge
  return g;
}
function fencePost(seed) {
  const k = kit(), r = rng(seed), g = new THREE.Group(), h = 0.95;
  const p = mesh(geo('post', () => new THREE.CylinderGeometry(0.3, 0.32, 0.95, 28)), k.post, 0, h / 2, 0);
  p.rotation.set((r() - 0.5) * 0.06, r() * TAU, (r() - 0.5) * 0.06);
  g.add(ink(p, 0.03));
  return g;
}

// The goat, facing +x, about 1.9 long. Parts the frame animates are kept on `g.userData`.
function goat() {
  const k = kit(), g = new THREE.Group(), sph = geo('sph', () => new THREE.SphereGeometry(1, 32, 22));
  const blob = (m, sx, sy, sz, x, y, z, parent = g, line = 0.024) => { const o = mesh(sph, m, x, y, z); o.scale.set(sx, sy, sz); if (line) ink(o, line); parent.add(o); return o; };
  const body = new THREE.Group(); body.position.set(-0.1, 0.62, 0); g.add(body);
  blob(k.fur, 0.56, 0.29, 0.28, 0, 0, 0, body);
  blob(k.fur, 0.3, 0.27, 0.26, -0.42, 0.01, 0, body);       // the rump
  blob(k.fur, 0.3, 0.28, 0.25, 0.38, 0.02, 0, body);        // the chest
  // the neck, then the head on it
  const neck = mesh(geo('neck', () => new THREE.CapsuleGeometry(0.12, 0.28, 6, 14)), k.fur, 0.5, 0.82, 0); neck.rotation.z = -0.75; g.add(ink(neck, 0.022));
  const collar = mesh(geo('collar', () => new THREE.TorusGeometry(0.13, 0.022, 10, 28)), k.collar, 0.46, 0.78, 0);
  collar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(Math.sin(0.75), Math.cos(0.75), 0)); g.add(collar);
  g.add(mesh(geo('bell', () => new THREE.SphereGeometry(0.045, 14, 10)), k.bell, 0.58, 0.68, 0));
  const head = new THREE.Group(); head.position.set(0.66, 0.98, 0); g.add(head);
  blob(k.fur, 0.17, 0.15, 0.13, 0, 0, 0, head);
  blob(k.fur, 0.17, 0.1, 0.095, 0.15, -0.06, 0, head);
  blob(k.skin, 0.05, 0.045, 0.072, 0.3, -0.06, 0, head, 0.012);
  for (const s of [-1, 1]) {
    blob(k.eye, 0.034, 0.034, 0.034, 0.07, 0.035, s * 0.105, head, 0.008);
    const ear = new THREE.Group(); ear.position.set(-0.02, 0.01, s * 0.12); ear.rotation.set(s * 0.35, s * -0.55, 0); head.add(ear);
    blob(k.fur, 0.07, 0.022, 0.15, 0, 0, s * 0.12, ear);
    blob(k.skin, 0.045, 0.01, 0.1, 0, 0.012, s * 0.12, ear, 0);
    head.userData['ear' + (s < 0 ? 'L' : 'R')] = ear;
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.0, 0.11, s * 0.05), new THREE.Vector3(-0.1, 0.22, s * 0.075), new THREE.Vector3(-0.24, 0.24, s * 0.095), new THREE.Vector3(-0.33, 0.15, s * 0.11)]);
    const horn = mesh(new THREE.TubeGeometry(curve, 20, 0.028, 8, false), k.horn); head.add(ink(horn, 0.012));
  }
  const beard = mesh(geo('beard', () => new THREE.ConeGeometry(0.035, 0.13, 10)), k.legFur, 0.17, -0.18, 0); beard.rotation.z = Math.PI; head.add(beard);
  // legs on hip pivots, so they can swing
  const legs = [];
  for (const [x, z] of [[0.32, 0.14], [0.32, -0.14], [-0.5, 0.14], [-0.5, -0.14]]) {
    const hip = new THREE.Group(); hip.position.set(x, 0.5, z); g.add(hip);
    hip.add(ink(mesh(geo('leg', () => new THREE.CylinderGeometry(0.05, 0.04, 0.44, 12)), k.legFur, 0, -0.22, 0), 0.016));
    hip.add(mesh(geo('hoof', () => new THREE.CylinderGeometry(0.043, 0.05, 0.07, 12)), k.hoof, 0, -0.465, 0));
    legs.push(hip);
  }
  const tail = new THREE.Group(); tail.position.set(-0.78, 0.74, 0); g.add(tail);
  const tc = mesh(geo('tail', () => new THREE.ConeGeometry(0.05, 0.17, 10)), k.fur, -0.02, 0.07, 0); tc.rotation.z = 0.9; tail.add(tc);
  Object.assign(g.userData, { body, head, legs, tail, neck });
  return g;
}
const GOAT_LOOK = [[0, 0], [0.16, 0], [0.28, -0.42], [0.44, -0.42], [0.56, 0.36], [0.7, 0.36], [0.84, 0], [1, 0]];
function lookAt(p) {
  for (let i = 1; i < GOAT_LOOK.length; i++) {
    const [a, va] = GOAT_LOOK[i - 1], [b, vb] = GOAT_LOOK[i];
    if (p <= b) return va + (vb - va) * smooth(a, b, p);
  }
  return 0;
}
function animateGoat(g, t, walk, calm) {
  const u = g.userData, cyc = t * TAU / 0.32;
  u.body.scale.set(1, 1 + (calm ? 0 : 0.03 * Math.sin(t * 2.4)), 1 + (calm ? 0 : 0.03 * Math.sin(t * 2.4)));
  u.legs.forEach((hip, i) => { hip.rotation.z = walk ? 0.5 * Math.sin(cyc + (i === 0 || i === 3 ? 0 : Math.PI)) : 0; });
  u.body.position.y = 0.62 + (walk ? 0.02 * Math.abs(Math.sin(cyc)) : 0);
  u.head.rotation.y = walk || calm ? 0 : lookAt((t % 3.8) / 3.8);
  u.head.rotation.z = walk ? 0.08 * Math.sin(cyc * 2) : calm ? 0 : 0.05 * Math.sin(t * 0.9);
  const flick = (p) => (p > 0.68 && p < 0.9 ? Math.sin((p - 0.68) / 0.22 * Math.PI * 2) * 0.45 : 0);
  if (!calm) { u.head.userData.earL.rotation.x = -0.35 + flick((t % 3.1) / 3.1); u.head.userData.earR.rotation.x = 0.35 - flick(((t + 0.7) % 3.5) / 3.5); }
  u.tail.rotation.y = calm ? 0 : 0.5 * Math.sin(t * (walk ? 19 : 5.2));
}

/* ======================================================================= one pen's layer */
class Layer {
  constructor(pen) {
    this.pen = pen;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'real3d';
    this.canvas.setAttribute('aria-hidden', 'true');
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.setClearColor('#2c2114');
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(24, 1, 0.5, 80);
    this.camera.up.set(0, 0, -1);
    this.items = new Map();     // a button or post on the page → its 3D piece
    this.fx = [];
    this.t0 = performance.now();
    this.slow = 0;
    this.build();
    pen.prepend(this.canvas);
    this.ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { this.sized = false; }) : null;
    if (this.ro) this.ro.observe(this.canvas);
    this.frame = this.frame.bind(this);
    requestAnimationFrame(this.frame);
  }
  build() {
    const k = kit(), s = this.scene;
    // light: a warm low sun from the top left (shadows fall down and to the right, as the comic pen's did), a sky fill
    // a low, hard evening sun from the top left: long shadows down and to the right
    const sun = this.sun = new THREE.DirectionalLight('#ffc27a', 3.6);
    sun.position.set(-6, 7.5, -4.5); sun.target.position.set(3, 0, 3);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 2, far: 30 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3;
    s.add(sun, sun.target);
    s.add(new THREE.HemisphereLight('#9db8ff', '#3a2814', 0.32));
    // a cool rim light from the far side, so every piece's back edge shines against the floor
    const rim = new THREE.DirectionalLight('#86aeff', 1.5); rim.position.set(12, 5, 11); rim.target.position.set(3, 0, 3); s.add(rim, rim.target);
    // reflections: a golden-hour sky made up on the spot
    const env = new THREE.Scene(), sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'varying vec3 v; void main(){ float h = v.y; vec3 top = vec3(0.35,0.55,0.95), hor = vec3(1.0,0.72,0.42), gnd = vec3(0.32,0.24,0.15); vec3 c = h > 0.0 ? mix(hor, top, pow(h, 0.6)) : mix(hor, gnd, pow(-h, 0.4)); c += vec3(1.0,0.85,0.6) * 6.0 * pow(max(dot(v, normalize(vec3(-0.3,0.75,-0.5))), 0.0), 60.0); gl_FragColor = vec4(c, 1.0); }',
    }));
    env.add(sky);
    const pm = new THREE.PMREMGenerator(this.renderer);
    s.environment = pm.fromScene(env, 0.03).texture; s.environmentIntensity = 0.38;
    pm.dispose(); sky.geometry.dispose(); sky.material.dispose();
    // the floor and the yard
    const fl = mesh(new THREE.PlaneGeometry(6, 6), k.floor, 3, 0, 3); fl.rotation.x = -Math.PI / 2; fl.castShadow = false; s.add(fl);
    const yd = mesh(new THREE.PlaneGeometry(30, 30), k.yard, 3, -0.01, 3); yd.rotation.x = -Math.PI / 2; yd.castShadow = false; s.add(yd);
    // straws strewn on the floor, standing a hair proud of it so they catch the light
    const r = rng(5), n = 900, sg = new THREE.CylinderGeometry(0.007, 0.007, 1, 4); sg.rotateZ(Math.PI / 2);
    const straws = new THREE.InstancedMesh(sg, k.straw, n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      let x = r() * 6, z = r() * 6; if (z > 2.05 && z < 2.95 && r() < 0.7) z = r() * 6;
      e.set(0, r() * TAU, (r() - 0.5) * 0.25); q.setFromEuler(e); v.set(x, 0.008, z); sc.set(0.08 + r() * 0.2, 1, 1);
      m.compose(v, q, sc); straws.setMatrixAt(i, m);
    }
    straws.receiveShadow = true; s.add(straws);
    this.fence = new THREE.Group(); s.add(this.fence);
    this.gate = new THREE.Group(); s.add(this.gate);
    this.gateOpen = 0;
    this.fxRoot = new THREE.Group(); s.add(this.fxRoot);
  }
  // The fence sits in the strip of the pen's frame around the floor; it's rebuilt when the frame's width changes.
  buildFence(b) {
    const k = kit(), f = this.fence;
    for (const c of [...f.children]) f.remove(c);
    for (const c of [...this.gate.children]) this.gate.remove(c);
    const w = Math.max(0.12, b * 0.8), c = b / 2, H = 0.4, rail = (len, x, z, along) => {
      const m = mesh(new THREE.BoxGeometry(along ? len : w, 0.1, along ? w : len), k.fence, x, H, z); f.add(m);
      const lo = mesh(new THREE.BoxGeometry(along ? len : w * 0.8, 0.08, along ? w * 0.8 : len), k.fence, x, H * 0.45, z); f.add(lo);
    };
    rail(6 + b * 2, 3, -c, true); rail(6 + b * 2, 3, 6 + c, true); rail(6 + b * 2, -c, 3, false);
    rail(2 + b, 6 + c, (2 - b) / 2, false); rail(3 + b, 6 + c, 3 + (3 + b) / 2, false);
    const pg = new THREE.CylinderGeometry(w * 0.6, w * 0.66, H + 0.12, 14);
    const post = (x, z) => { const p = mesh(pg, k.post, x, (H + 0.12) / 2, z); f.add(p); };
    for (let i = 0; i <= 4; i++) { post(-c + (6 + b) * i / 4, -c); post(-c + (6 + b) * i / 4, 6 + c); }
    for (let i = 1; i < 4; i++) post(-c, -c + (6 + b) * i / 4);
    post(6 + c, 0.8); post(6 + c, 5.0); post(6 + c, 2); post(6 + c, 3);
    // the gate swings from its post at the top of the goat's row
    this.gate.position.set(6 + c, 0, 2);
    // red face up, toward the camera (a box's third face is +y)
    const panel = mesh(new THREE.BoxGeometry(w * 0.7, 0.62, 0.96), [k.fence, k.fence, k.gate, k.fence, k.fence, k.fence], 0, 0.36, 0.5);
    this.gate.add(panel);
    inkBox(this.gate, w * 0.7, 0.62, 0.96, 0, 0.36, 0.5, 0.025);
  }
  // What each piece on the page is, built once per button.
  make(el) {
    const isPost = el.classList.contains('post');
    if (isPost) return { post: true, obj: fencePost(this.seedOf(el)), h: true, len: 1 };
    const id = el.dataset.id || 'B', h = el.classList.contains('h'), len = clamp(+el.dataset.len || 2, 2, 3);
    const kind = pieceKind(id, len), seed = id.charCodeAt(0) * 131 + len;
    const obj = kind.kind === 'goat' ? goat() : kind.kind === 'tractor' ? tractor(kind.color, seed) : kind.kind === 'crate' ? appleCrate(len, seed) : hayBale(len, kind.tone, seed);
    const k = kit(), w = len - 0.04;
    const sh = new THREE.Mesh(geo('plane', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ map: k.shadow, color: '#000', transparent: true, opacity: kind.kind === 'goat' ? 0.45 : 0.62, depthWrite: false }));
    sh.scale.set(w + 0.12, 1, 1.08); sh.renderOrder = 1;
    const glow = new THREE.Mesh(geo('plane', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ map: k.ring, color: '#5BE38A', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.scale.set(w + 0.3, 1, 1.3); glow.renderOrder = 2;
    const holder = new THREE.Group(); holder.add(sh, glow, obj);
    if (!h) holder.rotation.y = -Math.PI / 2;
    return { obj, holder, sh, glow, h, len, goat: kind.kind === 'goat', lift: 0, last: null, moved: 0, still: 0, canAt: 0 };
  }
  seedOf(el) { const l = el.style.left, t = el.style.top; let s = 7; for (const ch of l + t) s = (s * 31 + ch.charCodeAt(0)) | 0; return s; }
  sync(now, dt) {
    const floor = this.pen.querySelector('.floor');
    if (!floor) return false;
    const fr = floor.getBoundingClientRect(), size = floor.clientWidth;
    if (!size) return false;
    const box = { left: fr.left + floor.clientLeft, top: fr.top + floor.clientTop, size };
    this.floorBox = box;
    const s = 6 / size, cr = this.canvas.getBoundingClientRect();
    if (!cr.width || !cr.height) return false;
    // the camera: straight down over the canvas's middle, so the floor (y = 0) lines up with the page to the pixel
    if (!this.sized || this.cw !== cr.width || this.ch !== cr.height) {
      this.cw = cr.width; this.ch = cr.height; this.sized = true;
      this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(cr.width, cr.height, false);
      this.camera.aspect = cr.width / cr.height;
    }
    const cx = (cr.left + cr.width / 2 - box.left) * s, cz = (cr.top + cr.height / 2 - box.top) * s;
    const H = (cr.height / 2 * s) / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    this.camera.position.set(cx, H, cz); this.camera.lookAt(cx, 0, cz);
    this.camera.near = Math.max(0.1, H - 6); this.camera.far = H + 6;
    this.camera.updateProjectionMatrix();
    const b = Math.max(0.08, (box.left - cr.left) * s);   // the frame's width around the floor
    if (!this.fenceB || Math.abs(this.fenceB - b) > 0.02) { this.fenceB = b; this.buildFence(b); }
    // the pieces
    const seen = new Set(), calm = still();
    for (const el of floor.querySelectorAll('.pc, .post')) {
      let it = this.items.get(el);
      if (!it) { it = this.make(el); this.items.set(el, it); this.scene.add(it.post ? it.obj : it.holder); }
      seen.add(el);
      const rc = el.getBoundingClientRect(), x = (rc.left + rc.width / 2 - box.left) * s, z = (rc.top + rc.height / 2 - box.top) * s;
      if (it.post) { it.obj.position.set(x, 0, z); continue; }
      const drag = el.classList.contains('drag');
      it.lift += ((drag ? 0.16 : 0) - it.lift) * (1 - Math.exp(-dt * 14));
      it.holder.position.set(x, 0, z);
      it.obj.position.y = it.lift;
      it.obj.scale.setScalar(1 + it.lift * 0.2);
      it.sh.position.y = 0.006; it.sh.material.opacity = (it.goat ? 0.45 : 0.62) * (1 - it.lift * 2);
      it.sh.scale.x = it.len - 0.04 + 0.12 + it.lift * 1.2; it.sh.scale.z = 1.08 + it.lift * 1.2;
      // dust when a piece comes to rest after a slide
      if (it.last) {
        const d = Math.hypot(x - it.last[0], z - it.last[1]);
        if (d > 0.002) { it.moved += d; it.still = 0; } else if (it.moved > 0.35 && !drag && (it.still += dt) > 0.05) { this.dust(x, z, it); it.moved = 0; }
        if (drag) it.still = 0;
        if (it.goat && d > 0.002 && !calm && Math.random() < 0.3) this.puff(x - 0.8, z + (Math.random() - 0.5) * 0.3, 0.12, '#c8a878', 0.5);
      }
      it.last = [x, z];
      // glows: the hinted piece pulses yellow, pieces that can move flash green
      const hinted = el.classList.contains('hinted'), can = el.classList.contains('can');
      if (can && !it.canAt) it.canAt = now; if (!can) it.canAt = 0;
      let a = 0, col = '#5BE38A';
      if (hinted) { a = 0.55 + 0.35 * Math.sin(now * 7); col = '#FFD23F'; }
      else if (it.canAt) a = 0.9 * (1 - smooth(0.6, 1.3, now - it.canAt));
      it.glow.material.opacity = a; it.glow.material.color.set(col); it.glow.visible = a > 0.01;
      if (it.goat) {
        const walk = el.classList.contains('walk') || (it.last && it.moved > 0 && it.still === 0 && !drag);
        animateGoat(it.obj, now, walk && !calm, calm);
        const op = el.classList.contains('out') ? parseFloat(getComputedStyle(el).opacity || '1') : 1;
        if (it.op !== op) { it.op = op; it.obj.traverse((o) => { if (o.isMesh) { o.visible = op > 0.02; } }); it.sh.material.opacity *= op; }
      }
    }
    for (const [el, it] of this.items) if (!seen.has(el)) { this.scene.remove(it.post ? it.obj : it.holder); this.items.delete(el); }
    // the gate swings open when the goat is out
    const won = this.pen.classList.contains('won');
    if (won && !this.wasWon && !calm) this.sparkle(6 + b / 2, 2.5);
    this.wasWon = won;
    this.gateOpen += ((won ? 1 : 0) - this.gateOpen) * (1 - Math.exp(-dt * 6));
    this.gate.rotation.y = this.gateOpen * 1.35;
    return true;
  }
  puff(x, z, size, color, life, up = 0.3) {
    if (this.fx.length > 90) return;
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit().puff, color, transparent: true, opacity: 0, depthWrite: false }));
    m.position.set(x, 0.08, z); m.scale.setScalar(size); this.fxRoot.add(m);
    this.fx.push({ m, t: 0, life, size, vx: (Math.random() - 0.5) * 0.5, vy: up * (0.5 + Math.random()), vz: (Math.random() - 0.5) * 0.5, add: false });
  }
  dust(x, z, it) {
    if (still()) return;
    const ux = it.h ? 1 : 0, uz = it.h ? 0 : 1, half = it.len / 2;
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) this.puff(x + ux * s * half + (Math.random() - 0.5) * 0.4 * uz, z + uz * s * half + (Math.random() - 0.5) * 0.4 * ux, 0.25 + Math.random() * 0.25, '#cdb48a', 0.7);
  }
  sparkle(x, z) {
    for (let i = 0; i < 26; i++) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit().puff, color: i % 3 ? '#FFD23F' : '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.position.set(x, 0.6, z); m.scale.setScalar(0.12); this.fxRoot.add(m);
      const a = Math.random() * TAU, sp = 0.8 + Math.random() * 1.6;
      this.fx.push({ m, t: 0, life: 0.9 + Math.random() * 0.4, size: 0.1 + Math.random() * 0.12, vx: Math.cos(a) * sp, vy: 1 + Math.random() * 1.8, vz: Math.sin(a) * sp, add: true });
    }
  }
  tickFx(dt) {
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const p = this.fx[i]; p.t += dt;
      const u = p.t / p.life;
      if (u >= 1) { this.fxRoot.remove(p.m); p.m.material.dispose(); this.fx.splice(i, 1); continue; }
      p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt;
      if (p.add) { p.vy -= 3.5 * dt; p.m.material.opacity = 1 - u; p.m.scale.setScalar(p.size * (1 - u * 0.5)); }
      else { p.vx *= 0.96; p.vz *= 0.96; p.m.material.opacity = 0.5 * Math.sin(Math.min(1, u * 3) * Math.PI / 2) * (1 - u); p.m.scale.setScalar(p.size * (1 + u * 1.6)); }
    }
  }
  frame(ts) {
    if (this.dead) return;
    requestAnimationFrame(this.frame);
    if (!this.canvas.isConnected) { if (this.pen.isConnected) this.pen.prepend(this.canvas); else return; }
    if (document.hidden || !this.pen.offsetWidth) { this.lastTs = 0; return; }
    const now = (ts - this.t0) / 1000, dt = this.lastTs ? Math.min(0.05, (ts - this.lastTs) / 1000) : 0.016;
    this.lastTs = ts;
    try {
      if (!this.sync(now, dt)) return;
      this.tickFx(dt);
      this.renderer.render(this.scene, this.camera);
      this.pen.classList.add('real');
      // a phone that struggles: fewer pixels, then smaller shadows
      this.slow = dt > 0.026 ? this.slow + dt : Math.max(0, this.slow - dt * 0.5);
      if (this.slow > 2 && this.dpr > 1) { this.dpr = Math.max(1, this.dpr - 0.5); this.sized = false; this.slow = 0; }
      else if (this.slow > 2 && this.sun.shadow.mapSize.x > 1024) { this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; this.slow = 0; }
    } catch (err) {
      // never let the picture stop the game: go back to the comic pen
      console.error(err);
      this.kill();
    }
  }
  kill() {
    this.dead = true;
    this.pen.classList.remove('real');
    this.canvas.remove();
    try { this.renderer.dispose(); } catch (e) { /* fine */ }
  }
}

const layers = new WeakMap();
// Put a 3D pen behind a page's `.pen` (game.js calls this once a Pen is made). Safe to call again on the same pen.
export function attach(pen) {
  if (!pen || layers.has(pen)) return layers.get(pen) || null;
  let layer = null;
  try { layer = new Layer(pen); } catch (err) { console.warn('Goat Getaway: no 3D pen here', err); }
  layers.set(pen, layer);
  return layer;
}
