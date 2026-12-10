// You Toast in 3D (Dec 9 2026, JC: "I need this to be hyper-realistic. This isn't meeting the visual standards of a
// game Gen Z kids are playing & coming back to for more."). three.js r186, bundled with the game by scripts/build.mjs.
// Everything is made here from geometry, canvas textures and shaders: chrome, enamel and gold toasters (instanced, so
// 140 of them plus a sea of hundreds behind cost a handful of draw calls) whose heating elements glow through the slots
// and whose bodies go red-hot; a polished tile floor; a night sky with the moon; reflections from a made-up night
// environment; a pool of real point lights that follows the hottest toasters and every burst; thick textured toast that
// tumbles and breaks into 3D chunks cut along the cracks; shader fire; soft smoke; glowing sparks that streak along
// their path; crumbs; glow halos on what's hot (a bloom pass picked up every chrome highlight and washed the picture out). The game (game.js) still decides everything; this only draws it.
//
// World units are feet. The game's world has z going away from the camera; three's has -z, so a point (x, y, z) is
// drawn at (x, y, -z). The camera is the game's pinhole camera exactly (logic.mjs `view`/`project`): it looks level and
// its frame is shifted (setViewOffset) so the horizon sits where the game expects, so taps still land on the toast.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as L from './logic.mjs';

const rng = (seed) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const NOISE = /* glsl */ `
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float h31(vec3 p) { p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x), u.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
`;

/* ======================================================================= canvas textures */
function cvs(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(c, color = true, repeat = false) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
function polyPath(g, poly) { g.beginPath(); poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); }
// The face of a slice: a crust band, a golden middle toasted darker toward the edges, hundreds of little pores with a
// lit rim each, a few bigger holes. `bump` draws the same thing in greys for the bump map (pores deep, crumb high).
function toastFace(size, bump) {
  const c = cvs(size), g = c.getContext('2d'), s = size / 1.16, r = rng(11);
  g.setTransform(s, 0, 0, s, size / 2, size / 2);
  g.fillStyle = bump ? '#6a6a6a' : '#7E4F24'; g.fillRect(-0.6, -0.6, 1.2, 1.2);
  polyPath(g, L.slicePoly()); g.fillStyle = bump ? '#8a8a8a' : '#8E5A2A'; g.fill();
  g.save(); g.translate(0, 0.01); g.scale(0.9, 0.9); polyPath(g, L.slicePoly()); g.clip();
  const gr = g.createRadialGradient(-0.03, -0.02, 0.02, 0, 0, 0.62);
  if (bump) { gr.addColorStop(0, '#c8c8c8'); gr.addColorStop(1, '#ababab'); }
  else { gr.addColorStop(0, '#E8CB95'); gr.addColorStop(0.5, '#DDB678'); gr.addColorStop(0.82, '#C99654'); gr.addColorStop(1, '#A87038'); }
  g.fillStyle = gr; g.fillRect(-0.6, -0.6, 1.2, 1.2);
  if (!bump) for (let i = 0; i < 60; i++) { // toasting: soft browner patches
    const x = (r() - 0.5) * 0.9, y = (r() - 0.5) * 0.9, rad = 0.04 + r() * 0.14, b = g.createRadialGradient(x, y, 0, x, y, rad);
    b.addColorStop(0, `rgba(140,88,40,${(0.06 + r() * 0.12).toFixed(3)})`); b.addColorStop(1, 'rgba(140,88,40,0)'); g.fillStyle = b; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 5200; i++) { // the crumb: thousands of tiny pores, each with a lit lip
    const x = (r() - 0.5) * 0.98, y = (r() - 0.5) * 1.02, w = 0.0018 + Math.pow(r(), 3) * 0.011, h = w * (0.45 + r() * 0.7), a = r() * Math.PI;
    g.fillStyle = bump ? `rgb(${60 + r() * 30 | 0},${60 + r() * 30 | 0},${60 + r() * 30 | 0})` : `rgba(${110 + r() * 30 | 0},${72 + r() * 20 | 0},${36 + r() * 14 | 0},${(0.25 + r() * 0.35).toFixed(2)})`;
    g.beginPath(); g.ellipse(x, y, w, h, a, 0, Math.PI * 2); g.fill();
    if (r() < 0.6) { g.fillStyle = bump ? '#dcdcdc' : 'rgba(255,240,210,.22)'; g.beginPath(); g.ellipse(x - w * 0.4, y - h * 0.5, w * 0.6, h * 0.3, a, 0, Math.PI * 2); g.fill(); }
  }
  for (let i = 0; i < 9; i++) { const x = (r() - 0.5) * 0.7, y = (r() - 0.5) * 0.7, w = 0.012 + r() * 0.018; g.fillStyle = bump ? '#3a3a3a' : 'rgba(110,70,32,.45)'; g.beginPath(); g.ellipse(x, y, w, w * 0.6, r() * 3, 0, Math.PI * 2); g.fill(); }
  g.restore();
  if (!bump) { g.save(); polyPath(g, L.slicePoly()); g.lineWidth = 0.035; g.strokeStyle = 'rgba(80,45,18,.5)'; g.stroke(); g.restore(); }
  return c;
}
function grainTex(size, base, specks, seed) {
  const c = cvs(size), g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  for (let i = 0; i < size * size / 9; i++) { const [col, a] = specks[Math.floor(r() * specks.length)]; g.fillStyle = col; g.globalAlpha = a * (0.4 + r() * 0.6); const w = 1 + r() * 3; g.fillRect(r() * size, r() * size, w, w * (0.6 + r())); }
  g.globalAlpha = 1; return c;
}
// The floor: cream and charcoal ceramic tiles, each a touch different, with grout, a little wear.
function tileTextures() {
  const n = 1024, t = n / 4, c = cvs(n), g = c.getContext('2d'), rc = cvs(n), rg = rc.getContext('2d'), r = rng(5);
  rg.fillStyle = '#e8e8e8'; rg.fillRect(0, 0, n, n);
  g.fillStyle = '#2a2622'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const light = (i + j) % 2 === 0, x = i * t + 4, y = j * t + 4, w = t - 8;
    const v = (r() - 0.5) * 14;
    g.fillStyle = light ? `rgb(${190 + v | 0},${181 + v | 0},${164 + v | 0})` : `rgb(${30 + v / 3 | 0},${31 + v / 3 | 0},${37 + v / 3 | 0})`;
    g.fillRect(x, y, w, w);
    const sh = g.createLinearGradient(x, y, x + w, y + w); sh.addColorStop(0, 'rgba(255,255,255,.05)'); sh.addColorStop(1, 'rgba(0,0,0,.08)'); g.fillStyle = sh; g.fillRect(x, y, w, w);
    for (let k = 0; k < 900; k++) { g.fillStyle = light ? `rgba(120,110,95,${(r() * 0.12).toFixed(3)})` : `rgba(90,90,100,${(r() * 0.1).toFixed(3)})`; g.fillRect(x + r() * w, y + r() * w, 1 + r() * 2, 1 + r() * 2); }
    const rough = 50 + r() * 30; rg.fillStyle = `rgb(${rough | 0},${rough | 0},${rough | 0})`; rg.fillRect(x, y, w, w);
    for (let k = 0; k < 40; k++) { rg.strokeStyle = `rgba(150,150,150,${(r() * 0.4).toFixed(2)})`; rg.lineWidth = 0.6; rg.beginPath(); const sx = x + r() * w, sy = y + r() * w; rg.moveTo(sx, sy); rg.lineTo(sx + (r() - 0.5) * 40, sy + (r() - 0.5) * 40); rg.stroke(); }
  }
  return { map: tex(c, true, true), rough: tex(rc, false, true) };
}
function radial(size, stops) { const c = cvs(size), g = c.getContext('2d'), gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2); stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, size, size); return tex(c, true); }

