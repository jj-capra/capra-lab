/* Par-Tee Time · the course in 3D (JC, Dec 11 2026: the Goat Getaway look for Par-Tee Time: "a happy medium"
   between the comic and real 3D, objects easy to tell apart, dramatic light).

   A WebGL canvas sits under the game's own canvas (#cv). It draws the hole the overhead view shows: the
   ground is the game's own flat picture of the hole (drawHoleStatic with flat = true, the same picture the
   shot camera lays down), and everything that stands up (rails, walls, bumpers, buildings, windmill sails,
   octopus arms, clock hands, cars, pendulums...) is real 3D, built from the same outlines the shot camera
   uses (camStatic, camMovers), with a black ink line round each piece and a low, hard evening sun.
   The camera looks straight down over the middle of the screen at the height that makes the ground line up
   with the game's own view to the pixel, so balls, the aim guide, the flag and the comic words, still drawn
   by the game on #cv, sit exactly where they did. Physics, scoring and the shot camera are not touched.
   If WebGL is missing or anything here throws, the layer takes itself away and the comic course comes back. */
import * as THREE from 'three';

const TAU = Math.PI * 2;
const INK = '#0b0916';
const FOV = 22;
const TEX = 3;                       // ground picture: pixels per world unit

// world (x right, y down the screen, z up) to three (x, y up, z down the screen)
const V = (x, y, z) => new THREE.Vector3(x, z, y);

