// Freeze Frame (Capra Lab, Dec 31 2026): one frozen moment from a movie, written out; name it for 15, with the star
// for 10, with the year for 5. On your own or passing the phone, two to six players. No server.
import { DECKS, MOVIES } from './movies.mjs';
import { POINTS, TRIES, SOLO, EACH, MAX_PLAYERS, NAME_MAX, isRight, suggest, pointsFor, deal, mark } from './logic.mjs';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};
const labName = () => { try { const p = JSON.parse(localStorage.getItem('capra-lab.profile') || 'null'); return p && p.name ? p.name : ''; } catch { return ''; } };
const SCREENS = ['home', 'play', 'final'];
const show = (id) => { for (const s of SCREENS) $(s).hidden = s !== id; window.scrollTo(0, 0); };

/* ======================================================================= home */
let deckId = store.get('ff.deck', DECKS[0].id);
if (!DECKS.some((d) => d.id === deckId)) deckId = DECKS[0].id;
let names = store.get('ff.players', null) || [labName() || 'Player 1'];
function paintHome() {
  $('decks').innerHTML = DECKS.map((d) => `<button class="deck" type="button" data-d="${d.id}" aria-pressed="${d.id === deckId}"><i>${d.emoji}</i><span><b>${esc(d.name.toUpperCase())}</b><span>${esc(d.blurb)} · ${MOVIES[d.id].length} movies</span></span></button>`).join('');
  $('decks').querySelectorAll('.deck').forEach((b) => { b.onclick = () => { deckId = b.dataset.d; store.set('ff.deck', deckId); paintHome(); }; });
  $('players').innerHTML = names.map((n, i) => `<div class="prow"><input data-i="${i}" maxlength="${NAME_MAX}" value="${esc(n)}" placeholder="Player ${i + 1}" aria-label="Player ${i + 1}">${names.length > 1 ? `<button type="button" data-x="${i}" aria-label="Remove player ${i + 1}">✕</button>` : ''}</div>`).join('');
  $('players').querySelectorAll('input').forEach((inp) => { inp.oninput = () => { names[+inp.dataset.i] = inp.value; store.set('ff.players', names); }; });
  $('players').querySelectorAll('[data-x]').forEach((b) => { b.onclick = () => { names.splice(+b.dataset.x, 1); store.set('ff.players', names); paintHome(); }; });
  $('addBtn').hidden = names.length >= MAX_PLAYERS;
  const n = names.length;
  $('lenNote').textContent = n === 1 ? `${SOLO} frames on your own.` : `Pass the phone: ${EACH} frames each, ${EACH * n} in all.`;
}
$('addBtn').onclick = () => { if (names.length < MAX_PLAYERS) { names.push(''); store.set('ff.players', names); paintHome(); $('players').querySelector(`input[data-i="${names.length - 1}"]`).focus(); } };
$('helpBtn').onclick = () => { $('help').hidden = false; };
$('helpClose').onclick = () => { $('help').hidden = true; store.set('ff.helped', 1); };

