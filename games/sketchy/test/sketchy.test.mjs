// Sketchy: the sayings, the rules and a whole game through the server (Nov 29 2026).
import { readFileSync } from 'node:fs';
import { createApi } from '../server/api.js';
import { memoryStore } from '../../no-cap/server/store.js';
import { PHRASES } from '../server/phrases.mjs';
import { pieces, plain, cleanStrokes, DECKS, DRAW_MS, POINTS, DUEL } from '../shared/rules.mjs';
import { EARN } from '../../../public/lab/wallet-catalog.mjs';

let fails = 0;
const ok = (c, m) => { if (c) console.log('  ok   ' + m); else { fails++; console.log('  FAIL ' + m); } };

// ---- the sayings
const all = Object.values(PHRASES).flat();
ok(DECKS.filter((d) => d.id !== 'mixed').every((d) => PHRASES[d.id] && PHRASES[d.id].length >= 20), 'every deck has 20 or more sayings');
ok(new Set(all).size === all.length, 'no saying twice');
ok(all.every((s) => { const n = pieces(s).filter((p) => p.draw).length; return n >= 2 && n <= 6; }), 'every saying has 2 to 6 words to draw');
ok(all.every((s) => !/[{}]/.test(plain(s)) && (s.match(/\{/g) || []).length === (s.match(/\}/g) || []).length), 'every saying’s braces pair up');
// songs only from before 1929: none of these newer lines (still under copyright)
ok(!all.some((s) => /sleigh bells ring|are you listening|walking in a winter|let it snow|rudolph|frosty the|let it go|baby shark|wheels on the bus|little teapot|build a snowman|friend in me|hakuna|bibbidi|supercali|tale as old as time|catch 'em all|catch ’em all|happy and you know it|you are my sunshine|all i want for christmas|second star to the right|i’m late|i'm late/i.test(s)), 'no lines from newer songs');
ok(DECKS.filter((d) => d.id !== 'mixed').every((d) => PHRASES[d.id].filter((s) => pieces(s).filter((p) => p.draw).length === DUEL.words).length >= DUEL.turns * 2), 'every deck has enough two-word phrases for a head-to-head game');
ok(all.length >= 400, `a healthy library (${all.length} sayings)`);
for (let k = 2; k <= 6; k++) ok(all.some((s) => pieces(s).filter((p) => p.draw).length === k), `a saying with ${k} words to draw`);
ok(JSON.stringify(cleanStrokes([{ c: 99, w: -3, p: [5, 5, 2000, -40, 'x'] }])) === JSON.stringify([{ c: 9, w: 0, p: [5, 5, 1000, 0] }]), 'drawings are cleaned into the 1000 square');

