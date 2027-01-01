// Freeze Frame: the movies, the scoring and the page (Dec 31 2026).
import { readFileSync } from 'node:fs';
import { DECKS, MOVIES } from '../movies.mjs';
import { POINTS, norm, isRight, suggest, pointsFor, deal, mark, SOLO, EACH } from '../logic.mjs';
import { EARN } from '../../../public/lab/wallet-catalog.mjs';

let fails = 0;
const ok = (c, m) => { if (c) console.log('  ok   ' + m); else { fails++; console.log('  FAIL ' + m); } };

// ---- the movies: JC's lines (IMDb 6.0+, Rotten Tomatoes 70%+), the hints, and frames that don't give it away
const STOP = new Set(['the', 'and', 'of', 'to', 'in', 'a', 'an', 'vs', 'me', 'your', 'how', 'into', 'with']);
for (const d of DECKS) {
  const list = MOVIES[d.id];
  ok(Array.isArray(list) && list.length >= Math.max(SOLO, EACH * 6), `${d.name}: enough movies for six players (${list.length})`);
  ok(list.every((m) => m.imdb >= 6.0 && m.rt >= 70), `${d.name}: every movie is IMDb 6.0+ and Rotten Tomatoes 70%+`);
  ok(list.every((m) => m.t && m.star && m.frame && Number.isInteger(m.y) && m.y >= 1930 && m.y <= 2026), `${d.name}: every movie has a title, a star, a year and a frame`);
  ok(new Set(list.map((m) => norm(m.t))).size === list.length, `${d.name}: no movie twice`);
  const give = list.filter((m) => {
    const words = norm(m.frame).split(' ');
    return norm(m.t).split(' ').filter((w) => w.length >= 4 && !STOP.has(w)).some((w) => { const stem = w.replace(/s$/, ''); return words.some((x) => x.startsWith(stem)); });
  });
  ok(!give.length, `${d.name}: no frame says a word of its title${give.length ? ' (' + give.map((m) => m.t).join(', ') + ')' : ''}`);
  ok(list.every((m) => m.frame.length <= 160 && !/["“”].{12,}["“”]/.test(m.frame)), `${d.name}: frames are short and quote no lines`);
  ok(list.every((m) => isRight(m.t, m, list) && (m.also || []).every((a) => isRight(a, m, list))), `${d.name}: every title and alias counts as right`);
  ok(list.every((m) => list.every((o) => o === m || (!isRight(o.t, m, list) && (o.also || []).every((a) => !isRight(a, m, list))))), `${d.name}: no title or alias counts for another movie`);
}

// ---- the rules
ok(POINTS.join() === '15,10,5', 'right on the frame 15, with the star 10, with the year 5');
ok(pointsFor(1, true) === 15 && pointsFor(2, true) === 10 && pointsFor(3, true) === 5 && pointsFor(3, false) === 0, 'points by try, 0 for a miss');
const fam = MOVIES.family, by = (t) => fam.find((m) => m.t === t);
ok(norm('The Lion King!') === 'lion king' && norm('Monsters, Inc.') === 'monsters inc' && norm('Toy Story Two') === 'toy story 2', 'titles are read without the, punctuation or spelled-out numbers');
ok(isRight('toy storie', by('Toy Story'), fam) && isRight('Ratatouile', by('Ratatouille'), fam) && isRight('wall-e', by('WALL-E'), fam), 'a small typo still counts');
ok(!isRight('toy story 2', by('Toy Story 3'), fam) && !isRight('toy story', by('Toy Story 2'), fam) && isRight('toy story 2', by('Toy Story 2'), fam), 'a sequel number has to be right');
ok(!isRight('inside out', by('Inside Out 2'), fam) && isRight('inside out 2', by('Inside Out 2'), fam), 'Inside Out is not Inside Out 2');
ok(isRight('ET', by('E.T. the Extra-Terrestrial'), fam) && isRight('a new hope', by('Star Wars'), fam) && isRight('spider verse', by('Spider-Man: Into the Spider-Verse'), fam), 'common short names count');
ok(!isRight('', by('Up'), fam) && !isRight('cars', by('Up'), fam) && isRight('up', by('Up'), fam), 'a short title has to be exact');
ok(suggest('toy', fam).length === 3 && suggest('t', fam).length === 0, 'suggestions after two letters');
const seen = fam.slice(0, 20).map((m) => m.t), d10 = deal(fam, seen, 10);
ok(d10.length === 10 && d10.every((m) => !seen.includes(m.t)), 'a game deals movies you haven’t seen first');
ok(mark(15) === '🟩' && mark(10) === '🟨' && mark(5) === '🟨' && mark(0) === '🟥', 'the results marks');

// ---- the page and the lab
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), js = readFileSync(new URL('../game.js', import.meta.url), 'utf8');
ok(/viewport-fit=cover[^>]*>\s*<script src="\/lab\/fill.js"><\/script>/.test(html), 'fill.js right after the viewport tag');
ok(html.indexOf('<capra-lab-chip') > 0 && html.indexOf('<capra-lab-chip') < html.indexOf('id="play"'), 'the Capra Lab button on the main menu');
ok(/@media \(orientation: landscape\) and \(min-width: 600px\)/.test(html), 'a sideways layout');
ok(/calc\(var\(--st\) \+ 10px\)/.test(html) && html.includes('var(--lab-h'), 'clear of the status bar, down to the bottom of the screen');
ok(js.includes("CapraShare.text({ emoji: '🎬', game: 'Freeze Frame'") && js.includes("CapraWallet.earn('freeze-frame'"), 'results share and pay the lab way');
ok(EARN['freeze-frame'] && EARN['freeze-frame'].game.amber > 0 && EARN['freeze-frame'].perfect.shards > 0, 'the wallet pays a game and a perfect one');
ok(!/<img|imdb\.com\/|m\.media-amazon/i.test(html + js), 'no studio stills or IMDb images');
ok(js.includes('youtube.com/results?search_query='), 'the answer links out to the trailer');

console.log(fails ? `\n${fails} FAILURE(S)` : '\nPASS  freeze-frame: the movies, the rules, the page');
process.exit(fails ? 1 : 0);