/* ======================================================================= a game */
let game = null;
function start() {
  const list = MOVIES[deckId];
  const players = names.map((n, i) => ({ name: (n || '').trim().slice(0, NAME_MAX) || `Player ${i + 1}`, score: 0, marks: [] }));
  const total = players.length === 1 ? SOLO : EACH * players.length;
  let seen = store.get(`ff.seen.${deckId}`, []);
  if (list.filter((m) => !seen.includes(m.t)).length < total) seen = [];   // the deck ran out: start it over
  const movies = deal(list, seen, total);
  game = { deck: deckId, list, players, frames: movies.map((m, i) => ({ m, p: i % players.length })), idx: 0, tries: 0, done: false, paid: false, seen };
  show('play'); paintFrame();
}
const cur = () => game.frames[game.idx];
function paintFrame() {
  const f = cur(), p = game.players[f.p], multi = game.players.length > 1;
  game.tries = 0; game.done = false;
  $('prog').textContent = `FRAME ${game.idx + 1} OF ${game.frames.length}`;
  $('scoreChip').textContent = `${p.name.toUpperCase()} · ${p.score}`;
  $('turn').hidden = !multi; $('turn').textContent = `${p.name.toUpperCase()}’S FRAME`;
  $('frameNo').textContent = `FREEZE FRAME ${game.idx + 1}`;
  $('frameTxt').textContent = f.m.frame;
  $('guessIn').value = ''; $('feedback').textContent = ''; $('feedback').className = 'feedback';
  $('asking').hidden = false; $('reveal').hidden = true; $('sugg').hidden = true;
  paintHints(); paintWorth();
}
function paintHints() {
  const f = cur(), t = game.tries, all = game.done;
  $('hStar').classList.toggle('on', t >= 1 || all); $('hStarTxt').textContent = t >= 1 || all ? f.m.star : '?';
  $('hYear').classList.toggle('on', t >= 2 || all); $('hYearTxt').textContent = t >= 2 || all ? String(f.m.y) : '?';
}
function paintWorth() {
  $('worth').textContent = `WORTH ${POINTS[game.tries]}`;
  $('worthWhy').textContent = ['On the frame alone', 'With the star’s name', 'With the year, last try'][game.tries];
}
function wrong(why) {
  game.tries++;
  const s = $('still'); s.classList.remove('shake'); void s.offsetWidth; s.classList.add('shake');
  if (game.tries >= TRIES) return finish(false);
  $('feedback').className = 'feedback bad';
  $('feedback').textContent = `${why} ${game.tries === 1 ? 'Here’s a star from the movie.' : 'Here’s the year it came out.'}`;
  $('guessIn').value = ''; $('sugg').hidden = true;
  paintHints(); paintWorth();
}
function guess(text) {
  if (!game || game.done) return;
  const t = String(text || '').trim(); if (!t) return;
  if (isRight(t, cur().m, game.list)) finish(true);
  else wrong(`Not “${t.length > 28 ? t.slice(0, 28) + '…' : t}”!`);
}
function finish(got) {
  const f = cur(), p = game.players[f.p], pts = pointsFor(game.tries + 1, got);
  game.done = true; p.score += pts; p.marks.push(mark(pts));
  if (!game.seen.includes(f.m.t)) { game.seen.push(f.m.t); store.set(`ff.seen.${game.deck}`, game.seen); }
  paintHints();
  $('scoreChip').textContent = `${p.name.toUpperCase()} · ${p.score}`;
  $('guessIn').blur(); $('asking').hidden = true; $('sugg').hidden = true;
  const res = got ? (game.tries === 0 ? `+${pts} FIRST TRY!` : `+${pts} ${game.tries === 1 ? 'WITH THE STAR' : 'WITH THE YEAR'}`) : 'THE ANSWER WAS';
  const last = game.idx >= game.frames.length - 1;
  const trailer = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${f.m.t} ${f.m.y} official trailer`)}`;
  $('reveal').innerHTML = `<div class="res ${got ? 'good' : 'miss'}">${res}</div><h2>${esc(f.m.t)}</h2>
    <div class="meta">${f.m.y} · Starring ${esc(f.m.star)}</div>
    <div class="scores"><span class="score">IMDb ★ ${f.m.imdb.toFixed(1)}</span><span class="score">Rotten Tomatoes 🍅 ${f.m.rt}%</span></div>
    <small>Ratings as of Dec 31, 2026</small>
    <a class="btn alt" href="${trailer}" target="_blank" rel="noopener">▶ Watch the trailer</a>
    <button class="btn big" type="button" id="nextBtn">${last ? 'SEE THE SCORES ▸' : 'NEXT FRAME ▸'}</button>`;
  $('reveal').hidden = false;
  $('nextBtn').onclick = next;
  $('nextBtn').focus({ preventScroll: true });
}
function next() {
  if (game.idx >= game.frames.length - 1) return finale();
  game.idx++; paintFrame(); window.scrollTo(0, 0);
}
$('guessForm').onsubmit = (e) => { e.preventDefault(); guess($('guessIn').value); };
$('passBtn').onclick = () => { if (game && !game.done) wrong('No worries.'); };
$('guessIn').addEventListener('input', () => {
  const list = game ? suggest($('guessIn').value, game.list, 5) : [];
  const box = $('sugg');
  box.hidden = !list.length;
  box.innerHTML = list.map((t) => `<button type="button">${esc(t)}</button>`).join('');
  box.querySelectorAll('button').forEach((b) => { b.onmousedown = (e) => e.preventDefault(); b.onclick = () => { $('guessIn').value = b.textContent; box.hidden = true; $('guessIn').focus(); }; });
});
$('guessIn').addEventListener('blur', () => setTimeout(() => { $('sugg').hidden = true; }, 150));
$('quitBtn').onclick = () => { game = null; paintHome(); show('home'); };

/* ======================================================================= the final */
function finale() {
  const ps = [...game.players].sort((a, b) => b.score - a.score), best = ps[0].score, multi = ps.length > 1;
  const tie = multi && ps[1].score === best;
  $('finalTitle').textContent = !multi ? 'THAT’S A WRAP!' : tie ? 'IT’S A TIE!' : `👑 ${ps[0].name.toUpperCase()} WINS!`;
  $('board').innerHTML = ps.map((p, i) => `<div class="row${p.score === best && best > 0 ? ' top' : ''}"><span>${p.score === best && best > 0 ? '👑' : i + 1}</span><span style="min-width:0">${esc(p.name)}<small>${p.marks.join('')}</small></span><b>${p.score}</b></div>`).join('');
  show('final');
  const ref = `ff-${Date.now().toString(36)}`;
  if (window.CapraWallet && !game.paid) {
    game.paid = true;
    CapraWallet.earn('freeze-frame', 'game', ref);
    if (game.players.some((p) => p.marks.length && p.marks.every((m) => m === '🟩'))) CapraWallet.earn('freeze-frame', 'perfect', ref);
  }
  const box = $('share');
  if (window.CapraShare) {
    const deck = DECKS.find((d) => d.id === game.deck);
    const lines = ps.map((p) => `${p.score === best && best > 0 ? '👑 ' : ''}${p.name} ${p.score}`);
    const text = CapraShare.text({ emoji: '🎬', game: 'Freeze Frame', sub: deck.name, lines, grid: game.players.map((p) => p.marks.join('')) });
    box.innerHTML = '<lab-text-share></lab-text-share>';
    box.firstChild.set({ emoji: '🎬', title: 'Freeze Frame', text, url: `${location.origin}/freeze-frame/` });
  }
}
$('againBtn').onclick = start;
$('newBtn').onclick = $('homeBtn').onclick = () => { game = null; paintHome(); show('home'); };
$('startBtn').onclick = start;

paintHome(); show('home');
if (!store.get('ff.helped', 0)) $('help').hidden = false;

// test hooks
window.__ff = { game: () => game, guess, start };
