// Freeze Frame's movies. JC, Dec 31 2026: "The game is a movie of a genre the player picks... I want 6.0 IMDB rating and
// 70% rotten only movies." Jan 1 2027: "Family movie night can look more like a video store. Have some Easter eggs in
// each shot to elude to the movie. The description is less wordy and they must read and look around. Make it somewhat
// general clues so it doesn't give it away. I want it to be a bit harder... Maybe they are minimalist poster instead of
// words sometimes too... I need classic movies like uncle Buck, what about Bob, My Girl. I am a huge John candy and robin
// williams fan and loved anything Christian bale." His picks: favorites under 70% get in ("Let my favorites in"), R is
// fine, decks by genre with a G deck for the kids and one R deck, "five decks of words and clues and five decks of
// minimalist movie posters", "like a movie theater with a poster or a video store shelf".
//
// We can't use the studios' stills or posters (copyright, and photos of real actors), so every frame is our own:
// the back of a rental box in our words (a vague blurb and four Scene Selections that are the Easter eggs), or a
// minimalist poster drawn by art.mjs. Jan 1 2027, JC: "I need this level of detail in the posters. The video shelf
// can't have emojis as clues. It is way too obvious."
// Each deck file says what a movie holds. pick: a staff pick, in under Rotten Tomatoes 70% (its real score shows).
import kids from './decks/kids.mjs';
import comedy from './decks/comedy.mjs';
import adventure from './decks/adventure.mjs';
import heart from './decks/heart.mjs';
import action from './decks/action.mjs';
import afterdark from './decks/afterdark.mjs';

// rated: the ratings a deck may hold (the test checks every movie against it)
export const DECKS = [
  { id: 'kids', name: 'Kids’ Matinee', blurb: 'Rated G and PG, for the little ones', emoji: '🧸', color: '#FFB703', rated: ['G', 'PG'] },
  { id: 'comedy', name: 'Comedy Classics', blurb: 'John Candy, Robin Williams and the big laughs', emoji: '😂', color: '#FB5607', rated: ['G', 'PG', 'PG-13'] },
  { id: 'adventure', name: 'Family Adventure', blurb: 'Quests, time machines and treasure maps', emoji: '🗺️', color: '#2A9D8F', rated: ['G', 'PG', 'PG-13'] },
  { id: 'heart', name: 'Heart & Tearjerkers', blurb: 'Underdogs, best friends and big games', emoji: '💛', color: '#E76F8A', rated: ['G', 'PG', 'PG-13'] },
  { id: 'action', name: 'Action & Thrills', blurb: 'Heroes, spies and plenty of Christian Bale', emoji: '💥', color: '#3A86FF', rated: ['PG', 'PG-13'] },
  { id: 'afterdark', name: 'After Dark', blurb: 'Rated R. The grown-ups’ shelf', emoji: '🌙', color: '#8338EC', rated: ['R'] },
];

export const MOVIES = { kids, comedy, adventure, heart, action, afterdark };
export const CHECKED = 'Jan 1, 2027';
