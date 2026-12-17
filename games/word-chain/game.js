// Word Chain: the page. The chains are chains.mjs, the rules logic.mjs (shared with the daily board's server).
// JC, Dec 17 2026: eight words down the page, each linking to the next; type them in order as fast as you
// can; each miss reveals a letter but adds a second; fastest time wins; it has to be typed out.
import { WARMUPS, WORDS, LINKS, MISS_MS, labDay, dayNumber, dailyChain, pastChains, chainById,
  norm, same, totalMs, fmtTime, shareRow, rank } from './logic.mjs';

const BOARD = 'word-chain';
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
};
const UP = (w) => norm(w).toUpperCase();
const sum = (a) => a.reduce((x, y) => x + y, 0);
const signedIn = () => { const p = store.get('capra-lab.profile', null); return !!(p && p.name && p.code); };

/* ---------- sound: a ding for a link, a buzz for a miss, a fanfare at the end ---------- */
let ac = null;
function audio() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; } }
  if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
  return ac;
}
function tone(f, dur, type = 'triangle', vol = 0.1, f2 = null, delay = 0) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
const sfx = {
  count() { tone(660, 0.09, 'sine', 0.09); },
  go() { tone(990, 0.22, 'triangle', 0.11); tone(1485, 0.2, 'triangle', 0.06, null, 0.05); },
  link() { tone(1046, 0.1, 'triangle', 0.1); tone(1568, 0.16, 'triangle', 0.08, null, 0.06); },
  miss() { tone(190, 0.24, 'square', 0.05, 110); },
  done() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, 'triangle', 0.1, null, i * 0.08)); },
};

/* ---------- screens ---------- */
function show(name) {
  for (const s of document.querySelectorAll('[data-screen]')) s.hidden = s.dataset.screen !== name;
  if (name !== 'play') scrollTo(0, 0);
}

/* ---------- today's chain, kept on this phone so you can leave and come back (the clock keeps running) ---------- */
function dailyState() { const s = store.get('wc.daily', null); return s && s.day === labDay() ? s : null; }
const bests = () => store.get('wc.best', {});
function saveGame() {
  if (!game || game.kind !== 'daily') return;
  store.set('wc.daily', { day: game.day, no: game.no, id: game.chain.id, idx: game.idx, shown: game.shown, misses: game.misses, at: game.at,
    t0: game.t0, done: game.done, raw: game.raw, started: game.started, posted: game.posted });
}

/* ---------- home ---------- */
async function paintLead() {
  const el = $('boardLead');
  el.textContent = '';
  if (!window.CapraDaily) return;
  const v = await CapraDaily.board(BOARD).catch(() => null);
  if (!v) return;
  const top = v.list[0];
  el.textContent = top ? `· ${top.name} leads, ${fmtTime(top.points * 100)}` : '· nobody yet, be first!';
}
function pickButton({ title, sub, id, onClick }) {
  const best = bests()[id];
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'pick';
  b.innerHTML = `<span><b>${esc(title)}</b><small>${esc(sub)}</small></span><span class="best${best ? '' : ' none'}">${best ? '⏱ ' + esc(fmtTime(best)) : 'Not played'}</span>`;
  b.onclick = onClick;
  return b;
}
function paintHome() {
  const no = dayNumber(), st = dailyState();
  if (st && st.done) {
    $('dailySub').textContent = `No. ${no} · done in ${fmtTime(totalMs(st.raw, sum(st.misses)))}`;
    $('dailyNote').textContent = 'You’ve linked today’s chain. Tap it to see your results again. A new chain at midnight!';
  } else if (st && st.idx > 1) {
    $('dailySub').textContent = `No. ${no} · word ${st.idx + 1} of ${WORDS}, clock running`;
    $('dailyNote').textContent = 'Pick up where you left off. Your clock kept running.';
  } else if (st) {
    $('dailySub').textContent = `No. ${no} · clock running`;
    $('dailyNote').textContent = '';
  } else {
    $('dailySub').textContent = `No. ${no} · the same chain for everyone`;
    $('dailyNote').textContent = signedIn() ? '' : 'Sign in to Capra Lab (the button up top) to get your time on Today’s board.';
  }
  const warm = $('warmList');
  warm.innerHTML = '';
  WARMUPS.forEach((c, i) => warm.appendChild(pickButton({ title: `${UP(c.words[0])} ▸`, sub: `Warm-up ${i + 1} · practice, not on the board`, id: c.id, onClick: () => startPractice(c, { warm: i + 1 }) })));
  const past = $('pastList');
  past.innerHTML = '';
  const list = pastChains(no);
  if (!list.length) past.innerHTML = '<p class="more-note">Each day’s chain lands here once its day is over, to play again any time.</p>';
  for (const p of list) past.appendChild(pickButton({ title: `${UP(p.chain.words[0])} ▸`, sub: `No. ${p.no}`, id: p.chain.id, onClick: () => startPractice(p.chain, { no: p.no }) }));
  paintLead();
}

