# Freeze Frame

A movie guessing game, native in Capra Lab at **capra-lab.netlify.app/freeze-frame/** (JC, Dec 31 2026: "I want a game
called Scene It. The game is a movie of a genre the player picks. It is one screen still of a movie. If they get it
right on the first try it is 15pts. If they get it wrong they get an actor name in the lead cast if they get it right
they get 10pts if they get it wrong they get the year it came out. If they get it right they get 5pts of they still get
it wrong they get 0pts... I need family movies... I want 6.0 IMDB rating and 70% rotten only movies"). He picked the
name Freeze Frame ("Scene It?" is a real game's brand) and started with one deck, Family Movie Night. Public. No server.

## The frames are words, never pictures

JC asked for the stills from IMDb, then Google, then movie trailers. None of those: the stills and trailer frames are
the studios' copyrighted pictures and photos of real actors, IMDb's terms forbid copying them, and an embedded trailer
shows its title. So each "still" is one moment from the movie written in our own words, shown on a film-strip card.
Never quote a line or a song, never name a character or a word of the title (the test checks title words), and keep
it accurate. The answer card links out to the official trailer with a YouTube search (`youtube.com/results?...`),
after the guess, never an embed.

## How it plays

- Pick a genre (deck) and who's playing: on your own 10 frames (`SOLO`), two to six players pass the phone, 5 frames
  each (`EACH`), turns rotating frame by frame.
- A frame: right on the frame alone 15, then an actor from the lead cast shows (10), then the year (5), then 0 and the
  answer (`POINTS` in `logic.mjs`). "I don't know" counts as a wrong try. The box suggests the deck's titles as you type.
- A guess is right when it's closest to this movie of every movie in the deck and within a typo or two (`isRight`);
  numbers must match, so Toy Story 2 is never 3. `also` lists other ways to type a title.
- The answer card: title, year, the star, IMDb and Rotten Tomatoes ratings (as of the check), Watch the trailer.
- A device remembers what it has seen (`ff.seen.<deck>`) and deals the unseen first, starting over when it runs out.
- The final: scores (👑), the lab's results text (🟩 first try, 🟨 with a hint, 🟥 missed, a row per player), the
  wallet (`freeze-frame`: amber a game, a shard for every frame on the first try).

## The movies (`movies.mjs`)

Every movie: **IMDb 6.0+ and Rotten Tomatoes (Tomatometer) 70%+**, JC's rule. Checked Dec 31 2026 by two separate
checkers (`checks/check-A.json`, `check-B.json`); Rotten Tomatoes was read live, IMDb mostly blocked its pages, so a
few IMDb numbers are from secondary sources (all well clear of 6.0; the lowest are Freaky Friday and Honey, I Shrunk
the Kids at about 6.3 to 6.4). Left out for the rule: Home Alone (RT 66), The Sandlot (65), Jumanji 1995 (54), Hook,
Night at the Museum, Hocus Pocus; Mrs. Doubtfire came out for sitting right at 70%. A new deck: add it to `DECKS` and
`MOVIES`, get it checked the same way, and the test asks for at least 30 movies a deck.

## Files

`index.html` (page and styles; sideways puts the frame as tall as the screen with the guessing beside it), `game.js`,
`logic.mjs` (scoring, matching, dealing), `movies.mjs`, `test/freeze-frame.test.mjs`. `scripts/build.mjs` copies the
four files to `public/freeze-frame/`. Test hook: `window.__ff`.
