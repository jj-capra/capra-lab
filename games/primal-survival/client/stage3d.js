/* Primal Survival in 3D (Dec 2026, JC: "I need most Capra lab games to be more realistic like You Toast", in the mix he
 * picked on Goat Getaway's preview: "a happy medium between the two", objects easy to tell apart and more dramatic
 * lighting). Two things, both drawn with three.js and both only looks: nothing here touches the draft, the year or the
 * score, which stay in ../shared/engine.js.
 *
 *  - The figurines. Every animal's silhouette from shapes.js stood up as a carved, rounded 3D figure, lit by a low warm
 *    key from the upper left and a cool rim from behind, and shot once each, straight on, onto a clear picture. render.js
 *    lays the picture over the same heavy keyline it has always drawn, so every card, disc and badge keeps its print
 *    look with a lit animal on it. Lines that run over the body stay ink, drawn on top (sil.js).
 *  - The battlefield. The strip that shows your five on today's ground is a small 3D diorama: the ground itself
 *    (golden savanna grass and acacias, rainforest trees, open water with swell, arctic snow and ice, desert dunes,
 *    wetland pools and reeds, high mountain rock and peaks) under a dusk sky, your five standing on it in their role's
 *    ink with the lab's ink outline, a low warm sun throwing long shadows and a cool rim light. One place morphs into the
 *    next: its colours blend and its trees, ice or reeds grow out of the ground as the last place's sink back in. In the
 *    year each animal takes an attack pose for its role every day (pounce, rear, lunge, ram, coil, strike), the ones that
 *    lost the day reel back, and on the day the pack is beaten they fall over one after another (JC, Dec 11: "I don't
 *    like how they bounce ... different attack poses and fall over as they each die").
 *
 * Without WebGL, start() gives null, and the print figures and the flat battlefield draw as before. The build bundles
 * this file with three.js, so it gets render.js's own picture map from app.js rather than importing figs.js (a bundled
 * copy would be a different map).
 */
import * as THREE from 'three';
import { SHAPES, SHAPE_OF } from './shapes.js';
import { INK, BONE, ROLE_INK } from './palette.js';
import { splitSil, silPoints } from './sil.js';

const X = (x) => x - 60, Y = (y) => 72 - y;   // shape units (x right, y down, feet at 72) to 3D (y up, feet at 0)

/* ---------- the figure's geometry, shared by the figurines and the battlefield ---------- */
const GEOS = new Map();
function partsOf(shape, depth) {
  const key = shape + '|' + depth;
  if (GEOS.has(key)) return GEOS.get(key);
  const sil = splitSil(shape);
  const areas = [], lines = [], grooves = [];
  sil.closed.forEach((s, n) => {
    const sh = new THREE.Shape();
    sh.moveTo(X(s.start[0]), Y(s.start[1]));
    for (const g of s.segs) {
      if (g[0] === 'L') sh.lineTo(X(g[1]), Y(g[2]));
      else sh.quadraticCurveTo(X(g[1]), Y(g[2]), X(g[3]), Y(g[4]));
    }
    const geo = new THREE.ExtrudeGeometry(sh, {
      depth, curveSegments: 10, bevelEnabled: true, bevelThickness: depth * 0.6, bevelSize: 1.7, bevelSegments: 4,
    });
    geo.translate(0, 0, -depth / 2 + n * 1.2);   // later areas (an eye, a wing) sit a little proud of the ones before
    shellNormals(geo);
    areas.push(geo);
  });
  const tube = (s, r, z) => {
    const pts = silPoints(s, 8).map((p) => new THREE.Vector3(X(p[0]), Y(p[1]), z));
    const clean = pts.filter((p, i) => i === 0 || p.distanceTo(pts[i - 1]) > 0.05);
    if (clean.length < 2) return null;
    const curve = new THREE.CatmullRomCurve3(clean, false, 'centripetal');
    const geo = new THREE.TubeGeometry(curve, Math.max(6, clean.length * 2), r, 7, false);
    shellNormals(geo);
    return { geo, ends: [clean[0], clean[clean.length - 1]] };
  };
  const front = depth / 2 + depth * 0.6 + Math.max(0, sil.closed.length - 1) * 1.2;
  const balls = [];
  for (const s of sil.outer) {
    const t = tube(s, 1.7, 0); if (!t) continue;
    lines.push(t);
    for (const e of t.ends) { const b = BALL.clone(); b.scale(1.7, 1.7, 1.7); b.translate(e.x, e.y, e.z); balls.push(b); }
  }
  for (const s of sil.inner) { const t = tube(s, 0.75, front + 0.3); if (t) grooves.push(t); }
  const out = { areas, lines, grooves, balls };
  GEOS.set(key, out);
  return out;
}