/* ---------- a chain ---------- */
let game = null, raf = 0, busy = false;

function newGame(kind, chain, extra = {}) {
  return { kind, chain, idx: 1, typed: '', shown: Array(WORDS).fill(0), misses: Array(LINKS).fill(0), at: Array(LINKS).fill(null),
    t0: 0, raw: 0, running: false, done: false, started: false, posted: false, day: labDay(), ...extra };
}
async function startDaily() {
  if (busy) return;
  audio();
  const no = dayNumber(), chain = dailyChain(no), st = dailyState();
  if (st && st.id === chain.id) {
    game = newGame('daily', chain, { no, ...st, typed: '' });
    if (st.done) { results(); return; }
    // carrying on: the clock has been running since the first start (the server's, when it answers)
    busy = true;
    const r = window.CapraDaily ? await withTimeout(CapraDaily.start(BOARD), 4000) : null;
    busy = false;
    // (a run the server never saw start stays off the board: its clock would start over from now)
    if (r && !r.error && !r.first && Number.isFinite(r.at) && Number.isFinite(r.now)) { game.t0 = Date.now() - (r.now - r.at); game.started = true; }
    openPlay();
    game.running = true;
    say(`Back in! <b>${esc(UP(chain.words[game.idx - 1]))}</b> + ?`);
    saveGame();
    tick();
    return;
  }
  game = newGame('daily', chain, { no });
  openPlay();
  await countIn();
  // the official run starts now: the first start of the day starts the server's clock, so leaving and
  // coming back never resets it
  const r = window.CapraDaily ? await withTimeout(CapraDaily.start(BOARD), 2500) : null;
  game.t0 = Date.now();
  if (r && !r.error) {
    game.started = true;
    if (!r.first && Number.isFinite(r.at) && Number.isFinite(r.now)) game.t0 = Date.now() - (r.now - r.at);
  }
  go();
}
function startPractice(chain, extra) {
  if (busy) return;
  audio();
  game = newGame('practice', chain, extra);
  openPlay();
  countIn().then(() => { game.t0 = Date.now(); go(); });
}
const withTimeout = (p, ms) => Promise.race([Promise.resolve(p).catch(() => null), new Promise((r) => setTimeout(() => r(null), ms))]);

function openPlay() {
  buildRows();
  show('play');
  fit();
  paintRows();
  paintClock();
}
function countIn() {
  busy = true;
  const box = $('countIn'), span = box.querySelector('span');
  for (const r of $('rows').children) r.classList.add('hide');
  box.hidden = false;
  say('Get ready…');
  return new Promise((resolve) => {
    const steps = ['3', '2', '1'];
    let i = 0;
    const next = () => {
      if (!game || document.querySelector('[data-screen="play"]').hidden) { box.hidden = true; busy = false; return; }
      if (i < steps.length) { span.textContent = steps[i++]; span.style.animation = 'none'; void span.offsetWidth; span.style.animation = ''; sfx.count(); setTimeout(next, 560); return; }
      box.hidden = true; busy = false;
      resolve();
    };
    next();
  });
}
function go() {
  for (const r of $('rows').children) r.classList.remove('hide');
  game.running = true;
  sfx.go();
  say(`What goes with <b>${esc(UP(game.chain.words[0]))}</b>?`);
  saveGame();
  tick();
}

