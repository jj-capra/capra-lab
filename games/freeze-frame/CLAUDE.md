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

- **The shelf** (`kind: 'shelf'`): CAPRA VIDEO's neon sign, tapes on a wooden shelf, one box turned face out with the
  clue (`c`, short and vague, fitted to the box by `fitClue`), two props on the shelf and a sticker on the box: the
  three Easter eggs (`e`, emoji of things from the movie). The answer card lists the eggs afterward.
- **The theater** (`kind: 'poster'`): NOW SHOWING in bulbs, red curtains, one poster in a lit frame: flat one-color
  shapes made from emoji (`.sil`: the glyph drawn as a silhouette with `color: transparent; text-shadow`), laid out by
  `p = [background, ink, shapes, line]`, each shape `[emoji, x %, y %, size % of the poster's width, color?, turn°?]` in
  the top 80% of the poster, the line at the bottom like a billing block.
- Frames come in rounds (one frame each) and the rounds take turns, shelf then poster (`kindOf` in `logic.mjs`): ten on
  your own is five and five, and passing the phone everyone gets the same mix.
- Everything on screen is ours: no studio stills, posters, logos, characters' names, title words (the test checks
  the clue and the poster line), quoted lines or lyrics. A famous poster's layout isn't copied either (Jaws got
  barrels, not the swimmer; Shawshank got the hammer, not the rain). The answer card links out to the trailer with a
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
  JC's favorites, the Easter eggs, Watch the trailer.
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
A new movie: its deck file, a clue, three eggs, a poster, checked ratings.

## Files

`index.html` (page and styles; sideways puts the scene as tall as the screen with the guessing beside it), `game.js`
(`paintScene`, `fitClue`), `logic.mjs` (scoring, matching, dealing, `kindOf`, `meetsRule`), `movies.mjs`, `decks/*.mjs`,
`test/freeze-frame.test.mjs`. `scripts/build.mjs` copies them to `public/freeze-frame/`. Test hook: `window.__ff`.
