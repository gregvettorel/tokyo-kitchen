/* The octopus in the reservation section.
   assets/octopus.svg is shown as a normal image. When motion is welcome, this
   script reads the same file, bends its outlines along a spine per tentacle and
   draws the result on a canvas laid over it:
     - at rest: slow ripples from base to tip
     - mouse nearby: the two free tentacles lean towards it
     - booking confirmed: the top tentacle waves */
(() => {
  const box = document.querySelector('.reserve__octopus');
  if (!box) return;
  const img = box.querySelector('img');
  const canvas = box.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const section = box.closest('section');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const roomy = matchMedia('(min-width: 881px) and (hover: hover)');

  /* Drawing size, and spare canvas around it for the tentacles to move into
     (keep in step with .reserve__octopus canvas in home.css) */
  const W = 612, H = 408, PAD = { top: 130, right: 90, bottom: 40 };
  const DS = 2; // distance between spine samples

  /* Spine control points [x, y, half-thickness]; `from` is where the free part starts */
  const TENTACLES = {
    top: {
      from: 124, sway: .085, speed: .85, phase: 0, reach: 1,
      pts: [[128,90,18],[138,125,18],[155,148,22],[185,152,27],[215,138,28],[245,118,27],[275,94,23],[305,74,20],[335,67,18],[362,72,16],[380,92,14],[391,114,14],[405,131,12],[425,140,8],[440,138,6],[450,129,5],[458,118,4]],
    },
    hook: {
      from: 130, split: 374, sway: .05, speed: .7, phase: 2.1, reach: .8, // past `split` it is its own layer
      pts: [[215,205,22],[250,180,24],[285,160,25],[322,155,28],[350,154,26],[382,162,22],[403,187,19],[409,220,16],[405,255,17],[410,285,16],[425,302,16],[450,307,17],[484,298,16],[500,272,18],[494,243,16],[473,219,14],[450,200,12],[432,184,10],[422,168,6],[424,156,5],[438,150,5],[452,151,5],[463,161,5],[470,170,4],[477,172,3]],
    },
    low: {
      from: 132, sway: .05, speed: 1, phase: 4, reach: 0,
      pts: [[255,302,16],[290,292,16],[320,288,13],[345,292,14],[365,307,14],[370,330,15],[362,355,15],[338,372,11],[305,376,10],[280,371,10],[273,358,9],[276,346,6],[266,340,5],[255,341,5],[247,350,4],[243,362,4],[235,368,3],[226,363,3]],
    },
  };
  /* Paint order, back to front, and the tentacle each layer follows */
  const LAYERS = { hook: 'hook', low: 'low', body: 'hook', top: 'top' };

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  /* Smooth curve through the control points, resampled every DS units */
  function spine(pts) {
    const raw = [], at = (i) => pts[clamp(i, 0, pts.length - 1)];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
      for (let k = 0; k < 24; k++) {
        const t = k / 24;
        raw.push([0, 1, 2].map((j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
      }
    }
    raw.push(at(pts.length - 1));
    const out = [raw[0]];
    let left = 0;
    for (let i = 1; i < raw.length; i++) {
      let p = raw[i - 1];
      const q = raw[i];
      let len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      while (left + len >= DS) {
        const f = (DS - left) / len;
        p = p.map((v, j) => v + (q[j] - v) * f);
        out.push(p);
        len = Math.hypot(q[0] - p[0], q[1] - p[1]);
        left = 0;
      }
      left += len;
    }
    return out;
  }

  const T = {};
  for (const [name, def] of Object.entries(TENTACLES)) {
    const s = spine(def.pts), n = s.length, first = Math.round(def.from / DS);
    const u = new Float32Array(n), ramp = new Float32Array(n), curl = new Float32Array(n);
    for (let i = first; i < n; i++) {
      u[i] = (i - first) / (n - 1 - first);
      ramp[i] = smooth(0, .4, u[i]) * (.4 + .6 * u[i]);
      curl[i] = smooth(.5, 1, u[i]);
    }
    T[name] = { ...def, s, n, first, u, ramp, curl, bend: new Float32Array(n), cos: new Float32Array(n).fill(1), sin: new Float32Array(n), x: new Float32Array(n), y: new Float32Array(n), lean: [0, 0], vel: [0, 0] };
  }

  /* ---------- outlines ---------- */
  let layers = null;

  /* Our own SVG only uses "M x y l dx dy … z", in tenths of a unit */
  function parse(d, tentacle, follows) {
    return d.split('z').filter(Boolean).map((part) => {
      const v = part.match(/-?\d+/g).map(Number), n = v.length / 2;
      const f = () => new Float32Array(n);
      const c = { n, x: f(), y: f(), i: f().fill(-1), sx: f(), cx: f(), sy: f(), cy: f() };
      let x = 0, y = 0;
      for (let k = 0; k < n; k++) {
        x += v[k * 2]; y += v[k * 2 + 1];
        c.x[k] = x / 10; c.y[k] = y / 10;
        c.i[k] = attach(tentacle, c.x[k], c.y[k], follows);
        // breathing (see trace): the parts of the two sine waves that never change
        const e = smooth(0, 260, c.x[k]), a = c.y[k] * .012 + c.x[k] * .006, b = c.x[k] * .013;
        c.sx[k] = e * 2.6 * Math.sin(a); c.cx[k] = e * 2.6 * Math.cos(a);
        c.sy[k] = e * 4.2 * Math.sin(b); c.cy[k] = e * 4.2 * Math.cos(b);
      }
      return c;
    });
  }

  /* Which point of the spine an outline point hangs on (-1: none, it stays put) */
  function attach(t, x, y, always) {
    // a split tentacle: the body layer keeps to the spine before the split, its own layer to the rest
    const cut = Math.round((t.split || 0) / DS), end = always ? t.n : cut, start = always ? Math.max(0, cut - 8) : 0;
    let best = start, min = Infinity;
    for (let i = start; i < end; i++) {
      const p = t.s[i], d = Math.hypot(p[0] - x, p[1] - y);
      if (d < min) { min = d; best = i; }
    }
    if (best <= t.first || (!always && min > t.s[best][2] + 8)) return -1;
    let sum = 0, w = 0; // average over near-ties, so tight bends don't crease
    for (let i = Math.max(start, best - 12); i <= Math.min(end - 1, best + 12); i++) {
      const p = t.s[i], k = Math.exp(-((p[0] - x) ** 2 + (p[1] - y) ** 2 - min * min) / 72);
      sum += i * k; w += k;
    }
    return sum / w;
  }

  async function load() {
    const doc = new DOMParser().parseFromString(await (await fetch(img.src)).text(), 'image/svg+xml');
    return Object.entries(LAYERS).map(([id, name]) => ({
      t: T[name],
      paths: [...doc.querySelectorAll(`#${id} path`)].map((p) => ({ fill: p.getAttribute('fill'), loops: parse(p.getAttribute('d'), T[name], id !== 'body') })),
    }));
  }

  /* ---------- motion ---------- */
  let pointer = null;      // mouse position in drawing units
  let waveAt = -Infinity;  // when the last wave started

  function pose(t, time, dt) {
    // aim: how much to bend the arm and curl the tip so the tip moves towards the mouse
    let aim = [0, 0];
    if (pointer && t.reach) {
      const tip = t.n - 1, dx = pointer.x - t.x[tip], dy = pointer.y - t.y[tip], far = Math.hypot(dx, dy) || 1;
      const pull = t.reach * smooth(330, 90, far) * Math.min(far, 70) / far;
      const J = [[0, 0], [0, 0]];
      for (let i = t.first; i < tip; i++) {
        const ax = -(t.s[tip][1] - t.s[i][1]) * DS, ay = (t.s[tip][0] - t.s[i][0]) * DS;
        [t.ramp, t.curl].forEach((b, k) => { J[k][0] += ax * b[i] / 100; J[k][1] += ay * b[i] / 100; });
      }
      aim = J.map(([jx, jy]) => clamp((jx * dx + jy * dy) * pull * 100 / ((jx * jx + jy * jy) * 1e4 + 4e5), -1, 1));
      aim = [clamp(aim[0], -.004, .004), clamp(aim[1], -.012, .012)];
    }
    for (let k = 0; k < 2; k++) { // soft spring
      t.vel[k] += ((aim[k] - t.lean[k]) * 22 - t.vel[k] * 7.5) * dt;
      t.lean[k] += t.vel[k] * dt;
    }

    const w = t === T.top ? Math.min(3.4, time - waveAt) : 3.4; // seconds into the wave, 3.4 = over
    const wave = smooth(0, .5, w) * (1 - smooth(2.3, 3.4, w));

    let arm = 0, tipCurl = 0;
    const len = (t.n - t.first) * DS;
    for (let i = t.first; i < t.n; i++) {
      const s = (i - t.first) * DS;
      arm += t.lean[0] * t.ramp[i] * DS;
      tipCurl += t.lean[1] * t.curl[i] * DS;
      const ripple = Math.sin(s * .021 - time * t.speed + t.phase) + .45 * Math.sin(s * .043 - time * t.speed * 1.63 + t.phase * 1.7);
      const calm = 1 - .55 * wave;
      t.bend[i] = t.ramp[i] * ripple * t.sway * 1.7 * calm + arm + tipCurl
        + wave * (-.34 * smooth(0, .3, t.u[i]) + .42 * Math.sin(w * 8.2 - s / len * 2.2) * smooth(.15, .9, t.u[i]));
    }
    for (let i = t.first; i < t.n; i++) { t.cos[i] = Math.cos(t.bend[i]); t.sin[i] = Math.sin(t.bend[i]); }
    for (let i = 0; i <= t.first; i++) { t.x[i] = t.s[i][0]; t.y[i] = t.s[i][1]; }
    for (let i = t.first + 1; i < t.n; i++) {
      const a = (t.bend[i] + t.bend[i - 1]) / 2, c = Math.cos(a), s = Math.sin(a);
      const dx = t.s[i][0] - t.s[i - 1][0], dy = t.s[i][1] - t.s[i - 1][1];
      t.x[i] = t.x[i - 1] + dx * c - dy * s;
      t.y[i] = t.y[i - 1] + dx * s + dy * c;
    }
  }

  function trace(loops, t, time) {
    // the whole tangle breathes a little, fixed where it leaves the page
    const s1 = Math.sin(time * .7), c1 = Math.cos(time * .7), s2 = Math.sin(time * .9), c2 = Math.cos(time * .9);
    ctx.beginPath();
    for (const l of loops) {
      for (let k = 0; k < l.n; k++) {
        const x0 = l.x[k], y0 = l.y[k], f = l.i[k];
        let x = x0, y = y0;
        if (f >= 0) {
          const i = Math.min(t.n - 2, f | 0), m = f - i, p = t.s[i], q = t.s[i + 1];
          const c = t.cos[i] + (t.cos[i + 1] - t.cos[i]) * m, s = t.sin[i] + (t.sin[i + 1] - t.sin[i]) * m;
          const dx = x0 - (p[0] + (q[0] - p[0]) * m), dy = y0 - (p[1] + (q[1] - p[1]) * m);
          x = t.x[i] + (t.x[i + 1] - t.x[i]) * m + dx * c - dy * s;
          y = t.y[i] + (t.y[i + 1] - t.y[i]) * m + dx * s + dy * c;
        }
        x += l.sx[k] * c1 - l.cx[k] * s1;
        y += l.sy[k] * c2 - l.cy[k] * s2;
        if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.closePath();
    }
    ctx.fill();
  }

  let raf = 0, last = 0, clock = 0, onScreen = false, busy = false;

  function resize() {
    const px = box.clientWidth * Math.min(2, devicePixelRatio || 1) / W;
    canvas.width = Math.round((W + PAD.right) * px);
    canvas.height = Math.round((H + PAD.top + PAD.bottom) * px);
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!roomy.matches && now - last < 30) return; // phones: half the frames is plenty for the slow ripple
    const dt = Math.min(.04, (now - last) / 1000 || 0);
    last = now; clock += dt;
    const z = canvas.width / (W + PAD.right);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(z, 0, 0, z, 0, PAD.top * z);
    for (const t of Object.values(T)) pose(t, clock, dt);
    for (const layer of layers) for (const p of layer.paths) { ctx.fillStyle = p.fill; trace(p.loops, layer.t, clock); }
  }

  async function update() {
    const run = onScreen && !document.hidden && !reduce.matches;
    if (run && !layers) {
      if (busy) return;
      busy = true;
      try { layers = await load(); } catch (e) { return; } // the plain image stays
      busy = false;
      return update();
    }
    cancelAnimationFrame(raf);
    box.classList.toggle('is-moving', !!layers && !reduce.matches);
    if (run) { resize(); last = performance.now(); raf = requestAnimationFrame(frame); }
  }

  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; update(); }, { rootMargin: '150px' }).observe(box);
  document.addEventListener('visibilitychange', update);
  reduce.addEventListener('change', update);
  addEventListener('resize', () => { if (layers) resize(); });

  section.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !roomy.matches) return;
    const r = box.getBoundingClientRect(), k = W / r.width;
    pointer = { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k };
  });
  section.addEventListener('pointerleave', () => { pointer = null; });
  document.addEventListener('booking:confirmed', () => { if (roomy.matches) waveAt = clock; });
})();
