// Ball IQ (Capra Lab, Nov 29 2026): watch the play, name it, five seconds on the clock.
// The menu (two tracks, a ladder of levels), Chalk Talk (learn a level's terms), the quiz, the results and the
// Playbook. The plays are in plays.mjs, the engine in court.mjs, the drawing in draw.js.
import { TRACKS } from './plays.mjs';
import { PlayRun } from './court.mjs';
import { makeView, drawCourt, drawPlay } from './draw.js';

const $ = (id) => document.getElementById(id);
const QUESTIONS = 8, PASS = 6, CLOCK = 5;
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};
const player = () => { try { const p = JSON.parse(localStorage.getItem('capra-lab.profile') || 'null'); return p && p.handle ? p : null; } catch { return null; } };
const progKey = () => `ball-iq.progress.${(player() || {}).handle || 'guest'}`;
const progress = () => store.get(progKey(), { o: [], d: [] });
const prefs = store.get('ball-iq.prefs', { sound: true, track: 'o' });
const savePrefs = () => store.set('ball-iq.prefs', prefs);
const seen = store.get('ball-iq.seen', {});
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const ALL = new URLSearchParams(location.search).has('all');
const stars = (n) => n >= 8 ? 3 : n >= 7 ? 2 : n >= PASS ? 1 : 0;
const starStr = (k) => '★'.repeat(k) + '☆'.repeat(3 - k);
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const levelOf = (t, i) => TRACKS[t].levels[i];
const unlocked = (t, i) => ALL || i === 0 || ((progress()[t] || [])[i - 1] || {}).stars >= 1;

/* ======================================================================= the board: a court that plays a play */
class Board {
  constructor(canvas, box) {
    this.cv = canvas; this.box = box; this.ctx = canvas.getContext('2d');
    this.run = null; this.playing = false; this.stopTime = 0; this.calls = false; this.watch = [];
    new ResizeObserver(() => this.fit()).observe(box);
  }
  fit() {
    const r = this.box.getBoundingClientRect(), dpr = Math.min(2.5, window.devicePixelRatio || 1);
    this.W = Math.max(2, r.width); this.H = Math.max(2, r.height);
    this.cv.width = Math.round(this.W * dpr); this.cv.height = Math.round(this.H * dpr); this.dpr = dpr;
  }
  load(term, { mirror = false, calls = false, stopBeat = null, onStop = null } = {}) {
    this.term = term; this.mirror = mirror; this.calls = calls; this.watch = term.watch || [];
    this.box.classList.toggle('full', term.play.court === 'full');
    this.run = new PlayRun(term.play, { mirror });
    this.stopTime = stopBeat != null ? this.run.stopAt(stopBeat) : this.run.duration + 350;
    this.onStop = onStop; this.playing = true;
    this.fit();
  }
  resume(onStop) { this.stopTime = this.run.duration + 350; this.onStop = onStop || null; this.playing = true; }
  replay(onStop) { this.run.reset(); this.resume(onStop); }
  tick(dt) {
    if (this.playing && this.run) {
      const room = (this.stopTime - this.run.time) / 1000;
      this.run.step(Math.max(0, Math.min(dt, room - 0.0005)));
      if (this.run.time >= this.stopTime - 1) { this.playing = false; const f = this.onStop; this.onStop = null; if (f) f(); }
    }
    this.draw();
  }
  draw() {
    const { ctx, run } = this; if (!run || !this.W) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.W, this.H); ctx.fillStyle = '#241C33'; ctx.fillRect(0, 0, this.W, this.H);
    const v = makeView({ x: 0, y: 0, w: this.W, h: this.H }, run.full);
    drawCourt(ctx, v);
    drawPlay(ctx, v, run, { watch: this.watch, calls: this.calls, now: performance.now() });
  }
}
const board = new Board($('board'), $('boardBox'));
const learnBoard = new Board($('learnBoard'), $('learnBoardBox'));
let active = null;

