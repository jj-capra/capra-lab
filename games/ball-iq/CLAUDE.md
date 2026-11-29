# Ball IQ

Basketball IQ, native in Capra Lab at **capra-lab.netlify.app/ball-iq/** (JC, Nov 29 2026: "I would like to create
a game that increases basketball IQ. For offense and defense with throw the users animated scenarios and has a
5-second countdown for them to pick the correct option. Use all official terms and start with the basics. Like what
is a cut, what is a press, etc. call it Ball IQ"). Public (not a JJ Brew). No server.

## Rules

- **Official terms only**, the words coaches use (NFHS and coaching vocabulary: backdoor cut, down screen, ICE,
  2-2-1 press...). Every term has its definition in plain words; keep them accurate. When unsure a term or its
  choreography is right, leave it out.
- **The basics first.** Each track's level 1 is The Basics (offense: cut, screen, post up, drive, fast break,
  offensive rebound; defense: man-to-man, zone, press, trap, help defense, box out). Levels open in order: 6 of 8 right
  clears one and opens the next (`?all` opens everything, for testing).
- **5 seconds.** A question's play runs, then the choices appear and the clock starts (`CLOCK`). Points: 100 for a
  right answer plus up to 100 more for speed; under 1.5 s is ⚡. Time running out counts as wrong (⬛).
- **US measures only**: the court is a high school court in feet (84 × 50, lane 12 ft, the arc 19 ft 9 in).

## Files

- `court.mjs`: the court and the play engine (pure, run by the test). A play is a `cast` (spots like `lw`, `re`, `rc`
  from `SPOT`, or `[x, y]` in feet: x across, y out from the baseline, the basket at (0, 5.25)) and `beats`
  (`m` moves: a spot, `[spot, kind]` or `{ to, via, k, on, w, ease, then }`; `p` a pass; `shot`; `call` the coach's
  labels; `cap` a caption). `d` sets the automatic defense: `man`, `pack`, `pman` (a full-court press), `z23`, `z32`,
  `z131`, `box:<n>`, `tri:<a>,<b>`, `p221`, `p1211`, `p131`. A defender the cast places by hand holds until a beat
  sends him (`'man'`, `'man:5'`, `then: 'man'`). `court: 'full'` for presses and the break (out to y = 84, the far
  basket `hoop2`).
- `draw.js`: the court and the coaching-diagram marks: offense numbered, defense X1–X5, a cut a solid line, a dribble
  a zigzag, a pass dashed (a dot where a bounce pass hits), a screen a T, a defender's move red dots. The half court is
  cropped 35 ft out; the full court lies on its side, the basket the offense attacks on the right.
- `plays.mjs`: the playbook. `TRACKS.o` and `TRACKS.d`, each a ladder of levels, each level `terms`:
  `{ id, name, def, q, watch, play, read?, opts?, not? }`. `read` is the game-speed version: the play freezes at beat
  `stop`, asks `q` with four `opts` (the first is right), explains `why`, then plays out. `opts` replaces a name
  question's choices (Ball side / Help side); `not` keeps a too-close term out of the choices.
- `game.js`: menu (two tabs, the ladder), Chalk Talk (a level's terms one at a time, each play looping with its
  calls; it opens first the first time you play a level), the quiz, results, the Playbook (every term, tap to watch).
- `index.html`: the screens. Upright: the court on top, the question and a 2×2 of choices under it. Sideways: the
  court as tall as the screen, everything else in a column beside it; after an answer only the right pick (and yours)
  stays so the why fits.
- `test/ball-iq.test.mjs`: every term complete, names unique, every play runs both ways (mirrored) and stays on the
  picture, reads stop inside their plays, the automatic defense behaves, the lab rules.
- Built by `scripts/build.mjs` (`buildBallIQ`) into `public/ball-iq/`.

## Adding a term

Add it to its level in `plays.mjs` with an accurate definition and a play that shows it, run `npm test`, and look at
it in Chalk Talk (the Playbook opens any term). Plays are mirrored at random, so a question never says left or right.

## The lab

- `<capra-lab-chip>` first in the menu bar.
- Results: the group-chat card, `🏀 Ball IQ · Offense 3: Cuts`, `7 of 8 right · 1,374 pts` (👑 new best), the stars
  when cleared, and a row: 🟩 right, ⚡ right in under 1.5 s, 🟥 wrong, ⬛ out of time.
- Wallet (`ball-iq` in `public/lab/wallet-catalog.mjs`): `level` +20 amber a level played, `perfect` +1 shard the
  first time each level goes 8 for 8 (ref `<track><level>`).
- Progress per player: `localStorage['ball-iq.progress.<handle>']` (`{ o: [{ stars, best, plays }], d: [...] }`);
  Chalk Talks seen in `ball-iq.seen`; sound and track in `ball-iq.prefs`.
- Test hook: `window.__ballIQ`.
- Not on the daily boards yet. A daily (the same eight plays for everyone, most points then fastest) would need its
  board, a post through `CapraDaily.start/finish` and trophy art.
