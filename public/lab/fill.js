/* Fill the whole iPhone screen in the home-screen app (JC, Nov 12 2026: "the gap that shows up at
   the bottom of the screen").

   Since iOS 26, a web app opened from the home screen can get a page one status bar shorter than
   the screen: 100%, 100dvh and the page's own height all stop at the screen's height minus the
   status bar (62pt on a Pro Max), while the page is still drawn from the very top, so a black strip
   shows under every game (WebKit bug 301994). It's spotted by the page being shorter than the screen
   while just as wide (Dec 17 2026: no longer by matching the status bar's inset, which JC's phone doesn't). When that happens this marks <html class="lab-fill">
   and sets two variables on it:

     --lab-h    the screen's real height (use it for anything that should reach the bottom:
                var(--lab-h, 100%) on a full-screen fixed layer, var(--lab-h, 100dvh) for a screen)
     --lab-gap  how much short the page is (take it off a bottom-anchored fixed button's `bottom`
                so it sits on the real bottom: calc(14px + env(safe-area-inset-bottom) - var(--lab-gap, 0px)))

   and stretches html and body to --lab-h. Anywhere else (Safari, Android, a desktop, an iPhone
   that gets the right height) it does nothing and the variables stay unset.

   Load it first in <head>, right after the viewport tag: <script src="/lab/fill.js"></script> */
(function () {
  if (window.__labFill) return;
  window.__labFill = true;
  const root = document.documentElement;
  const css = 'html.lab-fill{height:var(--lab-h)!important;min-height:var(--lab-h)!important}'
    + 'html.lab-fill body{min-height:var(--lab-h)!important}';

  /* The app has the whole screen (its page is as wide as the screen) but the page stops short of the
     bottom. Until Dec 17 2026 this also needed the shortfall to equal the status bar's inset, and on
     JC's iPhone it doesn't (the page came up 62pt short with a top inset about 10pt bigger), so the
     fix never switched on there and his games kept the strip: now any shortfall of 12 to 160pt counts. */
  function fit() {
    if (navigator.standalone !== true) return;           // only iOS home-screen apps
    const sw = screen.width, sh = screen.height, page = root.clientHeight, wide = root.clientWidth;   // clientHeight ignores the keyboard
    const landscape = wide > page;
    const full = landscape ? Math.min(sw, sh) : Math.max(sw, sh), across = landscape ? Math.max(sw, sh) : Math.min(sw, sh);
    const short = Math.round(full - page);
    if (Math.abs(wide - across) <= 2 && short >= 12 && short <= 160) {
      root.style.setProperty('--lab-h', full + 'px');
      root.style.setProperty('--lab-gap', short + 'px');
      root.classList.add('lab-fill');
    } else if (root.classList.contains('lab-fill')) {
      root.style.removeProperty('--lab-h');
      root.style.removeProperty('--lab-gap');
      root.classList.remove('lab-fill');
    }
  }
  const style = document.createElement('style');
  style.textContent = css;
  (document.head || root).appendChild(style);
  fit();
  document.addEventListener('DOMContentLoaded', fit);
  addEventListener('load', fit);
  addEventListener('resize', fit);
  addEventListener('orientationchange', () => setTimeout(fit, 300));

  // Invites tapped in Messages open in Safari, never in the Home Screen app: /lab/handoff.js passes
  // them over (iPhones and iPads only, which includes an iPad asking for desktop sites).
  // The link as it was tapped, kept now: games take the code off the address as soon as they read it.
  const ua = navigator.userAgent;
  if (/iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) {
    window.__labLanding = location.pathname + location.search + location.hash;
    const s = document.createElement('script');
    s.src = '/lab/handoff.js';
    s.async = true;
    (document.head || root).appendChild(s);
  }
})();
