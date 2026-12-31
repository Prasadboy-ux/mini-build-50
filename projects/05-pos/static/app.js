/* Counter OS — Authoritative Flask POS Frontend (Vanilla ES6+) */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
  const cents = (n) => '$' + (Number(n || 0) / 100).toFixed(2);
  const roundHalfUp = (num, den) => Math.floor((num + Math.floor(den / 2)) / den);
  const todayStr = () => new Date().toISOString().slice(0, 10);

  const DEMO_CREDS = {
    staff: ['staff@minibuild.local', 'StaffPass123!'],
    admin: ['admin@minibuild.local', 'AdminPass123!'],
    customer: ['customer@minibuild.local', 'CustomerPass123!'],
  };

  const state = {
    csrf: '',
    user: null,
    view: 'register',
    products: [],
    categories: [],
    discounts: [],
    adminProducts: [],
    adminDiscounts: [],
    sales: [],
    closing: null,
    category: 'All',
    search: '',
    highlightedId: null,
    cart: [],
    discountCode: null,
    paymentMethod: 'card',
    activeReceipt: null,
  };

  let toastTimer;
  function toast(msg, isError = false) {
    const el = $('#liveToast');
    el.textContent = msg;
    el.style.borderColor = isError ? '#E26D5C' : '#C6E04E';
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3500);
  }

  function setStatus(el, msg = '', kind = '') {
    el.textContent = msg;
    el.className = 'form-status' + (kind ? ` is-${kind}` : '');
  }

  function showFieldErrors(form, fields = {}) {
    $$('[aria-invalid]', form).forEach((el) => el.removeAttribute('aria-invalid'));
    $$('.field-error', form).forEach((el) => el.remove());
    Object.entries(fields).forEach(([name, msg]) => {
      const input = form.elements[name];
      if (!input) return;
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
    try { data = await res.json(); } catch { /* non-JSON */ }
    if (data.csrf_token) state.csrf = data.csrf_token;
    if (!res.ok) {
      const err = new Error(data.message || `Request failed (${res.status})`);
      err.status = res.status;
      err.fields = data.fields || {};
      throw err;
    }
    return data;
  }

  const isStaff = () => state.user && (state.user.role === 'staff' || state.user.role === 'admin');
  const isAdmin = () => state.user && state.user.role === 'admin';

  function syncAuthUI() {
    const signedIn = !!state.user;
    $('#userChip').hidden = !signedIn;
    $('#userChip').textContent = signedIn ? `${state.user.name} · ${state.user.role}` : '';
    $('#authOpenBtn').hidden = signedIn;
    $('#logoutBtn').hidden = !signedIn;
    $('#guestBanner').hidden = isStaff();
    $('#navSales').hidden = !isStaff();
    $('#navClosing').hidden = !isStaff();
    $('#navAdmin').hidden = !isAdmin();
    if (!isStaff() && (state.view === 'sales' || state.view === 'closing' || state.view === 'catalogAdmin')) {
      switchView('register');
    }
    if (!isAdmin() && state.view === 'catalogAdmin') {
      switchView('register');
    }
    renderTill();
  }

  function switchView(view) {
    state.view = view;
    $$('.view').forEach((v) => { v.hidden = v.id !== `view-${view}`; });
    $$('.head-nav .tab').forEach((btn) => {
      const active = btn.dataset.view === view;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-current', active ? 'page' : 'false');
    });
    closeNav();
    if (view === 'sales') loadSales();
    if (view === 'closing') loadClosing();
    if (view === 'catalogAdmin') loadAdminCatalog();
  }

  function closeNav() {
    $('#headNav').classList.remove('is-open');
    $('#navToggle').setAttribute('aria-expanded', 'false');
  }

  // ---- Catalogue & Till ----
  function filteredProducts() {
    const q = state.search.trim().toLowerCase();
    return state.products.filter((p) => (
      (state.category === 'All' || p.category === state.category) &&
      (!q || `${p.name} ${p.sku}`.toLowerCase().includes(q))
    ));
  }

  function renderCategories() {
    const cats = ['All', ...state.categories];
    $('#categoryChips').innerHTML = cats.map((c) => (
      `<button type="button" class="chip-btn ${c === state.category ? 'is-active' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`
    )).join('');
  }

  function renderProducts() {
    const items = filteredProducts();
    if (!items.some((p) => p.id === state.highlightedId)) {
      state.highlightedId = items.length ? items[0].id : null;
    }
    $('#skuCount').textContent = String(state.products.length);
    $('#productGrid').innerHTML = items.length ? items.map((p) => `
      <button type="button" class="tile ${p.id === state.highlightedId ? 'is-highlighted' : ''}" data-pid="${p.id}">
        <span class="tile__sku">${esc(p.sku)} · ${esc(p.category.toUpperCase())}</span>
        <span class="tile__name">${esc(p.name)}</span>
        <span class="tile__foot">
          <span class="tile__price">${cents(p.price_cents)}</span>
          <span class="tile__add" aria-hidden="true">+</span>
        </span>
      </button>`).join('') : '<div class="state-box">No active products match your filter.</div>';
  }

  function addToTill(productId) {
    const p = state.products.find((x) => x.id === productId);
    if (!p) return;
    state.highlightedId = p.id;
    const line = state.cart.find((l) => l.product_id === productId);
    if (line) {
      if (line.quantity < 99) line.quantity += 1;
    } else {
      state.cart.push({ product_id: p.id, name: p.name, sku: p.sku, price_cents: p.price_cents, quantity: 1 });
    }
    renderProducts();
    renderTill();
  }

  function computeEstimate() {
    const subtotal = state.cart.reduce((s, l) => s + l.price_cents * l.quantity, 0);
    const discObj = state.discountCode ? state.discounts.find((d) => d.code === state.discountCode) : null;
    const discount = discObj ? roundHalfUp(subtotal * discObj.percent_off, 100) : 0;
    const discounted = subtotal - discount;
    const tax = roundHalfUp(discounted * 85, 1000);
    return { subtotal, discount, tax, total: discounted + tax, percent: discObj ? discObj.percent_off : 0 };
  }

  function renderTill() {
    const linesHost = $('#tillLines');
    linesHost.innerHTML = state.cart.length ? state.cart.map((l) => `
      <div class="line">
        <div class="line__meta">
          <strong>${esc(l.name)}</strong>
          <small>${esc(l.sku)} · ${cents(l.price_cents)} ea</small>
        </div>
        <div class="line__ctrl">
          <div class="qty-box">
            <button type="button" data-qty="-1" data-pid="${l.product_id}" aria-label="Decrease ${esc(l.name)}">−</button>
            <span>${l.quantity}</span>
            <button type="button" data-qty="1" data-pid="${l.product_id}" aria-label="Increase ${esc(l.name)}">+</button>
          </div>
          <span class="line__total">${cents(l.price_cents * l.quantity)}</span>
        </div>
      </div>`).join('') : '<p class="till-empty">Tap or press Enter on a highlighted item to add it to the till.</p>';

    const est = computeEstimate();
    $('#estSubtotal').textContent = cents(est.subtotal);
    $('#estDiscountRow').hidden = est.discount <= 0;
    $('#estDiscountLabel').textContent = state.discountCode || '';
    $('#estDiscount').textContent = '−' + cents(est.discount);
    $('#estTax').textContent = cents(est.tax);
    $('#estTotal').textContent = cents(est.total);

    const chargeBtn = $('#chargeBtn');
    chargeBtn.disabled = state.cart.length === 0;
    chargeBtn.textContent = isStaff()
      ? `Charge Ticket · ${cents(est.total)}`
      : `Sign in to Charge · ${cents(est.total)}`;
  }

  async function submitSale() {
    if (!state.cart.length) return;
    if (!isStaff()) {
      $('#authDialog').showModal();
      return;
    }
    setStatus($('#tillStatus'));
    try {
      const payload = {
        items: state.cart.map((l) => ({ product_id: l.product_id, quantity: l.quantity })),
        payment_method: state.paymentMethod,
        ...(state.discountCode ? { discount_code: state.discountCode } : {}),
      };
      const data = await api('/api/sales', { method: 'POST', body: JSON.stringify(payload) });
      state.cart = [];
      state.discountCode = null;
      $('#discountInput').value = '';
      $('#discountHint').textContent = '';
      renderTill();
      openReceipt(data.sale);
      toast(`Recorded ${data.sale.receipt_no} · ${cents(data.sale.total_cents)}`);
      if (isStaff()) loadSales(true);
    } catch (err) {
      setStatus($('#tillStatus'), err.message, 'error');
      toast(err.message, true);
    }
  }

  function openReceipt(sale) {
    state.activeReceipt = sale;
    $('#receiptTitle').textContent = `${sale.receipt_no} (${sale.status.toUpperCase()})`;
    $('#receiptPaper').innerHTML = `
      <div class="r-row"><span>COUNTER OS · PORTLAND</span><span>${esc(sale.created_at.slice(0, 16).replace('T', ' '))}</span></div>
      <div class="r-row"><span>CASHIER: ${esc(sale.cashier_name)}</span><span>${esc(sale.payment_method.toUpperCase())}</span></div>
      <div class="r-rule"></div>
      ${sale.items.map((i) => `<div class="r-row"><span>${i.quantity} × ${esc(i.product_name)}</span><span>${cents(i.line_total_cents)}</span></div>`).join('')}
      <div class="r-rule"></div>
      <div class="r-row"><span>SUBTOTAL</span><span>${cents(sale.subtotal_cents)}</span></div>
      ${sale.discount_cents ? `<div class="r-row"><span>DISCOUNT ${esc(sale.discount_code || '')}</span><span>−${cents(sale.discount_cents)}</span></div>` : ''}
      <div class="r-row"><span>TAX (8.5%)</span><span>${cents(sale.tax_cents)}</span></div>
      <div class="r-row r-grand"><span>TOTAL PAID</span><span>${cents(sale.total_cents)}</span></div>
      <div class="r-row"><span>STATUS</span><span>${esc(sale.status.toUpperCase())}</span></div>
    `;
    const voidBtn = $('#voidReceiptBtn');
    voidBtn.hidden = !isAdmin() || sale.status === 'void';
    $('#receiptDialog').showModal();
  }

  // ---- Sales Ledger & Closing ----
  async function loadSales(silent = false) {
    if (!isStaff()) return;
    const d = $('#salesDateFilter').value;
    const url = d ? `/api/sales?date=${encodeURIComponent(d)}` : '/api/sales';
    if (!silent) $('#salesTableWrap').innerHTML = '<div class="state-box">Loading receipts…</div>';
    try {
      const data = await api(url);
      state.sales = data.items || [];
      $('#salesBadge').textContent = String(state.sales.length);
      $('#salesTableWrap').innerHTML = state.sales.length ? `
        <table>
          <thead><tr><th>Receipt</th><th>Timestamp</th><th>Items</th><th>Method</th><th>Status</th><th>Total</th><th></th></tr></thead>
          <tbody>
            ${state.sales.map((s) => `
              <tr>
                <td class="mono">${esc(s.receipt_no)}</td>
                <td>${esc(s.created_at.slice(0, 16).replace('T', ' '))}</td>
                <td>${s.items.map((i) => `${i.quantity}× ${esc(i.product_name)}`).join(', ')}</td>
                <td>${esc(s.payment_method.toUpperCase())}</td>
                <td><span class="badge-status is-${esc(s.status)}">${esc(s.status)}</span></td>
                <td class="mono">${cents(s.total_cents)}</td>
                <td><button class="btn btn--ghost btn--sm" type="button" data-open-sale="${s.id}">Receipt</button></td>
              </tr>`).join('')}
          </tbody>
        </table>` : '<div class="state-box">No sales recorded for that date.</div>';
    } catch (err) {
      $('#salesTableWrap').innerHTML = `<div class="state-box">${esc(err.message)}</div>`;
    }
  }

  async function loadClosing() {
    if (!isStaff()) return;
    const d = $('#closingDateInput').value || todayStr();
    $('#closingDateInput').value = d;
    $('#exportCsvLink').href = `/api/closing/export.csv?date=${encodeURIComponent(d)}`;
    $('#closingBody').innerHTML = '<div class="state-box">Aggregating daily closing…</div>';
    try {
      const r = await api(`/api/closing?date=${encodeURIComponent(d)}`);
      $('#closingBody').innerHTML = `
        <div class="closing-kpis">
          <div class="kpi-card"><span>Completed Sales</span><strong>${r.sales_count}</strong></div>
          <div class="kpi-card"><span>Net Revenue</span><strong>${cents(r.net_cents)}</strong></div>
          <div class="kpi-card"><span>Gross / Discounts</span><strong>${cents(r.gross_cents)} / −${cents(r.discounts_cents)}</strong></div>
          <div class="kpi-card"><span>Tax / Voided</span><strong>${cents(r.tax_cents)} / ${r.void_count}</strong></div>
        </div>
        <div class="closing-grid">
          <div class="panel">
            <h3>Payment Breakdown</h3>
            <table>
              <thead><tr><th>Method</th><th>Tickets</th><th>Total</th></tr></thead>
              <tbody>${r.payment_breakdown.map((b) => `<tr><td>${esc(b.method.toUpperCase())}</td><td class="mono">${b.count}</td><td class="mono">${cents(b.total_cents)}</td></tr>`).join('')}</tbody>
            </table>
          </div>
          <div class="panel">
            <h3>Top Products (${esc(r.date)})</h3>
            ${r.top_products.length ? `<table>
              <thead><tr><th>Product</th><th>Qty</th><th>Revenue</th></tr></thead>
              <tbody>${r.top_products.map((t) => `<tr><td>${esc(t.product_name)}</td><td class="mono">${t.quantity}</td><td class="mono">${cents(t.revenue_cents)}</td></tr>`).join('')}</tbody>
            </table>` : '<p class="hint">No completed item volume for this date.</p>'}
          </div>
        </div>`;
    } catch (err) {
      $('#closingBody').innerHTML = `<div class="state-box">${esc(err.message)}</div>`;
    }
  }

  // ---- Admin Catalog ----
  async function loadAdminCatalog() {
    if (!isAdmin()) return;
    try {
      const [prods, discs] = await Promise.all([api('/api/admin/products'), api('/api/admin/discounts')]);
      state.adminProducts = prods.items || [];
      state.adminDiscounts = discs.items || [];
      $('#adminProductsWrap').innerHTML = `
        <table>
          <thead><tr><th>SKU</th><th>Product</th><th>Category</th><th>Price</th><th>Active</th><th>Actions</th></tr></thead>
          <tbody>${state.adminProducts.map((p) => `
            <tr>
              <td class="mono">${esc(p.sku)}</td>
              <td>${esc(p.name)}</td>
              <td>${esc(p.category)}</td>
              <td class="mono">${cents(p.price_cents)}</td>
              <td><span class="badge-status ${p.is_active ? 'is-active' : 'is-inactive'}">${p.is_active ? 'yes' : 'no'}</span></td>
              <td>
                <button class="btn btn--ghost btn--sm" type="button" data-edit-product="${p.id}">Edit</button>
                <button class="btn btn--danger btn--sm" type="button" data-del-product="${p.id}">Del</button>
              </td>
            </tr>`).join('')}</tbody>
        </table>`;
      $('#adminDiscountsWrap').innerHTML = `
        <table>
          <thead><tr><th>Code</th><th>Off</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>${state.adminDiscounts.map((d) => `
            <tr>
              <td class="mono">${esc(d.code)}</td>
              <td class="mono">${d.percent_off}%</td>
              <td><span class="badge-status ${d.is_active ? 'is-active' : 'is-inactive'}">${d.is_active ? 'active' : 'off'}</span></td>
              <td>
                <button class="btn btn--ghost btn--sm" type="button" data-toggle-disc="${d.id}" data-active="${d.is_active ? '0' : '1'}">${d.is_active ? 'Disable' : 'Enable'}</button>
                <button class="btn btn--danger btn--sm" type="button" data-del-disc="${d.id}">Del</button>
              </td>
            </tr>`).join('')}</tbody>
        </table>`;
    } catch (err) {
      toast(err.message, true);
    }
  }

  async function refreshPublicCatalog() {
    const data = await api('/api/products');
    state.products = data.products || [];
    state.categories = data.categories || [];
    state.discounts = data.discounts || [];
    renderCategories();
    renderProducts();
    renderPromoChips();
    renderTill();
  }

  function renderPromoChips() {
    const host = $('#promoChips');
    if (!host) return;
    host.innerHTML = (state.discounts || []).map((d) => `
      <button type="button" class="promo-chip ${state.discountCode === d.code ? 'is-active' : ''}" data-promo="${esc(d.code)}">${esc(d.code)} · ${d.percent_off}%</button>
    `).join('');
  }

  // ---- Events ----
  $('#navToggle').addEventListener('click', () => {
    const open = $('#headNav').classList.toggle('is-open');
    $('#navToggle').setAttribute('aria-expanded', String(open));
  });
  $$('.head-nav .tab').forEach((b) => b.addEventListener('click', () => switchView(b.dataset.view)));

  $('#categoryChips').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cat]');
    if (!btn) return;
    state.category = btn.dataset.cat;
    renderCategories();
    renderProducts();
  });
  $('#catalogSearch').addEventListener('input', (e) => {
    state.search = e.target.value;
    renderProducts();
  });
  $('#promoChips')?.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-promo]');
    if (!chip) return;
    const code = chip.dataset.promo;
    if (state.discountCode === code) {
      state.discountCode = null;
      $('#discountInput').value = '';
      $('#discountHint').textContent = '';
    } else {
      state.discountCode = code;
      $('#discountInput').value = code;
      const d = state.discounts.find((x) => x.code === code);
      $('#discountHint').textContent = d ? `${d.code} applied (${d.percent_off}% off)` : '';
    }
    renderPromoChips();
    renderTill();
  });
  $('#productGrid').addEventListener('click', (e) => {
    const tile = e.target.closest('[data-pid]');
    if (tile) addToTill(Number(tile.dataset.pid));
  });
  $('#tillLines').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-qty]');
    if (!btn) return;
    const pid = Number(btn.dataset.pid);
    const item = state.cart.find((l) => l.product_id === pid);
    if (!item) return;
    item.quantity += Number(btn.dataset.qty);
    if (item.quantity <= 0) state.cart = state.cart.filter((l) => l.product_id !== pid);
    renderTill();
  });
  $('#clearTillBtn').addEventListener('click', () => {
    state.cart = [];
    state.discountCode = null;
    $('#discountInput').value = '';
    $('#discountHint').textContent = '';
    setStatus($('#tillStatus'));
    renderTill();
  });
  $('#applyDiscountBtn').addEventListener('click', () => {
    const code = $('#discountInput').value.trim().toUpperCase();
    const found = state.discounts.find((d) => d.code === code);
    if (found) {
      state.discountCode = found.code;
      $('#discountHint').textContent = `${found.code} (${found.percent_off}% off) selected — verified on Charge.`;
    } else {
      state.discountCode = null;
      $('#discountHint').textContent = 'Unknown or inactive code (try STAFF20, MORNING10, LOYAL5).';
    }
    renderTill();
  });
  $$('.pay-btn').forEach((btn) => btn.addEventListener('click', () => {
    state.paymentMethod = btn.dataset.pay;
    $$('.pay-btn').forEach((b) => {
      const act = b === btn;
      b.classList.toggle('is-active', act);
      b.setAttribute('aria-pressed', String(act));
    });
  }));
  $('#chargeBtn').addEventListener('click', submitSale);

  $('#salesTableWrap').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-open-sale]');
    if (!btn) return;
    try {
      const data = await api(`/api/sales/${btn.dataset.openSale}`);
      openReceipt(data.sale);
    } catch (err) { toast(err.message, true); }
  });
  $('#salesDateFilter').addEventListener('change', () => loadSales());
  $('#salesClearDate').addEventListener('click', () => { $('#salesDateFilter').value = ''; loadSales(); });
  $('#closingDateInput').addEventListener('change', () => loadClosing());

  $('#printReceiptBtn').addEventListener('click', () => window.print());
  $('#printClosingBtn')?.addEventListener('click', () => window.print());
  $('#voidReceiptBtn').addEventListener('click', async () => {
    if (!state.activeReceipt) return;
    try {
      const data = await api(`/api/sales/${state.activeReceipt.id}/void`, { method: 'POST' });
      openReceipt(data.sale);
      toast(`Voided ${data.sale.receipt_no}`);
      loadSales(true);
    } catch (err) { toast(err.message, true); }
  });

  // Auth
  $('#authOpenBtn').addEventListener('click', () => $('#authDialog').showModal());
  $('#bannerSignInBtn').addEventListener('click', () => $('#authDialog').showModal());
  $$('[data-demo-role]').forEach((btn) => btn.addEventListener('click', () => {
    const [email, password] = DEMO_CREDS[btn.dataset.demoRole];
    $('#authForm').elements.email.value = email;
    $('#authForm').elements.password.value = password;
  }));
  $('#authForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    showFieldErrors(form);
    setStatus($('#authStatus'));
    try {
      const data = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: form.elements.email.value, password: form.elements.password.value }),
      });
      state.user = data.user;
      $('#authDialog').close();
      syncAuthUI();
      if (isStaff()) loadSales(true);
      toast(`Signed in as ${state.user.name} (${state.user.role})`);
    } catch (err) {
      showFieldErrors(form, err.fields);
      setStatus($('#authStatus'), err.message, 'error');
    }
  });
  $('#logoutBtn').addEventListener('click', async () => {
    await api('/api/auth/logout', { method: 'POST' });
    state.user = null;
    await api('/api/csrf');
    syncAuthUI();
    toast('Signed out.');
  });

  // Admin CRUD dialogs
  $('#newProductBtn').addEventListener('click', () => {
    const f = $('#productForm');
    f.reset();
    f.elements.id.value = '';
    f.elements.is_active.checked = true;
    showFieldErrors(f);
    setStatus($('#productStatus'));
    $('#productModalTitle').textContent = 'New Product';
    $('#productDialog').showModal();
  });
  $('#adminProductsWrap').addEventListener('click', async (e) => {
    const ed = e.target.closest('[data-edit-product]');
    const del = e.target.closest('[data-del-product]');
    if (ed) {
      const p = state.adminProducts.find((x) => x.id === Number(ed.dataset.editProduct));
      if (!p) return;
      const f = $('#productForm');
      f.elements.id.value = p.id;
      f.elements.sku.value = p.sku;
      f.elements.name.value = p.name;
      f.elements.category.value = p.category;
      f.elements.price_cents.value = p.price_cents;
      f.elements.sort_order.value = p.sort_order;
      f.elements.is_active.checked = !!p.is_active;
      showFieldErrors(f);
      setStatus($('#productStatus'));
      $('#productModalTitle').textContent = `Edit ${p.sku}`;
      $('#productDialog').showModal();
    } else if (del) {
      try {
        await api(`/api/admin/products/${del.dataset.delProduct}`, { method: 'DELETE' });
        await Promise.all([loadAdminCatalog(), refreshPublicCatalog()]);
        toast('Product deleted.');
      } catch (err) { toast(err.message, true); }
    }
  });
  $('#productForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    showFieldErrors(f);
    setStatus($('#productStatus'));
    const id = f.elements.id.value;
    const payload = {
      sku: f.elements.sku.value,
      name: f.elements.name.value,
      category: f.elements.category.value,
      price_cents: Number(f.elements.price_cents.value || 0),
      sort_order: Number(f.elements.sort_order.value || 0),
      is_active: f.elements.is_active.checked,
    };
    try {
      await api(id ? `/api/admin/products/${id}` : '/api/admin/products', {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
      $('#productDialog').close();
      await Promise.all([loadAdminCatalog(), refreshPublicCatalog()]);
      toast(id ? 'Product updated.' : 'Product created.');
    } catch (err) {
      showFieldErrors(f, err.fields);
      setStatus($('#productStatus'), err.message, 'error');
    }
  });

  $('#newDiscountBtn').addEventListener('click', () => {
    const f = $('#discountForm');
    f.reset();
    f.elements.is_active.checked = true;
    showFieldErrors(f);
    setStatus($('#discountFormStatus'));
    $('#discountDialog').showModal();
  });
  $('#discountForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    showFieldErrors(f);
    setStatus($('#discountFormStatus'));
    try {
      await api('/api/admin/discounts', {
        method: 'POST',
        body: JSON.stringify({
          code: f.elements.code.value,
          percent_off: Number(f.elements.percent_off.value || 0),
          is_active: f.elements.is_active.checked,
        }),
      });
      $('#discountDialog').close();
      await Promise.all([loadAdminCatalog(), refreshPublicCatalog()]);
      toast('Discount created.');
    } catch (err) {
      showFieldErrors(f, err.fields);
      setStatus($('#discountFormStatus'), err.message, 'error');
    }
  });
  $('#adminDiscountsWrap').addEventListener('click', async (e) => {
    const tog = e.target.closest('[data-toggle-disc]');
    const del = e.target.closest('[data-del-disc]');
    if (tog) {
      try {
        await api(`/api/admin/discounts/${tog.dataset.toggleDisc}`, {
          method: 'PATCH',
          body: JSON.stringify({ is_active: tog.dataset.active === '1' }),
        });
        await Promise.all([loadAdminCatalog(), refreshPublicCatalog()]);
      } catch (err) { toast(err.message, true); }
    } else if (del) {
      try {
        await api(`/api/admin/discounts/${del.dataset.delDisc}`, { method: 'DELETE' });
        await Promise.all([loadAdminCatalog(), refreshPublicCatalog()]);
        toast('Discount deleted.');
      } catch (err) { toast(err.message, true); }
    }
  });

  $$('[data-close]').forEach((btn) => btn.addEventListener('click', () => {
    $('#' + btn.dataset.close).close();
  }));

  document.addEventListener('keydown', (e) => {
    const active = document.activeElement;
    if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) {
      e.preventDefault();
      $('#catalogSearch').focus();
    } else if (e.key === 'Escape') {
      closeNav();
      if (active === $('#catalogSearch')) $('#catalogSearch').blur();
    } else if (e.key === 'Enter' && state.view === 'register' && state.highlightedId && !$('dialog[open]')) {
      if (active === $('#catalogSearch') || (active.tagName !== 'INPUT' && active.tagName !== 'BUTTON')) {
        e.preventDefault();
        addToTill(state.highlightedId);
        const p = state.products.find((x) => x.id === state.highlightedId);
        if (p) toast(`Added ${p.name}`);
      }
    }
  });

  async function init() {
    try {
      await api('/api/csrf');
      const [sess] = await Promise.all([api('/api/auth/session'), refreshPublicCatalog()]);
      state.user = sess.user;
      state.csrf = sess.csrf_token || state.csrf;
      syncAuthUI();
      if (isStaff()) loadSales(true);
    } catch (err) {
      toast(err.message, true);
    }
  }

  init();
})();
