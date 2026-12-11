// Heist Adrenaline's floor plan in 3D (Dec 2026, JC: "I need most Capra lab games to be more realistic like You Toast",
// then on Goat Getaway's preview "a happy medium between the two" with objects easy to tell apart and more dramatic
// lighting). three.js draws the evidence room's floor under the page's canvas: worn floor tiles, walls standing up as
// real blocks, filing cabinets, archive boxes, carts, desks and chairs with the lab's ink outline, the doors, warm pools
// of light from the night lamps, the guards' torches as real spotlights that light up what they sweep, and a low hard
// streetlight through the windows throwing long shadows with a cool rim light from the far side.
//
// Dec 11 (JC on the first preview: "Can you add more detail to my guy and the guards. It isn't detailed enough to look
// like a human"): the thief and the guards are 3D people too, standing up off the plan and walking: the thief in a
// beanie, night-vision goggles, a purple hoodie with a yellow zip, dark gloves and a backpack that swells with what he
// carries; the guards in caps with a brim, blue shirts with a gold badge, a duty belt with a holster and a flashlight
// held out in front, red once they've seen you and rubbing their eyes when a flare blinds them. A cuffed guard's
// uniform puts the thief in blue. Every part has the ink outline, and they all throw long shadows in the low light.
//
// Dec 11, later (JC: "Make the walls thinner and the maze bigger in general so we can see more of the person. I am
// thinking of a closer look with the map showing where I am in the bigger maze and where the guards are. More dramatic
// lighting with red siren lights and other detailed things that add to this game."): the walls are thin partitions now,
// shoulder high, with a pale cap and a dark baseboard, so the aisles read wide; the furniture backs up against them out
// of the walking line. Red sirens on the walls spin up and sweep the room whenever a guard has you. Notice boards, fire
// extinguishers, clocks, evidence signs and security cameras with blinking lights hang on the walls, and evidence bags,
// trash cans, wet-floor signs, water coolers and loose forms sit about the floor. The camera follows close (game.js),
// and the key light's shadow box follows the view so the shadows stay sharp up close.
//
// Dec 11, later still (JC: "It had to have more canvas outside of the maze maybe showing the getaway van in an alley so
// my person can't be covered up by the items like the camera and text on the right. I was completely blind when working
// all the way to the right."): the building stands on a city block now. The camera in game.js keeps the thief clear of the
// night-vision inset even at the outer walls, and past them it shows the street: a sidewalk round the building, the back
// alley with dumpsters and a brick row with lit windows, the getaway van idling by the door you came in, a parking lot,
// parked cars, streetlights, puddles, and a police cruiser whose light bar flashes when a guard has you.
//
// Dec 11, later again (JC: "fix lights that are going through walls and over the top. They would pool and stop at a wall
// or object. Brighten the area around the thief so it is a little easier to see things."): the guards' torches cast real
// shadows, so their light stops at walls, furniture and people; the night lamps hang lower, below the wall tops, and their
// warm pools are painted on the floor traced out to the walls. (A try with shadows on the sirens and a light carried by
// the thief too went dark on his phone and took the thief's detail with it: JC, "Ever since you went too dark the thief
// lost all of their detail. The item colors have been washed out." Only the torches throw shadows now.)
//
// It changes nothing about play. game.js still draws the guards' words, the evidence, the torch beams, the darkness and every
// word on top, and its wall and door ink lines land exactly on these blocks: the camera is an oblique projection that
// puts a point (x across, z down the plan, y up, in cells) where the comic plan has always put it,
// screen = (ox + x*Z, oy + z*Z - y*Z). If WebGL won't start, or anything here throws, the comic plan draws as before.
import * as THREE from 'three';

const INK = 0x120e18;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const WALL_H = 0.55, WALL_T = 0.36, CAP = 0.035;   // thin partitions, shoulder high on the people, with a pale cap

function cvs(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function rng(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hashKey(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

// Is (x, z) inside a wall? The walls are thin runs down the middle of their cells, as wallRuns builds them.
function wallTest(g, GW, GH) {
  const isW = (i, j) => i >= 0 && j >= 0 && i < GW && j < GH && g[j][i] !== 0, h = WALL_T / 2;
  return (x, z) => {
    const cx = Math.floor(x), cz = Math.floor(z);
    if (!isW(cx, cz)) return false;
    const fx = x - cx - 0.5, fz = z - cz - 0.5;
    if (Math.abs(fx) < h && Math.abs(fz) < h) return true;
    if (Math.abs(fz) < h && ((fx < 0 && isW(cx - 1, cz)) || (fx > 0 && isW(cx + 1, cz)))) return true;
    return Math.abs(fx) < h && ((fz < 0 && isW(cx, cz - 1)) || (fz > 0 && isW(cx, cz + 1)));
  };
}

// The floor: scuffed vinyl tiles in the plan's two indigo tones, grout between them, wax shine and heel marks.
function floorTexture(g, GW, GH, seed, lamps) {
  const px = Math.max(24, Math.min(64, Math.floor(2048 / Math.max(GW, GH))));
  const c = cvs(GW * px, GH * px), x = c.getContext('2d'), r = rng(seed);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const X = i * px, Y = j * px, odd = (i + j) % 2, l = (odd ? 21 : 18) + (r() - 0.5) * 3;
    x.fillStyle = `hsl(${246 + (r() - 0.5) * 8},${26 + r() * 6}%,${l}%)`; x.fillRect(X, Y, px, px);
    for (let k = 0; k < 14; k++) {   // the vinyl's flecks
      x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.08)';
      const s = 1 + r() * 2.5; x.fillRect(X + r() * px, Y + r() * px, s, s);
    }
    const gr = x.createLinearGradient(X, Y, X + px, Y + px);   // a little wax shine across each tile
    gr.addColorStop(0, 'rgba(255,255,255,.06)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,.08)');
    x.fillStyle = gr; x.fillRect(X, Y, px, px);
  }
  x.strokeStyle = 'rgba(8,5,16,.55)'; x.lineWidth = Math.max(1, px / 28);
  for (let i = 0; i <= GW; i++) { x.beginPath(); x.moveTo(i * px, 0); x.lineTo(i * px, GH * px); x.stroke(); }
  for (let j = 0; j <= GH; j++) { x.beginPath(); x.moveTo(0, j * px); x.lineTo(GW * px, j * px); x.stroke(); }
  x.lineCap = 'round';
  for (let k = 0; k < GW * GH * 0.5; k++) {   // heel marks and scuffs
    const X = r() * GW * px, Y = r() * GH * px, a = r() * Math.PI, len = px * (0.08 + r() * 0.3);
    x.strokeStyle = `rgba(6,4,12,${(0.12 + r() * 0.2).toFixed(2)})`; x.lineWidth = 1 + r() * 2;
    x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(a) * len, Y + Math.sin(a) * len); x.stroke();
  }
  // the night lamps' warm pools, traced out ray by ray to the walls round them and no further
  const wall = wallTest(g, GW, GH), R0 = 2.2;
  x.globalCompositeOperation = 'lighter';
  for (const [lx, ly] of lamps || []) {
    const X0 = lx + 0.5, Z0 = ly + 0.5;
    x.beginPath();
    for (let i = 0; i < 96; i++) {
      const a = (i / 96) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
      let d = 0.05; while (d < R0 && !wall(X0 + dx * d, Z0 + dz * d)) d += 0.04;
      const X = (X0 + dx * d) * px, Y = (Z0 + dz * d) * px;
      if (i) x.lineTo(X, Y); else x.moveTo(X, Y);
    }
    x.closePath();
    const gr = x.createRadialGradient(X0 * px, Z0 * px, 0, X0 * px, Z0 * px, R0 * px);
    gr.addColorStop(0, 'rgba(255,214,150,.42)'); gr.addColorStop(0.5, 'rgba(255,200,130,.18)'); gr.addColorStop(1, 'rgba(255,200,130,0)');
    x.fillStyle = gr; x.fill();
  }
  x.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// Walls: one block per wall tile, merged, tops lighter than faces (as the comic plan paints them).
// The walls as thin runs: one box per straight run of wall cells, along the middle of the cells, so the aisles read
// wide while every wall still sits on the cells the sim walls off.
function wallRuns(g, GW, GH) {
  const out = [], h = WALL_T / 2, isW = (x, y) => x >= 0 && y >= 0 && x < GW && y < GH && g[y][x] !== 0;
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW;) {
    if (!isW(x, y)) { x++; continue; }
    let x1 = x; while (isW(x1 + 1, y)) x1++;
    if (x1 > x) out.push([x + 0.5 - h, x1 + 0.5 + h, y + 0.5 - h, y + 0.5 + h, 'h']);
    x = x1 + 1;
  }
  for (let x = 0; x < GW; x++) for (let y = 0; y < GH;) {
    if (!isW(x, y)) { y++; continue; }
    let y1 = y; while (isW(x, y1 + 1)) y1++;
    if (y1 > y) out.push([x + 0.5 - h, x + 0.5 + h, y + 0.5 - h, y1 + 0.5 + h, 'v']);
    else if (!isW(x - 1, y) && !isW(x + 1, y)) out.push([x + 0.5 - h, x + 0.5 + h, y + 0.5 - h, y + 0.5 + h, 'p']);
    y = y1 + 1;
  }
  return out;
}
// boxes [x0, x1, y0, y1, z0, z1, topColour, faceColour] merged into one mesh
function boxesGeometry(list) {
  const pos = [], nor = [], col = [];
  const box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  const bp = box.attributes.position, bn = box.attributes.normal;
  for (const [x0, x1, y0, y1, z0, z1, top, face] of list) {
    for (let i = 0; i < bp.count; i++) {
      pos.push(x0 + (bp.getX(i) + 0.5) * (x1 - x0), y0 + (bp.getY(i) + 0.5) * (y1 - y0), z0 + (bp.getZ(i) + 0.5) * (z1 - z0));
      const ny = bn.getY(i); nor.push(bn.getX(i), ny, bn.getZ(i));
      const c = (ny > 0.5 ? top : face) || top || { r: 0, g: 0, b: 0 }; col.push(c.r, c.g, c.b);
    }
  }
  box.dispose();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}
