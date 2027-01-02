/* Capra Lab build: lays the native games out under public/ next to the hub.
 *
 * The hub (public/index.html, public/lab/, public/assets/) is committed as-is.
 * Each native game keeps its source in games/<game>/ and is copied to
 * public/<game>/ here. Primal Survival keeps the layout it had as its own site:
 *
 *   public/primal-survival/index.html      <- games/primal-survival/client/index.html
 *   public/primal-survival/client/*        <- browser modules and assets
 *   public/primal-survival/shared/*        <- byte-identical to what the API imports
 *
 * The game's own checks run first, so a broken module graph or a missing
 * dependency fails the deploy instead of shipping a broken game.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

async function copyDir(from, to) {
  await fs.mkdir(to, { recursive: true });
  for (const entry of await fs.readdir(from, { withFileTypes: true })) {
    if (entry.name === 'index.html') continue;
    const src = path.join(from, entry.name), dst = path.join(to, entry.name);
    if (entry.isDirectory()) await copyDir(src, dst);
    else await fs.copyFile(src, dst);
  }
}

async function buildPrimalSurvival() {
  const game = path.join(ROOT, 'games', 'primal-survival');
  await import(path.join(game, 'scripts', 'check-modules.mjs'));
  await import(path.join(game, 'scripts', 'check-deps.mjs'));

  const out = path.join(ROOT, 'public', 'primal-survival');
  await fs.rm(out, { recursive: true, force: true });
  await copyDir(path.join(game, 'client'), path.join(out, 'client'));
  await copyDir(path.join(game, 'shared'), path.join(out, 'shared'));
  const html = await fs.readFile(path.join(game, 'client', 'index.html'), 'utf8');
  if (!html.includes('src="./app.js"')) throw new Error('primal-survival: index.html no longer loads ./app.js');
  await fs.writeFile(path.join(out, 'index.html'), html.replace('src="./app.js"', 'src="./client/app.js"'));
  /* the 3D battlefield and figurines, bundled with three.js over the copied source (app.js loads it once it's up) */
  const esbuild = await import('esbuild');
  await esbuild.build({ entryPoints: [path.join(game, 'client', 'stage3d.js')], bundle: true, minify: true, format: 'esm', target: ['safari15', 'chrome100'], outfile: path.join(out, 'client', 'stage3d.js'), logLevel: 'warning', legalComments: 'none' });
  console.log('built public/primal-survival/');
}

/* Par-Tee Time is one page, plus its 3D course (three.js, from node_modules) bundled into one module
   that the page loads once it's up (without it the comic course stays) */
async function buildParTeeTime() {
  const game = path.join(ROOT, 'games', 'par-tee-time'), out = path.join(ROOT, 'public', 'par-tee-time');
  await fs.rm(out, { recursive: true, force: true });
  await fs.mkdir(out, { recursive: true });
  await fs.copyFile(path.join(game, 'index.html'), path.join(out, 'index.html'));
  const esbuild = await import('esbuild');
  await esbuild.build({ entryPoints: [path.join(game, 'course3d.js')], bundle: true, minify: true, format: 'esm', target: ['safari15', 'chrome100'], outfile: path.join(out, 'course3d.js'), logLevel: 'warning', legalComments: 'none' });
  console.log('built public/par-tee-time/');
}

/* Swerve Planet: one page and its icon; its leaderboard is netlify/functions/swerve-planet.mjs */
async function buildSwervePlanet() {
  const game = path.join(ROOT, 'games', 'swerve-planet'), out = path.join(ROOT, 'public', 'swerve-planet');
  await fs.rm(out, { recursive: true, force: true });
  await fs.mkdir(out, { recursive: true });
  for (const f of ['index.html', 'apple-touch-icon.png']) await fs.copyFile(path.join(game, f), path.join(out, f));
  console.log('built public/swerve-planet/');
}

/* Don't Look!: a page and three modules, no server (no leaderboard on purpose) */
async function buildDontLook() {
  const game = path.join(ROOT, 'games', 'dont-look'), out = path.join(ROOT, 'public', 'dont-look');
  await fs.rm(out, { recursive: true, force: true });
  await fs.mkdir(out, { recursive: true });
  for (const f of ['index.html', 'game.js', 'logic.js', 'words.js']) await fs.copyFile(path.join(game, f), path.join(out, f));
  console.log('built public/dont-look/');
}

