// Freeze Frame's rules (Capra Lab, Dec 31 2026), shared by the page and the tests.
// JC: "If they get it right on the first try it is 15pts. If they get it wrong they get an actor name in the lead cast
// if they get it right they get 10pts if they get it wrong they get the year it came out. If they get it right they get
// 5pts of they still get it wrong they get 0pts."
export const POINTS = [15, 10, 5];      // right on try 1 (the frame alone), try 2 (plus an actor), try 3 (plus the year)
export const TRIES = POINTS.length;
export const SOLO = 10;                 // frames in a game on your own
export const EACH = 5;                  // frames each when two or more take turns
export const MAX_PLAYERS = 6;
export const NAME_MAX = 17;

const NUM = { one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', ii: '2', iii: '3', iv: '4' };
// "Monsters, Inc." → "monsters inc"; "The Lion King" → "lion king"; "Toy Story Two" → "toy story 2"
export function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ').replace(/[’'`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
    .split(' ').map((w) => NUM[w] || w).join(' ')
    .replace(/^(the|a|an) /, '').replace(/\bvs\b|\bversus\b/g, 'vs');
}
const digits = (s) => (s.match(/\d+/g) || []).join(',');
function lev(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length; if (!m || !n) return m + n;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
const names = (m) => [m.t, ...(m.also || [])].map(norm);
// how far a guess is from a movie: 0 is exact; typos only count when the numbers match (Toy Story 2 is never 3)
function distance(g, m) {
  let best = Infinity;
  for (const n of names(m)) { if (digits(n) !== digits(g)) continue; best = Math.min(best, lev(g, n)); }
  return best;
}
const allow = (len) => (len >= 14 ? 3 : len >= 8 ? 2 : len >= 5 ? 1 : 0);
// Right when the guess is closest to this movie (of every movie in the deck) and within a typo or two of it.
export function isRight(guess, movie, deck) {
  const g = norm(guess); if (!g) return false;
  const d = distance(g, movie);
  if (d === 0) return true;
  if (d > allow(g.length)) return false;
  return !deck.some((o) => o !== movie && distance(g, o) <= d);
}
// the deck's titles that start with (or contain) what's typed, for the suggestion list
export function suggest(typed, deck, n = 6) {
  const g = norm(typed); if (g.length < 2) return [];
  const hits = [];
  for (const m of deck) { const all = names(m); const at = Math.min(...all.map((x) => { const i = x.indexOf(g); return i < 0 ? 99 : i; })); if (at < 99) hits.push([at, m.t]); }
  return hits.sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1])).slice(0, n).map((h) => h[1]);
}
export const pointsFor = (tries, got) => (got ? POINTS[tries - 1] || 0 : 0);   // tries: the try it was right on
// n movies for a game, the ones this device hasn't seen first
export function deal(list, seen, n, random = Math.random) {
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const fresh = shuffle(list.filter((m) => !seen.includes(m.t))), old = shuffle(list.filter((m) => seen.includes(m.t)));
  return [...fresh, ...old].slice(0, Math.min(n, list.length));
}
export const mark = (pts) => (pts === POINTS[0] ? '🟩' : pts > 0 ? '🟨' : '🟥');
// JC, Jan 1 2027: "five decks of words and clues and five decks of minimalist movie posters". Frames come in rounds
// (one frame for each player), and the rounds take turns: the video store shelf, then the theater poster, so everyone
// gets the same mix (ten on your own: five and five).
export const KINDS = ['shelf', 'poster'];
export const kindOf = (idx, players = 1) => KINDS[Math.floor(idx / Math.max(1, players)) % KINDS.length];
// JC's rule, with his favorites let in (Jan 1 2027: "Let my favorites in"): IMDb 6.0+ and Rotten Tomatoes 70%+,
// or a staff pick whose real score shows on the answer card.
export const meetsRule = (m) => m.imdb >= 6.0 && (m.rt >= 70 || !!m.pick);