// ---- a game
let now = 1_000_000;
const api = createApi({ store: memoryStore(), clock: () => now });
async function call(path, body = {}) {
  const r = await api.handle(new Request('http://x/sketchy/api' + path, { method: 'POST', body: JSON.stringify(body) }));
  const data = await r.json();
  if (r.status !== 200) throw Object.assign(new Error(data.error), { status: r.status });
  return data;
}
const room = await call('/rooms', { deck: 'sayings', rounds: 'once' });
const S = room.seat, code = room.code;
ok(/^[A-Z]{4}$/.test(code) && room.view.phase === 'lobby', 'the screen opens a room with a 4-letter code');
const names = ['Ava', 'Ben', 'Cy', 'Dee'];
const seats = [];
for (const n of names) seats.push((await call(`/rooms/${code}/join`, { name: n })).seat);
let failed = null; try { await call(`/rooms/${code}/join`, { name: 'ava' }); } catch (e) { failed = e; }
ok(failed && failed.status === 409, 'two players can’t share a name');
failed = null; try { await call(`/rooms/${code}/start`, { seat: seats[0] }); } catch (e) { failed = e; }
ok(failed && failed.status === 403, 'only the screen starts the game');
let v = await call(`/rooms/${code}/start`, { seat: S });
ok(v.phase === 'draw' && v.round === 1 && v.roundsTotal === 4, 'four players, once around: four rounds');
ok(v.board === null && !v.saying, 'the screen gets no board and no saying while people draw');
const screenDraw = JSON.stringify(v).toLowerCase();
const guesser = v.guesser;
ok(guesser === seats[0].pid, 'the first to join guesses first');
const views = await Promise.all(seats.map((s) => call(`/rooms/${code}`, { seat: s })));
const gv = views[0];
ok(gv.mine.length === 0 && !gv.saying && !gv.board, 'the guesser sees nothing of the saying');
const words = views.slice(1).flatMap((x) => x.mine.map((m) => m.word));
ok(views.slice(1).every((x) => x.mine.length >= 1 && !x.saying), 'each drawer gets only their own word');
ok(new Set(words).size >= 2, `the drawers' words are different words of the saying (${words.join(', ')})`);
const hidden = (txt, w) => !new RegExp(`\\b${w.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(txt);
ok(words.filter((w) => w.length > 2).every((w) => hidden(screenDraw, w) && hidden(JSON.stringify(gv).toLowerCase(), w)), 'neither the screen nor the guesser sees a single word of it');
ok(views.slice(1).every((x) => { const own = x.mine.map((m) => m.word.toLowerCase()); const txt = JSON.stringify(x).toLowerCase(); return words.filter((w) => w.length > 2 && !own.includes(w.toLowerCase())).every((w) => hidden(txt, w)); }), 'no drawer sees anyone else’s word');
failed = null; try { await call(`/rooms/${code}/reveal`, { seat: S }); } catch (e) { failed = e; }
ok(failed && failed.status === 409, 'no reveal while people are still drawing and the clock is running');
// two draw, then the clock runs out
const stroke = [{ c: 0, w: 1, p: [100, 100, 900, 900, 500, 200] }];
for (const i of [1, 2]) for (const m of views[i].mine) await call(`/rooms/${code}/draw`, { seat: seats[i], slot: m.slot, strokes: stroke });
failed = null; try { await call(`/rooms/${code}/draw`, { seat: seats[1], slot: 99, strokes: stroke }); } catch (e) { failed = e; }
ok(failed && failed.status === 403, 'a drawer can only send their own word');
now += DRAW_MS + 1000;
v = await call(`/rooms/${code}/reveal`, { seat: S });
ok(v.phase === 'reveal' && v.board && v.board.filter((b) => b.draw).every((b) => b.word === undefined), 'the clock runs out: the reveal hides the drawn words');
ok(v.board.filter((b) => b.gap).every((b) => typeof b.word === 'string' && b.word.length > 0), 'and shows the words in between');
const dr = await call(`/rooms/${code}/drawings`, { seat: S });
ok(dr.list.filter((d) => d.strokes).length >= 2 && dr.list.some((d) => !d.strokes), 'the drawings come back (a missing one as empty)');
await call(`/rooms/${code}/guess`, { seat: seats[0], text: 'early bird gets the worm' });
failed = null; try { await call(`/rooms/${code}/guess`, { seat: seats[1], text: 'x' }); } catch (e) { failed = e; }
ok(failed && failed.status === 403, 'only the guesser guesses');
v = await call(`/rooms/${code}/answer`, { seat: S });
ok(v.phase === 'answer' && v.saying && v.guess === 'early bird gets the worm' && v.board.every((b) => b.word), 'the screen shows the saying and the guess');
v = await call(`/rooms/${code}/score`, { seat: S, got: true });
const sc = Object.fromEntries(v.players.map((p) => [p.name, p.score]));
ok(sc.Ava === POINTS.guesser && sc.Ben === POINTS.drawer && sc.Cy === POINTS.drawer && sc.Dee === 0, 'got it: 2 for the guesser, 1 for each drawer who drew (none for one who didn’t)');
v = await call(`/rooms/${code}/next`, { seat: S });
ok(v.phase === 'draw' && v.round === 2 && v.guesser === seats[1].pid, 'the next round, the guesser rotates');
// play the rest out: everyone draws, the screen scores
for (let r = 2; r <= 4; r++) {
  const vs = await Promise.all(seats.map((s) => call(`/rooms/${code}`, { seat: s })));
  vs.forEach((x, i) => ok(x.guesser !== seats[i].pid || x.mine.length === 0, `round ${r}: the guesser has no word`) );
  let last;
  for (let i = 0; i < 4; i++) for (const m of vs[i].mine) last = await call(`/rooms/${code}/draw`, { seat: seats[i], slot: m.slot, strokes: stroke });
  ok(last.phase === 'reveal', `round ${r}: the last drawing in starts the reveal`);
  await call(`/rooms/${code}/answer`, { seat: S });
  await call(`/rooms/${code}/score`, { seat: S, got: r % 2 === 0 });
  v = await call(`/rooms/${code}/next`, { seat: S });
}
ok(v.phase === 'final' && v.log.length === 4 && new Set(v.log.map((l) => l.guesser)).size === 4, 'four rounds, everyone guessed once, then the final');
ok(new Set(v.log.map((l) => l.saying)).size === 4, 'no saying twice in a game');
v = await call(`/rooms/${code}/again`, { seat: S });
ok(v.phase === 'lobby' && v.players.every((p) => p.score === 0) && v.gameNo === 2, 'play again: a new game in the same room');

// ---- two players: head to head, the host guesses
{
  const r2 = await call('/rooms', { deck: 'mixed', rounds: 'once' });
  const S2 = r2.seat, c2 = r2.code;
  const duo = [(await call(`/rooms/${c2}/join`, { name: 'Roman' })).seat, (await call(`/rooms/${c2}/join`, { name: 'Jay' })).seat];
  let w = await call(`/rooms/${c2}`, { seat: S2 });
  ok(w.mode === 'duel', 'two in the lobby: head to head');
  w = await call(`/rooms/${c2}/start`, { seat: S2 });
  ok(w.phase === 'draw' && w.mode === 'duel' && w.roundsTotal === DUEL.turns * 2 && w.guesser === 'screen', `two players can start: ${DUEL.turns} turns each, the host guesses`);
  const tally = { Roman: 0, Jay: 0 }, drawers = [];
  for (let t = 1; t <= DUEL.turns * 2; t++) {
    const pv = await Promise.all(duo.map((s) => call(`/rooms/${c2}`, { seat: s })));
    const d = pv.findIndex((x) => x.mine.length), other = 1 - d;
    drawers.push(d);
    ok(d >= 0 && pv[d].mine.length === DUEL.words && pv[other].mine.length === 0 && pv[d].drawer === duo[d].pid, `turn ${t}: one player draws ${DUEL.words} words, the other none`);
    let last;
    for (const m of pv[d].mine) last = await call(`/rooms/${c2}/draw`, { seat: duo[d], slot: m.slot, strokes: stroke });
    ok(last.phase === 'reveal' && last.board.filter((b) => b.draw).length === DUEL.words && last.board.filter((b) => b.draw).every((b) => b.word === undefined) && last.board.filter((b) => b.gap).every((b) => b.word), `turn ${t}: two drawings, the words in between shown`);
    await call(`/rooms/${c2}/answer`, { seat: S2 });
    const got = t % 3 !== 0;
    w = await call(`/rooms/${c2}/score`, { seat: S2, got });
    if (got) tally[d === 0 ? 'Roman' : 'Jay']++;
    w = await call(`/rooms/${c2}/next`, { seat: S2 });
  }
  ok(drawers.every((d, i) => d === i % 2), 'the two take turns, first to join draws first');
  ok(w.phase === 'final' && w.players.every((p) => p.score === tally[p.name]), `a phrase the host got is one for whoever drew it (${JSON.stringify(tally)})`);
  ok(new Set(w.log.map((l) => l.saying)).size === DUEL.turns * 2, 'no phrase twice');
}

// ---- the page and the lab
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), js = readFileSync(new URL('../game.js', import.meta.url), 'utf8');
ok(/viewport-fit=cover[^>]*>\s*<script src="\/lab\/fill.js"><\/script>/.test(html), 'fill.js right after the viewport tag');
ok(html.indexOf('<capra-lab-chip') > 0, 'the Capra Lab button on the main menu');
ok(/@media \(orientation: landscape\) and \(min-width: 600px\)/.test(html), 'a sideways layout');
ok(js.includes("CapraShare.text({ emoji: '✏️', game: 'Sketchy'") && js.includes("CapraWallet.earn('sketchy'"), 'results share and pay the lab way');
ok(!js.includes('phrases.mjs') && !html.includes('{bird}'), 'the sayings never reach the page');
ok(EARN.sketchy && EARN.sketchy.game.amber > 0 && EARN.sketchy.win.shards > 0, 'the wallet pays a game and a win');

console.log(fails ? `\n${fails} FAILURE(S)` : '\nPASS  sketchy: sayings, secrets kept, a whole game, the lab');
process.exit(fails ? 1 : 0);
