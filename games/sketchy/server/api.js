// Sketchy's server (Capra Lab, Nov 29 2026). JSON in, JSON out; every room call carries its seat { pid, tok }.
// The screen (the device sharing its screen) opens the room and runs it; phones join and draw.
//
//   POST /rooms                 { deck, rounds }  the screen opens a room: { code, seat, view }
//   POST /rooms/:code                             the room as this seat sees it
//   POST /rooms/:code/join      { name }          a phone joins (or comes back with its seat)
//   POST /rooms/:code/settings  { deck, rounds }  screen, in the lobby or after a game
//   POST /rooms/:code/start                       screen: the first round (2 players: head to head; 3+: the party game)
//   POST /rooms/:code/draw      { slot, strokes } a drawer sends a drawing; the last one in starts the reveal
//   POST /rooms/:code/reveal                      screen: show the drawings (everyone's in, or the clock ran out)
//   POST /rooms/:code/guess     { text }          the guesser types a guess (it shows on the screen)
//   POST /rooms/:code/answer                      screen: show the saying
//   POST /rooms/:code/score     { got }           screen: did the guesser get it?
//   POST /rooms/:code/next                        screen: the next round, or the final scores
//   POST /rooms/:code/again                       screen: a new game in the same room
//   POST /rooms/:code/remove    { who }           screen: take a player out
//   POST /rooms/:code/drawings                    this round's drawings, once they're revealed
//
// Nobody sees the saying until the screen shows it: a drawer's phone gets only its own word, the guesser's nothing,
// the screen the sentence with its drawings and, between them, the words nobody draws (JC, Dec 31 2026: "Sketchy need
// to show the actual words in between"). The sayings live here (phrases.mjs), never in the page.
// Two players (JC, Dec 31 2026): head to head. The host at the screen guesses; the two take turns drawing both words
// of a phrase (DUEL), five turns each, and a phrase the host gets is one for the player who drew it.
// Store `sketchy`: r/<CODE> rooms (12 hours), d/<CODE>/<game>/<round>/<pid>-<slot> drawings.
import { MIN_PLAYERS, PARTY_MIN, MAX_PLAYERS, NAME_MAX, GUESS_MAX, DRAW_MS, POINTS, ROUNDS, DUEL, DECKS, cleanStrokes, pieces, plain } from '../shared/rules.mjs';
import { PHRASES } from './phrases.mjs';
import { mutate } from '../../no-cap/server/store.js';
import { tidy } from '../../classified/server/filter.mjs';

