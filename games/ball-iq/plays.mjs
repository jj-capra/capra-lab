// Ball IQ's playbook (Capra Lab, Nov 29 2026). JC: "a game that increases basketball IQ. For offense and defense
// with throw the users animated scenarios and has a 5-second countdown for them to pick the correct option. Use all
// official terms and start with the basics. Like what is a cut, what is a press, etc. call it Ball IQ".
//
// Two tracks, a ladder of levels each, the basics first. A term is its official name, what it means (def), the
// question its play asks (q), who to watch, and the play itself (see court.mjs for the cast and beats). A term with a
// `read` also asks the game-speed question: the play stops at the moment of the decision and asks what's right, then
// plays out. `opts` replaces the level's other terms as the choices; `not` keeps a too-close term out of them.
// Coordinates are feet on a high school court: x across (-25 to 25), y out from the baseline (the basket at 5.25).

const c = (base, over) => ({ ...base, ...over });
const FIVE = { 1: 'top', 2: 'lw', 3: 'rw', 4: 'lc', 5: 'rc' };     // five-out
const FOUR1 = { 1: 'top', 2: 'lw', 3: 'rw', 4: 'lc', 5: 'rb' };    // four-out, one-in
const PNR = { 1: 'top', 2: 'lw', 3: 'rc', 4: 'lc', 5: 'rb' };      // room for a ball screen at the top
const SWING = [{ t: 450 }, { t: 650, p: '2' }, { t: 650, p: '4' }, { t: 650, p: '2' }, { t: 650, p: '1' }, { t: 650, p: '3' }, { t: 500 }];
const PICK = (who = '5') => ({ t: 750, m: { [who]: { to: [3, 23.3], k: 'screen', on: 'x1' } } });
const OFF_PICK = { 1: { to: [12, 19.5], via: [[4.8, 27]] } };
const PRESS_O = { 4: [3, 85.3], 1: [-9, 75], 2: [11, 77], 3: [-20, 52], 5: [5, 39] };   // a press break: two guards back, one at half court, one deep
// a press reads best right after the inbound, so its plays stop there
const PRESS_BEATS = [{ t: 700 }, { t: 700, m: { 1: [-13, 77] } }, { t: 750, p: ['4', '1'] }, { t: 800 }];
const zoneSwing = (d) => ({ cast: FIVE, d, ball: '1', beats: SWING });