/* ======================================================================= the camera */
// The game's pinhole camera (logic.mjs view/project), exactly: level, its frame shifted so the horizon lands at v.hy, so a
// point the game projects to (x, y) on the screen is where three draws it, and taps land on the toast.
export function aimCamera(camera, v, cam, shake) {
  const f = v.f * (cam.fm || 1), Hf = 2 * Math.max(v.hy, v.H - v.hy);
  camera.fov = (2 * Math.atan(Hf / 2 / f)) * 180 / Math.PI; camera.aspect = v.W / Hf;
  camera.setViewOffset(v.W, Hf, 0, Hf / 2 - v.hy, v.W, v.H);
  camera.updateProjectionMatrix();
  camera.position.set(cam.x + (shake ? shake.x : 0), cam.h + (shake ? shake.y : 0), -cam.z);
  camera.rotation.set(0, 0, 0); camera.updateMatrixWorld();
}

/* ======================================================================= materials that go red-hot */
// Each toaster's heat is an instance attribute; the body glows hot from the top down as it rises.
function hot(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aHeat;\nvarying float vHeat;\nvarying float vHy;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHeat = aHeat;\nvHy = position.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHeat;\nvarying float vHy;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float hh = pow(vHeat, 2.4); totalEmissiveRadiance += mix(vec3(0.75, 0.06, 0.015), vec3(1.0, 0.32, 0.06), hh) * hh * (0.3 + 0.9 * smoothstep(0.1, 0.8, vHy)) * 1.1; }');
  };
  mat.customProgramCacheKey = () => 'hot-' + mat.type;
  return mat;
}