const WALL_TOP = new THREE.Color('#8e97d0'), WALL_FACE = new THREE.Color('#545c96'), CAP_TOP = new THREE.Color('#c3c9ee'),
  CAP_FACE = new THREE.Color('#9aa2d6'), BASE = new THREE.Color('#25223f');
function wallGeometry(runs) {
  const L = [], o = 0.02, b = 0.012;
  for (const [x0, x1, z0, z1] of runs) {
    L.push([x0, x1, 0, WALL_H, z0, z1, WALL_TOP, WALL_FACE]);
    L.push([x0 - o, x1 + o, WALL_H, WALL_H + CAP, z0 - o, z1 + o, CAP_TOP, CAP_FACE]);
    L.push([x0 - b, x1 + b, 0, 0.05, z0 - b, z1 + b, BASE, BASE]);
  }
  return boxesGeometry(L);
}
function wallInk(runs, w) {
  const o = 0.02 + w;
  return boxesGeometry(runs.map(([x0, x1, z0, z1]) => [x0 - o, x1 + o, -0.002, WALL_H + CAP + w, z0 - o, z1 + o, null, null]));
}

// The block round the building: asphalt with grit and cracks, a concrete sidewalk with its joints, the street's lines,
// the parking lot's stalls, puddles, and warm pools under the streetlights and in front of the van's headlights.
// Canvas pixel (u, v) is the world point (x = u / px - MX, z = v / px - MZ).
function streetTexture(GW, GH, MX, MZ, seed, L) {
  const TW = GW + MX * 2, TH = GH + MZ * 2, px = Math.max(12, Math.min(32, Math.floor(2048 / Math.max(TW, TH))));
  const c = cvs(TW * px, TH * px), x = c.getContext('2d'), r = rng(seed ^ 0x5eed);
  const U = (wx) => (wx + MX) * px, V = (wz) => (wz + MZ) * px;
  x.fillStyle = '#2a2833'; x.fillRect(0, 0, c.width, c.height);
  for (let k = 0; k < TW * TH * 5; k++) {   // grit
    x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.09)';
    const s = 1 + r() * 2; x.fillRect(r() * c.width, r() * c.height, s, s);
  }
  x.lineCap = 'round';
  for (let k = 0; k < TW * TH * 0.08; k++) {   // cracks
    let X = r() * c.width, Y = r() * c.height; x.strokeStyle = 'rgba(8,6,14,.5)'; x.lineWidth = 1 + r();
    x.beginPath(); x.moveTo(X, Y);
    for (let j = 0; j < 4; j++) { X += (r() - 0.5) * px * 0.9; Y += (r() - 0.5) * px * 0.9; x.lineTo(X, Y); }
    x.stroke();
  }
  // the street along the front: a dashed yellow line down its middle, white edge lines
  const sz0 = GH + 1.35, sz1 = GH + MZ, mid = (sz0 + 1.3 + sz1) / 2;
  x.fillStyle = 'rgba(236,236,226,.55)'; x.fillRect(0, V(sz0 + 1.25), c.width, px * 0.05);
  x.fillStyle = 'rgba(255,210,63,.75)';
  for (let wx = -MX; wx < GW + MX; wx += 1.6) x.fillRect(U(wx), V(mid) - px * 0.04, px * 0.9, px * 0.08);
  // a crosswalk off the building's front corner
  x.fillStyle = 'rgba(236,236,226,.5)';
  for (let j = 0; j < 7; j++) x.fillRect(U(-1.05), V(sz0 + 0.2 + j * ((sz1 - sz0 - 0.4) / 7)), px * 0.95, px * 0.42);
  // the parking lot to the right: stall lines
  x.fillStyle = 'rgba(236,236,226,.5)';
  for (let wz = 0; wz <= GH; wz += 1.2) x.fillRect(U(GW + 1.6), V(wz), px * 1.6, px * 0.05);
  for (let wz = 0; wz <= GH; wz += 1.2) x.fillRect(U(GW + MX - 5.8), V(wz), px * 1.6, px * 0.05);
  // the sidewalk round the building, with a curb and its joints
  x.fillStyle = '#4b4958'; x.fillRect(U(-1.1), V(-1.1), (GW + 2.2) * px, (GH + 2.2) * px);
  x.strokeStyle = 'rgba(18,14,24,.45)'; x.lineWidth = Math.max(1, px / 20);
  for (let wx = -1; wx <= GW + 1; wx += 1) {
    x.beginPath(); x.moveTo(U(wx), V(-1.1)); x.lineTo(U(wx), V(0)); x.moveTo(U(wx), V(GH)); x.lineTo(U(wx), V(GH + 1.1)); x.stroke();
  }
  for (let wz = -1; wz <= GH + 1; wz += 1) {
    x.beginPath(); x.moveTo(U(-1.1), V(wz)); x.lineTo(U(0), V(wz)); x.moveTo(U(GW), V(wz)); x.lineTo(U(GW + 1.1), V(wz)); x.stroke();
  }
  x.strokeStyle = '#8f8c9c'; x.lineWidth = Math.max(2, px * 0.08); x.strokeRect(U(-1.1), V(-1.1), (GW + 2.2) * px, (GH + 2.2) * px);
  // manholes and puddles
  for (const [wx, wz] of [[GW * 0.3, mid + 1.1], [GW * 0.8, mid - 1.1], [-5, GH * 0.6]]) {
    x.fillStyle = '#1c1a22'; x.beginPath(); x.arc(U(wx), V(wz), px * 0.32, 0, Math.PI * 2); x.fill();
    x.strokeStyle = 'rgba(160,156,176,.4)'; x.lineWidth = 1.5; for (let k = 1; k < 4; k++) { x.beginPath(); x.arc(U(wx), V(wz), px * 0.08 * k, 0, Math.PI * 2); x.stroke(); }
  }
  for (const [wx, wz, w, h] of L.puddles) {
    const gr = x.createRadialGradient(U(wx), V(wz), 0, U(wx), V(wz), px * w);
    gr.addColorStop(0, 'rgba(120,150,220,.32)'); gr.addColorStop(0.8, 'rgba(70,90,150,.22)'); gr.addColorStop(1, 'rgba(70,90,150,0)');
    x.fillStyle = gr; x.beginPath(); x.ellipse(U(wx), V(wz), px * w, px * h, 0.3, 0, Math.PI * 2); x.fill();
  }
  // light: warm pools under the streetlights, the van's headlights out in front of it, the glow from its open door
  x.globalCompositeOperation = 'lighter';
  for (const [wx, wz] of L.lights) {
    const gr = x.createRadialGradient(U(wx), V(wz), 0, U(wx), V(wz), px * 2.4);
    gr.addColorStop(0, 'rgba(255,190,110,.34)'); gr.addColorStop(1, 'rgba(255,190,110,0)');
    x.fillStyle = gr; x.beginPath(); x.arc(U(wx), V(wz), px * 2.4, 0, Math.PI * 2); x.fill();
  }
  const [vx, vz] = L.van;
  for (const s of [-0.28, 0.28]) {
    const X0 = U(vx + s), Y0 = V(vz + 1.05);
    const gr = x.createLinearGradient(X0, Y0, X0, Y0 + px * 3.2);
    gr.addColorStop(0, 'rgba(255,244,214,.42)'); gr.addColorStop(1, 'rgba(255,244,214,0)');
    x.fillStyle = gr; x.beginPath(); x.moveTo(X0 - px * 0.1, Y0); x.lineTo(X0 + px * 0.1, Y0); x.lineTo(X0 + px * 0.75, Y0 + px * 3.2); x.lineTo(X0 - px * 0.75, Y0 + px * 3.2); x.closePath(); x.fill();
  }
  { const gr = x.createRadialGradient(U(vx + 0.9), V(vz), 0, U(vx + 0.9), V(vz), px * 1.1); gr.addColorStop(0, 'rgba(255,210,120,.3)'); gr.addColorStop(1, 'rgba(255,210,120,0)'); x.fillStyle = gr; x.fillRect(U(vx), V(vz - 1.2), px * 2, px * 2.4); }
  x.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