/* Goat Getaway: a page, its art and the puzzle rules (the same file the server checks solves
   with), the 3D pen bundled with three.js, plus the practice pens as JSON; its server is netlify/functions/goat-getaway.mjs */
async function buildGoatGetaway() {
  const game = path.join(ROOT, 'games', 'goat-getaway'), out = path.join(ROOT, 'public', 'goat-getaway');
  await fs.rm(out, { recursive: true, force: true });
  await fs.mkdir(path.join(out, 'shared'), { recursive: true });
  for (const f of ['index.html', 'game.js', 'art.js']) await fs.copyFile(path.join(game, f), path.join(out, f));
  await fs.copyFile(path.join(game, 'shared', 'puzzle.mjs'), path.join(out, 'shared', 'puzzle.mjs'));
  const { practicePens } = await import(path.join(game, 'server', 'daily.js'));
  await fs.writeFile(path.join(out, 'practice.json'), JSON.stringify(practicePens()));
  // the 3D pen (three.js, from node_modules) is bundled into one module; game.js loads it after the page is up
  const esbuild = await import('esbuild');
  await esbuild.build({ entryPoints: [path.join(game, 'pen3d.js')], bundle: true, minify: true, format: 'esm', target: ['safari15', 'chrome100'], outfile: path.join(out, 'pen3d.js'), logLevel: 'warning', legalComments: 'none' });
  console.log('built public/goat-getaway/');
}

/* Classified: a page, its script and the shared rules and avatars (the share page uses the same
   art). The missions, questions and awards are checked, then baked into
   games/classified/server/content.gen.mjs for its function (netlify/functions/classified.mjs). */
async function buildClassified() {
  const game = path.join(ROOT, 'games', 'classified'), out = path.join(ROOT, 'public', 'classified');
  const { loadContent, problems } = await import(path.join(game, 'server', 'content.mjs'));
  const content = loadContent();
  const bad = problems(content);
  if (bad.length) throw new Error('classified content:\n  ' + bad.join('\n  '));
  await fs.writeFile(path.join(game, 'server', 'content.gen.mjs'),
    `// Built by scripts/build.mjs from games/classified/content/. Edit those files, not this one.\nexport const CONTENT = ${JSON.stringify(content)};\n`);
  await fs.rm(out, { recursive: true, force: true });
  await fs.mkdir(path.join(out, 'shared'), { recursive: true });
  for (const f of ['index.html', 'game.js']) await fs.copyFile(path.join(game, f), path.join(out, f));
  for (const f of ['rules.mjs', 'avatar.mjs']) await fs.copyFile(path.join(game, 'shared', f), path.join(out, 'shared', f));
  console.log(`built public/classified/ (${content.missions.length} missions, ${content.prompts.length} questions, ${content.awards.length} awards)`);
}

/* No Cap: the decks are checked (problems()) and baked into the function, so the answers never
   reach public/; the page gets index.html, game.js and the shared rules. */
async function buildNoCap() {
  const game = path.join(ROOT, 'games', 'no-cap'), out = path.join(ROOT, 'public', 'no-cap');
  const { loadDecks, problems, duplicates } = await import(path.join(game, 'server', 'load.mjs'));
  const decks = loadDecks(game);
  const bad = [...duplicates(decks), ...decks.flatMap((d) => problems(d))];
  if (bad.length) throw new Error('no-cap decks:\n  ' + bad.join('\n  '));
  await fs.writeFile(path.join(game, 'server', 'decks.gen.mjs'),
    `// Built by scripts/build.mjs from games/no-cap/decks/. Edit those files, not this one.\nexport const DECKS = ${JSON.stringify(decks.map(({ file, ...d }) => ({ ...d, cards: d.cards.map(({ src, ...c }) => c) })))};\n`);
  await fs.rm(out, { recursive: true, force: true });
  await fs.mkdir(path.join(out, 'shared'), { recursive: true });
  for (const f of ['index.html', 'game.js']) await fs.copyFile(path.join(game, f), path.join(out, f));
  await fs.copyFile(path.join(game, 'shared', 'rules.mjs'), path.join(out, 'shared', 'rules.mjs'));
  console.log(`built public/no-cap/ (${decks.length} decks, ${decks.reduce((n, d) => n + d.cards.length, 0)} cards)`);
}

