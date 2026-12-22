// Shared bits: small-screen menu + footer year
(function () {
  const header = document.querySelector('.site-header');
  const toggle = document.querySelector('.nav-toggle');
  const nav = document.getElementById('site-nav');
  if (header && toggle && nav) {
    const small = matchMedia('(max-width: 960px)');
    const setOpen = (open, returnFocus) => {
      header.classList.toggle('is-open', open);
      document.body.classList.toggle('menu-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      if (open) setTimeout(() => nav.querySelector('a')?.focus({ preventScroll: true }), 200);
      else if (returnFocus) toggle.focus();
    };
    toggle.addEventListener('click', () => setOpen(!header.classList.contains('is-open')));
    nav.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', (e) => {
      if (!header.classList.contains('is-open')) return;
      if (e.key === 'Escape') setOpen(false, true);
      if (e.key === 'Tab') {   // keep focus inside the open menu (logo, toggle, menu links)
        const items = [...header.querySelectorAll('.logo, .nav-toggle, .nav a')];
        const i = items.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); items[items.length - 1].focus(); }
        else if (!e.shiftKey && i === items.length - 1) { e.preventDefault(); items[0].focus(); }
      }
    });
    small.addEventListener('change', () => { if (!small.matches) setOpen(false); });
  }

  /* Header: full at the top, compact once scrolled, hidden while scrolling down,
     back when scrolling up. One fixed element, every change is a CSS transition. */
  if (header) {
    const root = document.documentElement;
    let compact = false, hidden = false, fullH = 0, compactH = 0, lastY = Math.max(0, scrollY);

    const setOffset = () => root.style.setProperty('--hdr-offset', hidden ? '0px' : (compact ? compactH : fullH) + 'px');
    // measure both sizes without animating, so the page padding and sticky offsets are exact
    const measure = () => {
      const keep = header.classList.contains('no-anim');
      header.classList.add('no-anim');
      header.classList.remove('is-compact');
      fullH = header.offsetHeight;
      header.classList.add('is-compact');
      compactH = header.offsetHeight;
      header.classList.toggle('is-compact', compact);
      void header.offsetHeight;
      if (!keep) header.classList.remove('no-anim');
      root.style.setProperty('--hdr-h', fullH + 'px');
      setOffset();
    };
    const setCompact = (v) => { if (compact !== v) { compact = v; header.classList.toggle('is-compact', v); setOffset(); } };
    const setHidden = (v) => { if (hidden !== v) { hidden = v; header.classList.toggle('is-hidden', v); setOffset(); } };

    const onScroll = () => {
      if (header.classList.contains('is-open')) return;
      const y = Math.max(0, scrollY), dy = y - lastY;
      setCompact(y > 8);
      if (y <= fullH) setHidden(false);                // near the top it always shows
      else if (Math.abs(dy) > 6) setHidden(dy > 0);    // down: tuck away, up: come back
      if (Math.abs(dy) > 6 || y <= fullH) lastY = y;
    };

    // start in the right state without a transition (e.g. reload halfway down the page)
    header.classList.add('no-anim');
    compact = scrollY > 8;
    measure();
    root.classList.add('hdr-ready');
    onScroll();
    const animOn = () => header.classList.remove('no-anim');
    requestAnimationFrame(() => requestAnimationFrame(animOn));
    setTimeout(animOn, 150);   // in case frames are paused (background tab)

    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', measure);
    document.fonts?.ready.then(measure);
    header.addEventListener('focusin', () => setHidden(false));  // keyboard users always see it
  }

  /* Back-to-top button (pages that have one) */
  const toTop = document.querySelector('.to-top');
  if (toTop) {
    const update = () => toTop.classList.toggle('is-visible', scrollY > innerHeight * 1.2);
    addEventListener('scroll', update, { passive: true });
    update();
    toTop.addEventListener('click', () => {
      scrollTo({ top: 0 });
      document.querySelector('.logo')?.focus({ preventScroll: true });
    });
  }

  const y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();
})();

// Footer chopsticks: tap to lift them on touch screens (hover does it on desktop)
document.querySelectorAll('.footer-chopsticks').forEach((el) => {
  el.addEventListener('click', () => el.classList.toggle('is-lifted'));
});