const ROOM_HOURS = 12;
const ROOM_ABC = 'BCDFGHJKLMNPQRSTVWXZ';
const fail = (status, error) => { const e = new Error(error); e.status = status; throw e; };
const cleanName = (s) => tidy(String(s || '').replace(/[^\p{L}\p{N} ._'!?-]/gu, ''), NAME_MAX);
const json = (status, data) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const LATER = ['answer', 'scored', 'final'];

export function createApi({ store, clock = () => Date.now(), random = Math.random }) {
  const token = () => Array.from({ length: 20 }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(random() * 32)]).join('');
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const roomKey = (code) => `r/${code}`;
  const drawKey = (room, pid, slot) => `d/${room.code}/${room.gameNo}/${room.round}/${pid}-${slot}`;

  async function load(code) {
    const got = await store.get(roomKey(code));
    if (!got || clock() - got.data.created > ROOM_HOURS * 3600e3) fail(404, 'That room has closed. Ask for a new code.');
    return got.data;
  }
  const isScreen = (room, seat) => seat && seat.pid === 'screen' && seat.tok === room.screen;
  const playerOf = (room, seat) => seat && room.players.find((p) => p.pid === seat.pid && p.tok === seat.tok);
  const needScreen = (room, seat) => { if (!isScreen(room, seat)) fail(403, 'Only the screen can do that.'); };

  // A saying for this many drawers: as many words to draw as there are drawers (up to 6), one not used yet.
  // exact (head to head): exactly that many if the deck still has one, else a longer one (trimDraws shows the rest).
  const drawCount = (s) => pieces(s).filter((p) => p.draw).length;
  const pickOne = (a) => a[Math.floor(random() * a.length)];
  function pickSaying(room, drawers, exact = false) {
    const pool = room.deck === 'mixed' ? Object.values(PHRASES).flat() : PHRASES[room.deck] || PHRASES.sayings;
    const fresh = pool.filter((s) => !room.used.includes(s));
    const list = fresh.length ? fresh : pool;
    const want = Math.min(drawers, 6);
    if (exact) {
      const fit = list.filter((s) => drawCount(s) === want), more = list.filter((s) => drawCount(s) > want);
      return pickOne(fit.length ? fit : more.length ? more : list);
    }
    for (let k = want; k >= 2; k--) {
      const fit = list.filter((s) => pieces(s).filter((p) => p.draw).length === k);
      if (fit.length && (k === want || k <= want - 1)) return fit[Math.floor(random() * fit.length)];
    }
    return list[Math.floor(random() * list.length)];
  }
  // keep k of a saying's words to draw (in order); the others show on the screen like the words in between
  function trimDraws(slots, k) {
    const idx = slots.map((s, i) => (s.draw ? i : -1)).filter((i) => i >= 0);
    if (idx.length <= k) return slots;
    const keep = new Set(shuffle([...idx]).slice(0, k));
    return slots.map((s, i) => (s.draw && !keep.has(i) ? { gap: s.draw } : s));
  }
  function beginDuel(room) {
    const drawer = room.duo[(room.round - 1) % 2];
    const saying = pickSaying(room, DUEL.words, true);
    room.used.push(saying);
    const slots = trimDraws(pieces(saying), DUEL.words), drawSlots = slots.map((s, i) => (s.draw ? i : -1)).filter((i) => i >= 0);
    const assign = drawSlots.map((slot) => ({ slot, pid: drawer }));
    room.cur = { saying, slots, assign, guesser: 'screen', drawer, startAt: clock(), deadline: clock() + DRAW_MS * drawSlots.length, done: {}, guess: '', got: null };
    room.phase = 'draw';
  }
  function beginRound(room) {
    if (room.mode === 'duel') return beginDuel(room);
    const n = room.players.length;
    const guesser = room.players[(room.round - 1) % n];
    const drawers = shuffle(room.players.filter((p) => p !== guesser).map((p) => p.pid));
    const saying = pickSaying(room, drawers.length);
    room.used.push(saying);
    const slots = pieces(saying), drawSlots = slots.map((s, i) => (s.draw ? i : -1)).filter((i) => i >= 0);
    // every word gets a drawer; more drawers than words and some words get two drawings
    const assign = [];
    for (let i = 0; i < Math.max(drawSlots.length, drawers.length); i++) assign.push({ slot: drawSlots[i % drawSlots.length], pid: drawers[i % drawers.length] });
    room.cur = { saying, slots, assign, guesser: guesser.pid, startAt: clock(), deadline: clock() + DRAW_MS, done: {}, guess: '', got: null };
    room.phase = 'draw';
  }
  const allDone = (cur) => cur.assign.every((a) => cur.done[`${a.pid}:${a.slot}`]);

  function view(room, seat) {
    const screen = isScreen(room, seat), me = screen ? null : playerOf(room, seat);
    const cur = room.cur, later = LATER.includes(room.phase);
    const mode = room.phase === 'lobby' ? (room.players.length === 2 ? 'duel' : 'party') : room.mode || 'party';
    const v = {
      code: room.code, phase: room.phase, mode, deck: room.deck, rounds: room.rounds, round: room.round, roundsTotal: room.roundsTotal, gameNo: room.gameNo, now: clock(),
      me: screen ? 'screen' : me ? me.pid : null,
      players: room.players.map((p) => ({ pid: p.pid, name: p.name, score: p.score,
        guesser: !!cur && cur.guesser === p.pid && room.phase !== 'lobby',
        drawing: !!cur && room.phase === 'draw' && cur.assign.some((a) => a.pid === p.pid),
        done: !!cur && cur.assign.filter((a) => a.pid === p.pid).length > 0 && cur.assign.filter((a) => a.pid === p.pid).every((a) => cur.done[`${a.pid}:${a.slot}`]) })),
      log: room.phase === 'final' || room.phase === 'scored' ? room.log : [],
    };
    if (cur && room.phase !== 'lobby') {
      v.deadline = cur.deadline; v.guesser = cur.guesser; v.drawer = cur.drawer || null;
      v.board = room.phase === 'draw' ? null : cur.slots.map((s, i) => (s.draw ? { i, draw: true, by: cur.assign.filter((a) => a.slot === i).map((a) => a.pid), word: later ? s.draw : undefined } : { i, gap: true, word: s.gap }));
      v.mine = me && (room.phase === 'draw' || room.phase === 'reveal') ? cur.assign.filter((a) => a.pid === me.pid).map((a) => ({ slot: a.slot, word: cur.slots[a.slot].draw, done: !!cur.done[`${a.pid}:${a.slot}`] })) : [];
      v.guess = room.phase === 'draw' ? '' : cur.guess;
      v.saying = later ? plain(cur.saying) : null;
      v.got = cur.got;
    }
    return v;
  }

  const routes = {
    async create(body) {
      const deck = DECKS.some((d) => d.id === body.deck) ? body.deck : 'sayings', rounds = ROUNDS[body.rounds] ? body.rounds : 'once';
      for (let tries = 0; tries < 12; tries++) {
        const code = Array.from({ length: 4 }, () => ROOM_ABC[Math.floor(random() * ROOM_ABC.length)]).join('');
        const room = { code, created: clock(), screen: token(), deck, rounds, phase: 'lobby', players: [], round: 0, roundsTotal: 0, gameNo: 1, used: [], cur: null, log: [], next: 1 };
        const res = await store.set(roomKey(code), room, { onlyIfNew: true });
        if (res && res.modified) return { code, seat: { pid: 'screen', tok: room.screen }, view: view(room, { pid: 'screen', tok: room.screen }) };
      }
      fail(503, 'Couldn’t open a room. Try again.');
    },
    async state(code, body) { return view(await load(code), body.seat); },
    async join(code, body) {
      await load(code);
      let seat = null;
      const res = await mutate(store, roomKey(code), (room) => {
        const back = playerOf(room, body.seat);
        if (back) { seat = body.seat; return; }
        if (room.players.length >= MAX_PLAYERS) fail(409, 'That room is full.');
        const name = cleanName(body.name) || `Player ${room.next}`;
        if (room.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) fail(409, 'Somebody in the room already has that name.');
        const p = { pid: `p${room.next++}`, tok: token(), name, score: 0 };
        room.players.push(p); seat = { pid: p.pid, tok: p.tok };
      });
      return { seat, view: view(res.data, seat) };
    },
    async settings(code, body) {
      const res = await mutate(store, roomKey(code), (room) => {
        needScreen(room, body.seat);
        if (room.phase !== 'lobby' && room.phase !== 'final') fail(409, 'Change it between games.');
        if (DECKS.some((d) => d.id === body.deck)) room.deck = body.deck;
        if (ROUNDS[body.rounds]) room.rounds = body.rounds;
      });
      return view(res.data, body.seat);
    },
    async start(code, body) {
      const res = await mutate(store, roomKey(code), (room) => {
        needScreen(room, body.seat);
        if (room.phase !== 'lobby' && room.phase !== 'final') fail(409, 'A game is already going.');
        if (room.players.length < MIN_PLAYERS) fail(409, 'Sketchy needs at least 2 players.');
        if (room.phase === 'final') room.gameNo++;
        for (const p of room.players) p.score = 0;
        room.mode = room.players.length === 2 ? 'duel' : 'party';
        room.duo = room.mode === 'duel' ? room.players.map((p) => p.pid) : null;
        room.log = []; room.round = 1; room.roundsTotal = room.mode === 'duel' ? DUEL.turns * 2 : room.players.length * ROUNDS[room.rounds];
        beginRound(room);
      });
      return view(res.data, body.seat);
    },
    async draw(code, body) {
      const room0 = await load(code), me = playerOf(room0, body.seat);
      if (!me) fail(403, 'Join the room first.');
      if (room0.phase !== 'draw') fail(409, 'Drawing time is over.');
      const slot = body.slot | 0;
      if (!room0.cur.assign.some((a) => a.pid === me.pid && a.slot === slot)) fail(403, 'That isn’t your word.');
      await store.set(drawKey(room0, me.pid, slot), { strokes: cleanStrokes(body.strokes), at: clock() });
      const res = await mutate(store, roomKey(code), (room) => {
        if (room.phase !== 'draw' || room.round !== room0.round || room.gameNo !== room0.gameNo) return;
        room.cur.done[`${me.pid}:${slot}`] = true;
        if (allDone(room.cur)) room.phase = 'reveal';
      });
      return view(res.data, body.seat);
    },
    async reveal(code, body) {
      const res = await mutate(store, roomKey(code), (room) => {
        needScreen(room, body.seat);
        if (room.phase !== 'draw') return;
        if (!allDone(room.cur) && clock() < room.cur.deadline - 500) fail(409, 'Still drawing.');
        room.phase = 'reveal';
      });
      return view(res.data, body.seat);
    },
    async guess(code, body) {
      const res = await mutate(store, roomKey(code), (room) => {
        const me = playerOf(room, body.seat);
        if (!me || !room.cur || room.cur.guesser !== me.pid) fail(403, 'Only the guesser guesses.');
        if (room.phase !== 'reveal') fail(409, 'Not now.');
        room.cur.guess = tidy(body.text, GUESS_MAX);
      });
      return view(res.data, body.seat);
    },
    async answer(code, body) {
      const res = await mutate(store, roomKey(code), (room) => { needScreen(room, body.seat); if (room.phase === 'reveal') room.phase = 'answer'; });
      return view(res.data, body.seat);
    },
    async score(code, body) {
      const res = await mutate(store, roomKey(code), (room) => {
        needScreen(room, body.seat);
        if (room.phase !== 'answer') return;
        const cur = room.cur, got = !!body.got;
        cur.got = got;
        if (room.mode === 'duel') {   // head to head: a phrase the host gets is one for whoever drew it
          const d = room.players.find((p) => p.pid === cur.drawer);
          if (got && d) d.score += 1;
          room.log.push({ round: room.round, guesser: '', drawer: d ? d.name : '', saying: plain(cur.saying), got, guess: '' });
          room.phase = 'scored';
          return;
        }
        if (got) {
          const g = room.players.find((p) => p.pid === cur.guesser); if (g) g.score += POINTS.guesser;
          const drew = new Set(cur.assign.filter((a) => cur.done[`${a.pid}:${a.slot}`]).map((a) => a.pid));
          for (const p of room.players) if (drew.has(p.pid)) p.score += POINTS.drawer;
        }
        const g = room.players.find((p) => p.pid === cur.guesser);
        room.log.push({ round: room.round, guesser: g ? g.name : '', saying: plain(cur.saying), got, guess: cur.guess });
        room.phase = 'scored';
      });
      return view(res.data, body.seat);
    },
    async next(code, body) {
      const res = await mutate(store, roomKey(code), (room) => {
        needScreen(room, body.seat);
        if (room.phase !== 'scored') return;
        const short = room.mode === 'duel' ? !room.duo.every((pid) => room.players.some((p) => p.pid === pid)) : room.players.length < PARTY_MIN;
        if (room.round >= room.roundsTotal || short) { room.phase = 'final'; return; }
        room.round++; beginRound(room);
      });
      return view(res.data, body.seat);
    },
    async again(code, body) {
      const res = await mutate(store, roomKey(code), (room) => { needScreen(room, body.seat); if (room.phase === 'final') { room.phase = 'lobby'; room.gameNo++; room.cur = null; room.round = 0; for (const p of room.players) p.score = 0; room.log = []; } });
      return view(res.data, body.seat);
    },
    async remove(code, body) {
      const res = await mutate(store, roomKey(code), (room) => {
        needScreen(room, body.seat);
        const i = room.players.findIndex((p) => p.pid === body.who); if (i < 0) return;
        room.players.splice(i, 1);
        if (room.cur && room.phase === 'draw') {   // their words come off the board
          room.cur.assign = room.cur.assign.filter((a) => a.pid !== body.who);
          if (room.cur.guesser === body.who || !room.cur.assign.length) { room.phase = 'scored'; room.cur.got = false; room.log.push({ round: room.round, guesser: '', saying: plain(room.cur.saying), got: false, guess: '' }); }
          else if (allDone(room.cur)) room.phase = 'reveal';
        }
      });
      return view(res.data, body.seat);
    },
    async drawings(code, body) {
      const room = await load(code);
      if (!isScreen(room, body.seat) && !playerOf(room, body.seat)) fail(403, 'Join the room first.');
      if (!room.cur || room.phase === 'draw' || room.phase === 'lobby') return { round: room.round, list: [] };
      const list = [];
      for (const a of room.cur.assign) {
        const got = room.cur.done[`${a.pid}:${a.slot}`] ? await store.get(drawKey(room, a.pid, a.slot)) : null;
        list.push({ slot: a.slot, pid: a.pid, strokes: got ? got.data.strokes : null });
      }
      return { round: room.round, gameNo: room.gameNo, list };
    },
  };

  async function handle(req) {
    try {
      if (req.method !== 'POST') fail(405, 'POST only.');
      const url = new URL(req.url);
      const parts = url.pathname.replace(/^.*?\/sketchy\/api/, '').split('/').filter(Boolean);
      const body = await req.json().catch(() => ({}));
      if (parts[0] !== 'rooms') fail(404, 'No such route.');
      if (parts.length === 1) return json(200, await routes.create(body));
      const code = String(parts[1] || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
      const act = parts[2] || 'state';
      if (!routes[act] || act === 'create') fail(404, 'No such route.');
      return json(200, await routes[act](code, body));
    } catch (e) {
      return json(e.status || 500, { error: e.status ? e.message : 'Something went wrong. Try again.' });
    }
  }
  return { handle };
}