/* normals averaged where faces meet, for the ink shell: pushed out along these it stays closed at the hard edges */
function shellNormals(geo) {
  const p = geo.attributes.position, n = geo.attributes.normal, sum = new Map(), keys = new Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const k = Math.round(p.getX(i) * 40) + ',' + Math.round(p.getY(i) * 40) + ',' + Math.round(p.getZ(i) * 40);
    keys[i] = k;
    let a = sum.get(k);
    if (!a) sum.set(k, (a = [0, 0, 0]));
    a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i);
  }
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const a = sum.get(keys[i]), l = Math.hypot(a[0], a[1], a[2]) || 1;
    out[i * 3] = a[0] / l; out[i * 3 + 1] = a[1] / l; out[i * 3 + 2] = a[2] / l;
  }
  geo.setAttribute('snormal', new THREE.BufferAttribute(out, 3));
}

/* the ink line: a black shell pushed out along the averaged normals, drawn from inside so only its rim shows */
const SHELLS = new Map();
function shellMat(w) {
  const key = w.toFixed(2);
  if (!SHELLS.has(key)) {
    const m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = 'attribute vec3 snormal;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + snormal * ' + key + ';');
    };
    m.customProgramCacheKey = () => 'psink' + key;
    SHELLS.set(key, m);
  }
  return SHELLS.get(key);
}

/* fur, scale and hide: a fine noise the light picks out, so a figure isn't a flat sheet of colour */
let furTex = null;
function fur() {
  if (furTex) return furTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), im = x.createImageData(128, 128);
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 128 * 128; i++) { const v = 110 + rnd() * 110; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
  x.putImageData(im, 0, 0);
  x.globalAlpha = 0.35; x.strokeStyle = '#000'; x.lineWidth = 1;
  for (let k = 0; k < 220; k++) { const a = rnd() * 128, b = rnd() * 128; x.beginPath(); x.moveTo(a, b); x.lineTo(a + 3 + rnd() * 5, b + 1 + rnd() * 3); x.stroke(); }
  furTex = new THREE.CanvasTexture(c);
  furTex.wrapS = furTex.wrapT = THREE.RepeatWrapping;
  furTex.repeat.set(1 / 22, 1 / 22);   // ExtrudeGeometry's UVs are its own x and y, in shape units
  return furTex;
}
const skin = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.58, metalness: 0, bumpMap: fur(), bumpScale: 0.55 });

/* one figure: areas, lines, grooves; inked is the ink line's width in shape units (0 for none) */
let grooveMat = null;
function figure(shape, depth, mat, inked) {
  const g = new THREE.Group(), P = partsOf(shape, depth);
  const groove = grooveMat || (grooveMat = new THREE.MeshStandardMaterial({ color: INK, roughness: 0.8 }));
  const add = (geo, m, w) => {
    const o = new THREE.Mesh(geo, m); o.castShadow = true; g.add(o);
    if (w) { const sh = new THREE.Mesh(geo, shellMat(w)); g.add(sh); }
  };
  for (const geo of P.areas) add(geo, mat, inked);
  for (const t of P.lines) add(t.geo, mat, inked * 0.7);
  for (const geo of P.balls) { const b = new THREE.Mesh(geo, mat); b.castShadow = true; g.add(b); }
  for (const t of P.grooves) { const o = new THREE.Mesh(t.geo, groove); g.add(o); }
  return g;
}
const BALL = new THREE.SphereGeometry(1, 10, 8);
const PROP_INK = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });

