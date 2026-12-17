// Word Chain: the library and the rules.  node games/word-chain/test/word-chain.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHAINS, WARMUPS, WORDS, LINKS, MISS_MS, dayNumber, labDay, dailyIndex, dailyChain, pastChains, chainById,
  norm, same, revealedLetters, totalMs, tenths, fmtTime, shareRow, rank } from '../logic.mjs';

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok  ', name); }
  catch (e) { console.log('FAIL', name); console.error(e); process.exitCode = 1; }
}

test('forty chains to deal plus JC’s two warm-ups, eight words each, letters only', () => {
  assert.equal(CHAINS.length, 40);
  assert.deepEqual(WARMUPS.map((c) => c.id), ['pumpkin', 'coffee']);
  const all = [...WARMUPS, ...CHAINS];
  assert.equal(new Set(all.map((c) => c.id)).size, all.length, 'ids are unique');
  for (const c of all) {
    assert.equal(c.words.length, WORDS, c.id + ' has eight words');
    for (const w of c.words) {
      assert.match(w, /^[A-Z][a-z]+$/, `${c.id}: "${w}" is one word, capitalized, letters only`);
      assert.ok(w.length >= 2 && w.length <= 9, `${c.id}: "${w}" fits a row of tiles`);
    }
    assert.equal(new Set(c.words.map(norm)).size, WORDS, c.id + ' never repeats a word');
  }
  assert.equal(LINKS, 7);
});

test('every link is the compound or phrase written beside its chain', () => {
  // each line of chains.mjs ends with the seven links spelled out; they must be the two words joined
  const src = readFileSync(new URL('../chains.mjs', import.meta.url), 'utf8');
  for (const c of CHAINS) {
    const line = src.split('\n').find((l) => l.includes(`['${c.id}', '`));
    const note = line && line.split('//')[1];
    assert.ok(note, c.id + ' has its links written out');
    const links = note.split(',').map((s) => s.trim());
    assert.equal(links.length, LINKS, c.id + ' lists seven links');
    links.forEach((l, i) => assert.equal(norm(l), norm(c.words[i] + c.words[i + 1]), `${c.id} link ${i + 1}: ${l}`));
  }
});

test('no link is used twice across the whole library', () => {
  const seen = new Map();
  for (const c of [...WARMUPS, ...CHAINS]) for (let i = 0; i < LINKS; i++) {
    const k = norm(c.words[i]) + '+' + norm(c.words[i + 1]);
    assert.ok(!seen.has(k), `${k} is in ${seen.get(k)} and ${c.id}`);
    seen.set(k, c.id);
  }
});

test('the daily: No. 1 is Dec 17 2026, every chain once in the first forty days, the same everywhere', () => {
  assert.equal(dayNumber('2026-12-17'), 1);
  assert.equal(dayNumber('2026-12-18'), 2);
  assert.equal(dayNumber(labDay(Date.parse('2026-12-18T07:30:00Z'))), 1, '11:30 pm Pacific is still the 17th');
  const first = Array.from({ length: 40 }, (_, i) => dailyIndex(i + 1));
  assert.equal(new Set(first).size, 40);
  assert.deepEqual(first, Array.from({ length: 40 }, (_, i) => dailyIndex(i + 1)), 'dealt the same every time');
  const second = Array.from({ length: 40 }, (_, i) => dailyIndex(i + 41));
  assert.equal(new Set(second).size, 40, 'the second pass deals them all again');
  assert.notDeepEqual(second, first, 'in a new order');
  assert.equal(dailyChain(3), CHAINS[dailyIndex(3)]);
});

test('past chains: only days already played, newest first, never today’s', () => {
  assert.deepEqual(pastChains(1), []);
  const p = pastChains(5);
  assert.deepEqual(p.map((x) => x.no), [4, 3, 2, 1]);
  assert.ok(p.every((x) => x.chain.id !== dailyChain(5).id));
  const late = pastChains(60);
  assert.ok(late.length <= 39 && late.every((x) => x.chain.id !== dailyChain(60).id));
  assert.equal(new Set(late.map((x) => x.chain.id)).size, late.length, 'each chain once');
  assert.equal(chainById('pumpkin'), WARMUPS[0]);
  assert.equal(chainById('fire').words[1], 'Fly');
  assert.equal(chainById('nope'), null);
});

test('typing, reveals and the clock', () => {
  assert.ok(same('patch', 'Patch') && same(' PATCH ', 'patch') && !same('patches', 'patch'));
  assert.deepEqual(revealedLetters('Patch', 0), [null, null, null, null, null]);
  assert.deepEqual(revealedLetters('Patch', 2), ['P', 'A', null, null, null]);
  assert.deepEqual(revealedLetters('Patch', 9), ['P', 'A', 'T', 'C', 'H']);
  assert.equal(MISS_MS, 1000);
  assert.equal(totalMs(41250, 3), 44250);
  assert.equal(tenths(44250), 443);
  assert.equal(fmtTime(44250), '44.3s');
  assert.equal(fmtTime(65200), '1:05.2');
  assert.equal(fmtTime(600000), '10:00.0');
  assert.equal(shareRow([{ misses: 0, ms: 3000 }, { misses: 1, ms: 1000 }, { misses: 0, ms: 2000 }]), '🟩🟨⚡');
  assert.equal(shareRow([{ misses: 2, ms: 3000 }]), '🟨');
  assert.equal(rank(20000), 'LIGHTNING LINKS!');
  assert.equal(rank(200000), 'CHAIN COMPLETE!');
});

test('the page’s examples never give away a link from the library', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8').toUpperCase();
  for (const c of CHAINS) for (let i = 0; i < LINKS; i++) {
    const a = c.words[i].toUpperCase(), b = c.words[i + 1].toUpperCase();
    assert.ok(!page.includes(`${a}</B><I>+</I><B>${b}<`) && !page.includes(`${a} + ${b} IS`), `${c.id}: ${a} + ${b} is on the page`);
  }
});

console.log(`\nWord Chain: ${passed} tests passed`);
