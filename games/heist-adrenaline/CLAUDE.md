# Heist Adrenaline

A night-vision break-in at the precinct's evidence room, native in Capra Lab at **capra-lab.netlify.app/heist-adrenaline/**
(JC, Nov 28 2026: "I want to being the mind heist game called heist adrenaline to Capra Lab but rebranded as a game
trying to break into the evidence room and steal evidence without the guards catching you. You created this game
before we turned mind heist to just trivia."). Public (not a JJ Brew). No server.

It is Mind Heist's maze from Sept 2026 (`public/maze-sim.mjs` and `public/adrenaline.html` in the old Mind Heist
folder on JC's computer), moved over whole: the same simulation, the same two panels, the same stick and one button.
What changed is the theme (a school science block became the evidence room), the lab's menu and results, and the
money: no buy-in, no tickets, no Stash; the lab wallet pays instead.

## Files

- `sim.mjs`: the whole game, deterministic (mulberry32 from the seed, a fixed 1/60 s step, squared distances, never
  trig in an outcome). `Sim(seed, diff)`, `step(dir, go)`, `log` (`[frame, dir, go]` at every input change) and
  `replayRun(seed, diff, log)` that plays a log back move for move. Item ids are the old ones (`register`, `case`,
  `safe`, `plan`, `flash`, `cuffs`); only their labels are the evidence room's (`ITEM_KINDS`). Keep the math exact:
  the replay is what a daily board would check.
- `game.js`: the view and the controls. It reads the sim and paints it; it decides nothing.
- `index.html`: menu, help, rotate overlay, results.
- `theme.mp3`: JC's adrenaline theme (menus and between break-ins). In play a WebAudio bed that speeds up when a guard
  has seen you. Every sound call is guarded: the sound can never stop the game.
- `test/heist-adrenaline.test.mjs`: the maze's own checks (every door and item reachable, guard counts, the item mix,
  deterministic replay, pickups hold the floor, a door waits for an answer, the cage needs the key, the uniform) plus
  the lab's (labels, `replayRun`, the wallet entry, the page's lab rules).
- `floor3d.js`: the floor plan in 3D (three.js, bundled by the build): walls, furniture, the 3D thief and guards, the
  street outside, lights and shadows. It draws under `game.js`'s canvas, never decides anything, and without WebGL the
  comic plan draws as before.
- Built by `scripts/build.mjs` (`buildHeistAdrenaline`) into `public/heist-adrenaline/`.

## The game

- **Three break-ins a game.** Each one is a new floor with one more guard than the last. Easy 15×9 with 1 guard and
  82 s, Medium 19×11 with 2 and 78 s, Hard 23×13 with 3 and 74 s (`DIFF`). Harder is a bigger floor and less time.
- **On the floor:** three evidence shelves (one has the cage key taped to it), an evidence locker, the evidence cage
  (needs the key: "Locked. Find the cage key."), the floor plan (lights the true way out), a road flare (blinds the
  nearest guard 6 s), zip cuffs (take a guard who hasn't seen you, then you wear his uniform for 12 s and guards look
  straight through you).
- **Four doors, one way out.** The true one is the loading dock; the others are the front desk, the holding cells and
  the briefing room. Walking into a door stops you at it ("The way out" / "Not this one" / "A door"): OPEN IT or TURN
  BACK. The clock runs while you think; the guards hold. A wrong door ends the whole game and the bag is gone.
