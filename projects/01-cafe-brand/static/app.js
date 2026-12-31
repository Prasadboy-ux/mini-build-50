/* Aurelia Coffee House — public content + CMS Studio client */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (cents) => `$${(cents / 100).toFixed(2)}`;

  const state = {
    csrf: '',
    user: null,
    content: { sections: [], highlights: [], gallery: [] },
    inquiries: [],
    adminTab: 'sections',
    editing: null,
    authMode: 'login',
  };

  let toastTimer;
  function toast(message, isError = false) {
    const el = $('#liveToast');
    el.textContent = message;
    el.style.borderLeftColor = isError ? '#B03A2E' : '#A4552E';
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
    const headers = { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}) };
    if (state.csrf && !['GET', 'HEAD'].includes((options.method || 'GET').toUpperCase())) headers['X-CSRFToken'] = state.csrf;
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
    $('#studioTriggerText').textContent = state.user ? 'CMS Studio ✓' : 'CMS Studio';
  }

  // ---- Public rendering ----
  function renderChapters() {
    const host = $('#sectionList');
    const items = state.content.sections;
    if (!items.length) {
      host.innerHTML = '<p class="empty-note">No published chapters yet. Sign in to CMS Studio to add one.</p>';
      return;
    }
    host.innerHTML = items.map((s, idx) => `
      <article class="chapter" id="story-${esc(s.key)}">
        <figure class="chapter-media">
          <img src="/media/${esc(s.image || 'cafe-interior.jpg')}" alt="${esc(s.title)}" loading="lazy" width="800" height="500">
        </figure>
        <div class="chapter-copy">
          <p class="eyebrow">${esc(s.eyebrow)}</p>
          <h3>${esc(s.title)}</h3>
          <p>${esc(s.body)}</p>
          <p class="chapter-index">CHAPTER ${String(idx + 1).padStart(2, '0')}</p>
        </div>
      </article>`).join('');
  }

  function renderHighlights() {
    const host = $('#highlightList');
    if (!state.content.highlights.length) {
      host.innerHTML = '<p class="empty-note">The seasonal list is being updated. Check back shortly.</p>';
      return;
    }
    host.innerHTML = state.content.highlights.map((h) => `
      <article class="highlight">
        <div class="highlight-head"><h3>${esc(h.name)}</h3><span class="highlight-price">${money(h.price_cents)}</span></div>
        <span class="highlight-cat">${esc(h.category)}${h.is_featured ? ' · <span class="featured-mark">House favourite</span>' : ''}</span>
        <p>${esc(h.description)}</p>
      </article>`).join('');
  }

  function renderGallery() {
    const host = $('#galleryList');
    if (!state.content.gallery.length) {
      host.innerHTML = '<p class="empty-note">No gallery frames published yet.</p>';
      return;
    }
    host.innerHTML = state.content.gallery.map((g, idx) => `
      <figure class="gallery-item">
        <button type="button" class="gallery-trigger" data-frame="${idx}" aria-label="Open ${esc(g.title)} in lightbox">
          <img src="/media/${esc(g.image)}" alt="${esc(g.title)}: ${esc(g.caption)}" loading="lazy" width="600" height="450">
          <figcaption><strong>${esc(g.title)}</strong>${esc(g.caption)}</figcaption>
        </button>
      </figure>`).join('');
  }

  const lightboxDialog = $('#lightboxDialog');
  let activeFrame = 0;
  function showLightbox(index) {
    const frames = state.content.gallery || [];
    if (!frames.length || !lightboxDialog) return;
    activeFrame = (index + frames.length) % frames.length;
    const item = frames[activeFrame];
    $('#lightboxImg').src = `/media/${item.image}`;
    $('#lightboxImg').alt = `${item.title}: ${item.caption}`;
    $('#lightboxCounter').textContent = `FRAME ${activeFrame + 1} OF ${frames.length}`;
    $('#lightboxTitle').textContent = item.title;
    $('#lightboxCaption').textContent = item.caption;
    if (!lightboxDialog.open) lightboxDialog.showModal();
  }
  $('#galleryList')?.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-frame]');
    if (trigger) showLightbox(Number(trigger.dataset.frame));
  });
  $('#lightboxPrev')?.addEventListener('click', () => showLightbox(activeFrame - 1));
  $('#lightboxNext')?.addEventListener('click', () => showLightbox(activeFrame + 1));
  lightboxDialog?.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); showLightbox(activeFrame - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); showLightbox(activeFrame + 1); }
  });

  async function loadContent() {
    try {
      state.content = await api('/api/content');
      renderChapters(); renderHighlights(); renderGallery();
    } catch (err) {
      $('#sectionList').innerHTML = `<div class="state-panel"><span>${esc(err.message)}</span><button class="btn-outline" type="button" id="retryContent">Retry</button></div>`;
      $('#retryContent')?.addEventListener('click', loadContent);
    }
  }

  // ---- Inquiry form ----
  $('#inquiryForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const status = $('#inquiryStatus');
    showFieldErrors(form);
    setStatus(status, '');
    const btn = $('#inquirySubmit');
    btn.disabled = true; btn.textContent = 'Sending…';
    try {
      const payload = Object.fromEntries(new FormData(form));
      const data = await api('/api/inquiries', { method: 'POST', body: JSON.stringify(payload) });
      form.reset();
      setStatus(status, data.message, 'success');
      toast('Inquiry recorded. The CMS desk will review it.');
      if (state.user) loadAdminRecords();
    } catch (err) {
      showFieldErrors(form, err.fields);
      setStatus(status, err.message, 'error');
    } finally {
      btn.disabled = false; btn.textContent = 'Send inquiry';
    }
  });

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
      form.reset();
      authDialog.close();
      openStudio();
    } catch (err) {
      showFieldErrors(form, err.fields);
      setStatus($('#authStatus'), err.message, 'error');
      if (err.status === 429) $('#authForm').elements.password.value = '';
    }
  });

  $('#logoutBtn').addEventListener('click', async () => {
    await api('/api/auth/logout', { method: 'POST' });
    state.user = null;
    $('#studioTriggerText').textContent = 'CMS Studio';
    $('#adminDialog').close();
    toast('Signed out.');
  });

  // ---- CMS Studio ----
  const adminDialog = $('#adminDialog');
  async function openStudio() {
    if (!state.user) { setAuthMode('login'); authDialog.showModal(); return; }
    $('#adminUserLabel').textContent = `${state.user.name} · ${state.user.role}`;
    $$('[data-admin-tab="inquiries"]').forEach((t) => { t.hidden = false; });
    if (state.user.role !== 'admin') {
      state.adminTab = 'inquiries';
      $$('.admin-tabs [data-admin-tab]').forEach((t) => { t.hidden = t.dataset.adminTab !== 'inquiries'; });
    }
    setAdminTab(state.adminTab);
    adminDialog.showModal();
    await loadAdminRecords();
  }
  $('#studioTrigger').addEventListener('click', openStudio);

  function setAdminTab(tab) {
    state.adminTab = tab;
    state.editing = null;
    $$('[data-admin-tab]', adminDialog).forEach((t) => {
      const active = t.dataset.adminTab === tab;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    });
    renderEditor();
    renderAdminRows();
  }
  $$('[data-admin-tab]', adminDialog).forEach((t) => t.addEventListener('click', () => setAdminTab(t.dataset.adminTab)));

  const IMAGES = ['hero-espresso.jpg', 'espresso-bar.jpg', 'coffee-flatlay.jpg', 'catering.jpg', 'iced-latte.jpg',
    'event-hall.jpg', 'coffee-cup.jpg', 'coffee-roast.jpg', 'pour-over.jpg', 'cafe-interior.jpg', 'coffee-beans.jpg',
    'workshop.jpg', 'brunch-table.jpg', 'cafe-bar.jpg', 'pastry.jpg', 'latte-art.jpg'];
  const imageOptions = (selected) => IMAGES.map((i) => `<option value="${i}" ${i === selected ? 'selected' : ''}>${i}</option>`).join('');

  function renderEditor() {
    const pane = $('#editorPane');
    const tab = state.adminTab;
    if (tab === 'inquiries' || (state.user && state.user.role !== 'admin')) { pane.innerHTML = '<h3>Inquiry desk</h3><p class="section-note">Select a status from the list to update its triage state.</p>'; return; }
    const e = state.editing || {};
    let fields = '';
    if (tab === 'sections') {
      fields = `
        <label class="field">Key <input name="key" value="${esc(e.key || '')}" required maxlength="64" placeholder="story"></label>
        <label class="field">Eyebrow <input name="eyebrow" value="${esc(e.eyebrow || '')}" required maxlength="120"></label>
        <label class="field">Title <input name="title" value="${esc(e.title || '')}" required maxlength="200"></label>
        <label class="field">Body <textarea name="body" rows="4" required minlength="10">${esc(e.body || '')}</textarea></label>
        <label class="field">Image <select name="image">${imageOptions(e.image || 'cafe-interior.jpg')}</select></label>
        <label class="field">Sort order <input name="sort_order" type="number" min="0" max="999" value="${e.sort_order ?? 0}"></label>
        <label class="field"><span><input type="checkbox" name="is_published" ${e.is_published !== false ? 'checked' : ''}> Published</span></label>`;
    } else if (tab === 'highlights') {
      fields = `
        <label class="field">Name <input name="name" value="${esc(e.name || '')}" required maxlength="120"></label>
        <label class="field">Category <input name="category" value="${esc(e.category || 'Bar')}" required maxlength="60"></label>
        <label class="field">Description <textarea name="description" rows="3" required minlength="5">${esc(e.description || '')}</textarea></label>
        <label class="field">Price (cents) <input name="price_cents" type="number" min="1" max="100000" value="${e.price_cents ?? 550}" required></label>
        <label class="field">Sort order <input name="sort_order" type="number" min="0" max="999" value="${e.sort_order ?? 0}"></label>
        <label class="field"><span><input type="checkbox" name="is_featured" ${e.is_featured ? 'checked' : ''}> Featured</span></label>`;
    } else {
      fields = `
        <label class="field">Title <input name="title" value="${esc(e.title || '')}" required maxlength="120"></label>
        <label class="field">Caption <input name="caption" value="${esc(e.caption || '')}" required maxlength="240"></label>
        <label class="field">Image <select name="image">${imageOptions(e.image || 'pour-over.jpg')}</select></label>
        <label class="field">Sort order <input name="sort_order" type="number" min="0" max="999" value="${e.sort_order ?? 0}"></label>`;
    }
    pane.innerHTML = `<h3>${state.editing ? 'Edit' : 'Add'} ${tab === 'sections' ? 'chapter' : tab === 'highlights' ? 'highlight' : 'frame'}</h3>
      <form id="editorForm" novalidate>${fields}
      <div class="editor-actions"><button class="btn-solid" type="submit">${state.editing ? 'Save changes' : 'Create'}</button>
      ${state.editing ? '<button class="btn-outline" type="button" id="cancelEdit">Cancel</button>' : ''}</div></form>`;
    $('#cancelEdit')?.addEventListener('click', () => { state.editing = null; renderEditor(); });
    $('#editorForm').addEventListener('submit', saveEditor);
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

  async function saveEditor(e) {
    e.preventDefault();
    const form = e.currentTarget;
    showFieldErrors(form);
    const tab = state.adminTab;
    const endpoint = tab === 'sections' ? 'sections' : tab === 'highlights' ? 'highlights' : 'gallery';
    const payload = formPayload(form);
    try {
      await api(`/api/admin/${endpoint}${state.editing ? '/' + state.editing.id : ''}`, {
        method: state.editing ? 'PUT' : 'POST', body: JSON.stringify(payload),
      });
      setStatus($('#adminStatus'), 'Saved to SQLite.', 'success');
      state.editing = null;
      await Promise.all([loadContent(), loadAdminRecords()]);
      renderEditor();
    } catch (err) {
      showFieldErrors(form, err.fields);
      setStatus($('#adminStatus'), err.message, 'error');
    }
  }

  function renderAdminRows() {
    const pane = $('#recordsPane');
    const tab = state.adminTab;
    const isAdmin = state.user && state.user.role === 'admin';
    if (tab === 'inquiries') {
      $('#inquiryBadge').textContent = String(state.inquiries.filter((i) => i.status === 'new').length);
      const exportBar = `<div style="display:flex;justify-content:flex-end;margin-bottom:10px"><a class="btn-outline" href="/api/admin/inquiries/export.csv">Export Inquiries CSV ↗</a></div>`;
      pane.innerHTML = exportBar + (state.inquiries.length ? state.inquiries.map((i) => `
        <article class="record-row">
          <div><h4>${esc(i.name)} · ${esc(i.topic)}</h4>
            <p>${esc(i.message)}</p>
            <p class="record-meta">${esc(i.email)}${i.phone ? ' · ' + esc(i.phone) : ''} · ${esc(i.created_at.slice(0, 16).replace('T', ' '))}</p></div>
          <select class="status-select" data-inquiry-id="${i.id}" aria-label="Status for ${esc(i.name)}">
            ${['new', 'contacted', 'archived'].map((s) => `<option value="${s}" ${i.status === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </article>`).join('') : '<p class="empty-note">No inquiries yet.</p>');
      $$('.status-select', pane).forEach((sel) => sel.addEventListener('change', async () => {
        try {
          await api(`/api/admin/inquiries/${sel.dataset.inquiryId}`, { method: 'PATCH', body: JSON.stringify({ status: sel.value }) });
          setStatus($('#adminStatus'), 'Inquiry status updated.', 'success');
          loadAdminRecords();
        } catch (err) { setStatus($('#adminStatus'), err.message, 'error'); }
      }));
      return;
    }
    const items = state.content[tab];
    const label = tab === 'sections' ? 'sections' : tab === 'highlights' ? 'highlights' : 'gallery';
    pane.innerHTML = items.length ? items.map((item) => `
      <article class="record-row">
        <div><h4>${esc(item.title || item.name || item.key)}</h4>
          <p>${esc(item.body || item.description || item.caption || '')}</p>
          <p class="record-meta">${item.price_cents ? money(item.price_cents) + ' · ' : ''}${esc(item.category || item.image || item.key || '')}${item.is_published === false ? ' · Draft' : ''}</p></div>
        ${isAdmin ? `<div class="record-actions"><button type="button" data-edit="${item.id}">Edit</button><button type="button" data-del="${item.id}">Delete</button></div>` : ''}
      </article>`).join('') : '<p class="empty-note">Nothing here yet — use the editor to create the first record.</p>';
    $$('[data-edit]', pane).forEach((btn) => btn.addEventListener('click', () => {
      state.editing = items.find((i) => i.id === Number(btn.dataset.edit));
      renderEditor();
      $('#editorPane').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }));
    $$('[data-del]', pane).forEach((btn) => btn.addEventListener('click', async () => {
      if (!confirm('Delete this record? This cannot be undone.')) return;
      try {
        await api(`/api/admin/${endpointFor(tab)}/${btn.dataset.del}`, { method: 'DELETE' });
        setStatus($('#adminStatus'), 'Record deleted.', 'success');
        if (state.editing && state.editing.id === Number(btn.dataset.del)) state.editing = null;
        await Promise.all([loadContent(), loadAdminRecords()]);
        renderEditor();
      } catch (err) { setStatus($('#adminStatus'), err.message, 'error'); }
    }));
  }

  const endpointFor = (tab) => tab === 'sections' ? 'sections' : tab === 'highlights' ? 'highlights' : 'gallery';

  async function loadAdminRecords() {
    if (!state.user) return;
    try {
      const [contentData, inquiryData] = await Promise.all([api('/api/admin/content'), api('/api/admin/inquiries')]);
      state.content = contentData;
      state.inquiries = inquiryData.items;
      renderChapters(); renderHighlights(); renderGallery();
      renderAdminRows();
    } catch (err) {
      setStatus($('#adminStatus'), err.message, 'error');
    }
  }

  // ---- Boot ----
  (async () => {
    try { const csrf = await api('/api/csrf'); state.csrf = csrf.csrf_token; } catch { /* handled on first API call */ }
    await Promise.all([refreshSession(), loadContent()]);
  })();
})();
