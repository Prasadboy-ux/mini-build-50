/* The Marble Room — live availability, booking desk & house management client */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n ?? '').padStart(2, '0');
  const STATUSES = ['confirmed', 'seated', 'completed', 'cancelled'];
  const ZONES = ['Window Gallery', 'The Salon'];

  const state = {
    csrf: '',
    user: null,
    date: '',
    time: '18:30',
    party: 2,
    durationMin: 90,
    slots: [],
    pastSlots: [],
    tables: [],
    bookings: [],
    selectedTableId: null,
    adminTab: 'schedule',
    adminDate: '',
    editing: null,
    authMode: 'login',
  };

  const localISO = (offsetDays = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };
  const fmtDate = (iso) => {
    if (!iso) return '—';
    const [y, m, d] = iso.split('-').map(Number);
    if (!y || !m || !d) return iso;
    return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  };
  const addMinutes = (hhmm, mins) => {
    const [h, m] = hhmm.split(':').map(Number);
    const total = h * 60 + m + mins;
    return `${pad(Math.floor(total / 60) % 24)}:${pad(total % 60)}`;
  };

  let toastTimer;
  function toast(message, isError = false) {
    const el = $('#liveToast');
    el.textContent = message;
    el.style.borderLeftColor = isError ? '#9B4637' : '#A9844B';
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 4200);
  }

  function setStatus(el, message, kind = '') {
    el.textContent = message || '';
    el.className = 'form-status' + (kind ? ` is-${kind}` : '');
  }

  function showFieldErrors(form, fields = {}) {
    $$('[aria-invalid]', form).forEach((input) => input.removeAttribute('aria-invalid'));
    $$('.field-error', form).forEach((n) => n.remove());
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

  async function refreshSession() {
    try {
      const data = await api('/api/auth/session');
      state.user = data.user;
      state.csrf = data.csrf_token || state.csrf;
    } catch { state.user = null; }
    $('#deskTriggerText').textContent = state.user ? `Desk · ${state.user.role}` : 'Staff desk';
  }

  // ---- Availability & floor plan ----
  function renderDateChips() {
    const host = $('#dateChips');
    if (!host) return;
    const base = new Date();
    const chips = [];
    for (let i = 0; i < 5; i++) {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
      const iso = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      const label = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
      chips.push({ iso, label });
    }
    host.innerHTML = chips.map((c) => `
      <button type="button" class="date-chip ${state.date === c.iso ? 'is-active' : ''}" data-date="${c.iso}" aria-pressed="${state.date === c.iso}">${esc(c.label)}</button>
    `).join('');
  }

  function renderSlots() {
    renderDateChips();
    $('#dateInput').value = state.date;
    $('#partyInput').value = String(state.party);
    $('#timeSlots').innerHTML = state.slots.map((slot) => {
      const past = state.pastSlots.includes(slot);
      return `<button type="button" class="slot" data-time="${slot}" aria-pressed="${slot === state.time}"
        ${past ? 'disabled title="This seating has passed"' : ''}>${slot}</button>`;
    }).join('');
  }

  function renderFloorPlan() {
    const host = $('#floorPlan');
    if (!state.tables.length) {
      host.innerHTML = '<p class="empty-note">The room is not configured yet. Sign in to the staff desk to add tables.</p>';
      return;
    }
    const zones = [...new Set([...ZONES, ...state.tables.map((t) => t.zone)])];
    host.innerHTML = zones.map((zone) => {
      const tables = state.tables.filter((t) => t.zone === zone);
      if (!tables.length) return '';
      return `<section class="zone-panel" aria-label="${esc(zone)}">
        <div class="zone-head"><h4>${esc(zone)}</h4><span>${tables.length} TABLES</span></div>
        <div class="zone-tables">${tables.map((t) => {
          const chosen = t.id === state.selectedTableId;
          const stateText = t.available ? (chosen ? 'Selected' : 'Available') : esc(t.reason || 'Unavailable');
          return `<button type="button" class="table-card" data-table="${t.id}"
            aria-pressed="${chosen}" aria-label="Table ${pad(t.number)}, ${t.seats} seats, ${stateText}"
            ${t.available ? '' : 'disabled'} title="${esc(t.reason || 'Available for this seating')}">
            <span class="table-top"><span class="table-num">${pad(t.number)}</span>
              <svg class="table-ic" aria-hidden="true"><use href="#ic-table"></use></svg></span>
            <span class="table-meta">${t.seats} seats</span>
            <span class="table-state">${stateText}</span>
          </button>`;
        }).join('')}</div>
      </section>`;
    }).join('');
  }

  function renderBookedList() {
    $('#bookedDateLabel').textContent = state.date;
    const host = $('#bookedList');
    if (!state.bookings.length) {
      host.innerHTML = '<p class="empty-note">No reservations on the book for this date yet.</p>';
      return;
    }
    host.innerHTML = state.bookings.map((b) => `
      <div class="booked-row">
        <span><strong>${esc(b.code)}</strong> · ${esc(b.customer_name)} · Table ${pad(b.table_number)} · ${b.party_size} guests</span>
        <span class="booked-time">${esc(b.start_time)}</span>
        <span class="status-pill is-${esc(b.status)}">${esc(b.status)}</span>
      </div>`).join('');
  }

  function renderSummary() {
    const picked = state.tables.find((t) => t.id === state.selectedTableId && t.available);
    $('#summaryTable').textContent = picked ? `Table ${pad(picked.number)}` : 'No table chosen';
    $('#summaryDate').textContent = fmtDate(state.date);
    $('#summaryTime').textContent = state.time + (state.time ? `–${addMinutes(state.time, state.durationMin)}` : '');
    $('#summaryParty').textContent = `${state.party} ${state.party === 1 ? 'guest' : 'guests'}`;
    $('#summaryZone').textContent = picked ? picked.zone : '—';
    $('#chosenNote').textContent = picked
      ? `Table ${pad(picked.number)} · ${picked.seats} seats · ${state.time}`
      : 'Select an available table above to continue.';
    $('#bookingSubmit').disabled = !picked;
  }

  async function loadAvailability() {
    const status = $('#availabilityStatus');
    $('#floorPlan').innerHTML = '<div class="state-panel" role="status"><span class="loader"></span> Checking the room…</div>';
    try {
      const params = new URLSearchParams({ date: state.date, time: state.time, party: String(state.party) });
      const data = await api(`/api/availability?${params}`);
      state.date = data.date;
      state.time = data.time;
      state.party = data.party_size;
      state.durationMin = data.duration_min;
      state.slots = data.service.slots;
      state.pastSlots = data.service.past_slots;
      state.tables = data.tables;
      state.bookings = data.bookings;
      if (state.selectedTableId && !state.tables.some((t) => t.id === state.selectedTableId && t.available)) {
        state.selectedTableId = null;
      }
      renderSlots();
      renderFloorPlan();
      renderBookedList();
      renderSummary();
      const free = state.tables.filter((t) => t.available).length;
      setStatus(status, `${free} of ${state.tables.length} tables available for ${state.party} at ${state.time}.`, free ? '' : 'error');
    } catch (err) {
      $('#floorPlan').innerHTML = `<div class="state-panel" role="alert"><span>${esc(err.message)}</span>
        <button type="button" class="btn-line" id="retryAvailability">Retry</button></div>`;
      setStatus(status, err.message, 'error');
      $('#retryAvailability')?.addEventListener('click', loadAvailability);
    }
  }

  function initialSeating() {
    const now = new Date();
    const hhmm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const slots = ['17:00', '17:30', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00'];
    const future = slots.find((s) => s > hhmm);
    if (future) return { date: localISO(0), time: future };
    return { date: localISO(1), time: '17:00' };
  }

  const start = initialSeating();
  state.date = start.date;
  state.time = start.time;
  $('#dateInput').min = localISO(0);

  $('#dateInput').addEventListener('change', (e) => {
    state.date = e.target.value || localISO(0);
    state.selectedTableId = null;
    loadAvailability();
  });
  $('#dateChips')?.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-date]');
    if (!chip) return;
    state.date = chip.dataset.date;
    state.selectedTableId = null;
    loadAvailability();
  });
  $('#partyInput').addEventListener('change', (e) => {
    state.party = Number(e.target.value) || 2;
    state.selectedTableId = null;
    loadAvailability();
  });
  $('#timeSlots').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-time]');
    if (!btn || btn.disabled) return;
    state.time = btn.dataset.time;
    state.selectedTableId = null;
    loadAvailability();
  });
  $('#floorPlan').addEventListener('click', (e) => {
    const card = e.target.closest('[data-table]');
    if (!card || card.disabled) return;
    state.selectedTableId = Number(card.dataset.table);
    renderFloorPlan();
    renderSummary();
  });

  // ---- Booking & confirmation ----
  $('#bookingForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const status = $('#bookingStatus');
    showFieldErrors(form);
    setStatus(status, '');
    if (!state.selectedTableId) {
      setStatus(status, 'Choose an available table from the floor plan first.', 'error');
      return;
    }
    const payload = {
      guest_name: form.elements.guest_name.value,
      email: form.elements.email.value,
      phone: form.elements.phone.value,
      notes: form.elements.notes.value,
      reservation_date: state.date,
      start_time: state.time,
      party_size: state.party,
      table_id: state.selectedTableId,
      duration_min: state.durationMin,
    };
    const btn = $('#bookingSubmit');
    btn.disabled = true;
    btn.innerHTML = 'Reserving…';
    try {
      const data = await api('/api/reservations', { method: 'POST', body: JSON.stringify(payload) });
      const r = data.reservation;
      state.lastEmail = r.customer_email;
      $('#ticketCode').textContent = r.code;
      $('#ticketBody').innerHTML = `
        <strong>${esc(r.customer_name)}</strong>
        <span>${fmtDate(r.reservation_date)} · ${esc(r.start_time)}–${esc(r.end_time)} (${r.duration_min} min)</span>
        <span>Table ${pad(r.table_number)} · ${esc(r.zone)} · ${r.party_size} ${r.party_size === 1 ? 'guest' : 'guests'}</span>
        <span>${esc(r.customer_email)}${r.customer_phone ? ' · ' + esc(r.customer_phone) : ''}</span>`;
      $('#ticketPanel').hidden = false;
      form.reset();
      state.selectedTableId = null;
      setStatus(status, data.message, 'success');
      toast(`Reservation ${r.code} confirmed.`);
      await loadAvailability();
      if (state.user && $('#adminDialog').open) await loadAdminTab();
    } catch (err) {
      showFieldErrors(form, err.fields);
      setStatus(status, err.message, 'error');
      if (err.status === 409) await loadAvailability();
    } finally {
      btn.disabled = !state.selectedTableId;
      btn.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#ic-cutlery"></use></svg> Confirm reservation';
    }
  });

  $('#ticketToLookup').addEventListener('click', () => {
    $('#lookupForm').elements.code.value = $('#ticketCode').textContent;
    const email = state.lastEmail || (state.user && state.user.email) || '';
    if (email) $('#lookupForm').elements.email.value = email;
    $('#manage').scrollIntoView({ behavior: 'smooth', block: 'center' });
    $('#lookupForm').elements.code.focus({ preventScroll: true });
  });
  $('#ticketDismiss').addEventListener('click', () => { $('#ticketPanel').hidden = true; });

  // ---- Lookup & cancellation ----
  function renderLookup(r) {
    const host = $('#lookupResult');
    host.hidden = false;
    host.innerHTML = `
      <p class="small-caps">BOOKING ${esc(r.code)}</p>
      <h4>${esc(r.customer_name)} · <span class="status-pill is-${esc(r.status)}">${esc(r.status)}</span></h4>
      <div class="lookup-meta">
        <span>${fmtDate(r.reservation_date)} · ${esc(r.start_time)}–${esc(r.end_time)} (${r.duration_min} min)</span>
        <span>Table ${pad(r.table_number)} · ${esc(r.zone)} · ${r.party_size} ${r.party_size === 1 ? 'guest' : 'guests'}</span>
        <span>${esc(r.customer_email)}</span>
      </div>
      <div class="lookup-actions">
        ${r.status !== 'cancelled'
          ? `<button type="button" class="btn-danger" id="cancelBookingBtn" data-code="${esc(r.code)}" data-email="${esc(r.customer_email)}">Cancel reservation</button>`
          : '<span class="empty-note">This booking is cancelled.</span>'}
      </div>`;
    $('#cancelBookingBtn')?.addEventListener('click', () => cancelBooking(r.code, r.customer_email));
  }

  $('#lookupForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    showFieldErrors(form);
    setStatus($('#lookupStatus'), '');
    $('#lookupResult').hidden = true;
    const btn = $('#lookupSubmit');
    btn.disabled = true;
    btn.textContent = 'Looking up…';
    try {
      const params = new URLSearchParams({ code: form.elements.code.value, email: form.elements.email.value });
      const data = await api(`/api/reservations/lookup?${params}`);
      renderLookup(data.reservation);
      setStatus($('#lookupStatus'), 'Reservation found.', 'success');
    } catch (err) {
      showFieldErrors(form, err.fields);
      setStatus($('#lookupStatus'), err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Look up reservation';
    }
  });

  async function cancelBooking(code, email) {
    const status = $('#lookupStatus');
    setStatus(status, 'Cancelling…');
    try {
      const data = await api(`/api/reservations/${encodeURIComponent(code)}/cancel`, {
        method: 'POST', body: JSON.stringify({ email }),
      });
      renderLookup(data.reservation);
      setStatus(status, data.message, 'success');
      toast(`Reservation ${code} cancelled.`);
      await loadAvailability();
      if (state.user && $('#adminDialog').open) await loadAdminTab();
    } catch (err) {
      setStatus(status, err.message, 'error');
    }
  }

  // ---- Auth ----
  const authDialog = $('#authDialog');
  function setAuthMode(mode) {
    state.authMode = mode;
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
    showFieldErrors(form);
    setStatus($('#authStatus'), '');
    const payload = Object.fromEntries(new FormData(form));
    try {
      const data = await api(`/api/auth/${state.authMode}`, { method: 'POST', body: JSON.stringify(payload) });
      state.user = data.user;
      state.csrf = data.csrf_token || state.csrf;
      $('#deskTriggerText').textContent = `Desk · ${state.user.role}`;
      form.reset();
      authDialog.close();
      if (state.user.role === 'admin' || state.user.role === 'staff') openDesk();
      else toast(`Signed in as ${state.user.name}.`);
    } catch (err) {
      showFieldErrors(form, err.fields);
      setStatus($('#authStatus'), err.message, 'error');
      if (err.status === 429) $('#authForm').elements.password.value = '';
    }
  });

  $('#logoutBtn').addEventListener('click', async () => {
    await api('/api/auth/logout', { method: 'POST' });
    state.user = null;
    $('#deskTriggerText').textContent = 'Staff desk';
    $('#adminDialog').close();
    toast('Signed out.');
  });

  // ---- Staff desk ----
  const adminDialog = $('#adminDialog');
  $('#deskTrigger').addEventListener('click', () => {
    if (!state.user) { setAuthMode('login'); authDialog.showModal(); return; }
    openDesk();
  });

  function openDesk() {
    $('#adminUserLabel').textContent = `${state.user.name} · ${state.user.role}`;
    setAdminTab(state.adminTab);
    adminDialog.showModal();
    loadAdminTab();
  }

  function setAdminTab(tab) {
    state.adminTab = tab;
    state.editing = null;
    $$('[data-admin-tab]', adminDialog).forEach((t) => {
      const active = t.dataset.adminTab === tab;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    });
    renderEditor();
    loadAdminTab();
  }
  $$('[data-admin-tab]', adminDialog).forEach((t) => t.addEventListener('click', () => setAdminTab(t.dataset.adminTab)));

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

  function renderEditor() {
    const pane = $('#editorPane');
    const tab = state.adminTab;
    const isAdmin = state.user && state.user.role === 'admin';
    if (tab === 'schedule') {
      pane.innerHTML = `
        <h3>Filter the book</h3>
        <div class="filter-row">
          <label class="field">Date <input id="adminDateFilter" type="date" value="${esc(state.adminDate)}"></label>
          <button type="button" class="btn-line" id="clearAdminDate">All dates</button>
          <a class="btn-line" href="/api/admin/reservations/export.csv${state.adminDate ? `?date=${encodeURIComponent(state.adminDate)}` : ''}">Export CSV ↗</a>
        </div>
        <p class="section-note" style="margin-top:14px">Change a status in the schedule to seat, complete or cancel a booking. Reactivating a cancelled booking checks for table conflicts.</p>`;
      $('#adminDateFilter').addEventListener('change', (e) => { state.adminDate = e.target.value; loadAdminTab(); });
      $('#clearAdminDate').addEventListener('click', () => { state.adminDate = ''; renderEditor(); loadAdminTab(); });
      return;
    }
    if (!isAdmin) {
      pane.innerHTML = '<h3>Read-only view</h3><p class="section-note">Sign in with an admin account to add, edit or remove tables and guest records.</p>';
      return;
    }
    const e = state.editing || {};
    let fields = '';
    if (tab === 'tables') {
      fields = `
        <label class="field">Table number <input name="number" type="number" min="1" max="99" value="${e.number ?? ''}" required></label>
        <label class="field">Seats <input name="seats" type="number" min="1" max="20" value="${e.seats ?? 4}" required></label>
        <label class="field">Zone <select name="zone">${ZONES.map((z) => `<option value="${esc(z)}" ${z === (e.zone || ZONES[0]) ? 'selected' : ''}>${esc(z)}</option>`).join('')}</select></label>
        <label class="field"><span><input type="checkbox" name="is_active" ${e.is_active !== false ? 'checked' : ''}> Active in the room</span></label>`;
    } else {
      fields = `
        <label class="field">Full name <input name="name" value="${esc(e.name || '')}" required maxlength="120"></label>
        <label class="field">Email <input name="email" type="email" value="${esc(e.email || '')}" required maxlength="255"></label>
        <label class="field">Phone <input name="phone" value="${esc(e.phone || '')}" maxlength="40"></label>
        <label class="field">Notes <textarea name="notes" rows="3" maxlength="1000">${esc(e.notes || '')}</textarea></label>`;
    }
    pane.innerHTML = `<h3>${state.editing ? 'Edit' : 'Add'} ${tab === 'tables' ? 'table' : 'guest'}</h3>
      <form id="editorForm" novalidate>${fields}
      <div class="editor-actions"><button class="btn-solid" type="submit">${state.editing ? 'Save changes' : 'Create'}</button>
      ${state.editing ? '<button class="btn-line" type="button" id="cancelEdit">Cancel</button>' : ''}</div></form>`;
    $('#cancelEdit')?.addEventListener('click', () => { state.editing = null; renderEditor(); });
    $('#editorForm').addEventListener('submit', saveEditor);
  }

  async function saveEditor(e) {
    e.preventDefault();
    const form = e.currentTarget;
    showFieldErrors(form);
    const tab = state.adminTab;
    const endpoint = tab === 'tables' ? 'tables' : 'customers';
    const payload = formPayload(form);
    try {
      await api(`/api/admin/${endpoint}${state.editing ? '/' + state.editing.id : ''}`, {
        method: state.editing ? 'PATCH' : 'POST', body: JSON.stringify(payload),
      });
      setStatus($('#adminStatus'), `${tab === 'tables' ? 'Table' : 'Guest'} saved to SQLite.`, 'success');
      state.editing = null;
      await Promise.all([loadAdminTab(), loadAvailability()]);
      renderEditor();
    } catch (err) {
      showFieldErrors(form, err.fields);
      setStatus($('#adminStatus'), err.message, 'error');
    }
  }

  async function loadAdminTab() {
    if (!state.user || !adminDialog.open) return;
    const pane = $('#recordsPane');
    pane.innerHTML = '<div class="state-panel" role="status"><span class="loader"></span> Reading the house book…</div>';
    try {
      if (state.adminTab === 'schedule') {
        const params = state.adminDate ? `?date=${encodeURIComponent(state.adminDate)}` : '';
        const data = await api(`/api/admin/reservations${params}`);
        renderSchedule(data.items);
      } else if (state.adminTab === 'tables') {
        const data = await api('/api/admin/tables');
        renderTables(data.items);
      } else {
        const data = await api('/api/admin/customers');
        renderCustomers(data.items);
      }
    } catch (err) {
      pane.innerHTML = `<div class="state-panel" role="alert"><span>${esc(err.message)}</span></div>`;
      setStatus($('#adminStatus'), err.message, 'error');
    }
  }

  function renderSchedule(items) {
    const pane = $('#recordsPane');
    if (!items.length) {
      pane.innerHTML = '<p class="empty-note">No reservations match this filter.</p>';
      return;
    }
    pane.innerHTML = items.map((r) => `
      <article class="record-row">
        <div>
          <h4>${esc(r.code)} · ${esc(r.customer_name)}</h4>
          <p>${fmtDate(r.reservation_date)} · ${esc(r.start_time)}–${esc(r.end_time)} · Table ${pad(r.table_number)} (${esc(r.zone)}) · ${r.party_size} guests</p>
          <p class="record-meta">${esc(r.customer_email)}${r.customer_phone ? ' · ' + esc(r.customer_phone) : ''}${r.notes ? ' · ' + esc(r.notes) : ''}</p>
        </div>
        <select class="status-select" data-res-id="${r.id}" aria-label="Status for ${esc(r.code)}">
          ${STATUSES.map((s) => `<option value="${s}" ${s === r.status ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </article>`).join('');
    $$('.status-select', pane).forEach((sel) => sel.addEventListener('change', async () => {
      const prev = sel.dataset.prev || sel.value;
      try {
        const data = await api(`/api/admin/reservations/${sel.dataset.resId}`, {
          method: 'PATCH', body: JSON.stringify({ status: sel.value }),
        });
        sel.dataset.prev = data.reservation.status;
        setStatus($('#adminStatus'), `${data.reservation.code} set to ${data.reservation.status}.`, 'success');
        await Promise.all([loadAvailability(), loadAdminTab()]);
      } catch (err) {
        sel.value = prev;
        setStatus($('#adminStatus'), err.message, 'error');
      }
    }));
    $$('.status-select', pane).forEach((sel) => { sel.dataset.prev = sel.value; });
  }

  function renderTables(items) {
    const pane = $('#recordsPane');
    const isAdmin = state.user.role === 'admin';
    pane.innerHTML = items.length ? items.map((t) => `
      <article class="record-row">
        <div>
          <h4>Table ${pad(t.number)} · ${esc(t.zone)}</h4>
          <p class="record-meta">${t.seats} seats · ${t.is_active ? 'Active' : 'Out of service'}</p>
        </div>
        ${isAdmin ? `<div class="record-actions"><button type="button" data-edit="${t.id}">Edit</button><button type="button" data-del="${t.id}">Delete</button></div>` : ''}
      </article>`).join('') : '<p class="empty-note">No tables configured.</p>';
    bindCrud(pane, items, 'tables');
  }

  function renderCustomers(items) {
    const pane = $('#recordsPane');
    const isAdmin = state.user.role === 'admin';
    pane.innerHTML = items.length ? items.map((c) => `
      <article class="record-row">
        <div>
          <h4>${esc(c.name)}</h4>
          <p>${esc(c.email)}${c.phone ? ' · ' + esc(c.phone) : ''}</p>
          ${c.notes ? `<p class="record-meta">${esc(c.notes)}</p>` : ''}
        </div>
        ${isAdmin ? `<div class="record-actions"><button type="button" data-edit="${c.id}">Edit</button><button type="button" data-del="${c.id}">Delete</button></div>` : ''}
      </article>`).join('') : '<p class="empty-note">No guest records yet.</p>';
    bindCrud(pane, items, 'customers');
  }

  function bindCrud(pane, items, endpoint) {
    $$('[data-edit]', pane).forEach((btn) => btn.addEventListener('click', () => {
      state.editing = items.find((i) => i.id === Number(btn.dataset.edit));
      renderEditor();
      $('#editorPane').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }));
    $$('[data-del]', pane).forEach((btn) => btn.addEventListener('click', async () => {
      if (!confirm('Delete this record? This cannot be undone.')) return;
      try {
        await api(`/api/admin/${endpoint}/${btn.dataset.del}`, { method: 'DELETE' });
        setStatus($('#adminStatus'), 'Record deleted.', 'success');
        if (state.editing && state.editing.id === Number(btn.dataset.del)) state.editing = null;
        await Promise.all([loadAdminTab(), loadAvailability()]);
        renderEditor();
      } catch (err) { setStatus($('#adminStatus'), err.message, 'error'); }
    }));
  }

  // ---- Boot ----
  (async () => {
    try { const csrf = await api('/api/csrf'); state.csrf = csrf.csrf_token; } catch { /* retried on first call */ }
    await Promise.all([refreshSession(), loadAvailability()]);
  })();
})();
