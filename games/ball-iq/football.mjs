// Ball IQ's football playbook (Capra Lab, Nov 29 2026). JC: "Okay. Now make one for football. So ball IQ splits
// into asking which sport first once both are built." The same shape as plays.mjs (two tracks, the basics first, a
// term's name, its definition, its question, its play), on a football field (see field.mjs: yards, the offense
// attacking up the screen, y = 0 the line of scrimmage).
import { SPOT } from './field.mjs';

const P = (v) => (typeof v === 'string' ? SPOT[v] : v);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const OL = { c: 'c', lg: 'lg', rg: 'rg', lt: 'lt', rt: 'rt' };
const IF = { ...OL, qb: 'qb', fb: 'ifb', rb: 'irb', te: 'te', w1: 'xl', w2: 'zr' };            // I-formation, 21 personnel
const GUN = { ...OL, qb: 'gun', rb: 'grb', te: 'te', w1: 'xl', w2: 'zr', w3: 'sl' };           // shotgun, 11 personnel
const ACE = { ...OL, qb: 'qb', rb: 'srb', te: 'te', w1: 'xl', w2: 'zr', w3: 'sl' };            // singleback
const PISTOL = { ...OL, qb: 'pqb', rb: 'prb', te: 'te', w1: 'xl', w2: 'zr', w3: 'sl' };
const EMPTY = { ...OL, qb: 'gun', te: 'te', w1: 'xl', w2: 'zr', w3: 'sl', w4: 'sr' };
const TRIPS = { ...OL, qb: 'gun', rb: [-1.9, -5], te: 'lte', w1: 'tr1', w2: 'tr2', w3: 'xr' };
const D43 = { de1: 'de1', dt1: 'dt1', dt2: 'dt2', de2: 'de2', wlb: 'wlb', mlb: 'mlb', slb: 'slb', cb1: 'cb1', cb2: 'cb2', fs: 'fs', ss: 'ss' };
const { slb: _slb, ...D42 } = D43;
const NICK = { ...D42, nb: [-11, 5.5] };                                                   // a nickelback over the slot
const D34 = { de1: [-3.4, 1], nt: [0, 1], de2: [3.4, 1], olb1: [-6.8, 1.6], ilb1: [-2.2, 4.8], ilb2: [2.4, 4.8], olb2: [7, 1.6], cb1: 'cb1', cb2: 'cb2', fs: 'fs', ss: 'ss' };
const DIME = { de1: 'de1', dt1: 'dt1', dt2: 'dt2', de2: 'de2', mlb: [0, 5.5], cb1: 'cb1', cb2: 'cb2', nb: [-11, 5.5], db: [11, 5.5], fs: [-6, 13], ss: [6, 13] };
const GOAL = { de1: [-6.6, 1], dt1: [-2.8, 0.9], d1: [-0.9, 0.9], d2: [0.9, 0.9], dt2: [2.8, 0.9], de2: [6.6, 1], wlb: [-3.8, 3.2], mlb: [0, 3.4], slb: [4, 3.2], cb1: [-9, 2.6], cb2: [9, 2.6] };
const RUSH4 = { de1: 'rush', dt1: 'rush', dt2: 'rush', de2: 'rush' };
const FLOW = { wlb: 'pursue', mlb: 'pursue', slb: 'pursue', nb: 'pursue', cb1: [-19, 7], cb2: [18, 7], fs: [-3, 13], ss: [6, 9] };
const PRO = { lt: { to: [-3.8, -2], k: 'walk' }, lg: { to: [-1.9, -1.9], k: 'walk' }, c: { to: [0, -1.8], k: 'walk' }, rg: { to: [1.9, -1.9], k: 'walk' }, rt: { to: [3.8, -2], k: 'walk' } };
// coverages for the shotgun (w1 outside and w3 in the slot on one side, the tight end and w2 on the other)
const COV = {
  c0: { cb1: 'man:w1', nb: 'man:w3', ss: 'man:te', cb2: 'man:w2', fs: 'man:rb' },
  c1: { cb1: 'man:w1', nb: 'man:w3', ss: 'man:te', cb2: 'man:w2', wlb: 'man:rb', mlb: [0, 8], fs: [0, 17] },
  c2: { cb1: [-17, 5], nb: [-9, 8], wlb: [-3, 8.5], mlb: [4, 8.5], cb2: [17, 5], fs: [-12, 17], ss: [12, 17] },
  c3: { cb1: [-18, 17], cb2: [18, 17], fs: [0, 19], nb: [-12, 6.5], ss: [12, 6.5], wlb: [-4, 8.5], mlb: [4, 8.5] },
  c4: { cb1: [-19, 15], fs: [-7, 17], ss: [7, 17], cb2: [19, 15], nb: [-11, 6], wlb: [-3, 8], mlb: [4, 7.5] },
  t2: { cb1: [-17, 5], nb: [-9, 7.5], wlb: [-2.5, 8.5], mlb: [0, 16], cb2: [17, 5], fs: [-13, 17], ss: [13, 17] },
};

