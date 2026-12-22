/* ==========================================================
   The noodle
   One long wavy ramen noodle that comes out of the hero bowl,
   curls through the page, leaves the viewport and comes back,
   and ends wrapped around the chopsticks in the footer.

   - The route is built from the real positions of the sections,
     so it adapts to any screen size.
   - It is drawn as you scroll: the tip follows ~70% down the viewport.
   - It sits *under* the content (z-index 1), so it slides behind
     cards, photos and the booking form, which gives it depth.
   - prefers-reduced-motion: shown fully drawn, no scroll animation.
   ========================================================== */
(function () {
  const layer = document.querySelector('.noodle-layer');
  if (!layer || !document.querySelector('.bowl')) return;

  const NS = 'http://www.w3.org/2000/svg';
  // ?noodle=full shows the whole route at once (handy while tweaking it)
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches || /noodle=full/.test(location.search);

  let paths = [];
  let cumLen = new Float32Array(0);
  let cumMaxY = new Float32Array(0);
  let total = 0;
  let current = 0;
  let raf = 0;
  let lastW = 0, lastH = 0;

  const $ = (s) => document.querySelector(s);
  function box(el) {
    const r = el.getBoundingClientRect();
    return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height, r: r.right + scrollX, b: r.bottom + scrollY };
  }

  /* ---------- Route ---------- */
  function route(W) {
    const hero = box($('.hero')), bowl = box($('.bowl')), story = box($('.story'));
    const band = box($('.order-band__card')), stamp = box($('.stamp')), form = box($('.booking'));
    const footer = box($('.site-footer'));
    const chopEl = $('#chopsticks');
    const chop = chopEl && chopEl.getBoundingClientRect().width ? box(chopEl) : null;

    const mobile = W < 700;
    const R = mobile ? 30 : 58;
    const X = (f) => f * W;
    const pts = [];
    const P = (x, y) => pts.push([x, y]);

    // A curl. dir = +1 when the noodle travels to the right, -1 to the left.
    const loop = (cx, cy, r, dir) => {
      const angles = dir > 0 ? [0, -90, -180, -270] : [180, 270, 360, 450];
      angles.forEach((a) => {
        const t = (a * Math.PI) / 180;
        P(cx + r * Math.cos(t), cy + r * 0.9 * Math.sin(t));
      });
    };

    // Out of the soup (hidden under the bowl image)…
    P(bowl.x + bowl.w * 0.52, bowl.y + bowl.h * 0.46);
    P(bowl.x + bowl.w * 0.78, bowl.y + bowl.h * 0.7);

    if (!mobile) {
      // …over the rim to the right, a curl, then off the page
      P(bowl.r + 40, bowl.y + bowl.h * 0.8);
      loop(Math.min(X(0.86), Math.max(bowl.r + 150, X(0.76))), bowl.y + bowl.h * 0.66, R, +1);
      P(X(1.07), hero.b - 40);

      // Back in on the right of the "Our story" heading, curl, dive behind the cards
      P(X(1.05), story.y + 40);
      P(X(0.9), story.y + 110);
      loop(X(0.75), story.y + 170, R * 0.9, -1);
      P(X(0.58), story.y + story.h * 0.45);
      P(X(0.4), story.y + story.h * 0.72);
      P(X(0.24), story.b - 30);
      loop(X(0.11), band.y - 40, R * 0.8, -1);

      // Off the left edge, back in behind the order band, out to the right
      P(X(-0.07), band.y + band.h * 0.2);
      P(X(-0.06), band.y + band.h * 0.75);
      P(X(0.5), band.y + band.h * 0.55);
      P(X(1.08), band.b + 10);

      // Back in next to "Reserve your spot!", curl, behind the booking form
      P(X(1.06), stamp.y + 10);
      P(Math.max(stamp.r + 120, X(0.85)), stamp.y + stamp.h * 0.35);
      loop(Math.max(stamp.r + 40, X(0.72)), stamp.y + stamp.h * 0.6, R, -1);
      P(form.x + form.w * 0.55, form.y + form.h * 0.45);
      P(form.x + form.w * 0.3, form.b - 30);
      P(form.x + form.w * 0.15, form.b + 50);
      loop(X(0.42), footer.y + 30, R * 0.7, +1);

      if (chop) {
        // Ends draped around the chopsticks
        // stay above the footer columns, then drop onto the chopsticks from the top
        const cx = chop.x + chop.w / 2;
        P(X(0.6), footer.y + 25);
        P(chop.x - 90, footer.y + 20);
        P(chop.x - 30, chop.y - 20);
        P(chop.x - 12, chop.y + chop.h * 0.14);
        P(cx, chop.y + chop.h * 0.28);
        P(chop.r + 14, chop.y + chop.h * 0.24);
        P(chop.r + 6, chop.y + chop.h * 0.36);
        P(cx - 4, chop.y + chop.h * 0.42);
        P(chop.x - 16, chop.y + chop.h * 0.5);
        P(chop.x - 26, chop.y + chop.h * 0.68);
      } else {
        P(X(0.85), footer.y + 120);
        P(X(1.08), footer.y + 220);
      }
    } else {
      // Mobile: the noodle mostly hugs the edges and peeks in with curls
      P(X(1.1), bowl.b + 10);
      P(X(1.08), story.y + 10);
      loop(X(0.86), story.y + 80, R, -1);
      P(X(0.5), story.y + story.h * 0.3);
      P(X(-0.12), story.y + story.h * 0.55);
      P(X(-0.1), band.y + 10);
      P(X(0.5), band.y + band.h * 0.55);
      P(X(1.12), band.b + 10);
      P(X(1.08), stamp.b + 10);
      loop(X(0.86), stamp.b + 70, R, -1);
      P(X(0.5), form.y + form.h * 0.5);
      P(X(-0.12), form.b + 30);
      P(X(-0.1), footer.y + 40);
      loop(X(0.12), footer.y + 120, R * 0.8, +1);
      P(X(0.3), footer.y + 150);
    }
    return pts;
  }

  /* ---------- Smooth curve through the points (centripetal Catmull-Rom → cubic Bézier) ---------- */
  function smoothPath(pts) {
    let d = `M${pts[0][0]},${pts[0][1]}`;
    const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const d1 = Math.sqrt(dist(p0, p1)), d2 = Math.sqrt(dist(p1, p2)), d3 = Math.sqrt(dist(p2, p3));
      let c1 = p1, c2 = p2;
      if (d1 > 1e-3) {
        const a = d1 * d1, b = d2 * d2, n = 3 * d1 * (d1 + d2);
        c1 = [0, 1].map((k) => (a * p2[k] - b * p0[k] + (2 * a + 3 * d1 * d2 + b) * p1[k]) / n);
      } else {
        c1 = [p1[0] + (p2[0] - p1[0]) / 3, p1[1] + (p2[1] - p1[1]) / 3];
      }
      if (d3 > 1e-3) {
        const a = d3 * d3, b = d2 * d2, n = 3 * d3 * (d3 + d2);
        c2 = [0, 1].map((k) => (a * p1[k] - b * p3[k] + (2 * a + 3 * d3 * d2 + b) * p2[k]) / n);
      } else {
        c2 = [p2[0] - (p2[0] - p1[0]) / 3, p2[1] - (p2[1] - p1[1]) / 3];
      }
      d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    return d;
  }

  /* ---------- Ramen noodles are crinkly: offset the smooth curve with a small sine wave ---------- */
  function crinkle(svg, d, mobile) {
    const tmp = document.createElementNS(NS, 'path');
    tmp.setAttribute('d', d);
    svg.appendChild(tmp);
    const L = tmp.getTotalLength();
    const step = 4;
    const n = Math.ceil(L / step) + 1;
    const raw = new Array(n);
    for (let i = 0; i < n; i++) {
      const p = tmp.getPointAtLength(Math.min(L, i * step));
      raw[i] = [p.x, p.y];
    }
    tmp.remove();

    const A = mobile ? 1.6 : 2.6;   // crinkle amplitude
    const wl = mobile ? 20 : 26;    // crinkle wavelength
    const out = new Array(n);
    for (let i = 0; i < n; i++) {
      const a = raw[Math.max(0, i - 1)], b = raw[Math.min(n - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1];
      const tl = Math.hypot(tx, ty) || 1;
      tx /= tl; ty /= tl;
      const taper = Math.min(1, i / 25, (n - 1 - i) / 10); // no wiggle right at the ends
      const off = A * taper * Math.sin((i * step * 2 * Math.PI) / wl);
      out[i] = [raw[i][0] - ty * off, raw[i][1] + tx * off];
    }

    // Lookup tables for scroll → drawn length
    cumLen = new Float32Array(n);
    cumMaxY = new Float32Array(n);
    let acc = 0, maxY = -Infinity;
    let dd = `M${out[0][0].toFixed(1)},${out[0][1].toFixed(1)}`;
    for (let i = 0; i < n; i++) {
      if (i > 0) {
        acc += Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]);
        dd += `L${out[i][0].toFixed(1)},${out[i][1].toFixed(1)}`;
      }
      maxY = Math.max(maxY, out[i][1]);
      cumLen[i] = acc;
      cumMaxY[i] = maxY;
    }
    total = acc;
    return dd;
  }

  /* ---------- Build the SVG ---------- */
  function build() {
    const W = document.documentElement.clientWidth;
    const footer = $('.site-footer');
    const H = Math.ceil(box(footer).b);
    if (W === lastW && H === lastH && paths.length) return;
    lastW = W; lastH = H;

    layer.innerHTML = '';
    layer.style.height = H + 'px';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    layer.appendChild(svg);

    const mobile = W < 700;
    const d = crinkle(svg, smoothPath(route(W)), mobile);
    const w = mobile ? 9 : 14;

    const layers = [
      { stroke: 'rgba(74,34,30,.16)', width: w + 2, tx: 5, ty: 10 },   // soft shadow on the page
      { stroke: '#b9802f', width: w + 4 },                               // darker edge
      { stroke: '#f3d07a', width: w },                                   // noodle body
      { stroke: '#fff3cc', width: Math.max(2, w * 0.26), tx: -1.4, ty: -1.8, opacity: 0.9 }, // shine
    ];
    paths = layers.map((l) => {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', d);
      p.setAttribute('fill', 'none');
      p.setAttribute('stroke', l.stroke);
      p.setAttribute('stroke-width', l.width);
      p.setAttribute('stroke-linecap', 'round');
      p.setAttribute('stroke-linejoin', 'round');
      if (l.tx) p.setAttribute('transform', `translate(${l.tx} ${l.ty})`);
      if (l.opacity) p.setAttribute('opacity', l.opacity);
      p.style.strokeDasharray = `${total} ${total + 50}`;
      svg.appendChild(p);
      return p;
    });

    if (reduceMotion) { current = total; paint(); return; }
    current = Math.min(current, total);
    paint();
    tick();
  }

  /* ---------- Scroll → how much noodle is drawn ---------- */
  function targetLength() {
    const tipY = scrollY + innerHeight * 0.72;
    // Fully drawn once we reach the bottom of the page
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) return total;
    let lo = 0, hi = cumMaxY.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cumMaxY[mid] < tipY) lo = mid + 1; else hi = mid;
    }
    return cumLen[lo] || 0;
  }

  function paint() {
    const off = total - current;
    for (const p of paths) p.style.strokeDashoffset = off;
  }

  function tick() {
    cancelAnimationFrame(raf);
    const step = () => {
      const t = targetLength();
      const diff = t - current;
      if (Math.abs(diff) < 0.5) { current = t; paint(); return; }
      current += diff * 0.09;
      paint();
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  /* ---------- Wiring ---------- */
  let resizeTimer = 0;
  const schedule = () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(build, 120); };

  window.addEventListener('scroll', () => { if (!reduceMotion) tick(); }, { passive: true });
  window.addEventListener('resize', schedule);
  if ('ResizeObserver' in window) new ResizeObserver(schedule).observe($('main'));
  window.addEventListener('load', build);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
  build();
})();