/* ---------- the figurines ---------- */
function figurines(FIGS) {
  const W = 408, H = 258;   // the box x -8..128, y -10..76 in shape units, at 3 pixels a unit
  const R = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  R.setPixelRatio(1); R.setSize(W, H, false);
  R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  R.setClearColor(0x000000, 0);
  const S = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-68, 68, 82, -4, -300, 300);
  cam.position.set(0, 0, 150); cam.lookAt(0, 0, 0);
  S.add(new THREE.HemisphereLight(0xbfc8ff, 0x3a2418, 0.55));
  const key = new THREE.PointLight(0xffc996, 2.4, 0, 0);   // low and warm from the upper left, close, so it falls off across the body
  key.position.set(-46, 88, 74); S.add(key);
  const rim = new THREE.DirectionalLight(0x86b0ff, 1.9);   // cool, from behind on the right: it catches the rounded edges
  rim.position.set(70, 40, -55); S.add(rim);
  const fill = new THREE.DirectionalLight(0xffe6cc, 0.35); fill.position.set(0, -20, 100); S.add(fill);
  const mats = { [BONE]: skin('#F3E5CC'), [INK]: skin('#3A2530') };   // the ink figure lifted a little, so the light can shape it
  const jobs = [];
  for (const shape of Object.keys(SHAPES)) for (const fillInk of [BONE, INK]) jobs.push([shape, fillInk]);
  return new Promise((done) => {
    let i = 0, cur = null;
    const next = () => {
      if (i >= jobs.length) { if (cur) S.remove(cur); R.dispose(); R.forceContextLoss(); done(); return; }
      const [shape, fillInk] = jobs[i++];
      if (cur) S.remove(cur);
      cur = figure(shape, 6, mats[fillInk], 0);
      S.add(cur);
      try { R.render(S, cam); } catch (e) { done(); return; }
      R.domElement.toBlob((b) => {
        if (b) FIGS.set(shape + '|' + fillInk, URL.createObjectURL(b));
        if (i % 25 === 0 || i >= jobs.length) window.dispatchEvent(new Event('ps-figs'));
        setTimeout(next, 0);
      }, 'image/png');
    };
    next();
  });
}

/* ---------- the battlefield ---------- */
const BIOMES = {
  savanna:    { sky: ['#2A1D47', '#C9724A', '#FFC57E'], ground: '#B8934A', dark: '#86662E', far: '#6E4A3C' },
  rainforest: { sky: ['#122338', '#3C6A58', '#BFD08E'], ground: '#3F5F2A', dark: '#2A421E', far: '#203A2C' },
  ocean:      { sky: ['#17234C', '#4877B6', '#F4B47A'], ground: '#C7AF7C', dark: '#8E7A50', far: '#2D4D6E', water: '#1E6E8E' },
  arctic:     { sky: ['#1A2145', '#6A84C6', '#F3C8AE'], ground: '#E4ECF5', dark: '#B9CADF', far: '#9AAFD4' },
  desert:     { sky: ['#2D1B3F', '#D4704A', '#FFD08A'], ground: '#D8A862', dark: '#B07A3A', far: '#97573C' },
  wetland:    { sky: ['#1B293D', '#66887A', '#E8C489'], ground: '#566A36', dark: '#3C4C26', far: '#33473A', water: '#2B4A46' },
  mountain:   { sky: ['#191D3D', '#5B6CA6', '#EFB78D'], ground: '#7B7367', dark: '#58524A', far: '#4A4A68' },
  none:       { sky: ['#1A1220', '#3A2A3A', '#6A4A4A'], ground: '#3A2E34', dark: '#2A2026', far: '#2A2026' },
};

function groundCanvas(b) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = b.ground; x.fillRect(0, 0, 256, 256);
  let s = 11;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 900; k++) {
    x.globalAlpha = 0.08 + rnd() * 0.18; x.fillStyle = rnd() < 0.6 ? b.dark : '#ffffff';
    const w = 2 + rnd() * 10; x.fillRect(rnd() * 256, rnd() * 256, w, 1 + rnd() * 2.5);
  }
  return c;
}
const rgbOf = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/* the attack poses: a lean about a pivot (rz, px), a step (dx, dy), a squash (sx, sy) and a bend of the front half (bend),
   all in shape units with the animal facing right */
const POSES = {
  stand:   { rz: 0,     px: 0,   dx: 0,   dy: 0, sx: 1,    sy: 1,    bend: 0 },
  pounce:  { rz: 0.10,  px: -50, dx: 14,  dy: 4, sx: 1.1,  sy: 0.92, bend: 0.25 },
  rear:    { rz: 0.30,  px: -48, dx: -2,  dy: 0, sx: 0.98, sy: 1.04, bend: 0.55 },
  lunge:   { rz: -0.06, px: 40,  dx: 14,  dy: 0, sx: 1.1,  sy: 0.9,  bend: -0.3 },
  ram:     { rz: -0.12, px: 45,  dx: 17,  dy: 0, sx: 1.04, sy: 0.92, bend: -0.6 },
  coil:    { rz: -0.04, px: 40,  dx: -7,  dy: 0, sx: 1.07, sy: 0.82, bend: -0.2 },
  strike:  { rz: 0.04,  px: -40, dx: 9,   dy: 0, sx: 1.05, sy: 0.97, bend: 0.75 },
  reel:    { rz: 0.08,  px: -50, dx: -11, dy: 0, sx: 0.95, sy: 1.02, bend: 0.15 },   // took the hit
  triumph: { rz: 0.26,  px: -48, dx: 0,   dy: 0, sx: 1,    sy: 1.05, bend: 0.6 },
};
const ATTACKS = {
  apex: ['pounce', 'rear', 'lunge'], bulwark: ['ram', 'coil', 'ram'], sprinter: ['lunge', 'pounce', 'coil'],
  ranger: ['rear', 'strike', 'lunge'], swarm: ['coil', 'strike', 'lunge'],
};
const ASH = new THREE.Color('#4A4248');

