// Sketchy (Capra Lab, Nov 29 2026): the shared screen and the phones, one page.
// The screen hosts (lobby, the clock, the reveal, the scores); a phone joins, draws its one word or guesses.
// Two players play head to head (Dec 31 2026): the host at the screen guesses, the two take turns drawing two words.
// The server (server/api.js) keeps the saying; this page only ever gets what its seat may see.
import { DECKS, COLORS, WIDTHS, MIN_PLAYERS, GUESS_MAX, DUEL } from './shared/rules.mjs';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};
const labName = () => { try { const p = JSON.parse(localStorage.getItem('capra-lab.profile') || 'null'); return p && p.name ? p.name : ''; } catch { return ''; } };
const deckOf = (id) => DECKS.find((d) => d.id === id) || DECKS[0];
const TINTS = ['#FFD23F', '#FF5FA2', '#29D3F0', '#5BE38A', '#FF9A3D', '#B48CFF', '#7FE0D2', '#FF7A6B', '#C9F25B', '#8FB4FF', '#FFC2E0', '#F5D7A8'];
const tintOf = (v, pid) => TINTS[Math.max(0, v.players.findIndex((p) => p.pid === pid)) % TINTS.length];

async function api(path, body = {}) {
  const r = await fetch('/sketchy/api' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({ error: 'No connection. Trying again…' }));
  if (!r.ok) { const e = new Error(d.error || 'Something went wrong.'); e.status = r.status; throw e; }
  return d;
}

/* ======================================================================= screens */
const SCREENS = ['home', 'host', 'join', 'screen', 'phone'];
const show = (id) => { for (const s of SCREENS) $(s).hidden = s !== id; window.scrollTo(0, 0); };
let role = null, code = null, seat = null, view = null, offset = 0, timer = null, lastSig = '', busy = false;
const serverNow = () => Date.now() + offset;
const seatKey = (c) => `sketchy.seat.${c}`;

function begin(r, c, s) {
  role = r; code = c; seat = s; lastSig = '';
  store.set(seatKey(c), { role: r, seat: s });
  history.replaceState(null, '', `${location.pathname}?room=${c}${r === 'screen' ? '&screen' : ''}`);
  show(r === 'screen' ? 'screen' : 'phone');
  poll();
}
function stop() { clearTimeout(timer); timer = null; role = null; }
async function poll() {
  clearTimeout(timer);
  if (!role) return;
  try {
    const v = await api(`/rooms/${code}`, { seat });
    accept(v);
  } catch (e) {
    if (e.status === 404 || e.status === 403) { stop(); store.set(seatKey(code), null); show('home'); alert404(e.message); return; }
  }
  timer = setTimeout(poll, view && (view.phase === 'draw' || view.phase === 'reveal') ? 1300 : 1800);
}
function alert404(msg) { const n = document.createElement('p'); n.className = 'err'; n.textContent = msg; $('home').querySelector('.col:last-child').appendChild(n); setTimeout(() => n.remove(), 6000); }
function accept(v) {
  view = v; offset = v.now - Date.now();
  if (role === 'screen') renderScreen(v); else renderPhone(v);
}
async function act(path, body = {}) {
  if (busy) return; busy = true;
  try { accept(await api(`/rooms/${code}/${path}`, { seat, ...body })); } catch (e) { flash(e.message); } finally { busy = false; }
}
function flash(msg) {
  const host = role === 'screen' ? $('scr') : $('ph');
  let n = host.querySelector('.err.flash'); if (!n) { n = document.createElement('p'); n.className = 'err flash'; host.prepend(n); }
  n.textContent = msg; clearTimeout(flash.t); flash.t = setTimeout(() => n.remove(), 4000);
}