/* Screensaver: the page and the shared board engine (the server scores runs with the same file). */
async function buildScreensaver() {
  const game = path.join(ROOT, 'games', 'screensaver'), out = path.join(ROOT, 'public', 'screensaver');
  await fs.rm(out, { recursive: true, force: true });
  await fs.mkdir(path.join(out, 'shared'), { recursive: true });
  for (const f of ['index.html', 'game.js']) await fs.copyFile(path.join(game, f), path.join(out, f));
  await fs.copyFile(path.join(game, 'shared', 'board.mjs'), path.join(out, 'shared', 'board.mjs'));
  console.log('built public/screensaver/');
}

/* Mind Heist: its own build validates the decks and bundles the app and the function;
   here it writes them into public/mind-heist/ and netlify/functions/mind-heist.mjs */
async function buildMindHeist() {
  const { execFileSync } = await import('node:child_process');
  const out = path.join(ROOT, 'public', 'mind-heist');
  await fs.rm(out, { recursive: true, force: true });
  execFileSync(process.execPath, [path.join(ROOT, 'games', 'mind-heist', 'build.mjs')], {
    stdio: 'inherit',
    env: { ...process.env, MH_PUBLIC: out, MH_FUNCTION: path.join(ROOT, 'netlify', 'functions', 'mind-heist.mjs') },
  });
  console.log('built public/mind-heist/');
}

/* Three Clue Crew: a page, the rounds and the daily logic, no server (Nov 12 2026) */
async function buildThreeClueCrew() {
  const game = path.join(ROOT, 'games', 'three-clue-crew'), out = path.join(ROOT, 'public', 'three-clue-crew');
  await fs.rm(out, { recursive: true, force: true });
  await fs.mkdir(out, { recursive: true });
  for (const f of ['index.html', 'game.js', 'logic.mjs', 'rounds.js']) await fs.copyFile(path.join(game, f), path.join(out, f));
  console.log('built public/three-clue-crew/');
}

/* Word Chain: a page, the chains and the rules, no server of its own: the daily posts to the daily boards (Dec 17 2026) */
async function buildWordChain() {
  const game = path.join(ROOT, 'games', 'word-chain'), out = path.join(ROOT, 'public', 'word-chain');
  await fs.rm(out, { recursive: true, force: true });
  await fs.mkdir(out, { recursive: true });
  for (const f of ['index.html', 'game.js', 'logic.mjs', 'chains.mjs']) await fs.copyFile(path.join(game, f), path.join(out, f));
  console.log('built public/word-chain/');
}

/* Freeze Frame: a page, the movies and the rules, no server (Dec 31 2026) */
async function buildFreezeFrame() {
  const game = path.join(ROOT, 'games', 'freeze-frame'), out = path.join(ROOT, 'public', 'freeze-frame');
  await fs.rm(out, { recursive: true, force: true });
  await fs.mkdir(out, { recursive: true });
  for (const f of ['index.html', 'game.js', 'logic.mjs', 'movies.mjs', 'art.mjs']) await fs.copyFile(path.join(game, f), path.join(out, f));
  await fs.mkdir(path.join(out, 'decks'), { recursive: true });
  for (const f of await fs.readdir(path.join(game, 'decks'))) if (f.endsWith('.mjs')) await fs.copyFile(path.join(game, 'decks', f), path.join(out, 'decks', f));
  console.log('built public/freeze-frame/');
}

/* Puzzled Spin: a page and the puzzle maker, no server (Nov 12 2026) */
async function buildPuzzledSpin() {
  const game = path.join(ROOT, 'games', 'puzzled-spin'), out = path.join(ROOT, 'public', 'puzzled-spin');
  await fs.rm(out, { recursive: true, force: true });
  await fs.mkdir(out, { recursive: true });
  for (const f of ['index.html', 'game.js', 'logic.mjs']) await fs.copyFile(path.join(game, f), path.join(out, f));
  console.log('built public/puzzled-spin/');
}

/* Send It!: a homemade flying machine off the pier, flown by tilting the phone, no server (Nov 14 2026) */
async function buildSendIt() {
  const game = path.join(ROOT, 'games', 'send-it'), out = path.join(ROOT, 'public', 'send-it');
  await fs.rm(out, { recursive: true, force: true });
  await fs.mkdir(out, { recursive: true });
  for (const f of ['index.html', 'game.js', 'logic.mjs', 'rear.mjs']) await fs.copyFile(path.join(game, f), path.join(out, f));
  console.log('built public/send-it/');
}

