# Ball IQ

Basketball and football IQ, native in Capra Lab at **capra-lab.netlify.app/ball-iq/** (JC, Nov 29 2026: "I would like to create
a game that increases basketball IQ. For offense and defense with throw the users animated scenarios and has a
5-second countdown for them to pick the correct option. Use all official terms and start with the basics. Like what
is a cut, what is a press, etc. call it Ball IQ"). Public (not a JJ Brew). No server.

Football came the same day (JC: "Okay. Now make one for football. So ball IQ splits into asking which sport first
once both are built"): Ball IQ now opens on WHICH SPORT? (Basketball or Football, the last one played highlighted),
then that sport's menu; ⇄ on the menu goes back to the choice. Everything below holds for both sports; football's
own files are at the end.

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
  picture, reads stop inside their plays, the automatic defense behaves, the lab rules; football's camera, filmed
  through the 3D board's own framing (three.js math, no screen) in the upright and sideways boards, keeps the circled
  players (and the ball, unless it's following them) in the picture and their whole paths at the question, is well
  over 1.6x closer than the old fixed camera, and pushes in on the snap.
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

## Football

- `field.mjs`: the field and its engine (pure, run by the test). Yards: x across (a high school field, 53 1/3 wide),
  y downfield from the line of scrimmage, the offense below it attacking up. Offense ids `qb rb fb te t2 w1..w4` and
  the line `c lg rg lt rt`; defense ids in `DEF` (`de1 dt1 dt2 de2 nt wlb mlb slb ilb1 ilb2 olb1 olb2 cb1 cb2 nb db
  fs ss d1 d2`), lettered on the field by `LABEL`. Nobody moves until a beat's `snap: true` (the center's snap to the
  QB); then a defender's job (`dm` in the play, or `job` on a beat) runs: `'rush'` pushes the pocket (a sack is
  scripted with `k: 'blitz'`), `'pursue'` flows to the ball, `'man:w2'` covers a man, `'spy'` mirrors the QB, `[x, y]`
  drops to a zone and leans toward whoever comes into it. A job for a player the play doesn't have is skipped (the
  presets are shared). Routes are straight legs with sharp cuts (`round: true` for a curving run). `trailAuto` draws
  every coverage defender's drop, so the shell shows (Cover 2's two deep halves, Cover 3's thirds).
- `draw-football.js`: the field (turf stripes, yard lines and numbers with the ball on the offense's 40, the high
  school hashes, a blue line of scrimmage and a yellow line to gain; `goal: n` puts the ball n yards out with the end
  zone showing), the players (offense yellow, defense red, the center a square; `hide: 'o' | 'd'` drops one side's
  letters for the position questions) and a football. The marks are draw.js's: a route solid, motion zigzag, a pass
  dashed, a block a T, a defender's move red dots, a blitz solid red.
- `football.mjs`: the playbook. Offense: The Basics (snap, handoff, forward pass, route, block, scramble), Positions,
  Routes (the route tree), Run Plays, Formations, Pass Plays, Reads (zone read, RPO, hot route, check-down, speed
  option). Defense: The Basics (tackle, blitz, sack, interception, man and zone coverage), Positions, Fronts, Coverages
  (Cover 0–4, Tampa 2), Gaps & the Edge, Pressure, Coverage Technique. Builders: `pass({ cast, dm, routes, to, at,
  snapM, after })` and `run({ cast, dm, path, blocks, hand, ... })`; casts from `IF`, `GUN`, `ACE`, `PISTOL`, `EMPTY`,
  `TRIPS` and `D43`, `NICK`, `D34`, `DIME`, `GOAL`; coverages in `COV`. Every play is 11 on 11 (the test counts).
- **The action camera** (Dec 11 2026, JC: "It's impossible to tell what is going on in football. It needs to zoom in
  on snap. I want way closer action camera shot."). Football is filmed, not shown whole. `field.mjs` works out the
  camera's frame (`run.cam`, a box in yards) on every tick and eases toward it, so a play films the same every time:
  the heart of the formation before the snap (`CAM.PRE`), a hard push in on the snap, then tight on the ball
  (`CAM.TIGHT`), leading where it's going, turning to the receiver just before a throw. When every circled player is
  more than 13 yards from the ball at the snap (`CAM.AWAY`: a receiver's route, a corner, a deep safety), it follows
  them instead, with the last 10 yards of the route in the frame, and the ball flies in to them. At the whistle it
  pulls back to every circled player's whole path, so the full route is on screen for the answer. A play's `cam` (set
  for every term at the end of `football.mjs`) is `{ watch, see, ends }`: the circled players are always in the
  frame; `see` adds a group a question needs (`'o'`, `'d'`, `'box'` the defenders lined up within 12 yards and 8 deep,
  `'runners'` the route runners, `'dmovers'` defenders sent by hand); `ends` (a term's `wide: 'ends'`) wants the
  group only before the snap and at the whistle, so a lineup question goes close on the action in between and pulls
  back for the answer. Formations, positions, fronts and coverages are the wide ones. Man coverage sits on the
  receiver's inside hip, a step over the top, so from behind the offense both show.
- Filming it: the 3D board's football camera (`frameCam` in `board3d.js`) aims at `run.cam` every frame from behind
  the offense, tilted down 36° close up to 62° wide, never closer than 12 yards across or 7 deep (`CAM3D`);
  basketball keeps its per-play framing (`frame`, `extentOf`). The flat board (`?flat`, no WebGL) follows the same
  frame from straight above (`makeFieldView(box, run)`, never closer than 15 yards, kept on the drawn field). The
  football board is 5:4 upright.
- Progress: football keeps its own (`ball-iq.football.<handle>`, Chalk Talks seen as `f<track><level>`); basketball
  kept the keys it shipped with. The perfect-level shard's ref is `f<track><level>` for football. The results text says
  the sport: `🏈 Ball IQ · Football · Offense 3: Routes`.

## In 3D (Dec 12 2026)

JC asked for "most Capra lab games to be more realistic like You Toast" and picked Goat Getaway's mix: 3D with the lab's
ink outlines, objects easy to tell apart, a low warm key light and a cool rim light. He saw the preview and said "Put it
live".

- `board3d.js` (three.js, bundled by `scripts/build.mjs` into `public/ball-iq/board3d.js`) puts a WebGL canvas under
  each board's 2D canvas. `game.js` loads it after the page is up; `?flat`, no WebGL or any error keeps the flat
  whiteboard, which still draws exactly as before.
- Cameras: the half court from behind the play, the full court from the sideline (the attacked basket on the right),
  football from behind the offense. Each fits its region to the board with a lens shift, so the iPhone buffer and the
  full sideways screen stay as they were.
- The floor is the old `drawCourt` / `drawField` painted once into a texture. The coach's marks (trails, watch rings,
  the pack line) are drawn every frame onto a second floor texture through `opts.layer = 'floor'`; tags over heads,
  the swish ring and the calls stay on the 2D canvas through `opts.layer = 'top'`, using the view's `P3` and `head`.
- Players are merged inked 3D figures in the old team colors (offense yellow, defense red), with a stride, a defensive
  stance, a three-point stance for linemen and release animations; the ball's height follows the flight's kind.
- Same night, JC: "I think a landscape view would make everything bigger. The positions can be on the jersey where
  the number normally is so you can see the football players better." Then "Put it live". Sideways (and only with
  the 3D board, body class `b3d`), the play and Chalk Talk screens become a two-column grid: the board takes the full
  height and all the width left by a 228–262 px column holding the header, question and choices. Each play's camera
  fits the part of the floor it uses (`extentOf` in game.js runs the play ahead; `FRAME[kind].fit(ext)` in
  board3d.js). Football has no tags over heads in 3D: `drawJerseys` letters each position over the chest point
  (`view.chest`), linemen C/G/T, respecting `spec.hide`; football figures are 2.4 yd tall. True-size 3D jersey
  lettering was tried and dropped: a few pixels tall on a phone.
- The engine, plays, quiz, clock and scoring did not change: nothing in `court.mjs`, `field.mjs`, `plays.mjs` or
  `football.mjs` was touched.
