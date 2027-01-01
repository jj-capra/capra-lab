# Sketchy

A party drawing game, native in Capra Lab at **capra-lab.netlify.app/sketchy/** (JC, Nov 29 2026: "a game called
Sketchy. It is hosted by a person who shares their screen and then each person draws their item on their phone and
submits and it fills in a short sentence... This game is all about the reveal of the drawings and it doesn't fill in
the other words so it should show a sleigh bell drawing and then an ear drawing and the host has to guess. They don't
know what it is and you rotate the host (guesser). Each player doesn't know the overall saying. It is just their word
they see."). Public (not a JJ Brew).

Dec 31 2026 (JC): "Sketchy need to show the actual words in between. Two players can play. If there is a host the host
guesses one players two drawings to make up the phrase and then the other for five turns. Whichever player has more
correctly answered phrases wins. I want song lyrics and other fun phrases like catchphrases. Build a healthy library."
So the words nobody draws now show between the drawings, two players play head to head, and the library grew to 540+
(songs only from before 1929: newer lyrics are still under copyright).

## How it plays

1. **The screen hosts**: a laptop shared on a call, or a TV. "Host on this screen", pick a deck and how long
   (everyone guesses once or twice), open the room. The screen shows the 4-letter code and the address. It isn't a
   player; whoever runs it can join on their phone too.
2. **Phones join** with the code (or a `?room=CODE` link). 2 to 12 players (two: head to head, below). A phone keeps its seat
   (`localStorage['sketchy.seat.<CODE>']`), so a reload comes back to the game.
3. **A round**: the guesser rotates through the players in the order they joined. Everyone else gets **one word** of
   the saying (only their own word, never the saying) and 90 seconds to draw it on their phone (`DRAW_MS`). With more
   drawers than words, some words get two drawings. A drawing still on the pad when the clock runs out is sent as is.
4. **The reveal**: when the last drawing is in (or the clock runs out) the screen shows the sentence: the drawings in
   order, each drawing itself stroke by stroke, one word at a time, with the words nobody draws shown between them.
   The guesser says the saying out loud or types it on their phone (it shows in a bubble on the screen).
5. **The answer**: the host taps Show the saying, then Got it or Stumped. Got it: 2 points for the guesser, 1 for
   every artist who drew (`POINTS`). Then the next round.
6. **The final**: the scores (👑 the top), the lab's results text on the screen and every phone, Play again.

## Head to head (two players)

With exactly two phones in the lobby, Start plays head to head (`room.mode = 'duel'`, `DUEL` in `shared/rules.mjs`):
the host at the screen guesses (out loud; the host taps Got it or Stumped). The two take turns, first to join first
(`room.duo`), **five turns each**. Each turn one player draws **two words** of a phrase, one after the other on their
phone (90 seconds a word), and the rest of the phrase shows on the screen. A phrase with more words to draw keeps two
and shows the rest (`trimDraws`). A phrase the host gets is one for whoever drew it; most phrases wins (a tie is a
tie). The screen shows the pair side by side with their phrases (`duelScoreHTML`); the results text says Head to Head.
A third phone joining mid-game sits out; if either of the two leaves, the game ends at the next turn.

## The sayings

`server/phrases.mjs`, 540+ in all: Classic Sayings (idioms and playground sayings), Nursery Rhymes (all from before
1929), Winter Holidays (with New Year's Eve), Silly Sentences (our own lines), Sing-Along Songs, Catchphrases (short,
famous, family-friendly lines from movies, TV and cartoons), Storybook Lines (fairy tales and fables), Game Day
(sports), and Mix It Up (all of them). Braces mark the words to draw: `The {early} {bird} catches the {worm}`; 2 to 6 a
saying, and every deck keeps at least ten with exactly two (a head-to-head game). **Songs only from before 1929**
(public domain: nursery and campfire songs, old carols, old standards like Take Me Out to the Ball Game). Never a line
from a newer song, however much JC asks for song lyrics (his first example, "sleigh bells ring, are you listening", is
still under copyright), and storybook lines come from the old tales, never a newer movie version. A room never repeats
a saying until its deck runs out. The sayings stay on the server: the build copies only the page and
`shared/rules.mjs` to `public/sketchy/`.

## Files

- `shared/rules.mjs`: the numbers, the decks' names, the pens (`COLORS`, `WIDTHS`), `cleanStrokes` (a drawing is
  `[{ c, w, p: [x, y, ...] }]` in a 1000 × 1000 square, capped at 300 strokes and 12,000 points), `pieces(saying)`.
- `server/api.js`: every route (see its header). What a seat sees is cut in `view()`: a drawer's own word, the
  guesser nothing, the screen (from the reveal on) the sentence with the words in between, which pieces are drawings
  and who drew them, and the drawn words only once it shows the answer. Store `sketchy` (No Cap's CAS store adapter): `r/<CODE>` rooms (12 hours) and
  `d/<CODE>/<game>/<round>/<pid>-<slot>` drawings, fetched once a round by `/drawings`.
- `netlify/functions/sketchy.mjs` (`config.path` `/sketchy/api/*`); the dev server mounts it with a memory store.
- `index.html`, `game.js`: home, hosting, joining, the shared screen (lobby, the clock, the reveal, the answer, the
  scores) and the phone (waiting, the pad, the guesser's box, the verdict, the final). Phones and the screen check in
  every 1.3 s while drawing or revealing, 1.8 s otherwise.
- `test/sketchy.test.mjs`: the sayings (pairs of braces, 2 to 6 words, no newer lyrics, none twice, enough
  two-word phrases, 400+), a whole game through the server (nobody sees a word that isn't theirs, the words in between
  show at the reveal, the guesser rotates, scoring, the clock, play again), a head-to-head game (turns, two words each,
  the score), the page's lab rules.

## The lab

- `<capra-lab-chip>` on the home screen.
- Results: `✏️ Sketchy · <deck>`, the scores (👑), a row of 🟩 got it / 🟥 stumped, round by round.
- Wallet (`sketchy` in `public/lab/wallet-catalog.mjs`): every phone +25 amber a game, the top score +1 shard
  (ref `<CODE>-<game>`).
- Sideways: the menus in two columns; the pad as tall as the screen with its tools beside it; the shared screen uses
  the whole width (built for a laptop on a call or a TV).
- Test hook: `window.__sketchy`.
