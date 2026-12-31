/* Verde Kitchen & Coffee — digital menu, ordering, tracking and kitchen desk */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (cents) => `$${(cents / 100).toFixed(2)}`;
  const taxOf = (subtotal) => Math.floor((subtotal * 85 + 500) / 1000);
  const CART_KEY = 'mb50-verde-premium-cart';

  const IMAGES = ['hero-espresso.jpg', 'espresso-bar.jpg', 'coffee-flatlay.jpg', 'catering.jpg',
    'iced-latte.jpg', 'event-hall.jpg', 'coffee-cup.jpg', 'coffee-roast.jpg', 'pour-over.jpg',
    'cafe-interior.jpg', 'coffee-beans.jpg', 'workshop.jpg', 'brunch-table.jpg', 'cafe-bar.jpg',
    'pastry.jpg', 'latte-art.jpg'];
  const STATUSES = ['new', 'preparing', 'ready', 'completed', 'cancelled'];
  const STATUS_LABELS = {
    new: 'New', preparing: 'Preparing', ready: 'Ready',
    completed: 'Completed', cancelled: 'Cancelled',
  };

  const state = {
    csrf: '', user: null,
    categories: [], products: [], adminProducts: [], orders: [],
    activeCategory: 'all', search: '', cart: [],
    modal: { product: null, qty: 1, optionIds: [] },
    wsTab: 'orders',
    editing: { product: null, category: null, group: null, option: null },
  };

  let toastTimer;
  function toast(message, isError = false) {
    const el = $('#liveToast');
    el.textContent = message;
    el.style.borderLeftColor = isError ? '#9C3B2E' : '#C15B3B';
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 4200);
  }

  function setStatus(el, message, kind = '') {
    if (!el) return;
    el.textContent = message || '';
    el.className = 'form-status' + (kind ? ` is-${kind}` : '');
  }

  function showFieldErrors(form, fields = {}) {
    if (!form) return;
    $$('[aria-invalid]', form).forEach((input) => input.removeAttribute('aria-invalid'));
    $$('.field-error', form).forEach((n) => n.remove());
    Object.entries(fields).forEach(([name, msg]) => {
      const input = form.elements[name];
      if (!input || !input.insertAdjacentElement) return;
      input.setAttribute('aria-invalid', 'true');
      const hint = document.createElement('span');
      hint.className = 'field-error';
      hint.textContent = msg;
      input.insertAdjacentElement('afterend', hint);
    });
  }

  async function api(path, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const headers = { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}) };
    if (state.csrf && !['GET', 'HEAD'].includes(method)) headers['X-CSRFToken'] = state.csrf;
    const res = await fetch(path, { credentials: 'same-origin', ...options, headers });
    let data = {};
    try { data = await res.json(); } catch { /* non-JSON response */ }
    if (data.csrf_token) state.csrf = data.csrf_token;
    if (!res.ok) {
      const err = new Error(data.message || `Request failed (${res.status})`);
      err.status = res.status;
      err.fields = data.fields || {};
      throw err;
    }
    return data;
  }

  function formPayload(form) {
    const data = {};
    for (const el of form.elements) {
      if (!el.name || el.disabled) continue;
      if (el.type === 'checkbox') data[el.name] = el.checked;
      else if (el.type === 'number') data[el.name] = el.value === '' ? null : Number(el.value);
      else data[el.name] = el.value;
    }
    return data;
  }

  const imageOptions = (selected) => IMAGES.map((i) => `<option value="${i}" ${i === selected ? 'selected' : ''}>${i}</option>`).join('');

  // ---------- Session ----------

  async function refreshSession() {
    try {
      const data = await api('/api/auth/session');
      state.user = data.user;
      if (data.csrf_token) state.csrf = data.csrf_token;
    } catch { state.user = null; }
    $('#deskTriggerText').textContent = state.user ? `${state.user.name} · Desk` : 'Kitchen desk';
  }

  // ---------- Public catalog ----------

  function renderFilters() {
    const host = $('#categoryFilters');
    const items = [{ id: 'all', name: 'All dishes' }, ...state.categories];
    host.innerHTML = items.map((c) => `<button class="filter-btn ${state.activeCategory === c.id ? 'is-active' : ''}"
      type="button" data-category="${esc(c.id)}" aria-pressed="${state.activeCategory === c.id}">${esc(c.name)}</button>`).join('');
  }

  function renderProducts() {
    const host = $('#productGrid');
    const q = state.search.trim().toLowerCase();
    const visible = state.products.filter((p) => (
      (state.activeCategory === 'all' || p.category_id === state.activeCategory) &&
      (!q || `${p.name} ${p.description} ${p.category || ''}`.toLowerCase().includes(q))
    ));
    $('#menuCount').textContent = `${visible.length} ${visible.length === 1 ? 'dish' : 'dishes'} available today`;
    if (!visible.length) {
      host.innerHTML = `<div class="empty-note"><span>No dishes matched your filter${q ? ` "${esc(state.search)}"` : ''}.</span>
        <button type="button" class="btn-outline" id="clearMenuFilters">Show all dishes</button></div>`;
      $('#clearMenuFilters')?.addEventListener('click', () => {
        state.activeCategory = 'all';
        state.search = '';
        if ($('#menuSearch')) $('#menuSearch').value = '';
        if ($('#menuSearchClear')) $('#menuSearchClear').hidden = true;
        renderFilters();
        renderProducts();
      });
      return;
    }
    host.innerHTML = visible.map((p) => {
      const hasGroups = p.modifier_groups.length > 0;
      return `<article class="product-card">
        <figure class="product-media">
          <img src="/media/${esc(p.image)}" alt="${esc(p.name)}" loading="lazy" width="600" height="400">
          <span class="product-tag ${p.is_available ? '' : 'unavailable-tag'}">${p.is_available ? esc(p.category || 'Menu') : 'Sold out'}</span>
        </figure>
        <div class="product-info">
          <div class="product-head"><h3 class="product-name">${esc(p.name)}</h3><span class="product-price">${money(p.price_cents)}</span></div>
          <p class="product-desc">${esc(p.description)}</p>
          <div class="product-actions">
            <button class="btn-outline" type="button" data-detail="${p.id}" ${p.is_available ? '' : 'disabled'}>${hasGroups ? 'Customise' : 'Details'}</button>
            ${hasGroups ? '' : `<button class="btn-solid" type="button" data-quick="${p.id}" ${p.is_available ? '' : 'disabled'}>Add to bag</button>`}
          </div>
        </div>
      </article>`;
    }).join('');
  }

  async function loadCatalog() {
    const host = $('#productGrid');
    host.innerHTML = '<div class="state-panel" role="status"><span class="loader" aria-hidden="true"></span> Loading the menu…</div>';
    try {
      const data = await api('/api/catalog');
      state.categories = data.categories;
      state.products = data.products;
      if (state.activeCategory !== 'all' && !state.categories.some((c) => c.id === state.activeCategory)) state.activeCategory = 'all';
      renderFilters();
      renderProducts();
    } catch (err) {
      host.innerHTML = `<div class="state-panel" role="status"><span>${esc(err.message)}</span><button class="btn-outline" type="button" id="retryCatalog">Retry</button></div>`;
      $('#retryCatalog')?.addEventListener('click', loadCatalog);
    }
  }

  $('#categoryFilters').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-category]');
    if (!btn) return;
    state.activeCategory = btn.dataset.category === 'all' ? 'all' : Number(btn.dataset.category);
    renderFilters();
    renderProducts();
  });

  $('#menuSearch')?.addEventListener('input', (e) => {
    state.search = e.target.value;
    const clearBtn = $('#menuSearchClear');
    if (clearBtn) clearBtn.hidden = !state.search.trim();
    renderProducts();
  });
  $('#menuSearchClear')?.addEventListener('click', () => {
    state.search = '';
    const input = $('#menuSearch');
    if (input) { input.value = ''; input.focus(); }
    if ($('#menuSearchClear')) $('#menuSearchClear').hidden = true;
    renderProducts();
  });

  // ---------- Product detail modal ----------

  const productDialog = $('#productDialog');
  function modalUnitPrice() {
    const p = state.modal.product;
    if (!p) return 0;
    const options = p.modifier_groups.flatMap((g) => g.options.filter((o) => state.modal.optionIds.includes(o.id)));
    return p.price_cents + options.reduce((sum, o) => sum + o.price_cents, 0);
  }

  function updateModalPrice() {
    const total = modalUnitPrice() * state.modal.qty;
    const priceEl = $('#modalTotalPrice');
    if (priceEl) priceEl.textContent = money(total);
  }

  function openProductDialog(productId) {
    const product = state.products.find((p) => p.id === productId);
    if (!product || !product.is_available) return;
    state.modal = { product, qty: 1, optionIds: [] };
    const groupsHtml = product.modifier_groups.map((g) => {
      const inputType = g.max_select === 1 ? 'radio' : 'checkbox';
      const rule = g.required ? (g.max_select === 1 ? 'Required · choose 1' : `Required · up to ${g.max_select}`)
        : (g.max_select === 1 ? 'Optional · choose 1' : `Optional · up to ${g.max_select}`);
      const optionsHtml = g.options.map((o) => `<label class="option-row">
        <input type="${inputType}" name="mod-group-${g.id}" value="${o.id}" data-group-id="${g.id}">
        <span class="option-label">${esc(o.name)}</span>
        <span class="option-price">${o.price_cents ? '+' + money(o.price_cents) : 'Included'}</span>
      </label>`).join('');
      return `<fieldset class="modifier-group" style="border:0;padding:14px 0 0;margin:0;min-width:0">
        <div class="modifier-head"><strong>${esc(g.name)}</strong><span>${rule}</span></div>
        <div class="modifier-options">${optionsHtml}</div>
      </fieldset>`;
    }).join('');

    $('#productDialogBody').innerHTML = `
      <figure class="product-dialog-media"><img src="/media/${esc(product.image)}" alt="${esc(product.name)}" width="600" height="500"></figure>
      <div class="product-dialog-info">
        <p class="eyebrow">${esc(product.category || 'Menu')}</p>
        <h2 id="productDialogTitle">${esc(product.name)}</h2>
        <p>${esc(product.description)}</p>
        ${groupsHtml || '<p class="empty-note">No customisation needed for this dish.</p>'}
        <div class="qty-row">
          <strong style="font-size:13px">Quantity</strong>
          <div class="qty-controls">
            <button type="button" id="modalQtyMinus" aria-label="Decrease quantity">−</button>
            <span id="modalQtyValue">1</span>
            <button type="button" id="modalQtyPlus" aria-label="Increase quantity">+</button>
          </div>
        </div>
        <p class="form-status" id="modalError" role="alert"></p>
        <div class="modal-add-row">
          <strong id="modalTotalPrice" style="font-size:18px;color:var(--forest)">${money(product.price_cents)}</strong>
          <button class="btn-solid" type="button" id="modalAddBtn">Add to bag</button>
        </div>
      </div>`;
    productDialog.showModal();
  }

  $('#productDialogBody').addEventListener('change', (e) => {
    const input = e.target;
    if (!input.matches('input[data-group-id]')) return;
    const group = state.modal.product.modifier_groups.find((g) => g.id === Number(input.dataset.groupId));
    const val = Number(input.value);
    if (input.type === 'radio') {
      state.modal.optionIds = state.modal.optionIds.filter((id) => !group.options.some((o) => o.id === id));
      if (input.checked) state.modal.optionIds.push(val);
    } else if (input.checked) {
      const chosen = group.options.filter((o) => state.modal.optionIds.includes(o.id));
      if (chosen.length >= group.max_select) {
        input.checked = false;
        setStatus($('#modalError'), `Choose at most ${group.max_select} option(s) for ${group.name}.`, 'error');
        return;
      }
      state.modal.optionIds.push(val);
    } else {
      state.modal.optionIds = state.modal.optionIds.filter((id) => id !== val);
    }
    setStatus($('#modalError'), '');
    updateModalPrice();
  });

  $('#productDialogBody').addEventListener('click', (e) => {
    if (e.target.closest('#modalQtyMinus')) {
      state.modal.qty = Math.max(1, state.modal.qty - 1);
      $('#modalQtyValue').textContent = String(state.modal.qty);
      updateModalPrice();
    } else if (e.target.closest('#modalQtyPlus')) {
      state.modal.qty = Math.min(50, state.modal.qty + 1);
      $('#modalQtyValue').textContent = String(state.modal.qty);
      updateModalPrice();
    } else if (e.target.closest('#modalAddBtn')) {
      const product = state.modal.product;
      for (const group of product.modifier_groups) {
        const chosen = group.options.filter((o) => state.modal.optionIds.includes(o.id));
        if (group.required && !chosen.length) {
          setStatus($('#modalError'), `Please choose an option for ${group.name}.`, 'error');
          return;
        }
      }
      const chosen = product.modifier_groups.flatMap((g) => g.options.filter((o) => state.modal.optionIds.includes(o.id)));
      addToCart({
        product_id: product.id, name: product.name, image: product.image,
        price_cents: product.price_cents, unit_price_cents: modalUnitPrice(),
        quantity: state.modal.qty,
        modifier_option_ids: chosen.map((o) => o.id),
        modifier_names: chosen.map((o) => o.name),
      });
      productDialog.close();
      openCart();
      toast(`${product.name} added to your bag.`);
    }
  });

  $('#productGrid').addEventListener('click', (e) => {
    const detail = e.target.closest('[data-detail]');
    if (detail) { openProductDialog(Number(detail.dataset.detail)); return; }
    const quick = e.target.closest('[data-quick]');
    if (quick) {
      const product = state.products.find((p) => p.id === Number(quick.dataset.quick));
      if (product && product.is_available) {
        addToCart({
          product_id: product.id, name: product.name, image: product.image,
          price_cents: product.price_cents, unit_price_cents: product.price_cents,
          quantity: 1, modifier_option_ids: [], modifier_names: [],
        });
        openCart();
        toast(`${product.name} added to your bag.`);
      }
    }
  });

  // ---------- Cart drawer ----------

  function loadCart() {
    try {
      const saved = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
      if (Array.isArray(saved)) state.cart = saved.filter((c) => c && Number.isInteger(c.product_id) && c.quantity > 0);
    } catch { state.cart = []; }
  }
  function saveCart() {
    try { localStorage.setItem(CART_KEY, JSON.stringify(state.cart)); } catch { /* storage unavailable */ }
  }
  function addToCart(entry) {
    const key = `${entry.product_id}:${[...entry.modifier_option_ids].sort((a, b) => a - b).join(',')}`;
    const existing = state.cart.find((c) => c.key === key);
    if (existing) existing.quantity = Math.min(50, existing.quantity + entry.quantity);
    else state.cart.push({ ...entry, key });
    saveCart();
    renderCart();
  }

  function cartTotals() {
    const subtotal = state.cart.reduce((sum, c) => sum + c.unit_price_cents * c.quantity, 0);
    const tax = taxOf(subtotal);
    return { subtotal, tax, total: subtotal + tax };
  }

  function renderCart() {
    const count = state.cart.reduce((sum, c) => sum + c.quantity, 0);
    $('#cartCount').textContent = String(count);
    const host = $('#cartItems');
    if (!state.cart.length) {
      host.innerHTML = '<p class="empty-note">Your bag is empty. Pick something from the menu to get started.</p>';
    } else {
      host.innerHTML = state.cart.map((c) => `<article class="cart-line">
        <div class="cart-line-head"><span>${esc(c.name)}</span><span>${money(c.unit_price_cents * c.quantity)}</span></div>
        ${c.modifier_names.length ? `<p class="cart-line-mods">${esc(c.modifier_names.join(' · '))}</p>` : ''}
        <div class="cart-line-actions">
          <div class="qty-controls">
            <button type="button" data-cart-qty="${esc(c.key)}" data-delta="-1" aria-label="Decrease ${esc(c.name)} quantity">−</button>
            <span>${c.quantity}</span>
            <button type="button" data-cart-qty="${esc(c.key)}" data-delta="1" aria-label="Increase ${esc(c.name)} quantity">+</button>
          </div>
          <button class="remove-btn" type="button" data-cart-remove="${esc(c.key)}">Remove</button>
        </div>
      </article>`).join('');
    }
    const totals = cartTotals();
    $('#cartSubtotal').textContent = money(totals.subtotal);
    $('#cartTax').textContent = money(totals.tax);
    $('#cartTotal').textContent = money(totals.total);
    $('#checkoutTrigger').disabled = !state.cart.length;
    $('#clearCartBtn').hidden = !state.cart.length;
  }

  function openCart() {
    $('#cartBackdrop').hidden = false;
    const drawer = $('#cartDrawer');
    drawer.hidden = false;
    drawer.setAttribute('aria-hidden', 'false');
    $('#cartTrigger').setAttribute('aria-expanded', 'true');
    $('#cartClose').focus();
  }
  function closeCart() {
    $('#cartBackdrop').hidden = true;
    const drawer = $('#cartDrawer');
    drawer.hidden = true;
    drawer.setAttribute('aria-hidden', 'true');
    $('#cartTrigger').setAttribute('aria-expanded', 'false');
  }
  $('#cartTrigger').addEventListener('click', () => (openCart()));
  $('#cartClose').addEventListener('click', closeCart);
  $('#cartBackdrop').addEventListener('click', closeCart);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#cartDrawer').hidden) closeCart();
  });
  $('#cartItems').addEventListener('click', (e) => {
    const qty = e.target.closest('[data-cart-qty]');
    const remove = e.target.closest('[data-cart-remove]');
    if (qty) {
      const line = state.cart.find((c) => c.key === qty.dataset.cartQty);
      if (line) {
        line.quantity += Number(qty.dataset.delta);
        if (line.quantity <= 0) state.cart = state.cart.filter((c) => c !== line);
        else line.quantity = Math.min(50, line.quantity);
        saveCart(); renderCart();
      }
    } else if (remove) {
      state.cart = state.cart.filter((c) => c.key !== remove.dataset.cartRemove);
      saveCart(); renderCart();
    }
  });
  $('#clearCartBtn').addEventListener('click', () => {
    state.cart = []; saveCart(); renderCart(); toast('Bag cleared.');
  });

  // ---------- Checkout ----------

  const checkoutDialog = $('#checkoutDialog');
  function renderCheckoutForm() {
    const totals = cartTotals();
    $('#checkoutBody').innerHTML = `
      <p class="eyebrow">ORDER AHEAD · NO PAYMENT TAKEN</p>
      <h2 id="checkoutTitle">Checkout</h2>
      <div class="order-summary">
        ${state.cart.map((c) => `<div class="summary-line"><span>${c.quantity} × ${esc(c.name)}${c.modifier_names.length ? ' <small>(' + esc(c.modifier_names.join(', ')) + ')</small>' : ''}</span><span>${money(c.unit_price_cents * c.quantity)}</span></div>`).join('')}
        <div class="summary-line"><span>Subtotal</span><span>${money(totals.subtotal)}</span></div>
        <div class="summary-line"><span>Tax (8.5%)</span><span>${money(totals.tax)}</span></div>
        <div class="summary-line grand"><span>Total</span><span>${money(totals.total)}</span></div>
      </div>
      <form id="checkoutForm" class="editorial-form" style="margin-top:18px" novalidate>
        <div class="form-row two">
          <label class="field">Your name <input name="customer_name" type="text" autocomplete="name" required minlength="2" maxlength="120" placeholder="Maya Chen"></label>
          <label class="field">Email <input name="customer_email" type="email" autocomplete="email" required maxlength="255" placeholder="maya@example.com"></label>
        </div>
        <label class="field">Notes <span class="optional" style="font-weight:400;color:var(--muted)">(optional)</span>
          <textarea name="notes" rows="3" maxlength="1000" placeholder="Pickup notes, allergies, extra hot…"></textarea></label>
        <p class="form-status" id="checkoutStatus" role="alert"></p>
        <button class="btn-solid full" type="submit" id="checkoutSubmit">Place order · ${money(totals.total)}</button>
      </form>`;
    $('#checkoutForm').addEventListener('submit', submitCheckout);
  }

  async function submitCheckout(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const btn = $('#checkoutSubmit');
    showFieldErrors(form);
    setStatus($('#checkoutStatus'), '');
    btn.disabled = true;
    btn.textContent = 'Placing order…';
    try {
      const data = await api('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          ...formPayload(form),
          items: state.cart.map((c) => ({
            product_id: c.product_id, quantity: c.quantity, modifier_option_ids: c.modifier_option_ids,
          })),
        }),
      });
      state.cart = [];
      saveCart();
      renderCart();
      renderCheckoutConfirmation(data.order);
      toast('Order placed and saved.');
    } catch (err) {
      showFieldErrors(form, err.fields);
      setStatus($('#checkoutStatus'), err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  }

  function renderCheckoutConfirmation(order) {
    $('#checkoutBody').innerHTML = `
      <p class="eyebrow">ORDER CONFIRMED</p>
      <h2 id="checkoutTitle">Your order is in.</h2>
      <div class="confirm-box">
        <p style="margin:0 0 10px;font-size:13px;color:var(--muted)">Keep this code to follow your order in the kitchen:</p>
        <span class="code-chip">${esc(order.code)}</span>
        <p style="margin:12px 0 0;font-size:13px">${esc(order.customer_name)} · ${money(order.total_cents)} total (incl. ${money(order.tax_cents)} tax)</p>
      </div>
      <div class="confirm-actions">
        <button class="btn-solid" type="button" data-track-code="${esc(order.code)}">Track this order</button>
        <button class="btn-outline" type="button" id="continueBrowsing">Continue browsing</button>
      </div>`;
    $('[data-track-code]', $('#checkoutBody')).addEventListener('click', () => {
      const code = order.code;
      checkoutDialog.close();
      $('#trackForm').elements.code.value = code;
      $('#track').scrollIntoView({ behavior: 'smooth', block: 'start' });
      trackOrder(code);
    });
    $('#continueBrowsing').addEventListener('click', () => checkoutDialog.close());
  }

  $('#checkoutTrigger').addEventListener('click', () => {
    if (!state.cart.length) return;
    closeCart();
    renderCheckoutForm();
    checkoutDialog.showModal();
  });

  // ---------- Order tracking ----------

  function renderOrderDetails(order) {
    const status = order.status;
    const timeline = (order.timeline || []).map((step) => `<li class="timeline-step ${step.done ? 'is-done' : ''} ${step.current ? 'is-current' : ''}">
      <span class="dot" aria-hidden="true"></span><span>${esc(step.label)}</span></li>`).join('');
    const lines = order.items.map((item) => `<div class="summary-line">
      <span>${item.quantity} × ${esc(item.product_name)}${item.modifiers.length ? ' <small>(' + esc(item.modifiers.map((m) => m.name).join(', ')) + ')</small>' : ''}</span>
      <span>${money(item.line_total_cents ?? item.unit_price_cents * item.quantity)}</span></div>`).join('');
    $('#trackResult').innerHTML = `
      <div class="track-head-row">
        <span class="code-chip">${esc(order.code)}</span>
        <span class="status-pill ${status === 'cancelled' ? 'is-cancelled' : ''}">${esc(order.status_label || STATUS_LABELS[status] || status)}</span>
      </div>
      <p class="summary-meta">${esc(order.customer_name)} · ${esc(order.created_at.slice(0, 16).replace('T', ' '))} UTC${order.notes ? ' · ' + esc(order.notes) : ''}</p>
      ${status === 'cancelled' ? '' : `<ol class="timeline">${timeline}</ol>`}
      <div class="order-summary">
        ${lines}
        <div class="summary-line"><span>Subtotal</span><span>${money(order.subtotal_cents)}</span></div>
        <div class="summary-line"><span>Tax (8.5%)</span><span>${money(order.tax_cents)}</span></div>
        <div class="summary-line grand"><span>Total</span><span>${money(order.total_cents)}</span></div>
      </div>`;
  }

  async function trackOrder(code) {
    const statusEl = $('#trackStatus');
    const clean = (code || '').trim().toUpperCase();
    setStatus(statusEl, '');
    if (!clean) {
      setStatus(statusEl, 'Enter a tracking code such as VER-1001.', 'error');
      showFieldErrors($('#trackForm'), { code: 'Tracking code is required.' });
      return;
    }
    showFieldErrors($('#trackForm'));
    const btn = $('#trackSubmit');
    btn.disabled = true;
    $('#trackResult').innerHTML = '<div class="state-panel" role="status"><span class="loader" aria-hidden="true"></span> Looking up order…</div>';
    try {
      const data = await api(`/api/orders/${encodeURIComponent(clean)}`);
      renderOrderDetails(data.order);
      setStatus(statusEl, `Order ${data.order.code} found.`, 'success');
    } catch (err) {
      $('#trackResult').innerHTML = `<p class="empty-note">${esc(err.message)}</p>`;
      setStatus(statusEl, err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  }

  $('#trackForm').addEventListener('submit', (e) => {
    e.preventDefault();
    trackOrder(e.currentTarget.elements.code.value);
  });

  // ---------- Auth ----------

  const authDialog = $('#authDialog');
  function setAuthMode(mode) {
    $('#authForm').dataset.mode = mode;
    $$('[data-auth-tab]').forEach((tab) => {
      const active = tab.dataset.authTab === mode;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
    });
    $('#authNameField').hidden = mode !== 'register';
    $('#authSubmit').textContent = mode === 'register' ? 'Create account' : 'Sign in';
    $('#authForm').elements.password.autocomplete = mode === 'register' ? 'new-password' : 'current-password';
    setStatus($('#authStatus'), '');
    showFieldErrors($('#authForm'));
  }
  $$('[data-auth-tab]').forEach((tab) => tab.addEventListener('click', () => setAuthMode(tab.dataset.authTab)));

  $('#authForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const btn = $('#authSubmit');
    showFieldErrors(form);
    setStatus($('#authStatus'), '');
    btn.disabled = true;
    btn.textContent = 'Signing in…';
    try {
      const data = await api(`/api/auth/${form.dataset.mode || 'login'}`, {
        method: 'POST', body: JSON.stringify(formPayload(form)),
      });
      state.user = data.user;
      state.csrf = data.csrf_token || state.csrf;
      form.reset();
      $('#deskTriggerText').textContent = `${state.user.name} · Desk`;
      authDialog.close();
      if (state.user.role === 'admin' || state.user.role === 'staff') openWorkspace(true);
      else toast('Signed in as a customer. Staff or admin credentials unlock the kitchen desk.', true);
    } catch (err) {
      showFieldErrors(form, err.fields);
      setStatus($('#authStatus'), err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = (form.dataset.mode || 'login') === 'register' ? 'Create account' : 'Sign in';
    }
  });
  $('#logoutBtn').addEventListener('click', async () => {
    try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
    state.user = null;
    $('#workspace').hidden = true;
    $('#deskTriggerText').textContent = 'Kitchen desk';
    try { state.csrf = (await api('/api/csrf')).csrf_token; } catch { /* ignore */ }
    toast('Signed out.');
  });

  $('#deskTrigger').addEventListener('click', () => {
    if (!state.user) { setAuthMode('login'); authDialog.showModal(); return; }
    openWorkspace(true);
  });

  // ---------- Admin workspace ----------

  const isAdmin = () => state.user && state.user.role === 'admin';
  const wsStatus = $('#workspaceStatus');

  function openWorkspace(scroll = false) {
    if (!state.user || state.user.role === 'customer') {
      setAuthMode('login');
      authDialog.showModal();
      return;
    }
    $('#workspace').hidden = false;
    $('#workspaceUserLabel').textContent = `${state.user.name} · ${state.user.role}`;
    if (!isAdmin()) state.wsTab = 'orders';
    $$('#workspaceTabs [data-ws-tab]').forEach((tab) => {
      tab.hidden = !isAdmin() && tab.dataset.wsTab !== 'orders';
    });
    setWsTab(state.wsTab);
    if (scroll) $('#workspace').scrollIntoView({ behavior: 'smooth', block: 'start' });
    loadAdminOrders();
    if (isAdmin()) loadAdminCatalog();
  }

  function setWsTab(tab) {
    state.wsTab = tab;
    state.editing = { product: null, category: null, group: null, option: null };
    $$('#workspaceTabs [data-ws-tab]').forEach((t) => {
      const active = t.dataset.wsTab === tab;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    });
    setStatus(wsStatus, '');
    renderWorkspacePane();
  }
  $$('#workspaceTabs [data-ws-tab]').forEach((tab) => tab.addEventListener('click', () => setWsTab(tab.dataset.wsTab)));

  async function loadAdminOrders() {
    try {
      const data = await api('/api/admin/orders');
      state.orders = data.items;
      $('#orderBadge').textContent = String(state.orders.filter((o) => o.status === 'new').length);
      if (state.wsTab === 'orders') renderOrdersBoard();
    } catch (err) { setStatus(wsStatus, err.message, 'error'); }
  }

  async function loadAdminCatalog() {
    try {
      const data = await api('/api/admin/catalog');
      state.adminProducts = data.products;
      state.categories = data.categories;
      if (state.wsTab !== 'orders') renderWorkspacePane();
    } catch (err) { setStatus(wsStatus, err.message, 'error'); }
  }

  function renderOrdersBoard() {
    const pane = $('#workspacePane');
    const exportBar = '<div style="display:flex;justify-content:flex-end;margin-bottom:12px"><a class="btn-outline" href="/api/admin/orders/export.csv">Export Orders CSV ↗</a></div>';
    if (!state.orders.length) {
      pane.innerHTML = exportBar + '<p class="empty-note">No orders yet. New checkout orders appear here immediately.</p>';
      return;
    }
    pane.innerHTML = `${exportBar}<div class="orders-board">${STATUSES.map((status) => {
      const items = state.orders.filter((o) => o.status === status);
      return `<section class="order-column" aria-label="${STATUS_LABELS[status]} orders">
        <div class="column-head">${STATUS_LABELS[status]}<span>${items.length}</span></div>
        ${items.length ? items.map((o) => `<article class="order-ticket">
          <div class="ticket-head"><span class="code-chip">${esc(o.code)}</span><strong>${money(o.total_cents)}</strong></div>
          <p class="ticket-meta">${esc(o.customer_name)} · ${esc(o.customer_email)}<br>${esc(o.created_at.slice(0, 16).replace('T', ' '))} UTC</p>
          <ul class="ticket-lines">${o.items.map((i) => `<li>${i.quantity} × ${esc(i.product_name)}${i.modifiers.length ? ' (' + esc(i.modifiers.map((m) => m.name).join(', ')) + ')' : ''}</li>`).join('')}</ul>
          ${o.notes ? `<p class="ticket-meta">Note: ${esc(o.notes)}</p>` : ''}
          <label class="field" style="margin-top:10px">Status
            <select class="status-select" data-order-id="${o.id}" aria-label="Status for ${esc(o.code)}">
              ${STATUSES.map((s) => `<option value="${s}" ${s === o.status ? 'selected' : ''}>${STATUS_LABELS[s]}</option>`).join('')}
            </select>
          </label>
        </article>`).join('') : '<p class="empty-note" style="border:0;padding:14px">No orders.</p>'}
      </section>`;
    }).join('')}</div>`;
    $$('.status-select', pane).forEach((sel) => sel.addEventListener('change', async () => {
      try {
        await api(`/api/admin/orders/${sel.dataset.orderId}`, { method: 'PATCH', body: JSON.stringify({ status: sel.value }) });
        setStatus(wsStatus, `${sel.selectedOptions[0].textContent} status saved.`, 'success');
        await loadAdminOrders();
      } catch (err) { setStatus(wsStatus, err.message, 'error'); }
    }));
  }

  function renderWorkspacePane() {
    if (!state.user || state.wsTab === 'orders' || !isAdmin()) { renderOrdersBoard(); return; }
    if (state.wsTab === 'products') renderProductsEditor();
    else if (state.wsTab === 'categories') renderCategoriesEditor();
    else if (state.wsTab === 'modifiers') renderModifiersEditor();
  }

  // ---------- Products editor ----------

  function renderProductsEditor() {
    const e = state.editing.product || {};
    const catOptions = state.categories.map((c) => `<option value="${c.id}" ${Number(e.category_id) === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
    $('#workspacePane').innerHTML = `<div class="editor-layout">
      <form id="productForm" class="editor-form" novalidate>
        <h3>${state.editing.product ? 'Edit dish' : 'Add a dish'}</h3>
        <label class="field">Category <select name="category_id">${catOptions}</select></label>
        <label class="field">Name <input name="name" value="${esc(e.name || '')}" required minlength="2" maxlength="120"></label>
        <label class="field">Description <textarea name="description" rows="3" required minlength="5" maxlength="600">${esc(e.description || '')}</textarea></label>
        <label class="field">Price (dollars) <input name="price" type="number" step="0.01" min="0.01" max="1000" value="${e.price_cents ? (e.price_cents / 100).toFixed(2) : '5.50'}" required></label>
        <label class="field">Photograph <select name="image">${imageOptions(e.image || 'coffee-cup.jpg')}</select></label>
        <label class="field">Sort order <input name="sort_order" type="number" min="0" max="999" value="${e.sort_order ?? 0}"></label>
        <label class="field-check"><input type="checkbox" name="is_available" ${e.is_available !== false ? 'checked' : ''}> Available on the menu</label>
        <p class="form-status" id="editorStatus" role="alert"></p>
        <div class="editor-actions">
          <button class="btn-solid" type="submit">${state.editing.product ? 'Save changes' : 'Create dish'}</button>
          ${state.editing.product ? '<button class="btn-outline" type="button" id="cancelEdit">Cancel</button>' : ''}
        </div>
      </form>
      <div class="records-list">
        <h3>Menu products (${state.adminProducts.length})</h3>
        ${state.adminProducts.length ? state.adminProducts.map((p) => `<article class="record-card">
          <h4>${esc(p.name)} <span style="font-family:var(--sans);font-size:12px;color:var(--terracotta)">${money(p.price_cents)}</span></h4>
          <p>${esc(p.description)}</p>
          <p>${esc(p.category || '')} · ${esc(p.image)}${p.is_available ? '' : ' · <strong>Sold out</strong>'} · ${p.modifier_groups.length} modifier group(s)</p>
          <div class="record-actions">
            <button class="mini-btn" type="button" data-edit-product="${p.id}">Edit</button>
            <button class="mini-btn is-danger" type="button" data-del-product="${p.id}">Delete</button>
          </div>
        </article>`).join('') : '<p class="empty-note">No products yet.</p>'}
      </div>
    </div>`;
    $('#cancelEdit')?.addEventListener('click', () => { state.editing.product = null; renderProductsEditor(); });
    $('#productForm').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const form = ev.currentTarget;
      showFieldErrors(form);
      setStatus($('#editorStatus'), '');
      const payload = formPayload(form);
      payload.price_cents = Math.round(Number(payload.price) * 100);
      payload.sort_order = Number(payload.sort_order || 0);
      delete payload.price;
      try {
        const id = state.editing.product?.id;
        await api(`/api/admin/products${id ? '/' + id : ''}`, { method: id ? 'PUT' : 'POST', body: JSON.stringify(payload) });
        setStatus(wsStatus, 'Product saved to SQLite.', 'success');
        state.editing.product = null;
        await Promise.all([loadCatalog(), loadAdminCatalog()]);
        renderProductsEditor();
      } catch (err) {
        showFieldErrors(form, err.fields);
        setStatus($('#editorStatus'), err.message, 'error');
      }
    });
    $$('[data-edit-product]').forEach((btn) => btn.addEventListener('click', () => {
      state.editing.product = state.adminProducts.find((p) => p.id === Number(btn.dataset.editProduct));
      renderProductsEditor();
      $('#productForm').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }));
    $$('[data-del-product]').forEach((btn) => btn.addEventListener('click', async () => {
      if (!confirm('Delete this dish and its modifier groups? Past orders keep their item history.')) return;
      try {
        await api(`/api/admin/products/${btn.dataset.delProduct}`, { method: 'DELETE' });
        setStatus(wsStatus, 'Product deleted.', 'success');
        state.editing.product = null;
        await Promise.all([loadCatalog(), loadAdminCatalog()]);
        renderProductsEditor();
      } catch (err) { setStatus(wsStatus, err.message, 'error'); }
    }));
  }

  // ---------- Categories editor ----------

  function renderCategoriesEditor() {
    const e = state.editing.category || {};
    $('#workspacePane').innerHTML = `<div class="editor-layout">
      <form id="categoryForm" class="editor-form" novalidate>
        <h3>${state.editing.category ? 'Edit category' : 'Add a category'}</h3>
        <label class="field">Name <input name="name" value="${esc(e.name || '')}" required minlength="2" maxlength="80"></label>
        <label class="field">Description <textarea name="description" rows="3" maxlength="300">${esc(e.description || '')}</textarea></label>
        <label class="field">Sort order <input name="sort_order" type="number" min="0" max="999" value="${e.sort_order ?? 0}"></label>
        <p class="form-status" id="editorStatus" role="alert"></p>
        <div class="editor-actions">
          <button class="btn-solid" type="submit">${state.editing.category ? 'Save changes' : 'Create category'}</button>
          ${state.editing.category ? '<button class="btn-outline" type="button" id="cancelEdit">Cancel</button>' : ''}
        </div>
      </form>
      <div class="records-list">
        <h3>Categories (${state.categories.length})</h3>
        ${state.categories.length ? state.categories.map((c) => `<article class="record-card">
          <h4>${esc(c.name)}</h4>
          <p>${esc(c.description || '')}</p>
          <p>Sort order: ${c.sort_order}</p>
          <div class="record-actions">
            <button class="mini-btn" type="button" data-edit-category="${c.id}">Edit</button>
            <button class="mini-btn is-danger" type="button" data-del-category="${c.id}">Delete</button>
          </div>
        </article>`).join('') : '<p class="empty-note">No categories yet.</p>'}
      </div>
    </div>`;
    $('#cancelEdit')?.addEventListener('click', () => { state.editing.category = null; renderCategoriesEditor(); });
    $('#categoryForm').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const form = ev.currentTarget;
      showFieldErrors(form);
      setStatus($('#editorStatus'), '');
      try {
        const id = state.editing.category?.id;
        await api(`/api/admin/categories${id ? '/' + id : ''}`, { method: id ? 'PUT' : 'POST', body: JSON.stringify(formPayload(form)) });
        setStatus(wsStatus, 'Category saved to SQLite.', 'success');
        state.editing.category = null;
        await Promise.all([loadCatalog(), loadAdminCatalog()]);
        renderCategoriesEditor();
      } catch (err) {
        showFieldErrors(form, err.fields);
        setStatus($('#editorStatus'), err.message, 'error');
      }
    });
    $$('[data-edit-category]').forEach((btn) => btn.addEventListener('click', () => {
      state.editing.category = state.categories.find((c) => c.id === Number(btn.dataset.editCategory));
      renderCategoriesEditor();
      $('#categoryForm').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }));
    $$('[data-del-category]').forEach((btn) => btn.addEventListener('click', async () => {
      if (!confirm('Delete this category? It must have no products.')) return;
      try {
        await api(`/api/admin/categories/${btn.dataset.delCategory}`, { method: 'DELETE' });
        setStatus(wsStatus, 'Category deleted.', 'success');
        state.editing.category = null;
        await Promise.all([loadCatalog(), loadAdminCatalog()]);
        renderCategoriesEditor();
      } catch (err) { setStatus(wsStatus, err.message, 'error'); }
    }));
  }

  // ---------- Modifiers editor ----------

  function allGroups() {
    return state.adminProducts.flatMap((p) => p.modifier_groups.map((g) => ({ ...g, product_name: p.name })));
  }

  function renderModifiersEditor() {
    const ge = state.editing.group || {};
    const oe = state.editing.option || {};
    const groups = allGroups();
    const productOptions = state.adminProducts.map((p) => `<option value="${p.id}" ${Number(ge.product_id) === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
    const groupOptions = groups.map((g) => `<option value="${g.id}" ${Number(oe.group_id) === g.id ? 'selected' : ''}>${esc(g.product_name)} · ${esc(g.name)}</option>`).join('');
    $('#workspacePane').innerHTML = `<div class="editor-layout">
      <div>
        <form id="groupForm" class="editor-form" novalidate>
          <h3>${state.editing.group ? 'Edit modifier group' : 'Add modifier group'}</h3>
          <label class="field">Dish <select name="product_id">${productOptions}</select></label>
          <label class="field">Group name <input name="name" value="${esc(ge.name || '')}" required minlength="2" maxlength="80" placeholder="Milk choice"></label>
          <div class="form-row two">
            <label class="field">Max selections <input name="max_select" type="number" min="1" max="10" value="${ge.max_select ?? 1}"></label>
            <label class="field-check" style="align-self:end;padding-bottom:10px"><input type="checkbox" name="required" ${ge.required ? 'checked' : ''}> Required</label>
          </div>
          <div class="editor-actions">
            <button class="btn-solid" type="submit">${state.editing.group ? 'Save group' : 'Create group'}</button>
            ${state.editing.group ? '<button class="btn-outline" type="button" id="cancelGroup">Cancel</button>' : ''}
          </div>
        </form>
        <form id="optionForm" class="editor-form" style="margin-top:18px" novalidate>
          <h3>${state.editing.option ? 'Edit modifier option' : 'Add modifier option'}</h3>
          <label class="field">Group <select name="group_id">${groupOptions}</select></label>
          <label class="field">Option name <input name="name" value="${esc(oe.name || '')}" required minlength="2" maxlength="80" placeholder="Oat milk"></label>
          <label class="field">Extra price (cents) <input name="price_cents" type="number" min="0" max="10000" value="${oe.price_cents ?? 0}"></label>
          <div class="editor-actions">
            <button class="btn-solid" type="submit">${state.editing.option ? 'Save option' : 'Create option'}</button>
            ${state.editing.option ? '<button class="btn-outline" type="button" id="cancelOption">Cancel</button>' : ''}
          </div>
        </form>
      </div>
      <div class="records-list">
        <h3>Modifier groups (${groups.length})</h3>
        ${groups.length ? groups.map((g) => `<article class="record-card">
          <h4>${esc(g.name)}</h4>
          <p>${esc(g.product_name)} · ${g.required ? 'Required' : 'Optional'} · max ${g.max_select}</p>
          <p class="sub-head">Options</p>
          <div>${g.options.map((o) => `<span class="option-chip">${esc(o.name)} ${o.price_cents ? '+' + money(o.price_cents) : ''}
            <button type="button" data-edit-option="${o.id}" aria-label="Edit ${esc(o.name)}">✎</button>
            <button type="button" data-del-option="${o.id}" aria-label="Delete ${esc(o.name)}">×</button></span>`).join('') || '<span class="empty-note" style="padding:6px">No options yet.</span>'}</div>
          <div class="record-actions">
            <button class="mini-btn" type="button" data-edit-group="${g.id}">Edit group</button>
            <button class="mini-btn is-danger" type="button" data-del-group="${g.id}">Delete group</button>
          </div>
        </article>`).join('') : '<p class="empty-note">No modifier groups yet.</p>'}
      </div>
    </div>`;

    $('#cancelGroup')?.addEventListener('click', () => { state.editing.group = null; renderModifiersEditor(); });
    $('#cancelOption')?.addEventListener('click', () => { state.editing.option = null; renderModifiersEditor(); });

    $('#groupForm').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const form = ev.currentTarget;
      showFieldErrors(form);
      try {
        const id = state.editing.group?.id;
        await api(`/api/admin/modifiers/groups${id ? '/' + id : ''}`, { method: id ? 'PUT' : 'POST', body: JSON.stringify(formPayload(form)) });
        setStatus(wsStatus, 'Modifier group saved.', 'success');
        state.editing.group = null;
        await loadAdminCatalog();
        renderModifiersEditor();
      } catch (err) {
        showFieldErrors(form, err.fields);
        setStatus(wsStatus, err.message, 'error');
      }
    });
    $('#optionForm').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const form = ev.currentTarget;
      showFieldErrors(form);
      try {
        const id = state.editing.option?.id;
        await api(`/api/admin/modifiers/options${id ? '/' + id : ''}`, { method: id ? 'PUT' : 'POST', body: JSON.stringify(formPayload(form)) });
        setStatus(wsStatus, 'Modifier option saved.', 'success');
        state.editing.option = null;
        await loadAdminCatalog();
        renderModifiersEditor();
      } catch (err) {
        showFieldErrors(form, err.fields);
        setStatus(wsStatus, err.message, 'error');
      }
    });

    $$('[data-edit-group]').forEach((btn) => btn.addEventListener('click', () => {
      state.editing.group = groups.find((g) => g.id === Number(btn.dataset.editGroup));
      renderModifiersEditor();
      $('#groupForm').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }));
    $$('[data-edit-option]').forEach((btn) => btn.addEventListener('click', () => {
      const id = Number(btn.dataset.editOption);
      state.editing.option = groups.flatMap((g) => g.options).find((o) => o.id === id);
      renderModifiersEditor();
      $('#optionForm').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }));
    $$('[data-del-group]').forEach((btn) => btn.addEventListener('click', async () => {
      if (!confirm('Delete this modifier group and all its options?')) return;
      try {
        await api(`/api/admin/modifiers/groups/${btn.dataset.delGroup}`, { method: 'DELETE' });
        setStatus(wsStatus, 'Modifier group deleted.', 'success');
        await loadAdminCatalog();
        renderModifiersEditor();
      } catch (err) { setStatus(wsStatus, err.message, 'error'); }
    }));
    $$('[data-del-option]').forEach((btn) => btn.addEventListener('click', async () => {
      if (!confirm('Delete this modifier option? Past orders retain their selection.')) return;
      try {
        await api(`/api/admin/modifiers/options/${btn.dataset.delOption}`, { method: 'DELETE' });
        setStatus(wsStatus, 'Modifier option deleted.', 'success');
        await loadAdminCatalog();
        renderModifiersEditor();
      } catch (err) { setStatus(wsStatus, err.message, 'error'); }
    }));
  }

  // ---------- Boot ----------

  (async () => {
    loadCart();
    renderCart();
    try { state.csrf = (await api('/api/csrf')).csrf_token; } catch { /* retried on first mutation */ }
    await Promise.all([refreshSession(), loadCatalog()]);
  })();
})();
