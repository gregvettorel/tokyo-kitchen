// Reservation form: party size + time slots that follow the opening hours
(function () {
  const form = document.getElementById('booking-form');
  if (!form) return;

  const partyWrap = document.getElementById('party-options');
  const timeWrap = document.getElementById('time-options');
  const dateInput = document.getElementById('b-date');
  const dateHint = document.getElementById('date-hint');
  const status = form.querySelector('.booking__status');

  const chip = (name, value, label, checked, extra = '') => `
    <label><input type="radio" name="${name}" value="${value}" ${checked ? 'checked' : ''} required>
    <span class="chip">${label}${extra}</span></label>`;

  partyWrap.innerHTML = Array.from({ length: 10 }, (_, i) => chip('party', i + 1, i + 1, i === 1)).join('');

  const DINNER = ['18:30', '20:00', '21:30'];
  const LUNCH = ['12:00', '13:00'];

  function renderTimes() {
    const prev = form.querySelector('input[name="time"]:checked')?.value;
    const d = dateInput.value ? new Date(dateInput.value + 'T12:00') : null;
    const day = d ? d.getDay() : null;
    dateHint.classList.remove('is-error');
    dateInput.removeAttribute('aria-invalid');

    if (day === 0) {
      dateHint.textContent = "Sorry, we're closed on Sundays. Please pick another day.";
      dateHint.classList.add('is-error');
      dateInput.setAttribute('aria-invalid', 'true');
      timeWrap.innerHTML = '';
      return;
    }
    dateHint.textContent = day === 6 ? 'Saturday: lunch and dinner.' : "We're closed on Sundays.";
    const slots = day === 6 ? [...LUNCH, ...DINNER] : DINNER;
    const pick = slots.includes(prev) ? prev : '20:00';
    timeWrap.innerHTML = slots.map((t) => chip('time', t, t, t === pick)).join('');
  }

  // Earliest date = today
  const today = new Date();
  dateInput.min = today.toISOString().slice(0, 10);
  dateInput.addEventListener('change', renderTimes);
  renderTimes();

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const missing = [];
    for (const id of ['b-name', 'b-email', 'b-date']) {
      const el = document.getElementById(id);
      const ok = el.value.trim() && el.checkValidity();
      if (ok) el.removeAttribute('aria-invalid'); else el.setAttribute('aria-invalid', 'true');
      if (!ok) missing.push(form.querySelector(`label[for="${id}"]`).textContent.toLowerCase());
    }
    if (dateInput.value && new Date(dateInput.value + 'T12:00').getDay() === 0) {
      dateInput.setAttribute('aria-invalid', 'true');
      if (!missing.includes('date')) missing.push('date (closed on Sundays)');
    }
    if (!data.get('time')) missing.push('time');

    if (missing.length) {
      status.textContent = `Please check: ${missing.join(', ')}.`;
      form.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }
    const nice = new Date(data.get('date') + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    status.textContent = `Thanks ${data.get('name').split(' ')[0]}! Table for ${data.get('party')} on ${nice} at ${data.get('time')}. (Draft: nothing is sent yet.)`;
    document.dispatchEvent(new CustomEvent('booking:confirmed')); // the octopus waves (octopus.js)
  });
})();

/* ---------- Gallery: drifts slowly in an endless loop; drag, swipe and arrow keys still work ---------- */
(() => {
  const track = document.getElementById('gallery-track');
  if (!track) return;
  const list = track.querySelector('.gallery__list');
  const originals = [...list.children];

  // Copies of the photos after the originals, so the strip can loop without a visible jump
  const addCopy = () => originals.forEach((li) => {
    const copy = li.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    copy.classList.add('is-copy');
    list.appendChild(copy);
  });
  addCopy();
  const firstCopy = list.children[originals.length];

  // The strip only ever scrolls between `start` and `start + period`: photos fill it edge to edge there
  let start = 0, period = 0, seen = false;
  const measure = () => {
    start = originals[0].offsetLeft - track.offsetLeft;
    period = firstCopy.offsetLeft - originals[0].offsetLeft;
    while (period && list.children.length / originals.length < 1 + track.clientWidth / period) addCopy();
    // open with the first photo near the left edge and the one before it peeking in
    if (!seen) { ours = true; track.scrollLeft = start + period - Math.min(72, track.clientWidth * .12); pos = track.scrollLeft; }
  };

  const SPEED = 22;              // px per second
  const RESUME_AFTER = 2500;     // ms after the visitor stops interacting
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let pos = 0, last = 0, hovering = false, focused = false, dragging = false, visible = false;
  let holdUntil = 0, ours = false, raf = 0;

  const wrap = () => {
    if (!period) return;
    let x = track.scrollLeft, shift = 0;
    if (x >= start + period) shift = -period;
    else if (x < start) shift = period;   // scrolling back past the start
    if (shift) { ours = true; track.scrollLeft = x + shift; startLeft += shift; pos = track.scrollLeft; }
  };
  const hold = (ms = RESUME_AFTER) => { holdUntil = performance.now() + ms; };
  const paused = () => reduce.matches || hovering || focused || dragging || !visible || document.hidden || performance.now() < holdUntil;

  const tick = (t) => {
    raf = requestAnimationFrame(tick);
    const dt = last ? Math.min(t - last, 64) : 0;
    last = t;
    if (paused()) { pos = track.scrollLeft; return; }
    pos += SPEED * dt / 1000;
    if (pos >= start + period) pos -= period;
    ours = true;
    track.scrollLeft = pos;
  };

  track.addEventListener('scroll', () => {
    if (ours) { ours = false; } else { pos = track.scrollLeft; if (!dragging) hold(); }
    wrap();
  }, { passive: true });

  // Pause while the visitor is looking at or using it
  track.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hovering = true; });
  track.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hovering = false; });
  track.addEventListener('touchstart', () => hold(), { passive: true });
  track.addEventListener('touchend', () => hold(), { passive: true });
  track.addEventListener('focusin', () => { focused = true; });
  track.addEventListener('focusout', () => { focused = false; });

  // Mouse drag (touch already swipes natively)
  let startX = 0, startLeft = 0, moved = false;
  track.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    dragging = true; moved = false; startX = e.clientX; startLeft = track.scrollLeft;
  });
  addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    if (!moved && Math.abs(dx) > 5) { moved = true; track.classList.add('is-dragging'); }
    if (!moved) return;
    let target = startLeft - dx;
    // loop around in either direction instead of stopping at an edge
    if (period) {
      while (target < start) { target += period; startLeft += period; }
      while (target >= start + period) { target -= period; startLeft -= period; }
    }
    track.scrollLeft = target;
  });
  addEventListener('pointerup', () => {
    if (!dragging) return;
    dragging = false;
    track.classList.remove('is-dragging');
    hold(1200);
  });
  // a drag shouldn't also count as a click on whatever is under the cursor
  track.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);

  new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) seen = true; }).observe(track);
  const resized = new ResizeObserver(measure);
  resized.observe(list); resized.observe(track);
  measure();
  raf = requestAnimationFrame(tick);
})();