- **A pickup holds the floor** (110 frames or until OK) and shows what you found.
- **Caught or out of time** drops what's in the bag; the next break-in starts. What got out the door is the score.
- Score is in **pts** (the sim's values are the old dollar rolls, shown as points).

## The screen

- **Sideways only for play.** Upright shows "TURN YOUR PHONE" and the floor holds (a finished game still goes to
  results). Menus and results work both ways (two columns sideways, `.col` wrappers).
- The big panel is the floor plan (tap ALL · TAP TO ZOOM for a close-up that follows you); a ring marks you at the
  whole-floor scale. Beside it the night vision: a raycast corridor of the same grid, a guard's torch blooms the tube
  and one on top of you whites it out (WHITED OUT · READ THE PLAN). Under it the numbers and a radar that sweeps every
  4 s and blips guards as it passes.
- Stick floats to the thumb in the left gutter, the button in the right (GO, OK, OPEN, CUFF, FLARE). Presses queue
  (up to 3) so a quick tap between frames still counts. Tap zones are staged and swapped in once a frame finishes.
- HUD and gutters sit inside the safe areas (`#safe` probe); the stage is `var(--lab-h, 100%)` and sized by a
  ResizeObserver, since fill.js stretching it sends no resize event.

## The lab

- `<capra-lab-chip>` first in the menu bar.
- Results: the group-chat card, `🚨 Heist Adrenaline · <Floor> floor`, a line per break-in, `Total N pts` (👑 new
  best), and a row of 🟩 out with evidence, 🟨 out empty, 🟥 caught or wrong door, ⬛ out of time.
- Wallet (`heist-adrenaline` in `public/lab/wallet-catalog.mjs`): `run` +20 amber a game, `best` +1 shard for a new
  best on that floor of 60 pts or more. Refs are the run id.
- Bests per player per floor in `localStorage['heist-adrenaline.best.<handle>']`; sound and floor in
  `heist-adrenaline.prefs`.
- Test hook: `window.__heist` (`sim()`, `mode()`, `input`, `start()`, `press()`, `results()`, `zoom(on)`, `fx()`).
- Not on the daily boards yet. The sim already replays from its input log, so a daily (one seed for everyone, the
  server replaying the log as it does Tough Sleddin's) would slot in: boards, a post, trophy art, `RUNS`.

## The look

Since Dec 11 2026 the floor is 3D with the lab's ink outlines (JC: "I need most Capra lab games to be more realistic like
You Toast", in Goat Getaway's mix of 3D and comic ink: "Put it live"), drawn by `floor3d.js` under the comic canvas: thin
shoulder-high walls, a bigger maze, detailed 3D people (the thief in beanie, goggles, purple hoodie and backpack; guards
in caps with badges, duty belts and flashlights), red wall sirens and a flashing cruiser when a guard has you, and the
street outside (alley, dumpsters, the teal getaway van, parked cars, streetlights). The camera follows close and always
keeps the thief clear of the night-vision inset and the map (`OUT_X`/`OUT_Z` of street past the walls). Light stops at
walls: the guards' torches cast real shadows and the lamps' pools and the light round the thief are traced to the walls
(`sight`, `wallAt` in `game.js`). Only the key light and the four torches throw shadows: a try with shadows on the sirens
and a light carried by the thief went dark on JC's iPhone and flattened the thief (JC: "Ever since you went too dark the
thief lost all of their detail. The item colors have been washed out."), so keep it that way, and keep any glow off the
items' colours. On a slow phone it shrinks shadow maps and pixel ratio, never below 1.3, and never drops the people.


Since Dec 4 2026 the lab's comic look (JC: "Redesign Heist Adrenaline to match the other game aesthetics"), all of it
in `game.js` (the sim is untouched): the night with halftone dots behind everything; the floor plan a board in a
frame like Goat Getaway's pen (indigo checker, flat slate walls inked only where they meet the floor, comic torch beams
with halftone in them, cream doors: ? until the plan is read, then a green EXIT and red crosses); people and furniture
with ink outlines (the thief in a beanie with green goggles as on the menu's picture, guards in blue, red once they've
seen you with a "!" over them); the night vision a rounded panel with its caption tab; the numbers on a cream card;
the top three badges (score, a yellow narration box, the clock that turns red); a yellow button and cream stick.
Moments get sound-effect bursts (`sfx`, `fx` from the hooks in `tick()`: HEY!, FWOOSH!, SNIK!, WHITED OUT!; BUSTED!,
ESCAPED!, TIME!, WRONG DOOR! between break-ins); "Locked" is a speech bubble. Kit: `comicBox`, `caption`, `chroma`,
`burst`, `sfx`, `bubble`, `dots`. The lights-out mask stays (`rgba(10,5,26,.42)`): darkness is the game.

## Our own art

Everything is drawn here (canvas and inline SVG). Mind Heist's old splash photo (`maze-splash.jpg`, a chemistry lab)
was left behind; the menu's evidence-room picture is drawn in the page. No real police department's name, badge or
marks.