/* ======================================================================= the scene */
export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const scene = new THREE.Scene();
  const FOG = new THREE.Color('#2b1520');
  scene.fog = new THREE.FogExp2(FOG, 0.017);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.08, 700);
  const U = { uTime: { value: 0 }, uHeat: { value: 0 }, uFlash: { value: 0 }, uFlashCol: { value: new THREE.Color('#ffd27a') } };

  // ---- the night: sky dome with the moon and stars (it follows the camera, so it's always at the horizon)
  const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: NOISE + /* glsl */ `
      uniform float uTime, uHeat, uFlash; uniform vec3 uFlashCol; varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir); float h = d.y;
        vec3 top = vec3(0.004, 0.006, 0.02), mid = vec3(0.03, 0.022, 0.07), hor = mix(vec3(0.17, 0.07, 0.1), vec3(0.55, 0.16, 0.06), uHeat);
        vec3 col = mix(hor, mid, smoothstep(-0.02, 0.16, h)); col = mix(col, top, smoothstep(0.16, 0.75, h));
        // stars, twinkling
        vec3 p = d * 260.0, cell = floor(p); float r = h31(cell);
        if (r > 0.9965 && h > 0.04) { vec3 f = fract(p) - 0.5; float s = 1.0 - smoothstep(0.0, 0.11, length(f)); col += vec3(0.85, 0.9, 1.0) * s * (0.55 + 0.45 * sin(uTime * 2.3 + r * 80.0)) * smoothstep(0.04, 0.25, h) * 1.4; }
        // the moon
        vec3 md = normalize(vec3(-0.5, 0.36, -0.79)); float m = dot(d, md);
        float disc = smoothstep(0.99955, 0.99968, m);
        vec2 mp = vec2(dot(d, normalize(cross(md, vec3(0.0, 1.0, 0.0)))), d.y - md.y) * 90.0;
        float crat = fbm(mp * 1.3 + 3.0);
        col = mix(col, vec3(1.0, 0.97, 0.9) * (0.75 + 0.5 * crat) * 2.2, disc);
        col += vec3(0.6, 0.65, 0.8) * pow(max(m, 0.0), 900.0) * 0.6 + vec3(0.25, 0.25, 0.32) * pow(max(m, 0.0), 60.0) * 0.12;
        col += uFlashCol * uFlash * smoothstep(-0.05, 0.5, h) * 0.6;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  // ---- reflections: a made-up night for the chrome to mirror (a dark sky, the warm glow of the sea of toasters along the
  // horizon, a cool moonlit softbox and two long strip lights, so edges catch a highlight)
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vD; void main(){ float h = vD.y;
      vec3 c = vec3(0.010, 0.012, 0.028) + vec3(0.03, 0.035, 0.07) * smoothstep(0.0, 0.8, h);
      c += vec3(1.0, 0.36, 0.1) * 0.7 * exp(-pow(h / 0.05, 2.0));                      // the warm line of the glowing sea
      vec2 t = floor(vD.xz / max(0.05, -vD.y) * 1.6); float chk = mod(t.x + t.y, 2.0);   // the tile floor below
      c = mix(c, mix(vec3(0.02, 0.02, 0.025), vec3(0.16, 0.14, 0.12), chk) * smoothstep(0.0, -0.3, h) + vec3(0.25, 0.08, 0.02) * exp(-pow(h / 0.08, 2.0)), smoothstep(0.0, -0.04, h));
      gl_FragColor = vec4(c, 1.0); }` })));
  const panel = (w, h, col, pos) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })); m.position.copy(pos); m.lookAt(0, 0, 0); env.add(m); };
  panel(34, 7, new THREE.Color(1.25, 1.3, 1.5), new THREE.Vector3(0, 14, 32));      // a big cool softbox behind the camera: the front faces' highlight
  panel(12, 8, new THREE.Color(2.2, 2.2, 2.5), new THREE.Vector3(-22, 26, -18));   // the moon's side
  panel(3, 26, new THREE.Color(2.6, 1.3, 0.5), new THREE.Vector3(30, 6, 6));       // warm strips either side for the rims
  panel(3, 26, new THREE.Color(1.4, 1.6, 2.4), new THREE.Vector3(-30, 6, 8));
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(env, 0.02).texture; scene.environmentIntensity = 1.0;

  // ---- light: moonlight, the sky and the floor's bounce, and a pool of warm point lights the game moves around
  scene.add(new THREE.HemisphereLight('#3a4a90', '#2a1208', 0.22));
  const moon = new THREE.DirectionalLight('#b9c6ff', 1.1); moon.position.set(-25, 30, -20); scene.add(moon);
  // a warm stage light from behind the camera, so the toast's face reads in the dark (chrome barely notices it)
  const key = new THREE.DirectionalLight('#ffe2c0', 1.5); key.position.set(4, 9, 14); scene.add(key);
  const POOL = 6, pool = [];
  for (let i = 0; i < POOL; i++) { const l = new THREE.PointLight('#ff8a3c', 0, 18, 2); scene.add(l); pool.push(l); }

  // ---- the floor
  const tiles = tileTextures(); tiles.map.anisotropy = tiles.rough.anisotropy = maxAniso;
  const TILE = 2.4, FLOOR = 900;
  tiles.map.repeat.set(FLOOR / (TILE * 4), FLOOR / (TILE * 4)); tiles.rough.repeat.copy(tiles.map.repeat);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR, FLOOR), new THREE.MeshStandardMaterial({ map: tiles.map, roughnessMap: tiles.rough, roughness: 1, metalness: 0, envMapIntensity: 0.55 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -FLOOR / 2 + 30); scene.add(floor);

  /* ---------------------------------------------------------------- a toaster, in parts (one feet wide, front to +z) */
  const BODY_H = 0.7, TOP = 0.78;
  const bodyGeo = new RoundedBoxGeometry(1.1, BODY_H, 0.62, 6, 0.17); bodyGeo.translate(0, 0.08 + BODY_H / 2, 0);
  const at = (g, x, y, z) => { g.translate(x, y, z); return g; };
  const blackGeo = mergeGeometries([
    at(new RoundedBoxGeometry(1.13, 0.085, 0.65, 2, 0.03), 0, 0.068, 0),
    ...[[-0.45, -0.24], [0.45, -0.24], [-0.45, 0.24], [0.45, 0.24]].map(([x, z]) => at(new THREE.CylinderGeometry(0.04, 0.045, 0.03, 12), x, 0.015, z)),
    at(new THREE.BoxGeometry(0.78, 0.014, 0.075), 0, TOP + 0.002, -0.1), at(new THREE.BoxGeometry(0.78, 0.014, 0.075), 0, TOP + 0.002, 0.1),
    at(new THREE.BoxGeometry(0.014, 0.42, 0.036), 0.551, 0.44, 0),
    at(new THREE.CylinderGeometry(0.058, 0.064, 0.04, 20).rotateX(Math.PI / 2), -0.3, 0.33, 0.325),
    at(new THREE.BoxGeometry(0.62, 0.012, 0.012), 0, 0.15, 0.312),
  ].map((g) => (g.index ? g.toNonIndexed() : g)));
  const glowGeo = mergeGeometries([at(new THREE.BoxGeometry(0.72, 0.006, 0.05), 0, TOP + 0.011, -0.1), at(new THREE.BoxGeometry(0.72, 0.006, 0.05), 0, TOP + 0.011, 0.1)].map((g) => g.toNonIndexed()));
  const leverGeo = at(new RoundedBoxGeometry(0.16, 0.05, 0.09, 2, 0.02), 0.551 + 0.065, 0, 0);
  const ledGeo = at(new THREE.BoxGeometry(0.035, 0.035, 0.012), -0.13, 0.33, 0.315);

  /* ---------------------------------------------------------------- toast */
  // A slice is the game's outline, extruded half an inch with a soft bevel; its faces carry the toast picture, its edge
  // the crust. Pieces are the crack polygons extruded the same way, so the picture lines up across the break.
  const faceMap = tex(toastFace(768, false)), bumpMap = tex(toastFace(768, true), false);
  for (const t of [faceMap, bumpMap]) { t.repeat.set(1 / 1.16, 1 / 1.16); t.offset.set(0.5, 0.5); t.anisotropy = maxAniso; }
  const crustMap = tex(grainTex(256, '#875629', [['#6A3F1A', 0.7], ['#A8723C', 0.5], ['#4E2C10', 0.4]], 3), true, true); crustMap.repeat.set(5, 5);
  const crumbMap = tex(grainTex(256, '#DDBA80', [['#B08450', 0.6], ['#F2DCB0', 0.5], ['#8A6236', 0.4]], 9), true, true); crumbMap.repeat.set(5, 5);
  const EX = { depth: 0.1, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.016, bevelSegments: 2, curveSegments: 4 };
  const shapeOf = (poly) => { const s = new THREE.Shape(); poly.forEach(([x, y], i) => (i ? s.lineTo(x, -y) : s.moveTo(x, -y))); return s; };
  const sliceGeo = new THREE.ExtrudeGeometry(shapeOf(L.slicePoly()), EX); sliceGeo.translate(0, 0, -EX.depth / 2);
  const faceMat = new THREE.MeshStandardMaterial({ map: faceMap, bumpMap, bumpScale: 3, roughness: 0.86, metalness: 0 });
  const crustMat = new THREE.MeshStandardMaterial({ map: crustMap, bumpMap: crustMap, bumpScale: 1.5, roughness: 0.92 });
  const goldFace = new THREE.MeshStandardMaterial({ color: '#FFC94A', metalness: 1, roughness: 0.22, bumpMap, bumpScale: 2, emissive: '#5a3a00', emissiveIntensity: 0.6 });
  const goldEdge = new THREE.MeshStandardMaterial({ color: '#E8A21C', metalness: 1, roughness: 0.3, emissive: '#3a2200', emissiveIntensity: 0.5 });
  // shades: golden, toasted, crispy, burnt (a tint on the same picture)
  const SHADE = [new THREE.Color(1, 1, 1), new THREE.Color(0.9, 0.79, 0.66), new THREE.Color(0.76, 0.6, 0.44), new THREE.Color(0.5, 0.37, 0.28)];
  const pieceMats = SHADE.map((c) => [faceMat.clone(), new THREE.MeshStandardMaterial({ map: crumbMap, bumpMap: crumbMap, bumpScale: 2, roughness: 0.9 })]);
  pieceMats.forEach(([f, e], i) => { f.color.copy(SHADE[i]); e.color.copy(SHADE[i]).lerp(new THREE.Color(1, 1, 1), 0.25); });
  const goldPiece = [goldFace, goldEdge];
  // toast waiting in the slots: two slices standing in each toaster, their tops showing
  const peekGeo = mergeGeometries([0.1, -0.1].map((z) => sliceGeo.clone().scale(0.46, 0.46, 0.4).translate(0, TOP + 0.05 - 0.54 * 0.46, z)));

  /* ---------------------------------------------------------------- loaf */
  const loafShape = new THREE.Shape(); loafShape.moveTo(-0.48, -0.24); loafShape.lineTo(-0.5, -0.02); loafShape.bezierCurveTo(-0.5, 0.3, 0.5, 0.3, 0.5, -0.02); loafShape.lineTo(0.48, -0.24); loafShape.closePath();
  const loafGeo = new THREE.ExtrudeGeometry(loafShape, { depth: 0.42, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 4, curveSegments: 12 }); loafGeo.translate(0, 0, -0.21);
  const loafMat = new THREE.MeshStandardMaterial({ map: crustMap, color: '#d08a40', bumpMap: crustMap, bumpScale: 2, roughness: 0.75, emissive: '#2a1000', emissiveIntensity: 0.2 });

  /* ---------------------------------------------------------------- materials for toasters */
  const chromeMat = hot(new THREE.MeshStandardMaterial({ color: '#f4f6fa', metalness: 1, roughness: 0.08 }));
  const enamelMat = hot(new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 0.05, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.07 }));
  const goldMat = hot(new THREE.MeshStandardMaterial({ color: '#f5c46a', metalness: 1, roughness: 0.18 }));
  const blackMat = new THREE.MeshStandardMaterial({ color: '#141216', roughness: 0.45, metalness: 0.1 });
  const leverMat = new THREE.MeshStandardMaterial({ color: '#0e0d10', roughness: 0.25, metalness: 0.2 });
  const glowMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const ledMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const peekMat = new THREE.MeshStandardMaterial({ map: crumbMap, color: '#f3c27c', roughness: 0.85 });
  const shadowTex = radial(128, [[0, 'rgba(0,0,0,0.85)'], [0.55, 'rgba(0,0,0,0.45)'], [1, 'rgba(0,0,0,0)']]);
  const glowTex = radial(128, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]);
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.75, color: '#000' });
  const glowDecalMat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffffff' });
  const pileMat = new THREE.MeshStandardMaterial({ map: crumbMap, bumpMap: crumbMap, bumpScale: 6, roughness: 0.95, color: '#a87444' });
  const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const dome = new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2);

  // ---- the field, the sea behind it, the flying toast, built once the game hands over the field
  let F = null;
  const live = [];                                          // meshes for pieces, bits and loaves
  let frameId = 0;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S3 = new THREE.Vector3(), C3 = new THREE.Color(), Mi = new THREE.Matrix4();
  function inst(geo, mat, n, color = false, heat = false) {
    const g = heat ? geo.clone() : geo;
    const m = new THREE.InstancedMesh(g, mat, Math.max(1, n));
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (color) { m.setColorAt(0, C3.set(0, 0, 0)); m.instanceColor.setUsage(THREE.DynamicDrawUsage); }
    if (heat) { const a = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, n)), 1); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aHeat', a); }
    m.frustumCulled = false; scene.add(m); return m;
  }
  function build(field) {
    if (F) { for (const k of Object.keys(F.meshes)) { scene.remove(F.meshes[k]); F.meshes[k].dispose(); } }
    const n = field.length, kinds = field.map((t) => (t.kind === 'retro' ? 'enamel' : t.kind === 'golden' ? 'gold' : 'chrome'));
    const count = (k) => kinds.filter((x) => x === k).length;
    const meshes = {
      chrome: inst(bodyGeo, chromeMat, count('chrome'), false, true), enamel: inst(bodyGeo, enamelMat, count('enamel'), true, true), gold: inst(bodyGeo, goldMat, count('gold'), false, true),
      black: inst(blackGeo, blackMat, n), glow: inst(glowGeo, glowMat, n, true), lever: inst(leverGeo, leverMat, n), led: inst(ledGeo, ledMat, n, true), peek: inst(peekGeo, peekMat, n),
      shadow: inst(plane, shadowMat, n), glowDecal: inst(plane, glowDecalMat, n, true), pile: inst(dome, pileMat, n),
      slices: inst(sliceGeo, [faceMat, crustMat], 900, true), golds: inst(sliceGeo, [goldFace, goldEdge], 60),
    };
    meshes.shadow.renderOrder = 1; meshes.glowDecal.renderOrder = 2;
    const slot = { chrome: 0, enamel: 0, gold: 0 };
    const idx = field.map((t, i) => { const k = kinds[i]; const j = slot[k]++; if (k === 'enamel') meshes.enamel.setColorAt(j, C3.set(t.color)); return [k, j]; });
    // the sea behind: hundreds more toasters out to the haze, glowing with the show
    const r = rng(77), decor = [];
    for (let z = 36; z < 150; z += 3.2 + z * 0.035) {
      const half = 6 + z * 1.05, sp = 1.8 + z * 0.06;
      for (let x = -half + (r() * sp); x < half; x += sp * (0.8 + r() * 0.5)) { if (Math.abs(x) < 4 && z < 44) continue; decor.push({ x, z: z + (r() - 0.5) * 2, c: r(), ph: r() * 50, k: r() < 0.3 ? 1 : 0 }); }
    }
    meshes.seaBody = inst(bodyGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 0.85, roughness: 0.2 }), decor.length, true);
    meshes.seaGlow = inst(glowGeo, glowMat, decor.length, true);
    meshes.seaBlack = inst(blackGeo, blackMat, decor.length);
    decor.forEach((d, i) => {
      M.compose(P.set(d.x, 0, -d.z), Q.setFromEuler(E.set(0, (r() - 0.5) * 0.3, 0)), S3.set(1, 1, 1));
      meshes.seaBody.setMatrixAt(i, M); meshes.seaBlack.setMatrixAt(i, M); meshes.seaGlow.setMatrixAt(i, M);
      meshes.seaBody.setColorAt(i, C3.set(d.k ? L.RETRO[Math.floor(d.c * L.RETRO.length)] : '#ffffff'));
    });
    for (const k of ['seaBody', 'seaGlow', 'seaBlack']) { meshes[k].instanceMatrix.needsUpdate = true; if (meshes[k].instanceColor) meshes[k].instanceColor.needsUpdate = true; }
    F = { field, meshes, idx, decor };
  }

  /* ---------------------------------------------------------------- particles: sparks (light) and smoke (soft) */
  function billboards(N, frag, blending, attrs) {
    const base = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
    g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv);
    const A = {};
    for (const [name, size] of Object.entries(attrs)) { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); A[name] = a; }
    g.instanceCount = 0;
    return { g, A, N, frag, blending };
  }
  // sparks: stretched along their path on screen, so they streak like real ones
  const sparkB = billboards(2000, null, THREE.AdditiveBlending, { iPos: 3, iVel: 3, iCol: 4, iSize: 1 });
  const sparkMesh = new THREE.Mesh(sparkB.g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 iPos; attribute vec3 iVel; attribute vec4 iCol; attribute float iSize; varying vec2 vUv; varying vec4 vCol;
      void main() { vUv = position.xy * 2.0; vCol = iCol;
        vec4 mv = modelViewMatrix * vec4(iPos, 1.0); vec3 vv = (modelViewMatrix * vec4(iVel, 0.0)).xyz;
        float sp = length(vv.xy); vec2 dir = sp > 1e-4 ? vv.xy / sp : vec2(0.0, 1.0), perp = vec2(-dir.y, dir.x);
        float len = iSize * (1.0 + min(sp * 0.09, 5.0));
        mv.xy += dir * position.y * len + perp * position.x * iSize;
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `varying vec2 vUv; varying vec4 vCol; void main() { float d = dot(vUv, vUv); float a = exp(-d * 3.5) * vCol.a; gl_FragColor = vec4(vCol.rgb * a, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sparkMesh.frustumCulled = false; sparkMesh.renderOrder = 5; scene.add(sparkMesh);
  // glow halos: soft light around what's hot (the slots, flames, gold, bursts), so only those glow
  const haloB = billboards(400, null, THREE.AdditiveBlending, { iPos: 3, iCol: 4, iSize: 2 });
  const haloMesh = new THREE.Mesh(haloB.g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `attribute vec3 iPos; attribute vec4 iCol; attribute vec2 iSize; varying vec2 vUv; varying vec4 vCol;
      void main() { vUv = position.xy * 2.0; vCol = iCol; vec4 mv = modelViewMatrix * vec4(iPos, 1.0); mv.xy += position.xy * iSize; mv.z += 0.3; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `varying vec2 vUv; varying vec4 vCol; void main() { float d = dot(vUv, vUv); float a = (exp(-d * 4.0) * 0.8 + exp(-d * 18.0) * 0.5) * vCol.a; gl_FragColor = vec4(vCol.rgb * a, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  haloMesh.frustumCulled = false; haloMesh.renderOrder = 7; scene.add(haloMesh);
  const smokeB = billboards(500, null, THREE.NormalBlending, { iPos: 3, iData: 4 });   // data: size, alpha, seed, warmth
  const smokeMesh = new THREE.Mesh(smokeB.g, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `attribute vec3 iPos; attribute vec4 iData; varying vec2 vUv; varying vec4 vD;
      void main() { vUv = uv; vD = iData; vec4 mv = modelViewMatrix * vec4(iPos, 1.0); float a = iData.z * 6.28 + iData.x; mat2 R = mat2(cos(a), -sin(a), sin(a), cos(a)); mv.xy += R * position.xy * iData.x; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: NOISE + /* glsl */ `uniform float uTime; varying vec2 vUv; varying vec4 vD;
      void main() { vec2 p = vUv - 0.5; float n = fbm(vUv * 3.0 + vD.z * 17.0 + uTime * 0.15); float a = smoothstep(0.5, 0.05, length(p) + (n - 0.5) * 0.35) * vD.y;
        vec3 c = mix(vec3(0.16, 0.14, 0.16), vec3(0.85, 0.5, 0.3), vD.w) * (0.7 + 0.5 * n);
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }`,
  }));
  smokeMesh.frustumCulled = false; smokeMesh.renderOrder = 4; scene.add(smokeMesh);
  // fire: billboards with a flame made of moving noise, white-hot at the root, orange to red at the tips
  const fireB = billboards(120, null, THREE.AdditiveBlending, { iPos: 3, iData: 4 });  // data: width, height, seed, strength
  const fireMesh = new THREE.Mesh(fireB.g, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `attribute vec3 iPos; attribute vec4 iData; varying vec2 vUv; varying vec4 vD;
      void main() { vUv = uv; vD = iData; vec4 mv = modelViewMatrix * vec4(iPos, 1.0); mv.x += position.x * iData.x; mv.y += (position.y + 0.5) * iData.y; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: NOISE + /* glsl */ `uniform float uTime; varying vec2 vUv; varying vec4 vD;
      void main() {
        vec2 uv = vUv; float t = uTime * 2.2 + vD.z * 13.0, y = uv.y;
        float n = fbm(vec2(uv.x * 4.0 + vD.z * 5.0, y * 3.0 - t)), n2 = fbm(vec2(uv.x * 9.0 - vD.z * 3.0, y * 7.0 - t * 1.7));
        // a flame: wide at the root, licking up into tongues that break off
        float x = (uv.x - 0.5) + (n - 0.5) * 0.34 * y, width = 0.42 * (1.0 - y) * (1.0 - 0.2 * y) + 0.02;
        float core = 1.0 - smoothstep(0.0, width, abs(x));
        float flame = core * (1.0 - smoothstep(0.15, 1.0, y + (n2 - 0.5) * 0.7));
        float tongue = smoothstep(0.18, 0.62, flame + (n2 - 0.5) * 0.35) * smoothstep(0.0, 0.05, y);
        vec3 c = mix(vec3(0.7, 0.07, 0.01), vec3(1.0, 0.36, 0.04), smoothstep(0.15, 0.75, tongue));
        c = mix(c, vec3(1.0, 0.7, 0.25), smoothstep(0.8, 1.0, tongue) * (1.0 - y) * 0.8);
        float a = tongue * vD.w; gl_FragColor = vec4(c * a * 1.35, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  fireMesh.frustumCulled = false; fireMesh.renderOrder = 6; scene.add(fireMesh);
  // crumbs: little lit chunks
  const crumbMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 0.9, color: '#ffffff' }), 1500);
  crumbMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); crumbMesh.setColorAt(0, C3.set(1, 1, 1)); crumbMesh.instanceColor.setUsage(THREE.DynamicDrawUsage); crumbMesh.frustumCulled = false; crumbMesh.count = 0; scene.add(crumbMesh);
  const SPARK = { gold: [1.0, 0.72, 0.22], orange: [1.0, 0.42, 0.1], red: [1.0, 0.16, 0.05], white: [1.0, 0.95, 0.85], pink: [1.0, 0.3, 0.6], cyan: [0.25, 0.8, 1.0], green: [0.35, 1.0, 0.5], brown: [0.95, 0.6, 0.28] };

  /* ---------------------------------------------------------------- the picture's size */
  let q = 2, W = 2, H = 2, dpr = 1, view = null;
  function setView(v, pixelRatio) {
    view = v; W = v.W; H = v.H; dpr = pixelRatio;
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
  }
  function setQuality(level, pixelRatio) { q = level; if (view) setView(view, pixelRatio); }
  function placeCamera(cam, shake) { aimCamera(camera, view, cam, shake); sky.position.copy(camera.position); }

  /* ---------------------------------------------------------------- every frame */
  const glowCol = (h, out) => { // the heating element: dull red to orange to white-hot, bright enough to bloom
    const k = Math.pow(h, 1.5);
    return out.setRGB(0.2 + 2.7 * k, 0.02 + 0.72 * k * k, 0.008 + 0.1 * k * k * k);
  };
  function frame(st) {
    frameId++;
    const { field, flyers, parts, T } = st;
    U.uTime.value = st.time; U.uHeat.value = st.sea; U.uFlash.value = st.flash || 0; if (st.flashCol) U.uFlashCol.value.set(st.flashCol);
    placeCamera(st.cam, st.shake);
    const cz = st.cam.z;
    // ---- toasters
    if (F && F.field === field) {
      const ms = F.meshes;
      field.forEach((t, i) => {
        const s = L.scaleOf(t), sx = s * (t.kind === 'party' ? 1.6 : 1), h = t.heat || 0, burning = t.fire > 0 && t.fire > T;
        const js = 1 + 0.16 * Math.sin((1 - t.jolt) * Math.PI * 3) * t.jolt, wob = h > 0.8 && t.pend ? Math.sin(T * 70 + t.noise * 10) * (h - 0.8) * 0.12 : 0;
        Q.setFromEuler(E.set(0, (t.noise - 0.5) * 0.35, wob));
        M.compose(P.set(t.x, 0, -t.z), Q, S3.set(sx * (2 - js) ** 0.5, s * js, s * (2 - js) ** 0.5));
        const [k, j] = F.idx[i];
        ms[k].setMatrixAt(j, M); ms[k].geometry.attributes.aHeat.array[j] = Math.min(1, h);
        ms.black.setMatrixAt(i, M); ms.glow.setMatrixAt(i, M); ms.led.setMatrixAt(i, M);
        ms.glow.setColorAt(i, glowCol(Math.min(1, h + (burning ? 0.1 : 0)), C3));
        ms.led.setColorAt(i, t.pend ? C3.setRGB(4, 0.25, 0.1) : C3.setRGB(0.08, 0.01, 0.01));
        Mi.makeTranslation(0, L.lerp(0.25, 0.64, t.lever) * 1, 0); ms.lever.setMatrixAt(i, Mi.premultiply(M));
        if (t.loaded) ms.peek.setMatrixAt(i, M); else ms.peek.setMatrixAt(i, Mi.makeScale(0, 0, 0));
        M.compose(P.set(t.x, 0.004, -t.z), Q.identity(), S3.set(1.55 * sx, 1, 1.15 * s)); ms.shadow.setMatrixAt(i, M);
        const gw = (2.6 + h * 1.6) * s * (burning ? 1.6 : 1); M.compose(P.set(t.x, 0.008, -t.z + 0.15 * s), Q, S3.set(gw * (t.kind === 'party' ? 1.3 : 1), 1, gw * 0.8)); ms.glowDecal.setMatrixAt(i, M);
        const gk = Math.pow(h, 2) * (burning ? 1.3 : 1) * 0.55; ms.glowDecal.setColorAt(i, C3.setRGB(1.0 * gk, 0.38 * gk, 0.12 * gk));
        if (t.pile > 3) { const pk = Math.min(1, t.pile / 50); M.compose(P.set(t.x, 0, -t.z + 0.32 * s), Q, S3.set(sx * (0.3 + pk * 0.35), 0.05 + pk * 0.16, s * (0.12 + pk * 0.16))); ms.pile.setMatrixAt(i, M); }
        else ms.pile.setMatrixAt(i, Mi.makeScale(0, 0, 0));
      });
      for (const k of Object.keys(ms)) { const m = ms[k]; if (k.startsWith('sea') || k === 'slices' || k === 'golds') continue; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; if (m.geometry.attributes.aHeat) m.geometry.attributes.aHeat.needsUpdate = true; }
      // the sea behind glows with the show, each one flickering on its own
      const sg = ms.seaGlow;
      F.decor.forEach((d, i) => { const fl = 0.5 + 0.5 * Math.sin(st.time * (0.7 + d.c) + d.ph); sg.setColorAt(i, glowCol(Math.min(1, st.sea * (0.5 + 0.9 * fl) + (fl > 0.97 ? 0.4 : 0)), C3)); });
      sg.instanceColor.needsUpdate = true;
      // ---- toast in the air
      let ns = 0, ng = 0;
      for (const f of flyers) {
        if (f.dead) continue;
        P.set(f.x, f.y, -f.z); Q.setFromEuler(E.set(f.flip || 0, f.yaw || 0, -(f.rot || 0)));
        if (f.kind === 'slice') {
          M.compose(P, Q, S3.setScalar(f.size));
          if (f.golden) { if (ng < 60) ms.golds.setMatrixAt(ng++, M); }
          else if (ns < 900) { ms.slices.setMatrixAt(ns, M); ms.slices.setColorAt(ns, SHADE[f.shade] || SHADE[0]); ns++; }
          continue;
        }
        if (!f.mesh) {
          if (f.kind === 'loaf') f.mesh = new THREE.Mesh(loafGeo, loafMat);
          else {
            const g = new THREE.ExtrudeGeometry(shapeOf(f.poly), EX); g.translate(-f.cen[0], f.cen[1], -EX.depth / 2);
            f.mesh = new THREE.Mesh(g, f.golden ? goldPiece : pieceMats[f.shade] || pieceMats[0]); f.mesh.userData.own = true;
          }
          scene.add(f.mesh); live.push(f.mesh);
        }
        f.mesh.position.copy(P); f.mesh.quaternion.copy(Q); f.mesh.scale.setScalar(f.size); f.mesh.userData.seen = frameId;
      }
      ms.slices.count = ns; ms.golds.count = ng;
      ms.slices.instanceMatrix.needsUpdate = true; if (ms.slices.instanceColor) ms.slices.instanceColor.needsUpdate = true; ms.golds.instanceMatrix.needsUpdate = true;
    }
    for (let i = live.length - 1; i >= 0; i--) { const m = live[i]; if (m.userData.seen !== frameId) { scene.remove(m); if (m.userData.own) m.geometry.dispose(); live.splice(i, 1); } }
    // ---- sparks, smoke, crumbs
    let nsp = 0, nsm = 0, ncr = 0;
    const sa = sparkB.A, ma = smokeB.A;
    for (const p of parts) {
      const k = p.age / p.life;
      if (p.k === 0 && nsp < sparkB.N) {
        const c = SPARK[p.col] || SPARK.gold, a = (k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4), hdr = p.size < 0.065 ? 2.0 : 3.2;
        sa.iPos.array.set([p.x, p.y, -p.z], nsp * 3); sa.iVel.array.set([p.vx, p.vy, -p.vz], nsp * 3);
        sa.iCol.array.set([c[0] * hdr, c[1] * hdr, c[2] * hdr, a], nsp * 4); sa.iSize.array[nsp] = Math.max(0.025, p.size * 0.7); nsp++;
      } else if (p.k === 2 && nsm < smokeB.N) {
        ma.iPos.array.set([p.x, p.y, -p.z], nsm * 3); ma.iData.array.set([p.size * (1.4 + k * 3.2), (1 - k) * (k < 0.15 ? k / 0.15 : 1) * (p.steam ? 0.35 : 0.5), (p.seed ?? (nsm * 0.137)) % 1, p.steam ? 0.6 : 0.05], nsm * 4); nsm++;
      } else if (p.k === 1 && ncr < 1500) {
        const sz = p.size * 0.55; Q.setFromEuler(E.set(p.age * 7 + ncr, p.age * 5, ncr));
        M.compose(P.set(p.x, p.y, -p.z), Q, S3.set(sz, sz * 0.7, sz * 0.85)); crumbMesh.setMatrixAt(ncr, M); crumbMesh.setColorAt(ncr, C3.set(p.col)); ncr++;
      }
    }
    sparkB.g.instanceCount = nsp; for (const a of Object.values(sa)) a.needsUpdate = true;
    smokeB.g.instanceCount = nsm; for (const a of Object.values(ma)) a.needsUpdate = true;
    crumbMesh.count = ncr; crumbMesh.instanceMatrix.needsUpdate = true; if (crumbMesh.instanceColor) crumbMesh.instanceColor.needsUpdate = true;
    // ---- fire on burning toasters and flaming toast
    let nf = 0; const fa = fireB.A;
    for (const t of field) {
      if (!(t.fire > 0 && t.fire > T) || nf >= fireB.N) continue;
      const s = L.scaleOf(t), sx = s * (t.kind === 'party' ? 1.6 : 1), grow = Math.min(1, (T - (t.fire - 9)) * 1.5);
      fa.iPos.array.set([t.x, TOP * s - 0.03, -t.z + 0.05 * s], nf * 3); fa.iData.array.set([0.7 * sx, (1.15 + 0.2 * Math.sin(T * 3 + t.noise * 9)) * s * Math.max(0.4, grow), t.noise * 3, 1], nf * 4); nf++;
    }
    for (const f of flyers) { if (!f.flaming || f.dead || nf >= fireB.N || f.kind === 'loaf') continue; fa.iPos.array.set([f.x, f.y - f.size * 0.25, -f.z], nf * 3); fa.iData.array.set([f.size * 1.1, f.size * 1.6, (f.born || 0) % 1, 0.95], nf * 4); nf++; }
    fireB.g.instanceCount = nf; for (const a of Object.values(fa)) a.needsUpdate = true;
    // ---- the light pool: fires, pops and bursts near the camera get real light
    const cand = [];
    for (const t of field) {
      const d = t.z - cz; if (d < 1 || d > 34) continue;
      const burning = t.fire > 0 && t.fire > T, since = T - t.popT;
      const w = (burning ? 1.4 : 0) + (t.heat > 0.55 ? t.heat : 0) + (since < 0.35 ? 1.6 * (1 - since / 0.35) : 0);
      if (w > 0.5) cand.push({ x: t.x, y: (TOP + 1.1) * L.scaleOf(t), z: t.z + 0.4, w: w * (1.2 - d / 40), col: burning ? '#ff6a24' : since < 0.35 ? '#ffb070' : '#ff7a30', p: Math.min(3.2, (burning ? 2.4 : 1.4) * w) * L.scaleOf(t), dist: burning ? 11 : 8 });
    }
    for (const b of st.bursts || []) cand.push({ ...b, w: 9 });
    cand.sort((a, b) => b.w - a.w);
    if (window.__noLights) cand.length = 0;
    pool.forEach((l, i) => { const c = cand[i]; if (c) { l.position.set(c.x, c.y, -c.z); l.color.set(c.col); l.intensity = c.p; l.distance = c.dist || 16; } else l.intensity = 0; });
    // ---- glow halos
    let nh = 0; const ha = haloB.A;
    const halo = (x, y, z, w, h, r, g, b, a) => { if (nh >= haloB.N || a < 0.02) return; ha.iPos.array.set([x, y, -z], nh * 3); ha.iSize.array.set([w, h], nh * 2); ha.iCol.array.set([r, g, b, a], nh * 4); nh++; };
    for (const t of field) {
      const d = t.z - cz; if (d < 1) continue;
      const s = L.scaleOf(t), sx = s * (t.kind === 'party' ? 1.6 : 1), h = t.heat || 0, burning = t.fire > 0 && t.fire > T;
      if (h > 0.3) { const k = Math.pow((h - 0.3) / 0.7, 1.6); halo(t.x, (TOP + 0.05) * s, t.z, (0.8 + 0.6 * k) * sx, (0.28 + 0.3 * k) * s, 1.0, 0.36, 0.08, 0.75 * k); }
      if (burning) halo(t.x, (TOP + 0.45) * s, t.z, 1.6 * sx, 1.5 * s, 1.0, 0.42, 0.1, 0.45 + 0.1 * Math.sin(T * 9 + t.noise * 7));
    }
    for (const f of flyers) {
      if (f.dead) continue;
      if (f.golden) halo(f.x, f.y, f.z, f.size * 2.4, f.size * 2.4, 1.0, 0.8, 0.35, 0.55);
      else if (f.flaming && f.kind !== 'loaf') halo(f.x, f.y, f.z, f.size * 2.2, f.size * 2.2, 1.0, 0.45, 0.1, 0.45);
      else if (f.kind === 'loaf') halo(f.x, f.y, f.z, f.size * 2.6, f.size * 2.2, 1.0, 0.78, 0.4, 0.4);
    }
    for (const b of st.bursts || []) { const c = new THREE.Color(b.col), k = b.p / (b.p0 || 1); halo(b.x, b.y, b.z, (b.dist || 20) * 0.22, (b.dist || 20) * 0.22, c.r, c.g, c.b, 0.9 * k); }
    haloB.g.instanceCount = nh; for (const a of Object.values(ha)) a.needsUpdate = true;
    const dbg = window.__dbg; if (dbg) { sparkMesh.visible = !dbg.nosparks; smokeMesh.visible = !dbg.nosmoke; fireMesh.visible = !dbg.nofire; haloMesh.visible = !dbg.nohalo; if (F) { F.meshes.glowDecal.visible = !dbg.nodecals; F.meshes.glow.visible = !dbg.noglow; } }
    renderer.render(scene, camera);
  }
  return { renderer, scene, camera, build, setView, setQuality, frame, maxAniso, get quality() { return q; } };
}
