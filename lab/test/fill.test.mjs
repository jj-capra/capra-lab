// /lab/fill.js: when the Home Screen app's page comes up short of the iPhone's screen, it stretches to the
// real height.  node lab/test/fill.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../../public/lab/fill.js', import.meta.url), 'utf8');
// Run fill.js against a pretend phone and say what it set.
function run({ standalone = true, sw = 440, sh = 956, w = 440, h = 894, ua = 'iPhone' } = {}) {
  const vars = {}, classes = new Set();
  const root = {
    clientWidth: w, clientHeight: h,
    style: { setProperty: (k, v) => { vars[k] = v; }, removeProperty: (k) => { delete vars[k]; } },
    classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c) },
    appendChild() {},
  };
  const doc = { documentElement: root, head: { appendChild() {} }, createElement: () => ({ style: {} }), addEventListener() {} };
  const win = { addEventListener() {} };
  // eslint-disable-next-line no-new-func
  new Function('window', 'document', 'navigator', 'screen', 'addEventListener', 'location', src)(
    win, doc, { standalone, userAgent: ua, maxTouchPoints: 5 }, { width: sw, height: sh }, () => {}, { pathname: '/', search: '', hash: '' });
  return { h: vars['--lab-h'], gap: vars['--lab-gap'], on: classes.has('lab-fill') };
}

let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok  ', name); };

test('a Home Screen app 62pt short fills the screen, whatever the status bar inset says (JC’s phone, Dec 17 2026)', () => {
  assert.deepEqual(run(), { h: '956px', gap: '62px', on: true });
  assert.deepEqual(run({ sw: 402, sh: 874, w: 402, h: 812 }), { h: '874px', gap: '62px', on: true }, 'a Pro, or a Pro Max with Display Zoom');
  assert.deepEqual(run({ w: 956, h: 420 }), { h: '440px', gap: '20px', on: true }, 'sideways too');
});
test('anywhere else it leaves the page alone', () => {
  assert.equal(run({ standalone: false }).on, false, 'Safari');
  assert.equal(run({ h: 956 }).on, false, 'an iPhone that gets the whole screen');
  assert.equal(run({ sw: 1024, sh: 1366, w: 678, h: 1300 }).on, false, 'an iPad window narrower than its screen');
  assert.equal(run({ h: 600 }).on, false, 'far shorter than any status bar');
});

console.log(`\nfill.js: ${n} tests passed`);
