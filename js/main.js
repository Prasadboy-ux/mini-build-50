/* MiniBuild_50 — Showcase Controller (Vanilla ES6+, zero dependencies) */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const CONFIG = window.SITE_CONFIG || { developer: {}, contact: {} };
  const DATA = window.MINIBUILD || {};
  const MOTION = window.MINIBUILD_MOTION;
  const PROJECTS = DATA.projects || [];
  const VOLUMES = DATA.volumes || [];

  const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  const isConfigured = val => Boolean(val && !String(val).includes('[INSERT'));

  const storageGet = (key, fallback) => {
    try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
  };
  const storageSet = (key, val) => {
    try { localStorage.setItem(key, val); } catch { /* ignore storage restrictions */ }
  };

  const path = slug => `projects/${slug}/`;
  const liveUrl = p => p.port ? `http://127.0.0.1:${p.port}` : null;
  const githubTreeUrl = p => (p.status === 'completed' && DATA.repoUrl) ? `${DATA.repoUrl}/tree/main/projects/${p.slug}` : null;

  const CATEGORY_INFO = {
    Brand: { desc: 'Editorial hospitality presence, structured CMS collections, and vetted contact triage.', icon: '<path d="M12 3v18M5 8h14M7 21h10"/>' },
    Commerce: { desc: 'Digital menus, customizable subscriptions, and itemized multi-stage catering quotes.', icon: '<path d="M6 7h12l-1 13H7L6 7Zm3 0V5a3 3 0 0 1 6 0v2"/>' },
    Bookings: { desc: 'Conflict-safe table scheduling, dining floor plans, and capacity-guarded workshops.', icon: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>' },
    Growth: { desc: 'Points and stamp ledgers, membership tiering, and atomic single-use voucher wallets.', icon: '<path d="M12 2l2.9 6.1L22 9l-5 4.8L18.2 21 12 17.6 5.8 21 7 13.8 2 9l7.1-.9Z"/>' },
    Operations: { desc: 'High-speed POS registers, gram-accurate stock ledgers, and SQL-backed BI dashboards.', icon: '<path d="M4 19h16M7 15V9m5 6V5m5 10v-3"/>' },
    'Gaming & Cute Animation Studio': { desc: 'Ten playable pastel & pixel-art games with animated sprites, Canvas loops, Web Audio SFX & high scores.', icon: '<path d="M6 12h4M8 10v4M15 11h.01M18 13h.01M6 6h12a4 4 0 0 1 4 4v4a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4v-4a4 4 0 0 1 4-4Z"/>' },
    'SaaS & Productivity': { desc: 'Planned collaborative tools: sprint boards, markdown wikis, CRM, and OKR trackers.', icon: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16"/>' },
    'FinTech & Analytics': { desc: 'Planned invoicing studios, expense radars, MRR analytics, and cashflow models.', icon: '<path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>' },
    'DevTools & Automation': { desc: 'Planned webhook inspectors, cron monitors, schema explorers, and flag desks.', icon: '<path d="m8 9-4 3 4 3m8-6 4 3-4 3m-5 2 2-10"/>' },
    'Commerce & Platforms': { desc: 'Planned multi-vendor storefronts, auctions, rentals, and drop queues.', icon: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.2 11h11.6l2-7H6"/>' }
  };

  let volumeFilter = 'All';
  let statusFilter = 'All';
  let category = 'All';
  let query = '';
  let sortBy = 'liveFirst';
  let viewMode = storageGet('minibuild_view', 'grid') === 'list' ? 'list' : 'grid';
  let toastTimer = null;

  function toast(msg) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-show'), 2800);
  }

  /* Theme toggle with persistence */
  function applyTheme(theme) {
    const t = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', t);
    const metaTheme = $('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', t === 'light' ? '#F7F3EC' : '#110F0D');
    const btn = $('#themeToggle');
    const sun = $('#themeIconSun');
    const moon = $('#themeIconMoon');
    if (btn) {
      const isLight = t === 'light';
      btn.setAttribute('aria-pressed', String(isLight));
      btn.setAttribute('aria-label', isLight ? 'Switch to dark theme' : 'Switch to light theme');
    }
    if (sun && moon) {
      sun.hidden = t !== 'light';
      moon.hidden = t === 'light';
    }
  }
  applyTheme(storageGet('minibuild_theme', 'dark'));
  $('#themeToggle')?.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    applyTheme(next);
    storageSet('minibuild_theme', next);
    toast(`${next === 'light' ? 'Light' : 'Dark'} theme active`);
  });

  /* Hero Preview Deck & Ticker */
  const featuredSlugs = ['01-cafe-brand', '05-pos', '51-pixel-pet-world', '60-rhythm-star'];
  const featured = featuredSlugs.map(slug => PROJECTS.find(p => p.slug === slug)).filter(Boolean);
  const deckEl = $('#heroDeckList');
  if (deckEl) {
    deckEl.innerHTML = featured.map(p => `
      <a class="hero-deck__row" href="#/project/${esc(p.slug)}">
        <span class="hero-deck__num">${esc(p.num)}</span>
        <span class="hero-deck__name">${esc(p.brand)}<small>${esc(p.title)}</small></span>
        <span class="hero-deck__cat ${p.volume === 6 ? 'is-pastel' : ''}">${p.volume === 6 ? 'Playable Game' : esc(p.category)}</span>
      </a>
    `).join('');
  }

  const liveProjects = PROJECTS.filter(p => p.status === 'completed');
  const tickerTrack = $('#tickerTrack');
  if (tickerTrack) {
    tickerTrack.innerHTML = [...liveProjects, ...liveProjects].map(p =>
      `<a class="ticker__item" href="#/project/${esc(p.slug)}">${esc(p.brand)}</a>`
    ).join('');
  }

  /* Telemetry Breakdown Bar */
  const telemetryChart = $('#telemetryChart');
  if (telemetryChart && PROJECTS.length) {
    const vol1 = PROJECTS.filter(p => p.volume === 1 && p.status === 'completed').length;
    const vol6 = PROJECTS.filter(p => p.volume === 6 && p.status === 'completed').length;
    const planned = PROJECTS.filter(p => p.status === 'planned').length;
    const total = PROJECTS.length;
    telemetryChart.innerHTML = `
      <div class="telemetry-bar" role="img" aria-label="${vol1} Full-Stack, ${vol6} Playable Games, ${planned} Planned out of ${total} slots">
        <span class="telemetry-seg" style="width:${(vol1 / total * 100).toFixed(2)}%;background:var(--accent)"></span>
        <span class="telemetry-seg" style="width:${(vol6 / total * 100).toFixed(2)}%;background:var(--pastel)"></span>
        <span class="telemetry-seg" style="width:${(planned / total * 100).toFixed(2)}%;background:var(--faint);opacity:.38"></span>
      </div>
      <div class="telemetry-legend">
        <span><i class="telemetry-swatch" style="background:var(--accent)"></i> Vol 1 Full-Stack (${vol1})</span>
        <span><i class="telemetry-swatch" style="background:var(--pastel)"></i> Vol 6 Gaming Studio (${vol6})</span>
        <span><i class="telemetry-swatch" style="background:var(--faint);opacity:.5"></i> Vol 2–5 Planned Roadmap (${planned})</span>
      </div>
    `;
  }

  /* Volume Cards */
  const volGrid = $('#volumeGrid');
  if (volGrid) {
    volGrid.innerHTML = VOLUMES.map(v => {
      const items = PROJECTS.filter(p => p.volume === v.id);
      const doneCount = items.filter(p => p.status === 'completed').length;
      const pct = items.length ? Math.round((doneCount / items.length) * 100) : 0;
      const isLive = doneCount > 0;
      return `
        <button type="button" class="vol-card" data-vol-jump="${v.id}" style="--vol-accent:${esc(v.accent)}">
          <div class="vol-card__top">
            <span class="vol-card__code">${esc(v.code)} · ${esc(v.range)}</span>
            <span class="vol-card__status ${isLive ? 'is-live' : 'is-planned'}">${isLive ? `${doneCount}/${items.length} Live` : 'Planned'}</span>
          </div>
          <h3>${esc(v.title)}</h3>
          <p>${esc(v.summary)}</p>
          <div class="vol-card__prog"><span style="width:${pct}%"></span></div>
          <div class="vol-card__foot"><span>${items.length} Projects</span><span>Filter Volume →</span></div>
        </button>
      `;
    }).join('');
  }

  /* Categories Grid */
  const categoryList = [...new Set(PROJECTS.map(p => p.category))];
  const catGrid = $('#categoryGrid');
  if (catGrid) {
    catGrid.innerHTML = categoryList.map(cat => {
      const items = PROJECTS.filter(p => p.category === cat);
      const liveCount = items.filter(p => p.status === 'completed').length;
      const meta = CATEGORY_INFO[cat] || { desc: 'Portfolio project discipline.', icon: '<circle cx="12" cy="12" r="5"/>' };
      const isGaming = cat === 'Gaming & Cute Animation Studio';
      return `
        <button type="button" class="cat-card ${isGaming ? 'is-gaming' : ''}" data-cat-jump="${esc(cat)}">
          <div class="cat-card__top">
            <span class="cat-card__icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${meta.icon}</svg>
            </span>
            <span class="cat-card__count">${liveCount ? `${liveCount} live` : `${items.length} planned`}</span>
          </div>
          <h3>${esc(cat)}</h3>
          <p>${esc(meta.desc)}</p>
          <span class="cat-card__cta">Filter ${esc(cat)} →</span>
        </button>
      `;
    }).join('');
  }

  /* Filter Chips */
  const volFiltersEl = $('#volumeFilters');
  if (volFiltersEl) {
    const volOpts = [['All', 'All (60)'], ...VOLUMES.map(v => [String(v.id), `Vol ${v.id} (${PROJECTS.filter(p => p.volume === v.id).length})`])];
    volFiltersEl.innerHTML = volOpts.map(([val, label]) =>
      `<button type="button" class="chip ${val === 'All' ? 'is-active' : ''} ${val === '6' ? 'is-pastel' : ''}" data-vol="${esc(val)}" aria-pressed="${val === 'All'}">${esc(label)}</button>`
    ).join('');
    volFiltersEl.addEventListener('click', e => {
      const btn = e.target.closest('[data-vol]');
      if (btn) setVolume(btn.dataset.vol);
    });
  }

  const statusFiltersEl = $('#statusFilters');
  if (statusFiltersEl) {
    const liveTotal = PROJECTS.filter(p => p.status === 'completed').length;
    const plannedTotal = PROJECTS.filter(p => p.status === 'planned').length;
    const statusOpts = [
      ['All', `All (${PROJECTS.length})`],
      ['completed', `Completed & Live (${liveTotal})`],
      ['planned', `Planned Roadmap (${plannedTotal})`]
    ];
    statusFiltersEl.innerHTML = statusOpts.map(([val, label]) =>
      `<button type="button" class="chip ${val === 'All' ? 'is-active' : ''}" data-status="${esc(val)}" aria-pressed="${val === 'All'}">${esc(label)}</button>`
    ).join('');
    statusFiltersEl.addEventListener('click', e => {
      const btn = e.target.closest('[data-status]');
      if (btn) setStatusFilter(btn.dataset.status);
    });
  }

  const catFiltersEl = $('#categoryFilters');
  if (catFiltersEl) {
    const allCats = ['All', ...categoryList];
    catFiltersEl.innerHTML = allCats.map(c => {
      const count = c === 'All' ? PROJECTS.length : PROJECTS.filter(p => p.category === c).length;
      const isGaming = c === 'Gaming & Cute Animation Studio';
      return `<button type="button" class="chip ${c === 'All' ? 'is-active' : ''} ${isGaming ? 'is-pastel' : ''}" data-cat="${esc(c)}" aria-pressed="${c === 'All'}">${esc(c)} · ${count}</button>`;
    }).join('');
    catFiltersEl.addEventListener('click', e => {
      const btn = e.target.closest('[data-cat]');
      if (btn) setCategory(btn.dataset.cat);
    });
  }

  function syncChipStates() {
    $$('[data-vol]').forEach(b => {
      const a = b.dataset.vol === String(volumeFilter);
      b.classList.toggle('is-active', a);
      b.setAttribute('aria-pressed', String(a));
    });
    $$('[data-vol-jump]').forEach(c => c.classList.toggle('is-selected', c.dataset.volJump === String(volumeFilter)));
    $$('[data-status]').forEach(b => {
      const a = b.dataset.status === statusFilter;
      b.classList.toggle('is-active', a);
      b.setAttribute('aria-pressed', String(a));
    });
    $$('[data-cat]').forEach(b => {
      const a = b.dataset.cat === category;
      b.classList.toggle('is-active', a);
      b.setAttribute('aria-pressed', String(a));
    });
    $$('[data-cat-jump]').forEach(c => c.classList.toggle('is-selected', c.dataset.catJump === category));
  }

  function setVolume(v) { volumeFilter = v; syncChipStates(); renderWithSkeleton(); }
  function setStatusFilter(s) { statusFilter = s; syncChipStates(); renderWithSkeleton(); }
  function setCategory(c) { category = c; syncChipStates(); renderWithSkeleton(); }

  $('#volumeGrid')?.addEventListener('click', e => {
    const card = e.target.closest('[data-vol-jump]');
    if (!card) return;
    setVolume(card.dataset.volJump);
    $('#collection')?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth' });
  });

  $('#categoryGrid')?.addEventListener('click', e => {
    const card = e.target.closest('[data-cat-jump]');
    if (!card) return;
    setCategory(card.dataset.catJump);
    $('#collection')?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth' });
  });

  $('#heroPlayGamesBtn')?.addEventListener('click', () => {
    volumeFilter = '6';
    statusFilter = 'All';
    category = 'All';
    syncChipStates();
    renderCards();
    $('#collection')?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth' });
  });

  /* View Mode Toggle */
  function applyViewMode(mode) {
    viewMode = mode === 'list' ? 'list' : 'grid';
    $('#projectGrid')?.classList.toggle('is-list', viewMode === 'list');
    $('#viewGrid')?.setAttribute('aria-pressed', String(viewMode === 'grid'));
    $('#viewList')?.setAttribute('aria-pressed', String(viewMode === 'list'));
    storageSet('minibuild_view', viewMode);
  }
  applyViewMode(viewMode);
  $('#viewGrid')?.addEventListener('click', () => applyViewMode('grid'));
  $('#viewList')?.addEventListener('click', () => applyViewMode('list'));

  /* Search & Sort */
  function syncSearchControls() {
    const clearBtn = $('#searchClear');
    if (clearBtn) clearBtn.hidden = query.length === 0;
  }
  $('#projectSearch')?.addEventListener('input', e => {
    query = e.target.value.trim().toLowerCase();
    syncSearchControls();
    renderCards();
  });
  $('#searchClear')?.addEventListener('click', () => {
    const input = $('#projectSearch');
    if (input) { input.value = ''; input.focus(); }
    query = '';
    syncSearchControls();
    renderCards();
  });
  $('#projectSort')?.addEventListener('change', e => {
    sortBy = e.target.value;
    renderCards();
  });

  function resetAllFilters() {
    if ($('#projectSearch')) $('#projectSearch').value = '';
    if ($('#projectSort')) $('#projectSort').value = 'liveFirst';
    query = '';
    sortBy = 'liveFirst';
    volumeFilter = 'All';
    statusFilter = 'All';
    category = 'All';
    syncSearchControls();
    syncChipStates();
    renderCards();
    toast('Filters reset');
  }
  $('#clearFilters')?.addEventListener('click', resetAllFilters);
  $('#emptyResetBtn')?.addEventListener('click', resetAllFilters);

  function matches(p) {
    if (volumeFilter !== 'All' && String(p.volume) !== String(volumeFilter)) return false;
    if (statusFilter !== 'All' && p.status !== statusFilter) return false;
    if (category !== 'All' && p.category !== category) return false;
    if (!query) return true;
    const hay = [
      p.num, `vol ${p.volume}`, `volume ${p.volume}`, p.slug, p.brand, p.title, p.category,
      p.tagline, p.summary, p.statusLabel, ...(p.features || []), ...(p.badges || [])
    ].join(' ').toLowerCase();
    return query.split(/\s+/).every(term => hay.includes(term));
  }

  function sortedList(list) {
    const copy = [...list];
    if (sortBy === 'liveFirst') {
      return copy.sort((a, b) => {
        if (a.status !== b.status) return a.status === 'completed' ? -1 : 1;
        return a.num.localeCompare(b.num);
      });
    }
    if (sortBy === 'volume') return copy.sort((a, b) => (a.volume - b.volume) || a.num.localeCompare(b.num));
    if (sortBy === 'brand') return copy.sort((a, b) => a.brand.localeCompare(b.brand));
    if (sortBy === 'title') return copy.sort((a, b) => a.title.localeCompare(b.title));
    return copy.sort((a, b) => a.num.localeCompare(b.num));
  }

  let skelTimer = null;
  function renderWithSkeleton() {
    const skel = $('#gridSkeleton');
    const grid = $('#projectGrid');
    if (!skel || !grid || reduceMotion()) {
      renderCards();
      return;
    }
    clearTimeout(skelTimer);
    grid.hidden = true;
    skel.hidden = false;
    skelTimer = setTimeout(() => {
      skel.hidden = true;
      grid.hidden = false;
      renderCards();
    }, 110);
  }

  function renderCards() {
    const grid = $('#projectGrid');
    if (!grid) return;
    const filtered = sortedList(PROJECTS.filter(matches));

    grid.innerHTML = filtered.map(p => {
      const base = path(p.slug);
      const isPlanned = p.status === 'planned';
      const isGame = p.volume === 6;
      const ghUrl = githubTreeUrl(p);
      const live = liveUrl(p);

      let sourceButtons = '';
      if (isPlanned) {
        sourceButtons = `<span class="card__demo" style="opacity:.78"><i class="dot dot--shot" aria-hidden="true"></i> Planned · Vol ${p.volume} Blueprint</span>`;
      } else if (isGame) {
        sourceButtons = `
          <a class="card__play" href="${esc(base)}index.html" target="_blank" rel="noopener noreferrer">Play Game ★ ↗</a>
          ${ghUrl ? `<a class="card__demo" href="${esc(ghUrl)}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>` : ''}
          <a class="card__demo" href="${esc(p.docs)}" target="_blank" rel="noopener noreferrer">README ↗</a>
        `;
      } else {
        sourceButtons = `
          ${live ? `<a class="card__live" href="${esc(live)}" target="_blank" rel="noopener noreferrer"><i class="dot dot--demo" aria-hidden="true"></i> Flask :${esc(p.port)} ↗</a>` : ''}
          <a class="card__demo" href="${esc(base)}index.html" target="_blank" rel="noopener noreferrer">Static demo ↗</a>
          ${ghUrl ? `<a class="card__demo" href="${esc(ghUrl)}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>` : ''}
        `;
      }

      return `
        <article class="card ${isPlanned ? 'is-planned' : ''} ${isGame ? 'is-gaming' : ''}" style="--card-accent:${esc(p.accent)};--card-surface:${esc(p.surface)}">
          <a class="card__media" href="#/project/${esc(p.slug)}" aria-label="Open ${esc(p.brand)} project detail">
            <img src="${esc(p.screenshot)}" alt="${esc(p.brand)} — ${esc(p.title)} preview" loading="lazy">
            <span class="card__num">${esc(p.num)} / 60 · VOL ${p.volume}</span>
            <span class="card__status-pill">${esc(p.statusLabel)}</span>
            <span class="card__cat">${esc(p.category)}</span>
          </a>
          <div class="card__body">
            <p class="card__brand">${esc(p.brand)}</p>
            <h3 class="card__title"><a href="#/project/${esc(p.slug)}">${esc(p.title)}</a></h3>
            <p class="card__tagline">${esc(p.tagline)} — ${esc(p.summary)}</p>
            <div class="card__badges">${(p.badges || []).slice(0, 5).map(b => `<span class="card__badge">${esc(b)}</span>`).join('')}</div>
            <div class="card__sources">${sourceButtons}</div>
            <div class="card__foot">
              <a class="card__open" href="#/project/${esc(p.slug)}">View Details →</a>
              <span class="card__shot">${isPlanned ? 'Roadmap' : isGame ? 'Playable Live' : 'Flask + SQLite'}</span>
            </div>
          </div>
        </article>
      `;
    }).join('');

    const hasActiveFilter = volumeFilter !== 'All' || statusFilter !== 'All' || category !== 'All' || query !== '' || sortBy !== 'liveFirst';
    const countEl = $('#resultCount');
    const clearEl = $('#clearFilters');
    const emptyEl = $('#emptyState');
    const emptyMsgEl = $('#emptyMessage');

    if (countEl) countEl.textContent = `${filtered.length} OF ${PROJECTS.length} PORTFOLIO SLOTS SHOWN`;
    if (clearEl) clearEl.hidden = !hasActiveFilter;
    if (emptyEl) emptyEl.hidden = filtered.length > 0;
    if (emptyMsgEl && filtered.length === 0) {
      emptyMsgEl.textContent = query ? `No projects matched "${query}".` : 'No projects found for the active filters.';
    }
  }

  /* Portfolio CSV Export (formula-safe) & Print */
  function csvCell(val) {
    const raw = String(val ?? '').replace(/\0/g, '');
    const safe = /^[=+\-@\t\r]/.test(raw.trimStart()) ? "'" + raw : raw;
    return `"${safe.replace(/"/g, '""')}"`;
  }
  $('#exportCatalogCsv')?.addEventListener('click', () => {
    const headers = ['Number', 'Slug', 'Volume', 'Brand', 'Title', 'Category', 'Status', 'Tech Stack', 'Summary'];
    const rows = PROJECTS.map(p => [
      p.num, p.slug, `Volume ${p.volume}`, p.brand, p.title, p.category,
      p.statusLabel, (p.badges || []).join(' | '), p.summary
    ]);
    const csv = [headers.map(csvCell).join(','), ...rows.map(r => r.map(csvCell).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'minibuild-50-catalog-by-p-prasad.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast('Portfolio catalog CSV downloaded');
  });
  $('#printPortfolioBtn')?.addEventListener('click', () => window.print());

  /* Developer Profile & Contact Section from centralized SITE_CONFIG */
  const devEl = $('#developerProfile');
  if (devEl) {
    const dev = CONFIG.developer || {};
    devEl.innerHTML = `
      <div class="dev-avatar" aria-hidden="true">PP</div>
      <div>
        <p class="eyebrow" style="margin-bottom:6px">${esc(dev.credit || 'Created & Developed by P. Prasad')}</p>
        <h3 style="margin-bottom:6px">${esc(dev.name || 'P. Prasad')} · <span style="color:var(--accent)">${esc(dev.brand || 'MiniBuild_50')}</span></h3>
        <p style="margin:0 0 8px;color:var(--muted);font-size:14px">${esc(dev.bio || '')}</p>
        <div class="dev-focus-row">${(dev.focus || []).map(f => `<span class="dev-focus-tag">${esc(f)}</span>`).join('')}</div>
      </div>
      <div class="dev-sig-box">
        <strong>DEVELOPER SIGNATURE</strong>
        <em>"${esc(dev.signature || 'Designed, Built & Developed with passion by P. Prasad.')}"</em>
      </div>
    `;
  }

  const contactGridEl = $('#contactGrid');
  if (contactGridEl) {
    const c = CONFIG.contact || {};
    const emailSet = isConfigured(c.email);
    const liSet = isConfigured(c.linkedin);
    const webSet = isConfigured(c.website);
    const ghSet = isConfigured(c.github);

    contactGridEl.innerHTML = `
      <div class="contact-grid">
        <div class="contact-item">
          <div class="contact-item__head">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>
            <span>Email</span>
          </div>
          <div class="contact-item__val ${emailSet ? '' : 'is-placeholder'}">${esc(c.email)}</div>
          <div class="contact-item__actions">
            <a class="btn btn--accent btn--sm" id="contactEmailLink" href="${emailSet ? `mailto:${encodeURIComponent(c.email)}` : 'mailto:'}" ${emailSet ? '' : 'data-placeholder-link="email"'}>Send Email ↗</a>
            <button class="btn btn--ghost btn--sm" id="copyEmailBtn" type="button">Copy Email</button>
          </div>
        </div>

        <div class="contact-item">
          <div class="contact-item__head">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6Z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/></svg>
            <span>LinkedIn</span>
          </div>
          <div class="contact-item__val ${liSet ? '' : 'is-placeholder'}">${esc(c.linkedin)}</div>
          <div class="contact-item__actions">
            <a class="btn btn--ghost btn--sm" href="${liSet ? esc(c.linkedin) : '#contact'}" ${liSet ? 'target="_blank" rel="noopener noreferrer"' : 'data-placeholder-link="linkedin"'}>Open LinkedIn ↗</a>
          </div>
        </div>

        <div class="contact-item">
          <div class="contact-item__head">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"/></svg>
            <span>GitHub</span>
          </div>
          <div class="contact-item__val">${esc(c.github)}</div>
          <div class="contact-item__actions">
            <a class="btn btn--accent btn--sm" href="${ghSet ? esc(c.github) : '#contact'}" target="_blank" rel="noopener noreferrer">Open GitHub ↗</a>
          </div>
        </div>

        <div class="contact-item">
          <div class="contact-item__head">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z"/></svg>
            <span>Portfolio Website</span>
          </div>
          <div class="contact-item__val ${webSet ? '' : 'is-placeholder'}">${esc(c.website)}</div>
          <div class="contact-item__actions">
            <a class="btn btn--ghost btn--sm" href="${webSet ? esc(c.website) : '#contact'}" ${webSet ? 'target="_blank" rel="noopener noreferrer"' : 'data-placeholder-link="website"'}>Visit Website ↗</a>
          </div>
        </div>
      </div>

      <div class="contact-footer">
        <span><strong>Created &amp; Developed by ${esc(CONFIG.developer?.name || 'P. Prasad')}</strong> · Config source: <code>js/site-config.js</code></span>
        <em>${esc(CONFIG.developer?.signature || 'Designed, Built & Developed with passion by P. Prasad.')}</em>
      </div>
    `;

    contactGridEl.addEventListener('click', async e => {
      const placeholder = e.target.closest('[data-placeholder-link]');
      if (placeholder) {
        e.preventDefault();
        toast(`Configure ${placeholder.dataset.placeholderLink} in js/site-config.js`);
        return;
      }
      if (e.target.closest('#copyEmailBtn')) {
        if (!emailSet) {
          toast('Email is set to [INSERT YOUR EMAIL] in js/site-config.js');
          return;
        }
        try {
          await navigator.clipboard.writeText(c.email);
          toast(`Copied ${c.email}`);
        } catch {
          toast('Copy failed — please copy manually');
        }
      }
    });
  }

  /* Copy Quick Start & Repo Links */
  $('#copyStartBtn')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('#startCmdCode')?.textContent || '');
      toast('Quick-start commands copied');
    } catch {
      toast('Copy failed — select and copy manually');
    }
  });

  const repoLinks = [
    ['Architecture', 'docs/ARCHITECTURE.md'],
    ['Design System', 'docs/DESIGN_SYSTEM.md'],
    ['Project Catalog', 'docs/PROJECT_CATALOG.md'],
    ['Master Audit', 'docs/MASTER_ENGINEERING_AUDIT.md'],
    ['Testing & QA', 'docs/TESTING.md'],
    ['Changelog', 'docs/CHANGELOG.md'],
    ['Contributing', 'CONTRIBUTING.md']
  ];
  if (DATA.repoUrl) {
    if ($('#heroGithubBtn')) $('#heroGithubBtn').href = DATA.repoUrl;
    if ($('#repoLinks')) {
      $('#repoLinks').innerHTML = `<a class="btn btn--accent btn--sm" href="${esc(DATA.repoUrl)}" target="_blank" rel="noopener noreferrer">GitHub Repository ↗</a>` +
        repoLinks.map(([label, href]) => `<a class="btn btn--ghost btn--sm" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`).join('');
    }
    if ($('#repoStatus')) {
      $('#repoStatus').innerHTML = `<strong>Repository linked</strong>Source tracked at ${esc(DATA.repoUrl)}. Builds 01–10 and 51–60 are implemented; 11–50 remain planned roadmap slots.`;
    }
  }

  /* Detail Page Rendering */
  function fillDetail(p) {
    const idx = PROJECTS.indexOf(p);
    const prev = PROJECTS[(idx - 1 + PROJECTS.length) % PROJECTS.length];
    const next = PROJECTS[(idx + 1) % PROJECTS.length];
    const base = path(p.slug);
    const isPlanned = p.status === 'planned';
    const isGame = p.volume === 6;
    const live = liveUrl(p);
    const gamePlayHref = `${base}index.html`;
    const ghUrl = githubTreeUrl(p);

    $('#detail').style.setProperty('--detail-accent', p.accent);
    $('#detailEyebrow').textContent = `BUILD ${p.num} / 60 · VOLUME ${p.volume} · ${p.statusLabel.toUpperCase()}`;
    $('#detailTitle').textContent = p.title;
    $('#detailTagline').textContent = `${p.brand} — ${p.tagline}`;
    $('#detailSummary').textContent = p.summary;
    $('#detailIdentity').textContent = `Visual direction: ${p.identity}`;
    $('#detailImg').src = isPlanned ? p.screenshot : p.image;
    $('#detailImg').alt = `${p.brand} — ${p.title} preview`;

    const crumbs = $('#detailBreadcrumbs');
    if (crumbs) {
      crumbs.innerHTML = `
        <a href="#top">Home</a>
        <span aria-hidden="true">/</span>
        <a href="#collection">Projects</a>
        <span aria-hidden="true">/</span>
        <button type="button" class="btn btn--ghost btn--sm" id="crumbVolBtn" style="min-height:auto;padding:2px 8px;font-size:11px;border-color:transparent;color:var(--accent)">Volume ${p.volume}</button>
        <span aria-hidden="true">/</span>
        <span aria-current="page">${esc(p.brand)}</span>
      `;
      $('#crumbVolBtn')?.addEventListener('click', () => {
        volumeFilter = String(p.volume);
        syncChipStates();
        renderCards();
        location.hash = '#collection';
      });
    }

    if (isPlanned) {
      $('#detailActions').innerHTML = `
        <span class="btn btn--ghost" style="cursor:default;opacity:.8">Planned Roadmap Slot (${p.num}) — Not Yet Implemented</span>
        <a class="btn btn--ghost" href="docs/PROJECT_CATALOG.md" target="_blank" rel="noopener noreferrer">Roadmap Catalog ↗</a>
      `;
    } else if (isGame) {
      $('#detailActions').innerHTML = `
        <a class="btn btn--pastel" href="${esc(gamePlayHref)}" target="_blank" rel="noopener noreferrer">Play Live Game ★ ↗</a>
        ${ghUrl ? `<a class="btn btn--ghost" href="${esc(ghUrl)}" target="_blank" rel="noopener noreferrer">GitHub Source ↗</a>` : ''}
        <a class="btn btn--ghost" href="${esc(p.docs)}" target="_blank" rel="noopener noreferrer">Game README ↗</a>
      `;
    } else {
      $('#detailActions').innerHTML = `
        ${live ? `<a class="btn btn--accent" href="${esc(live)}" target="_blank" rel="noopener noreferrer">Open Flask App (:${esc(p.port)}) ↗</a>` : ''}
        <a class="btn btn--ghost" href="${esc(gamePlayHref)}" target="_blank" rel="noopener noreferrer">Open Static Demo ↗</a>
        ${ghUrl ? `<a class="btn btn--ghost" href="${esc(ghUrl)}" target="_blank" rel="noopener noreferrer">GitHub Source ↗</a>` : ''}
        <a class="btn btn--ghost" href="${esc(p.docs)}" target="_blank" rel="noopener noreferrer">Project README ↗</a>
      `;
    }

    $('#detailBadges').innerHTML = (p.badges || []).map(b => `<span>${esc(b)}</span>`).join('');
    $('#detailHighlights').innerHTML = (p.highlights || []).map(h => `<li>${esc(h)}</li>`).join('');
    $('#detailFeaturesTitle').textContent = isPlanned ? 'Planned Capabilities' : 'Capabilities';
    $('#detailFeatures').innerHTML = (p.features || []).map(f => `<li>${esc(f)}</li>`).join('');

    if (isPlanned) {
      $('#detailFilesTitle').textContent = 'Planned Modules';
      $('#detailFiles').innerHTML = [
        'HTML5 semantic templates & custom CSS3 tokens',
        'Vanilla ES6+ interactive client module',
        'Python / Flask REST endpoints & SQLite schema',
        'Automated pytest + Playwright viewport suite'
      ].map(m => `<li>${esc(m)}</li>`).join('');
      $('#detailRuntimeTitle').textContent = 'Implementation Status';
      $('#detailCredsIntro').textContent = `Slot ${p.num} belongs to Volume ${p.volume} and is honestly tracked as Planned. No live endpoint or source directory is published yet.`;
      $('#detailCreds').innerHTML = '<li><strong>Status:</strong> Planned Roadmap</li><li><strong>Developer:</strong> P. Prasad</li>';
    } else if (isGame) {
      $('#detailFilesTitle').textContent = 'Project files';
      $('#detailFiles').innerHTML = (p.files || []).map(f =>
        `<li><a href="${esc(base + f)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent)">${esc(f)} ↗</a></li>`
      ).join('');
      $('#detailRuntimeTitle').textContent = 'Controls & Persistence';
      $('#detailCredsIntro').textContent = 'Runs directly in any modern desktop or mobile browser with zero build tools or backend required:';
      $('#detailCreds').innerHTML = '<li><strong>Storage:</strong> Browser <code>localStorage</code> high scores</li><li><strong>Audio:</strong> Web Audio API SFX + Mute button</li><li><strong>Controls:</strong> Keyboard, Mouse &amp; Touch</li>';
    } else {
      $('#detailFilesTitle').textContent = 'Project files';
      $('#detailFiles').innerHTML = (p.files || []).map(f =>
        `<li><a href="${esc(base + f)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent)">${esc(f)} ↗</a></li>`
      ).join('');
      $('#detailRuntimeTitle').textContent = 'Demo accounts & runtime';
      $('#detailCredsIntro').textContent = 'Run Flask migrations, seed sample data, and launch the local server to sign in with seeded role accounts:';
      const accts = DATA.demoAccounts || {};
      $('#detailCreds').innerHTML = Object.entries(accts).map(([role, [email, pass]]) =>
        `<li><strong>${esc(role)}:</strong> <code>${esc(email)}</code> / <code>${esc(pass)}</code></li>`
      ).join('');
    }

    document.title = `${p.brand} — ${p.title} · MiniBuild_50`;
    const previewOpenUrl = isGame ? gamePlayHref : (live || '#collection');
    $('#previewBlock').hidden = isPlanned;
    $('#detailShots').hidden = isPlanned;
    if (!isPlanned) {
      $('#previewUrl').textContent = isGame ? gamePlayHref : live;
      $('#previewOpen').href = previewOpenUrl;
      $('#previewOpen').textContent = isGame ? 'Play fullscreen ↗' : 'Open live app ↗';
      $('#previewLoad').textContent = isGame ? 'Launch interactive game here' : 'Load live app preview';
      $('#previewFallbackText').textContent = isGame
        ? 'Click "Launch interactive game here" to play directly inside this frame, or open fullscreen in a new tab.'
        : 'Start this project\'s Flask server on its local port, then choose "Load live app preview" — or open the preserved static Volume One demo immediately.';
      $('#shotDesktop').src = p.screenshot;
      $('#shotDesktop').alt = `${p.brand} desktop preview`;
      $('#shotMobile').src = p.mobileScreenshot;
      $('#shotMobile').alt = `${p.brand} mobile preview`;
      $('#fallbackImg').src = p.screenshot;
      $('#fallbackImg').alt = `${p.brand} captured preview`;
    }

    $('#prevProject').href = `#/project/${esc(prev.slug)}`;
    $('#prevProject').textContent = `← ${prev.num} ${prev.brand}`;
    $('#nextProject').href = `#/project/${esc(next.slug)}`;
    $('#nextProject').textContent = `${next.num} ${next.brand} →`;

    const frame = $('#previewFrame');
    frame.hidden = true;
    frame.src = 'about:blank';
    $('#previewFallback').hidden = false;
    $('#previewDot').classList.remove('is-live');
    $('#previewLabel').textContent = isGame ? 'INTERACTIVE GAME READY' : 'SCREENSHOT PREVIEW';
    $('#previewLoad').disabled = false;
  }

  $('#previewLoad')?.addEventListener('click', () => {
    const frame = $('#previewFrame');
    const loadBtn = $('#previewLoad');
    const openHref = $('#previewOpen')?.href;
    if (!frame || !openHref) return;
    loadBtn.disabled = true;
    loadBtn.textContent = 'Loading preview…';
    frame.hidden = false;
    $('#previewFallback').hidden = true;
    $('#previewDot').classList.add('is-live');
    $('#previewLabel').textContent = 'INTERACTIVE FRAME ACTIVE';
    const onReady = () => {
      loadBtn.disabled = false;
      loadBtn.textContent = 'Reload preview';
    };
    frame.addEventListener('load', onReady, { once: true });
    frame.src = openHref;
    setTimeout(onReady, 1800);
  });

  /* Navigation & Scroll Spy */
  function closeNav() {
    $('#navLinks')?.classList.remove('is-open');
    $('#navToggle')?.setAttribute('aria-expanded', 'false');
  }
  $('#navToggle')?.addEventListener('click', () => {
    const open = $('#navLinks')?.classList.toggle('is-open');
    $('#navToggle')?.setAttribute('aria-expanded', String(Boolean(open)));
  });
  $('#navLinks')?.addEventListener('click', e => { if (e.target.closest('a')) closeNav(); });

  function moveIndicator(activeLink) {
    const indicator = $('#navIndicator');
    const nav = $('#navLinks');
    if (!indicator || !nav) return;
    if (!activeLink || window.innerWidth <= 980) { indicator.style.opacity = '0'; return; }
    const navRect = nav.getBoundingClientRect();
    const linkRect = activeLink.getBoundingClientRect();
    indicator.style.opacity = '1';
    indicator.style.width = `${Math.max(0, linkRect.width - 20)}px`;
    indicator.style.transform = `translateX(${linkRect.left - navRect.left + 10}px)`;
  }

  function updateActiveNav(targetId) {
    let matched = null;
    $$('#navLinks a[data-nav]').forEach(a => {
      const isMatch = a.dataset.nav === targetId;
      a.classList.toggle('is-active', isMatch);
      if (isMatch) matched = a;
    });
    moveIndicator(matched);
  }

  const spyIds = ['top', 'volumes', 'categories', 'collection', 'about', 'contact'];
  function handleScrollSpy() {
    $('#backToTop')?.classList.toggle('is-visible', window.scrollY > 420);
    if (!$('#detail')?.hidden || !$('#notFoundView')?.hidden) { moveIndicator(null); return; }
    const pos = window.scrollY + 140;
    let active = 'top';
    for (const id of spyIds) {
      const sec = $(`#${id}`);
      if (sec && !sec.hidden && sec.offsetTop <= pos) active = id;
    }
    updateActiveNav(active);
  }
  window.addEventListener('scroll', handleScrollSpy, { passive: true });
  window.addEventListener('resize', () => moveIndicator($('#navLinks a.is-active')));

  $('#backToTop')?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' }));
  $('#navSearchBtn')?.addEventListener('click', () => {
    if (!$('#detail')?.hidden || !$('#notFoundView')?.hidden) location.hash = '#collection';
    else $('#collection')?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth' });
    $('#projectSearch')?.focus({ preventScroll: true });
  });

  /* Routing */
  const homeSections = ['.hero', '.ticker', '#volumes', '#categories', '#collection', '#about', '#contact'];
  const validAnchorHashes = new Set(['', '#', '#top', '#volumes', '#categories', '#collection', '#about', '#contact', '#repository']);
  function setHomeVisible(visible) {
    homeSections.forEach(sel => { const el = $(sel); if (el) el.hidden = !visible; });
  }

  function route() {
    const hash = location.hash;
    const match = hash.match(/^#\/project\/([\w-]+)$/);
    const detail = $('#detail');
    const notFound = $('#notFoundView');
    const frame = $('#previewFrame');
    closeNav();

    if (match) {
      const project = PROJECTS.find(x => x.slug === match[1]);
      if (project) {
        setHomeVisible(false);
        if (notFound) notFound.hidden = true;
        if (detail) detail.hidden = false;
        fillDetail(project);
        updateActiveNav('');
        window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
        return;
      }
      setHomeVisible(false);
      if (detail) detail.hidden = true;
      if (frame) frame.src = 'about:blank';
      if (notFound) notFound.hidden = false;
      document.title = '404 — Project Not Found · MiniBuild_50';
      updateActiveNav('');
      window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
      return;
    }

    if (hash && !validAnchorHashes.has(hash)) {
      setHomeVisible(false);
      if (detail) detail.hidden = true;
      if (frame) frame.src = 'about:blank';
      if (notFound) notFound.hidden = false;
      document.title = '404 — Page Not Found · MiniBuild_50';
      updateActiveNav('');
      window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
      return;
    }

    if (detail) detail.hidden = true;
    if (notFound) notFound.hidden = true;
    if (frame) frame.src = 'about:blank';
    setHomeVisible(true);
    document.title = 'MiniBuild_50 — Full-Stack Development Portfolio · P. Prasad';
    if (hash && hash !== '#') {
      const target = $(hash);
      if (target) setTimeout(() => target.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth' }), 30);
    }
    handleScrollSpy();
  }
  window.addEventListener('hashchange', route);

  /* Keyboard shortcuts */
  document.addEventListener('keydown', e => {
    const tag = document.activeElement?.tagName;
    if (e.key === 'Escape') {
      closeNav();
      if (document.activeElement === $('#projectSearch') && query) $('#searchClear')?.click();
    }
    if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(tag) && $('#detail')?.hidden && $('#notFoundView')?.hidden) {
      e.preventDefault();
      $('#projectSearch')?.focus();
    }
  });

  if (MOTION) {
    MOTION.animateStagger('[data-hero-stagger]', { y: 18, duration: 540, stagger: 55 });
    MOTION.animateCounters();
    MOTION.observeReveals('[data-reveal]');
    MOTION.bindCardTilt($('#projectGrid'));
  }

  renderCards();
  route();
  handleScrollSpy();
})();
