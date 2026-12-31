/* Sable & Ember — Real SQLite Analytics, Hand-Built SVG Charts & Sales Entry (Vanilla ES6+) */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
  const cents = (n) => '$' + (Number(n || 0) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const isoDay = (d) => d.toISOString().slice(0, 10);

  const DEMO_CREDS = {
    staff: ['staff@minibuild.local', 'StaffPass123!'],
    admin: ['admin@minibuild.local', 'AdminPass123!'],
  };

  const state = {
    csrf: '',
    user: null,
    from: '',
    to: '',
    data: null,
    products: [],
    adminProducts: [],
    sales: [],
    opsTab: 'record',
  };

  let toastTimer;
  function toast(msg, isError = false) {
    const el = $('#liveToast');
    el.textContent = msg;
    el.style.borderColor = isError ? '#E9836B' : '#7ED8C5';
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3600);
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
    $('#navOps').hidden = !isStaff();
    $('#ledgerOps').hidden = !isStaff();
    $('#tabAdminProds').hidden = !isAdmin();
  }

  function applyPresetDays(days) {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - (days - 1));
    state.from = isoDay(start);
    state.to = isoDay(end);
    $('#fromDate').value = state.from;
    $('#toDate').value = state.to;
    $$('[data-days]').forEach((b) => b.classList.toggle('is-active', Number(b.dataset.days) === days));
    loadAnalytics();
  }

  function fmtDelta(pct) {
    if (pct === null || pct === undefined) return { text: 'No prior baseline', cls: '' };
    const sign = pct > 0 ? '+' : '';
    return { text: `${sign}${pct}% vs prior period`, cls: pct >= 0 ? 'delta-up' : 'delta-down' };
  }

  async function loadAnalytics() {
    setStatus($('#rangeStatus'));
    const qs = `from=${encodeURIComponent(state.from)}&to=${encodeURIComponent(state.to)}`;
    $('#exportCsvLink').href = `/api/analytics/export.csv?${qs}`;
    try {
      const d = await api(`/api/analytics?${qs}`);
      state.data = d;
      $('#kpiRevenue').textContent = cents(d.revenue_cents);
      $('#kpiOrders').textContent = String(d.orders);
      $('#kpiAov').textContent = cents(d.average_order_cents);
      $('#kpiItems').textContent = String(d.items_sold);

      const cmp = d.comparison || {};
      const applyCmp = (id, pct) => {
        const info = fmtDelta(pct);
        const el = $(id);
        el.textContent = info.text;
        el.className = info.cls;
      };
      applyCmp('#kpiRevenueDelta', cmp.revenue_change_pct);
      applyCmp('#kpiOrdersDelta', cmp.orders_change_pct);
      applyCmp('#kpiAovDelta', cmp.average_order_change_pct);
      applyCmp('#kpiItemsDelta', cmp.items_sold_change_pct);

      renderTrendSvg(d.daily_series || []);
      renderHourlySvg(d.hourly_traffic || []);
      renderCategoryMix(d.category_mix || []);
      renderBestSellers(d.best_sellers || []);
      renderInventoryAlerts(d.inventory || {});
    } catch (err) {
      setStatus($('#rangeStatus'), err.message, 'error');
    }
  }

  function renderTrendSvg(series) {
    const host = $('#trendChartHost');
    if (!series.length) { host.innerHTML = '<div class="state-box">No sales in this range.</div>'; return; }
    const W = 860, H = 220, P = 28;
    const maxRev = Math.max(100, ...series.map((s) => s.revenue_cents));
    const stepX = (W - P * 2) / Math.max(1, series.length - 1);
    const pts = series.map((s, idx) => {
      const x = series.length === 1 ? W / 2 : P + idx * stepX;
      const y = H - P - ((s.revenue_cents / maxRev) * (H - P * 2));
      return { ...s, x, y };
    });
    const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L${pts[pts.length - 1].x.toFixed(1)},${H - P} L${pts[0].x.toFixed(1)},${H - P} Z`;
    host.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Daily revenue trend line chart">
        <defs>
          <linearGradient id="revArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#7ED8C5" stop-opacity="0.34"/>
            <stop offset="100%" stop-color="#7ED8C5" stop-opacity="0.02"/>
          </linearGradient>
        </defs>
        <line x1="${P}" y1="${H - P}" x2="${W - P}" y2="${H - P}" stroke="rgba(238,243,248,0.18)"/>
        <path d="${areaPath}" fill="url(#revArea)"/>
        <path d="${linePath}" fill="none" stroke="#7ED8C5" stroke-width="2.4" stroke-linejoin="round"/>
        ${pts.map((p, idx) => `
          <circle class="svg-pt" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="#0D1217" stroke="#7ED8C5" stroke-width="2"
                  data-point="${idx}" tabindex="0" role="button" aria-label="${esc(p.date)}: ${cents(p.revenue_cents)}, ${p.orders} orders"/>
        `).join('')}
      </svg>`;
    const showPt = (dot) => {
      const pt = pts[Number(dot.dataset.point)];
      if (pt) $('#chartHoverReadout').textContent = `${pt.date} · ${cents(pt.revenue_cents)} (${pt.orders} orders)`;
    };
    $$('[data-point]', host).forEach((dot) => {
      dot.addEventListener('mouseenter', () => showPt(dot));
      dot.addEventListener('focus', () => showPt(dot));
      dot.addEventListener('click', () => showPt(dot));
    });
  }

  function renderHourlySvg(hours) {
    const host = $('#hourlyChartHost');
    const W = 460, H = 170, P = 20;
    const maxOrders = Math.max(1, ...hours.map((h) => h.orders));
    const bw = (W - P * 2) / Math.max(1, hours.length);
    host.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Orders by hour bar chart">
        <line x1="${P}" y1="${H - P}" x2="${W - P}" y2="${H - P}" stroke="rgba(238,243,248,0.18)"/>
        ${hours.map((h, i) => {
          const bh = (h.orders / maxOrders) * (H - P * 2);
          const x = P + i * bw + 2;
          const y = H - P - bh;
          const label = `${String(h.hour).padStart(2, '0')}:00 — ${h.orders} orders (${cents(h.revenue_cents)})`;
          return `<rect class="svg-bar" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(2, bw - 4).toFixed(1)}" height="${bh.toFixed(1)}"
                        fill="${h.orders ? '#7ED8C5' : 'rgba(238,243,248,0.1)'}" rx="1.5"
                        data-hour="${i}" tabindex="0" role="button" aria-label="${esc(label)}">
                    <title>${esc(label)}</title>
                  </rect>`;
        }).join('')}
      </svg>`;
    const showHour = (bar) => {
      const h = hours[Number(bar.dataset.hour)];
      if (h) $('#chartHoverReadout').textContent = `${String(h.hour).padStart(2, '0')}:00 · ${h.orders} orders (${cents(h.revenue_cents)})`;
    };
    $$('[data-hour]', host).forEach((bar) => {
      bar.addEventListener('mouseenter', () => showHour(bar));
      bar.addEventListener('focus', () => showHour(bar));
      bar.addEventListener('click', () => showHour(bar));
    });
  }

  function renderCategoryMix(mix) {
    $('#categoryMixHost').innerHTML = mix.length ? mix.map((m) => `
      <div class="mix-row">
        <div class="mix-row__top"><strong>${esc(m.category)}</strong><span class="mono">${cents(m.revenue_cents)} (${m.share_pct}%)</span></div>
        <div class="mix-bar"><span style="width:${Math.min(100, m.share_pct)}%"></span></div>
      </div>`).join('') : '<div class="state-box">No category data.</div>';
  }

  function renderBestSellers(rows) {
    $('#bestSellersHost').innerHTML = rows.length ? `<table>
      <thead><tr><th>Product</th><th>Category</th><th>Qty</th><th>Revenue</th></tr></thead>
      <tbody>${rows.map((r) => `
        <tr><td>${esc(r.product)}</td><td>${esc(r.category)}</td><td class="mono">${r.quantity}</td><td class="mono">${cents(r.revenue_cents)}</td></tr>
      `).join('')}</tbody>
    </table>` : '<div class="state-box">No product sales in period.</div>';
  }

  function renderInventoryAlerts(inv) {
    $('#invMeta').textContent = inv.snapshot_date
      ? `${inv.snapshot_date} · ${inv.low_stock_count} alerts · Valuation ${cents(inv.valuation_cents)}`
      : 'No snapshot';
    const alerts = inv.alerts || [];
    $('#invAlertsHost').innerHTML = alerts.length ? `<div class="alert-list">${alerts.slice(0, 6).map((a) => `
      <div class="alert-row">
        <div><strong>${esc(a.ingredient_name)}</strong> <small style="color:#98A6B5">(${esc(a.category)})</small></div>
        <span class="mono" style="color:#FFB7A7">${a.stock_qty} / ${a.par_level} par</span>
      </div>`).join('')}</div>` : '<div class="state-box">All stock items are at or above par.</div>';
  }

  // ---- Staff / Admin Operations ----
  async function loadPublicProducts() {
    const data = await api('/api/products');
    state.products = data.items || [];
  }

  function appendSaleLine(defaultProdId = null, qty = 1) {
    const row = document.createElement('div');
    row.className = 'sale-line-row';
    const opts = state.products.map((p) => (
      `<option value="${p.id}" ${p.id === defaultProdId ? 'selected' : ''}>${esc(p.name)} (${cents(p.price_cents)})</option>`
    )).join('');
    row.innerHTML = `
      <select data-sale-prod aria-label="Product">${opts}</select>
      <input type="number" min="1" max="100" value="${qty}" data-sale-qty aria-label="Quantity">
      <button class="btn btn--danger btn--sm" type="button" data-rm-sale-line>×</button>`;
    $('#saleLinesHost').appendChild(row);
  }

  async function renderOps() {
    if (!isStaff()) return;
    $$('#opsTabs .tab').forEach((t) => t.classList.toggle('is-active', t.dataset.opsTab === state.opsTab));
    const pane = $('#opsPane');
    if (state.opsTab === 'record') {
      pane.innerHTML = `
        <form id="recordSaleForm" class="panel" style="display:grid;gap:14px;max-width:640px" novalidate>
          <div class="form-row">
            <label class="field">Sale Date<input name="sale_date" type="date" value="${esc(isoDay(new Date()))}" required></label>
            <label class="field">Hour (0–23)<input name="hour" type="number" min="0" max="23" value="10" required></label>
          </div>
          <div class="form-row">
            <label class="field">Payment Method<select name="payment_method"><option value="card">Card</option><option value="cash">Cash</option><option value="mobile">Mobile</option><option value="gift">Gift</option></select></label>
            <label class="field">Receipt # (optional)<input name="receipt_no" type="text" placeholder="Auto-generated"></label>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center">
            <strong style="font-size:13px">Order Lines</strong>
            <button class="btn btn--ghost btn--sm" type="button" id="addSaleLineBtn">+ Add Line</button>
          </div>
          <div id="saleLinesHost" style="display:grid;gap:8px"></div>
          <p class="form-status" id="recordSaleStatus" role="status" aria-live="polite"></p>
          <button class="btn btn--mint" type="submit">Persist Sale &amp; Refresh Charts</button>
        </form>`;
      appendSaleLine();
    } else if (state.opsTab === 'sales') {
      const data = await api('/api/admin/sales');
      state.sales = data.items || [];
      pane.innerHTML = `<div class="table-wrap"><table>
        <thead><tr><th>Receipt</th><th>Date</th><th>Hour</th><th>Method</th><th>Lines</th><th>Total</th></tr></thead>
        <tbody>${state.sales.map((s) => `
          <tr>
            <td class="mono">${esc(s.receipt_no)}</td>
            <td class="mono">${esc(s.sale_date)}</td>
            <td class="mono">${String(s.hour).padStart(2, '0')}:00</td>
            <td>${esc(s.payment_method)}</td>
            <td>${(s.lines || []).map((l) => `${l.quantity}× ${esc(l.product)}`).join(', ')}</td>
            <td class="mono">${cents(s.total_cents)}</td>
          </tr>`).join('')}</tbody>
      </table></div>`;
    } else if (state.opsTab === 'products' && isAdmin()) {
      const data = await api('/api/admin/products');
      state.adminProducts = data.items || [];
      pane.innerHTML = `<div style="margin-bottom:12px"><button class="btn btn--mint btn--sm" type="button" id="newProdBtn">+ New Product</button></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Code</th><th>Name</th><th>Category</th><th>Price</th><th>Active</th><th>Actions</th></tr></thead>
        <tbody>${state.adminProducts.map((p) => `
          <tr>
            <td class="mono">${esc(p.code)}</td>
            <td>${esc(p.name)}</td>
            <td>${esc(p.category)}</td>
            <td class="mono">${cents(p.price_cents)}</td>
            <td>${p.is_active ? 'yes' : 'no'}</td>
            <td>
              <button class="btn btn--sm" type="button" data-edit-prod="${p.id}">Edit</button>
              <button class="btn btn--danger btn--sm" type="button" data-del-prod="${p.id}">Del</button>
            </td>
          </tr>`).join('')}</tbody>
      </table></div>`;
    }
  }

  // ---- Events ----
  $('#navToggle').addEventListener('click', () => {
    const open = $('#headNav').classList.toggle('is-open');
    $('#navToggle').setAttribute('aria-expanded', String(open));
  });
  $$('#headNav a').forEach((a) => a.addEventListener('click', () => {
    $('#headNav').classList.remove('is-open');
    $('#navToggle').setAttribute('aria-expanded', 'false');
  }));

  $$('[data-days]').forEach((b) => b.addEventListener('click', () => applyPresetDays(Number(b.dataset.days))));
  $('#rangeForm').addEventListener('submit', (e) => {
    e.preventDefault();
    state.from = $('#fromDate').value;
    state.to = $('#toDate').value;
    $$('[data-days]').forEach((b) => b.classList.remove('is-active'));
    loadAnalytics();
  });

  $('#opsTabs').addEventListener('click', (e) => {
    const t = e.target.closest('[data-ops-tab]');
    if (!t) return;
    state.opsTab = t.dataset.opsTab;
    renderOps();
  });

  $('#opsPane').addEventListener('click', async (e) => {
    if (e.target.closest('#addSaleLineBtn')) { appendSaleLine(); return; }
    const rm = e.target.closest('[data-rm-sale-line]');
    if (rm && $('#saleLinesHost').children.length > 1) { rm.closest('.sale-line-row').remove(); return; }
    if (e.target.closest('#newProdBtn')) {
      const f = $('#productForm');
      f.reset();
      f.elements.id.value = '';
      f.elements.is_active.checked = true;
      showFieldErrors(f);
      setStatus($('#prodFormStatus'));
      $('#productDialog').showModal();
      return;
    }
    const ed = e.target.closest('[data-edit-prod]');
    if (ed) {
      const p = state.adminProducts.find((x) => x.id === Number(ed.dataset.editProd));
      if (!p) return;
      const f = $('#productForm');
      f.elements.id.value = p.id;
      f.elements.code.value = p.code;
      f.elements.name.value = p.name;
      f.elements.category.value = p.category;
      f.elements.price_cents.value = p.price_cents;
      f.elements.is_active.checked = !!p.is_active;
      showFieldErrors(f);
      setStatus($('#prodFormStatus'));
      $('#productDialog').showModal();
      return;
    }
    const del = e.target.closest('[data-del-prod]');
    if (del) {
      try {
        const res = await api(`/api/admin/products/${del.dataset.delProd}`, { method: 'DELETE' });
        await Promise.all([loadPublicProducts(), renderOps()]);
        toast(res.message);
      } catch (err) { toast(err.message, true); }
    }
  });

  $('#opsPane').addEventListener('submit', async (e) => {
    if (e.target.id !== 'recordSaleForm') return;
    e.preventDefault();
    const f = e.target;
    setStatus($('#recordSaleStatus'));
    const lines = $$('.sale-line-row', $('#saleLinesHost')).map((row) => ({
      product_id: Number($('[data-sale-prod]', row).value),
      quantity: Number($('[data-sale-qty]', row).value),
    }));
    try {
      const data = await api('/api/admin/sales', {
        method: 'POST',
        body: JSON.stringify({
          sale_date: f.elements.sale_date.value,
          hour: Number(f.elements.hour.value),
          payment_method: f.elements.payment_method.value,
          ...(f.elements.receipt_no.value.trim() ? { receipt_no: f.elements.receipt_no.value.trim() } : {}),
          lines,
        }),
      });
      await loadAnalytics();
      toast(`Recorded ${data.sale.receipt_no} (${cents(data.sale.total_cents)})`);
    } catch (err) {
      showFieldErrors(f, err.fields);
      setStatus($('#recordSaleStatus'), err.message, 'error');
    }
  });

  $('#productForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    showFieldErrors(f);
    setStatus($('#prodFormStatus'));
    const id = f.elements.id.value;
    try {
      await api(id ? `/api/admin/products/${id}` : '/api/admin/products', {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify({
          code: f.elements.code.value,
          name: f.elements.name.value,
          category: f.elements.category.value,
          price_cents: Number(f.elements.price_cents.value),
          is_active: f.elements.is_active.checked,
        }),
      });
      $('#productDialog').close();
      await Promise.all([loadPublicProducts(), renderOps()]);
      toast('Product saved.');
    } catch (err) {
      showFieldErrors(f, err.fields);
      setStatus($('#prodFormStatus'), err.message, 'error');
    }
  });

  // Auth
  $('#printAnalyticsBtn')?.addEventListener('click', () => window.print());
  $('#authOpenBtn').addEventListener('click', () => $('#authDialog').showModal());
  $$('[data-demo]').forEach((btn) => btn.addEventListener('click', () => {
    const [email, password] = DEMO_CREDS[btn.dataset.demo];
    $('#authForm').elements.email.value = email;
    $('#authForm').elements.password.value = password;
  }));
  $('#authForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    showFieldErrors(f);
    setStatus($('#authStatus'));
    try {
      const data = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: f.elements.email.value, password: f.elements.password.value }),
      });
      state.user = data.user;
      $('#authDialog').close();
      syncAuthUI();
      await renderOps();
      toast(`Signed in as ${state.user.name}`);
    } catch (err) {
      showFieldErrors(f, err.fields);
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
  $$('[data-close]').forEach((btn) => btn.addEventListener('click', () => $('#' + btn.dataset.close).close()));

  async function init() {
    try {
      await api('/api/csrf');
      const [sess] = await Promise.all([api('/api/auth/session'), loadPublicProducts()]);
      state.user = sess.user;
      state.csrf = sess.csrf_token || state.csrf;
      syncAuthUI();
      applyPresetDays(30);
      if (isStaff()) await renderOps();
    } catch (err) {
      toast(err.message, true);
    }
  }

  init();
})();
