/* Grand Table Catering — Quotation Calculator & Staged Pipeline Client (Vanilla ES6+) */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
  const cents = (n) => '$' + (Number(n || 0) / 100).toFixed(2);

  const DEMO_CREDS = {
    staff: ['staff@minibuild.local', 'StaffPass123!'],
    admin: ['admin@minibuild.local', 'AdminPass123!'],
  };

  const state = {
    csrf: '',
    user: null,
    packages: [],
    addons: [],
    deskTab: 'quotes',
    quotes: [],
    customers: [],
    adminPackages: [],
    adminAddons: [],
  };

  let toastTimer;
  function toast(msg, isError = false) {
    const el = $('#liveToast');
    el.textContent = msg;
    el.style.borderColor = isError ? '#9E3024' : '#C4A157';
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
    const mapNames = { name: 'customer_name', email: 'customer_email', phone: 'customer_phone', company: 'customer_company' };
    Object.entries(fields).forEach(([name, msg]) => {
      const targetName = form.elements[name] ? name : mapNames[name];
      const input = targetName ? form.elements[targetName] : null;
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
    $('#navWorkflow').hidden = !isStaff();
    $('#workflowDesk').hidden = !isStaff();
    $('#tabPackages').hidden = !isAdmin();
    $('#tabAddons').hidden = !isAdmin();
  }

  // ---- Catalogue & Live Calculator ----
  async function loadCatalogue() {
    const data = await api('/api/catalogue');
    state.packages = data.packages || [];
    state.addons = data.addons || [];

    const pkgSel = $('#pkgSelect');
    const prev = pkgSel.value;
    pkgSel.innerHTML = state.packages.map((p) => (
      `<option value="${esc(p.code)}">${esc(p.name)} (${cents(p.per_guest_cents)}/guest)</option>`
    )).join('');
    if (prev && state.packages.some((p) => p.code === prev)) pkgSel.value = prev;

    $('#addonsGrid').innerHTML = state.addons.map((a) => `
      <label class="addon-opt">
        <input type="checkbox" name="addon_code" value="${esc(a.code)}">
        <span>${esc(a.name)} <small class="mono">(${cents(a.price_cents)}${a.pricing_mode === 'per_guest' ? '/g' : ''})</small></span>
      </label>`).join('');

    renderPackages();
    await calculateLiveQuote();
  }

  function renderPackages() {
    const selectedCode = $('#pkgSelect').value;
    $('#packageGrid').innerHTML = state.packages.length ? state.packages.map((p) => `
      <article class="pkg-card ${p.code === selectedCode ? 'is-selected' : ''}">
        <img src="/media/${esc(p.image || 'catering.jpg')}" alt="${esc(p.name)}" loading="lazy">
        <div class="pkg-card__body">
          <h3>${esc(p.name)}</h3>
          <p class="pkg-card__desc">${esc(p.description)}</p>
          <small class="mono" style="color:#64695D">${p.min_guests}–${p.max_guests} guests · Setup ${cents(p.setup_cents)}</small>
          <div class="pkg-card__foot">
            <span class="pkg-card__price">${cents(p.per_guest_cents)} / guest</span>
            <a class="btn btn--sm" href="#builder" data-pick-pkg="${esc(p.code)}">Select</a>
          </div>
        </div>
      </article>`).join('') : '<div class="state-box">No active catering packages.</div>';
  }

  function currentQuoteParams() {
    const f = $('#quoteForm');
    return {
      package_code: f.elements.package_code.value,
      guests: Number(f.elements.guests.value || 40),
      event_date: f.elements.event_date.value,
      addon_codes: $$('input[name="addon_code"]:checked', f).map((c) => c.value),
    };
  }

  async function calculateLiveQuote() {
    const params = currentQuoteParams();
    if (!params.package_code || !params.event_date) return;
    const pkg = state.packages.find((p) => p.code === params.package_code);
    if (pkg) {
      const gInput = $('#quoteForm').elements.guests;
      gInput.min = String(pkg.min_guests);
      gInput.max = String(pkg.max_guests);
      if (params.guests < pkg.min_guests) params.guests = Number(gInput.value = String(pkg.min_guests));
      if (params.guests > pkg.max_guests) params.guests = Number(gInput.value = String(pkg.max_guests));
      $('#guestLabel').textContent = String(params.guests);
    }
    try {
      const b = await api('/api/quotes/calculate', { method: 'POST', body: JSON.stringify(params) });
      $('#sheetTitle').textContent = `${pkg ? pkg.name : 'Quote'} · ${params.guests} guests`;
      $('#sheetLines').innerHTML = (b.lines || []).map((l) => `
        <div class="sheet__line"><span>${esc(l.label)}</span><span>${cents(l.line_cents)}</span></div>
      `).join('');
      $('#sheetSub').textContent = cents(b.subtotal_cents);
      $('#sheetSetup').textContent = cents(b.setup_cents);
      $('#sheetTotal').textContent = cents(b.total_cents);
    } catch { /* ignore out-of-range transient input */ }
  }

  function renderQuoteCard(q) {
    const stages = ['enquiry', 'quoted', 'approved', 'in_progress', 'completed'];
    const curIdx = stages.indexOf(q.stage);
    const railHtml = q.stage === 'declined'
      ? '<div class="stage-pill is-declined" style="margin:10px 0">Quote Declined</div>'
      : `<div class="stage-rail" aria-label="Quotation progress">${stages.map((s, idx) => {
          const cls = idx < curIdx ? 'is-done' : idx === curIdx ? 'is-current' : '';
          return `<div class="stage-step ${cls}">${esc(s.replace('_', ' '))}</div>`;
        }).join('')}</div>`;
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap">
        <strong class="mono">${esc(q.code)}</strong>
        <div style="display:flex;align-items:center;gap:8px">
          <button class="btn btn--sm" type="button" data-print-quote>Print / PDF Quote</button>
          <span class="stage-pill is-${esc(q.stage)}">${esc(q.stage.replace('_', ' '))}</span>
        </div>
      </div>
      ${railHtml}
      <p style="margin:0 0 8px"><strong>${esc(q.package?.name || '')}</strong> · ${q.guests} guests on ${esc(q.event_date)} · <strong>${cents(q.total_cents)}</strong></p>
      <div class="sheet__lines">${(q.line_items || []).map((l) => `<div class="sheet__line"><span>${esc(l.label)}</span><span>${cents(l.line_cents)}</span></div>`).join('')}</div>
      <div style="border-top:1px solid var(--line);padding-top:10px;font-size:12px">
        <strong>Stage History:</strong>
        ${(q.stage_logs || []).map((log) => `<div>${esc(log.to_stage)} — ${esc(log.note || 'Updated')}</div>`).join('')}
      </div>`;
  }

  // ---- Operations Desk ----
  async function loadDesk() {
    if (!isStaff()) return;
    $$('#deskTabs .tab').forEach((t) => t.classList.toggle('is-active', t.dataset.deskTab === state.deskTab));
    const pane = $('#deskPane');
    try {
      if (state.deskTab === 'quotes') {
        const data = await api('/api/admin/quotes');
        state.quotes = data.items || [];
        pane.innerHTML = `<div style="display:flex;justify-content:flex-end;margin-bottom:12px"><a class="btn btn--olive btn--sm" href="/api/admin/quotes/export.csv">Export Quotes CSV ↗</a></div>
        <div class="table-wrap"><table>
          <thead><tr><th>Code</th><th>Client</th><th>Event</th><th>Total</th><th>Stage</th><th>Workflow</th></tr></thead>
          <tbody>${state.quotes.map((q) => `
            <tr>
              <td class="mono">${esc(q.code)}</td>
              <td>${esc(q.customer?.name || '')}<br><small>${esc(q.customer?.company || q.customer?.email || '')}</small></td>
              <td>${esc(q.package?.name || '')} (${q.guests}g · ${esc(q.event_date)})</td>
              <td class="mono">${cents(q.total_cents)}</td>
              <td><span class="stage-pill is-${esc(q.stage)}">${esc(q.stage.replace('_', ' '))}</span></td>
              <td>${q.allowed_transitions.length ? `<button class="btn btn--sm" type="button" data-open-stage="${q.id}">Advance</button>` : 'Final'}</td>
            </tr>`).join('')}</tbody>
        </table></div>`;
      } else if (state.deskTab === 'customers') {
        const data = await api('/api/admin/customers');
        state.customers = data.items || [];
        pane.innerHTML = `<div class="table-wrap"><table>
          <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Company</th></tr></thead>
          <tbody>${state.customers.map((c) => `
            <tr><td>${esc(c.name)}</td><td class="mono">${esc(c.email)}</td><td>${esc(c.phone || '—')}</td><td>${esc(c.company || '—')}</td></tr>
          `).join('')}</tbody>
        </table></div>`;
      } else if (state.deskTab === 'packages' && isAdmin()) {
        const data = await api('/api/admin/packages');
        state.adminPackages = data.items || [];
        pane.innerHTML = `<div style="margin-bottom:12px"><button class="btn btn--olive btn--sm" type="button" id="newPkgBtn">+ New Package</button></div>
        <div class="table-wrap"><table>
          <thead><tr><th>Code</th><th>Name</th><th>Per Guest</th><th>Setup</th><th>Guests</th><th>Actions</th></tr></thead>
          <tbody>${state.adminPackages.map((p) => `
            <tr>
              <td class="mono">${esc(p.code)}</td>
              <td>${esc(p.name)}</td>
              <td class="mono">${cents(p.per_guest_cents)}</td>
              <td class="mono">${cents(p.setup_cents)}</td>
              <td class="mono">${p.min_guests}–${p.max_guests}</td>
              <td>
                <button class="btn btn--sm" type="button" data-edit-pkg="${p.id}">Edit</button>
                <button class="btn btn--danger btn--sm" type="button" data-del-pkg="${p.id}">Del</button>
              </td>
            </tr>`).join('')}</tbody>
        </table></div>`;
      } else if (state.deskTab === 'addons' && isAdmin()) {
        const data = await api('/api/admin/addons');
        state.adminAddons = data.items || [];
        pane.innerHTML = `<div style="margin-bottom:12px"><button class="btn btn--olive btn--sm" type="button" id="newAddonBtn">+ New Add-On</button></div>
        <div class="table-wrap"><table>
          <thead><tr><th>Code</th><th>Name</th><th>Price</th><th>Mode</th><th>Actions</th></tr></thead>
          <tbody>${state.adminAddons.map((a) => `
            <tr>
              <td class="mono">${esc(a.code)}</td>
              <td>${esc(a.name)}</td>
              <td class="mono">${cents(a.price_cents)}</td>
              <td>${esc(a.pricing_mode)}</td>
              <td><button class="btn btn--danger btn--sm" type="button" data-del-addon="${a.id}">Del</button></td>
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

  $('#packageGrid').addEventListener('click', (e) => {
    const pick = e.target.closest('[data-pick-pkg]');
    if (!pick) return;
    $('#pkgSelect').value = pick.dataset.pickPkg;
    renderPackages();
    calculateLiveQuote();
  });
  $('#quoteForm').addEventListener('input', (e) => {
    if (['package_code', 'guests', 'event_date', 'addon_code'].includes(e.target.name)) {
      if (e.target.name === 'package_code') renderPackages();
      calculateLiveQuote();
    }
  });
  $('#quoteForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    showFieldErrors(f);
    setStatus($('#quoteStatus'));
    const params = currentQuoteParams();
    try {
      const data = await api('/api/quotes', {
        method: 'POST',
        body: JSON.stringify({
          ...params,
          notes: f.elements.notes.value,
          customer: {
            name: f.elements.customer_name.value,
            email: f.elements.customer_email.value,
            phone: f.elements.customer_phone.value,
            company: f.elements.customer_company.value,
          },
        }),
      });
      $('#trackForm').elements.code.value = data.quote.code;
      $('#trackResult').innerHTML = renderQuoteCard(data.quote);
      await loadDesk();
      toast(`Quotation ${data.quote.code} submitted!`);
    } catch (err) {
      showFieldErrors(f, err.fields);
      setStatus($('#quoteStatus'), err.message, 'error');
    }
  });

  $('#trackForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    showFieldErrors(f);
    setStatus($('#trackStatus'));
    const code = f.elements.code.value.trim();
    if (!code) return;
    try {
      const data = await api(`/api/quotes/${encodeURIComponent(code)}`);
      $('#trackResult').innerHTML = renderQuoteCard(data.quote);
    } catch (err) {
      setStatus($('#trackStatus'), err.message, 'error');
    }
  });

  $('#trackResult').addEventListener('click', (e) => {
    if (e.target.closest('[data-print-quote]')) window.print();
  });

  $('#deskTabs').addEventListener('click', (e) => {
    const tab = e.target.closest('[data-desk-tab]');
    if (!tab) return;
    state.deskTab = tab.dataset.deskTab;
    loadDesk();
  });

  $('#deskPane').addEventListener('click', async (e) => {
    const st = e.target.closest('[data-open-stage]');
    if (st) {
      const q = state.quotes.find((x) => x.id === Number(st.dataset.openStage));
      if (!q) return;
      const f = $('#stageForm');
      f.reset();
      f.elements.quote_id.value = q.id;
      $('#stageQuoteCode').textContent = `${q.code} · CURRENT: ${q.stage}`;
      $('#stageSelect').innerHTML = q.allowed_transitions.map((s) => `<option value="${esc(s)}">${esc(s.replace('_', ' '))}</option>`).join('');
      setStatus($('#stageFormStatus'));
      $('#stageDialog').showModal();
      return;
    }
    if (e.target.closest('#newPkgBtn')) {
      const f = $('#packageForm');
      f.reset();
      f.elements.id.value = '';
      showFieldErrors(f);
      setStatus($('#pkgFormStatus'));
      $('#packageDialog').showModal();
      return;
    }
    const edP = e.target.closest('[data-edit-pkg]');
    if (edP) {
      const p = state.adminPackages.find((x) => x.id === Number(edP.dataset.editPkg));
      if (!p) return;
      const f = $('#packageForm');
      f.elements.id.value = p.id;
      f.elements.code.value = p.code;
      f.elements.name.value = p.name;
      f.elements.description.value = p.description;
      f.elements.per_guest_cents.value = p.per_guest_cents;
      f.elements.setup_cents.value = p.setup_cents;
      f.elements.min_guests.value = p.min_guests;
      f.elements.max_guests.value = p.max_guests;
      showFieldErrors(f);
      setStatus($('#pkgFormStatus'));
      $('#packageDialog').showModal();
      return;
    }
    const delP = e.target.closest('[data-del-pkg]');
    if (delP) {
      try {
        await api(`/api/admin/packages/${delP.dataset.delPkg}`, { method: 'DELETE' });
        await Promise.all([loadCatalogue(), loadDesk()]);
      } catch (err) { toast(err.message, true); }
      return;
    }
    if (e.target.closest('#newAddonBtn')) {
      const f = $('#addonForm');
      f.reset();
      showFieldErrors(f);
      setStatus($('#addonFormStatus'));
      $('#addonDialog').showModal();
      return;
    }
    const delA = e.target.closest('[data-del-addon]');
    if (delA) {
      try {
        await api(`/api/admin/addons/${delA.dataset.delAddon}`, { method: 'DELETE' });
        await Promise.all([loadCatalogue(), loadDesk()]);
      } catch (err) { toast(err.message, true); }
    }
  });

  $('#stageForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    setStatus($('#stageFormStatus'));
    try {
      await api(`/api/admin/quotes/${f.elements.quote_id.value}/stage`, {
        method: 'PATCH',
        body: JSON.stringify({ to_stage: f.elements.to_stage.value, note: f.elements.note.value }),
      });
      $('#stageDialog').close();
      await loadDesk();
      toast('Stage updated.');
    } catch (err) { setStatus($('#stageFormStatus'), err.message, 'error'); }
  });

  $('#packageForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    showFieldErrors(f);
    setStatus($('#pkgFormStatus'));
    const id = f.elements.id.value;
    try {
      await api(id ? `/api/admin/packages/${id}` : '/api/admin/packages', {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify({
          code: f.elements.code.value,
          name: f.elements.name.value,
          description: f.elements.description.value,
          per_guest_cents: Number(f.elements.per_guest_cents.value),
          setup_cents: Number(f.elements.setup_cents.value),
          min_guests: Number(f.elements.min_guests.value),
          max_guests: Number(f.elements.max_guests.value),
          image: 'catering.jpg',
        }),
      });
      $('#packageDialog').close();
      await Promise.all([loadCatalogue(), loadDesk()]);
    } catch (err) {
      showFieldErrors(f, err.fields);
      setStatus($('#pkgFormStatus'), err.message, 'error');
    }
  });

  $('#addonForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    showFieldErrors(f);
    setStatus($('#addonFormStatus'));
    try {
      await api('/api/admin/addons', {
        method: 'POST',
        body: JSON.stringify({
          code: f.elements.code.value,
          name: f.elements.name.value,
          price_cents: Number(f.elements.price_cents.value),
          pricing_mode: f.elements.pricing_mode.value,
        }),
      });
      $('#addonDialog').close();
      await Promise.all([loadCatalogue(), loadDesk()]);
    } catch (err) {
      showFieldErrors(f, err.fields);
      setStatus($('#addonFormStatus'), err.message, 'error');
    }
  });

  // Auth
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
      await loadDesk();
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
    $('#quoteForm').elements.event_date.value = new Date(Date.now() + 86400000 * 14).toISOString().slice(0, 10);
    try {
      await api('/api/csrf');
      const sess = await api('/api/auth/session');
      state.user = sess.user;
      state.csrf = sess.csrf_token || state.csrf;
      syncAuthUI();
      await Promise.all([loadCatalogue(), loadDesk()]);
    } catch (err) {
      toast(err.message, true);
    }
  }

  init();
})();
