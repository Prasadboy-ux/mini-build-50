/* Solstice Roast Club — Subscription, Billing & Renewal Client (Vanilla ES6+) */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
  const cents = (n) => '$' + (Number(n || 0) / 100).toFixed(2);

  const DEMO_CREDS = {
    customer: ['customer@minibuild.local', 'CustomerPass123!'],
    staff: ['staff@minibuild.local', 'StaffPass123!'],
    admin: ['admin@minibuild.local', 'AdminPass123!'],
  };

  const state = {
    csrf: '',
    user: null,
    authMode: 'login',
    products: [],
    plans: [],
    images: [],
    selectedProductId: null,
    selectedPlanId: null,
    mySubs: [],
    opsTab: 'subs',
    adminSubs: [],
    adminInvoices: [],
    adminProducts: [],
    adminPlans: [],
  };

  let toastTimer;
  function toast(msg, isError = false) {
    const el = $('#liveToast');
    el.textContent = msg;
    el.style.borderColor = isError ? '#E26D5C' : '#C99A54';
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
    $('#refreshSubsBtn').hidden = !signedIn;
    $('#navOps').hidden = !isStaff();
    $('#opsDesk').hidden = !isStaff();
    $('#opsTabCoffees').hidden = !isAdmin();
    $('#opsTabPlans').hidden = !isAdmin();
    $('#startSubBtn').textContent = signedIn ? 'Confirm Subscription' : 'Sign In & Subscribe';
  }

  // ---- Catalogue & Live Pricing Builder ----
  async function loadCatalog() {
    const data = await api('/api/catalog');
    state.products = data.products || [];
    state.plans = data.plans || [];
    state.images = data.images || [];
    $('#statRoasts').textContent = String(state.products.length);

    if (!state.selectedProductId && state.products.length) state.selectedProductId = state.products[0].id;
    if (!state.selectedPlanId && state.plans.length) state.selectedPlanId = state.plans[0].id;

    $('#planProductSelect').innerHTML = state.products.map((p) => (
      `<option value="${p.id}">${esc(p.name)} (${p.bag_size_g}g · ${cents(p.price_cents)})</option>`
    )).join('');
    if (state.selectedProductId) $('#planProductSelect').value = String(state.selectedProductId);

    $('#productImageSelect').innerHTML = state.images.map((img) => `<option value="${esc(img)}">${esc(img)}</option>`).join('');

    renderRoasts();
    renderPlanChoices();
    await updatePricingQuote();
  }

  function renderRoasts() {
    $('#roastGrid').innerHTML = state.products.length ? state.products.map((p) => `
      <article class="roast-card ${p.id === state.selectedProductId ? 'is-selected' : ''}">
        <div class="roast-card__media">
          <img src="/media/${esc(p.image)}" alt="${esc(p.name)} single-origin coffee" loading="lazy">
          <span class="roast-card__badge">${p.bag_size_g}g</span>
        </div>
        <div class="roast-card__body">
          <span class="roast-card__origin">${esc(p.origin)}</span>
          <h3>${esc(p.name)}</h3>
          <p class="roast-card__notes">${esc(p.notes)}</p>
          <div class="roast-card__foot">
            <strong class="roast-card__price">${cents(p.price_cents)}</strong>
            <a class="btn btn--sm" href="#builder" data-pick-roast="${p.id}">Select</a>
          </div>
        </div>
      </article>`).join('') : '<div class="state-box">No active coffees available right now.</div>';
  }

  function renderPlanChoices() {
    $('#planChoices').innerHTML = state.plans.map((pl) => `
      <button type="button" class="plan-choice ${pl.id === state.selectedPlanId ? 'is-active' : ''}" data-pick-plan="${pl.id}">
        <strong>${esc(pl.name)}</strong>
        <small>Every ${pl.cadence_days}d · Save ${pl.discount_percent}%</small>
      </button>`).join('');
  }

  async function updatePricingQuote() {
    if (!state.selectedProductId || !state.selectedPlanId) return;
    const prod = state.products.find((p) => p.id === state.selectedProductId);
    const plan = state.plans.find((pl) => pl.id === state.selectedPlanId);
    if (!prod || !plan) return;
    const qty = Math.max(1, Math.min(20, Number($('#builderForm').elements.quantity.value || 1)));
    try {
      const q = await api('/api/pricing', {
        method: 'POST',
        body: JSON.stringify({ product_id: prod.id, plan_id: plan.id, quantity: qty }),
      });
      $('#quoteCoffeeName').textContent = `${prod.name} × ${qty}`;
      $('#quotePlanDesc').textContent = `${plan.name} · ${plan.description}`;
      $('#quoteListPrice').textContent = cents(q.list_amount_cents);
      $('#quoteDiscPct').textContent = `${q.discount_percent}%`;
      $('#quoteSavings').textContent = `−${cents(q.savings_cents)}`;
      $('#quoteDates').textContent = `${q.period_start} → ${q.period_end}`;
      $('#quoteTotal').textContent = cents(q.amount_cents);
    } catch { /* ignore stale transient pricing fetch */ }
  }

  // ---- Member Subscriptions ----
  async function loadMySubscriptions() {
    const host = $('#memberContent');
    if (!state.user) {
      host.innerHTML = `<div class="state-box">
        <h3>Sign in to manage your deliveries</h3>
        <p style="margin:8px 0 16px;color:#6C5D68">Demo customer account has two seeded active subscriptions with invoice history.</p>
        <button class="btn btn--gold" type="button" id="memberSignInBtn">Sign In as Member</button>
      </div>`;
      return;
    }
    try {
      const data = await api('/api/subscriptions/me');
      state.mySubs = data.subscriptions || [];
      host.innerHTML = state.mySubs.length ? `<div class="sub-grid">${state.mySubs.map((s) => `
        <article class="sub-card">
          <div class="sub-card__head">
            <div>
              <span class="mono">${esc(s.code)}</span>
              <h3>${esc(s.product?.name || 'Coffee')} · ${s.quantity} × ${s.product?.bag_size_g || 250}g (${esc(s.grind)})</h3>
              <small style="color:#6C5D68">${esc(s.plan?.name || '')} · Next billing: ${esc(s.next_billing_date)}</small>
            </div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
              <span class="pill is-${esc(s.status)}">${esc(s.status)}</span>
              ${s.status === 'active' ? `<button class="btn btn--sm" type="button" data-sub-status="${s.id}" data-next="paused">Pause</button>` : ''}
              ${s.status === 'paused' ? `<button class="btn btn--gold btn--sm" type="button" data-sub-status="${s.id}" data-next="active">Resume</button>` : ''}
              ${s.status !== 'cancelled' ? `<button class="btn btn--danger btn--sm" type="button" data-sub-status="${s.id}" data-next="cancelled">Cancel</button>` : ''}
            </div>
          </div>
          <div class="sub-card__details">
            <div class="mini-list">
              <strong>Invoices (${s.invoices?.length || 0})</strong>
              ${(s.invoices || []).slice(-3).reverse().map((inv) => `
                <div class="mini-row"><span>${esc(inv.invoice_no)} (${esc(inv.period_start)})</span><span>${cents(inv.amount_cents)} · ${esc(inv.status)}</span></div>
              `).join('')}
            </div>
            <div class="mini-list">
              <strong>Dispatches (${s.orders?.length || 0})</strong>
              ${(s.orders || []).slice(-3).reverse().map((o) => `
                <div class="mini-row"><span>${esc(o.order_no)}</span><span class="pill is-${esc(o.status)}">${esc(o.status)}</span></div>
              `).join('')}
            </div>
          </div>
        </article>`).join('')}</div>` : '<div class="state-box">You have no subscriptions yet. Build one above!</div>';
    } catch (err) {
      host.innerHTML = `<div class="state-box">${esc(err.message)}</div>`;
    }
  }

  // ---- Operations & Admin Studio ----
  async function loadOpsDesk() {
    if (!isStaff()) return;
    $$('#opsTabs .tab').forEach((t) => t.classList.toggle('is-active', t.dataset.opsTab === state.opsTab));
    const pane = $('#opsPane');
    try {
      if (state.opsTab === 'subs') {
        const data = await api('/api/admin/subscriptions');
        state.adminSubs = data.items || [];
        pane.innerHTML = `<div class="table-wrap"><table>
          <thead><tr><th>Code</th><th>Member</th><th>Coffee &amp; Plan</th><th>Next Bill</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>${state.adminSubs.map((s) => `
            <tr>
              <td class="mono">${esc(s.code)}</td>
              <td>${esc(s.member?.name || '')}<br><small>${esc(s.member?.email || '')}</small></td>
              <td>${esc(s.product?.name || '')} × ${s.quantity} (${esc(s.plan?.name || '')})</td>
              <td class="mono">${esc(s.next_billing_date)}</td>
              <td><span class="pill is-${esc(s.status)}">${esc(s.status)}</span></td>
              <td>${s.status !== 'cancelled' ? `<button class="btn btn--gold btn--sm" type="button" data-renew-sub="${s.id}">Bill Renewal</button>` : '—'}</td>
            </tr>`).join('')}</tbody>
        </table></div>`;
      } else if (state.opsTab === 'invoices') {
        const data = await api('/api/admin/invoices');
        state.adminInvoices = data.items || [];
        pane.innerHTML = `<div style="display:flex;justify-content:flex-end;margin-bottom:12px"><a class="btn btn--gold btn--sm" href="/api/admin/invoices/export.csv">Export Invoices CSV ↗</a></div>
        <div class="table-wrap"><table>
          <thead><tr><th>Invoice</th><th>Subscription</th><th>Member</th><th>Period</th><th>Amount</th><th>Status</th></tr></thead>
          <tbody>${state.adminInvoices.map((i) => `
            <tr>
              <td class="mono">${esc(i.invoice_no)}</td>
              <td class="mono">${esc(i.subscription_code || '')}</td>
              <td>${esc(i.member?.email || '')}</td>
              <td class="mono">${esc(i.period_start)} → ${esc(i.period_end)}</td>
              <td class="mono">${cents(i.amount_cents)}</td>
              <td><span class="pill is-${esc(i.status)}">${esc(i.status)}</span></td>
            </tr>`).join('')}</tbody>
        </table></div>`;
      } else if (state.opsTab === 'coffees' && isAdmin()) {
        const data = await api('/api/admin/products');
        state.adminProducts = data.items || [];
        pane.innerHTML = `<div style="margin-bottom:12px"><button class="btn btn--gold btn--sm" type="button" id="newCoffeeBtn">+ New Coffee</button></div>
        <div class="table-wrap"><table>
          <thead><tr><th>Name</th><th>Origin</th><th>Bag</th><th>Price</th><th>Active</th><th>Actions</th></tr></thead>
          <tbody>${state.adminProducts.map((p) => `
            <tr>
              <td>${esc(p.name)}</td>
              <td>${esc(p.origin)}</td>
              <td class="mono">${p.bag_size_g}g</td>
              <td class="mono">${cents(p.price_cents)}</td>
              <td>${p.is_active ? 'yes' : 'no'}</td>
              <td>
                <button class="btn btn--sm" type="button" data-edit-coffee="${p.id}">Edit</button>
                <button class="btn btn--danger btn--sm" type="button" data-del-coffee="${p.id}">Del</button>
              </td>
            </tr>`).join('')}</tbody>
        </table></div>`;
      } else if (state.opsTab === 'plans' && isAdmin()) {
        const data = await api('/api/admin/plans');
        state.adminPlans = data.items || [];
        pane.innerHTML = `<div style="margin-bottom:12px"><button class="btn btn--gold btn--sm" type="button" id="newPlanBtn">+ New Plan</button></div>
        <div class="table-wrap"><table>
          <thead><tr><th>Plan</th><th>Cadence</th><th>Discount</th><th>Active</th><th>Actions</th></tr></thead>
          <tbody>${state.adminPlans.map((pl) => `
            <tr>
              <td>${esc(pl.name)}</td>
              <td class="mono">${pl.cadence_days}d</td>
              <td class="mono">${pl.discount_percent}%</td>
              <td>${pl.is_active ? 'yes' : 'no'}</td>
              <td>
                <button class="btn btn--sm" type="button" data-edit-plan="${pl.id}">Edit</button>
                <button class="btn btn--danger btn--sm" type="button" data-del-plan="${pl.id}">Del</button>
              </td>
            </tr>`).join('')}</tbody>
        </table></div>`;
      }
    } catch (err) {
      pane.innerHTML = `<div class="state-box">${esc(err.message)}</div>`;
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

  $('#roastGrid').addEventListener('click', (e) => {
    const pick = e.target.closest('[data-pick-roast]');
    if (!pick) return;
    state.selectedProductId = Number(pick.dataset.pickRoast);
    $('#planProductSelect').value = String(state.selectedProductId);
    renderRoasts();
    updatePricingQuote();
  });
  $('#planProductSelect').addEventListener('change', (e) => {
    state.selectedProductId = Number(e.target.value);
    renderRoasts();
    updatePricingQuote();
  });
  $('#planChoices').addEventListener('click', (e) => {
    const b = e.target.closest('[data-pick-plan]');
    if (!b) return;
    state.selectedPlanId = Number(b.dataset.pickPlan);
    renderPlanChoices();
    updatePricingQuote();
  });
  $('#builderForm').elements.quantity.addEventListener('input', updatePricingQuote);

  $('#builderForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    if (!state.user) {
      $('#authDialog').showModal();
      return;
    }
    showFieldErrors(f);
    setStatus($('#builderStatus'));
    try {
      const data = await api('/api/subscriptions', {
        method: 'POST',
        body: JSON.stringify({
          product_id: Number(f.elements.product_id.value),
          plan_id: state.selectedPlanId,
          grind: f.elements.grind.value,
          quantity: Number(f.elements.quantity.value),
        }),
      });
      toast(data.message);
      await Promise.all([loadMySubscriptions(), loadOpsDesk()]);
      $('#memberHub').scrollIntoView({ behavior: 'smooth' });
    } catch (err) {
      showFieldErrors(f, err.fields);
      setStatus($('#builderStatus'), err.message, 'error');
    }
  });

  $('#memberContent').addEventListener('click', async (e) => {
    if (e.target.closest('#memberSignInBtn')) { $('#authDialog').showModal(); return; }
    const btn = e.target.closest('[data-sub-status]');
    if (!btn) return;
    try {
      const data = await api(`/api/subscriptions/${btn.dataset.subStatus}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: btn.dataset.next }),
      });
      toast(data.message);
      await Promise.all([loadMySubscriptions(), loadOpsDesk()]);
    } catch (err) { toast(err.message, true); }
  });
  $('#refreshSubsBtn').addEventListener('click', loadMySubscriptions);

  $('#opsTabs').addEventListener('click', (e) => {
    const t = e.target.closest('[data-ops-tab]');
    if (!t) return;
    state.opsTab = t.dataset.opsTab;
    loadOpsDesk();
  });
  $('#opsPane').addEventListener('click', async (e) => {
    const ren = e.target.closest('[data-renew-sub]');
    if (ren) {
      try {
        const data = await api(`/api/admin/subscriptions/${ren.dataset.renewSub}/renew`, { method: 'POST' });
        toast(data.message);
        await Promise.all([loadOpsDesk(), loadMySubscriptions()]);
      } catch (err) { toast(err.message, true); }
      return;
    }
    if (e.target.closest('#newCoffeeBtn')) {
      const f = $('#productForm');
      f.reset();
      f.elements.id.value = '';
      f.elements.is_active.checked = true;
      showFieldErrors(f);
      setStatus($('#productFormStatus'));
      $('#productDialogTitle').textContent = 'New Coffee Lot';
      $('#productDialog').showModal();
      return;
    }
    const edC = e.target.closest('[data-edit-coffee]');
    if (edC) {
      const p = state.adminProducts.find((x) => x.id === Number(edC.dataset.editCoffee));
      if (!p) return;
      const f = $('#productForm');
      f.elements.id.value = p.id;
      f.elements.name.value = p.name;
      f.elements.origin.value = p.origin;
      f.elements.notes.value = p.notes;
      f.elements.bag_size_g.value = p.bag_size_g;
      f.elements.price_cents.value = p.price_cents;
      f.elements.image.value = p.image;
      f.elements.sort_order.value = p.sort_order;
      f.elements.is_active.checked = !!p.is_active;
      showFieldErrors(f);
      setStatus($('#productFormStatus'));
      $('#productDialogTitle').textContent = `Edit ${p.name}`;
      $('#productDialog').showModal();
      return;
    }
    const delC = e.target.closest('[data-del-coffee]');
    if (delC) {
      try {
        await api(`/api/admin/products/${delC.dataset.delCoffee}`, { method: 'DELETE' });
        await Promise.all([loadCatalog(), loadOpsDesk()]);
        toast('Coffee deleted.');
      } catch (err) { toast(err.message, true); }
      return;
    }
    if (e.target.closest('#newPlanBtn')) {
      const f = $('#planForm');
      f.reset();
      f.elements.id.value = '';
      f.elements.is_active.checked = true;
      showFieldErrors(f);
      setStatus($('#planFormStatus'));
      $('#planDialogTitle').textContent = 'New Subscription Plan';
      $('#planDialog').showModal();
      return;
    }
    const edP = e.target.closest('[data-edit-plan]');
    if (edP) {
      const pl = state.adminPlans.find((x) => x.id === Number(edP.dataset.editPlan));
      if (!pl) return;
      const f = $('#planForm');
      f.elements.id.value = pl.id;
      f.elements.name.value = pl.name;
      f.elements.cadence_days.value = pl.cadence_days;
      f.elements.discount_percent.value = pl.discount_percent;
      f.elements.description.value = pl.description;
      f.elements.sort_order.value = pl.sort_order;
      f.elements.is_active.checked = !!pl.is_active;
      showFieldErrors(f);
      setStatus($('#planFormStatus'));
      $('#planDialogTitle').textContent = `Edit ${pl.name}`;
      $('#planDialog').showModal();
      return;
    }
    const delP = e.target.closest('[data-del-plan]');
    if (delP) {
      try {
        await api(`/api/admin/plans/${delP.dataset.delPlan}`, { method: 'DELETE' });
        await Promise.all([loadCatalog(), loadOpsDesk()]);
        toast('Plan deleted.');
      } catch (err) { toast(err.message, true); }
    }
  });

  $('#productForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    showFieldErrors(f);
    setStatus($('#productFormStatus'));
    const id = f.elements.id.value;
    try {
      await api(id ? `/api/admin/products/${id}` : '/api/admin/products', {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify({
          name: f.elements.name.value,
          origin: f.elements.origin.value,
          notes: f.elements.notes.value,
          bag_size_g: Number(f.elements.bag_size_g.value || 250),
          price_cents: Number(f.elements.price_cents.value || 1500),
          image: f.elements.image.value,
          sort_order: Number(f.elements.sort_order.value || 0),
          is_active: f.elements.is_active.checked,
        }),
      });
      $('#productDialog').close();
      await Promise.all([loadCatalog(), loadOpsDesk()]);
      toast('Coffee saved.');
    } catch (err) {
      showFieldErrors(f, err.fields);
      setStatus($('#productFormStatus'), err.message, 'error');
    }
  });

  $('#planForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    showFieldErrors(f);
    setStatus($('#planFormStatus'));
    const id = f.elements.id.value;
    try {
      await api(id ? `/api/admin/plans/${id}` : '/api/admin/plans', {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify({
          name: f.elements.name.value,
          cadence_days: Number(f.elements.cadence_days.value || 14),
          discount_percent: Number(f.elements.discount_percent.value || 0),
          description: f.elements.description.value,
          sort_order: Number(f.elements.sort_order.value || 0),
          is_active: f.elements.is_active.checked,
        }),
      });
      $('#planDialog').close();
      await Promise.all([loadCatalog(), loadOpsDesk()]);
      toast('Plan saved.');
    } catch (err) {
      showFieldErrors(f, err.fields);
      setStatus($('#planFormStatus'), err.message, 'error');
    }
  });

  // Auth
  $('#authOpenBtn').addEventListener('click', () => $('#authDialog').showModal());
  $$('[data-auth-mode]').forEach((btn) => btn.addEventListener('click', () => {
    state.authMode = btn.dataset.authMode;
    $$('[data-auth-mode]').forEach((b) => b.classList.toggle('is-active', b === btn));
    const isReg = state.authMode === 'register';
    $('#nameField').hidden = !isReg;
    $('#demoBar').hidden = isReg;
    $('#authSubmitBtn').textContent = isReg ? 'Create Member Account' : 'Sign In';
    showFieldErrors($('#authForm'));
    setStatus($('#authStatus'));
  }));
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
    const isReg = state.authMode === 'register';
    const payload = { email: f.elements.email.value, password: f.elements.password.value };
    if (isReg) payload.name = f.elements.name.value;
    try {
      const data = await api(isReg ? '/api/auth/register' : '/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      state.user = data.user;
      $('#authDialog').close();
      syncAuthUI();
      await Promise.all([loadMySubscriptions(), loadOpsDesk()]);
      toast(`Welcome, ${state.user.name}`);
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
    await loadMySubscriptions();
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
      await Promise.all([loadCatalog(), loadMySubscriptions(), loadOpsDesk()]);
    } catch (err) {
      toast(err.message, true);
    }
  }

  init();
})();
