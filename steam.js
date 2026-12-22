/* Hero steam: soft, wispy smoke rising from the whole broth surface.
   A few smoke "sprites" are generated once from domain-warped noise (fine
   fibres + soft cloud), then drawn as slowly rising, growing, turning puffs. */
(() => {
  const canvas = document.querySelector('.hero .steam');
  if (!canvas) return;
  const bowl = canvas.closest('.bowl');
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- sprite generation ---------- */
  function makeNoise(seed) {
    const P = new Uint8Array(512);
    let s = seed * 9301 + 49297;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const perm = [...Array(256).keys()];
    for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
    for (let i = 0; i < 512; i++) P[i] = perm[i & 255];
    const fade = (t) => t * t * (3 - 2 * t);
    const val = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
      const X = xi & 255, Y = yi & 255;
      const a = P[P[X] + Y], b = P[P[X + 1] + Y], c = P[P[X] + Y + 1], d = P[P[X + 1] + Y + 1];
      const u = fade(xf), v = fade(yf);
      return ((a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v) / 255;
    };
    return (x, y, oct = 4) => {
      let sum = 0, amp = .5, f = 1;
      for (let i = 0; i < oct; i++) { sum += val(x * f, y * f) * amp; f *= 2; amp *= .5; }
      return sum / (1 - Math.pow(.5, oct));
    };
  }

  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  function makeSprite(seed, size = 192) {
    const fbm = makeNoise(seed);
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const img = g.createImageData(size, size);
    const d = img.data;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x / size, v = y / size;
        // stretched vertically so wisps read as rising strands
        const px = u * 3.2, py = v * 2.2;
        const qx = fbm(px + 1.7, py + 9.2, 3), qy = fbm(px + 8.3, py + 2.8, 3);
        const n = fbm(px + 2.6 * qx, py + 2.6 * qy, 5);
        const ridge = 1 - Math.abs(n * 2 - 1);
        const fibres = Math.pow(ridge, 7);
        const cloud = smooth(.38, .85, n);
        // soft elliptical falloff so the sprite has no visible edge
        const dx = (u - .5) / .5, dy = (v - .5) / .5;
        const fall = Math.pow(smooth(1, .15, Math.sqrt(dx * dx + dy * dy)), 1.6);
        const a = Math.min(1, (cloud * .55 + fibres * .75) * fall);
        const i = (y * size + x) * 4;
        d[i] = 255; d[i + 1] = 247; d[i + 2] = 238; d[i + 3] = a * 255;
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  /* ---------- simulation ---------- */
  let sprites = [];
  let W = 0, H = 0, dpr = 1;
  const parts = [];
  let hot = 0, hotTarget = 0;   // 0 = idle, 1 = hovered (eased)
  let spawnAcc = 0;

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }

  // Emitter: the broth surface, in canvas fractions (see .steam box in home.css)
  const EMIT = { x0: .30, x1: .70, y: .95, jitterY: .06 };

  function spawn(age = 0) {
    const t = Math.random();
    const x = (EMIT.x0 + (EMIT.x1 - EMIT.x0) * t) * W;
    const y = (EMIT.y + (Math.random() - .5) * EMIT.jitterY) * H;
    const base = W * .2;
    parts.push({
      x, y, age,
      life: 4.5 + Math.random() * 3,
      size: base * (.5 + Math.random() * .4),
      grow: 1.6 + Math.random() * 1.2,
      vy: -(H * (.09 + Math.random() * .07)),
      vx: (t - .5) * W * .03 + (Math.random() - .5) * W * .02,
      sway: W * (.015 + Math.random() * .025),
      swayF: .4 + Math.random() * .5,
      phase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      spin: (Math.random() - .5) * .35,
      peak: .26 + Math.random() * .18,
      img: sprites[Math.floor(Math.random() * sprites.length)],
    });
  }

  function step(dt) {
    hot += (hotTarget - hot) * Math.min(1, dt * 3);
    const rate = 9 + hot * 10;          // puffs per second
    spawnAcc += dt * rate;
    while (spawnAcc >= 1) { spawn(); spawnAcc--; }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.age += dt;
      if (p.age >= p.life) { parts.splice(i, 1); continue; }
      const speed = 1 + hot * .5;
      p.y += p.vy * dt * speed;
      p.x += (p.vx + Math.cos(p.age * p.swayF + p.phase) * p.sway) * dt;
      p.rot += p.spin * dt;
    }
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      const k = p.age / p.life;
      const fadeIn = smooth(0, .18, k), fadeOut = 1 - smooth(.45, 1, k);
      // also fade with height so nothing pops at the top edge
      const topFade = smooth(.04, .38, p.y / H);
      const a = p.peak * (1 + hot * .45) * fadeIn * fadeOut * topFade;
      if (a < .004) continue;
      const s = p.size * (1 + (p.grow - 1) * k);
      ctx.globalAlpha = Math.min(1, a);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.drawImage(p.img, -s / 2, -s * .65, s, s * 1.3);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- loop ---------- */
  let last = 0, raf = 0, visible = true;
  function frame(t) {
    const dt = Math.min(.05, (t - last) / 1000 || .016);
    last = t;
    step(dt); draw();
    raf = requestAnimationFrame(frame);
  }
  function start() { if (!raf && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function stop() { cancelAnimationFrame(raf); raf = 0; }

  function init() {
    sprites = [makeSprite(3), makeSprite(17), makeSprite(42), makeSprite(77)];
    resize();
    // pre-warm so the steam is already there on first paint
    for (let i = 0; i < 260; i++) step(1 / 30);
    draw();
    if (reduce) return;
    new ResizeObserver(() => { const oW = W, oH = H; resize();
      if (oW && oH) for (const p of parts) { p.x *= W / oW; p.y *= H / oH; } draw(); }).observe(canvas);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }).observe(canvas);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    const on = () => (hotTarget = 1), off = () => (hotTarget = 0);
    bowl.addEventListener('pointerenter', on); bowl.addEventListener('pointerleave', off);
    bowl.addEventListener('focus', on); bowl.addEventListener('blur', off);
    start();
  }

  (window.requestIdleCallback || ((f) => setTimeout(f, 1)))(init);
})();