/* ======================================================================= sound: a whistle-free gym, ticks and tones */
const AC = window.AudioContext || window.webkitAudioContext; let ac = null;
function tone(f, d, type = 'triangle', vol = 0.18, at = 0, glide) {
  if (!prefs.sound || !AC) return;
  try {
    if (!ac) ac = new AC(); if (ac.state !== 'running') ac.resume();
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d + 0.05);
  } catch { /* sound is decoration */ }
}
const SFX = {
  tick: () => tone(1250, 0.05, 'square', 0.06),
  go: () => { tone(660, 0.1, 'triangle', 0.14); tone(990, 0.16, 'triangle', 0.14, 0.08); },
  right: () => { tone(784, 0.12); tone(1046, 0.12, 'triangle', 0.18, 0.08); tone(1318, 0.22, 'triangle', 0.18, 0.16); },
  wrong: () => tone(220, 0.35, 'sawtooth', 0.12, 0, 110),
  buzzer: () => { tone(160, 0.6, 'square', 0.12); tone(163, 0.6, 'sawtooth', 0.08); },
};
const SOUND_ON = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>';
const SOUND_OFF = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
function paintSound() { $('soundBtn').innerHTML = prefs.sound ? SOUND_ON : SOUND_OFF; $('soundBtn').setAttribute('aria-pressed', String(prefs.sound)); }

/* ======================================================================= screens */
const SCREENS = ['menu', 'learn', 'play', 'results', 'book'];
function show(id) {
  for (const s of SCREENS) $(s).hidden = s !== id;
  active = id === 'play' ? board : id === 'learn' ? learnBoard : null;
  window.scrollTo(0, 0);
}

// ---- the menu
function paintMenu() {
  const t = prefs.track, tr = TRACKS[t], prog = progress()[t] || [];
  document.querySelectorAll('#tabs .tab').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.track === t)));
  $('ladderLabel').textContent = `${tr.name.toUpperCase()} · PICK A LEVEL`;
  let nextSet = false;
  $('ladder').innerHTML = tr.levels.map((lv, i) => {
    const p = prog[i] || {}, open = unlocked(t, i), clear = (p.stars || 0) >= 1;
    const next = open && !clear && !nextSet; if (next) nextSet = true;
    return `<div class="lvl${clear ? ' clear' : ''}${next ? ' next' : ''}${open ? '' : ' locked'}" role="button" tabindex="0" data-i="${i}" aria-label="Level ${i + 1}: ${esc(lv.name)}${open ? '' : ', locked'}">
      <div class="num">${i + 1}</div>
      <div><b>${esc(lv.name.toUpperCase())}</b><span>${esc(lv.blurb)} · ${lv.terms.length} terms</span>${p.best ? `<div class="stars">${starStr(p.stars || 0)} <small style="color:rgba(255,248,236,.6);font-weight:800">BEST ${fmt(p.best)}</small></div>` : ''}</div>
      ${open ? `<button class="learn" type="button" data-learn="${i}">CHALK TALK</button>` : '<span class="lock" aria-hidden="true">🔒</span>'}
    </div>`;
  }).join('');
  $('ladder').querySelectorAll('.lvl').forEach((el) => {
    const go = (e) => {
      if (e.target.closest('[data-learn]')) return;
      const i = +el.dataset.i;
      if (!unlocked(t, i)) { $('menuNote').textContent = `Clear level ${i} first: get ${PASS} of ${QUESTIONS} right.`; return; }
      if (!seen[t + i]) openLearn(t, i, true); else startLevel(t, i);
    };
    el.addEventListener('click', go);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(e); } });
  });
  $('ladder').querySelectorAll('[data-learn]').forEach((b) => { b.onclick = () => openLearn(t, +b.dataset.learn, false); });
  $('menuNote').textContent = player() ? '' : 'Make a Capra Lab profile on the hub to earn amber for every level.';
}

// ---- Chalk Talk: a level's terms one at a time, each play looping with its calls
let learn = null;
function openLearn(track, level, thenPlay, single = null) {
  const lv = levelOf(track, level);
  learn = { track, level, thenPlay, terms: single ? [single] : lv.terms, i: 0, from: single ? 'book' : 'menu' };
  $('learnTitle').textContent = single ? single.name.toUpperCase() : `CHALK TALK · ${lv.name.toUpperCase()}`;
  $('learnSub').textContent = `${TRACKS[track].name.toUpperCase()} ${level + 1}${single ? ' · ' + lv.name.toUpperCase() : ' · LEARN THE TERMS'}`;
  show('learn');
  if (!single) { seen[track + level] = true; store.set('ball-iq.seen', seen); }
  paintLearn();
}
function paintLearn() {
  const L = learn, t = L.terms[L.i], last = L.i === L.terms.length - 1;
  $('learnIntro').textContent = L.i === 0 && L.terms.length > 1 ? levelOf(L.track, L.level).intro : '';
  $('learnIntro').hidden = !$('learnIntro').textContent;
  $('learnName').textContent = t.name;
  $('learnDef').textContent = t.def;
  $('learnDots').innerHTML = L.terms.length > 1 ? L.terms.map((_, k) => `<i class="${k === L.i ? 'on' : ''}"></i>`).join('') : '';
  $('learnPrev').disabled = L.i === 0; $('learnPrev').style.visibility = L.terms.length > 1 ? '' : 'hidden';
  $('learnNext').hidden = last;
  $('learnPlay').hidden = !(last && L.from === 'menu');
  $('learnPlay').textContent = L.thenPlay ? 'PLAY THE LEVEL ▸' : 'PLAY THIS LEVEL ▸';
  const loop = () => setTimeout(() => { if (learn === L && L.terms[L.i] === t && active === learnBoard) learnBoard.replay(loop); }, 1400);
  learnBoard.load(t, { calls: true, onStop: loop });
}