export const TRACKS = {
  o: {
    name: 'Offense', icon: '🏀',
    levels: [
      {
        name: 'The Basics', blurb: 'Cut, screen, post up, drive',
        intro: 'Start here. These are the moves every offense is built from.',
        terms: [
          { id: 'cut', name: 'Cut', def: 'A quick move without the ball to get open, usually toward the basket.', q: 'What did ② just do without the ball?', watch: ['2'],
            play: { cast: FOUR1, d: 'man', ball: '1', beats: [{ t: 500 }, { t: 950, m: { 2: ['rim', 'cut'] }, call: { 2: 'CUT' } }, { t: 550, p: '2' }, { t: 600, shot: true }] } },
          { id: 'screen', name: 'Screen', def: 'Standing still in a defender’s path so a teammate can get free. Also called a pick.', q: 'What did ⑤ just set?', watch: ['5'],
            play: { cast: FOUR1, d: 'man', ball: '1', beats: [{ t: 450 }, PICK(), { t: 1000, m: { ...OFF_PICK, x1: { to: [4.2, 21], via: [[1.2, 21.6]], k: 'walk' } }, call: { 5: 'SCREEN' } }, { t: 500, m: { x1: 'man' } }] } },
          { id: 'post', name: 'Post up', def: 'Set up close to the basket with your back to it, hold off your defender, and call for the ball.', q: 'What is ⑤ doing on the block?', watch: ['5'],
            play: { cast: { 1: 'top', 2: 'lw', 3: 'rw', 4: 'rc', 5: [-11, 13] }, d: 'man', ball: '2', beats: [{ t: 400 }, { t: 900, m: { 5: ['lb', 'cut'] }, call: { 5: 'POST UP' } }, { t: 400 }, { t: 650, p: '5' }, { t: 700, m: { 5: [-4.5, 6.8] } }, { t: 550, shot: true }] } },
          { id: 'drive', name: 'Drive', def: 'Attack the basket off the dribble.', q: 'What did ① just do?', watch: ['1'],
            play: { cast: FIVE, d: 'man', ball: '1', beats: [{ t: 450 }, { t: 1100, m: { 1: { to: [-2.5, 8], via: [[-2.5, 18]] }, x1: { to: [-1, 14], k: 'walk' } }, call: { 1: 'DRIVE' } }, { t: 550, shot: true }] } },
          { id: 'break', name: 'Fast break', def: 'Push the ball up the floor fast to score before the defense gets back.', q: 'What is the offense running?', watch: [],
            play: { court: 'full', cast: { 5: [2, 79], 1: [-12, 70], 2: [-19, 74], 3: [19, 74], 4: [7, 77], x1: [-6, 66], x2: [-12, 76], x3: [10, 72], x4: [4, 70], x5: [-2, 74] }, ball: '5',
              beats: [{ t: 300 }, { t: 550, p: '1' }, { t: 1500, m: { 1: [0, 28], 2: { to: [-21, 22], via: [[-21, 50]] }, 3: { to: [21, 22], via: [[21, 50]] }, x1: { to: [0, 48], k: 'walk' }, x2: { to: [-8, 60], k: 'walk' }, x3: { to: [8, 58], k: 'walk' }, x4: { to: [3, 56], k: 'walk' }, x5: { to: [-3, 64], k: 'walk' } }, cap: 'FAST BREAK' }, { t: 650, p: '2', m: { 2: [-6, 9] } }, { t: 500, shot: true }] } },
          { id: 'oreb', name: 'Offensive rebound', def: 'Crash the glass and grab your own team’s missed shot.', q: 'What did ④ just do?', watch: ['4'],
            play: { cast: FIVE, d: 'man', ball: '2', beats: [{ t: 450 }, { t: 900, shot: 'miss', m: { 4: { to: [-3.5, 7], w: [0.3, 1] } }, call: { 4: 'CRASH' } }, { t: 450, p: ['hoop', '4'] }, { t: 550, shot: true }] } },
        ],
      },
      {
        name: 'Spots on the Floor', blurb: 'Wing, elbow, block, corner',
        intro: 'Coaches call out spots. Know them and you always know where to go.',
        terms: [
          ['paint', 'Paint', 'The painted rectangle from the baseline to the free-throw line. Also called the lane or the key. On offense you can’t stay in it more than 3 seconds.', 'mid'],
          ['block', 'Block', 'The small square on each side of the lane, closest to the basket: home of the low post.', 'rb'],
          ['elbow', 'Elbow', 'Where the free-throw line meets the side of the lane.', 're'],
          ['wing', 'Wing', 'Out on the side of the floor, about even with the free-throw line, near the three-point line.', 'rw', 'rc'],
          ['corner', 'Corner', 'Where the baseline meets the sideline, behind the three-point line: the shortest three on the floor.', 'rc'],
          ['topkey', 'Top of the key', 'Straight out from the basket, at the top of the three-point arc.', 'top', 'rw', { 1: 'ls' }],
          ['shortc', 'Short corner', 'On the baseline between the block and the corner, inside the three-point line.', 'rsc'],
        ].map(([id, name, def, to, from = 'rw', over = {}]) => ({ id, name, def, q: 'Where did ③ go?', watch: ['3'],
          play: { cast: c({ 1: 'top', 2: 'lw', 4: 'lc', 5: 'lb', 3: from }, over), d: 'man', ball: '1', beats: [{ t: 450 }, { t: 1000, m: { 3: [to, 'cut'] }, call: { 3: name.toUpperCase() } }, { t: 600, p: '3' }, { t: 600 }] } })),
      },
      {
        name: 'Cuts', blurb: 'Backdoor, V-cut, give-and-go',
        intro: 'A cut is a quick move without the ball to get open. Each kind has a name.',
        terms: [
          { id: 'basketcut', name: 'Basket cut', def: 'A hard cut straight to the basket, looking for the ball.', q: 'What cut did ② make?', watch: ['2'],
            play: { cast: FIVE, d: 'man', ball: '1', beats: [{ t: 500 }, { t: 900, m: { 2: ['rim', 'cut'] }, call: { 2: 'BASKET CUT' }, p: ['1', '2', 'bounce'], pw: [0.5, 1] }, { t: 550, shot: true }] } },
          { id: 'giveandgo', name: 'Give-and-go', def: 'Pass to a teammate, then cut to the basket for the return pass.', q: 'What did ① just run?', watch: ['1'],
            play: { cast: FIVE, d: 'man', ball: '1', beats: [{ t: 400 }, { t: 700, p: '2' }, { t: 950, m: { 1: { to: 'rim', via: [[2.5, 24]] }, x1: { to: [-2, 15], k: 'walk' } }, call: { 1: 'GIVE & GO' }, p: ['2', '1'], pw: [0.55, 1] }, { t: 550, shot: true }] },
            read: { q: '① just passed to ②, and X1 turned to watch the ball. What should ① do?', opts: ['Give-and-go cut', 'Stand and watch', 'Set a down screen', 'Spot up in the corner'], stop: 2, why: 'X1 lost sight of you. Cut to the basket right away: your teammate gives it right back.' } },
          { id: 'backdoor', name: 'Backdoor cut', def: 'When your defender overplays the pass (denies), cut behind him to the basket.', q: 'What cut did ② make?', watch: ['2'],
            play: { cast: c(FIVE, { x2: [-13.8, 20.6] }), d: 'man', ball: '1', beats: [{ t: 400 }, { t: 600, m: { 2: [-19.5, 22.5], x2: { to: [-15.6, 23.2], k: 'walk' } }, call: { x2: 'DENY' } }, { t: 950, m: { 2: { to: 'rim', via: [[-12.5, 13]] }, x2: { to: [-14.2, 19.5], k: 'walk' } }, call: { 2: 'BACKDOOR' }, p: ['1', '2', 'bounce'], pw: [0.45, 1] }, { t: 550, shot: true }] },
            read: { q: 'X2 is denying ②, his arm in the passing lane. What should ② do?', opts: ['Backdoor cut', 'Keep popping out higher', 'Stand still and call for it', 'Set a screen for ①'], stop: 2, why: 'A defender overplaying the pass has given up the basket. Go behind him.' } },
          { id: 'vcut', name: 'V-cut', def: 'Walk your defender toward the basket, then plant and push hard back out to get open. The path makes a V.', q: 'What cut did ② make?', watch: ['2'],
            play: { cast: FIVE, d: 'man', ball: '1', beats: [{ t: 400 }, { t: 900, m: { 2: [-12.5, 10.5] } }, { t: 550, m: { 2: [-19, 20.5] }, call: { 2: 'V-CUT' } }, { t: 550, p: '2' }, { t: 500 }] } },
          { id: 'lcut', name: 'L-cut', def: 'From the block, walk up the lane line to the elbow, then cut hard out to the wing. The path makes an L.', q: 'What cut did ② make?', watch: ['2'],
            play: { cast: c(FIVE, { 2: 'lb' }), d: 'man', ball: '1', beats: [{ t: 400 }, { t: 950, m: { 2: [-7.5, 19] } }, { t: 550, m: { 2: [-18, 19.5] }, call: { 2: 'L-CUT' } }, { t: 550, p: '2' }, { t: 500 }] } },
          { id: 'flash', name: 'Flash cut', def: 'A quick cut from the help side into the high post or the lane, toward the ball.', q: 'What cut did ⑤ make?', watch: ['5'],
            play: { cast: { 1: 'ls', 2: 'lw', 3: 'rw', 4: 'lc', 5: 'rb' }, d: 'man', ball: '2', beats: [{ t: 500 }, { t: 700, m: { 5: [-3, 16.5] }, call: { 5: 'FLASH' } }, { t: 550, p: '5' }, { t: 550 }] } },
        ],
      },
      {
        name: 'Passing', blurb: 'Skip, entry, outlet, drive and kick',
        intro: 'Every pass has a name: how it travels and where it goes.',
        terms: [
          { id: 'bounce', name: 'Bounce pass', def: 'A pass that hits the floor once on the way, about two-thirds of the way to the receiver.', q: 'What kind of pass did ① throw?', watch: ['1'],
            play: { cast: FIVE, d: 'man', ball: '1', beats: [{ t: 400 }, { t: 950, m: { 3: ['rim', 'cut'] }, p: ['1', '3', 'bounce'], pw: [0.4, 1] }, { t: 550, shot: true }] } },
          { id: 'lob', name: 'Lob pass', def: 'A high, soft pass over the defense. Caught in the air and finished, it’s an alley-oop.', q: 'What kind of pass did ① throw?', watch: ['1'],
            play: { cast: c(FOUR1, { x5: [5.4, 10.8] }), d: 'man', ball: '1', beats: [{ t: 500 }, { t: 1150, m: { 5: [1.5, 6.6] }, p: ['1', '5', 'lob'], pw: [0.15, 1] }, { t: 500, shot: true }] } },
          { id: 'skip', name: 'Skip pass', def: 'A pass that skips the next teammate and goes all the way to the far side of the floor, often over a zone.', q: 'What kind of pass did ② throw?', watch: ['2'],
            play: { cast: FIVE, d: 'z23', ball: '2', beats: [{ t: 700 }, { t: 1000, p: '5' }, { t: 700 }] } },
          { id: 'reversal', name: 'Ball reversal', def: 'Moving the ball from one side of the floor to the other, usually through the top, to make the defense shift.', q: 'What did the offense just do?', watch: [],
            play: { cast: FIVE, d: 'man', ball: '2', beats: [{ t: 450 }, { t: 700, p: '1' }, { t: 700, p: '3' }, { t: 600 }] } },
          { id: 'entry', name: 'Post entry pass', def: 'A pass into the post player, usually from the wing.', q: 'What pass did ② make?', watch: ['2'],
            play: { cast: { 1: 'top', 2: 'lw', 3: 'rw', 4: 'lc', 5: 'lb', x5: [-6.2, 6.6] }, d: 'man', ball: '2', beats: [{ t: 500 }, { t: 700, p: '5' }, { t: 700 }] } },
          { id: 'outlet', name: 'Outlet pass', def: 'The first pass after a defensive rebound, out to a guard on the side to start the break.', q: 'What pass did ⑤ make after the rebound?', watch: ['5'],
            play: { court: 'full', cast: { 5: [1, 78], 1: [-20, 66], 2: [-9, 70], 3: [15, 70], 4: [7, 76], x2: [-12, 73], x3: [10, 73], x5: [-3, 76] }, ballAt: 'hoop2',
              beats: [{ t: 300 }, { t: 550, p: ['hoop2', '5'] }, { t: 200 }, { t: 700, p: '1', call: { 5: 'OUTLET' } }, { t: 900, m: { 1: [-15, 52] } }] } },
          { id: 'kick', name: 'Drive and kick', def: 'Drive into the lane to pull in a help defender, then pass out to the open shooter.', q: 'What did ① just do?', watch: ['1'], not: ['Drive and dish'],
            play: { cast: FIVE, d: 'man', ball: '1', beats: [{ t: 400 }, { t: 900, m: { 1: { to: [-3, 14] }, x4: { to: [-6.5, 12], w: [0.3, 1] } }, call: { x4: 'HELP' } }, { t: 550, p: '4', call: { 1: 'KICK' } }, { t: 650, m: { x4: { to: [-17.5, 5], ease: 'out' } }, shot: true, sw: [0.2, 1] }] } },
          { id: 'dish', name: 'Drive and dish', def: 'Drive, draw the big man’s help, and drop the ball off to the teammate he left by the basket.', q: 'What did ① just do?', watch: ['1'], not: ['Drive and kick'],
            play: { cast: c(FIVE, { 5: 'rh' }), d: 'man', ball: '1', beats: [{ t: 400 }, { t: 900, m: { 1: { to: [-1.5, 12] }, x5: { to: [-0.5, 9], w: [0.3, 1] } }, call: { x5: 'HELP' } }, { t: 500, p: ['1', '5', 'bounce'], call: { 1: 'DISH' } }, { t: 500, shot: true }] } },
        ],
      },
      {
        name: 'Screens', blurb: 'Down, back, cross, flare',
        intro: 'A screen (a pick) frees a teammate by getting in his defender’s way. Where it’s set gives it its name.',
        terms: [
          { id: 'ballscreen', name: 'On-ball screen', def: 'A screen set on the defender of the player with the ball. Also called a ball screen.', q: 'What kind of screen did ⑤ set?', watch: ['5'],
            play: { cast: PNR, d: 'man', ball: '1', beats: [{ t: 450 }, PICK(), { t: 1000, m: { ...OFF_PICK, x1: { to: [4.2, 21], via: [[1.2, 21.6]], k: 'walk' } }, call: { 5: 'BALL SCREEN' } }, { t: 500, m: { x1: 'man' } }] } },
          { id: 'down', name: 'Down screen', def: 'An off-ball screen set by a player moving down toward the baseline, so a teammate can come up and out.', q: 'What kind of screen did ④ set?', watch: ['4'],
            play: { cast: { 1: 'top', 2: 'lb', 3: 'rw', 4: 'lw', 5: 'rc', x2: [-5.4, 9] }, d: 'man', ball: '1', beats: [{ t: 400 }, { t: 850, m: { 4: { to: [-7.4, 11.4], k: 'screen', on: 'x2' } }, call: { 4: 'DOWN SCREEN' } }, { t: 900, m: { 2: { to: [-17.5, 19.5], via: [[-9.8, 11.8]] }, x2: { to: [-5.6, 10.1], k: 'walk' } } }, { t: 550, p: '2' }, { t: 400, m: { x2: 'man' } }] } },
          { id: 'back', name: 'Back screen', def: 'An off-ball screen set behind a defender, on his basket side, so the cutter can go to the basket.', q: 'What kind of screen did ⑤ set?', watch: ['5'],
            play: { cast: { 1: 'top', 2: 'lw', 3: 'rw', 4: 'lc', 5: 'le', x2: [-14.6, 16.4] }, d: 'man', ball: '1', beats: [{ t: 400 }, { t: 800, m: { 5: { to: [-12.4, 14.6], k: 'screen', on: 'x2' } }, call: { 5: 'BACK SCREEN' } }, { t: 1050, m: { 2: { to: 'rim', via: [[-12.8, 17.8], [-8.5, 11.5]] }, x2: { to: [-14.2, 15.6], k: 'walk' } }, p: ['1', '2', 'lob'], pw: [0.35, 1] }, { t: 500, shot: true }] } },
          { id: 'cross', name: 'Cross screen', def: 'A screen set across the lane, from one block to the other, for a post player.', q: 'What kind of screen did ④ set?', watch: ['4'],
            play: { cast: { 1: 'top', 2: 'lw', 3: 'rw', 4: 'lb', 5: 'rb', x5: [5, 7] }, d: 'man', ball: '2', beats: [{ t: 400 }, { t: 900, m: { 4: { to: [3.1, 8.2], k: 'screen', on: 'x5' } }, call: { 4: 'CROSS SCREEN' } }, { t: 800, m: { 5: { to: 'lb', via: [[1.6, 10.6]] }, x5: { to: [4.7, 8.9], k: 'walk' } } }, { t: 550, p: '5' }, { t: 400 }] } },
          { id: 'flare', name: 'Flare screen', def: 'A screen that lets the shooter drift away from the ball, toward the sideline, for an open shot.', q: 'What kind of screen did ④ set?', watch: ['4'],
            play: { cast: { 1: 'rs', 2: 'ls', 3: 'rw', 4: 'le', 5: 'rc', x2: [-7, 22] }, d: 'man', ball: '1', beats: [{ t: 400 }, { t: 800, m: { 4: { to: [-5.2, 23.4], k: 'screen', on: 'x2' } }, call: { 4: 'FLARE' } }, { t: 900, m: { 2: [-19.5, 20.5], x2: { to: [-6.4, 22.6], k: 'walk' } } }, { t: 700, p: '2' }, { t: 600, shot: true }] } },
          { id: 'stagger', name: 'Staggered screens', def: 'Two screens in a row, one after the other, for the same cutter.', q: 'What did ④ and ⑤ set for ②?', watch: ['4', '5'],
            play: { cast: { 1: 'top', 2: [0, 7], 3: 'rw', 4: [-11, 15.5], 5: [-7.5, 10], x2: [1.2, 8.6] }, d: 'man', ball: '1', beats: [{ t: 500, m: { 5: { to: [-7.2, 10.3], k: 'screen', on: 'x2' }, 4: { to: [-11.2, 15.8], k: 'screen', on: 'x2' } }, call: { 5: 'SCREEN 1', 4: 'SCREEN 2' } }, { t: 1200, m: { 2: { to: [-19, 21.5], via: [[-4, 8.6], [-9.4, 12.2], [-13.8, 17.6]], ease: 'lin' }, x2: { to: [-6, 12], via: [[-3.6, 9.6]], k: 'walk' } } }, { t: 550, p: '2' }, { t: 500, shot: true }] } },
          { id: 'curl', name: 'Curl cut', def: 'Coming off a screen, wrap tight around the screener and cut to the basket instead of popping out.', q: 'How did ② come off the screen?', watch: ['2'],
            play: { cast: { 1: 'top', 2: 'lb', 3: 'rw', 4: 'lw', 5: 'rc', x2: [-5.5, 9] }, d: 'man', ball: '1', beats: [{ t: 400 }, { t: 800, m: { 4: { to: [-8.6, 13], k: 'screen', on: 'x2' } } }, { t: 500, m: { 2: [-10.8, 11.4], x2: { to: [-8.2, 9.2], k: 'walk' } } }, { t: 950, m: { 2: { to: [-3, 8.5], via: [[-11.6, 14.6], [-7.4, 16.2]] }, x2: { to: [-10.2, 11.8], k: 'walk' } }, call: { 2: 'CURL' }, p: ['1', '2', 'bounce'], pw: [0.5, 1] }, { t: 500, shot: true }] },
            read: { q: 'X2 is chasing ② from behind as he comes off the screen. What should ② do?', opts: ['Curl to the basket', 'Fade to the corner', 'Pop out to the wing', 'Post up on the block'], stop: 3, why: 'A defender trailing behind you can’t stop a curl: wrap tight around the screener and go to the rim.' } },
        ],
      },
      {
        name: 'Pick and Roll', blurb: 'Roll, pop, slip, reject',
        intro: 'The pick and roll is the most-run play in basketball: a ball screen, then the screener rolls to the rim or pops out.',
        terms: [
          { id: 'pnr', name: 'Pick and roll', def: 'A ball screen, then the screener rolls to the basket for a pass.', q: 'What did ① and ⑤ just run?', watch: ['1', '5'],
            play: { cast: PNR, d: 'man', ball: '1', beats: [{ t: 400 }, PICK(), { t: 900, m: { ...OFF_PICK, x1: { to: [4.4, 21.2], via: [[1.4, 21.8]], k: 'walk' }, x5: { to: [8, 21], k: 'walk' } }, call: { 5: 'PICK' } }, { t: 850, m: { 5: [1.5, 8.5], x5: 'man' }, call: { 5: 'ROLL' }, p: ['1', '5', 'bounce'], pw: [0.45, 1] }, { t: 500, shot: true }] } },
          { id: 'pnp', name: 'Pick and pop', def: 'A ball screen, then the screener steps out (pops) to the three-point line for a jump shot.', q: 'What did ① and ④ just run?', watch: ['1', '4'],
            play: { cast: { 1: 'top', 2: 'lw', 3: 'rc', 4: 're', 5: 'lb' }, d: 'man', ball: '1', beats: [{ t: 400 }, PICK('4'), { t: 900, m: { ...OFF_PICK, x1: { to: [4.4, 21.2], via: [[1.4, 21.8]], k: 'walk' }, x4: { to: [3.5, 16.5] } }, call: { 4: 'PICK' } }, { t: 700, m: { 4: [-6, 26] }, call: { 4: 'POP' } }, { t: 600, p: '4' }, { t: 500, shot: true }] } },
          { id: 'slip', name: 'Slip the screen', def: 'The screener cuts to the basket before making contact, often when the defenders jump out early.', q: 'What did ⑤ just do?', watch: ['5'],
            play: { cast: PNR, d: 'man', ball: '1', beats: [{ t: 400 }, { t: 700, m: { 5: [2.5, 21.6], x5: { to: [4.6, 23.8] }, x1: { to: [-1.4, 24.6], k: 'walk' } } }, { t: 850, m: { 5: [0.5, 8] }, call: { 5: 'SLIP' }, p: ['1', '5', 'bounce'], pw: [0.4, 1] }, { t: 500, shot: true }] },
            read: { q: 'X5 jumps out at the ball before ⑤ even sets the screen. What should ⑤ do?', opts: ['Slip the screen', 'Hold the screen', 'Pop to the corner', 'Back screen for ②'], stop: 2, why: 'His defender left early, so there’s nobody between ⑤ and the rim. Slip to the basket.' } },
          { id: 'reject', name: 'Reject the screen', def: 'The ball handler dribbles away from the screen, the other way, when his defender jumps to the screen side.', q: 'What did ① just do?', watch: ['1'],
            play: { cast: PNR, d: 'man', ball: '1', beats: [{ t: 400 }, { t: 800, m: { 5: { to: [3, 24], k: 'screen', on: 'x1' }, x1: { to: [1.9, 24.8] } } }, { t: 950, m: { 1: { to: [-5, 10], via: [[-4.5, 24]] } }, call: { 1: 'REJECT' } }, { t: 500, shot: true }] },
            read: { q: 'X1 jumps to the screen side before ⑤ gets there. What should ① do?', opts: ['Reject the screen', 'Come off the screen anyway', 'Back up and reset', 'Pick up the dribble'], stop: 2, why: 'X1 took away the screen side, so the other side is open. Reject it and go.' } },
          { id: 'shortroll', name: 'Short roll', def: 'The screener rolls to the middle of the floor, around the free-throw line, instead of all the way to the rim. Used when the ball handler gets trapped.', q: 'Where did ⑤ go?', watch: ['5'],
            play: { cast: PNR, d: 'man', ball: '1', beats: [{ t: 400 }, PICK(), { t: 800, m: { 1: { to: [6.8, 25.2], via: [[4.6, 27.4]] }, x1: { to: [6, 22.6] }, x5: { to: [8.7, 23.6] } }, call: { x1: 'TRAP', x5: 'TRAP' } }, { t: 750, m: { 5: [1, 17.5] }, call: { 5: 'SHORT ROLL' }, p: ['1', '5'], pw: [0.4, 1] }, { t: 500 }] },
            read: { q: 'Both defenders jump ① to trap him off the screen. Where should ⑤ go?', opts: ['Short roll to the free-throw line', 'Roll to the corner', 'Stay and hold the screen', 'Run back on defense'], stop: 3, why: 'Two defenders on the ball means four on four behind them. Short roll to the middle and make the play.' } },
          { id: 'dho', name: 'Dribble handoff', def: 'Dribble at a teammate and hand him the ball, screening his defender as you do. Called a DHO.', q: 'What did ① and ② just run?', watch: ['1', '2'],
            play: { cast: FIVE, d: 'man', ball: '1', beats: [{ t: 400 }, { t: 800, m: { 1: [-9, 24], 2: [-14, 21] } }, { t: 450, m: { 2: [-10.6, 22.4] }, p: ['1', '2', 'handoff'], call: { 1: 'HANDOFF' } }, { t: 200, m: { 1: { to: [-9.3, 23.4], k: 'screen', on: 'x2' } } }, { t: 900, m: { 2: { to: [2, 14], via: [[-6, 25.5]] }, x2: { to: [-11.6, 21.2], k: 'walk' } } }, { t: 500, shot: true }] } },
        ],
      },
      {
        name: 'Transition', blurb: 'Lanes, 2-on-1, 3-on-2, trailer',
        intro: 'Transition is the race from one end to the other. Get there before the defense is set.',
        terms: [
          { id: 'lanes', name: 'Fill the lanes', def: 'On the break, the ball goes up the middle and two teammates sprint wide down each sideline.', q: 'What did ② and ③ do?', watch: ['2', '3'],
            play: { court: 'full', cast: { 1: [0, 72], 2: [-14, 75], 3: [14, 75], 4: [-4, 80], 5: [5, 80], x1: [-3, 42], x2: [4, 36] }, ball: '1',
              beats: [{ t: 300 }, { t: 1600, m: { 1: [0, 30], 2: { to: [-21, 24], via: [[-21, 55]] }, 3: { to: [21, 24], via: [[21, 55]] }, x1: { to: [0, 21], k: 'walk' }, x2: { to: [2, 10], k: 'walk' } }, cap: 'FILL THE LANES' }, { t: 600 }] } },
          { id: 'twoone', name: '2-on-1', def: 'Two offensive players against one defender on the break: make him commit, then pass.', q: 'What does the offense have?', watch: [],
            play: { court: 'full', cast: { 1: [2, 60], 2: [-14, 62], 3: [12, 78], 4: [-4, 80], 5: [6, 82], x1: [0, 20], x2: [8, 72], x3: [-6, 74] }, ball: '1',
              beats: [{ t: 300 }, { t: 1200, m: { 1: [1, 25], 2: { to: [-14, 20], via: [[-18, 40]] }, x1: { to: [0, 14], k: 'walk' }, x2: { to: [6, 58], k: 'walk' }, x3: { to: [-4, 60], k: 'walk' } } }, { t: 600, m: { 1: [1, 19.5], x1: [1, 16.5] }, call: { x1: 'COMMITS' } }, { t: 600, p: '2', m: { 2: [-6, 8] } }, { t: 500, shot: true }] },
            read: { q: 'X1 steps up to stop ①. What should ① do?', opts: ['Pass to ② for the layup', 'Shoot over X1', 'Pull it back out', 'Wait for the trailer'], stop: 3, why: 'X1 committed to the ball, so ② is alone. Make the easy pass.' } },
          { id: 'threetwo', name: '3-on-2', def: 'Three on the break against two defenders. The middle man drives to the free-throw line and makes the defense pick.', q: 'What does the offense have?', watch: [],
            play: { court: 'full', cast: { 1: [0, 62], 2: [-19, 64], 3: [19, 64], 4: [-5, 82], 5: [5, 82], x1: [0, 26], x2: [1, 12] }, ball: '1',
              beats: [{ t: 300 }, { t: 1300, m: { 1: [0, 24], 2: { to: [-19, 16], via: [[-21, 40]] }, 3: { to: [19, 16], via: [[21, 40]] }, x1: { to: [0, 20.5], k: 'walk' }, x2: { to: [0, 10], k: 'walk' } } }, { t: 650, p: '3', m: { x2: [13, 11], x1: [0, 12] } }, { t: 650, p: '2', m: { 2: [-7, 8] } }, { t: 500, shot: true }] } },
          { id: 'trailer', name: 'Trailer', def: 'The player, often a big man, who runs behind the break and arrives late, open for a pass or a shot at the top.', q: 'What did ④ do?', watch: ['4'],
            play: { court: 'full', cast: { 1: [0, 62], 2: [-19, 64], 3: [19, 64], 4: [2, 80], 5: [-6, 84], x1: [0, 26], x2: [1, 12], x3: [8, 66] }, ball: '1',
              beats: [{ t: 300 }, { t: 1300, m: { 1: [0, 24], 2: { to: [-19, 14], via: [[-21, 40]] }, 3: { to: [19, 14], via: [[21, 40]] }, 4: [1, 44], x1: { to: [0, 19], k: 'walk' }, x2: { to: [3, 10], k: 'walk' }, x3: { to: [5, 46], k: 'walk' } } }, { t: 700, m: { 4: [0, 28.5], 1: [-4, 19], x1: [-3, 15.5] }, call: { 4: 'TRAILER' } }, { t: 600, p: '4' }, { t: 600, shot: true }] } },
          { id: 'rimrun', name: 'Rim run', def: 'On the break, the big man sprints straight down the middle to the basket, ahead of the ball.', q: 'What did ⑤ do?', watch: ['5'],
            play: { court: 'full', cast: { 1: [-14, 70], 2: [-19, 60], 3: [17, 62], 4: [8, 78], 5: [1, 80], x1: [-6, 60], x2: [-10, 52], x3: [10, 56], x4: [4, 70], x5: [-2, 66] }, ball: '1',
              beats: [{ t: 300 }, { t: 1500, m: { 5: { to: [0, 9], ease: 'lin' }, 1: [-14, 46], 2: [-19, 30], 3: [18, 34], x1: { to: [-8, 46], k: 'walk' }, x2: { to: [-12, 34], k: 'walk' }, x3: { to: [10, 38], k: 'walk' }, x4: { to: [3, 50], k: 'walk' }, x5: { to: [-1, 44], k: 'walk' } }, call: { 5: 'RIM RUN' }, p: ['1', '5', 'lob'], pw: [0.55, 1] }, { t: 500, shot: true }] } },
        ],
      },
      {
        name: 'Sets', blurb: 'Five-out, horns, box, 1-4 high',
        intro: 'A set is the shape an offense lines up in before the play starts.',
        terms: [
          { id: 'fiveout', name: 'Five-out', def: 'All five players spread outside the three-point line, leaving the lane open for drives and cuts.', play: { cast: FIVE, d: 'man', ball: '1', beats: SWING } },
          { id: 'fourone', name: 'Four-out, one-in', def: 'Four players outside the three-point line and one post player inside.', play: { cast: FOUR1, d: 'man', ball: '1', beats: [{ t: 450 }, { t: 650, p: '2' }, { t: 900, m: { 5: ['lb', 'cut'] } }, { t: 650, p: '1' }, { t: 650, p: '3' }, { t: 500 }] } },
          { id: 'horns', name: 'Horns', def: 'Two players at the elbows, the point guard at the top and two shooters in the corners. From above it looks like a pair of horns.', play: { cast: { 1: 'top', 2: 'lc', 3: 'rc', 4: 'le', 5: 're' }, d: 'man', ball: '1', beats: [{ t: 600 }, { t: 700, p: '4' }, { t: 700, p: '1' }, { t: 500 }] } },
          { id: 'box', name: 'Box set', def: 'Four players in a box, two at the blocks and two at the elbows, with the point guard up top. A favorite for inbound plays.', play: { cast: { 1: [0, 31], 2: 'lb', 3: 'rb', 4: 'le', 5: 're' }, d: 'man', ball: '1', beats: [{ t: 600 }, { t: 900, m: { 2: { to: [-18, 18.5], via: [[-9.5, 12]] } } }, { t: 650, p: '2' }, { t: 500 }] } },
          { id: 'onefour', name: '1-4 high', def: 'The point guard at the top and the other four in a line across the free-throw line extended: two at the elbows, two on the wings.', play: { cast: { 1: 'top', 2: 'lw', 3: 'rw', 4: 'le', 5: 're' }, d: 'man', ball: '1', beats: [{ t: 600 }, { t: 700, p: '4' }, { t: 700, p: '2' }, { t: 500 }] } },
        ].map((t) => ({ q: 'What set is the offense in?', watch: [], ...t })),
      },
    ],
  },
  d: {
    name: 'Defense', icon: '🛡️',
    levels: [
      {
        name: 'The Basics', blurb: 'Man, zone, press, trap',
        intro: 'Start here. These are the words every defense is built from.',
        terms: [
          { id: 'man', name: 'Man-to-man', def: 'Each defender guards one player, wherever he goes.', q: 'What defense is this?', watch: [],
            play: { cast: FIVE, d: 'man', ball: '1', beats: [{ t: 450 }, { t: 650, p: '3' }, { t: 1300, m: { 2: { to: 'rc', via: ['mid'] }, 5: [11.5, 23] } }, { t: 650, p: '5' }, { t: 500 }] } },
          { id: 'zone', name: 'Zone', def: 'Each defender guards an area of the floor, not one player, and the zone shifts as the ball moves.', q: 'What defense is this?', watch: [], play: zoneSwing('z23') },
          { id: 'press', name: 'Press', def: 'Defense that picks the offense up before half court, often the full court, to pressure the ball and force turnovers.', q: 'What is the defense doing?', watch: [],
            play: { court: 'full', cast: PRESS_O, d: 'pman', ball: '4', beats: [{ ...PRESS_BEATS[0], cap: 'FULL-COURT PRESS' }, ...PRESS_BEATS.slice(1)] } },
          { id: 'trap', name: 'Trap', def: 'Two defenders guard the ball handler at once, often in a corner or along the sideline, to force a bad pass. Also called a double team.', q: 'What did X2 and X4 just do?', watch: ['x2', 'x4'],
            play: { cast: FIVE, d: 'man', ball: '1', beats: [{ t: 400 }, { t: 650, p: '2' }, { t: 650, p: '4' }, { t: 800, m: { x4: [-18.2, 2.4], x2: [-19.4, 6.3] }, call: { x2: 'TRAP', x4: 'TRAP' } }, { t: 700 }] } },
          { id: 'help', name: 'Help defense', def: 'Leaving your own man for a moment to stop a driver who beat his defender.', q: 'What did X5 just do?', watch: ['x5'],
            play: { cast: FOUR1, d: 'man', ball: '1', beats: [{ t: 400 }, { t: 900, m: { 1: { to: [-2, 11.5], via: [[-4, 20]] }, x1: { to: [-2.6, 16], k: 'walk' }, x5: { to: [-1.6, 8.6], w: [0.35, 1] } }, call: { x5: 'HELP' } }, { t: 650, p: '2' }, { t: 500, m: { x5: 'man' } }] } },
          { id: 'boxout', name: 'Box out', def: 'When a shot goes up, turn, find your man, make contact and keep him behind you so you get the rebound.', q: 'What did X5 do when the shot went up?', watch: ['x5'],
            play: { cast: FOUR1, d: 'man', ball: '2', beats: [{ t: 450 }, { t: 950, shot: 'miss', m: { 5: { to: [3.6, 8.8], w: [0.2, 1] }, x5: { to: [2, 6.9], w: [0.1, 0.75] }, 4: { to: [-5.6, 7.6], w: [0.2, 1] }, x4: { to: [-3.6, 6.4], w: [0.1, 0.75] } }, call: { x5: 'BOX OUT' } }, { t: 500, p: ['hoop', 'x5'] }, { t: 500 }] } },
        ],
      },
      {
        name: 'Guarding Your Man', blurb: 'Deny, closeout, help side',
        intro: 'Where you stand depends on two things: where your man is and where the ball is.',
        terms: [
          { id: 'onball', name: 'On-ball defense', def: 'Guarding the player with the ball: stay between him and the basket, about an arm’s length away, and slide with him.', q: 'What is X1 doing?', watch: ['x1'],
            play: { cast: c(FIVE, { x1: [0, 23.8] }), d: 'man', ball: '1', beats: [{ t: 400 }, { t: 650, m: { 1: [-6, 25.5], x1: [-5.4, 22.4] }, call: { x1: 'STAY IN FRONT' } }, { t: 750, m: { 1: [5, 25], x1: [4.5, 21.9] } }, { t: 650, m: { 1: [-2, 26.5], x1: [-1.8, 23.3] } }, { t: 400 }] } },
          { id: 'deny', name: 'Deny', def: 'Guarding a player one pass away with your arm and foot in the passing lane, so he can’t catch it.', q: 'What is X2 doing?', watch: ['x2'], not: ['Ball side'],
            play: { cast: c(FIVE, { x2: [-14, 20.4] }), d: 'man', ball: '1', beats: [{ t: 400 }, { t: 700, m: { 2: [-19, 23], x2: [-15.8, 23.4] }, call: { x2: 'DENY' } }, { t: 700, m: { 2: [-16, 15.5], x2: [-13.6, 18.2] } }, { t: 700, m: { 2: [-19.5, 22], x2: [-16.2, 22.4] } }, { t: 500 }] } },
          { id: 'closeout', name: 'Closeout', def: 'Running at a player who just caught the ball, chopping your steps at the end with a hand up, to take away the shot without getting beat on the drive.', q: 'What did X4 just do?', watch: ['x4'],
            play: { cast: c(FOUR1, { x4: [-10, 9.5] }), d: 'man', ball: '1', beats: [{ t: 450 }, { t: 950, p: '4', m: { x4: { to: [-18, 4.9], ease: 'out', w: [0.2, 1] } }, call: { x4: 'CLOSEOUT' } }, { t: 600 }] } },
          { id: 'ballside', name: 'Ball side', def: 'The half of the floor, split down the middle from basket to basket, where the ball is. Also called the strong side.', q: 'Which side of the floor is X4 on?', watch: ['x4'], opts: ['Ball side', 'Help side', 'Backcourt', 'Out of bounds'],
            play: { cast: FIVE, d: 'man', ball: '1', beats: [{ t: 450 }, { t: 700, p: '2', cap: 'BALL SIDE' }, { t: 800 }] } },
          { id: 'helpside', name: 'Help side', def: 'The half of the floor away from the ball. Help-side defenders sag toward the paint, ready to help. Also called the weak side.', q: 'Which side of the floor is X3 on?', watch: ['x3'], opts: ['Help side', 'Ball side', 'Backcourt', 'Out of bounds'],
            play: { cast: FIVE, d: 'man', ball: '1', beats: [{ t: 450 }, { t: 700, p: '2' }, { t: 700, p: '4', cap: 'HELP SIDE' }, { t: 700 }] } },
          { id: 'jump', name: 'Jump to the ball', def: 'When the ball is passed, move in the direction of the pass so you stay between your man and the ball.', q: 'What did X2 do on the pass?', watch: ['x2'], not: ['Help side'],
            play: { cast: FIVE, d: 'man', ball: '1', beats: [{ t: 450 }, { t: 800, p: '3', m: { x2: { to: [-9.5, 15], w: [0.05, 0.9], then: 'man' } }, call: { x2: 'JUMP TO THE BALL' } }, { t: 700 }] } },
          { id: 'charge', name: 'Take a charge', def: 'Beat the driver to the spot, feet set and chest square, and take the contact. The foul is on the offense.', q: 'What did X5 just do?', watch: ['x5'],
            play: { cast: c(FOUR1, { x5: [6, 8.5] }), d: 'man', ball: '1', beats: [{ t: 400 }, { t: 950, m: { 1: { to: [-0.6, 11.4], via: [[-3, 19]] }, x1: { to: [-2, 16], k: 'walk' }, x5: { to: [-0.6, 9.2], w: [0.15, 0.7] } }, call: { x5: 'SET' } }, { t: 300, m: { 1: [-0.6, 10.7] }, call: { x5: 'CHARGE!' } }, { t: 700 }] } },
        ],
      },
      {
        name: 'Zones', blurb: '2-3, 3-2, 1-3-1, box-and-one',
        intro: 'A zone’s name counts its defenders from the top of the key down to the baseline.',
        terms: [
          { id: 'z23', name: '2-3 zone', def: 'Two defenders up top, three across the back. Strong in the paint and on the boards.', play: zoneSwing('z23') },
          { id: 'z32', name: '3-2 zone', def: 'Three defenders up top, two down low. Built to take away outside shots.', play: zoneSwing('z32') },
          { id: 'z131', name: '1-3-1 zone', def: 'One defender at the top, three across the free-throw line, one on the baseline. Great for trapping the wings.', play: zoneSwing('z131') },
          { id: 'boxone', name: 'Box-and-one', def: 'Four defenders play a box zone, two up and two back, while one chases the best scorer man-to-man.',
            play: { cast: FIVE, d: 'box:2', ball: '1', beats: [{ t: 450 }, { t: 650, p: '3' }, { t: 1400, m: { 2: { to: 'rc', via: [[-6, 9], [6, 7.5]] }, 5: [11, 23] } }, { t: 650, p: '2' }, { t: 650, p: '5' }, { t: 500 }] } },
          { id: 'tri2', name: 'Triangle-and-two', def: 'Three defenders play a triangle zone, one at the free-throw line and two on the blocks, while two guard the best scorers man-to-man.',
            play: { cast: FIVE, d: 'tri:1,2', ball: '1', beats: [{ t: 450 }, { t: 650, p: '3' }, { t: 1300, m: { 2: { to: 'rw', via: [[-4, 18]] }, 3: ['rc', 'cut'] } }, { t: 650, p: '2' }, { t: 650, p: '1' }, { t: 500 }] } },
        ].map((t) => ({ q: 'What defense is this?', watch: [], ...t })),
      },
      {
        name: 'Help & Recover', blurb: 'Gap help, rotation, pack line',
        intro: 'Great defenses play five as one: help, then recover to your own man.',
        terms: [
          { id: 'gap', name: 'Gap help', def: 'Stand in the gap between your man and the ball handler, so the driver sees you and won’t go there.', q: 'What is X2 doing?', watch: ['x2'], not: ['Stunt'],
            play: { cast: c(FIVE, { x2: [-14.5, 16.6] }), d: 'man', ball: '1', beats: [{ t: 400 }, { t: 700, m: { 1: [-3.5, 25], x2: { to: [-10.8, 19.6] } }, call: { x2: 'IN THE GAP' } }, { t: 500, m: { 1: [1, 26.5] } }, { t: 650, p: '3', m: { x2: 'man' } }, { t: 500 }] } },
          { id: 'rotate', name: 'Rotation', def: 'When a teammate leaves his man to help, the next defender slides over (rotates) to cover the open player.', q: 'What did X4 just do?', watch: ['x4'],
            play: { cast: c(FOUR1, { 3: 'rw' }), d: 'man', ball: '3', beats: [{ t: 400 }, { t: 900, m: { 3: { to: [12, 5.5], via: [[16.5, 12]] }, x3: { to: [14.5, 10.5], k: 'walk' }, x5: { to: [9.4, 5.2], w: [0.25, 0.9] } }, call: { x5: 'HELP' } }, { t: 700, m: { 5: [2.5, 6.8], x4: { to: [1, 8], w: [0, 0.85] }, x2: { to: [-13.5, 9.5] } }, call: { x4: 'ROTATE' } }, { t: 750, p: '4', m: { x2: { to: [-18.2, 5], ease: 'out' } } }, { t: 400 }] } },
          { id: 'stunt', name: 'Stunt', def: 'Fake toward the driver to slow him down, then get right back to your own man. Also called stunt and recover.', q: 'What did X2 just do?', watch: ['x2'], not: ['Gap help'],
            play: { cast: FIVE, d: 'man', ball: '1', beats: [{ t: 400 }, { t: 600, m: { 1: [-6.5, 21.5], x2: { to: [-11.5, 19.5], ease: 'out' } }, call: { x2: 'STUNT' } }, { t: 500, m: { x2: 'man', 1: [-3, 24] } }, { t: 650, p: '2' }, { t: 500 }] } },
          { id: 'tag', name: 'Tag the roller', def: 'On a pick and roll, a help-side defender steps into the lane to bump the rolling screener so he can’t catch an easy pass.', q: 'What did X4 just do?', watch: ['x4'],
            play: { cast: PNR, d: 'man', ball: '1', beats: [{ t: 400 }, PICK(), { t: 800, m: { ...OFF_PICK, x1: { to: [4.4, 21.2], via: [[1.4, 21.8]], k: 'walk' }, x5: { to: [7.6, 22.6] } } }, { t: 800, m: { 5: [1.6, 10.4], x4: { to: [-0.4, 9.4], w: [0.2, 0.85] } }, call: { x4: 'TAG' } }, { t: 600, m: { x5: 'man' } }] } },
          { id: 'packline', name: 'Pack line', def: 'A man-to-man where everyone off the ball stays inside an imaginary line about 16 feet from the basket, packing the lane against drives.', q: 'What defense is this?', watch: [],
            play: { cast: FIVE, d: 'pack', ball: '1', arc16: true, beats: [{ ...SWING[0], cap: 'PACK LINE' }, ...SWING.slice(1)] } },
          { id: 'nomiddle', name: 'No middle', def: 'Force the ball toward the sideline and baseline, never into the middle of the floor, where help is waiting.', q: 'What is X2 doing?', watch: ['x2'],
            play: { cast: c(FOUR1, { x2: [-14.6, 17.4], 5: 'rb' }), d: 'man', ball: '2', beats: [{ t: 500 }, { t: 950, m: { 2: { to: [-13, 6], via: [[-18.6, 11]] }, x2: { to: [-12.4, 9.2], w: [0, 0.9] }, x5: { to: [-9.6, 4.8], w: [0.3, 1] } }, call: { x2: 'NO MIDDLE' } }, { t: 600 }] } },
        ],
      },
      {
        name: 'Post Defense', blurb: 'Front, three-quarter, dig',
        intro: 'How to guard the player on the block, and how teammates help.',
        terms: [
          { id: 'front', name: 'Front the post', def: 'Stand in front of the post player, between him and the ball, so the pass can’t get to him. Help-side teammates guard the lob.', q: 'How is X5 guarding the post?', watch: ['x5'],
            play: { cast: { 1: 'top', 2: 'lw', 3: 'rw', 4: 'lc', 5: 'lb', x5: [-9.6, 10.3] }, d: 'man', ball: '2', beats: [{ t: 500 }, { t: 700, m: { 5: [-6.8, 8.6], x5: [-9.1, 10.8] }, call: { x5: 'FRONT' } }, { t: 700 }] } },
          { id: 'threeq', name: 'Three-quarter front', def: 'Play on the side of the post player with an arm and a foot in front: on his high side with the ball on the wing, stepping around to the low side when it goes to the corner.', q: 'How is X5 guarding the post?', watch: ['x5'],
            play: { cast: { 1: 'top', 2: 'lw', 3: 'rw', 4: 'lc', 5: 'lb', x5: [-7.3, 10.5] }, d: 'man', ball: '2', beats: [{ t: 600, call: { x5: 'HIGH SIDE' } }, { t: 900, p: '4', m: { x5: { to: [-9.8, 7.2], via: [[-9.7, 9.9]], w: [0.2, 1] } }, call: { x5: 'LOW SIDE' } }, { t: 600 }] } },
          { id: 'behind', name: 'Play behind', def: 'Stay behind the post player, between him and the basket, and contest when he catches. Used when he sets up far from the basket.', q: 'How is X5 guarding the post?', watch: ['x5'],
            play: { cast: { 1: 'top', 2: 'lw', 3: 'rw', 4: 'lc', 5: [-8.5, 10.5], x5: [-7, 8.2] }, d: 'man', ball: '2', beats: [{ t: 500 }, { t: 700, p: '5' }, { t: 500, m: { x5: [-7.2, 8.8] }, call: { x5: 'BEHIND' } }, { t: 500 }] } },
          { id: 'dig', name: 'Dig', def: 'When the post player catches, a perimeter defender drops down at him, swipes at the ball, then gets back to his own man.', q: 'What did X2 just do?', watch: ['x2'], not: ['Double the post'],
            play: { cast: { 1: 'top', 2: 'lw', 3: 'rw', 4: 'lc', 5: 'lb', x5: [-6.2, 6.6] }, d: 'man', ball: '2', beats: [{ t: 400 }, { t: 700, p: '5' }, { t: 500, m: { x2: { to: [-9.8, 10.4], ease: 'out' } }, call: { x2: 'DIG' } }, { t: 450, m: { x2: 'man' } }, { t: 600, p: '2' }, { t: 500 }] } },
          { id: 'double', name: 'Double the post', def: 'When the post player catches, a second defender comes to trap him, often from the baseline side.', q: 'What did X4 just do?', watch: ['x4'], not: ['Dig'],
            play: { cast: { 1: 'top', 2: 'lw', 3: 'rw', 4: 'lc', 5: 'lb', x5: [-6.2, 6.6] }, d: 'man', ball: '2', beats: [{ t: 400 }, { t: 700, p: '5' }, { t: 700, m: { x4: [-9.6, 6.4] }, call: { x4: 'DOUBLE' } }, { t: 700 }] } },
        ],
      },
      {
        name: 'Guarding Screens', blurb: 'Over, under, switch, hedge, ICE',
        intro: 'Every ball screen needs a plan, and every plan has a name.',
        terms: [
          { id: 'over', name: 'Fight over', def: 'The on-ball defender stays on the ball handler’s hip and goes over the top of the screen.', q: 'How did X1 get through the screen?', watch: ['x1'], not: ['Hedge'],
            play: { cast: PNR, d: 'man', ball: '1', beats: [{ t: 400 }, PICK(), { t: 1000, m: { ...OFF_PICK, x1: { to: [9.6, 21.6], via: [[2.2, 26.6], [5.6, 25.4]] } }, call: { x1: 'OVER' } }, { t: 500, m: { x1: 'man' } }] } },
          { id: 'under', name: 'Go under', def: 'The defender goes behind the screener, between him and the basket, to meet the ball handler on the other side. Used against a poor shooter.', q: 'How did X1 get through the screen?', watch: ['x1'],
            play: { cast: PNR, d: 'man', ball: '1', beats: [{ t: 400 }, PICK(), { t: 1000, m: { ...OFF_PICK, x1: { to: [9.4, 17.2], via: [[0.6, 19.2], [5, 17.6]] } }, call: { x1: 'UNDER' } }, { t: 500, m: { x1: 'man' } }] } },
          { id: 'switch', name: 'Switch', def: 'The two defenders trade players: the screener’s defender takes the ball handler and the on-ball defender takes the screener.', q: 'What did X1 and X5 do?', watch: ['x1', 'x5'],
            play: { cast: PNR, d: 'man', ball: '1', beats: [{ t: 400 }, PICK(), { t: 900, m: { ...OFF_PICK, x5: { to: [9.4, 17.8], then: 'man:1' }, x1: { to: [2.4, 21], then: 'man:5' } }, call: { x1: 'SWITCH', x5: 'SWITCH' } }, { t: 800, m: { 5: [1.5, 9] } }, { t: 400 }] } },
          { id: 'hedge', name: 'Hedge', def: 'The screener’s defender jumps out into the ball handler’s path to slow him down, then gets back to his own man. Also called a show.', q: 'What did X5 just do?', watch: ['x5'], not: ['Fight over'],
            play: { cast: PNR, d: 'man', ball: '1', beats: [{ t: 400 }, PICK(), { t: 800, m: { 1: { to: [6, 26.5], via: [[4.6, 27.4]] }, x5: [7.6, 24.6], x1: { to: [4.4, 26.8], via: [[2.4, 26.6]] } }, call: { x5: 'HEDGE' } }, { t: 800, m: { 1: [12, 20], 5: [2, 10], x5: { to: [3.6, 12], then: 'man' }, x1: { to: [10.5, 19], then: 'man' } } }, { t: 400 }] } },
          { id: 'drop', name: 'Drop coverage', def: 'The screener’s defender sinks back toward the paint to protect the basket, while the on-ball defender chases from behind.', q: 'What did X5 do?', watch: ['x5'],
            play: { cast: PNR, d: 'man', ball: '1', beats: [{ t: 400 }, PICK(), { t: 1000, m: { ...OFF_PICK, x5: [3, 13.5], x1: { to: [8.6, 22.2], via: [[2.2, 26.6], [5.4, 25.2]] } }, call: { x5: 'DROP' } }, { t: 600, shot: true }] } },
          { id: 'ice', name: 'ICE', def: 'On a side ball screen, force the ball handler away from the screen, toward the baseline: the on-ball defender jumps to the screen side and the big drops to meet him. Some teams call it blue or down.', q: 'How did X1 and X5 guard the side screen?', watch: ['x1', 'x5'],
            play: { cast: { 1: 'rw', 2: 'lw', 3: 'lc', 4: 'top', 5: 'rb', x1: [14.4, 16.4] }, d: 'man', ball: '1', beats: [{ t: 400 }, { t: 800, m: { 5: { to: [12.6, 21.4], k: 'screen', on: 'x1' }, x1: [15.4, 20.4] }, call: { x1: 'ICE' } }, { t: 900, m: { 1: [17.5, 9], x5: [13.6, 8.2] }, call: { x5: 'MEET HIM' } }, { t: 500 }] } },
          { id: 'blitz', name: 'Blitz', def: 'Both defenders jump the ball handler right off the screen to trap him and take the ball out of his hands.', q: 'What did X1 and X5 do?', watch: ['x1', 'x5'],
            play: { cast: PNR, d: 'man', ball: '1', beats: [{ t: 400 }, PICK(), { t: 800, m: { 1: { to: [7, 25.4], via: [[4.6, 27.4]] }, x1: [6.4, 22.6], x5: [9, 24.2] }, call: { x1: 'BLITZ', x5: 'BLITZ' } }, { t: 700 }] } },
        ],
      },
      {
        name: 'Presses & Transition D', blurb: '2-2-1, diamond, sprint back',
        intro: 'Pressure the whole floor, and when they break, sprint back and stop the ball.',
        terms: [
          { id: 'p221', name: '2-2-1 press', def: 'A zone press: two defenders up front, two at half court, one deep to protect the basket.', q: 'Which press is this?', watch: [], play: { court: 'full', cast: PRESS_O, d: 'p221', ball: '4', beats: PRESS_BEATS } },
          { id: 'p1211', name: '1-2-1-1 press', def: 'A zone press with one defender on the inbounder, two behind him, one in the middle and one deep. Also called the diamond press.', q: 'Which press is this?', watch: [], play: { court: 'full', cast: PRESS_O, d: 'p1211', ball: '4', beats: PRESS_BEATS } },
          { id: 'pman', name: 'Man-to-man press', def: 'Every defender picks up his own man the full length of the floor, one even guarding the inbounder.', q: 'Which press is this?', watch: [], play: { court: 'full', cast: PRESS_O, d: 'pman', ball: '4', beats: PRESS_BEATS } },
          { id: 'hctrap', name: 'Half-court trap', def: 'The defense waits until the ball crosses half court, then traps it along the sideline, often from a 1-3-1.', q: 'What did the defense just do?', watch: [],
            play: { court: 'full', cast: { 1: [0, 62], 2: [16, 44], 3: [-18, 30], 4: [8, 26], 5: [-4, 18] }, d: 'p131', ball: '1', beats: [{ t: 400 }, { t: 1100, m: { 1: [-15, 40] } }, { t: 700, m: { x1: [-13.4, 43], x2: [-16.6, 37.2] }, call: { x1: 'TRAP', x2: 'TRAP' } }, { t: 600 }] } },
          { id: 'runjump', name: 'Run and jump', def: 'A defender leaves his man to run at the dribbler from the side, and the beaten defender rotates to the open man.', q: 'What did X3 and X1 do?', watch: ['x3', 'x1'],
            play: { court: 'full', cast: { 1: [-14, 70], 2: [8, 62], 3: [-18, 48], 4: [10, 46], 5: [0, 30] }, d: 'pman', ball: '1', beats: [{ t: 400 }, { t: 1000, m: { 1: [-18, 53] } }, { t: 700, m: { x3: [-17.4, 50], x1: { to: [-16.2, 46], then: 'man:3' } }, call: { x3: 'JUMP', x1: 'ROTATE' } }, { t: 600 }] } },
          { id: 'sprint', name: 'Sprint back', def: 'When the other team gets the ball, sprint back toward your own basket first, then turn and find a man. Also called getting back.', q: 'What did the defense do?', watch: [],
            play: { court: 'full', cast: { 5: [1, 78], 1: [-18, 66], 2: [-6, 72], 3: [12, 70], 4: [6, 80], x1: [-8, 72], x2: [9, 75], x3: [-14, 68], x4: [2, 81], x5: [14, 67] }, ballAt: 'hoop2',
              beats: [{ t: 300 }, { t: 500, p: ['hoop2', '5'] }, { t: 500, p: '1' }, { t: 1500, m: { x1: { to: [-6, 18], k: 'run' }, x2: { to: [8, 20], k: 'run' }, x3: { to: [-12, 25], k: 'run' }, x4: { to: [0, 8], k: 'run' }, x5: { to: [12, 27], k: 'run' }, 1: [-8, 46], 2: [-17, 50], 3: [16, 52] }, call: { x4: 'SPRINT BACK' } }, { t: 500 }] } },
          { id: 'tandem', name: 'Tandem defense', def: 'Two defenders against three on the break, one behind the other: the top man stops the ball, the bottom man takes the first pass, and the top man drops to the basket.', q: 'How are X1 and X2 defending the break?', watch: ['x1', 'x2'],
            play: { court: 'full', cast: { 1: [0, 62], 2: [-19, 64], 3: [19, 64], 4: [-5, 82], 5: [5, 82], x1: [0, 30], x2: [1, 12] }, ball: '1',
              beats: [{ t: 300 }, { t: 1300, m: { 1: [0, 25], 2: { to: [-19, 16], via: [[-21, 40]] }, 3: { to: [19, 16], via: [[21, 40]] }, x1: [0, 21.5], x2: [0, 10] }, call: { x1: 'STOP BALL' } }, { t: 750, p: '3', m: { x2: { to: [15.5, 14.6], ease: 'out' }, x1: [-2, 10] }, call: { x2: 'FIRST PASS', x1: 'DROP' } }, { t: 600 }] } },
        ],
      },
    ],
  },
};

// Every term, with where it lives (the Playbook and the test).
export function allTerms() {
  const out = [];
  for (const [tk, tr] of Object.entries(TRACKS)) tr.levels.forEach((lv, li) => lv.terms.forEach((t) => out.push({ track: tk, level: li, ...t })));
  return out;
}