function mulberry(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

class Field {
  constructor() {
    const R = (this.R = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'default' }));
    this.pr = Math.min(window.devicePixelRatio || 1, 2);
    R.setPixelRatio(this.pr);
    R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.08;
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    this.canvas = R.domElement;
    this.canvas.className = 'field3d';
    this.canvas.setAttribute('aria-hidden', 'true');
    const S = (this.S = new THREE.Scene());
    this.cam = new THREE.PerspectiveCamera(16, 340 / 90, 20, 3000);
    this.cam.position.set(0, 96, 480); this.cam.lookAt(0, 33, 0);
    S.add((this.hemi = new THREE.HemisphereLight(0x9aaae0, 0x3a2a20, 0.55)));
    const key = (this.key = new THREE.DirectionalLight(0xffc28a, 2.7));   // low warm sun from the front left: long shadows back to the right
    key.position.set(-280, 150, 250); key.target.position.set(20, 0, -20);
    key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -260, right: 260, top: 180, bottom: -180, near: 20, far: 1100 });
    key.shadow.bias = -0.0006; key.shadow.normalBias = 0.6;
    S.add(key); S.add(key.target);
    const rim = new THREE.DirectionalLight(0x80a8ff, 1.7);   // cool rim from behind on the right
    rim.position.set(240, 130, -280); S.add(rim);
    /* one ground, one sky and one fog for every place, blended as one place morphs into the next */
    this.gCan = document.createElement('canvas'); this.gCan.width = this.gCan.height = 256;
    this.gTex = new THREE.CanvasTexture(this.gCan); this.gTex.colorSpace = THREE.SRGBColorSpace;
    this.gTex.wrapS = this.gTex.wrapT = THREE.RepeatWrapping; this.gTex.repeat.set(18, 10);
    const plane = (this.plane = new THREE.Mesh(new THREE.PlaneGeometry(2600, 1600), new THREE.MeshStandardMaterial({ map: this.gTex, roughness: 0.95 })));
    plane.rotation.x = -Math.PI / 2; plane.position.set(0, 0, -560); plane.receiveShadow = true; S.add(plane);
    this.sCan = document.createElement('canvas'); this.sCan.width = 4; this.sCan.height = 256;
    this.sTex = new THREE.CanvasTexture(this.sCan); this.sTex.colorSpace = THREE.SRGBColorSpace;
    S.background = this.sTex;
    S.fog = this.fog = new THREE.Fog(0x000000, 600, 1500);
    this.sink = 0; this.morph = false; this.fate = null; this.holdMs = 0;
    this.lands = {}; this.land = null; this.slots = {}; this.mats = {}; this.t0 = performance.now(); this.day = -1;
    this.running = false; this.w = 0;
    this.loop = this.loop.bind(this);
  }

  /* the ground for one biome, built the first time it's needed */
  ground(biome) {
    const name = BIOMES[biome] ? biome : 'none';
    if (this.lands[name]) return this.lands[name];
    const b = BIOMES[name], g = new THREE.Group(), rnd = mulberry(name.length * 977 + name.charCodeAt(0));
    g.userData = { sky: b.sky.map(rgbOf), fog: new THREE.Color(b.sky[2]), gc: groundCanvas(b), water: null, sink: 0, depth: 0, grow: 0 };
    const M = (c, r = 0.85) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    /* a prop's ink: the same shape a little bigger, from inside (props are rounded or boxy, so that holds) */
    const ink = (o, w) => { const sh = new THREE.Mesh(o.geometry, PROP_INK); sh.position.copy(o.position); sh.rotation.copy(o.rotation); sh.scale.set(o.scale.x + w, o.scale.y + w, o.scale.z + w); o.userData.ink = sh; g.add(sh); return o; };
    const put = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, w = 0) => {
      const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; o.receiveShadow = true; g.add(o);
      if (w) ink(o, w);
      return o;
    };
    const turn = (o, a, b, c) => { o.rotation.set(a, b, c); if (o.userData.ink) o.userData.ink.rotation.set(a, b, c); };
    const far = M(b.far, 1);
    const hills = (n, h, z, sp) => { for (let i = 0; i < n; i++) put(new THREE.ConeGeometry(1, 1, 7), far, -900 + (i + rnd() * 0.6) * (1800 / n), 0, z - rnd() * 80, sp * (0.7 + rnd() * 0.6), h * (0.6 + rnd() * 0.7), sp * 0.5); };
    const sph = new THREE.IcosahedronGeometry(1, 2), cone = new THREE.ConeGeometry(1, 1, 9), cyl = new THREE.CylinderGeometry(1, 1, 1, 9), rock = new THREE.IcosahedronGeometry(1, 0);
    const behind = (min = -60, max = -260) => min + rnd() * (max - min);
    const across = () => -230 + rnd() * 460;

    if (name === 'savanna') {
      hills(9, 90, -700, 260);
      const bark = M('#5A3A26'), leaf = M('#6E7A34', 0.8), grass = M('#C9A752', 0.9);
      for (let i = 0; i < 4; i++) {
        const x = -250 + i * 165 + rnd() * 60, z = behind(-90, -300), h = 60 + rnd() * 30;
        put(cyl, bark, x, h / 2, z, 2.4, h, 2.4, 0.6);
        put(sph, leaf, x, h + 4, z, 46 + rnd() * 16, 9, 34, 1.4);
      }
      for (let i = 0; i < 70; i++) put(cone, grass, across() * 1.2, 4, -20 + rnd() * 110 - (i % 3) * 60, 2.2, 9 + rnd() * 6, 2.2);
    } else if (name === 'rainforest') {
      hills(10, 140, -650, 220);
      const bark = M('#4A3424'), leaves = [M('#2F5A2A', 0.8), M('#3E7034', 0.8), M('#244A22', 0.8)], fern = M('#4E8A3A', 0.8);
      for (let i = 0; i < 7; i++) {
        const x = -300 + i * 100 + rnd() * 50, z = behind(-70, -320), h = 110 + rnd() * 70;
        put(cyl, bark, x, h / 2, z, 4, h, 4, 0.7);
        for (let k = 0; k < 3; k++) put(sph, leaves[k], x + (rnd() - 0.5) * 30, h - k * 22, z + (rnd() - 0.5) * 20, 30 - k * 4, 22, 26, 1.4);
      }
      for (let i = 0; i < 26; i++) put(cone, fern, across(), 6, -10 + rnd() * 90 - 40, 9, 14, 9);
    } else if (name === 'ocean') {
      g.userData.depth = 30;   // the shared ground drops to the seabed
      hills(6, 50, -900, 300);
      const water = new THREE.Mesh(new THREE.PlaneGeometry(2600, 1400, 96, 24),
        new THREE.MeshStandardMaterial({ color: b.water, roughness: 0.22, metalness: 0.1, transparent: true, opacity: 0.84 }));
      water.rotation.x = -Math.PI / 2; water.position.set(0, 0, -500); water.receiveShadow = true; g.add(water);
      water.userData.base = Float32Array.from(water.geometry.attributes.position.array);
      g.userData.water = water; g.userData.sink = 0.3;
    } else if (name === 'arctic') {
      hills(9, 160, -700, 240);
      const ice = new THREE.MeshStandardMaterial({ color: '#CFE6F7', roughness: 0.18, metalness: 0.05 }), snow = M('#F4F8FC', 0.9);
      for (let i = 0; i < 9; i++) { const o = put(new THREE.BoxGeometry(1, 1, 1), ice, across() * 1.1, 6, behind(-50, -240), 18 + rnd() * 26, 10 + rnd() * 22, 16 + rnd() * 20, 2.2); turn(o, 0, rnd() * 3, 0); }
      for (let i = 0; i < 18; i++) put(sph, snow, across() * 1.2, 0, -20 + rnd() * 100 - 60, 16 + rnd() * 18, 4 + rnd() * 3, 10 + rnd() * 10);
    } else if (name === 'desert') {
      hills(7, 60, -800, 340);
      const sand = M(b.ground, 0.95), stone = M('#9A6A48', 0.9);
      for (let i = 0; i < 8; i++) put(sph, sand, across() * 1.3, -2, behind(-80, -360), 70 + rnd() * 60, 14 + rnd() * 16, 40 + rnd() * 30);
      for (let i = 0; i < 9; i++) { const o = put(rock, stone, across(), 4, -30 + rnd() * 110 - (i % 2) * 120, 6 + rnd() * 10, 5 + rnd() * 9, 6 + rnd() * 9, 1.0); turn(o, rnd(), rnd() * 3, rnd()); }
    } else if (name === 'wetland') {
      hills(10, 70, -700, 230);
      const pool = new THREE.MeshStandardMaterial({ color: b.water, roughness: 0.12, metalness: 0.2 }), reed = M('#7A8A40', 0.8), cat = M('#5A3A22', 0.8);
      for (let i = 0; i < 7; i++) { const o = put(new THREE.CircleGeometry(1, 28), pool, across() * 1.2, 0.4, -40 + rnd() * 120 - 70, 30 + rnd() * 40, 14 + rnd() * 20, 1); o.rotation.x = -Math.PI / 2; o.castShadow = false; }
      for (let i = 0; i < 46; i++) {
        const x = across() * 1.2, z = behind(-40, -200), h = 18 + rnd() * 22;
        put(cyl, reed, x, h / 2, z, 0.7, h, 0.7);
        if (rnd() < 0.4) put(cyl, cat, x, h + 3, z, 1.6, 7, 1.6);
      }
    } else if (name === 'mountain') {
      const peak = M('#55546E', 0.95), cap = M('#EEF2FA', 0.6), stone = M('#6E675D', 0.9);
      for (let i = 0; i < 6; i++) {
        const x = -800 + i * 320 + rnd() * 120, z = -650 - rnd() * 150, h = 300 + rnd() * 180, r = 170 + rnd() * 70;
        put(cone, peak, x, h / 2, z, r, h, r * 0.7);
        put(cone, cap, x, h - h * 0.14, z, r * 0.3, h * 0.3, r * 0.22);
      }
      for (let i = 0; i < 12; i++) { const o = put(rock, stone, across() * 1.2, 6, -20 + rnd() * 140 - (i % 3) * 90, 8 + rnd() * 18, 6 + rnd() * 14, 8 + rnd() * 16, 1.1); turn(o, rnd(), rnd() * 3, rnd()); }
    } else {
      hills(8, 70, -700, 260);
    }
    for (const c of g.children) c.userData.rise = [c.position.y, c.scale.y];
    g.visible = false;
    this.S.add(g);
    this.lands[name] = g;
    return g;
  }

  mat(role) {
    if (!this.mats[role]) this.mats[role] = skin(ROLE_INK[role] || ROLE_INK.apex);
    return this.mats[role];
  }

  /* per animal: its own copies of the materials, so it can bend into a pose and fade when it falls on its own */
  dress(body, slot) {
    const copies = new Map();
    body.traverse((o) => {
      if (!o.isMesh) return;
      const src = o.material;
      if (!copies.has(src)) {
        const m = src.clone(), prev = src.onBeforeCompile, key = src.customProgramCacheKey ? src.customProgramCacheKey() : '';
        m.onBeforeCompile = (sh, r) => {
          if (prev) prev.call(src, sh, r);
          sh.uniforms.uBend = slot.bend;
          /* the front half (x past the middle) lifts or drops on a curve: a raised head to rear or strike, a lowered one to ram */
          sh.vertexShader = 'uniform float uBend;\n' + sh.vertexShader.replace('#include <project_vertex>',
            '{ float bx = max(0.0, transformed.x - 8.0); transformed.y += uBend * bx * bx * 0.0042; transformed.x -= abs(uBend) * bx * 0.06; }\n#include <project_vertex>');
        };
        m.customProgramCacheKey = () => key + '|psbend';
        m.userData = { base: m.color ? m.color.clone() : null, fades: src !== grooveMat && !!m.isMeshStandardMaterial };
        copies.set(src, m);
      }
      o.material = copies.get(src);
    });
    slot.mats = [...copies.values()];
  }

  /* put the canvas in el and show this ground with these members ([{ r, a }]); outcome is { role: true won, false lost };
     fate is 'dead' on the day the pack is beaten and 'won' when it sees out the year */
  show(el, biome, members, outcome, day, fate) {
    if (this.canvas.parentNode !== el) { el.innerHTML = ''; el.appendChild(this.canvas); this.w = 0; }
    const land = this.ground(biome);
    if (land !== this.land) {
      if (!this.land) land.userData.grow = 1;   // the first place just appears
      this.land = land; land.visible = true; this.morph = true;
      for (const L of Object.values(this.lands)) L.userData.dirty = true;
    }
    /* the same spacing as the flat battlefield: by their own width, shrunk to fit */
    const W = 340, GAP = 7, PAD = 12;
    const scales = members.map((m) => 0.34 + 0.56 * Math.min(1, Math.log10(m.a.kg + 1) / 4.9));
    const span = scales.reduce((n, s) => n + 116 * s, 0) + GAP * Math.max(0, members.length - 1);
    const k = Math.min(1, (W - PAD * 2) / Math.max(1, span));
    let x = PAD + ((W - PAD * 2) - span * k) / 2;
    const seen = new Set();
    members.forEach((m, i) => {
      const s = scales[i] * k, wide = 116 * s;
      let slot = this.slots[m.r];
      if (!slot || slot.name !== m.a.name) {
        if (slot) this.drop(slot);
        const g = new THREE.Group(), fall = new THREE.Group(), pose = new THREE.Group();
        const body = figure(shapeFor(m.a.name), 12, this.mat(m.r), 2.6);
        body.traverse((o) => { if (o.isMesh) o.receiveShadow = false; });
        slot = { g, fall, pose, body, name: m.a.name, x: x + wide / 2 - W / 2, i, appear: 0, bend: { value: 0 },
                 cur: { ...POSES.stand }, want: POSES.stand, dying: false, dead: 0, fallSide: (i % 2 ? 1 : -1) };
        this.dress(body, slot);
        fall.position.z = -13; pose.position.z = 13;   // the fall tips over the back edge of the feet, away from you
        pose.add(body); fall.add(pose); g.add(fall);
        this.S.add(g);
        this.slots[m.r] = slot;
      }
      slot.tx = x + wide / 2 - W / 2; slot.s = s; slot.i = i; slot.role = m.r;
      slot.won = outcome ? outcome[m.r] : null;
      seen.add(m.r);
      x += wide + GAP * k;
    });
    for (const r of Object.keys(this.slots)) if (!seen.has(r)) { this.drop(this.slots[r]); delete this.slots[r]; }
    const slots = Object.values(this.slots).sort((a, b) => a.i - b.i);
    if (day !== this.day || (fate || null) !== this.fate) {
      this.day = day; this.fate = fate || null; this.holdMs = 0;
      for (const sl of slots) {
        if (!this.fate) this.revive(sl);
        if (this.fate === 'won') sl.want = POSES.triumph;
        else if (sl.won === false) sl.want = POSES.reel;
        else if (sl.won) { const pool = ATTACKS[sl.role] || ATTACKS.apex; sl.want = POSES[pool[(day * 5 + sl.i * 2) % pool.length]]; }
        else sl.want = POSES.stand;
      }
      if (this.fate === 'dead') {
        /* the ones that lost the last day go first, then the rest, one after another */
        const order = slots.filter((sl) => sl.won === false).concat(slots.filter((sl) => sl.won !== false));
        order.forEach((sl, n) => { sl.dying = true; sl.dead = -0.5 - n * 0.34; });
        this.holdMs = Math.round((0.5 + order.length * 0.34 + 0.6 + 0.5) * 1000);
      } else if (this.fate === 'won') this.holdMs = 1300;
    }
    if (!this.running) { this.running = true; requestAnimationFrame(this.loop); }
    return true;
  }

  revive(sl) {
    if (!sl.dying) return;
    sl.dying = false; sl.dead = 0; sl.fall.rotation.set(0, 0, 0);
    for (const m of sl.mats) if (m.userData.fades && m.userData.base) m.color.copy(m.userData.base);
  }

  drop(sl) { this.S.remove(sl.g); for (const m of sl.mats || []) m.dispose(); }

  /* one place grows out of the ground as the last one sinks back in; the ground, sky and fog blend between them */
  blend(dt) {
    const step = dt / 0.38, lands = Object.values(this.lands);
    let moving = false;
    for (const L of lands) {
      const u = L.userData, want = L === this.land ? 1 : 0, before = u.grow;
      u.grow = want ? Math.min(1, u.grow + step) : Math.max(0, u.grow - step);
      if (u.grow !== want) moving = true;
      if (u.grow !== before || u.dirty) { u.dirty = false; this.lift(L); }
    }
    const live = lands.filter((L) => L.userData.grow > 0.002);
    const ws = live.map((L) => { const g = L.userData.grow; return g * g * (3 - 2 * g); });
    let total = ws.reduce((n, w) => n + w, 0);
    if (!live.length || total <= 0) { this.morph = moving; return; }
    /* ground: a running average, so the mix stays smooth whichever place drops out first */
    const x = this.gCan.getContext('2d');
    let cum = 0;
    live.forEach((L, n) => { cum += ws[n]; x.globalAlpha = n === 0 ? 1 : ws[n] / cum; x.drawImage(L.userData.gc, 0, 0); });
    x.globalAlpha = 1; this.gTex.needsUpdate = true;
    const mix = (f) => live.reduce((n, L, i) => n + f(L.userData) * ws[i], 0) / total;
    const stop = (j) => 'rgb(' + [0, 1, 2].map((c) => Math.round(mix((u) => u.sky[j][c]))).join(',') + ')';
    const sx = this.sCan.getContext('2d'), gr = sx.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, stop(0)); gr.addColorStop(0.62, stop(1)); gr.addColorStop(1, stop(2));
    sx.fillStyle = gr; sx.fillRect(0, 0, 4, 256); this.sTex.needsUpdate = true;
    this.fog.color.setRGB(mix((u) => u.fog.r), mix((u) => u.fog.g), mix((u) => u.fog.b));
    this.plane.position.y = -mix((u) => u.depth);
    this.sink = mix((u) => u.sink);
    this.morph = moving;
  }

  lift(L) {
    const u = L.userData, e = u.grow * u.grow * (3 - 2 * u.grow);
    L.visible = u.grow > 0.002;
    for (const c of L.children) {
      if (c === u.water) { c.material.opacity = 0.84 * e; c.visible = e > 0.01; continue; }
      const b = c.userData.rise; if (!b) continue;
      c.scale.y = Math.max(0.001, b[1] * e); c.position.y = b[0] * e;
    }
  }

  loop(now) {
    const el = this.canvas.parentNode;
    if (!el || !this.canvas.isConnected || el.offsetParent === null) { this.running = false; return; }
    requestAnimationFrame(this.loop);
    if (now - (this.last || 0) < 30) return;   // about 30 a second is plenty for a strip this size
    const dt = Math.min(0.1, (now - (this.last || now)) / 1000); this.last = now;
    const w = el.clientWidth;
    if (w && w !== this.w) { this.w = w; this.R.setSize(w, Math.round(w * 90 / 340), false); }
    if (this.morph) this.blend(dt);
    const t = (now - this.t0) / 1000, sink = this.sink;
    const ease = Math.min(1, dt * 9);
    for (const sl of Object.values(this.slots)) {
      sl.x += (sl.tx - sl.x) * Math.min(1, dt * 8);
      sl.appear = Math.min(1, sl.appear + dt / 0.35);
      const c = sl.cur, p = sl.dying && sl.dead >= 0 ? sl.cur : sl.want;
      for (const key in c) c[key] += (p[key] - c[key]) * ease;
      const h = 72 * sl.s, breathe = sl.dying ? 1 : 1 + 0.012 * Math.sin(t * 2.2 + sl.i * 1.7);
      const bob = sink ? Math.sin(t * 1.6 + sl.i) * 1.4 * sink / 0.3 : 0;
      const a = sl.appear * sl.appear * (3 - 2 * sl.appear);   // grows up out of the ground
      sl.g.position.set(sl.x, -h * sink + bob, 0);
      sl.g.scale.set(sl.s, sl.s * breathe * Math.max(0.001, a), sl.s);
      sl.pose.position.x = c.px + c.dx; sl.pose.position.y = c.dy;
      sl.pose.rotation.z = c.rz; sl.pose.scale.set(c.sx, c.sy, 1);
      sl.body.position.x = -c.px;
      sl.bend.value = c.bend;
      if (sl.dying) {
        sl.dead += dt;
        const d = Math.max(0, Math.min(1, sl.dead / 0.6));
        /* it topples over backwards, picking up speed, lands and settles; its colour drains */
        const tip = d < 0.8 ? 1.58 * (d / 0.8) * (d / 0.8) : 1.58 - 0.08 * Math.sin(((d - 0.8) / 0.2) * Math.PI);
        sl.fall.rotation.x = -tip; sl.fall.rotation.y = sl.fallSide * 0.18 * d;
        for (const m of sl.mats) if (m.userData.fades && m.userData.base) m.color.copy(m.userData.base).lerp(ASH, 0.55 * d);
      }
    }
    const water = this.land && this.land.userData.water;
    if (water && water.visible) {
      const pos = water.geometry.attributes.position, base = water.userData.base;
      for (let i = 0; i < pos.count; i++) {
        const bx = base[i * 3], by = base[i * 3 + 1];
        pos.array[i * 3 + 2] = Math.sin(bx * 0.02 + t * 1.3) * 2.2 + Math.sin(by * 0.035 - t * 0.9) * 1.6;
      }
      pos.needsUpdate = true; water.geometry.computeVertexNormals();
    }
    try { this.R.render(this.S, this.cam); } catch (e) { this.running = false; }
  }
}

const shapeFor = (name) => (SHAPE_OF[name] && SHAPES[SHAPE_OF[name]] ? SHAPE_OF[name] : 'cat');

/* null without WebGL; otherwise the battlefield, with the figurines being shot in the background */
export async function start(figs) {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2') || probe.getContext('webgl');
  if (!gl) return null;
  const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
  let field;
  try { field = new Field(); } catch (e) { return null; }
  if (figs) figurines(figs).catch(() => {});
  return field;
}