/* ======================================================================= drawing: strokes in a 1000 square */
function drawStrokes(ctx, strokes, px, upto = Infinity) {
  const k = px / 1000; let left = upto;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const s of strokes || []) {
    if (left <= 0) break;
    const n = Math.min(s.p.length / 2, left); left -= n;
    ctx.strokeStyle = COLORS[s.c] || COLORS[0]; ctx.lineWidth = Math.max(1, WIDTHS[s.w] * k);
    ctx.beginPath(); ctx.moveTo(s.p[0] * k, s.p[1] * k);
    if (n === 1) ctx.lineTo(s.p[0] * k + 0.1, s.p[1] * k + 0.1);
    for (let i = 1; i < n; i++) ctx.lineTo(s.p[i * 2] * k, s.p[i * 2 + 1] * k);
    ctx.stroke();
  }
}
const pointsOf = (strokes) => (strokes || []).reduce((n, s) => n + s.p.length / 2, 0);
function sizeCanvas(cv) {
  const r = cv.getBoundingClientRect(), dpr = Math.min(2.5, window.devicePixelRatio || 1);
  cv.width = Math.max(2, Math.round(r.width * dpr)); cv.height = Math.max(2, Math.round(r.height * dpr));
  const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, px: r.width };
}
function paintPic(cv, strokes, upto) {
  const { ctx, px } = sizeCanvas(cv);
  ctx.fillStyle = '#FFFDF7'; ctx.fillRect(0, 0, px, px);
  if (!strokes) { ctx.fillStyle = '#B9AFA0'; ctx.font = `800 ${Math.round(px * 0.09)}px Inter, sans-serif`; ctx.textAlign = 'center'; ctx.fillText('no drawing 🤷', px / 2, px / 2); return; }
  drawStrokes(ctx, strokes, px, upto);
}