// ---- the quiz
let game = null;
function makeQuestions(track, level) {
  const lv = levelOf(track, level);
  let order = shuffle(lv.terms.slice());
  while (order.length < QUESTIONS) {
    const more = shuffle(lv.terms.slice());
    if (more[0] === order[order.length - 1]) more.push(more.shift());
    order = order.concat(more);
  }
  return order.slice(0, QUESTIONS).map((term) => {
    const read = term.read && Math.random() < 0.55 ? term.read : null;
    let opts;
    if (read) opts = read.opts.slice();
    else if (term.opts) opts = term.opts.slice();
    else {
      const others = shuffle(lv.terms.filter((x) => x !== term && !(term.not || []).includes(x.name) && !(x.not || []).includes(term.name)).map((x) => x.name));
      opts = [term.name, ...others.slice(0, 3)];
    }
    const correct = read ? read.opts[0] : term.name;
    return { term, read, correct, opts: shuffle(opts), mirror: Math.random() < 0.5 };
  });
}
function startLevel(track, level) {
  const lv = levelOf(track, level);
  game = { track, level, lv, qs: makeQuestions(track, level), i: -1, score: 0, log: [], runId: `${track}${level}-${Date.now().toString(36)}` };
  $('playLevel').textContent = `${TRACKS[track].name.toUpperCase()} ${level + 1} · ${lv.name.toUpperCase()}`;
  $('playScore').textContent = '0';
  show('play');
  nextQuestion();
}
let state = 'idle', clockAt = 0, lastTick = 0;
function nextQuestion() {
  game.i++;
  if (game.i >= game.qs.length) return finish();
  const q = game.qs[game.i];
  state = 'watch';
  $('playCount').textContent = `PLAY ${game.i + 1} OF ${game.qs.length}`;
  const who = (q.term.watch || []).map((id) => id[0] === 'x' ? 'X' + id.slice(1) : '①②③④⑤'[+id - 1]).join(' and ');
  $('prompt').innerHTML = q.read ? `<span><span class="watch">Watch${who ? ' ' + esc(who) : ''}. The play will freeze: what’s the right read?</span></span>` : `<span>${esc(q.term.q)}</span>`;
  $('choices').className = 'choices wait';
  $('choices').innerHTML = q.opts.map((o) => `<button class="choice" type="button">${esc(o)}</button>`).join('');
  $('choices').querySelectorAll('.choice').forEach((b, k) => { b.onclick = () => answer(q.opts[k]); });
  $('feedback').hidden = true; $('replayBtn').hidden = true;
  $('clock').className = 'clock idle'; $('clockNum').textContent = CLOCK; $('clockArc').style.strokeDashoffset = '0';
  board.load(q.term, { mirror: q.mirror, calls: false, stopBeat: q.read ? q.read.stop : null, onStop: startClock });
}
function startClock() {
  if (state !== 'watch') return;
  const q = game.qs[game.i];
  if (q.read) $('prompt').innerHTML = `<span>${esc(q.read.q)}</span>`;
  state = 'answer'; clockAt = performance.now(); lastTick = CLOCK;
  $('choices').className = 'choices';
  $('clock').className = 'clock';
  SFX.go();
}
function clockFrame(now) {
  if (state !== 'answer') return;
  const left = Math.max(0, CLOCK - (now - clockAt) / 1000);
  $('clockArc').style.strokeDashoffset = String(100 * (1 - left / CLOCK));
  const n = Math.ceil(left);
  $('clockNum').textContent = n;
  $('clock').classList.toggle('hot', left <= 2);
  if (n < lastTick) { lastTick = n; if (n > 0 && n <= 3) SFX.tick(); }
  if (left <= 0) answer(null);
}
const PRAISE = ['NICE READ!', 'BUCKETS!', 'THAT’S IT!', 'HIGH IQ!', 'COACH APPROVES!'];
function answer(label) {
  if (state !== 'answer') return;
  state = 'reveal';
  const q = game.qs[game.i], took = (performance.now() - clockAt) / 1000;
  const ok = label === q.correct, out = label == null ? 'time' : ok ? 'right' : 'wrong';
  const fast = ok && took < 1.5;
  const pts = ok ? 100 + Math.round(100 * Math.max(0, CLOCK - took) / CLOCK) : 0;
  game.score += pts;
  game.log.push({ term: q.term, read: !!q.read, out, fast, pts, took, picked: label, correct: q.correct });
  $('playScore').textContent = fmt(game.score);
  $('choices').className = 'choices done';
  $('choices').querySelectorAll('.choice').forEach((b, k) => {
    if (q.opts[k] === q.correct) b.classList.add('right');
    else if (q.opts[k] === label) b.classList.add('wrong');
  });
  $('clock').className = 'clock idle';
  (ok ? SFX.right : out === 'time' ? SFX.buzzer : SFX.wrong)();
  const head = $('fbHead');
  head.className = ok ? 'right' : 'wrong';
  head.textContent = ok ? (fast ? `⚡ LIGHTNING! +${pts}` : `${PRAISE[Math.floor(Math.random() * PRAISE.length)]} +${pts}`) : out === 'time' ? '⏱ TIME!' : 'NOT QUITE';
  const why = q.read ? `${esc(q.read.why)} ` : '';
  $('fbText').innerHTML = `${ok ? '' : `The answer: <b>${esc(q.correct)}</b>. `}${why}<b>${esc(q.term.name)}:</b> ${esc(q.term.def)}`;
  $('feedback').hidden = false;
  $('nextBtn').textContent = game.i === game.qs.length - 1 ? 'See how you did ▶' : 'Next play ▶';
  // now play it out (or again) with the coach's calls on
  board.calls = true;
  const showReplay = () => { $('replayBtn').hidden = false; };
  if (q.read) board.resume(showReplay); else board.replay(showReplay);
}