/* IRL: real moves in front of the camera (Nov 14 2026). The pose model runs on the phone: MediaPipe's
   tasks-vision bundle and wasm (from node_modules) and the lite pose model (games/irl/models) are
   served from the lab itself, next to the page. The workouts' 3D places (games/irl/world/, three.js
   from node_modules) are bundled by esbuild into public/irl/world.js. */
async function buildIrl() {
  const game = path.join(ROOT, 'games', 'irl'), out = path.join(ROOT, 'public', 'irl');
  const tv = path.join(ROOT, 'node_modules', '@mediapipe', 'tasks-vision');
  await fs.rm(out, { recursive: true, force: true });
  await fs.mkdir(path.join(out, 'vendor', 'wasm'), { recursive: true });
  await fs.mkdir(path.join(out, 'models'), { recursive: true });
  for (const f of ['index.html', 'game.js', 'logic.mjs', 'sports.mjs', 'scene.js', 'workout.mjs']) await fs.copyFile(path.join(game, f), path.join(out, f));
  // the workouts' 3D places (Nov 19 2026): world/ and three.js bundled into one file, loaded only when a place is up
  const esbuild = await import('esbuild');
  await esbuild.build({ entryPoints: [path.join(game, 'world', 'index.js')], bundle: true, minify: true, format: 'esm', target: ['safari15', 'chrome100'], outfile: path.join(out, 'world.js'), logLevel: 'warning', legalComments: 'none' });
  // tasks-vision posts usage numbers (which task ran, how fast) to Google every minute; IRL promises
  // nothing leaves the phone, so the copy we serve has that send switched off. The build stops if a
  // new version moves it, so it can't come back unnoticed.
  const bundle = await fs.readFile(path.join(tv, 'vision_bundle.mjs'), 'utf8');
  const SEND = 'this.o.send({url:"https://odml.pa.googleapis.com/v1/log"';
  if (bundle.split(SEND).length !== 2) throw new Error('IRL: tasks-vision changed its usage logging; switch it off again in scripts/build.mjs');
  await fs.writeFile(path.join(out, 'vendor', 'vision_bundle.mjs'), bundle.replace(SEND, 'r=null,t?.();return;' + SEND));
  for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) await fs.copyFile(path.join(tv, 'wasm', f), path.join(out, 'vendor', 'wasm', f));
  await fs.copyFile(path.join(game, 'models', 'pose_landmarker_lite.task'), path.join(out, 'models', 'pose_landmarker_lite.task'));
  console.log('built public/irl/');
}

/* Tough Sleddin: a goat on a saucer sled down three winter worlds (Nov 22 2026). three.js and IRL's world kit
   bundled with the game by esbuild into one module. No server. */
async function buildToughSleddin() {
  const game = path.join(ROOT, 'games', 'tough-sleddin'), out = path.join(ROOT, 'public', 'tough-sleddin');
  await fs.rm(out, { recursive: true, force: true });
  await fs.mkdir(out, { recursive: true });
  await fs.copyFile(path.join(game, 'index.html'), path.join(out, 'index.html'));
  const esbuild = await import('esbuild');
  await esbuild.build({ entryPoints: [path.join(game, 'game.js')], bundle: true, minify: true, format: 'esm', target: ['safari15', 'chrome100'], outfile: path.join(out, 'game.js'), logLevel: 'warning', legalComments: 'none' });
  console.log('built public/tough-sleddin/');
}

/* Color by Numbers: 100 cuddly pictures drawn from a kit, four levels from 1st grade to grown-ups (Nov 21 2026). No server. */
async function buildColorByNumbers() {
  const game = path.join(ROOT, 'games', 'color-by-numbers'), out = path.join(ROOT, 'public', 'color-by-numbers');
  await fs.rm(out, { recursive: true, force: true });
  await fs.mkdir(out, { recursive: true });
  for (const f of ['index.html', 'game.js', 'logic.mjs', 'render.mjs', 'library.mjs', 'art-kit.mjs', 'art-critters.mjs', 'art-props.mjs', 'art-friends.mjs', 'art-scenes.mjs']) await fs.copyFile(path.join(game, f), path.join(out, f));
  console.log('built public/color-by-numbers/');
}