/* the rows: the given word, the seven to type, a chain link down the left side */
const LINK_FRONT = 'M10 3.5a6.5 6.5 0 0 1 6.5 6.5v25a6.5 6.5 0 0 1-13 0V10a6.5 6.5 0 0 1 6.5-6.5Z';
const LINK_SIDE = 'M10 1.5v42';
function buildRows() {
  const rows = $('rows');
  rows.innerHTML = '';
  game.chain.words.forEach((w, i) => {
    const row = document.createElement('div');
    row.className = 'row';
    const d = i % 2 ? LINK_SIDE : LINK_FRONT, wo = i % 2 ? 9 : 7, wi = i % 2 ? 4.5 : 3.4;
    row.innerHTML = `<svg class="lk" viewBox="0 0 20 45" aria-hidden="true"><path class="o" d="${d}" stroke-width="${wo}"/><path class="i" d="${d}" stroke-width="${wi}"/></svg>`
      + `<div class="tiles">${[...UP(w)].map(() => '<span class="tile"></span>').join('')}</div>`;
    rows.appendChild(row);
  });
}
function paintRows() {
  const rows = [...$('rows').children];
  rows.forEach((row, i) => {
    const word = UP(game.chain.words[i]);
    const state = i === 0 ? 'given' : i < game.idx ? 'done' : i === game.idx && !game.done ? 'cur' : 'ahead';
    row.classList.toggle('given', state === 'given');
    row.classList.toggle('done', state === 'done');
    row.classList.toggle('cur', state === 'cur');
    row.classList.toggle('lit', i < game.idx);
    const tiles = [...row.querySelectorAll('.tile')];
    let label;
    if (state === 'given' || state === 'done') {
      tiles.forEach((t, k) => { t.textContent = word[k]; t.className = 'tile'; });
      label = `Word ${i + 1}: ${word}`;
    } else if (state === 'cur') {
      tiles.forEach((t, k) => {
        const typed = k < game.typed.length, rev = k < game.shown[i];
        t.textContent = typed ? game.typed[k] : rev ? word[k] : '';
        t.className = `tile${typed ? ' typed' : ''}${rev ? ' rev' : ''}${k === game.typed.length ? ' at' : ''}`;
      });
      label = `Word ${i + 1}, ${word.length} letters${game.shown[i] ? `, starts ${word.slice(0, game.shown[i])}` : ''}${game.typed ? `, typed ${game.typed}` : ''}`;
    } else {
      tiles.forEach((t) => { t.textContent = ''; t.className = 'tile'; });
      label = `Word ${i + 1}, ${word.length} letters`;
    }
    row.setAttribute('aria-label', label);
  });
}
// The tiles as big as the chain's box allows: eight rows tall, the longest word wide.
function fit() {
  if (!game) return;
  const box = $('chain');
  const W = box.clientWidth, H = box.clientHeight - 8;
  const L = Math.max(...game.chain.words.map((w) => norm(w).length));
  const byH = H / (WORDS + (WORDS - 1) * 0.16 + 0.2);   // the rows, their gaps, the chain links' overhang
  const byW = W / (0.62 + 0.22 + L + 0.1 * (L - 1));
  box.style.setProperty('--t', `${Math.max(16, Math.min(byH, byW, 74)).toFixed(1)}px`);
}
addEventListener('resize', () => { if (!document.querySelector('[data-screen="play"]').hidden) fit(); });
// and whenever the chain's box changes size for any reason (fonts arriving, the phone's screen settling)
if (window.ResizeObserver) new ResizeObserver(() => { if (game && !document.querySelector('[data-screen="play"]').hidden) fit(); }).observe($('chain'));
if (document.fonts) document.fonts.ready.then(() => { if (game) fit(); });

/* the clock: the time so far plus a second a miss */
const elapsed = () => (game.done ? game.raw : game.t0 ? Date.now() - game.t0 : 0);
function paintClock() {
  const m = sum(game.misses);
  $('time').textContent = fmtTime(totalMs(elapsed(), m));
  const pen = $('pen');
  pen.hidden = !m;
  pen.textContent = `+${m}s`;
}
function tick() {
  cancelAnimationFrame(raf);
  const loop = () => {
    if (!game || document.querySelector('[data-screen="play"]').hidden) return;
    paintClock();
    if (game.running) raf = requestAnimationFrame(loop);
  };
  loop();
}
function say(html) { $('say').innerHTML = html; }

