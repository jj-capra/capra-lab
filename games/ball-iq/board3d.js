// Ball IQ in 3D (Dec 12 2026, JC: "I need most Capra lab games to be more realistic like You Toast", the lab's happy
// medium: lit 3D with the lab's ink outlines, things easy to tell apart, a low warm light and a cool rim).
//
// The plays, the quiz and the scoring don't change: a PlayRun or FieldRun still decides where everybody is. This only
// shows it. The court (or the field) is the flat drawing from draw.js / draw-football.js laid on the floor as a
// picture, seen from behind the play (the half court and football) or from the sideline (the full court). The
// players are 3D, yellow on offense and red on defense; a basketball player has a tag over his head (the overlay in
// game.js), a football player wears his position on his jersey (JC, Dec 12: "The positions can be on the jersey where
// the number normally is so you can see the football players better"): big block letters the overlay paints over the
// chest point, since true-size lettering would be a few pixels tall on a phone. The
// coach's marks lie on the floor like a TV telestrator: a second picture over the floor, redrawn every frame.
//
// Coordinates: the play's x across and y out from the baseline (feet; football yards, y downfield) become the world's
// X and Z, height is Y. Basketball keeps Z = y (the camera behind half court looks down -Z at the basket); football
// flips it, Z = -y, so the camera sits behind the offense looking downfield.
import * as THREE from 'three';
import { HOOP, HOOP2, COURT } from './court.mjs';
import { FIELD, isDF } from './field.mjs';
import { drawCourt } from './draw.js';
import { drawField } from './draw-football.js';

const INK = '#120E18', OUT = '#241C33', TURF_OUT = '#2C5E2C';

export function webglOK() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch { return false; }
}

/* ---------------------------------------------------------------------------------------------- the ink line */
// A shell drawn from inside, pushed out a fixed number of pixels on screen along the averaged normals, so the line is
// the same weight near and far.
function shellNormals(geo) {
  const p = geo.attributes.position, n = geo.attributes.normal, sum = new Map(), keys = new Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const k = Math.round(p.getX(i) * 500) + ',' + Math.round(p.getY(i) * 500) + ',' + Math.round(p.getZ(i) * 500);
    keys[i] = k;
    let a = sum.get(k); if (!a) sum.set(k, (a = [0, 0, 0]));
    a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i);
  }
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const a = sum.get(keys[i]), l = Math.hypot(a[0], a[1], a[2]) || 1;
    out[i * 3] = a[0] / l; out[i * 3 + 1] = a[1] / l; out[i * 3 + 2] = a[2] / l;
  }
  geo.setAttribute('snormal', new THREE.BufferAttribute(out, 3));
  return geo;
}
function inkMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uRes: { value: new THREE.Vector2(800, 600) }, uW: { value: 2 } },
    vertexShader: `attribute vec3 snormal; uniform vec2 uRes; uniform float uW;
      void main() {
        vec4 c = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        vec4 n = projectionMatrix * vec4(normalize(normalMatrix * snormal), 0.0);
        vec2 d = n.xy; float l = length(d); if (l > 1e-5) d /= l;
        c.xy += d * uW * 2.0 / uRes * c.w;
        gl_Position = c;
      }`,
    fragmentShader: 'void main() { gl_FragColor = vec4(0.07, 0.055, 0.094, 1.0); }',
    side: THREE.BackSide,
  });
}

/* ------------------------------------------------------------------------------------- pieces into one mesh */
// part(geometry, colour, position, scale, rotation): moved into place, coloured, given its ink normals
function part(geo, color, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0]) {
  const g = (geo.index ? geo.toNonIndexed() : geo.clone());
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s));
  g.applyMatrix4(m);
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  shellNormals(g);
  const c = new THREE.Color(color), n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
function merge(parts) {
  const names = ['position', 'normal', 'snormal', 'color'];
  let n = 0; for (const g of parts) n += g.attributes.position.count;
  const out = new THREE.BufferGeometry();
  for (const k of names) {
    const a = new Float32Array(n * 3); let o = 0;
    for (const g of parts) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }
    out.setAttribute(k, new THREE.BufferAttribute(a, 3));
  }
  out.computeBoundingSphere();
  return out;
}

const Cap = (r, len) => new THREE.CapsuleGeometry(r, len, 4, 10);
const Cyl = (rt, rb, h, n = 14) => new THREE.CylinderGeometry(rt, rb, h, n);
const Sph = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);
const Box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

