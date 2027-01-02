"""The host's phone turned sideways and mirrored to a TV (JC, Jan 1 2027: "I hosted mind heist on my phone
to my tv and it was hard to read. I want it to flash the score and make everything viewable without scroll").
An iPhone 15 on its side: 852 x 393 with the notch and home bar insets (59 left and right, 21 at the bottom).
A party game (the host types the names) and an invite game, through the lobby, captains, toss, draft, board,
question, reveal, the scoreboard flash, the fun fact and the final. Prints PASS/FAIL per screen: nothing
scrolls (the page or any box inside it, except the lobby's settings and the final's extras), and no
question, option or score text smaller than it should be for a TV across the room. Saves screenshots.

    python3 tests/tv_fit.py http://localhost:8787 OUTDIR [looks...]

Needs the in-memory dev server (node dev/server.mjs PORT) for /__peek and /__clock.
"""
import json, os, sys, time, urllib.request
from playwright.sync_api import sync_playwright

BASE, OUT = sys.argv[1], sys.argv[2]
LOOKS = sys.argv[3:] or ['heist', 'office', 'bar', 'sports', 'popup', 'gameshow', 'arcade']
W, H = int(os.environ.get('TV_W', 852)), int(os.environ.get('TV_H', 393))
INS = {'top': 0, 'bottom': 21, 'left': 59, 'right': 59}
os.makedirs(OUT, exist_ok=True)


def http(method, path, body=None, who=None):
    req = urllib.request.Request(BASE + path, method=method, data=json.dumps(body).encode() if body is not None else None)
    req.add_header('content-type', 'application/json')
    if who: req.add_header('authorization', f"Bearer {who['pid']}.{who['token']}")
    try:
        with urllib.request.urlopen(req) as r: return json.loads(r.read() or b'{}')
    except urllib.error.HTTPError as e: return {'status': e.code, **json.loads(e.read() or b'{}')}


def profile(n, a):
    r = http('POST', '/api/me', {'name': n, 'avatar': a}); return {'pid': r['pid'], 'token': r['token'], 'name': n}


def clock(ms): urllib.request.urlopen(f'{BASE}/__clock?add={ms}')


# how far the page scrolls, and any box (other than the allowed ones) whose content is cut off or scrolls
OVER = """(allow) => {
  const out = []; const de = document.documentElement;
  if (de.scrollHeight > innerHeight + 1) out.push('page +' + (de.scrollHeight - innerHeight));
  if (de.scrollWidth > innerWidth + 1) out.push('page sideways +' + (de.scrollWidth - innerWidth));
  for (const el of document.querySelectorAll('.room *')) {
    const cs = getComputedStyle(el);
    if (!/(auto|scroll)/.test(cs.overflowY) || el.scrollHeight <= el.clientHeight + 2) continue;
    if (allow && el.closest(allow)) continue;
    out.push((el.className || el.tagName).toString().slice(0, 30) + ' scrolls +' + (el.scrollHeight - el.clientHeight));
  }
  // anything visible that hangs below the screen
  for (const el of document.querySelectorAll('.room button, .room .opt, .room .q-text, .room .tile, .room .score, .room .fc-text')) {
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    if (allow && el.closest(allow)) continue;
    if (r.bottom > innerHeight + 1 && !el.closest('.sheet')) { out.push((el.className || el.tagName).toString().slice(0, 24) + ' below by ' + Math.round(r.bottom - innerHeight));
      if (window.__tvDebug) { let a = el; const ch = []; while (a && a !== document.body) { const q = a.getBoundingClientRect(); ch.push((a.className || a.tagName).toString().split(' ')[0] + ':' + Math.round(q.top) + '+' + Math.round(q.height)); a = a.parentElement; } out.push(ch.join(' < ')); }
      break; }
  }
  return out.slice(0, 5); }"""
# the smallest font among what a TV audience has to read
SIZES = """() => { const pick = (s) => [...document.querySelectorAll(s)].filter(e => e.getBoundingClientRect().width > 0).map(e => parseFloat(getComputedStyle(e).fontSize));
  const m = (s) => { const a = pick(s); return a.length ? Math.min(...a) : null; };
  return { q: m('.room .q-text'), opt: m('.room .opt .t'), score: m('.room .score .amt, .room .sf-amt'), tile: m('.room .tile:not(.taken)'), fact: m('.room .fc-text') }; }"""
MIN = {'q': 20, 'opt': 16, 'score': 20, 'tile': 22, 'fact': 20}

report = []


def check(pg, tag, nm, allow=None):
    pg.screenshot(path=f'{OUT}/{tag}-{nm}.png')
    bad = pg.evaluate(OVER, allow)
    report.append(f"{'PASS' if not bad else 'FAIL'} {tag} {nm} fits" + ('' if not bad else ': ' + '; '.join(bad)))
    sz = pg.evaluate(SIZES)
    small = [f'{k} {v:.0f}px' for k, v in sz.items() if v is not None and v < MIN[k]]
    if small: report.append(f"FAIL {tag} {nm} text too small for the TV: {', '.join(small)}")


