/* Mill & Stock — Server-Backed Café Inventory & PO Control (Vanilla ES6+) */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
  const cents = (n) => '$' + (Number(n || 0) / 100).toFixed(2);
  const fmtQty = (n) => Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

  const DEMO_CREDS = {
    staff: ['staff@minibuild.local', 'StaffPass123!'],
    admin: ['admin@minibuild.local', 'AdminPass123!'],
  };

  const state = {
    csrf: '',
    user: null,
    view: 'overview',
    ingredients: [],
    alerts: [],
    recentMovements: [],
    suppliers: [],
    summary: {},
    movements: [],
    purchases: [],
    adminIngredients: [],
    adminSuppliers: [],
  };

  let toastTimer;
  function toast(msg, isError = false) {
    const el = $('#liveToast');
    el.textContent = msg;
    el.style.borderLeftColor = isError ? '#B43D2C' : '#D85E2B';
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
    $('#csvExportBtn').hidden = !isStaff();
    $('#openMoveBtn').hidden = !isStaff();
    $('#navMovements').hidden = !isStaff();
    $('#navPurchases').hidden = !isStaff();
    $('#navAdmin').hidden = !isAdmin();
    if (!isStaff() && ['movements', 'purchases', 'adminDir'].includes(state.view)) switchView('overview');
    if (!isAdmin() && state.view === 'adminDir') switchView('overview');
  }

  function switchView(view) {
    state.view = view;
    $$('.view').forEach((v) => { v.hidden = v.id !== `view-${view}`; });
    $$('.head-nav .tab').forEach((btn) => btn.classList.toggle('is-active', btn.dataset.view === view));
    closeNav();
    if (view === 'movements') loadMovements();
    if (view === 'purchases') loadPurchases();
    if (view === 'adminDir') loadAdminDir();
  }

  function closeNav() {
    $('#headNav').classList.remove('is-open');
    $('#navToggle').setAttribute('aria-expanded', 'false');
  }

  // ---- Overview & Stock Table ----
  async function loadPublicOverview() {
    const [inv, sup] = await Promise.all([api('/api/inventory'), api('/api/suppliers')]);
    state.ingredients = inv.ingredients || [];
    state.alerts = inv.alerts || [];
    state.summary = inv.summary || {};
    state.recentMovements = inv.recent_movements || [];
    state.suppliers = sup.items || [];

    $('#kpiSkus').textContent = String(state.summary.sku_count ?? 0);
    $('#kpiValuation').textContent = cents(state.summary.valuation_cents);
    $('#kpiLow').textContent = `${state.summary.low_stock_count ?? 0} (${state.summary.critical_count ?? 0} crit)`;
    $('#kpiPos').textContent = String(state.summary.pending_pos ?? 0);

    const catSel = $('#categoryFilter');
    const prevCat = catSel.value || 'All';
    catSel.innerHTML = '<option value="All">All categories</option>' +
      (state.summary.categories || []).map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    catSel.value = prevCat;

    renderAlerts();
    renderInventoryTable();
    renderRecentAndSuppliers();
    populateSelects();
  }

  function renderAlerts() {
    const sec = $('#alertsSection');
    sec.hidden = state.alerts.length === 0;
    $('#alertCards').innerHTML = state.alerts.map((a) => `
      <article class="alert-card is-${esc(a.status)}">
        <div class="alert-card__top"><span>${esc(a.sku)}</span><span class="pill-status is-${esc(a.status)}">${esc(a.status)}</span></div>
        <strong>${esc(a.name)}</strong>
        <small>${fmtQty(a.current_qty)} / ${fmtQty(a.par_level)} ${esc(a.unit)} (deficit ${fmtQty(a.deficit)})</small>
        ${isStaff() ? `<button class="btn btn--sm" type="button" data-quick-restock="${a.id}" data-deficit="${Math.max(1, Math.ceil(a.deficit))}">+ Quick Stock In</button>` : ''}
      </article>`).join('');
  }

  function renderInventoryTable() {
    const q = $('#stockSearch').value.trim().toLowerCase();
    const cat = $('#categoryFilter').value;
    const health = $('#statusFilter').value;
    const list = state.ingredients.filter((i) => {
      if (cat !== 'All' && i.category !== cat) return false;
      if (health === 'low' && !i.is_low) return false;
      if (health === 'critical' && i.status !== 'critical' && i.status !== 'out') return false;
      if (health === 'ok' && i.is_low) return false;
      if (q && !`${i.sku} ${i.name} ${i.supplier_name || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });

    $('#inventoryTableWrap').innerHTML = list.length ? `
      <table>
        <thead><tr><th>SKU</th><th>Ingredient</th><th>Category</th><th>On Hand</th><th>Par</th><th>Health</th><th>Valuation</th><th>Supplier</th>${isStaff() ? '<th></th>' : ''}</tr></thead>
        <tbody>${list.map((i) => {
          const pct = Math.min(100, Math.round((Number(i.current_qty) / Math.max(0.01, Number(i.par_level))) * 100));
          return `
          <tr>
            <td class="mono">${esc(i.sku)}</td>
            <td><strong>${esc(i.name)}</strong></td>
            <td>${esc(i.category)}</td>
            <td class="mono">${fmtQty(i.current_qty)} ${esc(i.unit)}</td>
            <td class="mono">
              <div class="par-wrap">
                <span>${fmtQty(i.par_level)} ${esc(i.unit)}</span>
                <div class="par-meter is-${esc(i.status)}" aria-hidden="true"><span style="width:${pct}%"></span></div>
              </div>
            </td>
            <td><span class="pill-status is-${esc(i.status)}">${esc(i.status)}</span></td>
            <td class="mono">${cents(i.valuation_cents)}</td>
            <td>${esc(i.supplier_name || '—')}</td>
            ${isStaff() ? `<td><button class="btn btn--ghost btn--sm" type="button" data-move-ing="${i.id}">Adjust</button></td>` : ''}
          </tr>`;
        }).join('')}</tbody>
      </table>` : `<div class="state-box">No ingredients match these filters. <button class="btn btn--sm" type="button" id="resetInvFilters" style="margin-left:10px">Reset filters</button></div>`;
    $('#resetInvFilters')?.addEventListener('click', () => {
      $('#stockSearch').value = '';
      $('#categoryFilter').value = 'All';
      $('#statusFilter').value = 'All';
      renderInventoryTable();
    });
  }

  function renderRecentAndSuppliers() {
    $('#recentMovementsHost').innerHTML = state.recentMovements.length ? state.recentMovements.slice(0, 6).map((m) => `
      <div class="feed-item">
        <div><strong>${esc(m.ingredient_name)}</strong> <small class="mono">(${esc(m.sku)})</small><br><small>${esc(m.reason || m.reference || 'Adjustment')}</small></div>
        <span class="pill-status is-${m.kind === 'out' ? 'out_kind' : esc(m.kind)}">${m.quantity > 0 ? '+' : ''}${fmtQty(m.quantity)} ${esc(m.unit)}</span>
      </div>`).join('') : '<p class="state-box">No stock movements logged.</p>';

    $('#suppliersHost').innerHTML = state.suppliers.length ? state.suppliers.map((s) => `
      <div class="feed-item">
        <div><strong>${esc(s.name)}</strong><br><small>${esc(s.contact || s.email || 'Primary supplier')}</small></div>
        <span class="mono">${s.lead_days}d lead</span>
      </div>`).join('') : '<p class="state-box">No active suppliers.</p>';
  }

  function populateSelects() {
    const ingOpts = state.ingredients.map((i) => `<option value="${i.id}">${esc(i.sku)} — ${esc(i.name)} (${fmtQty(i.current_qty)} ${esc(i.unit)})</option>`).join('');
    $('#moveIngredientSelect').innerHTML = ingOpts;
    $('#poSupplierSelect').innerHTML = state.suppliers.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('');
    $('#ingSupplierSelect').innerHTML = '<option value="">None</option>' + state.suppliers.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('');
  }

  // ---- Movements & Purchase Orders ----
  async function loadMovements() {
    if (!isStaff()) return;
    const kind = $('#moveKindFilter').value;
    const url = kind ? `/api/stock/movements?kind=${encodeURIComponent(kind)}` : '/api/stock/movements';
    try {
      const data = await api(url);
      state.movements = data.items || [];
      $('#movementsTableWrap').innerHTML = state.movements.length ? `
        <table>
          <thead><tr><th>When</th><th>SKU</th><th>Ingredient</th><th>Kind</th><th>Delta</th><th>Reason</th><th>Reference</th><th>By</th></tr></thead>
          <tbody>${state.movements.map((m) => `
            <tr>
              <td class="mono">${esc(m.created_at.slice(0, 16).replace('T', ' '))}</td>
              <td class="mono">${esc(m.sku)}</td>
              <td>${esc(m.ingredient_name)}</td>
              <td><span class="pill-status is-${m.kind === 'out' ? 'out_kind' : esc(m.kind)}">${esc(m.kind)}</span></td>
              <td class="mono">${m.quantity > 0 ? '+' : ''}${fmtQty(m.quantity)} ${esc(m.unit)}</td>
              <td>${esc(m.reason || '—')}</td>
              <td class="mono">${esc(m.reference || '—')}</td>
              <td>${esc(m.created_by_name)}</td>
            </tr>`).join('')}</tbody>
        </table>` : '<div class="state-box">No movements match this filter.</div>';
    } catch (err) {
      $('#movementsTableWrap').innerHTML = `<div class="state-box">${esc(err.message)}</div>`;
    }
  }

  async function loadPurchases() {
    if (!isStaff()) return;
    try {
      const data = await api('/api/admin/purchases');
      state.purchases = data.items || [];
      $('#purchasesHost').innerHTML = state.purchases.length ? state.purchases.map((p) => `
        <article class="po-card">
          <div class="po-card__head">
            <div>
              <strong class="mono">${esc(p.po_number)}</strong> · ${esc(p.supplier_name)}
              <small style="margin-left:8px;color:#5A6B77">${esc(p.ordered_date)}</small>
            </div>
            <div class="filter-row">
              <span class="pill-status is-${esc(p.status)}">${esc(p.status)}</span>
              <strong class="mono">${cents(p.total_cents)}</strong>
              ${p.status === 'ordered' ? `<button class="btn btn--orange btn--sm" type="button" data-receive-po="${p.id}">Receive Shipment</button>` : ''}
            </div>
          </div>
          <table>
            <thead><tr><th>SKU</th><th>Ingredient</th><th>Qty</th><th>Unit Cost</th><th>Line Total</th></tr></thead>
            <tbody>${p.items.map((l) => `
              <tr>
                <td class="mono">${esc(l.sku)}</td>
                <td>${esc(l.ingredient_name)}</td>
                <td class="mono">${fmtQty(l.quantity)} ${esc(l.unit)}</td>
                <td class="mono">${cents(l.unit_cost_cents)}</td>
                <td class="mono">${cents(l.line_cents)}</td>
              </tr>`).join('')}</tbody>
          </table>
          ${p.notes ? `<small style="color:#5A6B77">Note: ${esc(p.notes)}</small>` : ''}
        </article>`).join('') : '<div class="state-box">No purchase orders recorded.</div>';
    } catch (err) {
      $('#purchasesHost').innerHTML = `<div class="state-box">${esc(err.message)}</div>`;
    }
  }

  function appendPoLine(ingId = '', qty = 5, costCents = 1000) {
    const row = document.createElement('div');
    row.className = 'po-line-row';
    const opts = state.ingredients.map((i) => `<option value="${i.id}" ${i.id === Number(ingId) ? 'selected' : ''}>${esc(i.sku)} · ${esc(i.name)}</option>`).join('');
    row.innerHTML = `
      <select data-po-ing aria-label="Ingredient">${opts}</select>
      <input type="number" step="0.1" min="0.1" value="${qty}" data-po-qty aria-label="Quantity" placeholder="Qty">
      <input type="number" min="0" value="${costCents}" data-po-cost aria-label="Unit cost cents" placeholder="Cents">
      <button class="btn btn--danger btn--sm" type="button" data-remove-po-line>×</button>
    `;
    $('#poLinesHost').appendChild(row);
  }

  // ---- Admin Master CRUD ----
  async function loadAdminDir() {
    if (!isAdmin()) return;
    try {
      const [ings, sups] = await Promise.all([api('/api/admin/ingredients'), api('/api/admin/suppliers')]);
      state.adminIngredients = ings.items || [];
      state.adminSuppliers = sups.items || [];
      $('#adminIngsWrap').innerHTML = `
        <table>
          <thead><tr><th>SKU</th><th>Name</th><th>On Hand</th><th>Actions</th></tr></thead>
          <tbody>${state.adminIngredients.map((i) => `
            <tr>
              <td class="mono">${esc(i.sku)}</td>
              <td>${esc(i.name)}</td>
              <td class="mono">${fmtQty(i.current_qty)} ${esc(i.unit)}</td>
              <td>
                <button class="btn btn--ghost btn--sm" type="button" data-edit-ing="${i.id}">Edit</button>
                <button class="btn btn--danger btn--sm" type="button" data-del-ing="${i.id}">Del</button>
              </td>
            </tr>`).join('')}</tbody>
        </table>`;
      $('#adminSupsWrap').innerHTML = `
        <table>
          <thead><tr><th>Supplier</th><th>Lead</th><th>Actions</th></tr></thead>
          <tbody>${state.adminSuppliers.map((s) => `
            <tr>
              <td>${esc(s.name)}</td>
              <td class="mono">${s.lead_days}d</td>
              <td><button class="btn btn--danger btn--sm" type="button" data-del-sup="${s.id}">Del</button></td>
            </tr>`).join('')}</tbody>
        </table>`;
    } catch (err) {
      toast(err.message, true);
    }
  }

  // ---- Events ----
  $('#navToggle').addEventListener('click', () => {
    const open = $('#headNav').classList.toggle('is-open');
    $('#navToggle').setAttribute('aria-expanded', String(open));
  });
  $$('.head-nav .tab').forEach((btn) => btn.addEventListener('click', () => switchView(btn.dataset.view)));

  $('#stockSearch').addEventListener('input', renderInventoryTable);
  $('#categoryFilter').addEventListener('change', renderInventoryTable);
  $('#statusFilter').addEventListener('change', renderInventoryTable);
  $('#moveKindFilter').addEventListener('change', loadMovements);

  function openMoveModal(ingredientId = null, defaultQty = '') {
    const f = $('#moveForm');
    f.reset();
    showFieldErrors(f);
    setStatus($('#moveStatus'));
    if (ingredientId) f.elements.ingredient_id.value = String(ingredientId);
    if (defaultQty) f.elements.quantity.value = String(defaultQty);
    $('#moveDialog').showModal();
  }

  $('#openMoveBtn').addEventListener('click', () => openMoveModal());
  $('#openMoveBtn2').addEventListener('click', () => openMoveModal());
  $('#alertCards').addEventListener('click', (e) => {
    const b = e.target.closest('[data-quick-restock]');
    if (b) openMoveModal(b.dataset.quickRestock, b.dataset.deficit);
  });
  $('#inventoryTableWrap').addEventListener('click', (e) => {
    const b = e.target.closest('[data-move-ing]');
    if (b) openMoveModal(b.dataset.moveIng);
  });

  $('#moveForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    showFieldErrors(f);
    setStatus($('#moveStatus'));
    try {
      await api('/api/stock/movements', {
        method: 'POST',
        body: JSON.stringify({
          ingredient_id: Number(f.elements.ingredient_id.value),
          kind: f.elements.kind.value,
          quantity: Number(f.elements.quantity.value),
          reason: f.elements.reason.value,
          reference: f.elements.reference.value,
        }),
      });
      $('#moveDialog').close();
      await loadPublicOverview();
      if (state.view === 'movements') await loadMovements();
      toast('Stock movement recorded.');
    } catch (err) {
      showFieldErrors(f, err.fields);
      setStatus($('#moveStatus'), err.message, 'error');
    }
  });

  // Purchase orders
  $('#openPoBtn').addEventListener('click', () => {
    const f = $('#poForm');
    f.reset();
    showFieldErrors(f);
    setStatus($('#poStatus'));
    f.elements.ordered_date.value = new Date().toISOString().slice(0, 10);
    $('#poLinesHost').innerHTML = '';
    appendPoLine();
    $('#poDialog').showModal();
  });
  $('#addPoLineBtn').addEventListener('click', () => appendPoLine());
  $('#poLinesHost').addEventListener('click', (e) => {
    const rm = e.target.closest('[data-remove-po-line]');
    if (rm && $('#poLinesHost').children.length > 1) rm.closest('.po-line-row').remove();
  });
  $('#poForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    showFieldErrors(f);
    setStatus($('#poStatus'));
    const items = $$('.po-line-row', $('#poLinesHost')).map((row) => ({
      ingredient_id: Number($('[data-po-ing]', row).value),
      quantity: Number($('[data-po-qty]', row).value),
      unit_cost_cents: Number($('[data-po-cost]', row).value),
    }));
    try {
      await api('/api/admin/purchases', {
        method: 'POST',
        body: JSON.stringify({
          po_number: f.elements.po_number.value,
          supplier_id: Number(f.elements.supplier_id.value),
          ordered_date: f.elements.ordered_date.value || null,
          notes: f.elements.notes.value,
          items,
        }),
      });
      $('#poDialog').close();
      await Promise.all([loadPurchases(), loadPublicOverview()]);
      toast('Purchase order created.');
    } catch (err) {
      showFieldErrors(f, err.fields);
      setStatus($('#poStatus'), err.message, 'error');
    }
  });
  $('#purchasesHost').addEventListener('click', async (e) => {
    const rec = e.target.closest('[data-receive-po]');
    if (!rec) return;
    try {
      await api(`/api/admin/purchases/${rec.dataset.receivePo}/receive`, { method: 'POST' });
      await Promise.all([loadPurchases(), loadPublicOverview()]);
      toast('Shipment received into stock.');
    } catch (err) { toast(err.message, true); }
  });

  // Admin master CRUD
  $('#newIngBtn').addEventListener('click', () => {
    const f = $('#ingForm');
    f.reset();
    f.elements.id.value = '';
    showFieldErrors(f);
    setStatus($('#ingStatus'));
    $('#ingModalTitle').textContent = 'New Ingredient';
    $('#ingDialog').showModal();
  });
  $('#adminIngsWrap').addEventListener('click', async (e) => {
    const ed = e.target.closest('[data-edit-ing]');
    const del = e.target.closest('[data-del-ing]');
    if (ed) {
      const i = state.adminIngredients.find((x) => x.id === Number(ed.dataset.editIng));
      if (!i) return;
      const f = $('#ingForm');
      f.elements.id.value = i.id;
      f.elements.sku.value = i.sku;
      f.elements.name.value = i.name;
      f.elements.category.value = i.category;
      f.elements.unit.value = i.unit;
      f.elements.unit_cost_cents.value = i.unit_cost_cents;
      f.elements.current_qty.value = i.current_qty;
      f.elements.par_level.value = i.par_level;
      f.elements.supplier_id.value = i.supplier_id || '';
      showFieldErrors(f);
      setStatus($('#ingStatus'));
      $('#ingModalTitle').textContent = `Edit ${i.sku}`;
      $('#ingDialog').showModal();
    } else if (del) {
      try {
        await api(`/api/admin/ingredients/${del.dataset.delIng}`, { method: 'DELETE' });
        await Promise.all([loadAdminDir(), loadPublicOverview()]);
        toast('Ingredient deleted.');
      } catch (err) { toast(err.message, true); }
    }
  });
  $('#ingForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    showFieldErrors(f);
    setStatus($('#ingStatus'));
    const id = f.elements.id.value;
    const payload = {
      sku: f.elements.sku.value,
      name: f.elements.name.value,
      category: f.elements.category.value,
      unit: f.elements.unit.value,
      unit_cost_cents: Number(f.elements.unit_cost_cents.value || 0),
      current_qty: Number(f.elements.current_qty.value || 0),
      par_level: Number(f.elements.par_level.value || 0),
      supplier_id: f.elements.supplier_id.value ? Number(f.elements.supplier_id.value) : null,
    };
    try {
      await api(id ? `/api/admin/ingredients/${id}` : '/api/admin/ingredients', {
        method: id ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      });
      $('#ingDialog').close();
      await Promise.all([loadAdminDir(), loadPublicOverview()]);
      toast(id ? 'Ingredient updated.' : 'Ingredient created.');
    } catch (err) {
      showFieldErrors(f, err.fields);
      setStatus($('#ingStatus'), err.message, 'error');
    }
  });

  $('#newSupBtn').addEventListener('click', () => {
    const f = $('#supForm');
    f.reset();
    showFieldErrors(f);
    setStatus($('#supStatus'));
    $('#supDialog').showModal();
  });
  $('#supForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    showFieldErrors(f);
    setStatus($('#supStatus'));
    try {
      await api('/api/admin/suppliers', {
        method: 'POST',
        body: JSON.stringify({
          name: f.elements.name.value,
          contact: f.elements.contact.value,
          email: f.elements.email.value,
          lead_days: Number(f.elements.lead_days.value || 3),
        }),
      });
      $('#supDialog').close();
      await Promise.all([loadAdminDir(), loadPublicOverview()]);
      toast('Supplier created.');
    } catch (err) {
      showFieldErrors(f, err.fields);
      setStatus($('#supStatus'), err.message, 'error');
    }
  });
  $('#adminSupsWrap').addEventListener('click', async (e) => {
    const del = e.target.closest('[data-del-sup]');
    if (!del) return;
    try {
      await api(`/api/admin/suppliers/${del.dataset.delSup}`, { method: 'DELETE' });
      await Promise.all([loadAdminDir(), loadPublicOverview()]);
      toast('Supplier deleted.');
    } catch (err) { toast(err.message, true); }
  });

  // Auth
  $('#printStockBtn')?.addEventListener('click', () => window.print());
  $('#authOpenBtn').addEventListener('click', () => $('#authDialog').showModal());
  $('#bannerSignInBtn').addEventListener('click', () => $('#authDialog').showModal());
  $$('[data-demo-role]').forEach((btn) => btn.addEventListener('click', () => {
    const [email, password] = DEMO_CREDS[btn.dataset.demoRole];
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
      await loadPublicOverview();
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
    renderAlerts();
    renderInventoryTable();
    toast('Signed out.');
  });

  $$('[data-close]').forEach((btn) => btn.addEventListener('click', () => $('#' + btn.dataset.close).close()));

  async function init() {
    try {
      await api('/api/csrf');
      const sess = await api('/api/auth/session');
      state.user = sess.user;
      state.csrf = sess.csrf_token || state.csrf;
      syncAuthUI();
      await loadPublicOverview();
    } catch (err) {
      toast(err.message, true);
    }
  }

  init();
})();
