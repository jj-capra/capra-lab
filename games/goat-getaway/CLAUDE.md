# Goat Getaway

A daily sliding-block puzzle, native in Capra Lab at **capra-lab.netlify.app/goat-getaway/**.
It was Mind Heist's Vault Jam (Nov 2–7 2026) until JC asked for it to be its own lab game with a
more fun theme and the same logic, the daily card draw staying in Mind Heist. Pen numbers carry
on from Vault Jam (2026-11-02 = No. 1), on the same puzzles.

## Rules (JC's decisions)

- A 6×6 pen. The goat (always flat, on the third row) leaves through the red gate on the right.
  Hay bales and apple crates are 2 long, tractors 3 long, fence posts never move. Everything
  slides only along its length; one slide of any distance is one move; slides of the same piece
  in a row merge into one move. **Par** is the fewest moves (from the solver). Don't call it
  Rush Hour (a trademark).
- **Today's pen**: one a day, the same for everyone, Pacific time. Until Nov 14 2026 Monday was Kid
  level, then Yearling, Nanny, Billy, Mountain Goat, Old Ram, and Sunday the G.O.A.T. (about 6 to 32
  moves). JC, Nov 14 2026: "these daily challenges are too difficult"; his pick: top out near 15. From
  Nov 15 (`EASY_FROM`, `WEEK_TIERS` in `server/daily.js`): Monday Kid, Tuesday and Wednesday Yearling,
  Thursday and Friday Nanny, Saturday and Sunday Billy (a tier on two days takes two pens a week). The
  tough pens stay in Practice (Hard). Older dates keep the old climb, so past pens don't change.
- The board stays hidden until **Open the pen**, and looking is free: the clock starts on the **first
  move** (JC, Nov 18 2026: "the clock for the daily challenge doesn't start until they make their first
  move"; practice already worked that way). The page shows the time at once and calls `POST /start`
  (asked again before `/solve` if it didn't get through); a hint before any move starts it too. A
  getaway with no start on record (a pen opened before Nov 18) is timed from opening. The **first**
  getaway is your time. The server replays the moves before believing anything.
- **The goat** (JC, Nov 18 2026: "an actual animated goat from aerial view that is moving slightly. Make
  it a goat instead of a block and it needs to automatically walk out once they have clear path"): drawn
  from above in `art.js` (`GOAT`, named groups), it looks around, flicks its ears, wags and breathes (the
  `gg-` animations in index.html, off for reduced motion). Once nothing stands between it and the gate it
  walks out by itself, 260 ms after the move that cleared the way (`Pen.walkCheck`): the walk is a goat
  slide through `onMove` like any other, so it counts as the move it is (merged with a goat slide just
  before it) and par stays exact; its legs step while it walks (`.walk`, `--walk` how long), the sound
  and Today's submit wait for it (`walkMs`); a new drag, undo or reset calls it off. `.wrap` clips sideways
  so the goat can walk off the page without the page scrolling.
- **The lab wallet** (JC, Nov 12 2026: diamonds, amber and shards for the whole lab, paid by how
  rare): getting out of today's pen +30 amber (`PAY_OUT`), at par with no hints +1 💎 (`PAY_PAR`,
  also on a later try that day). The server pays them into the lab wallet (`wallet.pay`, lab/wallet.js)
  and `/solve` says what it paid (`paid`); the page shows it. Until Nov 12 2026 it was two diamonds
  into Mind Heist's store, which moves what's left there into the wallet.
- **Today's fastest**: the lab's top five **by Capra Lab name** (JC's choice; lab names are public
  on every lab board), plus your rank among everyone.
- **Blue Ribbon**: the day's fastest getaway anywhere (ties: fewer moves, then earlier), granted
  the first time the winner loads the page after midnight Pacific (`pend` on the record).
- **Guests** can open and play the pen, but nothing is timed against anyone, saved or paid. The
  page sends them to `/#profile` for a key card.
- **Hints** (Nov 8 2026: JC couldn't crack Sunday's G.O.A.T. pen; every pen is solvable, the week
  runs from 6 moves on Monday to about 30 on Sunday): **💡 Hint** shows the best next move from
  wherever the pen is (the solver from `shared/puzzle.mjs`, about 25 ms): the piece pulses with an
  arrow and a dashed outline shows where it goes. On today's pen a signed-in player's hints go
  through `POST /hint`, which counts them: each hint before your first getaway adds `HINT_MS`
  (15 s) to your time, and a day with hints earns no par diamond. Guests' hints and practice hints
  are worked out on the phone and cost nothing.
- **The trophy rooms' Goat Pen trap** (Nov 14 2026, lab/heist.js): `/goat-getaway/#trap=<raid>` skips today's
  pen and practice and shows the practice board without levels, hints or skip: the pen comes from
  `/api/heist/raid` (a Billy pen, about 15 moves), the clock counts down, the move limit shows, and a
  getaway posts the moves to `/api/heist/answer`, which replays them. Then Back to the trap house.
- **Practice**: endless pens (`practice.json`, written by the build), Easy / Medium / Hard, no
  rewards, a clock that starts on the first move.

## Files

- `shared/puzzle.mjs`: the rules and the solver, imported by the page, the server and the
  generator (the page loads the same file, built to `public/goat-getaway/shared/puzzle.mjs`).
- `shared/puzzles.mjs`: the pens (7 weekday tiers, 200 practice), made by
  `node dev/make-puzzles.mjs [seed]` (about 10 minutes; every pen is re-solved so par is exact;
  commit the result). A plain module, not JSON, so every bundler reads it the same way.
- `server/daily.js` (today's pen, the race board), `server/api.js` (`POST /today`, `/open`, `/start`,
  `/solve`, `/hint`, every call with the lab sign-in in the body), `server/store.js` (Blobs or memory,
  compare-and-swap). The function is `netlify/functions/goat-getaway.mjs` (`config.path`
  `/goat-getaway/api/*`). Store `goat-getaway`: `p/<handle>` (today, pending ribbon days,
  ribbons), `j/<date>` (the day's race board).
- `index.html`, `game.js` (the page: tabs, the pen, today, practice, sounds made in Web Audio),
  `art.js` (the goat, hay, crates, tractors, posts and the ribbon, drawn as inline SVG).

## Page rules

- **The results text** (JC, Nov 11 2026: the same share card in every lab game): `/lab/share.js`'s
  `<lab-text-share>` in the result card: "🐐 Goat Getaway No. N · tier", "Out in time · moves (par)"
  (💎 with the par diamond), then 🟩 at par or 🟨 over it, ⚡ when it's today's fastest.
- Capra Lab's comic look: Bangers + Inter, ink outlines, hard shadows, halftone dots. The pen itself is the exception, below.
- **The pen in 3D** (JC, Dec 10 2026: "I need most Capra lab games to be more realistic like You Toast"):
  `pen3d.js` draws a real barnyard pen with three.js on a canvas behind the floor: straw bedding with a
  trampled path and hoof prints to the gate, a weathered rail fence and a red gate that swings open on a
  win, square bales tied with twine, slatted crates of apples, glossy tractors on rubber tires, round
  posts, and a goat in the round (breathes, looks about, flicks its ears, wags, trots out). Dec 11 (JC on the
  first preview: "a happy medium between the two... It was hard to differentiate the objects and need more dramatic
  lighting"): every piece has the lab's ink outline (`ink`, a back-face shell), the floor is dark earth, each kind
  keeps its own colour (gold bales, red-brown crates, bright tractors, grey posts), and the light is a low hard
  sun with long shadows, a cool rim light from the far side and shaded corners (`.pen.real::after`); the pen keeps
  its ink frame and hard shadow. The buttons stay where they were and take every touch, with their
  drawings hidden (`.pen.real`); every frame the 3D reads each button's box on screen and puts its piece
  there, so drags, glides, the bump shake, hints and the walk-out need nothing of their own. The camera
  looks straight down so the floor lines up with the buttons exactly. `pieceKind` in `art.js` picks the
  same piece as `pieceArt`. If WebGL won't start or a frame throws, `.real` comes off and the comic pen
  shows. It steps down (fewer pixels, then smaller shadows) on a phone that struggles. The build bundles
  it with three.js (`scripts/build.mjs`); a new piece needs both its SVG and its 3D model.
- The top bar starts with the Capra Lab button (`<capra-lab-chip>`, the lab's logo and the player's
  name), then sound and help on the right.
- **Nothing under the iPhone clock**: the bar, toast and help sheet start at
  `env(safe-area-inset-top)` plus a margin. While a board is up the title shrinks so the whole
  pen fits on a 393 × 659 Safari screen.
- No `alert`/`confirm`/`prompt`. The pen is `touch-action: none` for dragging; pieces also move
  with the arrow keys. Dragging is built to survive a phone swallowing the finger-up (JC, Nov 14
  2026: today's pen "will freeze when trying to move tiles"): the drag listens on the window too, a
  drag with no news for 1.5 s gives way to a new touch, and a touchmove on the pen never scrolls the
  page. A piece that can't move shakes and the pieces that can move glow for a moment (the first
  time, a toast says so).

## Develop and test

```
node games/goat-getaway/test/goat.test.mjs     # pens, the clock, diamonds, race board, ribbons, guests
npm run build && node scripts/dev-server.mjs  # the lab at http://localhost:8790/goat-getaway/
                                              # (diamonds land in the dev server's Mind Heist store;
                                              # /goat-getaway/__clock?add=ms moves its clock)
```
