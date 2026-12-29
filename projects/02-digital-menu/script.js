/* Verde — Digital Menu & Ordering · vanilla JS, localStorage persistence */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const money = n => '$' + n.toFixed(2);
  const STORE_ORDERS = 'mb50-verde-orders';
  const img = n => '../../assets/images/' + n + '.jpg';

  const PRODUCTS = [
    { id:'flat-white', name:'Velvet Flat White', cat:'coffee', price:5.5, desc:'Double Huila espresso, silky microfoam, dark chocolate finish.', image:'latte-art', badge:'Signature', sizes:[['Small',-0.5],['Regular',0],['Large',0.75]], milks:[['Whole',0],['Oat',0.75],['Almond',0.75]], extras:[['Extra shot',1.25],['Vanilla syrup',0.6],['Cinnamon',0]] },
    { id:'v60', name:'Yirgacheffe V60', cat:'coffee', price:6, desc:'Washed Ethiopia, bergamot, jasmine and white peach.', image:'pour-over', badge:'Single Origin', sizes:[['12 oz',0],['16 oz',1]], milks:[['Black',0]], extras:[['Side of sparkling water',1]] },
    { id:'cold-brew', name:'Brown Sugar Cold Brew', cat:'tea', price:6.25, desc:'18-hour steep, burnt caramel, orange peel, oat cream.', image:'iced-latte', badge:'Seasonal', sizes:[['Regular',0],['Large',1]], milks:[['Oat cream',0],['Whole milk',0],['Black',0]], extras:[['Extra shot',1.25],['Vanilla cold foam',1]] },
    { id:'matcha', name:'Ceremonial Iced Matcha', cat:'tea', price:6.5, desc:'Uji stone-ground matcha, whisked to order over ice.', image:'iced-latte', sizes:[['Regular',0],['Large',1]], milks:[['Oat',0.75],['Whole',0],['Almond',0.75]], extras:[['Honey',0.5],['Extra matcha',1.25]] },
    { id:'croissant', name:'Cultured Butter Croissant', cat:'pastry', price:4.75, desc:'72-hour lamination, flaky layers, a whisper of sea salt.', image:'pastry', badge:'Baked at Dawn', sizes:[['One',0],['Box of four',17]], milks:[['No pairing',0],['With jam',0.75]], extras:[['Warmed',0]] },
    { id:'almond', name:'Almond & Orange Danish', cat:'pastry', price:5.25, desc:'Frangipane, orange zest, toasted flakes, icing sugar.', image:'pastry', sizes:[['One',0],['Box of four',19]], milks:[['No pairing',0],['With jam',0.75]], extras:[['Warmed',0]] },
    { id:'toast', name:'Smashed Avo & Poached Egg', cat:'kitchen', price:13.5, desc:'Sourdough, chilli oil, lemon, herbs, two soft eggs.', image:'brunch-table', badge:'Brunch Favourite', sizes:[['Standard',0],['Add second egg',2]], milks:[['Regular',0],['Gluten-free bread',1.5]], extras:[['Feta',2],['Smoked salmon',4],['Chilli oil',0]] },
    { id:'granola', name:'Honeyed Granola Bowl', cat:'kitchen', price:9.5, desc:'Greek yoghurt, toasted oats, seasonal berries, wildflower honey.', image:'brunch-table', sizes:[['Standard',0],['Large',2.5]], milks:[['Greek yoghurt',0],['Oat yoghurt',0.75]], extras:[['Extra berries',2],['Almond butter',1.25]] },
    { id:'espresso', name:'Single Origin Espresso', cat:'coffee', price:4, desc:'Rotating seasonal lot, syrupy body and clean finish.', image:'coffee-beans', sizes:[['Single',0],['Double',1]], milks:[['Black',0]], extras:[['Sparkling water',1]] },
    { id:'cappuccino', name:'Spiced Honey Cappuccino', cat:'coffee', price:5.75, desc:'House spiced honey, velvet foam, dusted cinnamon.', image:'coffee-cup', badge:'House Special', sizes:[['Small',-0.5],['Regular',0],['Large',0.75]], milks:[['Whole',0],['Oat',0.75],['Almond',0.75]], extras:[['Extra shot',1.25],['Extra honey',0.6]] },
    { id:'filter', name:'Daily Batch Filter', cat:'coffee', price:3.75, desc:'Freshly brewed every twenty minutes, rotating origin.', image:'pour-over', sizes:[['Regular',0],['Large',0.75]], milks:[['Black',0],['Splash of milk',0.5]], extras:[['Takeaway cup',0]] },
    { id:'bloom', name:'Rose & Lychee Iced Tea', cat:'tea', price:5.25, desc:'Cold-brewed oolong, rose petal, lychee, lemon zest.', image:'iced-latte', sizes:[['Regular',0],['Large',1]], milks:[['As brewed',0]], extras:[['Fresh mint',0],['Honey',0.5]] }
  ];

  const state = {
    category: 'all', search: '', cart: [], promo: null,
    orders: load(STORE_ORDERS, []),
    active: null, qty: 1
  };
  function load(k, fallback) { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage disabled */ } }
  let toastTimer;
  const toast = msg => {
    const el = $('#toast'); el.textContent = msg; el.classList.add('is-show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('is-show'), 2600);
  };

  /* Render product grid */
  const grid = $('#productGrid');
  function renderProducts() {
    const q = state.search.trim().toLowerCase();
    const items = PRODUCTS.filter(p =>
      (state.category === 'all' || p.cat === state.category) &&
      (!q || (p.name + ' ' + p.desc + ' ' + p.cat).toLowerCase().includes(q))
    );
    grid.innerHTML = items.map(p => `
      <article class="product" data-reveal>
        <div class="product__media"><img src="${img(p.image)}" alt="${p.name}" loading="lazy">${p.badge ? `<span class="product__badge">${p.badge}</span>` : ''}</div>
        <div class="product__body">
          <div class="product__top"><span class="product__cat">${p.cat}</span><span class="product__price">${money(p.price)}</span></div>
          <h3>${p.name}</h3><p class="product__desc">${p.desc}</p>
          <button class="product__add" data-add="${p.id}">Customize & Add</button>
        </div>
      </article>`).join('');
    $('#emptyState').hidden = items.length > 0;
    revealObserved();
  }
  $('#countAll').textContent = `(${PRODUCTS.length})`;

  /* Scroll reveal */
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let io;
  if (!reduceMotion && 'IntersectionObserver' in window) {
    io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.style.opacity = 1; e.target.style.transform = 'none'; io.unobserve(e.target); }
    }), { threshold: 0.08 });
  }
  function revealObserved() {
    $$('[data-reveal]', grid).forEach(el => {
      if (reduceMotion || !io || el.getBoundingClientRect().top <= window.innerHeight) {
        el.style.opacity = 1; el.style.transform = 'none';
      } else {
        el.style.opacity = 1; el.style.transform = 'translateY(14px)';
        el.style.transition = 'opacity .5s ease, transform .5s ease'; io.observe(el);
      }
    });
  }
  renderProducts();

  /* Tabs + search */
  $('#categoryTabs').addEventListener('click', e => {
    const btn = e.target.closest('.tab'); if (!btn) return;
    state.category = btn.dataset.category;
    $$('.tab').forEach(t => { const on = t === btn; t.classList.toggle('is-active', on); t.setAttribute('aria-selected', String(on)); });
    renderProducts();
  });
  $('#menuSearch').addEventListener('input', e => { state.search = e.target.value; renderProducts(); });

  /* Product modal */
  function openOverlay(id) { const el = $('#' + id); el.hidden = false; document.body.style.overflow = 'hidden'; }
  function closeOverlay(id) { const el = $('#' + id); el.hidden = true; if (!$$('.overlay:not([hidden])').length) document.body.style.overflow = ''; }
  $$('[data-close]').forEach(b => b.addEventListener('click', () => closeOverlay(b.dataset.close)));
  $$('.overlay').forEach(o => o.addEventListener('click', e => { if (e.target === o) closeOverlay(o.id); }));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { const open = $$('.overlay:not([hidden])').pop(); if (open) closeOverlay(open.id); } });

  function customizationPrice() {
    const p = state.active; if (!p) return 0;
    const size = Number($('#sizeChoices input:checked').value);
    const milk = Number($('#milkChoices input:checked').value);
    const extras = $$('#extraChoices input:checked').reduce((s, i) => s + Number(i.value), 0);
    return (p.price + size + milk + extras) * state.qty;
  }
  function updateModalPrice() { $('#modalPrice').textContent = money(customizationPrice()); }

  function openProduct(id) {
    const p = PRODUCTS.find(x => x.id === id); if (!p) return;
    state.active = p; state.qty = 1;
    $('#productImg').src = img(p.image); $('#productImg').alt = p.name;
    $('#productCategory').textContent = p.cat; $('#productTitle').textContent = p.name;
    $('#productDesc').textContent = p.desc; $('#productBase').textContent = 'From ' + money(p.price);
    const radio = (group, opts) => opts.map((o, i) => `<label class="choice"><input type="radio" name="${group}" value="${o[1]}" ${i === 0 ? 'checked' : ''}>${o[0]} ${o[1] ? '<small>+' + money(o[1]) + '</small>' : ''}</label>`).join('');
    $('#sizeChoices').innerHTML = radio('size', p.sizes);
    $('#milkChoices').innerHTML = radio('milk', p.milks);
    $('#extraChoices').innerHTML = p.extras.map(o => `<label class="check"><input type="checkbox" value="${o[1]}">${o[0]} ${o[1] ? '<small>+' + money(o[1]) + '</small>' : ''}</label>`).join('') || '<small>No extras available</small>';
    $('#productNote').value = ''; $('#modalQty').textContent = '1';
    updateModalPrice(); openOverlay('productModal');
  }
  grid.addEventListener('click', e => { const b = e.target.closest('[data-add]'); if (b) openProduct(b.dataset.add); });
  $('#productModal').addEventListener('change', updateModalPrice);
  $('#modalQtyMinus').addEventListener('click', () => { state.qty = Math.max(1, state.qty - 1); $('#modalQty').textContent = state.qty; updateModalPrice(); });
  $('#modalQtyPlus').addEventListener('click', () => { state.qty = Math.min(20, state.qty + 1); $('#modalQty').textContent = state.qty; updateModalPrice(); });

  $('#customizeForm').addEventListener('submit', e => {
    e.preventDefault();
    const p = state.active;
    const sizeLabel = $('#sizeChoices input:checked').nextSibling.textContent.trim();
    const milkLabel = $('#milkChoices input:checked').nextSibling.textContent.trim();
    const extras = $$('#extraChoices input:checked').map(i => i.parentElement.textContent.trim().replace(/\s*\+.*$/, ''));
    const unit = customizationPrice() / state.qty;
    const note = $('#productNote').value.trim();
    const key = [p.id, sizeLabel, milkLabel, extras.join('|'), note].join('::');
    const existing = state.cart.find(i => i.key === key);
    if (existing) existing.qty += state.qty;
    else state.cart.push({ key, id:p.id, name:p.name, image:p.image, unit, qty:state.qty, meta:[sizeLabel, milkLabel, ...extras, note].filter(Boolean).join(' · ') });
    closeOverlay('productModal'); renderCart();
    toast(`${p.name} added to cart`);
  });

  /* Cart */
  const TAX = 0.085;
  const DISCOUNTS = { VERDE10:0.10, MORNING15:0.15 };
  function totals() {
    const subtotal = state.cart.reduce((s, i) => s + i.unit * i.qty, 0);
    const discount = state.promo ? subtotal * DISCOUNTS[state.promo] : 0;
    const taxable = Math.max(0, subtotal - discount);
    const tax = taxable * TAX;
    return { subtotal, discount, tax, grand: taxable + tax };
  }
  function renderCart() {
    const count = state.cart.reduce((s, i) => s + i.qty, 0);
    $('#cartCount').textContent = count;
    $('#cartItems').innerHTML = state.cart.length ? state.cart.map((i, idx) => `
      <div class="cart-item">
        <img class="cart-item__img" src="${img(i.image)}" alt="">
        <div class="cart-item__info"><h3>${i.name}</h3><p class="cart-item__meta">${i.meta || 'Standard'}</p>
          <div class="cart-item__controls">
            <div class="cart-qty"><button data-qty="-1" data-idx="${idx}" aria-label="Decrease ${i.name}">−</button><span>${i.qty}</span><button data-qty="1" data-idx="${idx}" aria-label="Increase ${i.name}">+</button></div>
            <strong>${money(i.unit * i.qty)}</strong><button class="cart-item__remove" data-remove="${idx}">Remove</button>
          </div>
        </div>
      </div>`).join('') : '<p class="cart-empty">Your cart is empty. Add something lovely from the menu.</p>';
    const t = totals();
    $('#subtotal').textContent = money(t.subtotal);
    $('#discountRow').hidden = !state.promo;
    $('#discount').textContent = '−' + money(t.discount);
    $('#tax').textContent = money(t.tax);
    $('#grand').textContent = money(t.grand);
    $('#coTotal').textContent = money(t.grand);
    $('#checkoutBtn').disabled = state.cart.length === 0;
  }
  $('#cartBtn').addEventListener('click', () => { renderCart(); openOverlay('cartOverlay'); });
  $('#cartItems').addEventListener('click', e => {
    const q = e.target.closest('[data-qty]');
    if (q) {
      const i = state.cart[Number(q.dataset.idx)];
      i.qty += Number(q.dataset.qty);
      if (i.qty <= 0) state.cart.splice(Number(q.dataset.idx), 1);
      renderCart();
    }
    const r = e.target.closest('[data-remove]');
    if (r) { state.cart.splice(Number(r.dataset.remove), 1); renderCart(); }
  });
  $('#applyPromo').addEventListener('click', () => {
    const code = $('#promoCode').value.trim().toUpperCase();
    if (DISCOUNTS[code]) { state.promo = code; $('#promoMsg').textContent = `${code} applied — ${DISCOUNTS[code]*100}% off`; }
    else { state.promo = null; $('#promoMsg').textContent = 'Unknown code. Try VERDE10 or MORNING15.'; }
    renderCart();
  });

  /* Checkout simulation */
  $('#checkoutBtn').addEventListener('click', () => { if (!state.cart.length) return; closeOverlay('cartOverlay'); openOverlay('checkoutModal'); });
  $('#checkoutForm').addEventListener('submit', e => {
    e.preventDefault();
    const t = totals();
    const order = {
      id: 'VD-' + String(Math.floor(1000 + Math.random() * 9000)),
      name: $('#coName').value.trim(), time: $('#coTime').value, pay: $('#coPay').value,
      items: state.cart.map(i => ({ name:i.name, qty:i.qty, meta:i.meta, unit:i.unit })),
      total: t.grand, created: new Date().toLocaleString()
    };
    state.orders.unshift(order); save(STORE_ORDERS, state.orders.slice(0, 12));
    state.cart = []; state.promo = null; $('#promoCode').value = ''; $('#promoMsg').textContent = '';
    renderCart(); renderOrders();
    closeOverlay('checkoutModal');
    $('#confirmBody').innerHTML = `Order <strong>${order.id}</strong> for <strong>${order.name}</strong> · ${order.time}<br>${order.items.reduce((s,i)=>s+i.qty,0)} item(s) · ${money(order.total)} · ${order.pay}<br><small>Simulated only — no payment was taken.</small>`;
    openOverlay('confirmModal');
  });
  function renderOrders() {
    const sec = $('#orders'); sec.hidden = state.orders.length === 0;
    $('#ordersList').innerHTML = state.orders.map(o => `<div class="order-row"><div><strong>${o.id}</strong><small>${o.name} · ${o.created} · ${o.time}</small></div><div>${o.items.map(i=>`${i.qty}× ${i.name}`).join(', ')}</div><strong>${money(o.total)}</strong></div>`).join('');
  }
  renderCart(); renderOrders();
})();
