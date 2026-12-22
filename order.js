// Order online: menu rendering, filters, cart (saved in localStorage)
(function () {
  const CATEGORIES = [
    { id: 'appetizers', name: 'Appetizers', jp: '前菜' },
    { id: 'ramen', name: 'Ramen', jp: 'ラーメン' },
    { id: 'mains', name: 'Mains', jp: '主菜' },
    { id: 'sides', name: 'Sides', jp: '副菜' },
  ];

  // img: null → styled placeholder until real photos of these dishes exist
  const MENU = [
    { id: 'gyoza', cat: 'appetizers', name: 'Gyoza', jp: '餃子', price: 9, veg: 'Vegetable version available', desc: 'Pan-fried pork & cabbage dumplings with ponzu', img: null },
    { id: 'takoyaki', cat: 'appetizers', name: 'Takoyaki', jp: 'たこ焼き', price: 10, desc: 'Octopus balls with okonomi sauce, mayo and bonito flakes', img: null },
    { id: 'karaage', cat: 'appetizers', name: 'Karaage', jp: '唐揚げ', price: 13, desc: 'Crispy fried chicken in a sweet soy & sesame glaze', img: 'assets/yangnyeom-chicken.webp' },
    { id: 'tonkotsu', cat: 'ramen', name: 'Tonkotsu Ramen', jp: '豚骨ラーメン', price: 17, desc: 'Our hero bowl: rich pork broth, ajitama egg, chili paste and spring onion', img: 'assets/ramen-bowl.webp', contain: true },
    { id: 'miso', cat: 'ramen', name: 'Spicy Miso Ramen', jp: '辛味噌ラーメン', price: 17, desc: 'Miso broth with chili oil, minced pork, corn and bean sprouts', img: null },
    { id: 'shoyu', cat: 'ramen', name: 'Shoyu Ramen', jp: '醤油ラーメン', price: 16, veg: 'Vegetarian broth available', desc: 'Clear soy broth, chashu, menma and nori', img: null },
    { id: 'gyudon', cat: 'mains', name: 'Gyudon', jp: '牛丼', price: 16, desc: 'Beef and onion simmered in sweet soy over rice, with an egg', img: 'assets/bulgogi.webp' },
    { id: 'katsu', cat: 'mains', name: 'Katsu Curry', jp: 'カツカレー', price: 18, veg: 'Can be made with tofu', desc: 'Panko pork cutlet with Japanese curry and rice', img: null },
    { id: 'teriyaki', cat: 'mains', name: 'Salmon Teriyaki', jp: '鮭の照り焼き', price: 21, desc: 'Glazed salmon with rice, pickles and miso soup', img: null },
    { id: 'edamame', cat: 'sides', name: 'Edamame', jp: '枝豆', price: 6, veg: 'Vegan', desc: 'Steamed soybeans with sea salt', img: null },
    { id: 'tsukemono', cat: 'sides', name: 'Tsukemono', jp: '漬物', price: 6, veg: 'Vegan', desc: 'A selection of house-made Japanese pickles', img: 'assets/house-kimchi.webp' },
    { id: 'misosoup', cat: 'sides', name: 'Miso Soup', jp: '味噌汁', price: 4, veg: 'Can be made vegetarian', desc: 'Dashi and miso with tofu, wakame and spring onion', img: null },
  ];
  const DELIVERY_FEE = 3.5;
  const byId = Object.fromEntries(MENU.map((d) => [d.id, d]));
  const money = (n) => '$' + n.toFixed(2);
  const KEY = 'tokyo-kitchen-cart';

  let cart = {};
  try { cart = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { cart = {}; }
  let fulfil = localStorage.getItem(KEY + '-fulfil') || 'pickup';

  const list = document.getElementById('menu-list');
  const cartEl = document.getElementById('cart');
  const itemsEl = document.getElementById('cart-items');
  const emptyEl = document.getElementById('cart-empty');
  const checkout = document.getElementById('checkout');
  const note = document.getElementById('checkout-note');
  const bar = document.getElementById('cart-bar');

  /* ---------- Menu ---------- */
  const media = (d) => d.img
    ? `<div class="dish__media${d.contain ? ' dish__media--contain' : ''}"><img src="${d.img}" alt="" loading="lazy"></div>`
    : `<div class="dish__media"><div class="dish__ph" aria-hidden="true"><span lang="ja">${d.jp}</span><small>Photo coming soon</small></div></div>`;

  function controls(d) {
    const q = cart[d.id] || 0;
    if (!q) return `<button class="add" type="button" data-add="${d.id}" aria-label="Add ${d.name} to order">Add +</button>`;
    return `<div class="stepper" role="group" aria-label="${d.name} quantity">
      <button type="button" data-dec="${d.id}" aria-label="Remove one ${d.name}">−</button>
      <output aria-live="polite">${q}</output>
      <button type="button" data-inc="${d.id}" aria-label="Add one more ${d.name}">+</button></div>`;
  }

  function renderMenu() {
    list.innerHTML = CATEGORIES.map((c) => `
      <section class="menu-cat" data-cat="${c.id}" aria-labelledby="cat-${c.id}">
        <h2 id="cat-${c.id}">${c.name} <small lang="ja">${c.jp}</small></h2>
        <ul class="dishes">
          ${MENU.filter((d) => d.cat === c.id).map((d) => `
            <li class="dish">
              ${media(d)}
              <div class="dish__body">
                <div class="dish__title"><h3>${d.name}</h3><span class="dish__jp" lang="ja">${d.jp}</span></div>
                <p>${d.desc}</p>
                ${d.veg ? `<div class="tags"><span class="tag tag--veg">${d.veg}</span></div>` : ''}
                <div class="dish__foot"><span class="price">${money(d.price)}</span><span class="ctl" data-ctl="${d.id}">${controls(d)}</span></div>
              </div>
            </li>`).join('')}
        </ul>
      </section>`).join('');
  }

  function refreshControl(id) {
    const slot = list.querySelector(`[data-ctl="${id}"]`);
    if (slot) slot.innerHTML = controls(byId[id]);
  }

  /* ---------- Cart ---------- */
  let justOrdered = false;

  function setQty(id, q, focusAfter) {
    justOrdered = false;
    if (q <= 0) delete cart[id]; else cart[id] = q;
    localStorage.setItem(KEY, JSON.stringify(cart));
    refreshControl(id);
    renderCart();
    if (focusAfter) {
      const slot = list.querySelector(`[data-ctl="${id}"]`);
      (slot.querySelector(`[data-${focusAfter}]`) || slot.querySelector('button'))?.focus();
    }
  }

  function renderCart() {
    const ids = Object.keys(cart).filter((id) => byId[id]);
    const count = ids.reduce((s, id) => s + cart[id], 0);
    const sub = ids.reduce((s, id) => s + cart[id] * byId[id].price, 0);
    const del = fulfil === 'delivery' && count ? DELIVERY_FEE : 0;

    itemsEl.innerHTML = ids.map((id) => {
      const d = byId[id];
      return `<li class="cart__item">
        <strong>${d.name}</strong><span class="line">${money(d.price * cart[id])}</span>
        <div class="stepper" role="group" aria-label="${d.name} quantity">
          <button type="button" data-dec="${id}" aria-label="Remove one ${d.name}">−</button>
          <output>${cart[id]}</output>
          <button type="button" data-inc="${id}" aria-label="Add one more ${d.name}">+</button>
        </div>
        <button class="remove" type="button" data-remove="${id}">Remove</button>
      </li>`;
    }).join('');

    emptyEl.hidden = count > 0 || justOrdered;
    document.getElementById('row-delivery').hidden = fulfil !== 'delivery' || count === 0;
    document.getElementById('t-sub').textContent = money(sub);
    document.getElementById('t-del').textContent = money(DELIVERY_FEE);
    document.getElementById('t-total').textContent = money(sub + del);
    checkout.disabled = count === 0;
    if (!count && !form.hidden) showDetails(false);
    form.classList.toggle('is-pickup', fulfil !== 'delivery');
    if (!justOrdered) { note.textContent = ''; note.classList.remove('is-done'); }

    bar.hidden = count === 0;
    document.getElementById('cart-bar-count').textContent = `${count} item${count === 1 ? '' : 's'}`;
    document.getElementById('cart-bar-total').textContent = money(sub + del);
    if (!count && !justOrdered) openCart(false);
  }

  function openCart(open) {
    cartEl.classList.toggle('is-open', open);
    bar.setAttribute('aria-expanded', String(open));
    if (open) cartEl.querySelector('.cart__close').focus();
  }

  /* ---------- Events ---------- */
  document.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    const { add, inc, dec, remove } = t.dataset;
    const inMenu = !!t.closest('#menu-list');
    if (add) setQty(add, 1, 'inc');
    else if (inc) setQty(inc, (cart[inc] || 0) + 1, inMenu && 'inc');
    else if (dec) setQty(dec, (cart[dec] || 0) - 1, inMenu && 'dec');
    else if (remove) setQty(remove, 0);
  });

  document.querySelectorAll('.filters button').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('.filters button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const f = b.dataset.filter;
    list.querySelectorAll('.menu-cat').forEach((s) => { s.hidden = f !== 'all' && s.dataset.cat !== f; });
  }));

  document.querySelectorAll('input[name="fulfil"]').forEach((r) => {
    r.checked = r.value === fulfil;
    r.addEventListener('change', () => { fulfil = r.value; localStorage.setItem(KEY + '-fulfil', fulfil); justOrdered = false; renderCart(); });
  });

  bar.addEventListener('click', () => openCart(true));
  // tap outside the open sheet (on the dimmed page) to close it
  document.addEventListener('click', (e) => {
    if (cartEl.classList.contains('is-open') && !cartEl.contains(e.target) && !bar.contains(e.target)) { openCart(false); bar.focus(); }
  });
  cartEl.querySelector('.cart__close').addEventListener('click', () => { openCart(false); bar.focus(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && cartEl.classList.contains('is-open')) { openCart(false); bar.focus(); } });

  /* ---------- Checkout ---------- */
  const form = document.getElementById('details');
  const DKEY = KEY + '-details';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(DKEY)) || {}; } catch (e) { saved = {}; }
  ['name', 'phone', 'address', 'notes'].forEach((k) => { if (saved[k]) form.elements[k].value = saved[k]; });

  function showDetails(show) {
    form.hidden = !show;
    checkout.hidden = show;
    form.classList.toggle('is-pickup', fulfil !== 'delivery');
    if (show) form.querySelector('.details__title').focus();
  }

  function setErr(input, msg) {
    const err = document.getElementById(input.id + '-err');
    if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    if (err) err.textContent = msg || '';
    return !msg;
  }

  function validate() {
    const { name, phone, address } = form.elements;
    const digits = phone.value.replace(/\D/g, '');
    const ok = [
      setErr(name, name.value.trim() ? '' : 'Please enter your name.'),
      setErr(phone, digits.length >= 7 ? '' : (phone.value.trim() ? 'That phone number looks too short.' : 'Please enter a phone number.')),
      fulfil === 'delivery'
        ? setErr(address, address.value.trim().length >= 5 ? '' : 'Please enter where we should deliver.')
        : setErr(address, ''),
    ];
    const firstBad = [name, phone, address][ok.indexOf(false)];
    if (firstBad) firstBad.focus();
    return !firstBad;
  }

  checkout.addEventListener('click', () => { if (Object.keys(cart).length) showDetails(true); });
  document.getElementById('details-back').addEventListener('click', () => { showDetails(false); checkout.focus(); });
  form.addEventListener('input', (e) => { if (e.target.hasAttribute('aria-invalid')) setErr(e.target, ''); });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const ids = Object.keys(cart);
    if (!ids.length || !validate()) return;
    const f = Object.fromEntries(['name', 'phone', 'address', 'notes'].map((k) => [k, form.elements[k].value.trim()]));
    localStorage.setItem(DKEY, JSON.stringify(f));

    const num = 'TK-' + String(Math.floor(1000 + Math.random() * 9000));
    const first = f.name.split(/\s+/)[0];
    const total = document.getElementById('t-total').textContent;
    const delivery = fulfil === 'delivery';

    cart = {};
    localStorage.setItem(KEY, JSON.stringify(cart));
    justOrdered = true;
    ids.filter((id) => byId[id]).forEach(refreshControl);
    showDetails(false);
    renderCart();

    // Built with textContent so nothing typed in the form is parsed as HTML
    note.replaceChildren();
    const h = document.createElement('strong');
    h.textContent = `Thanks, ${first}! Order ${num} is confirmed.`;
    const p1 = document.createElement('span');
    p1.className = 'note__line';
    p1.textContent = delivery
      ? `We'll deliver to ${f.address.replace(/\s*\n\s*/g, ', ')} in about 35 minutes.`
      : `Pick it up at Tokyo Kitchen in about 20 minutes.`;
    const p2 = document.createElement('span');
    p2.className = 'note__line note__small';
    p2.textContent = `${total} · pay on ${delivery ? 'delivery' : 'pickup'} · we'll text ${f.phone} if anything changes.`;
    note.append(h, p1, p2);
    note.classList.add('is-done');
    note.focus();
  });

  renderMenu();
  renderCart();
})();
