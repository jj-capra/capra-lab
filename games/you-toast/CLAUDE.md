# You Toast

A 60-second toast fireworks show, native in Capra Lab at **capra-lab.netlify.app/you-toast/** (JC, Dec 9 2026: a game
parody of duck hunt with phone motion, "not ducks or cruel", then: "Toast hunt but call it 'You Toast'. Put a sea of
toasters that glow more red as they get close to popping. Different distances and an arcade-like camera zooming into
areas that are bursting at the seams with toast. It should look like a fireworks show that gradually gets more and more
active with a grand finale. It is a timed 60 second heat. As the kids say I want it 'spamming' toast by the end.
Playfully spinning in the air. Breaking like extra crisp toast with a chance to hit it again in the air breaking it
again. Then areas have so much crumbs filling the toasters small fires break out... So far my games haven't had enough
action and bright point numbers and epic scenes."). Public (not a JJ Brew). No server. Our own parody: never the old
game's name, its dog, or its look.

## Files

- `logic.mjs`: no DOM. The field (`makeField`: about 140 toasters in ten rows from 6 to 30 feet, chrome, pastel,
  4-slot party toasters, three golden ones, the Mega Toaster at 38 ft), zones (five lanes by bearing × near/far), the
  camera (`view`, `project`: feet, a pinhole camera; the nearest row's feet sit near the bottom of the screen), launches
  (`launchFor`: the apex is a share of the sky above that toaster, gravity set from the hang time, so near and far toast
  fill the same sky and hang about as long), the show (`makeShow(seed, field)`), the toast's outline and how it cracks
  (`slicePoly`, `crack`, `shatter`), points, crumbs and fires, the share row and titles.
- `scene.js`: **the world, in 3D** (Dec 9 2026, JC: "I need this to be hyper-realistic. This isn't meeting the visual
  standards of a game Gen Z kids are playing & coming back to for more"). three.js r186, bundled with the game by
  `scripts/build.mjs` (esbuild, like Tough Sleddin). See "The 3D world" below.
- `art.js`: the 2D side: the lab's colors and lettering, the comic kit the HUD is drawn with (`comicBox`, `burstPath`),
  `bakeWord` (Bangers words and numbers baked once, with an optional glow; game.js caches them in `wordCache`), the
  crumb and spark colors.
- `audio.js`: all sound made in Web Audio: pops, the blaster, crunches (grains, higher for small bits), a chime per hit
  that climbs with the combo, multi arpeggios, loaf whoosh and firework boom with crackle, fire, the screen splat,
  countdown ticks, phase stabs, the buzzer, and a 16-step beat whose tempo (112 → 148) and layers grow with the phase.
  A compressor keeps the finale's spam in check; each kind of sound has a minimum gap. Every call is guarded.
- `game.js`: the loop, the director camera, aiming, blasting, breaking, crumbs and fires, the HUD, results, the menu's
  attract show. It hands the scene the field, the flying toast and the particles every frame (`S.frame`) and draws the
  HUD on `#cv`, a transparent canvas over the 3D one (`#gl`). `index.html`: menu, help, results.
- `test/you-toast.test.mjs`: the field, the show building (the last ten seconds over 5× the first), set pieces, one warm
  per toaster at a time, seeds repeat, arcs stay on screen, cracks add back up and are rough, points, the share, lab rules,
  and that the 3D camera draws every point within half a pixel of where the game aims (`aimCamera`).

## The heat

- **3, 2, 1, TOAST!** while the camera swoops in from high and far back. Then 60 seconds (`HEAT_SECS`).
- **Phases** (`PHASES`): Warm Up 0, Golden Brown 12, Extra Crispy 25, Burnt! 38, Grand Finale 50, each with a tape banner
  and a brass stab; the toast gets darker with them (golden → toasted → crispy → burnt) and the whole sea glows redder
  (`seaHeat`).
- **Pops** build by `RATE` (1.4 a second at the start to 28 a second at the end); every pop is scheduled ahead so its
  toaster glows red first (`warm`, 2.1 s early on down to about 1 s), rattles in the last moments, snaps its lever up
  and jolts. Set pieces are scheduled first so they keep their toasters: **volleys** (`VOLLEYS`: a zone goes off in a
  ripple, the camera flies in 1.5 s before), **toast at the lens** (from 18 s: it homes on the camera with a red
  INCOMING! ring; unblasted it splats on the screen, THWACK!, combo dropped), **loaf shells** (from 22 s: a loaf goes up
  with a sparkle trail and bursts at the top into a ring of slices and firework sparks in one color; blast it first for
  LOAF SNIPED!), **golden slices** (`GOLDEN_AT`, from the golden toasters), and the **finale**: the Mega Toaster pops six
  giant slices three times (`MEGA_POPS`), launches the grand finale loaf (`MEGA_SHELL`: 24 slices in two rings, golden
  among them), then **EVERYTHING POPS** (`ALL_POP`: every toaster in sight at once). At 60: TIME!, slow motion, YOU TOAST!
  and the score, then results.
- **Breaking** (`shatter`): a slice cracks into two or three pieces along rough lines (the pieces fit back together),
  a piece into two bits, a bit into crumbs. Pieces get a kick up and out so there's a moment to blast them again.
  Sparks fly like fireworks, crumbs fall.
- **Points** (`pointsFor`): slice 100, piece 150, bit 250, golden 2,000, loaf 1,500, lob 300; × 1 to 3 by distance
  from the lens (6 to 30 ft), × the combo (x2 at 5 hits, x3 at 15, x4 at 30, x5 at 50; `COMBO_WINDOW` 1.8 s between
  hits; a miss or a splat drops it), × 2 flaming. Several in one blast add `multiBonus` (200, 600, 1,200...) with
  DOUBLE!, TRIPLE!, QUAD!, TOASTAL CHAOS!, TOAST-ASTROPHE!; from three at once only the total floats up. Titles from
  Still Bread to Toast Legend (`titleFor`: 50k, 150k, 300k, 600k, 1M; bots playing whole heats scored about 440k
  at 4 shots a second and 65% aim, 1.6M at 7 a second and 85%).
- **Crumbs and fires**: every break and every flop drops crumbs (`CRUMBS`) into its zone and onto the nearest toaster's
  pile (drawn as a growing brown mound). A zone over `FIRE.at` (90 in the finale) sets its biggest pile's toaster
  alight, at most `FIRE.max` burning at once (16 in the finale). A burning toaster pops on its own every ~1.8 s and its
  toast is flaming (double points, embers); fires burn 6 to 9 s.

## The 3D world (`scene.js`)

- **Toasters** are built from parts (a rounded chrome or enamel body, a black base with feet, slot openings, a lever,
  a browning dial, a red LED that lights while it toasts, the heating elements, two slices standing in the slots) and
  drawn instanced: every part is one draw call for all 140. Chrome is a mirror (metalness 1, roughness 0.08), pastel
  is clear-coated enamel, golden is gold. Heat is a per-toaster attribute: the elements glow dull red to orange
  (`glowCol`), the body goes red-hot from the top down (`hot()` patches the material), and a soft glow halo sits over
  the slots. Each toaster stands in a soft contact shadow, a warm light pool spreads on the floor as it heats, and its
  crumb pile is a growing mound. Behind the field ~500 more toasters run out to the haze (`decor`), flickering with
  `seaHeat`.
- **Reflections** come from a made-up night (`env`, through PMREM): dark sky, the warm line of the glowing sea at the
  horizon, the tile floor below, a cool softbox behind the camera and strip lights at the sides, so chrome has dark
  faces and bright edges. Light: a dim hemisphere, the moon, a warm key light from behind the camera (so toast reads in
  the dark) and a pool of six point lights the scene hands to the hottest, burning or just-popped toasters near the
  camera and to bursts (`st.bursts`, from `burstLight` in game.js).
- **Toast** is the game's slice outline extruded half an inch with a bevel: the faces carry a toast picture drawn on a
  canvas (crust band, golden middle toasted darker at the edges, thousands of pores with lit lips, and a matching bump
  map), the edge a crust texture; shades are a tint (`SHADE`). Whole slices are one instanced mesh; a piece or bit is
  its own mesh, the crack polygon from `shatter` extruded the same way, so the picture lines up across the break and the
  broken faces show crumb. Slices tumble in 3D (`rot`, `flip`, `yaw`). Gold slices are metal; a loaf is its own shape.
- **Effects**: fire is a shader on a billboard (moving noise shaped into tongues, red edges, orange body, a yellow root),
  sparks are billboards stretched along their path on screen, smoke is soft noise puffs, steam puffs at a pop, crumbs
  are little lit chunks, halos add glow to slots, flames, gold, loaves and bursts. No bloom pass: it picked up every
  chrome highlight and washed the picture out.
- The floor is polished cream and charcoal tiles (canvas texture with a roughness map); fog fades the sea into warm haze;
  the sky dome has the moon, twinkling stars and a horizon that warms with the show and flashes with every burst.
- **The camera** is the game's pinhole camera exactly (`aimCamera`: level, frame shifted with `setViewOffset` so the
  horizon sits where `view` puts it), so taps land where the toast is drawn. The director (`camTarget` in game.js)
  drifts over the sea, flies in to a volley's zone (`zoneCenter`, 8.5 ft short of it), pulls back wide and higher for
  the finale; springs, a punch on the Mega Toaster, shake on big hits and booms.
- **HUD** (2D, on top): score (rolling), combo badge (x2 yellow → x5 pink, a cooling bar), the clock with a burning fuse
  under it (red in the last ten seconds, ticks), the phase tag; upright the clock sits on the right. Points float up
  glowing; words are capped at five on screen and never over the top bar; combo tiers show under the combo badge
  (`hudWord`). A blast is a glowing tracer; toast to the lens cracks the glass, smears butter and sticks crumbs that slide.
- **Quality** steps itself down when frames run long (`Q`: the 3D picture's resolution 2× → 1.5× → 1×, the particle
  cap, smoke). `window.__pinQ` holds it for tests.

## Aiming

- **The phone** (default): an air mouse. `devicemotion`'s rotation rate turned into crosshair motion around the way
  gravity points, so it works upright, sideways, or flat like a remote: turning left/right is rotation around "up",
  tilting is rotation around the screen's right edge (made level). "Up" comes from the accelerometer, its sign learned
  from `deviceorientation` whenever those angles are usable (they lock up with the phone standing exactly sideways), or
  guessed from how a phone is held. **The spin's order** (JC, Dec 9 2026: "Up and down is going left and right and right
  and left is going up and down"): the standard (and Android) hands over alpha = spin around the screen's face, beta
  around its width, gamma around its length; Safari on iPhone and iPad (every browser there) hands over x, y, z in
  that order. `motion.order` starts from the phone's kind (`APPLE`) and `checkOrder` checks it: over each tenth of a
  second gravity, seen from the phone, moves by -(spin × gravity), and only the right order agrees (a turn around
  gravity leaves it still); four net votes the other way switch it. **Swap directions** forces the other order and
  stops the check. Tilting the top toward you aims up (like looking through a window); **Flip up/down**
  reverses it. Speed: Slow / Easy / Quick / Zippy. The crosshair stops at the screen's edges, so turning past an edge
  recenters it. Tap anywhere to blast; hold to keep blasting (every 0.17 s). The crosshair turns pink and spins when
  it's over toast. iPhone asks for Motion & Orientation on START (both questions inside the tap); only a clear "denied"
  switches to tapping; no motion events by 1.6 s into the countdown also switches.
- **Your finger**: tap right on the toast (a slightly bigger blast). A mouse aims and clicks; Space blasts, arrows aim.

## The lab

- `<capra-lab-chip>` first in the menu bar; the live show plays behind the menu and the results.
- Results: the group-chat card, `🍞 You Toast · 60-second heat`, the score (👑 new best) and title, smashed · best combo ·
  aim, and a row of six ten-second stretches: 🟩 70%+ aim, 🟨 40%+, 🟥 below, ⬛ no shots, ⚡ the best stretch.
- Wallet (`you-toast` in `public/lab/wallet-catalog.mjs`): `heat` +20 amber, `best` +1 shard for a new best of
  100,000 or more. Refs are the run id.
- Bests per player in `localStorage['you-toast.best.<handle>']` (`score`, `combo`); prefs in `you-toast.prefs`.
- Scene test switches: `window.__noLights` (no point lights), `window.__dbg = { nosparks, nosmoke, nofire, nohalo, nodecals, noglow }`.
- Test hook `window.__toast`: `start()`, `skipTo(t)` (runs the heat ahead without drawing), `autoplay(on, ms)` (blasts
  whatever is up), `shoot(x, y)`, `aim`, `motion`, `world()`, `stats()`, `q(level)`.
- Not on the daily boards yet. The show comes from a seed, so a daily (one seed for everyone, the server checking a
  log of shots) would slot in: boards, a post, trophy art, `RUNS`.