/* ----------------------------------------------------------------------------------------------- the players */
// A player one unit tall, facing +Z; scaled to feet or yards. Each moving part is one coloured mesh and its ink.
const SKIN = ['#8D5A3B', '#C68B5E', '#E0A77A', '#5E3A26', '#B07A52', '#F0C29B', '#6E4530'];
const HAIR = ['#1B1210', '#2A1A12', '#4A2C1A', '#0E0B0A', '#3A2418'];
const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const HIP = 0.52, THIGH = 0.24, SHIN = 0.25, SHOULDER = 0.27;
const LOOK = {
  // basketball: tank top and shorts; football: helmet, pads, pants and socks
  bo: { jersey: '#FFD23F', trim: '#120E18', shorts: '#2A2140', shoe: '#F4F1EA', sock: '#FFF8EC' },
  bd: { jersey: '#E8433A', trim: '#FFF8EC', shorts: '#7E1C1F', shoe: '#1B1622', sock: '#FFF8EC' },
  fo: { jersey: '#FFD23F', trim: '#120E18', pants: '#F4EFE6', helmet: '#F5C518', mask: '#2A2140', sock: '#2A2140', shoe: '#1B1622' },
  fd: { jersey: '#E8433A', trim: '#FFF8EC', pants: '#F4EFE6', helmet: '#B8242B', mask: '#D9DCE2', sock: '#B8242B', shoe: '#1B1622' },
};
const GEOS = new Map();
function figureGeos(sport, team, skinI, hairI, big) {
  const key = [sport, team, skinI, hairI, big].join('|');
  if (GEOS.has(key)) return GEOS.get(key);
  const L = LOOK[sport + team], skin = SKIN[skinI], hair = HAIR[hairI], fb = sport === 'f';
  const w = big ? 1.22 : 1;   // a lineman is wider
  // the body from the hips up (the hip pivot is the origin)
  const body = [];
  if (fb) {
    body.push(part(Cyl(0.108, 0.118, 0.16), L.pants, [0, -0.03, 0], [w, 1, 0.78]));
    body.push(part(Cyl(0.15, 0.108, 0.3), L.jersey, [0, 0.16, 0], [w, 1, 0.66]));
    for (const sd of [-1, 1]) body.push(part(Sph(0.08, 12, 8), L.jersey, [sd * 0.12 * w, 0.285, 0], [1.15, 0.72, 1.05]));   // the pads
    body.push(part(Box(0.2 * w, 0.03, 0.02), L.trim, [0, 0.1, 0.07 * 0.95]));   // a stripe across the chest
    body.push(part(Cyl(0.04, 0.045, 0.07), skin, [0, 0.34, 0]));
    body.push(part(Sph(0.068, 16, 12), skin, [0, 0.425, 0.006], [0.95, 1.05, 1]));
    // the helmet: a crown, then sides and back open at the face; the facemask's bars
    body.push(part(new THREE.SphereGeometry(0.088, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), L.helmet, [0, 0.43, -0.006], [0.96, 1.05, 1.06]));
    body.push(part(new THREE.SphereGeometry(0.088, 18, 6, Math.PI / 2 + 0.75, Math.PI * 2 - 1.5, Math.PI / 2, Math.PI * 0.32), L.helmet, [0, 0.43, -0.006], [0.96, 1.05, 1.06]));
    body.push(part(Box(0.012, 0.012, 0.16), L.trim, [0, 0.515, -0.004]));   // the helmet's stripe
    for (const y of [0.41, 0.385]) body.push(part(Box(0.11, 0.011, 0.011), L.mask, [0, y, 0.088]));
    body.push(part(Box(0.011, 0.05, 0.011), L.mask, [0, 0.395, 0.09]));
  } else {
    body.push(part(Cyl(0.106, 0.118, 0.17), L.shorts, [0, -0.035, 0], [w, 1, 0.76]));
    body.push(part(Cyl(0.11, 0.109, 0.018), L.trim, [0, 0.05, 0], [w, 1, 0.76]));     // the waistband
    body.push(part(Cyl(0.125, 0.1, 0.3), L.jersey, [0, 0.165, 0], [w, 1, 0.6]));
    body.push(part(Cyl(0.127, 0.127, 0.02), L.trim, [0, 0.305, 0], [w * 0.7, 1, 0.55]));   // the neckline
    for (const sd of [-1, 1]) body.push(part(Sph(0.05, 12, 8), skin, [sd * 0.118, 0.29, 0], [1, 0.8, 0.9]));
    body.push(part(Cyl(0.033, 0.036, 0.07), skin, [0, 0.345, 0]));
    body.push(part(Sph(0.071, 18, 14), skin, [0, 0.425, 0], [0.95, 1.08, 1]));
    body.push(part(Sph(0.074, 16, 8), hair, [0, 0.445, -0.01], [1, 0.72, 1]));
    body.push(part(Sph(0.016, 8, 6), skin, [0, 0.418, 0.069]));                         // the nose
    for (const sd of [-1, 1]) body.push(part(Sph(0.016, 8, 6), skin, [sd * 0.067, 0.425, 0]));   // the ears
    if (hairI % 2) body.push(part(Cyl(0.075, 0.075, 0.018, 16), L.trim, [0, 0.462, -0.004]));     // a headband
  }
  // an arm from the shoulder: the upper arm, then (from the elbow) the forearm and hand
  const upper = merge(fb ? [part(Cap(0.034, 0.1), L.jersey, [0, -0.085, 0])] : [part(Cap(0.03, 0.11), skin, [0, -0.085, 0])]);
  const fore = merge([part(Cap(0.027, 0.09), skin, [0, -0.075, 0]), part(Sph(0.033, 10, 8), fb ? L.trim : skin, [0, -0.155, 0.004])]);
  // a leg from the hip: the thigh, then (from the knee) the shin and shoe
  const thigh = merge(fb ? [part(Cap(0.05 * w, 0.17), L.pants, [0, -0.12, 0])]
    : [part(Cap(0.044, 0.17), skin, [0, -0.12, 0]), part(Cyl(0.057, 0.055, 0.12), L.shorts, [0, -0.055, 0])]);
  const shin = merge([
    part(Cap(0.038, 0.18), fb ? L.sock : skin, [0, -0.115, 0]),
    part(Cyl(0.04, 0.038, 0.06), L.sock, [0, -0.2, 0]),
    part(Box(0.078, 0.05, 0.14), L.shoe, [0, -0.255, 0.028]),
  ]);
  const out = { body: merge(body), upper, fore, thigh, shin, fb, w };
  GEOS.set(key, out);
  return out;
}

class Figure {
  constructor(world, id, sport) {
    const team = sport === 'f' ? (isDF(id) ? 'd' : 'o') : id[0] === 'x' ? 'd' : 'o';
    const h = hash(id + sport), big = sport === 'f' && /^(c|lg|rg|lt|rt|de\d|dt\d|nt|d\d)$/.test(id);
    const G = figureGeos(sport, team, h % SKIN.length, (h >>> 4) % HAIR.length, big);
    const mat = world.skinMat, ink = world.ink;
    const mesh = (geo, parent, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; parent.add(m); parent.add(new THREE.Mesh(geo, ink)); return m; };
    this.id = id; this.d = team === 'd'; this.big = big; this.sport = sport;
    this.root = new THREE.Group();
    this.hip = new THREE.Group(); this.root.add(this.hip);
    this.torso = new THREE.Group(); this.hip.add(this.torso); mesh(G.body, this.torso);
    this.arms = [1, -1].map((sd) => {   // [left, right]: the figure faces +Z, so its left is +X
      const sh = new THREE.Group(); sh.position.set(sd * (0.135 + (G.fb ? 0.03 : 0)) * G.w, SHOULDER, 0); this.torso.add(sh); mesh(G.upper, sh);
      const el = new THREE.Group(); el.position.y = -0.17; sh.add(el); mesh(G.fore, el);
      return { sh, el, sd };
    });
    this.legs = [1, -1].map((sd) => {
      const hp = new THREE.Group(); hp.position.set(sd * 0.058 * G.w, 0, 0); this.hip.add(hp); mesh(G.thigh, hp);
      const kn = new THREE.Group(); kn.position.y = -THIGH; hp.add(kn); mesh(G.shin, kn);
      return { hp, kn, sd };
    });
    this.top = new THREE.Object3D(); this.top.position.y = 0.53; this.torso.add(this.top);   // over the head, for the tag
    this.chest = new THREE.Object3D(); this.chest.position.set(0, 0.17, 0); this.torso.add(this.chest);   // the jersey's lettering
    this.hand = new THREE.Object3D(); this.hand.position.set(0, -0.16, 0.02); this.arms[1].el.add(this.hand);
    const S = sport === 'f' ? 2.4 : 6.8;   // yards or feet tall (football players a size up, so they and their jerseys read)
    this.root.scale.setScalar(S); this.S = S;
    this.root.visible = false;
    world.scene.add(this.root);
    this.yaw = 0; this.phase = h % 7; this.vx = 0; this.vz = 0; this.px = null; this.pz = null; this.crouch = 0; this.lean = 0; this.act = null;
  }
}