with sync_playwright() as p:
    b = p.chromium.launch()
    for look in LOOKS:
        for kind in ('party', 'invite'):
            tag = f'{look}-{kind}'
            host = profile('Dana', '🦝')
            code = http('POST', '/api/rooms', {'kind': kind, 'settings': {'theme': look, 'clock': 30, 'take': True, 'hacker': kind == 'invite', 'doubles': 1 if kind == 'invite' else 0}}, who=host)['code']
            others = []
            if kind == 'party':
                for n in ('Roman', 'Caitlin', 'DA_ROMAN_EMPIRE', 'Jay', 'Ava'): http('POST', f'/api/rooms/{code}/act', {'type': 'addGuest', 'name': n}, who=host)
            else:
                for n, a in (('Annabelle', '🦉'), ('Roman', '🦊'), ('Jay', '🐯')):
                    o = profile(n, a); http('POST', f'/api/rooms/{code}/join', who=o); others.append(o)
            c = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2, is_mobile=True, has_touch=True,
                              user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1')
            c.add_init_script(f"localStorage.setItem('mh.auth', JSON.stringify({json.dumps({'pid': host['pid'], 'token': host['token']})}))")
            c.add_init_script("sessionStorage.setItem('mh.invited." + code + "', '1'); window.RTCPeerConnection = undefined;" + (" window.__tvDebug = true;" if os.environ.get('TV_DEBUG') else ""))
            pg = c.new_page()
            c.new_cdp_session(pg).send('Emulation.setSafeAreaInsetsOverride', {'insets': INS})
            pg.goto(f'{BASE}/{code}' if kind == 'invite' else f'{BASE}/r/{code}')
            pg.wait_for_selector('.lobby', timeout=10000); time.sleep(0.7)
            check(pg, tag, '1-lobby', allow='.opt-grid, .lobby-set')
            party = kind == 'party'
            # a party room only wakes at its own timers, so the host's screen drives it (as JC does)
            def act(t, label=None, **kw):
                if party and label: pg.get_by_role('button', name=label).first.click()
                else: http('POST', f'/api/rooms/{code}/act', {'type': t, **kw}, who=host)
            act('start', 'Draw the captains')
            pg.wait_for_selector('.duo', timeout=8000); time.sleep(2.9)
            check(pg, tag, '2-captains')
            act('toss', 'Flip the coin'); time.sleep(3.0)
            check(pg, tag, '3-toss')
            act('draft', 'Start the draft'); time.sleep(1.0)
            if http('GET', f'/api/rooms/{code}', who=host)['room']['phase'] == 'draft':
                pg.wait_for_selector('.draft', timeout=8000); time.sleep(0.8)
                check(pg, tag, '4-draft')
                act('autoDraft', 'Deal the rest randomly')
            pg.wait_for_selector('.board', timeout=10000); time.sleep(1.2)
            check(pg, tag, '5-board')
            st = http('GET', f'/api/rooms/{code}', who=host)['room']
            everyone = [host] + others
            actor = lambda mid: next((w for w in everyone if w['pid'] == mid), host)
            if party: pg.locator('.tile.can').first.click()
            else:
                spot = next((c_, r_) for c_, col in enumerate(st['board']) for r_, t in enumerate(col['tiles']) if not t['taken'])
                http('POST', f'/api/rooms/{code}/act', {'type': 'pick', 'c': spot[0], 'r': spot[1]}, who=actor(st['picker']))
            time.sleep(0.8)
            if pg.locator('.takeover').count():
                check(pg, tag, '5b-takeover')
                if party: pg.wait_for_selector('.opt', timeout=12000)
                else: clock(4000)
            pg.wait_for_selector('.opt', timeout=12000); time.sleep(0.9)
            check(pg, tag, '6-question')
            peek = json.loads(urllib.request.urlopen(f'{BASE}/__peek?code={code}').read())
            st = http('GET', f'/api/rooms/{code}', who=host)['room']
            if party:
                pg.locator('.opt').nth(peek['ans']).click(); pg.locator('.lock-btn').click()
            else: http('POST', f'/api/rooms/{code}/act', {'type': 'lock', 'i': peek['ans']}, who=actor(st['cur']['mid']))
            time.sleep(1.2)
            check(pg, tag, '7-reveal')
            if party: time.sleep(3.2)
            else: clock(4000)
            pg.wait_for_selector('.fact-card', timeout=10000); time.sleep(0.8)
            check(pg, tag, '8-fact')
            if party: pg.locator('.fact-card .btn.hi').click()
            else: clock(9500)
            try: pg.wait_for_selector('.sflash', timeout=4000); time.sleep(0.5)
            except Exception: pass
            if pg.locator('.sflash').count(): check(pg, tag, '9-scoreflash')
            else: report.append(f'FAIL {tag} no scoreboard flash after the tile')
            time.sleep(2.8)
            check(pg, tag, '10-board-after')
            http('POST', f'/api/rooms/{code}/act', {'type': 'end'}, who=host)
            if party: pg.reload()
            pg.wait_for_selector('.final', timeout=10000); time.sleep(3.2)
            check(pg, tag, '11-final', allow='.final-more')
            c.close()
    b.close()
print('\n'.join(report))