// ---- results
function finish() {
  state = 'idle';
  const { track, level, lv, log, score } = game;
  const right = log.filter((l) => l.out === 'right').length, k = stars(right);
  const prog = progress(); prog[track] = prog[track] || [];
  const before = prog[track][level] || {};
  const pb = score > (before.best || 0);
  const wasClear = (before.stars || 0) >= 1;
  prog[track][level] = { stars: Math.max(before.stars || 0, k), best: Math.max(before.best || 0, score), plays: (before.plays || 0) + 1 };
  store.set(progKey(), prog);
  show('results');
  $('resLevel').textContent = `${TRACKS[track].name.toUpperCase()} ${level + 1} · ${lv.name.toUpperCase()}`;
  $('resScore').textContent = `${fmt(score)} pts`;
  $('resRight').textContent = `${right} of ${log.length} right${pb && before.best ? ' · new best!' : ''}`;
  $('resStars').textContent = starStr(k);
  const hasNext = level + 1 < TRACKS[track].levels.length;
  const note = $('resNote');
  if (k >= 1) { note.className = 'pill'; note.textContent = right === log.length ? 'PERFECT LEVEL!' : !wasClear && hasNext ? `LEVEL ${level + 2} UNLOCKED` : 'LEVEL CLEARED'; }
  else { note.className = 'pill miss'; note.textContent = `GET ${PASS} OF ${QUESTIONS} TO CLEAR IT`; }
  $('resRows').innerHTML = log.map((l, n) => `<div class="r"><i aria-hidden="true">${l.out === 'right' ? (l.fast ? '⚡' : '✅') : l.out === 'time' ? '⏱' : '❌'}</i><div><b>${esc(l.term.name)}</b><small>${l.read ? 'Read it · ' : ''}${l.out === 'right' ? `${l.took.toFixed(1)} s` : l.out === 'time' ? 'Out of time' : `You picked ${esc(l.picked)}`}</small></div><strong>${l.pts ? '+' + l.pts : '0'}</strong></div>`).join('');
  $('resNext').hidden = !(hasNext && unlocked(track, level + 1));
  $('resNext').textContent = 'NEXT LEVEL ▸';   // its Chalk Talk comes first if it hasn't been seen
  $('resPaid').textContent = player() ? '' : 'Make a Capra Lab profile on the hub to earn amber for every level.';
  // the lab wallet: amber for a level, a shard the first time a level goes perfect
  if (window.CapraWallet) {
    CapraWallet.earn('ball-iq', 'level', game.runId);
    if (right === log.length) CapraWallet.earn('ball-iq', 'perfect', `${track}${level}`);
  }
  // the results text, the same card in every Capra Lab game
  const box = $('resShare'); box.innerHTML = '';
  if (window.CapraShare) {
    const grid = log.map((l) => l.out === 'right' ? (l.fast ? '⚡' : '🟩') : l.out === 'time' ? '⬛' : '🟥').join('');
    const text = CapraShare.text({ emoji: '🏀', game: 'Ball IQ', sub: `${TRACKS[track].name} ${level + 1}: ${lv.name}`,
      lines: [`${right} of ${log.length} right · ${fmt(score)} pts${pb && before.best ? ' 👑 new best' : ''}`, k ? `${starStr(k)} ${right === log.length ? 'perfect level' : 'level cleared'}` : null].filter(Boolean), grid: [grid] });
    box.innerHTML = '<lab-text-share></lab-text-share>';
    box.firstChild.set({ emoji: '🏀', title: 'Ball IQ', text, url: `${location.origin}/ball-iq/` });
  }
}