/* --------------------------------------------------------------------------------------------- textures */
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function ballTex() {
  return canvasTex(256, 128, (x, w, h) => {
    x.fillStyle = '#F27B22'; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(120,40,0,.18)'; for (let i = 0; i < 900; i++) x.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);   // the pebbling
    x.strokeStyle = INK; x.lineWidth = 4;
    x.beginPath(); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke();
    for (const u of [w / 4, w * 3 / 4]) { x.beginPath(); x.moveTo(u, 0); x.lineTo(u, h); x.stroke(); }
    for (const u of [0, w / 2, w]) { x.beginPath(); x.ellipse(u, h / 2, w * 0.13, h * 0.5, 0, 0, Math.PI * 2); x.stroke(); }
  });
}
function footballTex() {
  return canvasTex(256, 128, (x, w, h) => {
    x.fillStyle = '#8A4A22'; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(40,15,0,.2)'; for (let i = 0; i < 700; i++) x.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
    x.fillStyle = '#FFF8EC';   // the laces along the top
    x.fillRect(w * 0.47, h * 0.3, w * 0.06, h * 0.4);
    for (let k = 0; k < 6; k++) x.fillRect(w * 0.44, h * (0.33 + k * 0.065), w * 0.12, h * 0.025);
  });
}
function netTex() {
  return canvasTex(128, 64, (x, w, h) => {
    x.clearRect(0, 0, w, h); x.strokeStyle = '#FFFFFF'; x.lineWidth = 2.5;
    for (let u = -h; u < w + h; u += 16) { x.beginPath(); x.moveTo(u, 0); x.lineTo(u + h, h); x.stroke(); x.beginPath(); x.moveTo(u + h, 0); x.lineTo(u, h); x.stroke(); }
  });
}
function boardTex() {
  return canvasTex(240, 140, (x, w, h) => {
    x.clearRect(0, 0, w, h); x.strokeStyle = '#FFF8EC'; x.lineWidth = 10; x.strokeRect(5, 5, w - 10, h - 10);
    x.lineWidth = 7; x.strokeRect(w / 2 - 40, h - 75, 80, 58);
  });
}
function crowdTex() {
  return canvasTex(256, 128, (x, w, h) => {
    x.fillStyle = '#2A2238'; x.fillRect(0, 0, w, h);
    const cols = ['#FFD23F', '#E8433A', '#FFF8EC', '#3B6BD9', '#8D5A3B', '#E0A77A', '#5E3A26', '#6E4BA8'];
    for (let r = 0; r < 8; r++) for (let i = 0; i < 26; i++) {
      x.fillStyle = cols[(r * 7 + i * 13) % cols.length]; x.globalAlpha = 0.55;
      x.beginPath(); x.arc(i * 10 + (r % 2) * 5 + 4, r * 16 + 8, 3.4, 0, Math.PI * 2); x.fill();
    }
    x.globalAlpha = 1;
  });
}

/* -------------------------------------------------------------------------------------------- the worlds */
// Where the floor's picture covers, in play coordinates (feet or yards), and how many pixels a unit.
const REGION = {
  half: { x0: -30, x1: 30, y0: -10, y1: 50, k: 22, lk: 11 },
  full: { x0: -30, x1: 30, y0: -10, y1: 94, k: 18, lk: 9 },
  field: { x0: -32, x1: 32, y0: FIELD.Y0 - 8, y1: FIELD.Y1 + 14, k: 26, lk: 13 },
};
// a picture's view of a region: the same shape as draw.js's views, so the flat drawing paints straight onto it
function regionView(kind, k) {
  const R = REGION[kind], w = Math.round((R.x1 - R.x0) * k), h = Math.round((R.y1 - R.y0) * k);
  const rect = { x: 0, y: 0, w, h };
  if (kind === 'field') return { s: k, full: false, rect, P: (x, y) => [(x - R.x0) * k, (R.y1 - y) * k], M: [k, 0, 0, -k, -R.x0 * k, R.y1 * k] };
  return { s: k, full: kind === 'full', rect, P: (x, y) => [(x - R.x0) * k, (y - R.y0) * k], M: [k, 0, 0, k, -R.x0 * k, -R.y0 * k] };
}
// a flat quad over the region, its corners matched to the picture through the view
function regionQuad(kind, view, Wf, lift) {
  const R = REGION[kind], c = [[R.x0, R.y0], [R.x1, R.y0], [R.x1, R.y1], [R.x0, R.y1]];
  const pos = [], uv = [];
  for (const [x, y] of c) { const [X, Z] = Wf(x, y); pos.push(X, lift, Z); const [px, py] = view.P(x, y); uv.push(px / view.rect.w, 1 - py / view.rect.h); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  // wind the two triangles to face up whichever way the region maps
  const a = new THREE.Vector3(pos[0], 0, pos[2]), b = new THREE.Vector3(pos[3], 0, pos[5]), d = new THREE.Vector3(pos[9], 0, pos[11]);
  const up = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a)).y < 0;
  g.setIndex(up ? [0, 3, 1, 1, 3, 2] : [0, 1, 3, 1, 2, 3]);
  return g;
}

