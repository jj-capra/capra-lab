// Word Chain: everything that doesn't touch the page, shared by the page and the daily board's server
// (lab/daily.js). JC, Dec 17 2026: "It is 8 [words] vertical on the page... The player has to guess as
// quickly as possible in order. Each miss reveals a letter but adds a second to the time. Fastest time
// wins. It requires them to type it out."
//
// A chain is eight words; the first is given, the other seven are typed in order. A word shows as blank
// tiles (its length); a miss (a wrong word typed all the way out, or the 💡 key) reveals its next letter
// from the left and adds MISS_MS to the clock.
import { CHAINS, WARMUPS } from './chains.mjs';

export { CHAINS, WARMUPS };
export const WORDS = 8;
export const LINKS = WORDS - 1;
export const MISS_MS = 1000;

// The lab's day (Pacific time, the same as the wallet and the daily boards) and the daily number:
// No. 1 is Dec 17 2026, launch day.
export const FIRST_DAY = '2026-12-17';
export function labDay(now = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
export function dayNumber(day = labDay()) {
  return Math.round((Date.parse(day + 'T12:00:00Z') - Date.parse(FIRST_DAY + 'T12:00:00Z')) / 86400000) + 1;
}

// A small seeded random number generator, so a day's chain is the same on every phone and on the server.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function shuffle(items, random = Math.random) {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Today's chain: the library is dealt in shuffled passes, so a chain comes back only after every other
// chain has had its day. The first pass is dealt from the first 40 only, so chains added later at the
// end of the list never move a day that's already been played.
const FIRST_PASS = 40;
export function dailyIndex(no) {
  const n = Math.max(1, Math.round(no));
  if (n <= FIRST_PASS) return shuffle([...Array(FIRST_PASS).keys()], rng(hash('word-chain:0')))[n - 1];
  const N = CHAINS.length, k = n - FIRST_PASS - 1, pass = Math.floor(k / N) + 1;
  return shuffle([...Array(N).keys()], rng(hash(`word-chain:${pass}`)))[k % N];
}
export const dailyChain = (no) => CHAINS[dailyIndex(no)];
// The chains already played as dailies before day `no`, newest first, each once: the "Past chains" to
// practice on (never today's or a future one, so nobody gets a head start on the board).
export function pastChains(no) {
  const seen = new Set(), out = [];
  for (let d = no - 1; d >= 1; d--) {
    const c = dailyChain(d);
    if (seen.has(c.id) || c.id === dailyChain(no).id) continue;
    seen.add(c.id); out.push({ no: d, chain: c });
  }
  return out;
}
export const chainById = (id) => CHAINS.find((c) => c.id === id) || WARMUPS.find((c) => c.id === id) || null;

// Typing: letters only, any case.
export const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z]/g, '');
export const same = (a, b) => norm(a) === norm(b);
// What a word shows after `shown` reveals: its first `shown` letters, the rest blank (null).
export function revealedLetters(word, shown) {
  const w = norm(word).toUpperCase();
  return [...w].map((ch, i) => (i < shown ? ch : null));
}

// The time on the board: the clock plus a second a miss.
export const totalMs = (ms, misses) => Math.max(0, Math.round(ms)) + Math.max(0, misses) * MISS_MS;
export const tenths = (ms) => Math.round(ms / 100);
// 41.3s, or 1:05.2 past a minute (from milliseconds).
export function fmtTime(ms) {
  const t = Math.max(0, Math.round(ms / 100));
  if (t < 600) return `${(t / 10).toFixed(1)}s`;
  const m = Math.floor(t / 600), s = (t % 600) / 10;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

// How a chain went, for the results and the text: per link its misses and how long it took (ms).
// 🟩 got it clean · 🟨 needed a letter or more · ⚡ the fastest clean link.
export function shareRow(links) {
  let fast = -1;
  links.forEach((l, i) => { if (!l.misses && (fast < 0 || l.ms < links[fast].ms)) fast = i; });
  return links.map((l, i) => (i === fast ? '⚡' : l.misses ? '🟨' : '🟩')).join('');
}
export function rank(ms) {
  const s = ms / 1000;
  if (s < 25) return 'LIGHTNING LINKS!';
  if (s < 40) return 'CHAIN REACTION!';
  if (s < 60) return 'SHARP MIND!';
  if (s < 90) return 'LINKED UP!';
  return 'CHAIN COMPLETE!';
}