// ---- the Playbook
function paintBook() {
  $('bookList').innerHTML = Object.entries(TRACKS).map(([t, tr]) => tr.levels.map((lv, i) => `<div class="book-lv"><h3>${tr.icon} ${esc(tr.name.toUpperCase())} ${i + 1} · ${esc(lv.name.toUpperCase())}</h3><div class="terms">${lv.terms.map((term, k) => `<button class="term" type="button" data-t="${t}" data-l="${i}" data-k="${k}">${esc(term.name)}</button>`).join('')}</div></div>`).join('')).join('');
  $('bookList').querySelectorAll('.term').forEach((b) => { b.onclick = () => openLearn(b.dataset.t, +b.dataset.l, false, levelOf(b.dataset.t, +b.dataset.l).terms[+b.dataset.k]); });
}

/* ======================================================================= wiring */
document.querySelectorAll('#tabs .tab').forEach((b) => { b.onclick = () => { prefs.track = b.dataset.track; savePrefs(); paintMenu(); }; });
$('bookBtn').onclick = () => { paintBook(); show('book'); };
$('bookBack').onclick = () => { show('menu'); paintMenu(); };
$('keyBtn').onclick = () => { $('help').hidden = false; $('help').querySelector('.key').scrollIntoView({ block: 'center' }); };
$('helpBtn').onclick = () => { $('help').hidden = false; };
$('helpClose').onclick = () => { $('help').hidden = true; };
$('soundBtn').onclick = () => { prefs.sound = !prefs.sound; savePrefs(); paintSound(); if (prefs.sound) SFX.go(); };
$('learnBack').onclick = () => { if (learn && learn.from === 'book') { show('book'); } else { show('menu'); paintMenu(); } };
$('learnPrev').onclick = () => { if (learn.i > 0) { learn.i--; paintLearn(); } };
$('learnNext').onclick = () => { if (learn.i < learn.terms.length - 1) { learn.i++; paintLearn(); } };
$('learnReplay').onclick = () => { learnBoard.replay(() => setTimeout(() => { if (active === learnBoard && !learnBoard.playing) learnBoard.replay(); }, 1400)); };
$('learnPlay').onclick = () => startLevel(learn.track, learn.level);
$('quitBtn').onclick = () => { state = 'idle'; show('menu'); paintMenu(); };
$('nextBtn').onclick = () => { if (state === 'reveal') nextQuestion(); };
$('replayBtn').onclick = () => { $('replayBtn').hidden = true; board.calls = true; board.replay(() => { $('replayBtn').hidden = false; }); };
$('resAgain').onclick = () => startLevel(game.track, game.level);
$('resMenu').onclick = () => { show('menu'); paintMenu(); };
$('resNext').onclick = () => { const t = game.track, i = game.level + 1; if (!seen[t + i]) openLearn(t, i, true); else startLevel(t, i); };
document.addEventListener('keydown', (e) => {
  if (state === 'answer' && /^[1-4]$/.test(e.key)) { const b = $('choices').children[+e.key - 1]; if (b) b.click(); }
  if (state === 'reveal' && e.key === 'Enter') $('nextBtn').click();
});

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  try { if (active) active.tick(dt); clockFrame(now); } catch (e) { if (!frame.warned) { frame.warned = true; console.error('ball iq frame', e); } }
}

// test hooks
window.__ballIQ = { TRACKS, board, learnBoard, game: () => game, state: () => state, startLevel, openLearn, answer, finish: () => finish(), show };

if (document.fonts && document.fonts.load) document.fonts.load('20px Bangers').catch(() => {});
paintSound();
paintMenu();
show('menu');
requestAnimationFrame(frame);