class World {
  constructor(sport) {
    this.sport = sport; this.u = sport === 'f' ? 1 / 3 : 1;   // a foot in this world's units
    this.W = sport === 'f' ? (x, y) => [x, -y] : (x, y) => [x, y];
    const S = (this.scene = new THREE.Scene());
    S.background = new THREE.Color(sport === 'f' ? '#1C2A1E' : OUT);
    this.skinMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 });
    this.ink = inkMaterial();
    const u = this.u;
    S.add((this.hemi = new THREE.HemisphereLight(0xb8c4ff, 0x3a2a20, 0.62)));
    const key = (this.key = new THREE.DirectionalLight(0xffc48a, 2.1));
    key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -90 * u, right: 90 * u, top: 90 * u, bottom: -90 * u, near: 1 * u, far: 400 * u });
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.05 * u;
    S.add(key); S.add(key.target);
    this.rim = new THREE.DirectionalLight(0x86a8ff, 1.7); S.add(this.rim); S.add(this.rim.target);
    // the ground past the picture, so nothing ends in a void
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(2000 * u, 2000 * u).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: sport === 'f' ? TURF_OUT : '#1E1729', roughness: 0.95 }));
    ground.position.y = -0.05 * u; ground.receiveShadow = true; S.add(ground);
    this.floorMat = new THREE.MeshStandardMaterial({ roughness: sport === 'f' ? 0.92 : 0.42, metalness: 0 });
    this.floor = new THREE.Mesh(new THREE.BufferGeometry(), this.floorMat); this.floor.receiveShadow = true; S.add(this.floor);
    this.markMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.marks = new THREE.Mesh(new THREE.BufferGeometry(), this.markMat); this.marks.renderOrder = 1; S.add(this.marks);
    this.figs = new Map();
    this.kind = null; this.floorKey = null;
    this.props = new THREE.Group(); S.add(this.props);
    if (sport === 'b') this.buildArena(); else this.posts = null;
    this.ball = this.buildBall();
  }
  inked(geo, mat, parent, cast = true) {
    const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; parent.add(m);
    if (!geo.attributes.snormal) shellNormals(geo);
    parent.add(new THREE.Mesh(geo, this.ink));
    return m;
  }
  buildBall() {
    const g = new THREE.Group();
    if (this.sport === 'b') {
      const geo = Sph(0.62, 24, 16); shellNormals(geo);
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: ballTex(), roughness: 0.7 })); m.castShadow = true; g.add(m); g.add(new THREE.Mesh(geo, this.ink));
      this.ballR = 0.62; this.ballSpin = m;
    } else {
      const geo = Sph(1, 24, 14).scale(0.15, 0.15, 0.24); shellNormals(geo);   // long along Z
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: footballTex(), roughness: 0.65 })); m.castShadow = true; m.rotation.z = Math.PI / 2;
      g.add(m); g.add(new THREE.Mesh(geo, this.ink)); this.ballR = 0.15; this.ballSpin = m;
    }
    this.scene.add(g);
    return g;
  }
  // two baskets, and stands round the floor
  buildArena() {
    const glass = new THREE.MeshStandardMaterial({ color: 0xd8ecff, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.32, depthWrite: false });
    const lines = new THREE.MeshBasicMaterial({ map: boardTex(), transparent: true, depthWrite: false, toneMapped: false });
    const orange = new THREE.MeshStandardMaterial({ color: 0xff6a12, roughness: 0.35, metalness: 0.45 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x3a3f52, roughness: 0.4, metalness: 0.55 });
    const pad = new THREE.MeshStandardMaterial({ color: 0x3b6bd9, roughness: 0.7 });
    const netMat = new THREE.MeshStandardMaterial({ map: netTex(), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.9 });
    this.nets = [];
    for (const [hx, hy, dir] of [[HOOP[0], HOOP[1], 1], [HOOP2[0], HOOP2[1], -1]]) {
      const g = new THREE.Group(); g.position.set(hx, 0, hy); g.rotation.y = dir > 0 ? 0 : Math.PI; this.props.add(g);
      // the board 4 ft in from the baseline, the rim 10 ft up, the stanchion behind the baseline
      const bz = (COURT.BOARD - HOOP[1]);   // the board relative to the rim's centre
      const board = new THREE.Mesh(Box(6, 3.5, 0.12), glass); board.position.set(0, 11.2, bz); g.add(board);
      for (const [w, h, x, y] of [[6.3, 0.16, 0, 12.95], [6.3, 0.16, 0, 9.45], [0.16, 3.5, -3.07, 11.2], [0.16, 3.5, 3.07, 11.2]]) {   // its frame
        const fr = this.inked(Box(w, h, 0.18), steel, g); fr.position.set(x, y, bz);
      }
      const face = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.5), lines); face.position.set(0, 11.2, bz + 0.07); g.add(face);
      const rim = this.inked(new THREE.TorusGeometry(0.75, 0.06, 8, 28).rotateX(Math.PI / 2), orange, g); rim.position.set(0, 10, 0);
      const bracket = this.inked(Box(0.5, 0.2, 0.62), orange, g); bracket.position.set(0, 9.95, bz + 0.37);
      const net = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.45, 1.5, 18, 3, true), netMat); net.position.set(0, 9.25, 0); g.add(net);
      this.nets.push(net);
      const arm = this.inked(Box(0.4, 0.4, 6.5), steel, g); arm.position.set(0, 12.6, bz - 3.2);
      const brace = this.inked(Box(0.3, 0.3, 5.2), steel, g); brace.position.set(0, 10.8, bz - 3.6); brace.rotation.x = -0.55;
      const pole = this.inked(Cyl(0.35, 0.35, 12.6), pad, g); pole.position.set(0, 6.3, bz - 6.4);
      const base = this.inked(Box(4.2, 2.6, 5), pad, g); base.position.set(0, 1.3, bz - 8.4);
    }
    // the stands: rows of seats with a crowd on them, round the floor
    const ct = crowdTex(); ct.wrapS = ct.wrapT = THREE.RepeatWrapping;
    const tier = (x, z, w, ry, n) => {
      for (let i = 0; i < n; i++) {
        const t = ct.clone(); t.needsUpdate = true; t.repeat.set(w / 26, 1);
        const m = new THREE.Mesh(Box(w, 2.2 * (i + 1), 3), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, color: 0xb0a8c4 }));
        const back = 3 * i + 1.5;
        m.position.set(x + Math.sin(ry) * back, 1.1 * (i + 1), z + Math.cos(ry) * back); m.rotation.y = ry; m.receiveShadow = true; this.props.add(m);
      }
    };
    tier(0, -18, 84, Math.PI, 7);          // behind the near basket
    tier(0, 102, 84, 0, 7);                // behind the far one
    tier(-38, 42, 130, -Math.PI / 2, 7);   // the sidelines
    tier(38, 42, 130, Math.PI / 2, 7);
  }
  setPosts(goal) {
    if (this.postsGoal === goal) return;
    this.postsGoal = goal;
    if (this.posts) { this.props.remove(this.posts); this.posts = null; }
    if (goal == null) return;
    // the goalposts on the end line, and the pylons at the corners of the end zone
    const g = (this.posts = new THREE.Group()); this.props.add(g);
    const gold = new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.45, metalness: 0.2 });
    const pyl = new THREE.MeshStandardMaterial({ color: 0xff6a12, roughness: 0.6 });
    const zEnd = -(goal + 10);
    const neck = this.inked(Cyl(0.12, 0.12, 3.4), gold, g); neck.position.set(0, 1.7, zEnd - 1.6);
    const goose = this.inked(Cyl(0.12, 0.12, 1.6), gold, g); goose.rotation.x = Math.PI / 2; goose.position.set(0, 3.33, zEnd - 0.8);
    const bar = this.inked(Cyl(0.1, 0.1, 6.17), gold, g); bar.rotation.z = Math.PI / 2; bar.position.set(0, 3.33, zEnd);
    for (const sd of [-1, 1]) { const up = this.inked(Cyl(0.08, 0.08, 10), gold, g); up.position.set(sd * 3.08, 8.33, zEnd); }
    for (const y of [goal, goal + 10]) for (const sd of [-1, 1]) { const p = this.inked(Box(0.14, 0.6, 0.14), pyl, g); p.position.set(sd * FIELD.HALF_W, 0.3, -y); }
  }
  // the floor's picture: the court or the field, drawn once per kind (and per goal line)
  setFloor(kind, run) {
    const fonts = !document.fonts || !document.fonts.check || document.fonts.check('20px Bangers');   // redrawn once the lab's font is in
    const goal = kind === 'field' ? run.spec.goal ?? null : null, fk = kind + '|' + goal + '|' + fonts;
    if (fk === this.floorKey) return;
    this.floorKey = fk; this.kind = kind;
    const v = regionView(kind, REGION[kind].k);
    const tex = canvasTex(v.rect.w, v.rect.h, (x, w, h) => {
      x.fillStyle = kind === 'field' ? TURF_OUT : OUT; x.fillRect(0, 0, w, h);
      if (kind === 'field') drawField(x, v, goal); else drawCourt(x, v);
    });
    tex.anisotropy = 8;
    if (this.floorMat.map) this.floorMat.map.dispose();
    this.floorMat.map = tex; this.floorMat.needsUpdate = true;
    this.floor.geometry.dispose(); this.floor.geometry = regionQuad(kind, v, this.W, 0);
    // the coach's marks: a clear picture over it, redrawn each frame
    const lv = (this.markView = regionView(kind, REGION[kind].lk));
    const c = document.createElement('canvas'); c.width = lv.rect.w; c.height = lv.rect.h;
    this.markCan = c; this.markCtx = c.getContext('2d');
    if (this.markMat.map) this.markMat.map.dispose();
    const mt = new THREE.CanvasTexture(c); mt.colorSpace = THREE.SRGBColorSpace; mt.anisotropy = 8;
    this.markMat.map = mt; this.markMat.needsUpdate = true;
    this.marks.geometry.dispose(); this.marks.geometry = regionQuad(kind, lv, this.W, 0.06 * this.u);
    if (this.sport === 'f') this.setPosts(goal);
    else for (const n of this.nets) n.parent.visible = kind === 'full' || n === this.nets[0];
  }
  fig(id) {
    let f = this.figs.get(id);
    if (!f) { f = new Figure(this, id, this.sport); this.figs.set(id, f); }
    return f;
  }
}