/* Heist Adrenaline: Mind Heist's old night-vision maze, moved over as a break-in at the precinct's evidence room
   (Nov 28 2026). A page, the simulation and JC's theme; no server. */
async function buildHeistAdrenaline() {
  const game = path.join(ROOT, 'games', 'heist-adrenaline'), out = path.join(ROOT, 'public', 'heist-adrenaline');
  await fs.rm(out, { recursive: true, force: true });
  await fs.mkdir(out, { recursive: true });
  for (const f of ['index.html', 'game.js', 'sim.mjs', 'theme.mp3']) await fs.copyFile(path.join(game, f), path.join(out, f));
  // the 3D floor plan (three.js, from node_modules) is bundled into one module; game.js loads it after the page is up
  const esbuild = await import('esbuild');
  await esbuild.build({ entryPoints: [path.join(game, 'floor3d.js')], bundle: true, minify: true, format: 'esm', target: ['safari15', 'chrome100'], outfile: path.join(out, 'floor3d.js'), logLevel: 'warning', legalComments: 'none' });
  console.log('built public/heist-adrenaline/');
}

/* Ball IQ: basketball and football IQ, offense and defense, animated plays and a 5-second clock (Nov 29 2026). No server. */
async function buildBallIQ() {
  const game = path.join(ROOT, 'games', 'ball-iq'), out = path.join(ROOT, 'public', 'ball-iq');
  await fs.rm(out, { recursive: true, force: true });
  await fs.mkdir(out, { recursive: true });
  for (const f of ['index.html', 'game.js', 'court.mjs', 'draw.js', 'plays.mjs', 'field.mjs', 'draw-football.js', 'football.mjs']) await fs.copyFile(path.join(game, f), path.join(out, f));
  // the 3D court and field (Dec 2026): board3d.js and three.js bundled into one module; game.js loads it after the page is up
  const esbuild = await import('esbuild');
  await esbuild.build({ entryPoints: [path.join(game, 'board3d.js')], bundle: true, minify: true, format: 'esm', target: ['safari15', 'chrome100'], outfile: path.join(out, 'board3d.js'), logLevel: 'warning', legalComments: 'none' });
  console.log('built public/ball-iq/');
}

/* Sketchy: the party drawing game (Nov 29 2026). The page and the shared rules; the sayings stay with the server. */
async function buildSketchy() {
  const game = path.join(ROOT, 'games', 'sketchy'), out = path.join(ROOT, 'public', 'sketchy');
  await fs.rm(out, { recursive: true, force: true });
  await fs.mkdir(path.join(out, 'shared'), { recursive: true });
  for (const f of ['index.html', 'game.js']) await fs.copyFile(path.join(game, f), path.join(out, f));
  await fs.copyFile(path.join(game, 'shared', 'rules.mjs'), path.join(out, 'shared', 'rules.mjs'));
  console.log('built public/sketchy/');
}

/* You Toast: a sea of toasters, a 60-second heat of toast fireworks, aimed by pointing the phone (Dec 9 2026). No server. */
async function buildYouToast() {
  const game = path.join(ROOT, 'games', 'you-toast'), out = path.join(ROOT, 'public', 'you-toast');
  await fs.rm(out, { recursive: true, force: true });
  await fs.mkdir(out, { recursive: true });
  // the 3D show (Dec 9 2026): the game, its scene and three.js bundled into one module
  await fs.copyFile(path.join(game, 'index.html'), path.join(out, 'index.html'));
  const esbuild = await import('esbuild');
  await esbuild.build({ entryPoints: [path.join(game, 'game.js')], bundle: true, minify: true, format: 'esm', target: ['safari15', 'chrome100'], outfile: path.join(out, 'game.js'), logLevel: 'warning', legalComments: 'none' });
  console.log('built public/you-toast/');
}

await buildPrimalSurvival();
await buildMindHeist();
await buildParTeeTime();
await buildSwervePlanet();
await buildDontLook();
await buildGoatGetaway();
await buildClassified();
await buildNoCap();
await buildScreensaver();
await buildThreeClueCrew();
await buildPuzzledSpin();
await buildIrl();
await buildSendIt();
await buildColorByNumbers();
await buildToughSleddin();
await buildHeistAdrenaline();
await buildBallIQ();
await buildSketchy();
await buildYouToast();
await buildWordChain();
await buildFreezeFrame();