/* typing */
function press(k) {
  if (!game || !game.running || busy) return;
  const word = norm(game.chain.words[game.idx]);
  if (k === 'del') { game.typed = game.typed.slice(0, -1); paintRows(); return; }
  if (k === 'hint') { miss(null); return; }
  if (!/^[A-Z]$/.test(k) || game.typed.length >= word.length) return;
  game.typed += k;
  paintRows();
  if (game.typed.length === word.length) {
    if (same(game.typed, word)) solve(); else miss(game.typed);
  }
}
function miss(guess) {
  const i = game.idx, word = UP(game.chain.words[i]);
  game.misses[i - 1]++;
  const before = game.shown[i];
  game.shown[i] = Math.min(word.length, before + 1);
  game.typed = '';
  sfx.miss();
  const row = $('rows').children[i];
  row.classList.remove('shake', 'bad'); void row.offsetWidth;
  row.classList.add('shake');
  if (guess) row.classList.add('bad');
  setTimeout(() => { row.classList.remove('bad'); paintRows(); }, guess ? 300 : 0);
  const pen = $('pen');
  pen.classList.remove('pop'); void pen.offsetWidth; pen.classList.add('pop');
  const letter = game.shown[i] > before ? `<b>${esc(word.slice(0, game.shown[i]))}…</b>` : 'all spelled out';
  say(`${guess ? `<b class="r">Not ${esc(guess)}!</b>` : '💡'} ${letter} <b class="r">+1s</b>`);
  if (!guess) paintRows();
  paintClock();
  saveGame();
}
function solve() {
  const i = game.idx, prev = UP(game.chain.words[i - 1]), word = UP(game.chain.words[i]);
  game.at[i - 1] = elapsed();
  game.idx++;
  game.typed = '';
  sfx.link();
  paintRows();
  const row = $('rows').children[i];
  row.classList.add('flip');
  setTimeout(() => row.classList.remove('flip'), 500);
  if (game.idx >= WORDS) { finish(); return; }
  say(`<b class="g">${esc(prev)} + ${esc(word)} ✓</b>`);
  saveGame();
}
function finish() {
  game.raw = Date.now() - game.t0;
  game.running = false;
  game.done = true;
  paintClock();
  sfx.done();
  say('<b class="g">CHAIN COMPLETE!</b>');
  saveGame();
  busy = true;
  setTimeout(() => { busy = false; results(); }, 1100);
}

/* ---------- results ---------- */
function results() {
  cancelAnimationFrame(raf);
  const c = game.chain, m = sum(game.misses), total = totalMs(game.raw, m);
  const links = game.at.map((t, i) => ({ ms: (t || 0) - (i ? game.at[i - 1] || 0 : 0), misses: game.misses[i] }));
  const daily = game.kind === 'daily';
  $('resTitle').textContent = daily ? `TODAY’S CHAIN · NO. ${game.no}` : game.warm ? `WARM-UP ${game.warm}` : `PAST CHAIN · NO. ${game.no}`;
  $('resNum').textContent = fmtTime(total);
  $('resRank').textContent = rank(total);
  $('resHow').textContent = m ? `${fmtTime(game.raw)} on the clock + ${m} miss${m === 1 ? '' : 'es'} (+${m}s)` : 'No misses. Clean chain!';
  // best times on this phone, per chain (the daily counts too: it comes back as a past chain)
  const b = bests(), old = b[c.id];
  $('resBest').hidden = !(old && total < old && !game.shownBest);
  if (!game.shownBest && (!old || total < old)) { b[c.id] = total; store.set('wc.best', b); }
  game.shownBest = true;
  const list = $('resList');
  list.innerHTML = '';
  const row = shareRow(links);
  [...row].forEach((mark, i) => {
    const l = links[i];
    const li = document.createElement('li');
    li.innerHTML = `<span class="m" aria-hidden="true">${mark}</span><b>${esc(UP(c.words[i]))}<i>+</i>${esc(UP(c.words[i + 1]))}</b><span>${esc(fmtTime(l.ms))}${l.misses ? ` · <em>${l.misses} miss${l.misses === 1 ? '' : 'es'}</em>` : ''}</span>`;
    list.appendChild(li);
  });
  // the lab wallet: amber for a finished chain, a shard for a clean one (each chain once)
  const ref = daily ? `daily:${game.no}` : `practice:${c.id}:${game.t0}`;
  if (window.CapraWallet && !game.paid) {
    game.paid = true;
    CapraWallet.earn('word-chain', 'chain', ref);
    if (!m) CapraWallet.earn('word-chain', 'clean', ref);
  }
  // the results text, the same card in every Capra Lab game: 🟩 clean, 🟨 needed a letter, ⚡ the fastest link
  const box = $('resShare');
  box.innerHTML = '';
  if (window.CapraShare) {
    const text = CapraShare.text({ emoji: '🔗', game: 'Word Chain', no: daily ? game.no : undefined,
      sub: daily ? undefined : game.warm ? `Warm-up ${game.warm}` : `Past chain No. ${game.no}`,
      lines: [`⏱ ${fmtTime(total)}${m ? ` · ${m} miss${m === 1 ? '' : 'es'} (+${m}s)` : ' · no misses'}`],
      grid: [row] });
    box.innerHTML = '<lab-text-share></lab-text-share>';
    box.firstChild.set({ emoji: '🔗', title: 'Word Chain', text, url: `${location.origin}/word-chain/` });
  }
  // Today's board: today's chain goes on it (the server checks the words and keeps the clock honest)
  $('resBoard').hidden = !daily;
  $('resNote').textContent = daily && signedIn() && !game.started ? 'This chain started without a connection to Capra Lab, so it isn’t on Today’s board.' : '';
  if (daily) { $('resBoard').setAttribute('board', BOARD); postBoard(); }
  show('results');
}
async function postBoard() {
  const g = game;
  if (!window.CapraDaily || !g.started || g.posted) return;
  const v = await CapraDaily.finish(BOARD, { words: g.chain.words.slice(1), misses: g.misses, ms: g.raw });
  if (!v) return;
  if (v.error) { if (game === g) $('resNote').textContent = `Your time didn’t go on Today’s board: ${v.error}`; return; }
  g.posted = true;
  if (game === g) saveGame();
  $('resBoard').show(v);
}