/* ---------------- colors and materials ---------------- */
const COLORS = new Map();
function col(s) {
  let c = COLORS.get(s);
  if (!c) { c = new THREE.Color(); try { c.setStyle(s || '#888888'); } catch (e) { c.set('#888888'); } COLORS.set(s, c); }
  return c;
}
function makeMaterials() {
  return {
    matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0, side: THREE.DoubleSide }),
    paint: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.15, side: THREE.DoubleSide }),
    metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.85, side: THREE.DoubleSide }),
    glass: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.08, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.8, side: THREE.DoubleSide }),
    ink: new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }),
  };
}
const KINDS = ['matte', 'paint', 'metal', 'glass'];
// the black shell for a round part, pushed out along its normals and drawn from the inside so only its rim shows
const SHELLS = new Map();
function shellMat(w) {
  const key = Math.round(w * 100);
  if (!SHELLS.has(key)) {
    const m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${(key / 100).toFixed(2)};`); };
    m.customProgramCacheKey = () => 'shell' + key;
    SHELLS.set(key, m);
  }
  return SHELLS.get(key);
}

/* ---------------- triangles ---------------- */
// A growing list of triangles with a color each; turned into a mesh (flat shaded: every triangle its own normal)
class Tris {
  constructor() { this.p = []; this.c = []; }
  tri(a, b, c, color) {
    this.p.push(a[0], a[2], a[1], b[0], b[2], b[1], c[0], c[2], c[1]);
    for (let i = 0; i < 3; i++) this.c.push(color.r, color.g, color.b);
  }
  face(pts, color) {
    const n = pts.length;
    if (n < 3) return;
    if (n === 3) { this.tri(pts[0], pts[1], pts[2], color); return; }
    if (n === 4) { this.tri(pts[0], pts[1], pts[2], color); this.tri(pts[0], pts[2], pts[3], color); return; }
    let tr;
    try { tr = THREE.ShapeUtils.triangulateShape(pts.map(q => new THREE.Vector2(q[0], q[1])), []); } catch (e) { tr = null; }
    if (!tr || !tr.length) { for (let i = 1; i < n - 1; i++) this.tri(pts[0], pts[i], pts[i + 1], color); return; }
    for (const [i, j, k] of tr) this.tri(pts[i], pts[j], pts[k], color);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals();
    return g;
  }
}
// The same, written into buffers kept from frame to frame (for what moves)
class LiveTris {
  constructor(mat, cap = 6000, shadow = true) {
    this.cap = cap; this.n = 0;
    this.pos = new Float32Array(cap * 9); this.colr = new Float32Array(cap * 9);
    const g = this.g = new THREE.BufferGeometry();
    this.pa = new THREE.BufferAttribute(this.pos, 3); this.pa.setUsage(THREE.DynamicDrawUsage);
    this.ca = new THREE.BufferAttribute(this.colr, 3); this.ca.setUsage(THREE.DynamicDrawUsage);
    this.na = new THREE.BufferAttribute(new Float32Array(cap * 9), 3); this.na.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pa); g.setAttribute('color', this.ca); g.setAttribute('normal', this.na);
    g.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false;
    this.mesh.castShadow = shadow; this.mesh.receiveShadow = shadow;
  }
  begin() { this.n = 0; }
  tri(a, b, c, color) {
    if (this.n >= this.cap) return;
    const o = this.n * 9, P = this.pos, C = this.colr, N = this.na.array;
    P[o] = a[0]; P[o + 1] = a[2]; P[o + 2] = a[1]; P[o + 3] = b[0]; P[o + 4] = b[2]; P[o + 5] = b[1]; P[o + 6] = c[0]; P[o + 7] = c[2]; P[o + 8] = c[1];
    const ux = P[o + 3] - P[o], uy = P[o + 4] - P[o + 1], uz = P[o + 5] - P[o + 2], vx = P[o + 6] - P[o], vy = P[o + 7] - P[o + 1], vz = P[o + 8] - P[o + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
    for (let i = 0; i < 3; i++) { C[o + i * 3] = color.r; C[o + i * 3 + 1] = color.g; C[o + i * 3 + 2] = color.b; N[o + i * 3] = nx; N[o + i * 3 + 1] = ny; N[o + i * 3 + 2] = nz; }
    this.n++;
  }
  face(pts, color) { Tris.prototype.face.call(this, pts, color); }
  end() {
    this.g.setDrawRange(0, this.n * 3);
    for (const a of [this.pa, this.ca, this.na]) { a.clearUpdateRanges && a.clearUpdateRanges(); a.addUpdateRange ? a.addUpdateRange(0, this.n * 9) : null; a.needsUpdate = true; }
  }
}

/* ---------------- the ink line round a standing piece ---------------- */
function area2(poly) { let a = 0; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; } return a; }
// the outline pushed out by w (mitred, with a limit at sharp corners)
function grow(poly, w) {
  const n = poly.length, sg = area2(poly) > 0 ? 1 : -1, out = [];
  const nrm = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1; return [sg * dy / L, -sg * dx / L]; };
  for (let i = 0; i < n; i++) {
    const p = poly[(i - 1 + n) % n], c = poly[i], q = poly[(i + 1) % n];
    const a = nrm(p, c), b = nrm(c, q);
    let mx = a[0] + b[0], my = a[1] + b[1]; const L = Math.hypot(mx, my);
    if (L < 1e-4) { mx = a[0]; my = a[1]; } else { mx /= L; my /= L; }
    const k = Math.min(3, 1 / Math.max(0.33, mx * a[0] + my * a[1]));
    out.push([c[0] + mx * w * k, c[1] + my * w * k]);
  }
  return out;
}
function convexHull(pts) {
  const P = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (P.length < 3) return P;
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  up.pop(); lo.pop(); return lo.concat(up);
}
// a closed prism wound so its faces point out (so drawing it from the inside shows only its rim)
function shellPrism(T, poly, z0, z1, color) {
  if (poly.length < 3) return;
  const ccw = area2(poly) > 0;                       // in x-right, y-down world coordinates
  const P = ccw ? poly : poly.slice().reverse();
  const n = P.length;
  const top = P.map(([x, y]) => [x, y, z1]), bot = P.map(([x, y]) => [x, y, z0]);
  let tr; try { tr = THREE.ShapeUtils.triangulateShape(P.map(q => new THREE.Vector2(q[0], q[1])), []); } catch (e) { tr = null; }
  if (!tr || !tr.length) { tr = []; for (let i = 1; i < n - 1; i++) tr.push([0, i, i + 1]); }
  const fix = (a, b, c, ox, oy, oz) => {         // order a triangle so its normal points along (ox, oy, oz) in world terms
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    // the normal three will see, mapped back to world axes: three (x, y, z) = world (x, z, y)
    const tx = uz * vy - uy * vz, ty = ux * vz - uz * vx, tz = uy * vx - ux * vy;
    if (tx * ox + ty * oy + tz * oz < 0) T.tri(a, c, b, color); else T.tri(a, b, c, color);
  };
  for (const [i, j, k] of tr) { fix(top[i], top[j], top[k], 0, 0, 1); fix(bot[i], bot[j], bot[k], 0, 0, -1); }
  for (let i = 0; i < n; i++) {   // P has positive area, so each edge's outside is to its (dy, -dx)
    const j = (i + 1) % n, dx = P[j][0] - P[i][0], dy = P[j][1] - P[i][1];
    fix(bot[i], bot[j], top[j], dy, -dx, 0); fix(bot[i], top[j], top[i], dy, -dx, 0);
  }
}

/* ---------------- one standing piece (from camStatic / camMovers) into the triangle lists ---------------- */
function kindOf(o, f) {
  if (f && f.o && f.o.glass) return 'glass';
  if (o.gold || o.metal) return 'metal';
  if (o.rail || o.dots || o.bld || o.tunnel) return 'matte';
  return 'paint';
}
function addSolid(buckets, shells, o, w, extra) {
  let zmin = Infinity, zmax = -Infinity, far = false;
  const fb = o.foot && o.foot.length > 2 ? o.foot : null;
  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
  if (fb) for (const [x, y] of fb) { bx0 = Math.min(bx0, x); by0 = Math.min(by0, y); bx1 = Math.max(bx1, x); by1 = Math.max(by1, y); }
  const all = [];
  for (const f of o.faces || []) {
    const color = col(f.c);
    buckets[kindOf(o, f)].face(f.p, color);
    for (const p of f.p) {
      zmin = Math.min(zmin, p[2]); zmax = Math.max(zmax, p[2]); all.push([p[0], p[1]]);
      if (fb && (p[0] < bx0 - 1 || p[0] > bx1 + 1 || p[1] < by0 - 1 || p[1] > by1 + 1)) far = true;
    }
  }
  if (!all.length || !shells) return;
  const foot = fb && !far ? fb : convexHull(all);
  if (foot.length < 3) return;
  shellPrism(shells, grow(foot, w), Math.max(0.06, zmin - w), zmax + w, col(INK));
  if (extra) extra(o);
}

/* ---------------- the layer ---------------- */
class Course3D {
  constructor(api) {
    this.api = api;
    const cv = api.RD.cv;
    if (!cv || !cv.parentNode) throw new Error('no course canvas');
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'course3d';
    this.canvas.setAttribute('aria-hidden', 'true');
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.setClearColor('#120f24');
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.mats = makeMaterials();
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 10, 4000);
    this.camera.up.set(0, 0, -1);
    this.slow = 0;
    this.light();
    // the moving pieces: one buffer per finish, rewritten each frame
    this.live = {};
    for (const k of KINDS) { this.live[k] = new LiveTris(this.mats[k], k === 'glass' ? 600 : 5000); this.scene.add(this.live[k].mesh); }
    this.liveInk = new LiveTris(this.mats.ink, 6000, false); this.scene.add(this.liveInk.mesh);
    this.balls = [];            // round moving parts (pendulum bobs, the octopus, the defenders' heads)
    this.ballGeo = new THREE.SphereGeometry(1, 28, 18);
    this.vig = document.createElement('div');
    this.vig.className = 'course3d-vig';
    cv.parentNode.insertBefore(this.canvas, cv);
    cv.parentNode.insertBefore(this.vig, cv);
    this.key = '';
  }
  light() {
    const s = this.scene;
    // a low, hard evening sun from up the screen and to the left (the way the comic course's shadows already fell): long shadows down and to the right
    const sun = this.sun = new THREE.DirectionalLight('#ffc27a', 3.8);
    const el = 33 * Math.PI / 180, hx = -0.54, hy = -0.84, D = 700;
    sun.position.set(180 + hx * Math.cos(el) * D, Math.sin(el) * D, 320 + hy * Math.cos(el) * D);
    sun.target.position.set(180, 0, 320);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -400, right: 400, top: 400, bottom: -400, near: 200, far: 1300 });
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.35; sun.shadow.radius = 2.5;
    s.add(sun, sun.target);
    s.add(new THREE.HemisphereLight('#9db8ff', '#3a2814', 0.34));
    // a cool rim light from the far side, so every piece's back edge shines against the course
    const rim = new THREE.DirectionalLight('#86aeff', 1.6);
    rim.position.set(180 + 0.6 * 650, 260, 320 + 0.8 * 650); rim.target.position.set(180, 0, 320);
    s.add(rim, rim.target);
    // reflections: a golden-hour sky made up on the spot
    const env = new THREE.Scene(), sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'varying vec3 v; void main(){ float h = v.y; vec3 top = vec3(0.35,0.55,0.95), hor = vec3(1.0,0.72,0.42), gnd = vec3(0.32,0.24,0.15); vec3 c = h > 0.0 ? mix(hor, top, pow(h, 0.6)) : mix(hor, gnd, pow(-h, 0.4)); c += vec3(1.0,0.85,0.6) * 6.0 * pow(max(dot(v, normalize(vec3(-0.3,0.75,-0.5))), 0.0), 60.0); gl_FragColor = vec4(c, 1.0); }',
    }));
    env.add(sky);
    const pm = new THREE.PMREMGenerator(this.renderer);
    s.environment = pm.fromScene(env, 0.03).texture; s.environmentIntensity = 0.4;
    pm.dispose(); sky.geometry.dispose(); sky.material.dispose();
  }
  // everything that doesn't move on this hole: built once a hole (and again if the zoom changes, for the ink's width)
  buildHole(h, w) {
    const api = this.api;
    if (this.hole) { this.scene.remove(this.hole); for (const x of this.own) x.dispose(); }
    const g = this.hole = new THREE.Group(), own = this.own = [];
    const keep = (x) => { own.push(x); return x; };
    // the ground: the game's own flat picture of the hole
    const tc = document.createElement('canvas'); tc.width = api.W * TEX; tc.height = api.H * TEX;
    const tx = tc.getContext('2d'); tx.setTransform(TEX, 0, 0, TEX, 0, 0);
    api.drawHoleStatic(tx, h, true);
    const tex = keep(new THREE.CanvasTexture(tc));
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const ground = new THREE.Mesh(keep(new THREE.PlaneGeometry(api.W, api.H)), keep(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0 })));
    ground.rotation.x = -Math.PI / 2; ground.position.set(api.W / 2, 0, api.H / 2); ground.receiveShadow = true;
    g.add(ground);
    // the dark page round the frame
    const page = new THREE.Mesh(keep(new THREE.PlaneGeometry(api.W * 6, api.H * 6)), keep(new THREE.MeshStandardMaterial({ color: '#120f24', roughness: 1 })));
    page.rotation.x = -Math.PI / 2; page.position.set(api.W / 2, -0.5, api.H / 2); page.receiveShadow = true;
    g.add(page);
    // water catches the sky
    for (const z of h.hazardsC || []) if (z.type === 'water' && z.poly && z.poly.length > 2) {
      const sh = new THREE.Shape(z.poly.map(([x, y]) => new THREE.Vector2(x, y)));
      const geo = keep(new THREE.ShapeGeometry(sh)); geo.rotateX(Math.PI / 2);      // shape x-y lies in three's x-z, y down the screen
      const m = new THREE.Mesh(geo, keep(new THREE.MeshPhysicalMaterial({ color: '#2f5f9e', roughness: 0.06, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.32, side: THREE.DoubleSide })));
      m.position.y = 0.25; m.receiveShadow = true; g.add(m);
    }
    // what stands up
    const B = {}; for (const k of KINDS) B[k] = new Tris();
    const S = new Tris();
    const solids = api.camStatic(h);
    const round = [];
    for (const o of solids) {
      addSolid(B, S, o, w);
      if (o.sphere) round.push({ x: o.sphere.x, y: o.sphere.y, z: o.sphere.z, r: o.sphere.r, c: o.sphere.c, ring: o.sphere.ring });
      if (o.palm) this.palm(g, o.palm, w);
      if (o.star) this.star(g, o.star);
      if (o.tunnel) this.tunnel(B, S, o.tunnel, w);
    }
    for (const k of KINDS) if (B[k].p.length) { const m = new THREE.Mesh(keep(B[k].geometry()), this.mats[k]); m.castShadow = m.receiveShadow = true; g.add(m); }
    if (S.p.length) { const m = new THREE.Mesh(keep(S.geometry()), this.mats.ink); g.add(m); }
    for (const b of round) this.planet(g, b, w);
    this.scene.add(g);
  }
  sphere(parent, x, y, z, r, color, w, kind = 'paint', own) {
    const mat = kind === 'metal' ? new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.85 })
      : new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12 });
    if (own) own.push(mat);
    const m = new THREE.Mesh(this.ballGeo, mat); m.scale.setScalar(r); m.position.copy(V(x, y, z)); m.castShadow = m.receiveShadow = true;
    const ink = new THREE.Mesh(this.ballGeo, shellMat(w / r)); m.add(ink);
    parent.add(m); return m;
  }
  planet(g, b, w) {
    const m = this.sphere(g, b.x, b.y, b.z, b.r, b.c || '#7f9fc6', w, 'paint', this.own);
    if (b.ring) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(b.r * 1.6, Math.max(1, b.r * 0.08), 8, 48), new THREE.MeshStandardMaterial({ color: '#f3e9d2', roughness: 0.5 }));
      this.own.push(ring.geometry, ring.material);
      ring.rotation.x = Math.PI / 2 - 0.35; ring.rotation.y = -0.25; ring.position.copy(m.position); ring.castShadow = true; g.add(ring);
    }
  }
  palm(g, p, w) {   // fronds on top of the trunk
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6 + 0.3, L = p.r * 1.5;
      const leaf = new THREE.Mesh(this.ballGeo, new THREE.MeshStandardMaterial({ color: i % 2 ? '#3f9a58' : '#5cc07a', roughness: 0.6 }));
      this.own.push(leaf.material);
      leaf.scale.set(L, 1.6, p.r * 0.5);
      const holder = new THREE.Group(); holder.position.copy(V(p.x, p.y, p.z + 1)); holder.rotation.y = -a;
      leaf.position.set(L * 0.85, -L * 0.18, 0); leaf.rotation.z = -0.25;
      leaf.castShadow = leaf.receiveShadow = true;
      leaf.add(new THREE.Mesh(this.ballGeo, shellMat(w / L * 1.2)));
      holder.add(leaf); g.add(holder);
    }
  }
  star(g, s) {   // the kicker's star, standing proud of its top
    const sh = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? s.r * 0.18 : s.r * 0.42; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; i ? sh.lineTo(x, y) : sh.moveTo(x, y); }
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 1.4, bevelEnabled: false }); geo.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#f3e9d2', roughness: 0.4 }));
    this.own.push(geo, m.material);
    m.position.set(s.x, s.z + 1.4, s.y); m.castShadow = true; g.add(m);
  }
  tunnel(B, S, b, w) {   // the way through a building: a dark slot at both ends
    const x0 = b.cx - b.tw / 2, x1 = b.cx + b.tw / 2, y0 = b.cy - b.h / 2 - 7, y1 = b.cy + b.h / 2 + 1;
    const c = col('#14101f');
    for (const y of [y0, y1]) B.matte.face([[x0, y, 0.2], [x1, y, 0.2], [x1, y, 14], [x0, y, 14]], c);
  }
  // a round moving part, kept from frame to frame
  liveBall(i, x, y, z, r, color, w) {
    let b = this.balls[i];
    if (!b) { b = this.balls[i] = this.sphere(this.scene, 0, 0, 0, 1, '#ffffff', w); b.userData.w = w; }
    b.visible = true; b.position.copy(V(x, y, z)); b.scale.setScalar(r); b.material.color.set(color);
    const ink = b.children[0]; if (ink) ink.material = shellMat(w / r);
    return b;
  }
  movers(h, t, w) {
    for (const k of KINDS) this.live[k].begin();
    this.liveInk.begin();
    let bi = 0;
    for (const o of this.api.camMovers(h, t)) {
      if (o.laser) continue;              // the beams stay on the game's own canvas
      addSolid(this.live, this.liveInk, o, w);
      if (o.sphere) this.liveBall(bi++, o.sphere.x, o.sphere.y, o.sphere.z, o.sphere.r, o.sphere.c || '#d4af37', w);
      if (o.octo) {   // a big coral head with two eyes looking down the course
        const q = o.octo;
        this.liveBall(bi++, q.x, q.y, q.z, q.r * 0.86, '#e8877a', w);
        for (const s of [-1, 1]) { this.liveBall(bi++, q.x + s * q.r * 0.36, q.y + q.r * 0.45, q.z + q.r * 0.5, q.r * 0.2, '#f6f1e4', w); this.liveBall(bi++, q.x + s * q.r * 0.36, q.y + q.r * 0.56, q.z + q.r * 0.62, q.r * 0.09, INK, w * 0.5); }
      }
      if (o.defender) { const d = o.defender; this.liveBall(bi++, d.x, d.y, 24, d.r * 0.62, '#e9b48c', w); }
    }
    for (let i = bi; i < this.balls.length; i++) this.balls[i].visible = false;
    for (const k of KINDS) this.live[k].end();
    this.liveInk.end();
  }
  // The game calls this each overhead frame, in place of drawing its flat course: shx/shy is the screen shake, in world units
  draw(h, t, shx, shy) {
    if (this.dead) return false;
    const RD = this.api.RD;
    if (!RD.cw || !RD.ch || !RD.s) return false;
    try {
      if (this.cw !== RD.cw || this.ch !== RD.ch) {
        this.cw = RD.cw; this.ch = RD.ch;
        this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(RD.cw, RD.ch, false);
        this.camera.aspect = RD.cw / RD.ch;
      }
      const w = Math.min(2.4, Math.max(0.9, 1.7 / RD.s));       // the ink line: about 1.7 screen points wide
      const key = h.id + '|' + h.num + '|' + w.toFixed(2);
      if (key !== this.key || h !== this.forHole) { this.buildHole(h, w); this.key = key; this.forHole = h; }
      this.movers(h, t, w);
      // straight down over the middle of the screen, at the height where the ground matches the game's own view
      const cx = (RD.cw / 2 - RD.ox) / RD.s - shx, cy = (RD.ch / 2 - RD.oy) / RD.s - shy;
      const Hc = (RD.ch / 2 / RD.s) / Math.tan(FOV / 2 * Math.PI / 180);
      this.camera.position.set(cx, Hc, cy); this.camera.lookAt(cx, 0, cy);
      this.camera.near = Math.max(1, Hc - 160); this.camera.far = Hc + 20;
      this.camera.updateProjectionMatrix();
      const t0 = performance.now();
      this.renderer.render(this.scene, this.camera);
      this.canvas.style.visibility = '';
      // a phone that struggles: fewer pixels, then smaller shadows
      const dt = this.lastTs ? (t0 - this.lastTs) / 1000 : 0.016; this.lastTs = t0;
      this.slow = dt > 0.026 && dt < 0.5 ? this.slow + dt : Math.max(0, this.slow - Math.min(dt, 0.1) * 0.5);
      if (this.slow > 2 && this.dpr > 1) { this.dpr = Math.max(1, this.dpr - 0.5); this.cw = 0; this.slow = 0; }
      else if (this.slow > 2 && this.sun.shadow.mapSize.x > 1024) { this.sun.shadow.mapSize.set(1024, 1024); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } this.slow = 0; }
      return true;
    } catch (err) {
      console.error(err);
      this.kill();
      return false;
    }
  }
  hide() { this.canvas.style.visibility = 'hidden'; this.lastTs = 0; }
  kill() {
    this.dead = true;
    this.canvas.remove(); this.vig.remove();
    try { this.renderer.dispose(); } catch (e) { /* fine */ }
    if (this.api.RD.g3 === this) { this.api.RD.g3 = null; this.api.RD.statKey = ''; }
  }
}

let layer;
// The game calls this once the page is up. Safe to call again.
export function attach(api) {
  if (layer !== undefined) return layer;
  layer = null;
  try { layer = new Course3D(api); api.RD.g3 = layer; } catch (err) { console.warn('Par-Tee Time: no 3D course here', err); }
  return layer;
}