// the phone's pad
class Pad {
  constructor(cv) {
    this.cv = cv; this.strokes = []; this.c = 0; this.w = 1; this.cur = null; this.total = 0;
    const at = (e) => { const r = cv.getBoundingClientRect(); return [Math.round(((e.clientX - r.left) / r.width) * 1000), Math.round(((e.clientY - r.top) / r.height) * 1000)]; };
    cv.addEventListener('pointerdown', (e) => { e.preventDefault(); cv.setPointerCapture(e.pointerId); const p = at(e); this.cur = { c: this.c, w: this.w, p }; this.strokes.push(this.cur); this.total++; this.paint(); });
    cv.addEventListener('pointermove', (e) => {
      if (!this.cur || this.total > 11500) return;
      for (const ev of e.getCoalescedEvents ? e.getCoalescedEvents() : [e]) {
        const p = at(ev), q = this.cur.p, dx = p[0] - q[q.length - 2], dy = p[1] - q[q.length - 1];
        if (dx * dx + dy * dy > 16) { q.push(p[0], p[1]); this.total++; }
      }
      this.paint();
    });
    const up = () => { this.cur = null; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    new ResizeObserver(() => this.paint()).observe(cv);
  }
  paint() { const { ctx, px } = sizeCanvas(this.cv); ctx.clearRect(0, 0, px, px); drawStrokes(ctx, this.strokes, px); }
  undo() { const s = this.strokes.pop(); if (s) this.total -= s.p.length / 2; this.paint(); }
  clear() { this.strokes = []; this.total = 0; this.paint(); }
}

/* ======================================================================= the shared screen */
const nameOf = (v, pid) => (v.players.find((p) => p.pid === pid) || {}).name || 'Someone';
let draws = { key: '', list: null, loading: false }, animKey = '';
function renderScreen(v) {
  const sig = `${v.phase}:${v.round}:${v.gameNo}`;
  if (sig !== lastSig) { lastSig = sig; buildScreen(v); }
  updateScreen(v);
  // the clock ran out: show what's in
  if (v.phase === 'draw' && serverNow() > v.deadline + 900 && !renderScreen.asked) { renderScreen.asked = true; act('reveal'); }
  if (v.phase !== 'draw') renderScreen.asked = false;
}
function top(v, title, small) {
  return `<div class="scr-top"><span class="roomchip">${esc(v.code)}</span><div class="scr-title"><small>${esc(small)}</small>${esc(title)}</div><button class="round-btn" type="button" data-act="help" aria-label="How to play">?</button></div>`;
}
function peopleHTML(v, opts = {}) {
  return v.players.map((p) => `<span class="who${p.guesser ? ' guess' : ''}${opts.done && p.done ? ' done' : ''}"><span class="dot" style="background:${tintOf(v, p.pid)}">${esc(p.name[0] || '?').toUpperCase()}</span>${esc(p.name)}${opts.done && p.drawing ? (p.done ? ' ✓' : ' ✏️') : ''}${p.guesser ? ' 🕵️' : ''}${opts.scores ? `<span class="pts">${p.score}</span>` : ''}${opts.remove ? `<button class="x" type="button" data-remove="${p.pid}" aria-label="Remove ${esc(p.name)}">✕</button>` : ''}</span>`).join('');
}
function scoresHTML(v) {
  const sorted = [...v.players].sort((a, b) => b.score - a.score), best = sorted.length ? sorted[0].score : 0;
  return `<div class="board-scores">${sorted.map((p, i) => `<div class="row${p.score === best && best > 0 ? ' top' : ''}"><span>${p.score === best && best > 0 ? '👑' : i + 1}</span><span>${esc(p.name)}</span><b>${p.score}</b></div>`).join('')}</div>`;
}
const lobbyLen = (v) => (v.players.length === 2 ? `HEAD TO HEAD · ${DUEL.turns} TURNS EACH` : v.rounds === 'twice' ? 'EVERYONE GUESSES TWICE' : 'EVERYONE GUESSES ONCE');
// head to head: the two players side by side, phrases so far
function duelScoreHTML(v) {
  return `<div class="duel">${v.players.map((p) => `<div class="duel-p${p.pid === v.drawer ? ' on' : ''}"><span class="dot" style="background:${tintOf(v, p.pid)}">${esc(p.name[0] || '?').toUpperCase()}</span><b>${esc(p.name)}</b><span class="n">${p.score}</span><small>${p.score === 1 ? 'PHRASE' : 'PHRASES'}</small></div>`).join('<span class="vs">VS</span>')}</div>`;
}
function duelFinalHTML(v) {
  const [a, b] = v.players;
  const tie = !b || a.score === b.score, win = tie ? null : a.score > b.score ? a : b;
  return `<div class="verdict got" style="justify-self:center">${tie ? 'IT’S A TIE!' : `👑 ${esc(win.name).toUpperCase()} WINS!`}</div>`;
}
function boardHTML(v) {
  const drawn = v.board.filter((b) => b.draw).length;
  const W = Math.min(1360, window.innerWidth - 40), H = window.innerHeight, fs = Math.max(22, Math.min(36, window.innerWidth * 0.026));
  // the words in between take room too (they show now, JC Dec 31 2026), so the drawings share what's left of a line or two
  const gapW = v.board.filter((b) => b.gap).reduce((n, b) => n + String(b.word || '').length * fs * 0.62 + 22, 0);
  const lines = gapW + drawn * 200 > W * 1.05 ? 2 : 1;
  const pic = Math.round(Math.max(84, Math.min(H * (lines > 1 ? 0.24 : 0.34), 270, (W * lines - gapW - drawn * 24) / Math.max(1, drawn))));
  return `<div class="sentence" id="board" style="--pic:${pic}px">${v.board.map((b) => b.draw
    ? `<div class="slot${b.by.length > 1 ? ' dup' : ''}" data-slot="${b.i}"><div class="pics">${b.by.map((pid) => `<canvas data-pid="${pid}" aria-label="A drawing"></canvas>`).join('')}</div><div class="wd">${b.word ? esc(b.word) : ''}</div></div>`
    : `<div class="slot gap">${b.word ? `<div class="wd">${esc(b.word)}</div>` : '<div class="blank"></div>'}</div>`).join('')}</div>`;
}
function buildScreen(v) {
  const scr = $('scr'), dk = deckOf(v.deck);
  if (v.phase === 'lobby') {
    scr.innerHTML = `${top(v, 'SKETCHY', `${dk.emoji} ${dk.name.toUpperCase()} · ${lobbyLen(v)}`)}
      <div class="lobby-grid">
        <div class="joinbig"><span class="label" style="color:#7A6A8A">ON YOUR PHONE, GO TO</span><span class="url">${esc(location.host)}/sketchy</span><span class="label" style="color:#7A6A8A">TAP JOIN AND ENTER</span><span class="code">${esc(v.code)}</span></div>
        <div style="display:grid;gap:14px;align-content:start"><p class="label" id="pcount"></p><div class="people" id="people"></div>
          <button class="btn big" type="button" data-act="start" id="startBtn">START ▸</button><p class="note" id="startNote"></p></div>
      </div>`;
  } else if (v.phase === 'draw' && v.mode === 'duel') {
    scr.innerHTML = `${top(v, `TURN ${v.round} OF ${v.roundsTotal}`, `${dk.emoji} ${dk.name.toUpperCase()} · HEAD TO HEAD`)}
      <div class="guesser-big"><span class="label">NOW DRAWING</span><span class="nm">🎨 ${esc(nameOf(v, v.drawer)).toUpperCase()}</span>
      <p class="note" style="font-size:18px;max-width:640px">${esc(nameOf(v, v.drawer))} has ${DUEL.words} secret words to draw. Host, you're guessing: no peeking at the phone!</p>
      <span class="clockbig" id="clock"></span></div>${duelScoreHTML(v)}`;
  } else if (v.phase === 'draw') {
    scr.innerHTML = `${top(v, `ROUND ${v.round} OF ${v.roundsTotal}`, `${dk.emoji} ${dk.name.toUpperCase()}`)}
      <div class="guesser-big"><span class="label">THE GUESSER</span><span class="nm">🕵️ ${esc(nameOf(v, v.guesser)).toUpperCase()}</span>
      <p class="note" style="font-size:18px;max-width:640px">Everybody else: draw your secret word on your phone. No letters, no showing anyone! ${esc(nameOf(v, v.guesser))}, no peeking.</p>
      <span class="clockbig" id="clock"></span></div><div class="people" id="people" style="justify-content:center"></div>`;
  } else if (v.phase === 'reveal' || v.phase === 'answer' || v.phase === 'scored') {
    const ctl = v.phase === 'reveal' ? `<button class="btn big" type="button" data-act="answer">${v.mode === 'duel' ? 'SHOW THE PHRASE' : 'SHOW THE SAYING'}</button>`
      : v.phase === 'answer' ? `<button class="btn big good" type="button" data-act="got">✅ GOT IT</button><button class="btn big bad" type="button" data-act="miss">❌ STUMPED</button>`
        : `<button class="btn big" type="button" data-act="next">${v.round >= v.roundsTotal ? 'FINAL SCORES ▸' : v.mode === 'duel' ? 'NEXT TURN ▸' : 'NEXT ROUND ▸'}</button>`;
    const duel = v.mode === 'duel', who = duel ? nameOf(v, v.drawer) : nameOf(v, v.guesser);
    const head = v.phase === 'reveal' ? `<p class="label" style="text-align:center">${duel ? `HOST, WHAT’S ${esc(who).toUpperCase()}’S PHRASE?` : `${esc(who).toUpperCase()}, WHAT’S THE SAYING?`}</p>`
      : `${v.phase === 'scored' ? `<div class="verdict ${v.got ? 'got' : 'miss'}">${v.got ? (duel ? `ONE FOR ${esc(who).toUpperCase()}!` : `${esc(who).toUpperCase()} GOT IT!`) : 'STUMPED!'}</div>` : ''}<div class="saying">${esc(v.saying || '')}</div>`;
    const small = duel ? `${dk.emoji} ${dk.name.toUpperCase()} · 🎨 ${esc(who).toUpperCase()} DREW IT` : `${dk.emoji} ${dk.name.toUpperCase()} · 🕵️ ${esc(who).toUpperCase()} GUESSING`;
    const after = !duel ? `<p class="note" style="text-align:center">${v.got ? '+2 for the guesser, +1 for every artist' : 'No points this round'}</p><div class="people" style="justify-content:center">${peopleHTML(v, { scores: true })}</div>`
      : `<p class="note" style="text-align:center">${v.got ? `+1 phrase for ${esc(who)}` : 'No phrase this turn'}</p>${duelScoreHTML(v)}`;
    scr.innerHTML = `${top(v, `${duel ? 'TURN' : 'ROUND'} ${v.round} OF ${v.roundsTotal}`, small)}
      ${head}${boardHTML(v)}<div class="guessbub" id="guess" hidden></div><div class="ctl">${ctl}</div>
      ${v.phase === 'scored' ? after : ''}`;
    showDrawings(v);
  } else if (v.phase === 'final') {
    scr.innerHTML = `${top(v, 'FINAL SCORES', `${dk.emoji} ${dk.name.toUpperCase()}${v.mode === 'duel' ? ' · HEAD TO HEAD' : ''}`)}${v.mode === 'duel' ? duelFinalHTML(v) : ''}${scoresHTML(v)}
      <div class="ctl"><button class="btn big" type="button" data-act="again">PLAY AGAIN ▸</button><button class="btn alt" type="button" data-act="home">New room</button></div><div id="share" style="max-width:520px;width:100%;justify-self:center"></div>`;
    shareInto($('share'), v);
  }
  scr.querySelectorAll('[data-act]').forEach((b) => { b.onclick = () => screenAct(b.dataset.act); });
}
function updateScreen(v) {
  const people = $('people');
  if (people) people.innerHTML = peopleHTML(v, { done: v.phase === 'draw', remove: v.phase === 'lobby' });
  if (v.phase === 'lobby') {
    $('pcount').textContent = `PLAYERS (${v.players.length})`;
    $('startBtn').disabled = v.players.length < MIN_PLAYERS;
    const sm = $('scr').querySelector('.scr-title small'); if (sm) sm.textContent = `${deckOf(v.deck).emoji} ${deckOf(v.deck).name.toUpperCase()} · ${lobbyLen(v)}`;
    $('startNote').textContent = v.players.length < MIN_PLAYERS ? `Waiting for ${MIN_PLAYERS - v.players.length} more (2 to 12 players).`
      : v.players.length === 2 ? `Two players: head to head. The host guesses and they take turns drawing ${DUEL.words} words of a phrase, ${DUEL.turns} turns each. Most phrases wins.`
        : 'Everybody in? Start when you’re ready.';
    people.querySelectorAll('[data-remove]').forEach((b) => { b.onclick = () => act('remove', { who: b.dataset.remove }); });
  }
  const g = $('guess');
  if (g) { g.hidden = !v.guess; g.innerHTML = `<small>${esc(nameOf(v, v.guesser)).toUpperCase()} GUESSES</small>“${esc(v.guess)}”`; }
}
function tickClock() {
  const c = $('clock'), v = view;
  if (c && v && v.phase === 'draw') { const s = Math.max(0, Math.ceil((v.deadline - serverNow()) / 1000)); c.textContent = `${s}s`; c.classList.toggle('hot', s <= 10); }
  const pc = $('padClock');
  if (pc && v && v.phase === 'draw') { const s = Math.max(0, Math.ceil((v.deadline - serverNow()) / 1000)); pc.textContent = `${s}s`; pc.classList.toggle('hot', s <= 10); if (s <= 0.6 && role === 'phone') autoSend(); }
}
async function showDrawings(v) {
  const key = `${v.gameNo}:${v.round}`;
  if (draws.key !== key) { draws = { key, list: null, loading: true }; try { draws.list = (await api(`/rooms/${code}/drawings`, { seat })).list; } catch { draws.list = []; } draws.loading = false; }
  else if (draws.loading) return;
  const board = $('board'); if (!board || !draws.list) return;
  const byKey = (slot, pid) => (draws.list.find((d) => d.slot === slot && d.pid === pid) || {}).strokes || null;
  const slots = [...board.querySelectorAll('.slot[data-slot]')];
  // the reveal: one word at a time, each drawing drawing itself; after that (or coming back) straight to the end
  if (v.phase !== 'reveal' || animKey === key) { for (const sl of slots) for (const cv of sl.querySelectorAll('canvas')) paintPic(cv, byKey(+sl.dataset.slot, cv.dataset.pid)); return; }
  animKey = key;
  for (const sl of slots) for (const cv of sl.querySelectorAll('canvas')) { paintPic(cv, [], 0); cv.style.opacity = '0.25'; }
  for (const sl of slots) {
    if (!$('board') || draws.key !== key) return;
    const cvs = [...sl.querySelectorAll('canvas')], data = cvs.map((cv) => byKey(+sl.dataset.slot, cv.dataset.pid));
    cvs.forEach((cv) => { cv.style.opacity = '1'; cv.animate([{ transform: 'scale(.6) rotate(-6deg)' }, { transform: 'scale(1) rotate(0)' }], { duration: 380, easing: 'cubic-bezier(.2,1.6,.4,1)' }); });
    const n = Math.max(1, ...data.map(pointsOf)), dur = Math.max(1400, Math.min(3600, n * 3));
    await new Promise((res) => {
      const t0 = performance.now();
      const step = (t) => { const k = Math.min(1, (t - t0) / dur); cvs.forEach((cv, i) => paintPic(cv, data[i], data[i] ? Math.ceil(pointsOf(data[i]) * k) : 0)); if (k < 1 && document.contains(cvs[0])) requestAnimationFrame(step); else res(); };
      requestAnimationFrame(step);
    });
    await new Promise((r) => setTimeout(r, 450));
  }
}
function screenAct(a) {
  if (a === 'help') { $('help').hidden = false; return; }
  if (a === 'home') { stop(); store.set(seatKey(code), null); history.replaceState(null, '', location.pathname); show('home'); return; }
  if (a === 'got' || a === 'miss') return act('score', { got: a === 'got' });
  act(a);
}

/* ======================================================================= a phone */
let pad = null, sentOnce = '', paidOnce = '';
const myPid = () => seat && seat.pid;
function renderPhone(v) {
  const me = v.players.find((p) => p.pid === myPid());
  if (!me) { stop(); store.set(seatKey(code), null); show('join'); $('joinErr').textContent = 'You were taken out of the room. Join again?'; return; }
  const mine = v.mine || [], todo = mine.find((m) => !m.done);
  const isG = v.guesser === me.pid && v.phase !== 'lobby' && v.phase !== 'final';
  const duel = v.mode === 'duel', myTurn = duel && v.drawer === me.pid;
  $('phTop').textContent = `${v.code} · ${me.name.toUpperCase()} · ${me.score} ${duel ? (me.score === 1 ? 'PHRASE' : 'PHRASES') : 'PTS'}`;
  const sig = `${v.phase}:${v.round}:${v.gameNo}:${isG}:${todo ? todo.slot : 'x'}:${mine.length}`;
  if (sig === lastSig) { if (v.phase === 'reveal' && isG) { const s = $('sentGuess'); if (s) s.textContent = v.guess ? `Sent: “${v.guess}”` : ''; } return; }
  lastSig = sig;
  const ph = $('ph');
  if (v.phase === 'lobby') {
    ph.innerHTML = `<div class="big-msg"><i>🎨</i><b>YOU’RE IN, ${esc(me.name).toUpperCase()}!</b><p>Watch the screen. The game starts when the host is ready (${v.players.length} in so far).${v.players.length === 2 ? ` Two players play head to head: the host guesses your drawings, ${DUEL.turns} turns each.` : ''}</p></div>`;
  } else if (v.phase === 'draw') {
    if (isG) ph.innerHTML = `<div class="big-msg"><i>🕵️</i><b>YOU’RE THE GUESSER</b><p>No peeking at anyone’s phone! When the drawings show up on the screen, figure out the saying.</p></div>`;
    else if (todo) {
      ph.innerHTML = `<div class="ph-draw" style="display:grid;gap:12px">
        <div class="pad-wrap"><canvas class="pad" id="pad" aria-label="Draw here"></canvas><span class="pad-clock" id="padClock"></span></div>
        <div class="ph-word"><small>${mine.length > 1 ? `WORD ${mine.indexOf(todo) + 1} OF ${mine.length} · ` : ''}DRAW THIS (KEEP IT SECRET)</small><b>${esc(todo.word)}</b></div>
        <div class="tools"><div class="swatches" id="sw">${COLORS.map((c, i) => `<button class="sw" type="button" data-c="${i}" style="background:${c}" aria-label="Color ${i + 1}" aria-pressed="${i === 0}"></button>`).join('')}</div>
          <div class="tool-row"><button type="button" data-w="0" aria-label="Thin"><span class="dotw" style="width:6px;height:6px"></span></button><button type="button" data-w="1" aria-pressed="true" aria-label="Medium"><span class="dotw" style="width:12px;height:12px"></span></button><button type="button" data-w="2" aria-label="Thick"><span class="dotw" style="width:20px;height:20px"></span></button><button type="button" id="undoBtn">↶ Undo</button><button type="button" id="clearBtn">Clear</button></div>
          <button class="btn big" type="button" id="sendBtn">SEND IT ▸</button><p class="note" style="text-align:center">No letters or numbers. Just draw it!</p></div></div>`;
      pad = new Pad($('pad'));
      $('sw').querySelectorAll('.sw').forEach((b) => { b.onclick = () => { pad.c = +b.dataset.c; $('sw').querySelectorAll('.sw').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }; });
      ph.querySelectorAll('[data-w]').forEach((b) => { b.onclick = () => { pad.w = +b.dataset.w; ph.querySelectorAll('[data-w]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }; });
      $('undoBtn').onclick = () => pad.undo(); $('clearBtn').onclick = () => pad.clear();
      $('sendBtn').onclick = () => send(todo.slot);
    } else if (mine.length) ph.innerHTML = `<div class="big-msg"><i>✅</i><b>SENT!</b><p>${duel ? 'Watch the screen. Can the host get your phrase?' : 'Waiting for everybody else. Keep your word a secret!'}</p></div>`;
    else if (duel) ph.innerHTML = `<div class="big-msg"><i>🍿</i><b>${esc(v.players.find((p) => p.pid === v.drawer)?.name || 'They').toUpperCase()} IS DRAWING</b><p>Your turn is next. No hints for the host!</p></div>`;
    else ph.innerHTML = `<div class="big-msg"><i>⏳</i><b>NEXT ROUND YOU’RE IN</b><p>This round started before you joined. Watch the screen!</p></div>`;
  } else if (v.phase === 'reveal') {
    if (isG) {
      ph.innerHTML = `<div class="big-msg" style="padding-bottom:6px"><i>🕵️</i><b>WHAT’S THE SAYING?</b><p>Watch the drawings on the screen. Say it out loud, or type it here.</p></div>
        <div class="guess-form"><div class="field"><input id="guessIn" maxlength="${GUESS_MAX}" autocomplete="off" placeholder="Your guess"></div><button class="btn big" type="button" id="guessBtn">SEND MY GUESS</button><p class="note" id="sentGuess" style="text-align:center"></p></div>`;
      $('guessBtn').onclick = () => { const t = $('guessIn').value.trim(); if (t) act('guess', { text: t }); };
      $('guessIn').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('guessBtn').click(); });
    } else ph.innerHTML = `<div class="big-msg"><i>🤫</i><b>SHH!</b><p>${duel ? 'The host' : esc(v.players.find((p) => p.pid === v.guesser)?.name || 'The guesser')} is guessing. No hints!${mine.length ? ` You drew <b>${mine.map((m) => esc(m.word)).join('</b> and <b>')}</b>.` : ''}</p></div>`;
  } else if (v.phase === 'answer' || v.phase === 'scored') {
    ph.innerHTML = `<div class="big-msg"><i>${v.phase === 'scored' ? (v.got ? '🎉' : '😵') : '👀'}</i><b>${v.phase === 'scored' ? (v.got ? (myTurn ? 'YOU SCORED!' : 'GOT IT!') : 'STUMPED!') : 'THE SAYING WAS'}</b><p style="font-size:20px;font-weight:800">“${esc(v.saying || '')}”</p><p>${duel ? `Your phrases: ${me.score}` : `Your score: ${me.score}`}</p></div>`;
  } else if (v.phase === 'final') {
    const sorted = [...v.players].sort((a, b) => b.score - a.score), best = sorted[0] ? sorted[0].score : 0;
    const tie = duel && sorted.length === 2 && sorted[0].score === sorted[1].score;
    ph.innerHTML = `<div class="big-msg" style="padding-bottom:4px"><i>${tie ? '🤝' : me.score === best && best > 0 ? '👑' : '🎨'}</i><b>${tie ? 'IT’S A TIE!' : me.score === best && best > 0 ? 'YOU WIN!' : 'GOOD GAME!'}</b></div>${scoresHTML(v)}<div id="phShare"></div>`;
    shareInto($('phShare'), v);
    const ref = `${v.code}-${v.gameNo}`;
    if (paidOnce !== ref && window.CapraWallet) { paidOnce = ref; CapraWallet.earn('sketchy', 'game', ref); if (me.score === best && best > 0) CapraWallet.earn('sketchy', 'win', ref); }
  }
}
async function send(slot) {
  if (!pad || busy) return;
  const btn = $('sendBtn'); if (btn) btn.disabled = true;
  sentOnce = `${view.gameNo}:${view.round}:${slot}`;
  busy = true;
  try { accept(await api(`/rooms/${code}/draw`, { seat, slot, strokes: pad.strokes })); } catch (e) { flash(e.message); if (btn) btn.disabled = false; sentOnce = ''; } finally { busy = false; }
}
function autoSend() {
  const v = view; if (!v || v.phase !== 'draw') return;
  const todo = (v.mine || []).find((m) => !m.done);
  if (todo && sentOnce !== `${v.gameNo}:${v.round}:${todo.slot}`) send(todo.slot);
}

/* ======================================================================= the results text, like every Capra Lab game */
function shareInto(box, v) {
  if (!box || !window.CapraShare) return;
  const sorted = [...v.players].sort((a, b) => b.score - a.score), best = sorted[0] ? sorted[0].score : 0;
  const lines = sorted.map((p) => `${p.score === best && best > 0 ? '👑 ' : ''}${p.name} ${p.score}`);
  const grid = (v.log || []).map((l) => (l.got ? '🟩' : '🟥')).join('');
  const text = CapraShare.text({ emoji: '✏️', game: 'Sketchy', sub: v.mode === 'duel' ? `Head to Head · ${deckOf(v.deck).name}` : deckOf(v.deck).name, lines, grid: grid ? [grid] : [] });
  box.innerHTML = '<lab-text-share></lab-text-share>';
  box.firstChild.set({ emoji: '✏️', title: 'Sketchy', text, url: `${location.origin}/sketchy/` });
}

/* ======================================================================= home, hosting, joining */
let deck = 'sayings', rounds = 'once';
function paintDecks() {
  $('decks').innerHTML = DECKS.map((d) => `<button class="deck" type="button" data-d="${d.id}" aria-pressed="${d.id === deck}"><i>${d.emoji}</i><span><b>${esc(d.name.toUpperCase())}</b><span>${esc(d.blurb)}</span></span></button>`).join('');
  $('decks').querySelectorAll('.deck').forEach((b) => { b.onclick = () => { deck = b.dataset.d; paintDecks(); }; });
}
$('hostBtn').onclick = () => { paintDecks(); show('host'); };
$('joinBtn').onclick = () => { $('nameIn').value = $('nameIn').value || labName(); show('join'); ($('codeIn').value ? $('nameIn') : $('codeIn')).focus(); };
$('hostBack').onclick = $('joinBack').onclick = () => show('home');
$('roundsSeg').querySelectorAll('button').forEach((b) => { b.onclick = () => { rounds = b.dataset.r; $('roundsSeg').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }; });
$('openBtn').onclick = async () => {
  $('openBtn').disabled = true; $('hostErr').textContent = '';
  try { const r = await api('/rooms', { deck, rounds }); begin('screen', r.code, r.seat); } catch (e) { $('hostErr').textContent = e.message; } finally { $('openBtn').disabled = false; }
};
$('goJoin').onclick = async () => {
  const c = $('codeIn').value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4), name = $('nameIn').value.trim();
  $('joinErr').textContent = '';
  if (c.length !== 4) { $('joinErr').textContent = 'The room code is 4 letters.'; return; }
  if (!name) { $('joinErr').textContent = 'Type your name.'; return; }
  $('goJoin').disabled = true;
  try { const saved = store.get(seatKey(c), null); const r = await api(`/rooms/${c}/join`, { name, seat: saved && saved.role === 'phone' ? saved.seat : null }); begin('phone', c, r.seat); }
  catch (e) { $('joinErr').textContent = e.message; } finally { $('goJoin').disabled = false; }
};
$('codeIn').addEventListener('input', () => { $('codeIn').value = $('codeIn').value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); });
$('nameIn').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('goJoin').click(); });
$('leaveBtn').onclick = () => { stop(); store.set(seatKey(code), null); history.replaceState(null, '', location.pathname); show('home'); };
$('helpBtn').onclick = () => { $('help').hidden = false; };
$('helpClose').onclick = () => { $('help').hidden = true; };
setInterval(tickClock, 250);
window.addEventListener('resize', () => { if (role === 'screen' && view && ['reveal', 'answer', 'scored'].includes(view.phase)) { lastSig = ''; animKey = `${view.gameNo}:${view.round}`; renderScreen(view); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && role) poll(); });

// a link with ?room=CODE: come back to a seat this device already has, or fill in the code to join
const params = new URLSearchParams(location.search), linkCode = (params.get('room') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
const saved = linkCode && store.get(seatKey(linkCode), null);
if (saved && saved.seat) begin(saved.role, linkCode, saved.seat);
else if (linkCode) { $('codeIn').value = linkCode; $('nameIn').value = labName(); show('join'); }
else show('home');

// test hooks
window.__sketchy = { view: () => view, role: () => role, pad: () => pad, send, act };