/* ---------- the keys ---------- */
const DEL_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7Z"/><path d="M12 9.5l5 5M17 9.5l-5 5"/></svg>';
function buildKeys() {
  const keys = $('keys');
  const rows = [[...'QWERTYUIOP'], [...'ASDFGHJKL'], ['hint', ...'ZXCVBNM', 'del']];
  rows.forEach((r, n) => {
    const row = document.createElement('div');
    row.className = `krow${n === 1 ? ' mid' : ''}`;
    for (const k of r) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.k = k;
      b.className = `key${k === 'hint' || k === 'del' ? ' wide' : ''}${k === 'hint' ? ' hint' : ''}${k === 'del' ? ' del' : ''}`;
      b.innerHTML = k === 'del' ? DEL_SVG : k === 'hint' ? '💡 +1s' : k;
      b.setAttribute('aria-label', k === 'del' ? 'Delete' : k === 'hint' ? 'Show a letter, adds a second' : k);
      // a key types the moment it's touched (fast typists don't wait for the finger to lift); the click
      // that follows is skipped, and a click with no touch (a keyboard, a switch) still types
      b.addEventListener('pointerdown', (e) => { if (e.button > 0) return; e.preventDefault(); b.dataset.skip = '1'; b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 110); press(k); });
      b.addEventListener('click', () => { if (b.dataset.skip) { delete b.dataset.skip; return; } press(k); });
      row.appendChild(b);
    }
    keys.appendChild(row);
  });
}
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('help').hidden) { $('help').hidden = true; return; }
  if (document.querySelector('[data-screen="play"]').hidden || !game || e.metaKey || e.ctrlKey || e.altKey) return;
  if (/^[a-z]$/i.test(e.key)) { e.preventDefault(); press(e.key.toUpperCase()); }
  else if (e.key === 'Backspace') { e.preventDefault(); press('del'); }
  else if (e.key === '?' || e.key === '/') { e.preventDefault(); press('hint'); }
});

/* ---------- buttons ---------- */
function leave() { cancelAnimationFrame(raf); if (game && game.running) saveGame(); if (game) game.running = false; paintHome(); show('home'); }
$('dailyBtn').onclick = startDaily;
$('boardBtn').onclick = () => { if (window.CapraDaily) CapraDaily.open(BOARD); };
$('playBack').onclick = leave;
$('resBack').onclick = leave;
$('menuBtn').onclick = leave;
$('moreBtn').onclick = () => { leave(); const el = $('warmList'); el.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
$('helpBtn').onclick = () => { $('help').hidden = false; $('helpClose').focus(); };
$('helpClose').onclick = () => { $('help').hidden = true; store.set('wc.helped', 1); };
$('help').addEventListener('click', (e) => { if (e.target === $('help')) $('help').hidden = true; });

buildKeys();
paintHome();
show('home');
if (!store.get('wc.helped', 0)) $('help').hidden = false;
