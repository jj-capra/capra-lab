// Sketchy's rules, shared by the page and the server (Capra Lab, Nov 29 2026).
// JC: "a game called Sketchy. It is hosted by a person who shares their screen and then each person draws their item
// on their phone and submits and it fills in a short sentence... This game is all about the reveal of the drawings
// and it doesn't fill in the other words... the host has to guess. They don't know what it is and you rotate the
// host (guesser). Each player doesn't know the overall saying. It is just their word they see."
export const MIN_PLAYERS = 2;          // two: head to head, the host guesses (DUEL); three or more: the party game
export const PARTY_MIN = 3;            // a guesser and two to draw
export const MAX_PLAYERS = 12;
export const NAME_MAX = 17;            // the lab's name length
export const GUESS_MAX = 80;
export const DRAW_MS = 90000;          // the drawing clock
export const POINTS = { guesser: 2, drawer: 1 };   // when the guesser gets it: 2 for them, 1 for everyone who drew
export const ROUNDS = { once: 1, twice: 2 };       // everybody guesses once, or twice
// Head to head (JC, Dec 31 2026: "Two players can play. If there is a host the host guesses one players two drawings
// to make up the phrase and then the other for five turns. Whichever player has more correctly answered phrases
// wins"): two phones, the host at the screen guesses. The players take turns; each turn one player draws two words of
// a phrase, the other words show on the screen. A phrase the host gets is one for that player.
export const DUEL = { turns: 5, words: 2 };        // five turns each, two drawings a turn
// The decks (the sayings themselves stay on the server, so nobody can peek at them in the page's code).
export const DECKS = [
  { id: 'sayings', name: 'Classic Sayings', blurb: 'Raining cats and dogs, couch potato', emoji: '💬' },
  { id: 'rhymes', name: 'Nursery Rhymes', blurb: 'Jack and Jill, Humpty Dumpty', emoji: '🐑' },
  { id: 'winter', name: 'Winter Holidays', blurb: 'Snowmen, stockings, cocoa', emoji: '❄️' },
  { id: 'silly', name: 'Silly Sentences', blurb: 'A dinosaur riding a skateboard', emoji: '🤪' },
  { id: 'songs', name: 'Sing-Along Songs', blurb: 'Take me out to the ball game, Jingle Bells', emoji: '🎵' },
  { id: 'catch', name: 'Catchphrases', blurb: 'To infinity and beyond, wax on, wax off', emoji: '🎬' },
  { id: 'story', name: 'Storybook Lines', blurb: 'Mirror, mirror, on the wall', emoji: '📖' },
  { id: 'sports', name: 'Game Day', blurb: 'Nothing but net, hat trick', emoji: '🏀' },
  { id: 'mixed', name: 'Mix It Up', blurb: 'A little of everything', emoji: '🎲' },
];
// The pens: colors and widths (in a 1000 × 1000 drawing).
export const COLORS = ['#120E18', '#E8433A', '#F28C28', '#FFD23F', '#3FAE5A', '#2F7DE1', '#8C5CE6', '#8A5A33', '#FF8FB8', '#FFFFFF'];
export const WIDTHS = [7, 16, 34];
export const STROKE_LIMIT = 300, POINT_LIMIT = 12000;   // a drawing's size: strokes, and x,y pairs in all
// One player's drawing, cleaned: [{ c, w, p: [x, y, x, y, ...] }] with whole numbers inside the 1000 square.
export function cleanStrokes(raw) {
  if (!Array.isArray(raw)) return [];
  const out = []; let pts = 0;
  for (const s of raw.slice(0, STROKE_LIMIT)) {
    if (!s || !Array.isArray(s.p)) continue;
    const c = Math.max(0, Math.min(COLORS.length - 1, s.c | 0)), w = Math.max(0, Math.min(WIDTHS.length - 1, s.w | 0));
    const p = [];
    for (let i = 0; i + 1 < s.p.length && pts < POINT_LIMIT; i += 2, pts++) p.push(Math.max(0, Math.min(1000, Math.round(+s.p[i] || 0))), Math.max(0, Math.min(1000, Math.round(+s.p[i + 1] || 0))));
    if (p.length >= 2) out.push({ c, w, p });
    if (pts >= POINT_LIMIT) break;
  }
  return out;
}
// "The early {bird} catches the {worm}" → pieces: words to draw and the words in between (shown on the screen
// between the drawings since Dec 31 2026, JC: "Sketchy need to show the actual words in between").
export function pieces(saying) {
  const out = [];
  for (const part of saying.split(/(\{[^}]+\})/)) {
    if (!part) continue;
    if (part[0] === '{') out.push({ draw: part.slice(1, -1) });
    else for (const w of part.split(/\s+/).filter((x) => /[\p{L}\p{N}]/u.test(x))) out.push({ gap: w });
  }
  return out;
}
export const plain = (saying) => saying.replace(/[{}]/g, '');