// A pass play: routes start at the snap (straight legs between the cuts, about 8.5 yards a second), the quarterback
// drops, and the ball goes to `to` when the routes are near their ends (or at `at` ms).
const SNAP_T = 900, SPEED = 8.5;
function pass({ cast, dm = {}, routes = {}, to, at, drop = 2, snapM = {}, snapB = {}, after = [], ...rest }) {
  const m = {}; let end = 0;
  for (const [id, pts] of Object.entries(routes)) {
    let d = 0, p = P(cast[id]); for (const q of pts) { d += dist(p, q); p = q; }
    const dur = (d / SPEED) * 1000;
    m[id] = { to: pts[pts.length - 1], via: pts.slice(0, -1), k: 'route', w: [0.08, 0.08 + dur / SNAP_T] };
    end = Math.max(end, 0.08 * SNAP_T + dur);
  }
  const q0 = P(cast.qb), qd = [q0[0], q0[1] - drop - (q0[1] > -3 ? 3 : 0)];
  Object.assign(m, PRO, { qb: { to: qd, k: 'drop', w: [0.1, 0.55] } }, snapM);
  const throwAt = at != null ? at : Math.max(SNAP_T + 250, end - 650);
  const beats = [{ t: 600 }, { t: SNAP_T, snap: true, m, ...snapB }, { t: Math.max(120, throwAt - SNAP_T) }];
  if (to) beats.push({ t: 800, p: ['qb', to, 'throw'] });
  beats.push(...after, { t: 550 });
  return { cast, dm, beats, ...rest };
}
// A run play: the snap, the mesh (handoff or pitch), then the carry.
function run({ cast, dm = FLOW, mesh = [0.6, -3.6], qbTo = [-0.7, -3], path, blocks = {}, hand = 'handoff', carry = 1200, pre = [], rbM = null, after = [], ...rest }) {
  const meshBeat = { t: 500, m: { qb: { to: qbTo, k: 'walk' }, rb: rbM || { to: mesh, k: 'route' } }, p: ['qb', 'rb', hand], pw: [0.45, 1] };
  return { cast, dm, beats: [{ t: 550 }, ...pre, { t: 450, snap: true, m: blocks }, meshBeat, { t: carry, m: { rb: { to: path[path.length - 1], via: path.slice(0, -1), k: 'carry', round: true } } }, ...after, { t: 500 }], ...rest };
}
// a front reads best at the snap: line up, snap it, and freeze
const front = (cast, extra = {}) => ({ cast, dm: {}, beats: [{ t: 1100 }, { t: 600, snap: true }, { t: 700 }], ...extra });
const quick = (cast, dm = { ...RUSH4, ...COV.c3 }, extra = {}) => pass({ cast, dm, routes: { w1: [[P(cast.w1)[0], 4], [P(cast.w1)[0] + 0.3, 3]] }, to: 'w1', ...extra });