class Floor3D {
  constructor({ stage, cv }) {
    const canvas = document.createElement('canvas');
    canvas.className = 'floor3d'; canvas.setAttribute('aria-hidden', 'true');
    stage.insertBefore(canvas, cv);
    this.canvas = canvas;
    const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.R = R;
    R.setClearColor(0x100c1a, 1);
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;   // every frame: the people walk through the light
    R.autoClear = false;
    this.pr = Math.min(window.devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.6 : 2);
    this.slow = 0;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.kill(); });

    const S = this.scene = new THREE.Scene();
    // the camera: tipped back 45 degrees so lighting sees it from where the plan is viewed (south and above);
    // its projection is replaced every frame by the plan's own oblique one
    const cam = this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
    cam.rotation.x = -Math.PI / 4; cam.updateMatrixWorld(true);
    this.M = new THREE.Matrix4();

    // the light: a low, hard, warm streetlight through the windows, a cool rim from the far side, a dim night fill
    // a little stronger than it started (JC: "Brighten the area around the thief so it is a little easier to see things"),
    // and no more, so the colours stay rich (JC: "The item colors have been washed out")
    S.add(this.hemi = new THREE.HemisphereLight(0x6c7ccf, 0x1c1530, 0.75));
    const key = this.key = new THREE.DirectionalLight(0xffb56b, 2.6);
    key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02;
    S.add(key); S.add(key.target);
    const rim = this.rim = new THREE.DirectionalLight(0x7fa8ff, 1.3);
    S.add(rim); S.add(rim.target);
    // the night lamps: warm pools on the floor (always five, so the shaders never rebuild)
    this.lamps = [];
    for (let i = 0; i < 5; i++) { const L = new THREE.PointLight(0xffd9a0, 0, 3.4, 1.6); S.add(L); this.lamps.push(L); }
    // the guards' torches: real spotlights, yellow, red once they've seen you
    // every light that moves throws shadows, so its light stops at walls, furniture and people (JC: "They would pool and
    // stop at a wall or object"); the counts never change, so the shaders never rebuild
    const shade = (L, n) => { L.castShadow = true; L.shadow.mapSize.set(n, n); L.shadow.bias = -0.0012; L.shadow.normalBias = 0.025; L.shadow.camera.near = 0.04; };
    this.spots = [];
    for (let i = 0; i < 4; i++) {
      const L = new THREE.SpotLight(0xffd23f, 0, 5.5, 0.42, 0.45, 1.3);
      shade(L, 512); S.add(L); S.add(L.target); this.spots.push(L);
    }
    // the sirens: three red spotlights that spin when a guard has you (built dark; always three, so shaders never rebuild)
    this.sirens = [0, 1, 2].map(() => { const L = new THREE.SpotLight(0xff2a2a, 0, 7.5, 0.55, 0.5, 1.2); S.add(L); S.add(L.target); return { L, on: false, ph: 0 }; });
    // a phone that can't build the shaders with the torches' shadows drops them, and then the 3D altogether
    this.shaderBad = 0;
    R.debug.onShaderError = () => { this.shaderBad++; };
    this.siren = 0; this.cams = [];
    // the way out, once the plan shows it: a green glow at the door
    this.exitLight = new THREE.PointLight(0x5be38a, 0, 2.6, 1.4); S.add(this.exitLight);

    this.ink = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    this.hulls = []; this.figHulls = [];
    this.thief = this.person('thief'); this.disguise = this.person('guard', true);
    this.guards = [0, 1, 2, 3].map(() => this.person('guard'));
    // the hand that holds the flashlight would shade its own beam
    for (const P of [this.disguise, ...this.guards]) P.arms[1].traverse((o) => { if (o.isMesh) o.castShadow = false; });
    this.lastT = 0;
    this.grp = null; this.own = []; this.key0 = ''; this.inkZ = 0; this.size = '';
  }

  kill() {
    this.dead = true;
    try { this.clear(); this.R.dispose(); } catch { /* gone already */ }
    if (this.canvas.parentNode) this.canvas.parentNode.removeChild(this.canvas);
  }

  clear() {
    if (this.grp) this.scene.remove(this.grp);
    for (const o of this.own) o.dispose();
    if (this.wallInkMesh) this.wallInkMesh.geometry.dispose();
    this.own = []; this.hulls = []; this.grp = null; this.doors = []; this.wallInkMesh = null; this.cams = []; this.cop = null;
  }

  mat(o) { const m = new THREE.MeshStandardMaterial(o); this.own.push(m); return m; }
  geo(g) { this.own.push(g); return g; }

  // a solid piece with the lab's ink outline: a black shell a hair bigger, drawn from the inside
  piece(parent, g, m, x, y, z, keep) {
    const mesh = new THREE.Mesh(keep ? g : this.geo(g), m); mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true;
    g.computeBoundingBox(); const s = new THREE.Vector3(); g.boundingBox.getSize(s);
    const hull = new THREE.Mesh(g, this.ink); mesh.add(hull);
    (keep ? this.figHulls : this.hulls).push({ hull, s }); parent.add(mesh);
    return mesh;
  }

  // A person, about three quarters of a tile tall, facing +z (toward the viewer) until turned. Built once and kept
  // across floors. kind 'thief' or 'guard'; a guard's uniform worn by the thief (wearer) also carries his backpack.
  person(kind, wearer = false) {
    const guard = kind === 'guard';
    const M = (c, r = 0.62, metal = 0, em = 0x000000) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: metal, emissive: em });
    const skin = M(guard ? '#e0a77a' : '#c68b5e', 0.55);
    const shirt = M(guard ? '#2f5bb7' : '#4c3d86', 0.7), pants = M(guard ? '#22396e' : '#241c40', 0.75);
    const shoe = M('#0b0a12', 0.35), dark = M('#17121f', 0.6), gold = M('#ffd23f', 0.3, 0.6, 0x3a2a00);
    const P = { root: new THREE.Group(), shirt, kind, wearer, phase: Math.random() * 6, ang: 0 };
    const add = (parent, g, m, x, y, z) => this.piece(parent, g, m, x, y, z, true);
    const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), Cy = (rt, rb, h, n = 12) => new THREE.CylinderGeometry(rt, rb, h, n);
    const Cap = (r, len) => new THREE.CapsuleGeometry(r, len, 4, 10), Sp = (r, ws = 16, hs = 12) => new THREE.SphereGeometry(r, ws, hs);
    const HIP = 0.31;
    const body = P.body = new THREE.Group(); body.position.y = HIP; P.root.add(body);
    // legs, each from the hip: trouser leg, then a shoe pointing forward
    P.legs = [-1, 1].map((sd) => {
      const pv = new THREE.Group(); pv.position.set(sd * 0.055, 0, 0); body.add(pv);
      add(pv, Cap(0.043, 0.17), pants, 0, -0.13, 0);
      add(pv, B(0.075, 0.045, 0.13), shoe, 0, -0.285, 0.025);
      return pv;
    });
    // hips and torso: a belt, the shirt or hoodie tapering up to the shoulders
    add(body, B(0.19, 0.05, 0.12), guard ? dark : pants, 0, 0.01, 0);
    const torso = add(body, Cy(0.112, 0.09, 0.25, 14), shirt, 0, 0.15, 0); torso.scale.z = 0.62;
    add(body, Sp(0.06, 12, 8), shirt, -0.1, 0.25, 0).scale.set(1, 0.7, 0.9);   // shoulders
    add(body, Sp(0.06, 12, 8), shirt, 0.1, 0.25, 0).scale.set(1, 0.7, 0.9);
    // neck and head
    add(body, Cy(0.03, 0.033, 0.05, 10), skin, 0, 0.3, 0);
    const head = P.head = new THREE.Group(); head.position.set(0, 0.385, 0); body.add(head);
    add(head, Sp(0.083, 20, 14), skin, 0, 0, 0).scale.set(0.95, 1.05, 1);
    add(head, Sp(0.017, 8, 6), skin, 0, -0.012, 0.08);                               // nose
    for (const sd of [-1, 1]) add(head, Sp(0.017, 8, 6), skin, sd * 0.08, -0.005, 0);   // ears
    if (guard) {
      for (const sd of [-1, 1]) {                                                      // eyes and brows
        const e = new THREE.Mesh(Sp(0.012, 8, 6), dark); e.position.set(sd * 0.03, 0.012, 0.074); head.add(e);
        const br = new THREE.Mesh(B(0.03, 0.007, 0.01), dark); br.position.set(sd * 0.03, 0.034, 0.075); head.add(br);
      }
      const mo = new THREE.Mesh(B(0.034, 0.006, 0.01), M('#8a4a3a', 0.6)); mo.position.set(0, -0.04, 0.074); head.add(mo);
      const cap = M('#1d3466', 0.55);
      add(head, Cy(0.088, 0.09, 0.055, 18), cap, 0, 0.06, -0.005);                     // the cap's crown
      add(head, B(0.15, 0.012, 0.075), M('#132449', 0.4), 0, 0.04, 0.085);            // its brim
      const cb = new THREE.Mesh(B(0.026, 0.026, 0.008), gold); cb.position.set(0, 0.068, 0.087); head.add(cb);   // cap badge
      const bd = new THREE.Mesh(B(0.034, 0.04, 0.008), gold); bd.position.set(-0.05, 0.19, 0.072); body.add(bd); // chest badge
      for (const sd of [-1, 1]) { const pk = new THREE.Mesh(B(0.05, 0.035, 0.008), M('#24488f', 0.7)); pk.position.set(sd * 0.05, 0.155, 0.068); body.add(pk); }   // pockets
      add(body, B(0.045, 0.07, 0.05), dark, 0.11, -0.02, 0.01);                        // holster
      const bk = new THREE.Mesh(B(0.03, 0.03, 0.008), gold); bk.position.set(0, 0.012, 0.062); body.add(bk);     // buckle
      for (const sd of [-1, 1]) { const pt = new THREE.Mesh(B(0.04, 0.02, 0.07), M('#bfd4f2', 0.6)); pt.position.set(sd * 0.11, 0.282, 0); body.add(pt); }   // shoulder straps
    } else {
      add(head, Sp(0.088, 18, 10).scale(1, 0.85, 1), dark, 0, 0.03, -0.004);          // the beanie
      add(head, Cy(0.09, 0.09, 0.03, 18), M('#241c33', 0.7), 0, 0.012, -0.002);         // its cuff
      const strap = new THREE.Mesh(Cy(0.086, 0.086, 0.018, 18, 1), dark); strap.position.set(0, 0.0, 0); head.add(strap);
      const goog = M('#2a2a33', 0.35, 0.5), lens = M('#7cffb2', 0.2, 0, 0x2fd17a);
      add(head, B(0.1, 0.035, 0.03), goog, 0, 0.005, 0.072);                           // the goggles
      for (const sd of [-1, 1]) {
        add(head, Cy(0.02, 0.022, 0.05, 12).rotateX(Math.PI / 2), goog, sd * 0.03, 0.005, 0.098);
        const l = new THREE.Mesh(Cy(0.016, 0.016, 0.006, 12).rotateX(Math.PI / 2), lens); l.position.set(sd * 0.03, 0.005, 0.124); head.add(l);
      }
      const zip = new THREE.Mesh(B(0.012, 0.22, 0.008), M('#ffd23f', 0.4)); zip.position.set(0, 0.15, 0.063); body.add(zip);   // the hoodie's zip
      add(body, B(0.13, 0.05, 0.05), shirt, 0, 0.27, -0.05);                           // the hood, down on his back
    }
    // arms from the shoulders: sleeve, then the hand (dark gloves on the thief)
    P.arms = [-1, 1].map((sd) => {
      const pv = new THREE.Group(); pv.position.set(sd * 0.135, 0.245, 0); body.add(pv);
      add(pv, Cap(0.032, 0.15), shirt, 0, -0.1, 0);
      add(pv, Sp(0.036, 10, 8), guard ? skin : dark, 0, -0.205, 0);
      return pv;
    });
    if (guard) {   // the flashlight, in the right hand
      const fl = P.torch = new THREE.Group(); fl.position.set(0, -0.215, 0.02); P.arms[1].add(fl);
      add(fl, Cy(0.02, 0.018, 0.1, 10).rotateX(Math.PI / 2), M('#3a3f4c', 0.4, 0.6), 0, 0, 0.03);
      const ln = new THREE.Mesh(Cy(0.024, 0.024, 0.01, 12).rotateX(Math.PI / 2), M('#fff2b0', 0.2, 0, 0xffe27a)); ln.position.set(0, 0, 0.085); fl.add(ln);
    }
    if (!guard || wearer) {   // the backpack, swelling with what's in it
      const pk = P.pack = new THREE.Group(); pk.position.set(0, 0.15, -0.075); body.add(pk);
      add(pk, B(0.16, 0.19, 0.08), M('#b88f58', 0.8), 0, 0, -0.02);
      const pt = new THREE.Mesh(B(0.05, 0.05, 0.006), M('#ffd23f', 0.5)); pt.position.set(0, 0.02, -0.062); pk.add(pt);
      pk.visible = false;
    }
    P.root.traverse((o) => { if (o.isMesh && o.material !== this.ink) o.castShadow = true; });
    P.root.scale.setScalar(0.86);   // about two thirds of a tile tall: head and shoulders over the low walls
    P.root.visible = false;
    this.scene.add(P.root);
    return P;
  }

  // walk, face and pose a person this frame
  pose(P, x, z, dir, moving, dt, o = {}) {
    P.root.visible = true; P.root.position.set(x, 0, z);
    const want = [0, Math.PI / 2, 0, -Math.PI / 2, Math.PI][dir || 2];
    let d = want - P.ang; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    P.ang += d * Math.min(1, dt * 14); P.root.rotation.y = P.ang;
    const rate = o.stunned ? 0 : moving ? (o.chasing ? 13 : 10) : 0;
    P.phase += dt * rate;
    const sw = moving && !o.stunned ? Math.sin(P.phase) : 0;
    P.legs[0].rotation.x = 0.6 * sw; P.legs[1].rotation.x = -0.6 * sw;
    P.body.position.y = 0.31 + Math.abs(sw) * 0.014;
    P.body.rotation.x = moving ? 0.08 : 0;
    if (o.stunned) { P.arms[0].rotation.x = P.arms[1].rotation.x = -2.5; P.arms[0].rotation.z = 0.5; P.arms[1].rotation.z = -0.5; }
    else {
      P.arms[0].rotation.z = 0; P.arms[1].rotation.z = 0;
      P.arms[0].rotation.x = -0.5 * sw;
      P.arms[1].rotation.x = P.torch ? -1.15 + 0.06 * sw : 0.5 * sw;   // a guard holds his flashlight out ahead
    }
    if (P.torch) P.torch.visible = !o.stunned;
    P.head.rotation.x = o.stunned ? 0.35 : 0;
    if (P.pack) { const c = o.carrying || 0; P.pack.visible = c > 0; const k = 1 + Math.min(4, c / 80) * 0.13; P.pack.scale.set(k, k, k); }
    if (P.kind === 'guard' && !P.wearer) P.shirt.color.set(o.stunned ? '#6e7896' : o.chasing ? '#d8343a' : '#2f5bb7');
  }

  build(v) {
    this.clear();
    const { g, GW, GH, D, EXITS } = v;
    const grp = this.grp = new THREE.Group(); this.scene.add(grp);
    const seed = hashKey(String(v.key));
    // the floor
    const ft = floorTexture(g, GW, GH, seed, D.lamps); this.own.push(ft);
    const floor = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(GW, GH).rotateX(-Math.PI / 2)), this.mat({ map: ft, roughness: 0.5, metalness: 0 }));
    floor.position.set(GW / 2, 0, GH / 2); floor.receiveShadow = true; grp.add(floor);
    // the walls
    const runs = this.runs = wallRuns(g, GW, GH);
    const walls = new THREE.Mesh(this.geo(wallGeometry(runs)), this.mat({ vertexColors: true, roughness: 0.82, metalness: 0 }));
    walls.castShadow = true; walls.receiveShadow = true; grp.add(walls);
    this.wallInkMesh = null;   // drawn at the current zoom in draw()
    // the doors: low slabs set in the floor; their colours follow the plan each frame
    this.doors = EXITS.map((e) => {
      const m = this.mat({ color: 0xfff8ec, roughness: 0.55, emissive: 0x000000 });
      const side = e.x === 0 || e.x === GW - 1;   // a door in the left or right wall runs along z
      const d = new THREE.Mesh(this.geo(new THREE.BoxGeometry(side ? 0.6 : 1.4, 0.02, side ? 1.4 : 0.6)), m);
      d.position.set(e.x + 0.5, 0.01, e.y + 0.5); d.receiveShadow = true; grp.add(d);
      return m;
    });
    // the furniture
    const metal = (c) => this.mat({ color: c, roughness: 0.42, metalness: 0.35 });
    const matte = (c, r = 0.7) => this.mat({ color: c, roughness: r, metalness: 0 });
    const card = [matte('#b88f58', 0.85), matte('#c9a26b', 0.85)], label = matte('#fff8ec', 0.6), red = matte('#e8433a', 0.6);
    const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), C = (r, h, n = 16) => new THREE.CylinderGeometry(r, r, h, n);
    const r = rng(seed ^ 0x51ed);
    const isW = (x, y) => x < 0 || y < 0 || x >= GW || y >= GH || g[y][x] !== 0;
    const taken = new Set();
    // backs a thing of depth d up against a wall of its cell, out of the walking line; facing the aisle
    const hug = (x, y, d, jitter) => {
      const sides = [[0, -1], [-1, 0], [1, 0], [0, 1]].filter(([dx, dz]) => isW(x + dx, y + dz) && !taken.has(`${x},${y},${dx},${dz}`));
      const o = new THREE.Group();
      if (sides.length) {
        const [dx, dz] = sides[Math.floor(jitter * 7) % sides.length]; taken.add(`${x},${y},${dx},${dz}`);
        const off = 1 - WALL_T / 2 - d / 2 - 0.03;
        o.position.set(x + 0.5 + dx * off, 0, y + 0.5 + dz * off);
        o.rotation.y = Math.atan2(-dx, -dz) + (jitter - 0.5) * 0.16;
      } else {   // an open crossing: into a corner, where the posts are
        const cx = jitter < 0.5 ? 1 : -1, cz = (jitter * 10) % 1 < 0.5 ? 1 : -1, off = 0.58;
        o.position.set(x + 0.5 + cx * off, 0, y + 0.5 + cz * off); o.rotation.y = Math.atan2(-cx, -cz);
      }
      grp.add(o); return o;
    };
    const depth = { cabinet: 0.3, boxes: 0.3, cart: 0.36, desk: 0.42, chair: 0.34 };
    for (const pr of D.props) {
      const o = hug(pr.x, pr.y, depth[pr.kind] || 0.34, pr.a);
      if (pr.kind === 'cabinet') {   // a steel filing cabinet, four drawers
        this.piece(o, B(0.4, 0.52, 0.3), metal('#6a7392'), 0, 0.26, 0);
        for (let i = 0; i < 4; i++) {
          const dr = new THREE.Mesh(this.geo(B(0.34, 0.1, 0.012)), metal('#3e4658')); dr.position.set(0, 0.07 + i * 0.125, 0.152); o.add(dr);
          const h = new THREE.Mesh(this.geo(B(0.1, 0.022, 0.02)), metal('#c4ccdb')); h.position.set(0, 0.09 + i * 0.125, 0.162); o.add(h);
        }
      } else if (pr.kind === 'boxes') {   // archive boxes, stacked
        const spots = [[-0.12, 0.11, 0.04, 0.28, 0.22], [0.13, 0.1, 0.07, 0.26, 0.2], [-0.03, 0.33, 0.02, 0.28, 0.22]];
        spots.forEach(([x, y, z, w, h], i) => {
          this.piece(o, B(w, h, 0.24), card[(i + (r() < 0.5 ? 0 : 1)) % 2], x, y, z);
          const lb = new THREE.Mesh(this.geo(B(w * 0.62, h * 0.24, 0.006)), label); lb.position.set(x, y + h * 0.05, z + 0.123); o.add(lb);
          const st = new THREE.Mesh(this.geo(B(w * 0.54, h * 0.07, 0.008)), red); st.position.set(x, y + h * 0.05, z + 0.125); o.add(st);
        });
      } else if (pr.kind === 'cart') {   // an evidence cart with a box riding on it
        const steel = metal('#8a94a8');
        this.piece(o, B(0.6, 0.035, 0.36), steel, 0, 0.36, 0);
        this.piece(o, B(0.6, 0.035, 0.36), steel, 0, 0.12, 0);
        for (const [x, z] of [[-0.28, -0.16], [0.28, -0.16], [-0.28, 0.16], [0.28, 0.16]]) {
          const p = new THREE.Mesh(this.geo(C(0.018, 0.34, 8)), steel); p.position.set(x, 0.23, z); p.castShadow = true; o.add(p);
          const wh = new THREE.Mesh(this.geo(C(0.045, 0.03, 12).rotateZ(Math.PI / 2)), matte('#16161e', 0.5)); wh.position.set(x, 0.045, z); o.add(wh);
        }
        this.piece(o, B(0.28, 0.17, 0.22), card[1], -0.04, 0.465, 0);
        const lb = new THREE.Mesh(this.geo(B(0.17, 0.04, 0.006)), label); lb.position.set(-0.04, 0.47, 0.113); o.add(lb);
      } else if (pr.kind === 'desk') {   // the night desk: forms, a cold coffee
        const wood = matte('#6b4e33', 0.55);
        this.piece(o, B(0.72, 0.05, 0.42), wood, 0, 0.3, 0);
        this.piece(o, B(0.22, 0.27, 0.38), matte('#57402a', 0.6), -0.23, 0.135, 0);
        this.piece(o, B(0.04, 0.27, 0.36), matte('#57402a', 0.6), 0.32, 0.135, 0);
        const pa = new THREE.Mesh(this.geo(B(0.2, 0.008, 0.16)), label); pa.position.set(-0.12, 0.329, 0.02); pa.castShadow = true; o.add(pa);
        const ps = new THREE.Mesh(this.geo(B(0.2, 0.01, 0.03)), red); ps.position.set(-0.12, 0.331, -0.045); o.add(ps);
        this.piece(o, C(0.045, 0.09), matte('#f2eee4', 0.35), 0.18, 0.37, 0.03);
        const cof = new THREE.Mesh(this.geo(C(0.036, 0.005)), matte('#4a2e16', 0.2)); cof.position.set(0.18, 0.413, 0.03); o.add(cof);
      } else {   // an office chair, pushed back
        const seat = matte('#3a3f55', 0.6);
        this.piece(o, C(0.17, 0.06, 20), seat, 0, 0.22, 0);
        this.piece(o, B(0.32, 0.26, 0.05), matte('#2e3442', 0.6), 0, 0.4, -0.15);
        const post = new THREE.Mesh(this.geo(C(0.022, 0.2, 8)), metal('#9aa2b4')); post.position.set(0, 0.1, 0); post.castShadow = true; o.add(post);
        this.piece(o, C(0.14, 0.02, 5), metal('#2a2e3a'), 0, 0.015, 0);
      }
    }
    this.decor(v, grp, isW, hug, metal, matte, label, red, B, C, seed);
    this.street(v, grp, metal, matte, B, C, seed);
    // the night lamps
    this.lamps.forEach((L, i) => { const p = D.lamps[i]; if (p) { L.position.set(p[0] + 0.5, 0.5, p[1] + 0.5); L.intensity = 2.4; L.distance = 2.2; } else L.intensity = 0; });
    // the streetlight comes in low from the upper left (about 26 degrees up), the rim from the upper right
    const cx = GW / 2, cz = GH / 2, ext = Math.max(GW, GH) * 0.62 + 1.5;
    this.key.target.position.set(cx, 0, cz);
    this.key.position.set(cx - 0.62 * 30, 0.44 * 30, cz - 0.65 * 30);
    Object.assign(this.key.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: 70 });
    this.key.shadow.camera.updateProjectionMatrix();
    this.rim.target.position.set(cx, 0, cz); this.rim.position.set(cx + 18, 14, cz - 16);
    this.R.shadowMap.needsUpdate = true;
    this.inkZ = 0; this.shadowAt = '';
  }

  // The block outside (Dec 11): the street, the alley, the van. Cosmetic, seeded per floor; nothing out here is in play.
  street(v, grp, metal, matte, B, C, seed) {
    const { GW, GH, ENTRANCE } = v, [MX, MZ] = v.out || [16, 10];
    const r = rng(seed ^ 0x0a11e7);
    const em = (c, e, i = 1) => this.mat({ color: c, emissive: e, emissiveIntensity: i, roughness: 0.4 });
    const at = (x, y, z, ry = 0) => { const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.y = ry; grp.add(o); return o; };
    const vx = -2.25, vz = clamp(ENTRANCE.y + 0.5, 1.3, GH - 1.3);
    const sz0 = GH + 1.35, mid = (sz0 + 1.3 + GH + MZ) / 2;
    const L = { van: [vx, vz], lights: [], puddles: [] };
    for (let i = 0; i < 12; i++) {
      const side = i % 4, w = 0.6 + r() * 0.9, h = 0.3 + r() * 0.4;
      const p = side === 0 ? [-MX + 4.5 + r() * (MX - 6), -MZ + 3.8 + r() * (GH + MZ - 4)] : side === 1 ? [r() * GW, -MZ + 3.7 + r() * (MZ - 5)]
        : side === 2 ? [GW + 3.6 + r() * (MX - 10), r() * GH] : [-MX + r() * (GW + MX * 2), sz0 + 1.5 + r() * (MZ - 3)];
      L.puddles.push([p[0], p[1], w, h]);
    }
    // streetlights: never in front of the building's front wall (a tall thing there would stand over the floor)
    const poles = [[GW * 0.2, -1.7], [GW * 0.55, -1.7], [GW * 0.9, -1.7], [-1.7, GH * 0.12], [-1.7, GH * 0.88], [GW + 1.7, GH * 0.3], [GW + 1.7, GH * 0.75],
      [GW * 0.15, GH + MZ - 1.2], [GW * 0.5, GH + MZ - 1.2], [GW * 0.85, GH + MZ - 1.2]].filter(([x, z]) => !(Math.abs(x - vx) < 1.2 && Math.abs(z - vz) < 1.8));
    L.lights = poles.map(([x, z]) => [x, z]);
    // the ground
    const st = streetTexture(GW, GH, MX, MZ, seed, L); this.own.push(st);
    const ground = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(GW + MX * 2, GH + MZ * 2).rotateX(-Math.PI / 2)), this.mat({ map: st, roughness: 0.78, metalness: 0 }));
    ground.position.set(GW / 2, -0.004, GH / 2); ground.receiveShadow = true; grp.add(ground);
    const curb = matte('#8f8c9c', 0.8);
    for (const [x, z, w, d] of [[GW / 2, -1.1, GW + 2.3, 0.08], [GW / 2, GH + 1.1, GW + 2.3, 0.08], [-1.1, GH / 2, 0.08, GH + 2.3], [GW + 1.1, GH / 2, 0.08, GH + 2.3]]) {
      const m = new THREE.Mesh(this.geo(B(w, 0.06, d)), curb); m.position.set(x, 0.03, z); m.receiveShadow = true; grp.add(m);
    }
    // the brick row behind the back alley, the buildings either side, lit windows on the faces you can see
    const bricks = ['#6e3b33', '#5a3a4a', '#7a4a32', '#4e4560'];
    const glass = [em('#20263a', '#000000', 0), em('#ffd79a', '#ffb860', 1.15), em('#9fc4ff', '#5d86d8', 0.8)];
    const block = (x0, x1, z0, z1, h, i) => {
      const o = at((x0 + x1) / 2, 0, (z0 + z1) / 2);
      this.piece(o, B(x1 - x0, h, z1 - z0), matte(bricks[i % bricks.length], 0.92), 0, h / 2, 0);
      this.piece(o, B(x1 - x0 - 0.3, 0.06, z1 - z0 - 0.3), matte('#3a3644', 0.95), 0, h + 0.03, 0);   // the roof
      const n = Math.max(1, Math.floor((x1 - x0 - 0.4) / 0.9)), rows = Math.max(1, Math.floor((h - 0.25) / 0.42));
      for (let k = 0; k < n; k++) for (let j = 0; j < rows; j++) {   // windows on the front face
        const gm = glass[r() < 0.42 ? 1 : r() < 0.15 ? 2 : 0];
        const w = new THREE.Mesh(this.geo(B(0.42, 0.24, 0.02)), gm);
        w.position.set(-(x1 - x0) / 2 + 0.2 + (k + 0.5) * ((x1 - x0 - 0.4) / n), 0.3 + j * 0.42, (z1 - z0) / 2 + 0.012); o.add(w);
      }
      for (let k = 0; k < 2; k++) {   // rooftop units
        if (r() < 0.35) continue;
        this.piece(o, B(0.6, 0.22, 0.5), metal('#8a90a2'), (r() - 0.5) * (x1 - x0 - 1), h + 0.17, (r() - 0.5) * (z1 - z0 - 1));
      }
    };
    let bx = -MX, bi = 0;
    while (bx < GW + MX - 0.5) { const w = Math.min(GW + MX - bx, 5 + r() * 6); block(bx, bx + w, -MZ, -MZ + 3.2, 1.25 + r() * 0.55, bi++); bx += w; }
    block(-MX, -MX + 4, -MZ + 3.2, GH * 0.5, 1.4, bi++); block(-MX, -MX + 4, GH * 0.5, GH + 1.1, 1.2, bi++);
    block(GW + MX - 4, GW + MX, -MZ + 3.2, GH * 0.45, 1.3, bi++); block(GW + MX - 4, GW + MX, GH * 0.45, GH + 1.1, 1.5, bi++);
    // the streetlights
    const pole = metal('#3c4050'), head = em('#fff0c8', '#ffcf80', 2.2);
    for (const [x, z] of poles) {
      const o = at(x, 0, z);
      this.piece(o, C(0.045, 1.6, 10), pole, 0, 0.8, 0);
      this.piece(o, B(0.08, 0.05, 0.42), pole, 0, 1.58, 0.18);
      const h = new THREE.Mesh(this.geo(B(0.18, 0.06, 0.12)), head); h.position.set(0, 1.53, 0.36); o.add(h);
    }
    // dumpsters and trash bags
    const bin = (x, z, ry) => {
      const o = at(x, 0, z, ry);
      this.piece(o, B(1.05, 0.5, 0.58), matte('#2e7d4f', 0.6), 0, 0.27, 0);
      this.piece(o, B(1.08, 0.05, 0.6), matte('#1f5a37', 0.6), 0, 0.545, -0.02);
      for (const s of [-0.38, 0.38]) this.piece(o, C(0.06, 0.04, 10).rotateZ(Math.PI / 2), matte('#16161e', 0.5), s, 0.04, 0.2);
      for (let k = 0; k < 3; k++) this.piece(o, new THREE.SphereGeometry(0.14 + r() * 0.06, 10, 8), matte('#1c1c24', 0.35), 0.7 + r() * 0.3, 0.13, (r() - 0.5) * 0.5);
    };
    bin(GW * 0.36, -2.4, 0); bin(GW * 0.74, -2.6, 0.08); bin(-6.2, GH * 0.38, Math.PI / 2);
    // a car, along x or along z; returns its group
    const car = (x, z, alongZ, col, cop) => {
      const o = at(x, 0, z, alongZ ? Math.PI / 2 : 0);
      const body = matte(col, 0.35);
      this.piece(o, B(1.5, 0.26, 0.74), body, 0, 0.24, 0);
      this.piece(o, B(0.8, 0.22, 0.66), cop ? matte('#f2eee4', 0.35) : body, -0.05, 0.48, 0);
      const win = new THREE.Mesh(this.geo(B(0.02, 0.16, 0.56)), glass[0]); win.position.set(0.355, 0.48, 0); o.add(win);
      for (const [wx, wz] of [[-0.5, -0.37], [0.5, -0.37], [-0.5, 0.37], [0.5, 0.37]]) {
        const w = new THREE.Mesh(this.geo(C(0.14, 0.1, 14).rotateX(Math.PI / 2)), matte('#121218', 0.5)); w.position.set(wx, 0.14, wz); o.add(w);
      }
      const hl = em('#fff8ec', '#fff0c8', 0.6), tl = em('#e8433a', '#c01818', 0.8);
      for (const s of [-0.25, 0.25]) {
        const a = new THREE.Mesh(this.geo(B(0.02, 0.06, 0.14)), hl); a.position.set(0.755, 0.28, s); o.add(a);
        const b = new THREE.Mesh(this.geo(B(0.02, 0.06, 0.14)), tl); b.position.set(-0.755, 0.28, s); o.add(b);
      }
      if (cop) {
        const red = em('#ff3030', '#ff2020', 0.2), blue = em('#3a70ff', '#2a5cff', 0.2);
        const a = new THREE.Mesh(this.geo(B(0.16, 0.07, 0.24)), red); a.position.set(-0.05, 0.625, -0.13); o.add(a);
        const b = new THREE.Mesh(this.geo(B(0.16, 0.07, 0.24)), blue); b.position.set(-0.05, 0.625, 0.13); o.add(b);
        this.piece(o, B(0.02, 0.1, 0.5), matte('#f2eee4', 0.4), 0.2, 0.24, 0.371);   // a door panel, white on black
        this.cop = { red, blue };
      }
      return o;
    };
    const colors = ['#c23b3b', '#e8d8b0', '#3b6fc2', '#7a7f8e', '#d48a2a', '#3a3a44', '#5f8f5a'];
    for (let x = -MX + 5.2; x < GW + MX - 5; x += 2.1) {   // parked along the front street (none in the crosswalk)
      if (x > -2.8 && x < 0.9) continue;
      if (r() < 0.55) car(x + (r() - 0.5) * 0.3, sz0 + 0.55, false, colors[Math.floor(r() * colors.length)]);
    }
    car(GW * 0.62, mid + 0.75, false, '#16161e', true);   // a cruiser, parked in the far lane
    for (const cx of [GW + 2.4, GW + MX - 5]) for (let zz = 0.6; zz < GH; zz += 1.2) if (r() < 0.42) car(cx, zz, true, colors[Math.floor(r() * colors.length)]);
    // the getaway van, idling in the alley by the door you came in, side door slid open, headlights on
    {
      const o = at(vx, 0, vz), teal = matte('#2f6d6a', 0.45), dark = matte('#16161e', 0.5);
      this.piece(o, B(1.0, 0.7, 1.55), teal, 0, 0.5, -0.28);
      this.piece(o, B(1.0, 0.5, 0.56), teal, 0, 0.4, 0.77);
      this.piece(o, B(1.02, 0.04, 1.4), matte('#fff8ec', 0.5), 0, 0.87, -0.28);   // a cream roof stripe
      for (const s of [-0.38, 0.38]) this.piece(o, B(0.04, 0.05, 1.2), metal('#9aa2b4'), s, 0.92, -0.3);   // the roof rack
      this.piece(o, B(0.9, 0.025, 0.04), metal('#9aa2b4'), 0, 0.93, -0.75);
      this.piece(o, B(0.9, 0.025, 0.04), metal('#9aa2b4'), 0, 0.93, 0.15);
      const ws = new THREE.Mesh(this.geo(B(0.86, 0.2, 0.02)), glass[2]); ws.position.set(0, 0.74, 0.5); o.add(ws);   // the windshield
      this.piece(o, B(0.5, 0.14, 0.02), dark, 0, 0.32, 1.05);   // the grille
      const hl = em('#fff8ec', '#fff4d6', 2.4);
      for (const s of [-0.34, 0.34]) { const h = new THREE.Mesh(this.geo(B(0.16, 0.08, 0.02)), hl); h.position.set(s, 0.36, 1.055); o.add(h); }
      for (const [wx, wz] of [[-0.48, -0.75], [0.48, -0.75], [-0.48, 0.66], [0.48, 0.66]]) {
        const w = new THREE.Mesh(this.geo(C(0.17, 0.12, 14).rotateZ(Math.PI / 2)), matte('#121218', 0.5)); w.position.set(wx, 0.17, wz); o.add(w);
      }
      this.piece(o, B(0.05, 0.56, 0.62), teal, 0.54, 0.47, -0.6);   // the side door, slid back
      const inside = new THREE.Mesh(this.geo(B(0.02, 0.5, 0.56)), em('#5a3a20', '#ffb860', 0.9)); inside.position.set(0.505, 0.45, 0.0); o.add(inside);
      // cones out by the van
      for (const [cx, cz] of [[-1.1, 1.55], [-0.3, 1.75]]) {
        this.piece(o, new THREE.ConeGeometry(0.08, 0.26, 12), matte('#ff7a1a', 0.5), cx, 0.15, cz);
        this.piece(o, B(0.2, 0.025, 0.2), matte('#ff7a1a', 0.5), cx, 0.013, cz);
      }
    }
    // a hydrant on the corner
    { const o = at(-0.62, 0, GH + 0.62); this.piece(o, C(0.07, 0.24, 12), matte('#e8433a', 0.5), 0, 0.12, 0); this.piece(o, new THREE.SphereGeometry(0.075, 12, 8), matte('#e8433a', 0.5), 0, 0.25, 0); }
  }

  // The room's detail: things on the walls, things on the floor, cameras and the sirens. Cosmetic, seeded per floor.
  decor(v, grp, isW, hug, metal, matte, label, red, B, C, seed) {
    const { g, GW, GH, D, EXITS, ENTRANCE } = v;
    const r = rng(seed ^ 0x7a11);
    const em = (c, e, i = 1) => this.mat({ color: c, emissive: e, emissiveIntensity: i, roughness: 0.4 });
    const nearDoor = (x, y) => EXITS.some((e) => Math.abs(e.x - x) + Math.abs(e.y - y) <= 1) || (Math.abs(ENTRANCE.x - x) + Math.abs(ENTRANCE.y - y) <= 1);
    const busy = new Set(D.props.map((p) => p.x + ',' + p.y).concat(D.lamps.map(([x, y]) => x + ',' + y)));
    const items = new Set(((v.sim && v.sim.items) || []).map((it) => it.x + ',' + it.y));
    // wall faces that look at the viewer (the +z side of an east-west wall with an aisle in front of it)
    const faces = [];
    for (let y = 0; y < GH - 1; y++) for (let x = 1; x < GW - 1; x++) {
      if (!isW(x, y) || isW(x, y + 1) || nearDoor(x, y + 1)) continue;
      if (!isW(x - 1, y) && !isW(x + 1, y)) continue;   // a lone post
      faces.push([x, y]);
    }
    const pick = (list) => list.splice(Math.floor(r() * list.length), 1)[0];
    const zf = (y) => y + 0.5 + WALL_T / 2;   // the front face of the wall in row y
    const cork = matte('#a77b4c', 0.9), paperY = matte('#ffe680', 0.7), paperP = matte('#ffb3c7', 0.7), ext = matte('#d8262d', 0.35);
    const kinds = ['board', 'extinguisher', 'clock', 'sign', 'board', 'extinguisher', 'sign', 'clock'];
    const nWall = Math.min(faces.length, Math.round(GW * GH / 26));
    for (let i = 0; i < nWall && faces.length; i++) {
      const [x, y] = pick(faces), k = kinds[i % kinds.length], X = x + 0.5, Zf = zf(y);
      const o = new THREE.Group(); o.position.set(X + (r() - 0.5) * 0.3, 0, Zf); grp.add(o);
      if (k === 'board') {   // a cork notice board with forms pinned up
        this.piece(o, B(0.36, 0.22, 0.02), cork, 0, 0.36, 0.012);
        [[label, -0.1, 0.38], [paperY, 0.02, 0.4], [paperP, 0.11, 0.34], [label, -0.04, 0.31]].forEach(([m, px, py]) => {
          const p = new THREE.Mesh(this.geo(B(0.075, 0.09, 0.004)), m); p.position.set(px, py, 0.025); p.rotation.z = (r() - 0.5) * 0.3; o.add(p);
          const pin = new THREE.Mesh(this.geo(new THREE.SphereGeometry(0.008, 6, 4)), red); pin.position.set(px, py + 0.035, 0.03); o.add(pin);
        });
      } else if (k === 'extinguisher') {   // a fire extinguisher on its bracket, with its sign above
        this.piece(o, C(0.04, 0.17), ext, 0, 0.17, 0.05);
        this.piece(o, C(0.02, 0.04, 10), matte('#1a1a22', 0.4), 0, 0.275, 0.05);
        const hose = new THREE.Mesh(this.geo(B(0.012, 0.12, 0.012)), matte('#1a1a22', 0.5)); hose.position.set(0.035, 0.22, 0.08); hose.rotation.z = 0.3; o.add(hose);
        const sg = new THREE.Mesh(this.geo(B(0.1, 0.06, 0.004)), ext); sg.position.set(0, 0.42, 0.004); o.add(sg);
        const sf = new THREE.Mesh(this.geo(B(0.05, 0.03, 0.004)), label); sf.position.set(0, 0.42, 0.007); o.add(sf);
      } else if (k === 'clock') {   // a wall clock, stopped at the hour of the break-in
        const face = this.piece(o, C(0.075, 0.02, 24).rotateX(Math.PI / 2), matte('#f4f0e4', 0.4), 0, 0.4, 0.012);
        const rim = new THREE.Mesh(this.geo(new THREE.TorusGeometry(0.075, 0.009, 6, 24)), matte('#2a2a33', 0.4)); rim.position.set(0, 0.4, 0.02); o.add(rim);
        const hh = new THREE.Mesh(this.geo(B(0.008, 0.04, 0.004)), matte('#16131c', 0.5)); hh.position.set(0.012, 0.415, 0.024); hh.rotation.z = -0.9; o.add(hh);
        const mh = new THREE.Mesh(this.geo(B(0.006, 0.06, 0.004)), matte('#16131c', 0.5)); mh.position.set(-0.004, 0.428, 0.026); mh.rotation.z = 0.15; o.add(mh);
        void face;
      } else {   // EVIDENCE: a navy sign with a tape stripe
        this.piece(o, B(0.34, 0.08, 0.012), matte('#1d3466', 0.55), 0, 0.44, 0.008);
        const st = new THREE.Mesh(this.geo(B(0.3, 0.014, 0.004)), em('#ffd23f', '#3a2a00')); st.position.set(0, 0.425, 0.016); o.add(st);
        const tx = new THREE.Mesh(this.geo(B(0.22, 0.02, 0.004)), label); tx.position.set(0, 0.452, 0.016); o.add(tx);
      }
    }
    // the floor: evidence bags, trash cans, wet-floor signs, a water cooler, all backed against the walls
    const free = [];
    for (let y = 1; y < GH - 1; y++) for (let x = 1; x < GW - 1; x++) if (!isW(x, y) && !nearDoor(x, y) && !busy.has(x + ',' + y) && !items.has(x + ',' + y)) free.push([x, y]);
    const fk = ['bags', 'trash', 'wet', 'cooler', 'bags', 'trash', 'bags', 'wet'];
    const nFloor = Math.min(free.length, Math.round(GW * GH / 30));
    const bagM = matte('#e9edf2', 0.35), steelD = metal('#4a5062'), yel = matte('#ffd23f', 0.5), blue = this.mat({ color: '#4aa8ff', roughness: 0.15, metalness: 0, transparent: true, opacity: 0.85 });
    for (let i = 0; i < nFloor && free.length; i++) {
      const [x, y] = pick(free), k = fk[i % fk.length];
      busy.add(x + ',' + y);
      const o = hug(x, y, k === 'cooler' ? 0.26 : 0.22, r());
      if (k === 'bags') {   // evidence bags, sealed with red tape
        for (let j = 0; j < 3; j++) {
          const bx = (j - 1) * 0.09, b = this.piece(o, B(0.08, 0.025, 0.12), bagM, bx, 0.0125 + (j === 1 ? 0.025 : 0), (j - 1) * 0.02);
          b.rotation.y = (r() - 0.5) * 0.8;
          const tp = new THREE.Mesh(this.geo(B(0.082, 0.004, 0.02)), red); tp.position.set(0, 0.014, 0.03); b.add(tp);
        }
      } else if (k === 'trash') {   // a trash can with a crumpled form on top
        this.piece(o, new THREE.CylinderGeometry(0.075, 0.06, 0.2, 14), steelD, 0, 0.1, 0);
        const cr = new THREE.Mesh(this.geo(new THREE.IcosahedronGeometry(0.035, 0)), label); cr.position.set(0.01, 0.205, 0); o.add(cr);
      } else if (k === 'wet') {   // a yellow wet-floor sign
        const a = this.piece(o, B(0.16, 0.26, 0.012), yel, 0, 0.125, 0.04); a.rotation.x = -0.2;
        const b = this.piece(o, B(0.16, 0.26, 0.012), yel, 0, 0.125, -0.04); b.rotation.x = 0.2;
        const ic = new THREE.Mesh(this.geo(B(0.06, 0.06, 0.004)), matte('#16131c', 0.6)); ic.position.set(0, 0.13, 0.008); a.add(ic);
      } else {   // a water cooler
        this.piece(o, B(0.18, 0.3, 0.18), matte('#e6e8ee', 0.5), 0, 0.15, 0);
        this.piece(o, C(0.07, 0.15, 16), blue, 0, 0.375, 0);
        const tap = new THREE.Mesh(this.geo(B(0.03, 0.02, 0.02)), matte('#2f5bb7', 0.4)); tap.position.set(0, 0.22, 0.1); o.add(tap);
      }
    }
    // loose forms on the floor, kicked about
    for (let i = 0; i < Math.round(GW * GH / 18) && free.length; i++) {
      const [x, y] = free[Math.floor(r() * free.length)];
      const p = new THREE.Mesh(this.geo(B(0.09, 0.003, 0.12)), r() < 0.7 ? label : paperY);
      p.position.set(x + 0.5 + (r() - 0.5) * 0.9, 0.003, y + 0.5 + (r() - 0.5) * 0.9); p.rotation.y = r() * Math.PI; p.receiveShadow = true; grp.add(p);
    }
    // the security cameras, on the wall caps, panning, with a red light that blinks
    const tops = [];
    for (let y = 1; y < GH - 1; y++) for (let x = 1; x < GW - 1; x++) if (isW(x, y) && !isW(x, y + 1) && (isW(x - 1, y) || isW(x + 1, y))) tops.push([x, y]);
    this.cams = [];
    for (let i = 0; i < Math.min(3, tops.length); i++) {
      const [x, y] = pick(tops);
      const base = new THREE.Group(); base.position.set(x + 0.5, WALL_H + CAP, y + 0.5); grp.add(base);
      this.piece(base, C(0.012, 0.08, 8), metal('#8a94a8'), 0, 0.04, 0);
      const head = new THREE.Group(); head.position.set(0, 0.085, 0); base.add(head);
      this.piece(head, B(0.07, 0.06, 0.13), metal('#d6dbe6'), 0, 0, 0.04);
      this.piece(head, C(0.025, 0.03, 12).rotateX(Math.PI / 2), matte('#16131c', 0.3), 0, 0, 0.115);
      const led = new THREE.Mesh(this.geo(new THREE.SphereGeometry(0.01, 8, 6)), em('#ff3a3a', '#ff2020', 2)); led.position.set(0.024, 0.022, 0.1); head.add(led);
      this.cams.push({ head, led, ph: r() * 6 });
    }
    // the sirens: red beacons on the wall caps, one in each third of the floor, dark until a guard has you
    const posts = [];
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (isW(x, y) && (y === 0 || y === GH - 1 || (x % 2 === 0 && y % 2 === 0))) posts.push([x, y]);
    this.sirens.forEach((S, i) => {
      const want = (i + 0.5) / this.sirens.length * GW, row = i % 2 ? GH * 0.7 : GH * 0.3;
      let best = null, bd = 1e9;
      for (const [x, y] of posts) { const d = (x - want) ** 2 + (y - row) ** 2 * 1.4; if (d < bd) { bd = d; best = [x, y]; } }
      if (!best) { S.L.intensity = 0; S.on = false; return; }
      const [x, y] = best, X = x + 0.5, Y = WALL_H + CAP, Zc = y + 0.5;
      const o = new THREE.Group(); o.position.set(X, Y, Zc); grp.add(o);
      this.piece(o, C(0.06, 0.03, 16), matte('#1a1a22', 0.4), 0, 0.015, 0);
      const domeM = em('#ff3a3a', '#ff1a1a', 0.15); domeM.transparent = true; domeM.opacity = 0.92;
      const dome = this.piece(o, new THREE.SphereGeometry(0.05, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), domeM, 0, 0.03, 0);
      const ref = new THREE.Mesh(this.geo(B(0.012, 0.035, 0.04)), metal('#f0f0f0')); ref.position.set(0, 0.05, 0); o.add(ref);
      S.dome = domeM; S.ref = ref; S.pos = [X, Y + 0.05, Zc]; S.on = true; void dome;
      S.L.position.set(X, Y + 0.06, Zc);
      o.traverse((m) => { if (m.isMesh) m.castShadow = false; });   // the beacon sits round its own light
    });
  }

  draw(v) {
    if (this.dead) return false;
    if (this.shaderBad) {   // no torch shadows, then the flat plan
      if (this.cut) { this.kill(); return false; }
      this.cut = true; this.shaderBad = 0;
      for (const L of this.spots) L.castShadow = false;
      this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
    }
    try {
      const { W, H, Z, ox, oy, GW, GH, sim } = v;
      const t0 = performance.now();
      const size = W + 'x' + H;
      if (size !== this.size) { this.size = size; this.R.setPixelRatio(this.pr); this.R.setSize(W, H, false); }
      if (v.key !== this.key0) { this.key0 = v.key; this.build(v); }
      // the ink stays about a pixel and a half wide at either zoom
      if (this.inkZ !== Z) {
        this.inkZ = Z; const w = clamp(1.5 / Z, 0.012, 0.07);
        const sc = (a) => 1 + 2 * Math.min(w, a * 0.16) / Math.max(a, 1e-3);
        for (const { hull, s } of this.hulls) hull.scale.set(sc(s.x), sc(s.y), sc(s.z));
        for (const { hull, s } of this.figHulls) hull.scale.set(sc(s.x), sc(s.y), sc(s.z));
        if (this.wallInkMesh) { this.grp.remove(this.wallInkMesh); this.wallInkMesh.geometry.dispose(); }
        this.wallInkMesh = new THREE.Mesh(wallInk(this.runs, w), this.ink); this.grp.add(this.wallInkMesh);
      }
      // the key light's shadow box follows what's on screen, so the shadows stay sharp up close
      {
        const [bx, by, bw, bh] = v.board;
        const [MX, MZ] = v.out || [16, 10];
        const cx = clamp((bx + bw / 2 - ox) / Z, -MX, GW + MX), cz = clamp((by + bh / 2 - oy) / Z, -MZ, GH + MZ);
        const ext = Math.min(Math.max(GW, GH) * 0.62 + 6, Math.max(bw, bh) / Z * 0.62 + 2);
        const at = `${Math.round(cx * 2)},${Math.round(cz * 2)},${Math.round(ext * 2)}`;
        if (at !== this.shadowAt) {
          this.shadowAt = at;
          this.key.target.position.set(cx, 0, cz); this.key.position.set(cx - 0.62 * 30, 0.44 * 30, cz - 0.65 * 30);
          Object.assign(this.key.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext });
          this.key.shadow.camera.updateProjectionMatrix();
          this.R.shadowMap.needsUpdate = true;
        }
      }
      // the sirens: up and spinning while any guard has you, winding down after
      const hunted = (sim.guards || []).some((gd) => gd.chase > 0 && !gd.out) || sim.alarm > 0;
      const dts = this.lastT ? clamp((v.t - this.lastT) / 1000, 0, 0.1) : 0;
      this.siren = clamp(this.siren + (hunted ? 3 : -0.8) * dts, 0, 1);
      const sv = this.siren;
      this.sirens.forEach((S, i) => {
        if (!S.on) { S.L.intensity = 0; return; }
        S.ph += dts * (2 + 7 * sv);
        const a = S.ph + i * 2.1, [X, Y, Zc] = S.pos;
        S.L.intensity = 16 * sv;
        S.L.target.position.set(X + Math.cos(a) * 3, 0, Zc + Math.sin(a) * 3);
        if (S.ref) S.ref.rotation.y = -a;
        S.dome.emissiveIntensity = 0.15 + sv * (1.6 + 0.9 * Math.max(0, Math.sin(a * 2)));
      });
      if (this.cop) {   // the cruiser's light bar: red and blue in turn while you're hunted
        const f = Math.floor(v.t / 140) % 2;
        this.cop.red.emissiveIntensity = 0.2 + sv * (f ? 3.2 : 0.3); this.cop.blue.emissiveIntensity = 0.2 + sv * (f ? 0.3 : 3.2);
      }
      if (this.hemi) this.hemi.groundColor.setRGB(0.16 + sv * 0.22, 0.13, 0.25 - sv * 0.08);
      // the cameras pan; their lights blink
      for (const c of this.cams) {
        c.head.rotation.y = Math.sin(v.t / 2200 + c.ph) * 0.7;
        c.led.material.emissiveIntensity = (Math.floor(v.t / 600 + c.ph) % 2) ? 2.2 : 0.2;
      }
      // the doors, as the plan paints them: cream with a question, green for the way out once the plan is read, dark on the rest
      let exitAt = null;
      this.doors.forEach((m, i) => {
        const lit = sim.planFound && i === sim.trueExit, no = sim.planFound && !lit;
        m.color.set(lit ? '#5be38a' : no ? '#4a3a5e' : '#fff8ec');
        m.emissive.set(lit ? '#1f7a43' : '#000000');
        if (lit) exitAt = v.EXITS[i];
      });
      if (exitAt) { this.exitLight.position.set(exitAt.x + 0.5, 0.5, exitAt.y + 0.5); this.exitLight.intensity = 2.2 + 0.8 * Math.sin(v.t / 160); }
      else this.exitLight.intensity = 0;
      // the torches
      const gs = sim.guards || [];
      this.spots.forEach((L, i) => {
        const gd = gs[i];
        if (!gd || gd.out || gd.stun > 0) { L.intensity = 0; if (L.shadow.map) L.shadow.autoUpdate = false; return; }   // never before its map exists
        L.shadow.autoUpdate = true;
        const [dx, dy] = v.DIRS[gd.dir] || [1, 0];
        L.color.set(gd.chase > 0 ? '#ff5a5a' : '#ffd23f'); L.intensity = gd.chase > 0 ? 11 : 8;
        L.position.set(gd.x + dx * 0.3, 0.4, gd.y + dy * 0.3); L.target.position.set(gd.x + dx * 3, 0, gd.y + dy * 3);
      });
      // the people
      const dt = this.lastT ? clamp((v.t - this.lastT) / 1000, 0, 0.1) : 0; this.lastT = v.t;
      const pl = v.people;
      if (pl) {
        const wearing = pl.thief.disguise, me = wearing ? this.disguise : this.thief, other = wearing ? this.thief : this.disguise;
        other.root.visible = false;
        this.pose(me, pl.thief.x, pl.thief.y, pl.thief.dir, pl.thief.moving, dt, { carrying: pl.thief.carrying });
        this.guards.forEach((G, i) => {
          const gd = pl.guards[i];
          if (!gd || gd.out) { G.root.visible = false; return; }
          this.pose(G, gd.x, gd.y, gd.dir, gd.moving, dt, { chasing: gd.chasing, stunned: gd.stunned });
        });
      }
      // the plan's own projection: x across, z down, y up the screen; nearer (further south, higher) wins the depth test
      const OZ = (v.out || [16, 10])[1], smin = -OZ - 2, R = GH + OZ * 2 + 8, k = 2 / R;   // deep enough for the street outside
      this.M.set(
        2 * Z / W, 0, 0, 2 * ox / W - 1,
        0, 2 * Z / H, -2 * Z / H, 1 - 2 * oy / H,
        0, -k, -k, 1 + smin * k,
        0, 0, 0, 1);
      this.cam.projectionMatrix.copy(this.M).multiply(this.cam.matrixWorld);
      this.cam.projectionMatrixInverse.copy(this.cam.projectionMatrix).invert();
      // only the plan's board is drawn
      const [bx, by, bw, bh] = v.board;
      this.R.setScissorTest(true);
      this.R.setScissor(bx, H - by - bh, bw, bh); this.R.setViewport(0, 0, W, H);
      this.R.clear();
      this.R.render(this.scene, this.cam);
      // a phone that struggles: fewer pixels first
      const ms = performance.now() - t0;
      this.slow = ms > 18 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
      if (this.slow > 40 && this.pr > 1.3) { this.pr = Math.max(1.3, this.pr - 0.3);   // never so few that the people go soft
        this.size = ''; this.slow = 0; }
      else if (this.slow > 40 && !this.lean) {   // then smaller shadow maps for the lights that move, with the people out of them
        this.lean = true; this.slow = 0;
        for (const P of [this.thief, this.disguise, ...this.guards]) P.root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
        for (const L of this.spots) {
          const n = 256; L.shadow.mapSize.set(n, n);
          if (L.shadow.map) { L.shadow.map.dispose(); L.shadow.map = null; }
          L.shadow.needsUpdate = true;
        }
      }
      return true;
    } catch (e) {
      console.warn('floor3d', e);
      this.kill();
      return false;
    }
  }
}

export function attach(opts) {
  try { return new Floor3D(opts); } catch (e) { console.warn('floor3d off', e); return null; }
}