/* ------------------------------------------------------------------------------------------------ framing */
// The camera: its direction from the middle of the play and which points must fit in the picture. Half court and
// football from behind the play, looking at the basket or downfield; the full court from the sideline, the basket
// the offense attacks on the right (as the flat drawing has them).
// Since Dec 12 (JC: "a landscape view would make everything bigger") the camera closes in on the part of the floor the
// play uses: ext is [x0, x1, y0, y1], where anybody or the ball goes from the snap to the end, run ahead in game.js.
const FRAME = {
  half: { el: 56, az: 0, fit: (e) => {
    const xs = span(e[0] - 5, e[1] + 5, -25, 25, 32), z1 = Math.min(35, Math.max(24, e[3] + 5));
    return box(xs, [-2, z1], [0, 8]).concat([[0, 13.2, 4]]);
  } },
  full: { el: 60, az: 90, fit: (e) => {
    const zs = span(e[2] - 7, e[3] + 7, -1.5, 88.5, 52), p = box([-25, 25], zs, [0, 7.5]);
    if (zs[0] < 12) p.push([0, 13.2, 4]); if (zs[1] > 72) p.push([0, 13.2, 80]);
    return p;
  } },
  field: { el: 44, az: 0, fit: (e) => {
    const xs = span(e[0] - 3, e[1] + 3, -FIELD.HALF_W - 1, FIELD.HALF_W + 1, 24), ys = span(Math.min(e[2], -2) - 3, Math.max(e[3], 4) + 3, FIELD.Y0 - 2, FIELD.Y1 + 6, 16);
    return box(xs, [-ys[0], -ys[1]], [0, 2.7]);
  } },
};
// football's action camera: its tilt from tight to wide (degrees), and the fewest yards across and deep it films
export const CAM3D = { LOW: 36, HIGH: 62, CLOSEST: 12, DEEP: 7 };
const WHOLE = { half: [-25, 25, -2, 35], full: [-25, 25, -1.5, 88.5], field: [-FIELD.HALF_W, FIELD.HALF_W, FIELD.Y0, FIELD.Y1] };
function box(xs, zs, ys) { const o = []; for (const x of xs) for (const z of zs) for (const y of ys) o.push([x, y, z]); return o; }
// a range a..b kept inside lo..hi and at least min long
function span(a, b, lo, hi, min) {
  if (b - a < min) { const m = (a + b) / 2; a = m - min / 2; b = m + min / 2; }
  if (a < lo) { b += lo - a; a = lo; } if (b > hi) { a -= b - hi; b = hi; }
  return [Math.max(lo, a), Math.min(hi, b)];
}

