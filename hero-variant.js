/* Hero variant B: "YUMMY" repeated across the background in alternating
   solid / outline rows that drift in opposite directions.
   Plus a small switch (bottom-left) to compare it with the classic hero. */
(() => {
  const root = document.documentElement;
  const box = document.querySelector('.hero__repeat');
  const bowl = document.querySelector('.hero .bowl');
  if (!box) return;

  /* ---------- rows ---------- */
  const word = '<span>YUMMY</span>'.repeat(6);
  let rows = 0;
  // Rows always fill the box exactly (odd count, so it starts and ends with a solid
  // row): pick the odd count closest to what fits at the design size, then nudge
  // the letter size so that many rows fill the height with nothing cut off.
  const ROW = .8, GAP = .16;               // cap height and gap, in em
  function build() {
    const h = box.clientHeight;
    if (!h) return;                       // hidden (classic hero)
    const bowlW = bowl ? bowl.getBoundingClientRect().width : 580;
    const base = Math.min(128, Math.max(57.6, bowlW * .2));
    let n = Math.round((h + base * GAP) / (base * (ROW + GAP)));
    if (n % 2 === 0) n += 1;              // round up to odd: one more row, slightly smaller letters
    n = Math.max(3, n);
    const fs = h / (n * ROW + (n - 1) * GAP);
    box.style.fontSize = fs.toFixed(2) + 'px';
    if (n === rows) return;
    rows = n;
    box.innerHTML = Array.from({ length: n }, (_, i) =>
      // each track holds the run twice, so sliding it by 50% loops seamlessly
      `<div class="rep__row ${i % 2 ? 'rep__row--outline' : 'rep__row--solid'}">
         <div class="rep__track" style="--dur:${48 + (i % 3) * 8}s">${word}${word}</div>
       </div>`).join('');
  }
  build();
  new ResizeObserver(build).observe(box);

  // Speed the drift up while the bowl is hovered (smoothly, via playbackRate)
  const tracks = () => box.querySelectorAll('.rep__track');
  const setRate = (r) => tracks().forEach((t) => t.getAnimations().forEach((a) => {
    if (a.updatePlaybackRate) a.updatePlaybackRate(r); else a.playbackRate = r;
  }));
  if (bowl) {
    bowl.addEventListener('pointerenter', () => setRate(3));
    bowl.addEventListener('pointerleave', () => setRate(1));
    bowl.addEventListener('focus', () => setRate(3));
    bowl.addEventListener('blur', () => setRate(1));
  }

  /* ---------- design-review switch ---------- */
  const sw = document.createElement('div');
  sw.className = 'variant-switch';
  sw.setAttribute('role', 'group');
  sw.setAttribute('aria-label', 'Hero design (preview)');
  sw.innerHTML = '<span>Hero</span><button type="button" data-v="classic">Classic</button><button type="button" data-v="repeat">Repeat</button>';
  document.body.append(sw);
  const sync = () => sw.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === root.dataset.hero)));
  sw.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    root.dataset.hero = b.dataset.v;
    localStorage.setItem('tk-hero', b.dataset.v);
    const url = new URL(location.href);
    url.searchParams.set('hero', b.dataset.v);
    history.replaceState(null, '', url);
    sync();
  });
  sync();
})();
