/* Atelier Pour — Server-Backed Events, Seat Locking & Studio Roster (Vanilla ES6+) */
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
    events: [],
    categories: [],
    category: 'All',
    search: '',
    activeEvent: null,
    adminEvents: [],
    registrations: [],
  };

  let toastTimer;
  function toast(msg, isError = false) {
    const el = $('#liveToast');
    el.textContent = msg;
    el.style.borderLeftColor = isError ? '#9E3024' : '#A9623F';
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
    $('#navStudio').hidden = !isStaff();
    $('#studio').hidden = !isStaff();
    $('#newEventBtn').hidden = !isAdmin();
    $('#studioEventsWrap').hidden = !isAdmin();
  }

  // ---- Public Calendar ----
  async function loadPublicEvents() {
    const data = await api('/api/events');
    state.events = data.events || [];
    state.categories = data.categories || [];
    $('#upcomingCount').textContent = String(state.events.length);
    renderCategories();
    renderEvents();
  }

  function renderCategories() {
    const cats = ['All', ...state.categories];
    $('#catFilters').innerHTML = cats.map((c) => (
      `<button type="button" class="chip-btn ${c === state.category ? 'is-active' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`
    )).join('');
  }

  function renderEvents() {
    const q = state.search.trim().toLowerCase();
    const list = state.events.filter((e) => (
      (state.category === 'All' || e.category === state.category) &&
      (!q || `${e.title} ${e.description} ${e.category} ${e.code}`.toLowerCase().includes(q))
    ));
    $('#eventsGrid').innerHTML = list.length ? list.map((e) => {
      const pct = Math.min(100, Math.round((e.seats_taken / Math.max(1, e.capacity)) * 100));
      return `
      <article class="event-card">
        <div class="event-card__media">
          <img src="/media/${esc(e.image)}" alt="${esc(e.title)}" loading="lazy">
          <span class="event-card__cat">${esc(e.category)} · ${esc(e.code)}</span>
        </div>
        <div class="event-card__body">
          <span class="event-card__meta">${esc(e.event_date)} · ${esc(e.start_time)} (${e.duration_min} min)</span>
          <h3>${esc(e.title)}</h3>
          <p class="event-card__desc">${esc(e.description)}</p>
          <div class="seat-meter" aria-hidden="true"><span style="width:${pct}%"></span></div>
          <small style="color:#6C5D53">${e.remaining_seats} of ${e.capacity} seats left</small>
          <div class="event-card__foot">
            <span class="event-card__price">${cents(e.price_cents)} / seat</span>
            <button class="btn btn--clay btn--sm" type="button" data-open-reg="${e.id}" ${e.is_full ? 'disabled' : ''}>
              ${e.is_full ? 'Sold Out' : 'Reserve Seats'}
            </button>
          </div>
        </div>
      </article>`;
    }).join('') : `<div class="state-box">No workshops match that filter. <button class="btn btn--sm" type="button" id="resetWorkshopFilters" style="margin-left:10px">Reset filters</button></div>`;
    $('#resetWorkshopFilters')?.addEventListener('click', () => {
      state.category = 'All';
      state.search = '';
      if ($('#workshopSearch')) $('#workshopSearch').value = '';
      renderCategories();
      renderEvents();
    });
  }

  function updateRegTotal() {
    if (!state.activeEvent) return;
    const seats = Math.max(1, Math.min(4, Number($('#regForm').elements.seats.value || 1)));
    $('#regTotal').textContent = cents(state.activeEvent.price_cents * seats);
  }

  function renderLookupTicket(r) {
    $('#lookupResult').innerHTML = `
      <div class="ticket-card">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <strong class="mono">${esc(r.code)}</strong>
          <span class="pill is-${esc(r.status)}">${esc(r.status)}</span>
        </div>
        <div><strong>${esc(r.event_title || 'Workshop')}</strong> · ${esc(r.event_date || '')} ${esc(r.event_start_time || '')}</div>
        <small>${esc(r.name)} (${esc(r.email)}) · ${r.seats} seat(s) · Attended: ${r.attended ? 'Yes' : 'Pending'}</small>
        ${r.status === 'confirmed' ? `<button class="btn btn--danger btn--sm" type="button" data-cancel-ticket="${esc(r.code)}" data-cancel-email="${esc(r.email)}">Cancel Booking &amp; Release Seats</button>` : ''}
      </div>`;
  }

  // ---- Studio Roster & Admin CRUD ----
  async function loadStudio() {
    if (!isStaff()) return;
    try {
      const evData = await api('/api/admin/events');
      state.adminEvents = evData.events || [];
      const filterSel = $('#rosterEventFilter');
      const prev = filterSel.value;
      filterSel.innerHTML = '<option value="">All workshops</option>' +
        state.adminEvents.map((e) => `<option value="${e.id}">${esc(e.code)} · ${esc(e.title)}</option>`).join('');
      if (prev) filterSel.value = prev;

      if (isAdmin()) {
        $('#studioEventsWrap').innerHTML = `<div class="table-wrap"><table>
          <thead><tr><th>Code</th><th>Workshop</th><th>Date &amp; Time</th><th>Seats</th><th>Price</th><th>Actions</th></tr></thead>
          <tbody>${state.adminEvents.map((e) => `
            <tr>
              <td class="mono">${esc(e.code)}</td>
              <td>${esc(e.title)} (${esc(e.category)})</td>
              <td class="mono">${esc(e.event_date)} ${esc(e.start_time)}</td>
              <td class="mono">${e.seats_taken} / ${e.capacity}</td>
              <td class="mono">${cents(e.price_cents)}</td>
              <td>
                <button class="btn btn--sm" type="button" data-edit-event="${e.id}">Edit</button>
                <button class="btn btn--danger btn--sm" type="button" data-del-event="${e.id}">Del</button>
              </td>
            </tr>`).join('')}</tbody>
        </table></div>`;
      }

      const eid = filterSel.value;
      const regUrl = eid ? `/api/admin/registrations?event_id=${encodeURIComponent(eid)}` : '/api/admin/registrations';
      const regData = await api(regUrl);
      state.registrations = regData.registrations || [];
      $('#rosterWrap').innerHTML = state.registrations.length ? `<table>
        <thead><tr><th>Code</th><th>Guest</th><th>Workshop</th><th>Seats</th><th>Status</th><th>Checked In</th></tr></thead>
        <tbody>${state.registrations.map((r) => `
          <tr>
            <td class="mono">${esc(r.code)}</td>
            <td>${esc(r.name)}<br><small>${esc(r.email)}</small></td>
            <td>${esc(r.event_code || '')} · ${esc(r.event_title || '')}</td>
            <td class="mono">${r.seats}</td>
            <td><span class="pill is-${esc(r.status)}">${esc(r.status)}</span></td>
            <td>
              ${r.status === 'confirmed'
                ? `<button class="btn btn--sm ${r.attended ? 'btn--clay' : ''}" type="button" data-toggle-attend="${r.id}" data-attended="${r.attended ? '0' : '1'}">${r.attended ? 'Checked In' : 'Check In'}</button>`
                : '—'}
            </td>
          </tr>`).join('')}</tbody>
      </table>` : '<div class="state-box">No registrations found.</div>';
    } catch (err) {
      toast(err.message, true);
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

  $('#catFilters').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cat]');
    if (!btn) return;
    state.category = btn.dataset.cat;
    renderCategories();
    renderEvents();
  });
  $('#workshopSearch')?.addEventListener('input', (e) => {
    state.search = e.target.value;
    renderEvents();
  });

  $('#eventsGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-open-reg]');
    if (!btn) return;
    const ev = state.events.find((x) => x.id === Number(btn.dataset.openReg));
    if (!ev) return;
    state.activeEvent = ev;
    const f = $('#regForm');
    f.reset();
    showFieldErrors(f);
    setStatus($('#regStatus'));
    f.elements.event_id.value = String(ev.id);
    f.elements.seats.max = String(Math.min(4, Math.max(1, ev.remaining_seats)));
    $('#regCode').textContent = `${ev.code} · ${ev.category.toUpperCase()}`;
    $('#regTitle').textContent = ev.title;
    $('#regSummary').textContent = `${ev.event_date} at ${ev.start_time} · ${ev.remaining_seats} seat(s) remaining`;
    updateRegTotal();
    $('#regDialog').showModal();
  });
  $('#regForm').elements.seats.addEventListener('input', updateRegTotal);

  $('#regForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    showFieldErrors(f);
    setStatus($('#regStatus'));
    try {
      const data = await api('/api/registrations', {
        method: 'POST',
        body: JSON.stringify({
          event_id: Number(f.elements.event_id.value),
          name: f.elements.name.value,
          email: f.elements.email.value,
          seats: Number(f.elements.seats.value || 1),
          phone: f.elements.phone.value,
          dietary_notes: f.elements.dietary_notes.value,
        }),
      });
      $('#regDialog').close();
      const r = data.registration;
      $('#confirmBody').innerHTML = `
        <p><strong>Confirmation Code:</strong> <span class="mono">${esc(r.code)}</span></p>
        <p><strong>Workshop:</strong> ${esc(r.event_title)} (${esc(r.event_date)} ${esc(r.event_start_time)})</p>
        <p><strong>Guest:</strong> ${esc(r.name)} (${esc(r.email)}) · ${r.seats} seat(s)</p>
        <button class="btn btn--clay btn--full" type="button" data-close="confirmDialog">Done</button>`;
      $('#confirmBody [data-close]').addEventListener('click', () => $('#confirmDialog').close());
      $('#confirmDialog').showModal();
      await Promise.all([loadPublicEvents(), loadStudio()]);
      toast(`Reserved ${r.code}`);
    } catch (err) {
      showFieldErrors(f, err.fields);
      setStatus($('#regStatus'), err.message, 'error');
    }
  });

  $('#lookupForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    showFieldErrors(f);
    setStatus($('#lookupStatus'));
    $('#lookupResult').innerHTML = '';
    const code = encodeURIComponent(f.elements.code.value.trim());
    const email = encodeURIComponent(f.elements.email.value.trim());
    try {
      const data = await api(`/api/registrations/${code}?email=${email}`);
      renderLookupTicket(data.registration);
    } catch (err) {
      showFieldErrors(f, err.fields);
      setStatus($('#lookupStatus'), err.message, 'error');
    }
  });

  $('#lookupResult').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-cancel-ticket]');
    if (!btn) return;
    try {
      const data = await api(`/api/registrations/${encodeURIComponent(btn.dataset.cancelTicket)}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ email: btn.dataset.cancelEmail }),
      });
      renderLookupTicket(data.registration);
      await Promise.all([loadPublicEvents(), loadStudio()]);
      toast(data.message);
    } catch (err) { toast(err.message, true); }
  });

  $('#rosterEventFilter').addEventListener('change', loadStudio);
  $('#rosterWrap').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-toggle-attend]');
    if (!btn) return;
    try {
      await api(`/api/admin/registrations/${btn.dataset.toggleAttend}/attendance`, {
        method: 'PATCH',
        body: JSON.stringify({ attended: btn.dataset.attended === '1' }),
      });
      await loadStudio();
      toast('Attendance updated.');
    } catch (err) { toast(err.message, true); }
  });

  $('#newEventBtn').addEventListener('click', () => {
    const f = $('#eventForm');
    f.reset();
    f.elements.id.value = '';
    f.elements.is_published.checked = true;
    f.elements.event_date.value = new Date(Date.now() + 86400000 * 7).toISOString().slice(0, 10);
    showFieldErrors(f);
    setStatus($('#eventFormStatus'));
    $('#eventModalTitle').textContent = 'New Workshop';
    $('#eventDialog').showModal();
  });

  $('#studioEventsWrap').addEventListener('click', async (e) => {
    const ed = e.target.closest('[data-edit-event]');
    const del = e.target.closest('[data-del-event]');
    if (ed) {
      const ev = state.adminEvents.find((x) => x.id === Number(ed.dataset.editEvent));
      if (!ev) return;
      const f = $('#eventForm');
      f.elements.id.value = ev.id;
      f.elements.code.value = ev.code;
      f.elements.category.value = ev.category;
      f.elements.title.value = ev.title;
      f.elements.description.value = ev.description;
      f.elements.event_date.value = ev.event_date;
      f.elements.start_time.value = ev.start_time;
      f.elements.duration_min.value = ev.duration_min;
      f.elements.capacity.value = ev.capacity;
      f.elements.price_cents.value = ev.price_cents;
      f.elements.image.value = ev.image;
      f.elements.is_published.checked = !!ev.is_published;
      showFieldErrors(f);
      setStatus($('#eventFormStatus'));
      $('#eventModalTitle').textContent = `Edit ${ev.code}`;
      $('#eventDialog').showModal();
    } else if (del) {
      try {
        await api(`/api/admin/events/${del.dataset.delEvent}`, { method: 'DELETE' });
        await Promise.all([loadPublicEvents(), loadStudio()]);
        toast('Workshop deleted.');
      } catch (err) { toast(err.message, true); }
    }
  });

  $('#eventForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    showFieldErrors(f);
    setStatus($('#eventFormStatus'));
    const id = f.elements.id.value;
    try {
      await api(id ? `/api/admin/events/${id}` : '/api/admin/events', {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify({
          code: f.elements.code.value,
          category: f.elements.category.value,
          title: f.elements.title.value,
          description: f.elements.description.value,
          event_date: f.elements.event_date.value,
          start_time: f.elements.start_time.value,
          duration_min: Number(f.elements.duration_min.value || 120),
          capacity: Number(f.elements.capacity.value || 10),
          price_cents: Number(f.elements.price_cents.value || 0),
          image: f.elements.image.value,
          is_published: f.elements.is_published.checked,
        }),
      });
      $('#eventDialog').close();
      await Promise.all([loadPublicEvents(), loadStudio()]);
      toast('Workshop saved.');
    } catch (err) {
      showFieldErrors(f, err.fields);
      setStatus($('#eventFormStatus'), err.message, 'error');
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
      await loadStudio();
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
      const sess = await api('/api/auth/session');
      state.user = sess.user;
      state.csrf = sess.csrf_token || state.csrf;
      syncAuthUI();
      await Promise.all([loadPublicEvents(), loadStudio()]);
    } catch (err) {
      toast(err.message, true);
    }
  }

  init();
})();
