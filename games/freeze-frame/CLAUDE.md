# Freeze Frame

A movie guessing game, native in Capra Lab at **capra-lab.netlify.app/freeze-frame/** (JC, Dec 31 2026: "I want a game
called Scene It. The game is a movie of a genre the player picks. It is one screen still of a movie. If they get it
right on the first try it is 15pts. If they get it wrong they get an actor name in the lead cast if they get it right
they get 10pts if they get it wrong they get the year it came out. If they get it right they get 5pts of they still get
it wrong they get 0pts... I want 6.0 IMDB rating and 70% rotten only movies"). He picked the name Freeze Frame
("Scene It?" is a real game's brand). Public. No server.

## A video store and a movie theater (JC, Jan 1 2027)

"Family movie night can look more like a video store. Have some Easter eggs in each shot to elude to the movie. The
description is less wordy and they must read and look around. Make it somewhat general clues so it doesn't give it
away. I want it to be a bit harder." "Maybe they are minimalist poster instead of words sometimes too." "Each deck is
five decks of words and clues and five decks of minimalist movie posters with maybe one clue. I want this to feel like
a movie theater with a poster or a video store shelf." He likes that the box suggests titles as you type: keep it.

Later that night, with three minimalist fan posters as the bar: "I need this level of detail in the posters. The video
shelf can't have emojis as clues. It is way too obvious. I need you to spend a lot more time on the details."

- **The shelf** (`kind: 'shelf'`): CAPRA VIDEO's neon sign, tapes on a wooden shelf, and the tape in your hands turned
  over: the back of the box. The blurb (`c`, short and vague, fitted by `fitClue`), four **Scene Selections** (`s`,
  each 22 letters at most: small moments only a fan would catch, the Easter eggs), the rating, a made-up barcode, a BE
  KIND REWIND sticker and a price dot. No emoji anywhere on it.
- **The theater** (`kind: 'poster'`): NOW SHOWING in bulbs, red curtains, one poster in a lit frame, drawn by our own
  kit, **`art.mjs`**: flat vector art on a 200×300 sheet in the style of minimalist fan posters (layered skies,
  skylines, figures in poses, cars, ships, animals, about 80 props), with paper grain, a vignette and a billing block
  (the poster's `line` in Oswald, two billing bars, three bars across the top). `p = { L, line, ink, fade }`: `L` is
  the layers, each `[kind, ...args]` drawn in order (the kinds are `KINDS`, props `OB_KINDS`, animals `AN_KINDS`;
  `ground`, `trees`, `hills`, `sea` and friends fill down to the bottom, so only use them at a ground line), `fade`
  darkens the bottom behind the line. `drawPoster(p, id)` returns the SVG; ids are unique per poster.
- Cartoons (most of Kids' Matinee) get the places and the things in them, never the characters: a bedroom's cloud
  wallpaper, a door vault, a rose under glass, a house under balloons. Live action gets silhouettes, never a likeness.
  A famous poster isn't copied either (Jaws got barrels and a lifeguard chair, not the swimmer; E.T. got the bike on
  the lawn, not the moon).
- Render a deck to check it by eye: draw every `p` with `drawPoster` into one HTML page and screenshot it. Look for
  things hidden behind the fade or behind a filled layer, and things too small to read at phone size.
- Frames come in rounds (one frame each) and the rounds take turns, shelf then poster (`kindOf` in `logic.mjs`): ten on
  your own is five and five, and passing the phone everyone gets the same mix.
- Everything on screen is ours: no studio stills, posters, logos, characters or their names, title words (the test
  checks the blurb, the poster line and the Scene Selections, by stem: Holes can't say "hole"), quoted lines ("Anyone
  can cook" is a line, so Ratatouille's poster says something else) or lyrics. The answer card links out to the trailer with a
  YouTube search, after the guess, never an embed.

## How it plays

- Pick a shelf (deck) and who's playing: on your own 10 frames (`SOLO`), two to six players pass the phone, 5 frames
  each (`EACH`), turns rotating frame by frame.
- A frame: right on the first look 15, then an actor from the lead cast shows (10), then the year (5), then 0 and the
  answer (`POINTS`). "I don't know" counts as a wrong try. The box suggests the deck's titles as you type.
- A guess is right when it's closest to this movie of every movie in the deck and within a typo or two (`isRight`);
  numbers must match, so Toy Story 2 is never 3. `also` lists other ways to type a title (no alias shared by two movies
  in one deck).
- The answer card: title, year, rating, the star, IMDb and Rotten Tomatoes (as of `CHECKED`), a STAFF PICK sticker for
  JC's favorites, Watch the trailer.
- A device remembers what it has seen (`ff.seen.<deck>`) and deals the unseen first, starting over when it runs out.
- The final: scores (👑), the lab's results text (🟩 first try, 🟨 with a hint, 🟥 missed, a row per player), the
  wallet (`freeze-frame`: amber a game, a shard for every frame on the first try).

## The shelves (`movies.mjs`, one file a deck in `decks/`)

JC: "I just want them fit into genres and mixed in. Some for PG & PG 13 and then one for R. I want categories for kids
so G is included"; "R is fine". `DECKS[].rated` is what a deck may hold (the test checks it): Kids' Matinee (G, PG, 41),
Comedy Classics, Family Adventure, Heart & Tearjerkers (G to PG-13, 30 each), Action & Thrills (PG, PG-13, 30), After
Dark (R, 30). His classics are in: Uncle Buck, What About Bob?, My Girl, and John Candy, Robin Williams and Christian
Bale on every grown-up shelf.

The rule: **IMDb 6.0+ and Rotten Tomatoes 70%+** (`meetsRule`), except a staff pick (`pick: true`): JC, Jan 1 2027,
"Let my favorites in", so his favorites under 70% get in and their real score shows. Picks now: Uncle Buck, Spaceballs,
The Great Outdoors, Home Alone, Night at the Museum, Jumanji, Hook, Newsies, My Girl, Patch Adams, Bicentennial Man,
Reign of Fire, Thor: Love and Thunder, American Psycho, Vice, Public Enemies, Equilibrium. Left out for IMDb under 6.0:
Flubber.

How the numbers were checked: the Dec 31 2026 deck by two checkers (`checks/`). On Jan 1 2027, Rotten Tomatoes' own
ranked guides for Robin Williams, Christian Bale and John Candy, its '90s blockbusters guide, and RT pages for What
About Bob?, Splash and My Girl. The other new titles' scores are as known then, all well clear of 70% but the closest
(Interstellar 73, Gladiator and Pirates 80): **give those a live check** before trusting the exact numbers, and IMDb
numbers are approximate (all clear of 6.0; the lowest are the picks Reign of Fire and Thor: Love and Thunder at 6.2).
A new movie: its deck file, a blurb, four Scene Selections, a drawn poster (rendered and looked at), checked ratings.

## Files

`index.html` (page and styles; sideways puts the scene as tall as the screen with the guessing beside it), `game.js`
(`paintScene`, `fitClue`, `barcode`), `art.mjs` (the poster kit), `logic.mjs` (scoring, matching, dealing, `kindOf`, `meetsRule`), `movies.mjs`, `decks/*.mjs`,
`test/freeze-frame.test.mjs`. `scripts/build.mjs` copies them to `public/freeze-frame/`. Test hook: `window.__ff`.