/* ------------------------------------------------------------------------------------------------- the stage */
const RUN = { b: 16, f: 7 };   // a run, in feet or yards a second
const shortest = (d) => { while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
const LINE = new Set(['c', 'lg', 'rg', 'lt', 'rt']), DLINE = /^(de\d|dt\d|nt|d\d)$/;

export class Stage {
  constructor(box) {
    const R = (this.R = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'default' }));
    this.pr = Math.min(2, window.devicePixelRatio || 1);
    R.setPixelRatio(this.pr);
    R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.08;
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    const c = (this.canvas = R.domElement);
    c.className = 'board3d'; c.setAttribute('aria-hidden', 'true'); c.style.pointerEvents = 'none';
    box.insertBefore(c, box.firstChild);
    c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    this.cam = new THREE.PerspectiveCamera(30, 1, 1, 3000);
    this.worlds = {}; this.frameKey = ''; this.size = [0, 0]; this.last = 0; this.pv = new THREE.Matrix4();
    this.heads = new Map(); this.chests = new Map(); this.run = null; this.lastTime = 0;
    this.tmp = new THREE.Vector3();
  }
  world(sport) { return this.worlds[sport] || (this.worlds[sport] = new World(sport)); }

  // place the camera for this kind and box, then shift the lens so the play sits in the middle
  frame(kind, Wd, Ht, world, ext) {
    const e0 = ext && ext.every(Number.isFinite) ? ext : WHOLE[kind], key = kind + '|' + Wd + '|' + Ht + '|' + e0.map((n) => n.toFixed(1)).join(',');
    if (key === this.frameKey) return;
    this.frameKey = key;
    const F = FRAME[kind];
    this.aim(Wd, Ht, world, F.el, F.az, F.fit(e0));
  }

  // Football's action camera (Dec 11 2026, JC: "It's impossible to tell what is going on in football. It needs to zoom
  // in on snap. I want way closer action camera shot."). Every frame it films the box the play's camera wants right
  // then (run.cam in field.mjs: the formation before the snap, a hard push in on it, then the ball or the circled
  // player), from behind the offense: low and close when the action is tight, higher as the frame widens for a
  // lineup or a coverage shell, never closer than CAM3D.CLOSEST yards across.
  frameCam(Wd, Ht, world, c) {
    const key = 'cam|' + Wd + '|' + Ht + '|' + [c.x, c.y, c.w, c.h].map((n) => n.toFixed(2)).join(',');
    if (key === this.frameKey) return;
    this.frameKey = key;
    const w = Math.max(c.w, CAM3D.CLOSEST), h = Math.max(c.h, CAM3D.DEEP), S = Math.max(w, h * 1.25);
    const k = Math.max(0, Math.min(1, (S - CAM3D.CLOSEST) / 30)), el = CAM3D.LOW + (CAM3D.HIGH - CAM3D.LOW) * k;
    this.aim(Wd, Ht, world, el, 0, box([c.x - w / 2, c.x + w / 2], [-(c.y - h / 2), -(c.y + h / 2)], [0, 2.7]));
  }

  aim(Wd, Ht, world, elDeg, azDeg, fit) {
    const cam = this.cam, u = world.u;
    cam.aspect = Wd / Ht; cam.fov = Wd / Ht < 1.2 ? 34 : 30; cam.near = 2 * u; cam.far = 3000 * u;
    const el = elDeg * Math.PI / 180, az = azDeg * Math.PI / 180;
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const pts = fit.map((p) => new THREE.Vector3(...p)), tgt = new THREE.Vector3();
    for (const p of pts) tgt.add(p); tgt.multiplyScalar(1 / pts.length); tgt.y = 0;
    this.tgt = tgt;
    const v = new THREE.Vector3(), mx = 0.035, my = 0.045;
    const size = (d) => {
      cam.position.copy(tgt).addScaledVector(dir, d); cam.lookAt(tgt); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const p of pts) { v.copy(p).project(cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
      return [x0, x1, y0, y1];
    };
    let lo = 10 * u, hi = 3000 * u;
    for (let i = 0; i < 40; i++) {
      const d = (lo + hi) / 2, [x0, x1, y0, y1] = size(d);
      if (x1 - x0 <= 2 - 2 * mx && y1 - y0 <= 2 - 2 * my) hi = d; else lo = d;
    }
    const [x0, x1, y0, y1] = size(hi);
    const e = cam.projectionMatrix.elements;
    e[8] += (x0 + x1) / 2; e[9] += (y0 + y1) / 2;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    // the lights turn with the camera: the warm key low from the camera's left, the cool rim from across the floor
    const fwd = new THREE.Vector3(-dir.x, 0, -dir.z).normalize(), right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    world.key.position.copy(tgt).addScaledVector(fwd, -55 * u).addScaledVector(right, -60 * u).add(new THREE.Vector3(0, 48 * u, 0));
    world.key.target.position.copy(tgt);
    world.rim.position.copy(tgt).addScaledVector(fwd, 80 * u).addScaledVector(right, 45 * u).add(new THREE.Vector3(0, 30 * u, 0));
    world.rim.target.position.copy(tgt);
    this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  }

  // where a play point lands on the screen, in CSS pixels
  P3(x, y, h, W) {
    const [X, Z] = W(x, y), e = this.pv.elements;
    const w = e[3] * X + e[7] * h + e[11] * Z + e[15];
    if (w <= 1e-6) return null;
    const cx = (e[0] * X + e[4] * h + e[8] * Z + e[12]) / w, cy = (e[1] * X + e[5] * h + e[9] * Z + e[13]) / w;
    return [(cx + 1) / 2 * this.size[0], (1 - cy) / 2 * this.size[1]];
  }

  // Draw the play. drawMarks(ctx, view) paints the coach's marks on the floor's picture. Returns the view the overlay
  // draws its tags and calls with, or null to fall back to the flat drawing.
  render(kind, run, Wd, Ht, drawMarks, ext) {
    if (this.lost) return null;
    const sport = kind === 'field' ? 'f' : 'b', world = this.world(sport), u = world.u;
    if (this.size[0] !== Wd || this.size[1] !== Ht) { this.size = [Wd, Ht]; this.R.setSize(Wd, Ht, false); }
    world.setFloor(kind, run);
    if (kind === 'field' && run.cam) this.frameCam(Wd, Ht, world, run.cam); else this.frame(kind, Wd, Ht, world, ext);
    world.ink.uniforms.uRes.value.set(Wd * this.pr, Ht * this.pr); world.ink.uniforms.uW.value = 1.5 * this.pr;
    // the coach's marks
    const mc = world.markCtx;
    mc.setTransform(1, 0, 0, 1, 0, 0); mc.clearRect(0, 0, world.markCan.width, world.markCan.height);
    drawMarks(mc, world.markView);
    world.markMat.map.needsUpdate = true;
    // time
    const now = performance.now(), dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0; this.last = now;
    const fresh = run !== this.run || run.time < this.lastTime; this.run = run; this.lastTime = run.time;
    if (fresh) { this.flight = null; this.release = null; }
    this.pose(world, run, dt, fresh, now);
    this.R.render(world.scene, this.cam);
    // the view for the overlay
    const W = world.W, self = this;
    this.heads.clear(); this.chests.clear();
    const tp = this.tmp;
    for (const [id, f] of world.figs) {
      if (!f.root.visible) continue;
      f.top.getWorldPosition(tp);
      const e = this.pv.elements, w = e[3] * tp.x + e[7] * tp.y + e[11] * tp.z + e[15];
      if (w <= 1e-6) continue;
      this.heads.set(id, [((e[0] * tp.x + e[4] * tp.y + e[8] * tp.z + e[12]) / w + 1) / 2 * Wd, (1 - (e[1] * tp.x + e[5] * tp.y + e[9] * tp.z + e[13]) / w) / 2 * Ht]);
      if (sport === 'f') {
        f.chest.getWorldPosition(tp);
        const w2 = e[3] * tp.x + e[7] * tp.y + e[11] * tp.z + e[15];
        if (w2 > 1e-6) this.chests.set(id, [((e[0] * tp.x + e[4] * tp.y + e[8] * tp.z + e[12]) / w2 + 1) / 2 * Wd, (1 - (e[1] * tp.x + e[5] * tp.y + e[9] * tp.z + e[13]) / w2) / 2 * Ht]);
      }
    }
    const mid = this.tgt, mx = mid.x, my = sport === 'f' ? -mid.z : mid.z;
    const px = (dx, dy) => { const a = this.P3(mx - dx, my - dy, 0, W), b = this.P3(mx + dx, my + dy, 0, W); return a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 8; };
    const s = Math.max(px(0.5, 0), px(0, 0.5));   // pixels a foot (a yard) at the middle, the less foreshortened way
    return {
      persp: true, s, tagK: sport === 'f' ? 0.75 : 0.42, full: kind === 'full', M: null,
      rect: { x: 0, y: 0, w: Wd, h: Ht },
      P: (x, y) => self.P3(x, y, 0, W) || [0, 0],
      P3: (x, y, h) => self.P3(x, y, h * u, W) || [0, 0],
      head: (id) => self.heads.get(id) || null,
      chest: (id) => self.chests.get(id) || null,
    };
  }

  // everybody's stance, stride and facing, then the ball
  pose(world, run, dt, fresh, now) {
    const sport = world.sport, Wf = world.W, fb = sport === 'f';
    const seen = new Set();
    const ballXY = run.ball || [0, 0], [bX, bZ] = Wf(ballXY[0], ballXY[1]);
    const hoop = Wf(HOOP[0], HOOP[1]);
    const f = run.flight, inAir = !!(f && run.time >= f.t0);
    // a new throw, pass or shot: the nearest player let it go
    if (f && f !== this.flight && run.time >= f.t0 && f.from !== HOOP && f.from !== HOOP2) {
      let best = null, bd = 1e9;
      for (const a of Object.values(run.actors)) { if (!a.pos) continue; const d = Math.hypot(a.pos[0] - f.from[0], a.pos[1] - f.from[1]); if (d < bd) { bd = d; best = a.id; } }
      this.release = best && bd < (fb ? 3 : 4) ? { id: best, kind: f.kind, t: 0 } : null;
    }
    if (f && run.time >= f.t0) this.flight = f; else if (!f) this.flight = null;
    if (this.release) { this.release.t += dt; if (this.release.t > 0.8) this.release = null; }
    const live = fb ? run.live : true;
    for (const a of Object.values(run.actors)) {
      if (!a.pos) continue;
      seen.add(a.id);
      const F = world.fig(a.id), [X, Z] = Wf(a.pos[0], a.pos[1]);
      if (fresh || F.px == null) { F.px = X; F.pz = Z; F.vx = 0; F.vz = 0; F.yaw = null; }
      const k = dt > 0 ? 1 - Math.exp(-dt * 10) : 0;
      if (dt > 0) { F.vx += ((X - F.px) / dt - F.vx) * k; F.vz += ((Z - F.pz) / dt - F.vz) * k; }
      F.px = X; F.pz = Z;
      const spd = Math.min(1.6, Math.hypot(F.vx, F.vz) / RUN[sport]);
      // which way he faces: where he's going, or (standing) the basket, the ball or downfield
      let want;
      if (spd > 0.12) want = Math.atan2(F.vx, F.vz);
      else if (fb) want = F.d ? 0 : Math.PI;
      else if (F.d) want = Math.atan2(bX - X, bZ - Z);
      else want = run.holder === a.id || !run.holder ? Math.atan2(hoop[0] - X, hoop[1] - Z) : Math.atan2(bX - X, bZ - Z);
      if (fb && live && spd <= 0.12 && run.holder && run.holder !== a.id) want = Math.atan2(bX - X, bZ - Z);
      if (F.yaw == null) F.yaw = want;
      F.yaw += shortest(want - F.yaw) * (dt > 0 ? 1 - Math.exp(-dt * 9) : 1);
      // the stride
      const moving = spd > 0.05;
      F.phase += dt * (moving ? 7 + 6 * Math.min(1, spd) : 0);
      const amp = Math.min(1, spd) * 0.85, sw = moving ? Math.sin(F.phase) : 0;
      // the stance: defense down in a guarding stance, linemen in a three-point stance before the snap
      let crouch = 0.1, lean = 0.06, armOut = 0.12, armF = 0;
      const line = fb && (LINE.has(a.id) || DLINE.test(a.id));
      if (!fb && F.d) { crouch = 0.42 - 0.2 * Math.min(1, spd); lean = 0.25; armOut = 0.95 - 0.5 * Math.min(1, spd); }
      if (fb && !live) {
        if (line) { crouch = 0.95; lean = 1.0; armOut = 0.1; }
        else if (a.id === 'qb') { crouch = 0.25; lean = 0.15; armF = 0.4; }
        else { crouch = 0.35; lean = 0.3; }
      } else if (fb && line) { crouch = 0.45; lean = 0.45; armF = 1.25; }
      else if (fb && F.d) { crouch = 0.3 - 0.15 * Math.min(1, spd); lean = 0.2; }
      if (moving) lean += 0.18 * Math.min(1, spd);
      F.crouch += (crouch - F.crouch) * (dt > 0 ? 1 - Math.exp(-dt * 8) : 1);
      F.lean += (lean - F.lean) * (dt > 0 ? 1 - Math.exp(-dt * 8) : 1);
      const c = F.crouch;
      // legs: thighs forward, knees back for the crouch; the stride on top
      for (const L of F.legs) {
        const s2 = L.sd * sw;   // the left leg forward when the right arm is
        L.hp.rotation.x = -c - amp * 0.75 * s2;
        L.kn.rotation.x = 2 * c + amp * (0.35 + 0.75 * Math.max(0, -s2));
        L.hp.rotation.z = 0;
      }
      if (line && fb && !live) { F.legs[1].hp.rotation.x -= 0.35; F.legs[0].hp.rotation.x += 0.25; }   // a staggered stance
      const hipY = (THIGH + SHIN) * Math.cos(c) + 0.03;
      F.hip.position.y = hipY + (moving ? Math.abs(sw) * 0.02 * amp : 0);
      F.torso.rotation.x = F.lean;
      // arms: swinging with the stride, out wide on defense, or busy with the ball
      for (const A of F.arms) {
        A.sh.rotation.set(-armF + amp * 0.8 * A.sd * sw, 0, A.sd * armOut);
        A.el.rotation.set(-0.35 - amp * 0.6 - armF * 0.2, 0, 0);
      }
      if (fb && !live && line) { F.arms[1].sh.rotation.set(-1.25, 0, -0.1); F.arms[1].el.rotation.set(0, 0, 0); }   // a hand down
      const holder = run.holder === a.id && !inAir;
      if (holder && !fb) {
        if (moving) {   // the dribble: the right hand pumping
          F.arms[1].sh.rotation.set(-0.55, 0, -0.28); F.arms[1].el.rotation.set(-0.45 - 0.35 * Math.max(0, Math.sin(F.phase * 1.3)), 0, 0);
        } else {        // the triple threat: the ball at the hip, both hands on it
          F.arms[1].sh.rotation.set(-0.75, 0, -0.1); F.arms[1].el.rotation.set(-1.1, 0, 0);
          F.arms[0].sh.rotation.set(-0.8, 0, -0.45); F.arms[0].el.rotation.set(-1.0, 0, 0);
        }
      }
      if (holder && fb && live && a.id === 'qb') { for (const A of F.arms) { A.sh.rotation.set(-0.95, 0, A.sd * 0.2); A.el.rotation.set(-1.25, 0, 0); } }   // the QB's ball up at the chest
      else if (holder && fb && live) { F.arms[1].sh.rotation.set(-0.2, 0, -0.15); F.arms[1].el.rotation.set(-1.7, 0, 0); }   // tucked
      // letting it go, and reaching for it
      const R = this.release;
      if (R && R.id === a.id) {
        const k2 = Math.max(0, 1 - R.t / 0.8);
        if (R.kind === 'shot') { for (const A of F.arms) { A.sh.rotation.set(-2.9 * k2 - 0.3, 0, A.sd * 0.15); A.el.rotation.set(-0.25 * k2, 0, 0); } F.hip.position.y += 0.1 * Math.sin(Math.min(1, R.t / 0.6) * Math.PI); }
        else if (fb && R.kind === 'throw') { F.arms[1].sh.rotation.set(-2.4 * k2, 0, -0.2); F.arms[1].el.rotation.set(-0.3, 0, 0); }
        else for (const A of F.arms) { A.sh.rotation.set(-1.45 * k2, 0, A.sd * 0.1); A.el.rotation.set(-0.15, 0, 0); }
      }
      if (inAir && f.to === a.id && (f.s || 0) > 0.45) {
        const up = f.kind === 'lob' || f.from === HOOP || f.from === HOOP2 || (fb && f.kind === 'throw' && f.h > 0.3) ? 2.5 : 1.35;
        for (const A of F.arms) { A.sh.rotation.set(-up, 0, A.sd * 0.15); A.el.rotation.set(-0.2, 0, 0); }
      }
      F.root.position.set(X, 0, Z); F.root.rotation.y = F.yaw; F.root.visible = true;
    }
    for (const [id, F] of world.figs) if (!seen.has(id)) F.root.visible = false;
    // the ball
    world.scene.updateMatrixWorld();
    const B = world.ball, tp = this.tmp;
    let x, y, z;
    const hf = run.holder && !inAir ? world.figs.get(run.holder) : null;
    if (hf && hf.root.visible) {
      const moving = Math.hypot(hf.vx, hf.vz) / RUN[sport] > 0.05;
      if (fb) {
        if (!run.live && run.holder === 'c') { const [X, Z] = Wf(ballXY[0], ballXY[1]); x = X; y = world.ballR * 0.75; z = Z; }
        else { hf.hand.getWorldPosition(tp); x = tp.x; y = tp.y + 0.02; z = tp.z; }
      } else {
        // dribbling at his right side, or held at the hip
        const yaw = hf.yaw, side = -1, fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -fz * side, rz = fx * side;
        const S = hf.S;
        if (moving) {
          const bounce = Math.abs(Math.cos(hf.phase * 1.3));
          x = hf.px + rx * 0.18 * S + fx * 0.14 * S; z = hf.pz + rz * 0.18 * S + fz * 0.14 * S;
          y = world.ballR + bounce * (0.4 * S - world.ballR);
        } else { x = hf.px + rx * 0.09 * S + fx * 0.15 * S; z = hf.pz + rz * 0.09 * S + fz * 0.15 * S; y = 0.5 * S; }
      }
    } else if (inAir) {
      const [X, Z] = Wf(ballXY[0], ballXY[1]), s = f.s || 0, h = f.h || 0;
      x = X; z = Z;
      if (fb) y = f.kind === 'throw' ? (1.9 + (1.3 - 1.9) * s + 7 * h) : f.kind === 'pitch' ? 1.1 + 3 * h : 1.1;
      else if (f.kind === 'shot') y = 7.6 + 2.4 * s + 9 * h;
      else if (f.from === HOOP || f.from === HOOP2) y = 10 + (4 - 10) * s + 8 * h;
      else if (f.kind === 'lob') y = 4.2 + 10 * h;
      else if (f.kind === 'bounce') y = world.ballR + 9 * h;
      else y = 4 + 6 * h;
    } else {
      const [X, Z] = Wf(ballXY[0], ballXY[1]); x = X; z = Z;
      if (fb) y = world.ballR * 0.75;
      else if (run.swish >= 0) { const t = (run.time - run.swish) / 1000; y = Math.max(world.ballR, 9.2 - 16 * t * t); if (y <= world.ballR) { const t2 = t - Math.sqrt((9.2 - world.ballR) / 16); y = world.ballR + Math.max(0, 3 * Math.sin(Math.min(Math.PI, t2 * 4))); } }
      else y = Math.hypot(ballXY[0] - HOOP[0], ballXY[1] - HOOP[1]) < 1 || Math.hypot(ballXY[0] - HOOP2[0], ballXY[1] - HOOP2[1]) < 1 ? 10.3 : world.ballR;   // on the rim, or loose on the floor
    }
    // smooth the hand-offs between a hand and the air, so the ball never jumps
    const state = inAir ? 'f' + f.t0 : 'h' + (run.holder || '-');
    const target = new THREE.Vector3(x, y, z);
    if (fresh) { this.ballState = state; this.ballOff = new THREE.Vector3(); this.ballK = 0; }
    else if (state !== this.ballState) { this.ballState = state; this.ballOff = B.position.clone().sub(target); this.ballK = 1; }
    this.ballK = Math.max(0, (this.ballK || 0) - dt / 0.16);
    const prev = B.position.clone();
    B.position.copy(target).addScaledVector(this.ballOff, this.ballK);
    if (!fb) world.ballSpin.rotation.x += dt * (inAir ? 9 : 4);
    else {
      const d = B.position.clone().sub(prev);
      if (inAir && d.lengthSq() > 1e-6) B.lookAt(B.position.clone().add(d));
      else if (hf && (run.live || run.holder !== 'c')) B.rotation.set(-0.5, hf.yaw, 0, 'YXZ');
      else B.rotation.set(0, 0, 0, 'YXZ');
      world.ballSpin.rotation.z = Math.PI / 2 + (inAir ? now / 60 : 0);
    }
    // the net, after a make
    if (!fb && world.nets) {
      const t = run.swish >= 0 ? (run.time - run.swish) / 600 : 9;
      world.nets[0].scale.y = t < 1 ? 1 + 0.3 * Math.sin(t * Math.PI * 3) * (1 - t) : 1;
    }
  }

  dispose() {
    try { this.R.dispose(); this.canvas.remove(); } catch { /* gone */ }
  }
}