export const TRACKS = {
  o: {
    name: 'Offense', icon: '🏈',
    levels: [
      {
        name: 'The Basics', blurb: 'Snap, handoff, pass, block',
        intro: 'Start here: how every play begins and how the ball moves.',
        terms: [
          { id: 'snap', name: 'Snap', def: 'The center hands the ball back between his legs to the quarterback to start the play.', q: 'What just started the play?', watch: ['c'],
            play: { cast: { ...IF, ...D43 }, dm: FLOW, beats: [{ t: 700 }, { t: 600, snap: true, call: { c: 'SNAP' } }, { t: 800, m: { qb: [0, -5] } }, { t: 400 }] } },
          { id: 'handoff', name: 'Handoff', def: 'The quarterback hands the ball directly to a running back.', q: 'How did the running back get the ball?', watch: ['qb', 'rb'],
            play: run({ cast: { ...IF, ...D43 }, path: [[0.9, 0], [1.2, 4]], blocks: { fb: { to: [1, 3], k: 'block' } }, after: [] }) },
          { id: 'fpass', name: 'Forward pass', def: 'A pass thrown toward the other team’s goal from behind the line of scrimmage. One is allowed per play.', q: 'How did the ball get downfield?', watch: ['qb'],
            play: pass({ cast: { ...GUN, ...NICK }, dm: { ...RUSH4, ...COV.c3 }, routes: { w2: [[18.5, 8.5], [10, 18]] }, to: 'w2' }) },
          { id: 'route', name: 'Route', def: 'The exact path a receiver runs, so the quarterback knows where he’ll be when the ball arrives.', q: 'What is the circled receiver running?', watch: ['w2'],
            play: pass({ cast: { ...GUN, ...NICK }, dm: { ...RUSH4, ...COV.c3 }, routes: { w2: [[18.5, 9], [24.5, 9]] }, to: 'w2' }) },
          { id: 'block', name: 'Block', def: 'Using your body, hands inside and no holding, to keep a defender away from the ball carrier.', q: 'What did the circled lineman do?', watch: ['rg'],
            play: run({ cast: { ...IF, ...D43 }, path: [[2.4, 0], [3, 4.5]], blocks: { rg: { to: [1.6, 0.1], k: 'block', on: 'dt2' }, fb: { to: [3.5, 3.4], k: 'block' } } }) },
          { id: 'scramble', name: 'Scramble', def: 'When the pocket breaks down, the quarterback runs with the ball to buy time or pick up yards.', q: 'What did the quarterback do?', watch: ['qb'],
            play: pass({ cast: { ...GUN, ...NICK }, dm: { dt1: 'rush', dt2: 'rush', ...COV.c1 }, routes: { w2: [[18.5, 14]], w1: [[-20, 14]] }, snapM: { de1: { to: [-1.5, -5.5], k: 'blitz', w: [0.15, 1.6] }, de2: { to: [1.6, -6.2], k: 'blitz', w: [0.15, 1.7] } }, after: [{ t: 1200, m: { qb: { to: [9, 4], via: [[5, -6.5]], k: 'carry', round: true } }, call: { qb: 'SCRAMBLE' } }] }) },
        ],
      },
      {
        name: 'Positions', blurb: 'QB, running back, receivers, tight end',
        intro: 'Eleven players line up on offense. Know who is who before the snap.',
        terms: [
          ['qb', 'Quarterback', 'The leader who takes the snap, then hands off, passes or runs.', IF],
          ['rb', 'Running back', 'Lines up in the backfield and carries the ball on runs; also catches passes and blocks.', ACE],
          ['fb', 'Fullback', 'Lines up in front of the running back in the I-formation and leads the way as a blocker.', IF],
          ['w1', 'Wide receiver', 'Lines up out wide near the sideline and runs routes to catch passes.', GUN],
          ['w3', 'Slot receiver', 'A receiver who lines up between the line and the outside receiver, just off the line of scrimmage.', GUN],
          ['te', 'Tight end', 'Lines up next to a tackle on the line; blocks like a lineman and catches passes like a receiver.', ACE],
          ['c', 'Center', 'The middle of the offensive line; he snaps the ball to the quarterback, then blocks.', ACE],
        ].map(([id, name, def, form]) => ({ id: 'pos-' + id, name, def, q: 'Who is circled?', watch: [id], see: ['o'], wide: 'ends',
          play: quick({ ...form, ...(form === GUN ? NICK : D43) }, undefined, { hide: 'o' }) })),
      },
      {
        name: 'Routes', blurb: 'Slant, post, corner, curl',
        intro: 'Every route has a name. Together they make the route tree.',
        terms: [
          ['slant', 'Slant', 'Two or three hard steps up the field, then cut sharply inside at an angle.', [[18.5, 1], [12.5, 6]]],
          ['go', 'Go route', 'Run straight up the field as fast as you can. Also called a fly or a streak.', [[18.5, 19]]],
          ['out', 'Out route', 'Run up the field about 10 yards, then cut hard toward the sideline.', [[18.5, 8.5], [24.8, 8.5]]],
          ['dig', 'Dig route', 'Run up the field 10 to 12 yards, then cut hard across the middle. Also called an in route.', [[18.5, 10.5], [8, 10.5]]],
          ['post', 'Post route', 'Run up the field, then angle in toward the middle, toward the goalposts.', [[18.5, 8.5], [9.5, 20]]],
          ['corner', 'Corner route', 'Run up the field, then angle out toward the back corner of the end zone. Also called a flag route.', [[18.5, 8.5], [24.5, 18]]],
          ['curl', 'Curl route', 'Run up the field about 10 yards, then turn back inside toward the quarterback and settle. Also called a hook.', [[18.5, 11], [17, 8.8]]],
          ['comeback', 'Comeback route', 'Run deep up the field, then turn back toward the sideline as the ball arrives.', [[18.5, 14], [21.8, 11]]],
          ['hitch', 'Hitch route', 'Run five yards, stop and turn back to face the quarterback.', [[18.5, 4], [18.2, 3]]],
          ['drag', 'Drag route', 'Run across the field just past the line of scrimmage. Also called a shallow cross.', [[17.5, 1.5], [3, 3]]],
        ].map(([id, name, def, pts]) => ({ id, name, def, q: 'What route did the circled receiver run?', watch: ['w2'],
          play: pass({ cast: { ...GUN, ...NICK }, dm: { ...RUSH4, ...COV.c1 }, routes: { w2: pts }, to: 'w2' }) })),
      },
      {
        name: 'Run Plays', blurb: 'Dive, sweep, power, counter',
        intro: 'A run play is named for where the ball goes and how the line blocks for it.',
        terms: [
          { id: 'dive', name: 'Dive', def: 'A quick handoff straight ahead, hitting the gap right next to the center or a guard.', play: run({ cast: { ...IF, ...D43 }, path: [[0.9, -0.4], [1.1, 4.5]], blocks: { fb: { to: [-0.6, 3.6], k: 'block' }, c: { to: [-0.6, 0.1], k: 'block' }, rg: { to: [1.9, 0.2], k: 'block' } }, carry: 1000 }) },
          { id: 'sweep', name: 'Sweep', def: 'The back takes the handoff and runs wide around the end, with blockers out in front of him.', play: run({ cast: { ...IF, ...D43 }, mesh: [2.4, -5.2], qbTo: [1.4, -3.4], path: [[9, -4.6], [13.5, -1.5], [15, 6]], blocks: { lg: { to: [8, -2.6], via: [[0, -2.5]], k: 'block' }, rg: { to: [11, -1], via: [[4, -2.6]], k: 'block' }, fb: { to: [9, 1], k: 'block' } }, carry: 1500 }) },
          { id: 'toss', name: 'Toss', def: 'The quarterback tosses (pitches) the ball to the back, who is already running wide.', play: run({ cast: { ...IF, ...D43 }, hand: 'pitch', rbM: { to: [6.5, -6.2], k: 'route' }, qbTo: [1.2, -2.6], path: [[12, -4], [15, 5]], blocks: { fb: { to: [8, 0], k: 'block' }, te: { to: [6.5, 0.4], k: 'block', on: 'de2' } }, carry: 1300 }) },
          { id: 'power', name: 'Power', def: 'The playside linemen block down, the backside guard pulls through the hole and leads the back into it.', play: run({ cast: { ...IF, ...D43 }, mesh: [0.8, -3.8], path: [[3.5, -1.2], [4.4, 4.5]], blocks: { rt: { to: [2.6, 0.1], k: 'block', on: 'dt2' }, te: { to: [5, 0.2], k: 'block', on: 'de2' }, lg: { to: [4.2, 1.4], via: [[0, -2.4], [3.4, -2]], k: 'block', on: 'slb' }, fb: { to: [6.2, 0], k: 'block' } }, carry: 1200 }) },
          { id: 'counter', name: 'Counter', def: 'The back steps one way to fool the defense, then cuts back the other way behind pulling blockers.', play: run({ cast: { ...IF, ...D43 }, rbM: { to: [0.7, -3.6], via: [[-1.6, -6]], k: 'route' }, path: [[3.4, -1.2], [4.6, 4.5]], blocks: { lg: { to: [5, 0.2], via: [[0, -2.5], [4, -2.2]], k: 'block', on: 'de2' }, fb: { to: [-4, 0.2], k: 'block' } }, carry: 1200 }) },
          { id: 'draw', name: 'Draw play', def: 'The quarterback drops back as if to pass, then hands off once the pass rushers have run up the field.', play: { cast: { ...ACE, ...D43 }, dm: { ...RUSH4, wlb: [-5, 8], mlb: [0, 9], slb: [5, 8], cb1: [-19, 9], cb2: [18, 9], fs: [-3, 14], ss: [6, 11] }, beats: [{ t: 550 }, { t: 700, snap: true, m: { ...PRO, qb: { to: [0, -5.5], k: 'drop' } } }, { t: 450, m: { rb: { to: [0.4, -5.2], k: 'route' } }, p: ['qb', 'rb', 'handoff'], pw: [0.4, 1] }, { t: 1200, m: { rb: { to: [0.8, 6.5], k: 'carry' } } }, { t: 500, job: { mlb: 'pursue', wlb: 'pursue' } }] } },
          { id: 'sneak', name: 'QB sneak', def: 'The quarterback takes the snap and pushes straight ahead behind the center for a yard or two.', watch: ['qb'], play: { cast: { ...IF, ...D43 }, dm: FLOW, beats: [{ t: 600 }, { t: 400, snap: true, m: { c: { to: [0, 0.4], k: 'block' } } }, { t: 900, m: { qb: { to: [0.1, 1.6], k: 'carry' } }, call: { qb: 'SNEAK' } }, { t: 500 }] } },
        ].map((t) => ({ q: 'What run play is this?', watch: ['rb'], ...t })),
      },
      {
        name: 'Formations', blurb: 'Shotgun, I-formation, pistol, trips',
        intro: 'A formation is where the offense lines up before the snap.',
        terms: [
          { id: 'shotgun', name: 'Shotgun', def: 'The quarterback lines up about 5 yards behind the center instead of right under him.', not: ['Trips', 'Empty backfield'], play: quick({ ...GUN, ...NICK }) },
          { id: 'iform', name: 'I-formation', def: 'The quarterback under center with the fullback and running back lined up straight behind him, making an I.', play: quick({ ...IF, ...D43 }) },
          { id: 'single', name: 'Singleback', def: 'One running back behind a quarterback who is under center. Also called Ace.', play: quick({ ...ACE, ...D43 }) },
          { id: 'pistol', name: 'Pistol', def: 'The quarterback about 4 yards behind the center with the running back lined up right behind him.', play: quick({ ...PISTOL, ...NICK }) },
          { id: 'empty', name: 'Empty backfield', def: 'Nobody in the backfield but the quarterback: five receivers spread out.', not: ['Shotgun', 'Trips'], play: quick({ ...EMPTY, ...DIME }) },
          { id: 'trips', name: 'Trips', def: 'Three receivers lined up on the same side of the field.', not: ['Shotgun', 'Empty backfield'], play: pass({ cast: { ...TRIPS, ...NICK, nb: [8.5, 5.5] }, dm: { ...RUSH4, ...COV.c3, nb: [10, 6.5], cb1: [-18, 17], cb2: [18, 17] }, routes: { w3: [[20, 4], [20.3, 3]] }, to: 'w3' }) },
        ].map((t) => ({ q: 'What formation is the offense in?', watch: [], see: ['o'], wide: 'ends', ...t })),
      },
      {
        name: 'Pass Plays', blurb: 'Play-action, screen, bootleg',
        intro: 'Pass plays are routes and fakes built to work together.',
        terms: [
          { id: 'pa', name: 'Play-action', def: 'Fake the handoff to freeze the linebackers, then throw over them.', play: pass({ cast: { ...ACE, ...D43 }, dm: { ...RUSH4, cb1: 'man:w1', cb2: 'man:w2', fs: [0, 16], ss: [7, 11] }, routes: { te: [[5.6, 4], [3, 14]] }, to: 'te', snapM: { rb: { to: [-0.8, -3.4], k: 'route', w: [0.15, 0.6] }, qb: { to: [0, -6], via: [[-0.6, -2.9]], k: 'drop', w: [0.1, 0.9] }, wlb: { to: [-3, 2.4], w: [0.25, 0.8] }, mlb: { to: [-0.5, 2.6], w: [0.25, 0.8] }, slb: { to: [3.6, 2.6], w: [0.25, 0.8] } }, snapB: { call: { qb: 'FAKE' } } }) },
          { id: 'screen', name: 'Screen pass', def: 'Let the rushers come, then throw a short pass to a back behind a wall of linemen who slip out in front of him.', play: pass({ cast: { ...GUN, ...NICK }, dm: { ...COV.c3 }, routes: { rb: [[5, -4.5], [8, -3.6]] }, to: 'rb', snapM: { de1: { to: [-1.5, -5.6], k: 'blitz', w: [0.1, 1.4] }, dt1: { to: [-0.5, -5], k: 'blitz', w: [0.1, 1.4] }, dt2: { to: [0.8, -5.2], k: 'blitz', w: [0.1, 1.4] }, de2: { to: [2, -6], k: 'blitz', w: [0.1, 1.4] }, rg: { to: [9, -1.5], k: 'block', w: [0.35, 1.5] }, rt: { to: [11, 0], k: 'block', w: [0.35, 1.5] }, c: { to: [7, 0.5], k: 'block', w: [0.4, 1.5] } }, after: [{ t: 1000, m: { rb: { to: [11, 5], k: 'carry' } }, call: { rb: 'SCREEN' } }] }) },
          { id: 'boot', name: 'Bootleg', def: 'The quarterback fakes a handoff one way, then rolls out the other way to pass or run.', play: pass({ cast: { ...ACE, ...D43 }, dm: { ...RUSH4, cb1: 'man:w1', cb2: 'man:w2', fs: [0, 15], ss: [7, 10], wlb: [-6, 5], slb: [5, 6] }, routes: { te: [[4, 2.5], [14, 5]] }, to: 'te', snapM: { rb: { to: [-3, -3.4], k: 'route', w: [0.15, 0.6] }, qb: { to: [9, -5.6], via: [[-1, -2.6], [3, -5.5]], k: 'carry', w: [0.1, 1.5] }, mlb: { to: [-2.4, 2.5], w: [0.25, 0.8] } }, snapB: { call: { qb: 'BOOTLEG' } } }) },
          { id: 'verts', name: 'Four verticals', def: 'Four receivers run straight up the field at once to stretch the deep coverage.', play: pass({ cast: { ...GUN, ...NICK }, dm: { ...RUSH4, ...COV.c3 }, routes: { w1: [[-20, 19]], w3: [[-11, 3], [-9, 19]], te: [[5.6, 3], [7.5, 18]], w2: [[18.5, 19]] }, to: 'w3' }) },
          { id: 'flood', name: 'Flood', def: 'Three receivers at three depths on the same side, short, middle and deep, to overload a zone.', play: pass({ cast: { ...GUN, ...NICK }, dm: { ...RUSH4, ...COV.c3 }, routes: { w2: [[18.5, 18]], te: [[5.6, 6], [15, 11]], rb: [[6, -3.5], [13, 1.5]] }, to: 'te' }) },
          { id: 'smash', name: 'Smash', def: 'The outside receiver runs a short hitch and the inside receiver runs a corner route over him, putting the cornerback in a bind.', play: pass({ cast: { ...GUN, ...NICK }, dm: { ...RUSH4, ...COV.c2 }, routes: { w2: [[18.5, 5], [18.2, 4]], te: [[5.8, 8], [15, 16]] }, to: 'te' }) },
        ].map((t) => ({ q: 'What pass play is this?', watch: [], see: ['runners'], ...t })),
      },
      {
        name: 'Reads', blurb: 'Zone read, RPO, hot route',
        intro: 'Great quarterbacks read one defender after the snap and let him decide where the ball goes.',
        terms: [
          { id: 'zoneread', name: 'Zone read', def: 'The quarterback reads the unblocked defensive end: if he crashes on the back, keep it; if he stays wide, hand it off.', q: 'What did the quarterback run?', watch: ['qb', 'de2'],
            play: { cast: { ...GUN, ...NICK }, dm: FLOW, beats: [{ t: 550 }, { t: 450, snap: true }, { t: 700, m: { rb: { to: [-1.4, -4.7], via: [[0.6, -5]], k: 'route' }, de2: { to: [2.6, -1.8] }, qb: { to: [0.2, -5], k: 'walk' } }, call: { de2: 'CRASH' } }, { t: 1300, m: { qb: { to: [12, 6], via: [[6, -2.6]], k: 'carry', round: true } }, call: { qb: 'KEEP' } }, { t: 500 }] },
            read: { q: 'The unblocked end crashes down on the running back. What should the quarterback do?', opts: ['Keep it and run outside', 'Hand it off anyway', 'Throw it deep', 'Take a knee'], stop: 3, why: 'The end took the running back, so the edge is empty. Pull it and go.' } },
          { id: 'rpo', name: 'RPO', def: 'Run-pass option: the quarterback reads a linebacker after the snap. If he steps up for the run, throw behind him; if he drops, hand off.', q: 'What did the offense run?', watch: ['qb', 'mlb'],
            play: { cast: { ...GUN, ...NICK }, dm: { ...RUSH4, cb1: [-19, 8], nb: [-11, 6], cb2: [18, 8], fs: [-3, 14], ss: [6, 10], wlb: 'pursue' }, beats: [{ t: 550 }, { t: 450, snap: true, m: { w3: { to: [-5, 5], via: [[-11, 0.5]], k: 'route', w: [0.1, 2.4] } } }, { t: 600, m: { rb: { to: [-0.6, -4.6], via: [[0.8, -5]], k: 'route' }, mlb: { to: [-0.4, 1.6] } }, call: { mlb: 'STEPS UP' } }, { t: 700, p: ['qb', 'w3', 'throw'] }, { t: 700, m: { w3: { to: [-3, 11], k: 'carry' } } }, { t: 500 }] },
            read: { q: 'The middle linebacker steps up to stop the run. What should the quarterback do?', opts: ['Pull it and throw the slant behind him', 'Hand it off anyway', 'Scramble', 'Spike it'], stop: 3, why: 'The linebacker left the space behind him. That’s where the ball goes.' } },
          { id: 'hot', name: 'Hot route', def: 'When the defense blitzes more rushers than you can block, a receiver cuts his route short and the quarterback throws it right away.', q: 'How did the offense beat the blitz?', watch: ['w3'],
            play: pass({ cast: { ...GUN, ...NICK }, dm: { ...RUSH4, cb1: 'man:w1', cb2: 'man:w2', ss: 'man:te', fs: [0, 16] }, routes: { w3: [[-11, 1.5], [-6.5, 5]], w1: [[-20, 12]], w2: [[18.5, 12]] }, snapM: { mlb: { to: [0.9, -3.5], k: 'blitz', w: [0.1, 1.1] }, nb: { to: [-4.5, -4.4], k: 'blitz', w: [0.1, 1.2] } }, snapB: { call: { mlb: 'BLITZ', nb: 'BLITZ' } }, at: 1150, to: 'w3', after: [{ t: 700, m: { w3: { to: [-4, 12], k: 'carry' } }, call: { w3: 'HOT' } }] }),
            read: { q: 'Two defenders blitz and there aren’t enough blockers. What should the quarterback do?', opts: ['Throw hot to the quick route', 'Hold it for the deep route', 'Hand it off', 'Pump fake'], stop: 2, why: 'A free rusher means no time. The hot route is open right now, where the blitzers left.' } },
          { id: 'checkdown', name: 'Check-down', def: 'When the receivers down the field are covered, throw a short, safe pass to the back underneath.', q: 'Where did the quarterback go with it?', watch: ['rb'], see: ['runners'],
            play: pass({ cast: { ...GUN, ...NICK }, dm: { ...RUSH4, ...COV.c1, wlb: [-3, 7] }, routes: { w1: [[-20, 16]], w2: [[18.5, 16]], w3: [[-11, 12], [-4, 15]], te: [[5.6, 14]], rb: [[6, -3], [7, 1]] }, to: 'rb', at: 2200, after: [{ t: 800, m: { rb: { to: [9, 6], k: 'carry' } } }] }),
            read: { q: 'Every receiver down the field is covered. What should the quarterback do?', opts: ['Check it down to the back', 'Force it into coverage', 'Throw it up for grabs', 'Run backward to buy time'], stop: 3, why: 'A sure five yards beats an interception. The back underneath is open.' } },
          { id: 'option', name: 'Speed option', def: 'The quarterback runs at the edge with the back trailing him, and pitches the ball if the end man comes at him.', q: 'What did the offense run?', watch: ['qb', 'rb'],
            play: { cast: { ...PISTOL, ...NICK }, dm: { ...FLOW, de2: 'hold' }, beats: [{ t: 550 }, { t: 450, snap: true }, { t: 900, m: { qb: { to: [6, -3], k: 'carry' }, rb: { to: [9.5, -5.5], k: 'route' }, de2: { to: [6.4, -1.2] } }, call: { de2: 'COMES AT HIM' } }, { t: 500, p: ['qb', 'rb', 'pitch'], m: { rb: { to: [12.5, -4], k: 'route' } } }, { t: 1100, m: { rb: { to: [15, 7], k: 'carry' } }, call: { rb: 'PITCH' } }, { t: 500 }] },
            read: { q: 'The end man comes right at the quarterback. What should he do?', opts: ['Pitch it to the back', 'Keep it', 'Throw it downfield', 'Slide'], stop: 3, why: 'He took the quarterback, so nobody is left for the back. Pitch it.' } },
        ],
      },
    ],
  },
  d: {
    name: 'Defense', icon: '🛡️',
    levels: [
      {
        name: 'The Basics', blurb: 'Tackle, blitz, sack, interception',
        intro: 'Start here: what a defense is trying to do on every snap.',
        terms: [
          { id: 'tackle', name: 'Tackle', def: 'Bringing the ball carrier to the ground: head up, wrap him up and drive through.', q: 'What did the circled linebacker do?', watch: ['mlb'],
            play: run({ cast: { ...IF, ...D43 }, dm: { ...FLOW, mlb: 'hold' }, path: [[0.9, -0.4], [1.1, 3]], carry: 900, after: [{ t: 400, m: { mlb: { to: [1.1, 3.9] } }, call: { mlb: 'TACKLE' } }] }) },
          { id: 'blitz', name: 'Blitz', def: 'Sending extra rushers, linebackers or defensive backs, after the quarterback.', q: 'What did the linebackers do?', watch: ['mlb', 'wlb'],
            play: pass({ cast: { ...GUN, ...NICK }, dm: { ...RUSH4, ...COV.c0, fs: 'man:rb' }, routes: { w1: [[-20, 10]], w2: [[18.5, 10]] }, snapM: { mlb: { to: [0.9, -5], k: 'blitz', w: [0.1, 1.3] }, wlb: { to: [-2.7, -5.6], k: 'blitz', w: [0.1, 1.4] } }, snapB: { call: { mlb: 'BLITZ', wlb: 'BLITZ' } }, at: 1700, to: 'w2' }) },
          { id: 'sack', name: 'Sack', def: 'Tackling the quarterback behind the line of scrimmage before he can throw.', q: 'What did the circled end do?', watch: ['de2'],
            play: pass({ cast: { ...GUN, ...NICK }, dm: { de1: 'rush', dt1: 'rush', dt2: 'rush', ...COV.c3 }, routes: { w2: [[18.5, 14]], w1: [[-20, 14]] }, snapM: { de2: { to: [0.9, -6.4], via: [[6.4, -3]], k: 'blitz', w: [0.1, 1.9] } }, after: [{ t: 400, call: { de2: 'SACK!' } }] }) },
          { id: 'int', name: 'Interception', def: 'A defender catches a pass meant for the offense, and his team gets the ball.', q: 'What did the circled cornerback do?', watch: ['cb2'],
            play: pass({ cast: { ...GUN, ...NICK }, dm: { ...RUSH4, ...COV.c3, cb2: [17, 6] }, routes: { w2: [[18.5, 8.5], [24.5, 8.5]] }, snapM: { cb2: { to: [21.5, 9.5], w: [0.6, 1.9] } }, to: 'cb2', after: [{ t: 1000, m: { cb2: { to: [12, -6], k: 'carry' } }, call: { cb2: 'PICKED!' } }] }) },
          { id: 'mancov', name: 'Man coverage', def: 'Each defender in coverage follows one receiver wherever he goes.', q: 'What coverage is the defense playing?', watch: [], see: ['d', 'runners'],
            play: pass({ cast: { ...GUN, ...NICK }, dm: { ...RUSH4, ...COV.c1 }, trailAuto: true, routes: { w1: [[-20, 6], [-11, 10]], w3: [[-11, 6], [-18, 9]], te: [[5.6, 4], [0, 8]], w2: [[18.5, 12]] }, at: 2600 }) },
          { id: 'zonecov', name: 'Zone coverage', def: 'Each defender in coverage guards an area of the field and plays whoever comes into it.', q: 'What coverage is the defense playing?', watch: [], see: ['d', 'runners'],
            play: pass({ cast: { ...GUN, ...NICK }, dm: { ...RUSH4, ...COV.c3 }, trailAuto: true, routes: { w1: [[-20, 6], [-11, 10]], w3: [[-11, 6], [-18, 9]], te: [[5.6, 4], [0, 8]], w2: [[18.5, 12]] }, at: 2600 }) },
        ],
      },
      {
        name: 'Positions', blurb: 'End, tackle, linebacker, safety',
        intro: 'Eleven players line up on defense too: the line, the linebackers and the secondary.',
        terms: [
          ['de2', 'Defensive end', 'Lines up on the edge of the defensive line; rushes the passer and keeps runs from getting outside.'],
          ['dt1', 'Defensive tackle', 'Lines up inside, across from a guard; stops runs up the middle and pushes the pocket.'],
          ['mlb', 'Middle linebacker', 'The Mike: lines up in the middle behind the line, makes the defensive calls and tackles all over the field.'],
          ['slb', 'Outside linebacker', 'Lines up outside behind the line; plays the run, covers the flat and rushes off the edge.'],
          ['cb1', 'Cornerback', 'Covers the wide receivers out near the sideline.'],
          ['fs', 'Free safety', 'The deepest defender, the last line of defense: reads the quarterback and helps deep.'],
          ['ss', 'Strong safety', 'Lines up closer to the line, usually on the tight end’s side; helps against the run and in coverage.'],
        ].map(([id, name, def]) => ({ id: 'dpos-' + id, name, def, q: 'Who is circled?', watch: [id], see: ['d'], wide: 'ends',
          play: quick({ ...ACE, ...D43 }, { ...RUSH4, cb1: 'man:w1', cb2: 'man:w2', wlb: [-6, 6], mlb: [0, 8], slb: [6, 6], fs: [0, 16], ss: [7, 10] }, { hide: 'd' }) })),
      },
      {
        name: 'Fronts', blurb: '4-3, 3-4, nickel, dime',
        intro: 'A front is named for how many linemen and linebackers line up: linemen first.',
        terms: [
          { id: 'f43', name: '4-3 defense', def: 'Four down linemen and three linebackers behind them.', play: front({ ...IF, ...D43 }) },
          { id: 'f34', name: '3-4 defense', def: 'Three down linemen, a nose tackle in the middle, and four linebackers behind them.', play: front({ ...IF, ...D34 }) },
          { id: 'nickel', name: 'Nickel defense', def: 'Five defensive backs: a fifth one, the nickelback, replaces a linebacker to cover a third receiver.', play: front({ ...GUN, ...NICK }) },
          { id: 'dime', name: 'Dime defense', def: 'Six defensive backs, for passing downs against four or five receivers.', play: front({ ...EMPTY, ...DIME }) },
          { id: 'goal', name: 'Goal line defense', def: 'Extra linemen and linebackers packed in tight to stop a short run near the goal line.', play: front({ ...OL, qb: 'qb', fb: 'ifb', rb: 'irb', te: 'te', t2: 'lte', w1: [-9, -0.9], ...GOAL }, { goal: 3 }) },
        ].map((t) => ({ q: 'What defense is lined up?', watch: [], see: ['box'], ...t })),
      },
      {
        name: 'Coverages', blurb: 'Cover 1, 2, 3, 4, Tampa 2',
        intro: 'Coverages are named for how many defenders play deep. Watch the safeties.',
        terms: [
          ['c0', 'Cover 0', 'Man-to-man on every receiver with nobody deep, usually with a blitz.'],
          ['c1', 'Cover 1', 'Man-to-man underneath with one free safety deep in the middle.'],
          ['c2', 'Cover 2', 'Two safeties split the deep field in halves; five defenders play zones underneath.'],
          ['c3', 'Cover 3', 'Three deep defenders, two corners and a safety, each take a third of the deep field; four play underneath.'],
          ['c4', 'Cover 4', 'Four deep defenders each take a quarter of the deep field. Also called quarters.'],
          ['t2', 'Tampa 2', 'Cover 2 with the middle linebacker running deep down the middle of the field.'],
        ].map(([id, name, def]) => ({ id: 'cov-' + id, name, def, q: 'What coverage is this?', watch: [], see: ['d', 'runners'],
          play: pass({ cast: { ...GUN, ...NICK }, dm: { ...RUSH4, ...COV[id] }, trailAuto: true, routes: { w1: [[-20, 16]], w3: [[-11, 3], [-9, 15]], te: [[5.6, 3], [6.5, 14]], w2: [[18.5, 16]], rb: [[6, -3], [9, 1]] }, at: 2700,
            snapM: id === 'c0' ? { mlb: { to: [0.9, -5], k: 'blitz', w: [0.1, 1.3] }, wlb: { to: [-2.7, -5.4], k: 'blitz', w: [0.1, 1.4] } } : {} }) })),
      },
      {
        name: 'Gaps & the Edge', blurb: 'A, B, C, D gaps, contain',
        intro: 'Gaps are the spaces between offensive linemen, lettered from the center out.',
        terms: [
          ...[['agap', 'A gap', 'The space between the center and a guard.', 0.9], ['bgap', 'B gap', 'The space between a guard and a tackle.', 2.7], ['cgap', 'C gap', 'The space between a tackle and the tight end, just outside the tackle.', 4.5], ['dgap', 'D gap', 'The space outside the tight end.', 7.2]]
            .map(([id, name, def, gx]) => ({ id, name, def, q: 'Which gap did the circled linebacker shoot?', watch: ['mlb'], opts: ['A gap', 'B gap', 'C gap', 'D gap'],
              play: pass({ cast: { ...GUN, ...D43 }, dm: { ...RUSH4, cb1: 'man:w1', cb2: 'man:w2', slb: 'man:te', wlb: 'man:w3', fs: [0, 16], ss: [6, 11] }, routes: { w1: [[-20, 8]], w2: [[18.5, 8]] }, snapM: { mlb: { to: [gx * 0.7, -4.6], via: [[gx, 2.4], [gx, -0.6]], k: 'blitz', w: [0.08, 1.3] } }, snapB: { call: { mlb: name.toUpperCase() } }, at: 1600, to: 'w2' }) })),
          { id: 'contain', name: 'Contain', def: 'The edge defender keeps the ball carrier inside him, never letting him get around the corner.', q: 'What did the circled end do?', watch: ['de2'], opts: ['Contain', 'Spill', 'Drop into coverage', 'Stunt'],
            play: pass({ cast: { ...GUN, ...NICK }, dm: { de1: 'rush', dt1: 'rush', dt2: 'rush', ...COV.c1 }, routes: { w1: [[-20, 14]], w2: [[18.5, 14]] }, snapM: { de2: { to: [8, -3.4], w: [0.1, 1.3] } }, after: [{ t: 1100, m: { qb: { to: [3, 2.5], via: [[5.6, -5.4]], k: 'carry', round: true }, de2: { to: [4.6, 1.6], w: [0.15, 1] } }, call: { de2: 'CONTAIN' } }] }) },
          { id: 'spill', name: 'Spill', def: 'Take on the lead blocker with your inside shoulder and force the runner to bounce outside, where your teammates are waiting.', q: 'What did the circled linebacker do to the blocker?', watch: ['slb'], opts: ['Spill', 'Contain', 'Drop into coverage', 'Stunt'],
            play: run({ cast: { ...IF, ...D43 }, dm: { ...FLOW, slb: 'hold' }, mesh: [0.8, -3.8], path: [[3.6, -1.4], [8.5, -0.6], [10.5, 3.5]], blocks: { lg: { to: [3.7, 0], via: [[0, -2.4], [3.2, -2]], k: 'block', on: 'slb' } }, pre: [], carry: 1400, after: [{ t: 500, m: { slb: { to: [3.6, 1.2] }, cb2: { to: [10.6, 4.6] } }, call: { slb: 'SPILL' } }] }) },
        ],
      },
      {
        name: 'Pressure', blurb: 'Corner blitz, zone blitz, stunt, spy',
        intro: 'Pressure is how a defense gets to the quarterback before he’s ready.',
        terms: [
          { id: 'cblitz', name: 'Corner blitz', def: 'A cornerback leaves his receiver and rushes the quarterback from the outside.', q: 'Who blitzed?', watch: [], see: ['dmovers'],
            play: pass({ cast: { ...GUN, ...NICK }, dm: { ...RUSH4, nb: 'man:w3', ss: 'man:te', cb2: 'man:w2', fs: 'man:w1', wlb: [-3, 8], mlb: [3, 8] }, routes: { w1: [[-20, 10]], w2: [[18.5, 10]] }, snapM: { cb1: { to: [-1.2, -6.2], via: [[-9, -0.8]], k: 'blitz', w: [0.05, 1.6] } }, snapB: { call: { cb1: 'CORNER BLITZ' } }, at: 1800 }) },
          { id: 'sblitz', name: 'Safety blitz', def: 'A safety comes down from deep and rushes the quarterback.', q: 'Who blitzed?', watch: [], see: ['dmovers'],
            play: pass({ cast: { ...GUN, ...NICK }, dm: { ...RUSH4, ...COV.c1, mlb: 'man:te', ss: 'hold' }, routes: { w1: [[-20, 10]], w2: [[18.5, 10]] }, snapM: { ss: { to: [1.2, -6.2], via: [[4.6, 0]], k: 'blitz', w: [0, 1.6] } }, snapB: { call: { ss: 'SAFETY BLITZ' } }, at: 1800 }) },
          { id: 'zblitz', name: 'Zone blitz', def: 'Linebackers blitz while a defensive lineman drops back into coverage to take their place. Also called a fire zone.', q: 'What pressure did the defense bring?', watch: ['de2', 'mlb', 'wlb'],
            play: pass({ cast: { ...GUN, ...NICK }, dm: { de1: 'rush', dt1: 'rush', dt2: 'rush', ...COV.c3, mlb: 'hold', wlb: 'hold' }, routes: { w1: [[-20, 10]], w2: [[18.5, 10]], te: [[5.6, 6]] }, snapM: { mlb: { to: [0.9, -5.2], k: 'blitz', w: [0.08, 1.3] }, wlb: { to: [-2.7, -5.6], k: 'blitz', w: [0.08, 1.4] }, de2: { to: [8, 5.5], w: [0.1, 1] } }, snapB: { call: { de2: 'DROPS', mlb: 'BLITZ' } }, at: 1700, to: 'w2' }) },
          { id: 'stunt', name: 'Stunt', def: 'Two defensive linemen cross paths on the rush to confuse the blockers. Also called a twist.', q: 'What did the two circled linemen do?', watch: ['de1', 'dt1'],
            play: pass({ cast: { ...GUN, ...NICK }, dm: { dt2: 'rush', de2: 'rush', ...COV.c3 }, routes: { w1: [[-20, 12]], w2: [[18.5, 12]] }, snapM: { de1: { to: [-0.9, -2.6], via: [[-2.8, -0.3]], k: 'blitz', w: [0.08, 0.9] }, dt1: { to: [-4.6, -4.4], via: [[-2.6, 0.6], [-5.6, -0.6]], k: 'blitz', w: [0.3, 1.5] } }, snapB: { call: { de1: 'TWIST' } }, at: 1800, to: 'w1' }) },
          { id: 'spy', name: 'QB spy', def: 'One defender’s only job is to mirror the quarterback and tackle him if he runs.', q: 'What was the circled linebacker’s job?', watch: ['mlb'],
            play: pass({ cast: { ...GUN, ...NICK }, dm: { ...RUSH4, ...COV.c1, mlb: 'spy' }, routes: { w1: [[-20, 14]], w2: [[18.5, 14]] }, after: [{ t: 1000, m: { qb: { to: [-4, 1.2], via: [[-3, -6]], k: 'carry', round: true } } }, { t: 400, m: { mlb: { to: [-3.8, 2.4] } }, call: { mlb: 'SPY' } }] }) },
        ],
      },
      {
        name: 'Coverage Technique', blurb: 'Press, off, bracket, robber',
        intro: 'How a defensive back plays his receiver.',
        terms: [
          { id: 'press', name: 'Press coverage', def: 'Line up right in front of the receiver at the line and jam him to throw off his route.', q: 'How did the circled cornerback play?', watch: ['cb2'],
            play: pass({ cast: { ...GUN, ...NICK, cb2: [18.5, 0.4] }, dm: { ...RUSH4, ...COV.c1, cb2: 'hold' }, routes: { w2: [[18.8, 0], [19.4, 12]] }, snapM: { cb2: { to: [18.9, 1.2], w: [0.05, 0.5], then: 'man:w2' } }, snapB: { call: { cb2: 'JAM' } }, at: 2000 }) },
          { id: 'off', name: 'Off coverage', def: 'Line up 7 or 8 yards off the receiver, giving him a cushion so he can’t get behind you.', q: 'How did the circled cornerback play?', watch: ['cb2'],
            play: pass({ cast: { ...GUN, ...NICK, cb2: [18.5, 7.5] }, dm: { ...RUSH4, ...COV.c3, cb2: [18.5, 9] }, routes: { w2: [[18.5, 4.5], [18.2, 3.5]] }, to: 'w2', after: [{ t: 500, m: { cb2: { to: [18.4, 4.6] } } }] }) },
          { id: 'bracket', name: 'Bracket', def: 'Two defenders cover one receiver: one underneath him and one over the top.', q: 'How did the defense cover the circled receiver?', watch: ['w2'], see: ['dmovers'],
            play: pass({ cast: { ...GUN, ...NICK }, dm: { ...RUSH4, cb1: 'man:w1', nb: 'man:w3', mlb: 'man:te', wlb: 'man:rb', fs: [0, 16], cb2: 'hold', ss: 'hold' }, routes: { w2: [[18.5, 12], [14, 15]] }, snapM: { cb2: { to: [16.6, 9], w: [0.1, 1.6] }, ss: { to: [15.5, 17.5], w: [0.1, 1.7] } }, snapB: { call: { cb2: 'UNDER', ss: 'OVER' } }, at: 2200, to: 'w1' }) },
          { id: 'robber', name: 'Robber', def: 'A safety comes down from deep into the middle to jump crossing routes and steal the pass.', q: 'What did the circled safety do?', watch: ['fs'],
            play: pass({ cast: { ...GUN, ...NICK }, dm: { ...RUSH4, cb1: 'man:w1', nb: 'man:w3', cb2: 'man:w2', ss: [6, 16], fs: 'hold' }, routes: { te: [[5.6, 10], [-3, 10]] }, snapM: { fs: { to: [-1, 9.6], w: [0.1, 1.5] } }, snapB: { call: { fs: 'ROBBER' } }, to: 'fs', after: [{ t: 900, m: { fs: { to: [-6, 1], k: 'carry' } } }] }) },
          { id: 'jump', name: 'Jump the route', def: 'Read the receiver and the quarterback, break on the throw before the ball is out, and step in front of it.', q: 'What did the circled cornerback do?', watch: ['cb2'],
            play: pass({ cast: { ...GUN, ...NICK }, dm: { ...RUSH4, ...COV.c3, cb2: [17, 5] }, routes: { w2: [[18.5, 1], [12.5, 6]] }, snapM: { cb2: { to: [15, 4.2], w: [0.55, 1.15] } }, snapB: { call: { cb2: 'JUMPS IT' } }, to: 'cb2', after: [{ t: 1000, m: { cb2: { to: [10, 18], k: 'carry' } }, call: { cb2: 'PICK SIX' } }] }) },
        ],
      },
    ],
  },
};

// The action camera (Dec 11 2026) keeps whoever the question is about in the picture: the circled players, plus `see`
// for a question about a whole group (the formation, the front, the coverage shell, the routes). `wide: 'ends'` wants
// the group only before the snap and at the whistle (a lineup question: close on the action in between). See
// field.mjs, CAM.
for (const tr of Object.values(TRACKS)) for (const lv of tr.levels) for (const t of lv.terms) t.play.cam = { watch: t.watch || [], see: t.see || [], ends: t.wide === 'ends' };
