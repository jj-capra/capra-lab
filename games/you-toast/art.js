// You Toast: the 2D side of the screen (the world itself is 3D, in scene.js): the lab's colors and lettering, the comic
// kit the HUD is drawn with, words and numbers baked once onto canvases, the crumb and spark colors.

export const INK = '#120E18', CREAM = '#FFF8EC', SHADOW = '#05030A', TAPE = '#FFD23F', TAPE_HI = '#FFE680', PINK = '#FF5FA2',
  CYAN = '#29D3F0', GREEN = '#5BE38A', ALARM = '#FF5A5A', ORANGE = '#FF8A3D', MUTE = '#7A6A8A';
export const DISPLAY = 'Bangers, Impact, "Arial Narrow Bold", sans-serif', BODY = 'Inter, system-ui, -apple-system, sans-serif';
export const font = (w, px) => `${w} ${px}px ${BODY}`, big = (px) => `${px}px ${DISPLAY}`;

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
/* ======================================================================= toast colors (for crumbs) */
// Five shades, darker as the show goes on, plus the golden slice.
export const SHADES = [
  { name: 'golden', crust: '#B5702E', inner: '#F2C46D', mid: '#FADB8F', pore: 'rgba(150,90,30,.35)' },
  { name: 'toasted', crust: '#8A4A1C', inner: '#D99540', mid: '#EDB25E', pore: 'rgba(110,55,15,.4)' },
  { name: 'crispy', crust: '#5C2F12', inner: '#B86A2A', mid: '#D08A3C', pore: 'rgba(70,30,8,.45)' },
  { name: 'burnt', crust: '#24160D', inner: '#553524', mid: '#6E4A32', pore: 'rgba(15,8,4,.5)' },
  { name: 'gold', crust: '#B87800', inner: '#FFD23F', mid: '#FFF1A8', pore: 'rgba(200,120,0,.35)' },
];
/* ======================================================================= light: glows and sparks */
export function bakeGlow(inner, outer) {
  const n = 96, c = mk(n, n), g = c.getContext('2d'), gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  gr.addColorStop(0, inner); gr.addColorStop(0.35, outer); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, n, n); return c;
}
export const SPARK_COLORS = { gold: '#FFD23F', orange: '#FF8A3D', red: '#FF4A2A', white: '#FFFFFF', pink: '#FF5FA2', cyan: '#29D3F0', green: '#5BE38A', brown: '#E0A050' };
/* ======================================================================= the lab's comic kit, for a 2D context */
export function rrect(g, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
export function comicBox(g, x, y, w, h, fill, o = {}) {
  const r = o.r ?? 12, sh = o.shadow ?? 4;
  if (sh) { g.fillStyle = SHADOW; rrect(g, x + sh, y + sh + 1, w, h, r); g.fill(); }
  if (fill) { g.fillStyle = fill; rrect(g, x, y, w, h, r); g.fill(); }
  g.strokeStyle = INK; g.lineWidth = o.line ?? 3; rrect(g, x, y, w, h, r); g.stroke();
}
export function burstPath(g, x, y, r, spikes = 12, rot = 0, ry = r) {
  g.beginPath();
  for (let i = 0; i < spikes * 2; i++) { const a = rot + (i / (spikes * 2)) * Math.PI * 2, f = i % 2 ? 0.74 : 1; g.lineTo(x + Math.cos(a) * r * f, y + Math.sin(a) * ry * f); }
  g.closePath();
}
// a word baked onto its own canvas: Bangers, ink outline, an optional starburst behind and the pink and cyan edge
export function bakeWord(text, size, o = {}) {
  const t = mk(4, 4).getContext('2d'); t.font = big(size); const tw = t.measureText(text).width;
  const bw = o.burst ? tw + size * 2.2 : tw + size * (o.glow ? 1.8 : 0.9), bh = o.burst ? size * 2.3 : size * (o.glow ? 2.2 : 1.5);
  const c = mk(bw + 8, bh + 8), g = c.getContext('2d'), cx = c.width / 2, cy = c.height / 2;
  g.lineJoin = 'round';
  if (o.burst) {
    g.fillStyle = SHADOW; burstPath(g, cx + 3, cy + 4, tw / 2 + size * 0.95, 16, 0.2, size * 1.02); g.fill();
    burstPath(g, cx, cy, tw / 2 + size * 0.95, 16, 0.2, size * 1.02); g.fillStyle = o.burst; g.fill(); g.strokeStyle = INK; g.lineWidth = Math.max(2.5, size * 0.09); g.stroke();
  }
  g.font = big(size); g.textAlign = 'center'; g.textBaseline = 'middle';
  const y = cy + size * 0.06;
  if (o.glow) { g.save(); g.shadowColor = o.glow; g.shadowBlur = size * 0.45; g.fillStyle = o.glow; g.fillText(text, cx, y); g.fillText(text, cx, y); g.restore(); }
  if (!o.burst && !o.plain) { g.strokeStyle = INK; g.lineWidth = Math.max(3, size * 0.2); g.strokeText(text, cx, y); }
  if (o.chroma) { const d = Math.max(1.5, size * 0.06); g.fillStyle = PINK; g.fillText(text, cx + d, y); g.fillStyle = CYAN; g.fillText(text, cx - d, y); }
  g.fillStyle = o.color || (o.burst ? INK : CREAM); g.fillText(text, cx, y);
  return c;
}
