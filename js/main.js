/* MiniBuild 50 — Showcase Controller (Vanilla ES6+, zero dependencies) */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const DATA = window.MINIBUILD;
  const PROJECTS = DATA.projects || [];
  const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const esc = s => String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  const storageGet = (key, fallback) => {
    try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
  };
  const storageSet = (key, val) => {
    try { localStorage.setItem(key, val); } catch { /* ignore storage restrictions */ }
  };

  const path = slug => `projects/${slug}/`;
  const liveUrl = p => `http://127.0.0.1:${p.port}`;

  const CATEGORY_INFO = {
    Brand: {
      desc: 'Editorial hospitality presence, structured CMS collections, and vetted contact triage.',
      icon: '<path d="M12 3v18M5 8h14M7 21h10"/>'
    },
    Commerce: {
      desc: 'Digital menus, customizable subscriptions, and itemized multi-stage catering quotes.',
      icon: '<path d="M6 7h12l-1 13H7L6 7Zm3 0V5a3 3 0 0 1 6 0v2"/>'
    },
    Bookings: {
      desc: 'Conflict-safe table scheduling, dining floor plans, and capacity-guarded workshops.',
      icon: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>'
    },
    Growth: {
      desc: 'Points and stamp ledgers, membership tiering, and atomic single-use voucher wallets.',
      icon: '<path d="M12 2l2.9 6.1L22 9l-5 4.8L18.2 21 12 17.6 5.8 21 7 13.8 2 9l7.1-.9Z"/>'
    },
    Operations: {
      desc: 'High-speed POS registers, gram-accurate stock ledgers, and SQL-backed BI dashboards.',
      icon: '<path d="M4 19h16M7 15V9m5 6V5m5 10v-3"/>'
    }
  };

  let category = 'All';
  let query = '';
  let sortBy = 'num';
  let viewMode = storageGet('minibuild_view', 'grid') === 'list' ? 'list' : 'grid';
  let toastTimer = null;

  function toast(msg) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-show'), 2600);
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
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'light' ? 'dark' : 'light';
    applyTheme(next);
    storageSet('minibuild_theme', next);
    toast(`${next === 'light' ? 'Light' : 'Dark'} theme active`);
  });

  /* Hero preview deck & ticker */
  const featuredSlugs = ['01-cafe-brand', '02-digital-menu', '05-pos', '10-analytics'];
  const featured = featuredSlugs.map(slug => PROJECTS.find(p => p.slug === slug)).filter(Boolean);
  const deckEl = $('#heroDeckList');
  if (deckEl) {
    deckEl.innerHTML = featured.map(p => `
      <a class="hero-deck__row" href="#/project/${esc(p.slug)}">
        <span class="hero-deck__num">${esc(p.num)}</span>
        <span class="hero-deck__name">${esc(p.brand)}<small>${esc(p.title)}</small></span>
        <span class="hero-deck__cat">${esc(p.category)}</span>
      </a>
    `).join('');
  }

  const tickerTrack = $('#tickerTrack');
  if (tickerTrack) {
    tickerTrack.innerHTML = [...PROJECTS, ...PROJECTS].map(p =>
      `<a class="ticker__item" href="#/project/${esc(p.slug)}">${esc(p.brand)}</a>`
    ).join('');
  }

  /* Categories overview */
  const categoryList = [...new Set(PROJECTS.map(p => p.category))];
  const catGrid = $('#categoryGrid');
  if (catGrid) {
    catGrid.innerHTML = categoryList.map(cat => {
      const count = PROJECTS.filter(p => p.category === cat).length;
      const meta = CATEGORY_INFO[cat] || { desc: 'Implemented café application group.', icon: '<circle cx="12" cy="12" r="5"/>' };
      return `
        <button type="button" class="cat-card" data-cat-jump="${esc(cat)}">
          <div class="cat-card__top">
            <span class="cat-card__icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${meta.icon}</svg>
            </span>
            <span class="cat-card__count">${count} ${count === 1 ? 'build' : 'builds'}</span>
          </div>
          <h3>${esc(cat)}</h3>
          <p>${esc(meta.desc)}</p>
          <span class="cat-card__cta">Filter ${esc(cat)} →</span>
        </button>
      `;
    }).join('');
  }

  function setCategory(nextCategory) {
    category = nextCategory;
    $$('.chip').forEach(btn => {
      const active = btn.dataset.cat === category;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    $$('.cat-card').forEach(card => {
      card.classList.toggle('is-selected', card.dataset.catJump === category);
    });
    renderCards();
  }

  $('#categoryGrid')?.addEventListener('click', e => {
    const card = e.target.closest('[data-cat-jump]');
    if (!card) return;
    setCategory(card.dataset.catJump);
    $('#collection')?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth' });
  });

  /* Filter chips */
  const chipsContainer = $('#categoryFilters');
  if (chipsContainer) {
    const allCats = ['All', ...categoryList];
    chipsContainer.innerHTML = allCats.map(c => {
      const count = c === 'All' ? PROJECTS.length : PROJECTS.filter(p => p.category === c).length;
      const active = c === 'All';
      return `<button type="button" class="chip ${active ? 'is-active' : ''}" data-cat="${esc(c)}" aria-pressed="${active}">${esc(c)} <span aria-hidden="true">· ${count}</span></button>`;
    }).join('');

    chipsContainer.addEventListener('click', e => {
      const btn = e.target.closest('[data-cat]');
      if (!btn) return;
      setCategory(btn.dataset.cat);
    });
  }

  /* View mode toggle */
  function applyViewMode(mode) {
    viewMode = mode === 'list' ? 'list' : 'grid';
    const grid = $('#projectGrid');
    const gBtn = $('#viewGrid');
    const lBtn = $('#viewList');
    if (grid) grid.classList.toggle('is-list', viewMode === 'list');
    if (gBtn) gBtn.setAttribute('aria-pressed', String(viewMode === 'grid'));
    if (lBtn) lBtn.setAttribute('aria-pressed', String(viewMode === 'list'));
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
    if (input) {
      input.value = '';
      input.focus();
    }
    query = '';
    syncSearchControls();
    renderCards();
  });

  $('#projectSort')?.addEventListener('change', e => {
    sortBy = e.target.value;
    renderCards();
  });

  function resetAllFilters() {
    const input = $('#projectSearch');
    const sort = $('#projectSort');
    if (input) input.value = '';
    if (sort) sort.value = 'num';
    query = '';
    sortBy = 'num';
    syncSearchControls();
    setCategory('All');
    toast('Filters cleared');
  }

  $('#clearFilters')?.addEventListener('click', resetAllFilters);
  $('#emptyResetBtn')?.addEventListener('click', resetAllFilters);

  function matches(p) {
    if (category !== 'All' && p.category !== category) return false;
    if (!query) return true;
    const hay = [
      p.num, p.slug, p.brand, p.title, p.category, p.tagline, p.summary,
      ...(p.features || []), ...(p.highlights || []), ...(p.badges || [])
    ].join(' ').toLowerCase();
    return query.split(/\s+/).every(term => hay.includes(term));
  }

  function sortedList(list) {
    const copy = [...list];
    if (sortBy === 'brand') return copy.sort((a, b) => a.brand.localeCompare(b.brand));
    if (sortBy === 'title') return copy.sort((a, b) => a.title.localeCompare(b.title));
    if (sortBy === 'category') return copy.sort((a, b) => a.category.localeCompare(b.category) || a.num.localeCompare(b.num));
    return copy.sort((a, b) => a.num.localeCompare(b.num));
  }

  function renderCards() {
    const grid = $('#projectGrid');
    if (!grid) return;
    const filtered = sortedList(PROJECTS.filter(matches));

    grid.innerHTML = filtered.map(p => {
      const base = path(p.slug);
      return `
        <article class="card" style="--card-accent:${esc(p.accent)};--card-surface:${esc(p.surface)}">
          <a class="card__media" href="#/project/${esc(p.slug)}" aria-label="Open ${esc(p.brand)} project detail">
            <img src="${esc(p.screenshot)}" alt="${esc(p.brand)} — ${esc(p.title)} preview" loading="lazy">
            <span class="card__num">${esc(p.num)} / 10</span>
            <span class="card__cat">${esc(p.category)}</span>
          </a>
          <div class="card__body">
            <p class="card__brand">${esc(p.brand)}</p>
            <h3 class="card__title"><a href="#/project/${esc(p.slug)}">${esc(p.title)}</a></h3>
            <p class="card__tagline">${esc(p.tagline)} — ${esc(p.summary)}</p>
            <div class="card__badges">${(p.badges || []).slice(0, 4).map(b => `<span class="card__badge">${esc(b)}</span>`).join('')}</div>
            <div class="card__sources">
              <a class="card__live" href="${esc(liveUrl(p))}" target="_blank" rel="noopener">
                <i class="dot dot--demo" aria-hidden="true"></i> Flask :${esc(p.port)} ↗
              </a>
              <a class="card__demo" href="${esc(base)}index.html" target="_blank" rel="noopener">Static demo ↗</a>
              <a class="card__demo" href="${esc(p.docs)}" target="_blank" rel="noopener">README ↗</a>
            </div>
            <div class="card__foot">
              <a class="card__open" href="#/project/${esc(p.slug)}">View Details →</a>
              <span class="card__shot">${esc(p.statusLabel || 'Full-Stack Build')}</span>
            </div>
          </div>
        </article>
      `;
    }).join('');

    const hasActiveFilter = category !== 'All' || query !== '' || sortBy !== 'num';
    const countEl = $('#resultCount');
    const clearEl = $('#clearFilters');
    const emptyEl = $('#emptyState');
    const emptyMsgEl = $('#emptyMessage');

    if (countEl) {
      countEl.textContent = `${filtered.length} OF ${PROJECTS.length} BUILDS SHOWN`;
    }
    if (clearEl) clearEl.hidden = !hasActiveFilter;
    if (emptyEl) emptyEl.hidden = filtered.length > 0;
    if (emptyMsgEl && filtered.length === 0) {
      emptyMsgEl.textContent = query
        ? `No implemented builds matched "${query}"${category !== 'All' ? ` in ${category}` : ''}.`
        : `No implemented builds found in ${category}.`;
    }
  }

  /* Subtle 3D tilt on project cards (hover devices without reduced-motion) */
  if (window.matchMedia('(hover: hover)').matches) {
    let rafId = null;
    $('#projectGrid')?.addEventListener('pointermove', e => {
      if (reduceMotion()) return;
      const card = e.target.closest('.card');
      if (!card || viewMode === 'list') return;
      const rect = card.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        card.style.setProperty('--rx', `${(-ny * 4).toFixed(2)}deg`);
        card.style.setProperty('--ry', `${(nx * 5).toFixed(2)}deg`);
      });
    });
    $('#projectGrid')?.addEventListener('pointerleave', () => {
      $$('.card').forEach(c => {
        c.style.removeProperty('--rx');
        c.style.removeProperty('--ry');
      });
    }, true);
  }

  /* Copy quick-start commands */
  $('#copyStartBtn')?.addEventListener('click', async () => {
    const text = $('#startCmdCode')?.textContent || '';
    try {
      await navigator.clipboard.writeText(text);
      toast('Quick-start commands copied');
    } catch {
      toast('Copy failed — select and copy manually');
    }
  });

  /* Repository links */
  const repoLinks = [
    ['Architecture', 'docs/ARCHITECTURE.md'],
    ['Design System', 'docs/DESIGN_SYSTEM.md'],
    ['Project Catalog', 'docs/PROJECT_CATALOG.md'],
    ['Security Notes', 'docs/SECURITY.md'],
    ['Testing & QA', 'docs/TESTING.md'],
    ['Contributing', 'CONTRIBUTING.md']
  ];
  const repoLinksEl = $('#repoLinks');
  const heroGithubEl = $('#heroGithubBtn');
  if (DATA.repoUrl) {
    if (heroGithubEl) heroGithubEl.href = DATA.repoUrl;
    if (repoLinksEl) {
      repoLinksEl.innerHTML = `<a class="btn btn--accent btn--sm" href="${esc(DATA.repoUrl)}" target="_blank" rel="noopener">GitHub Repository ↗</a>` +
        repoLinks.map(([label, href]) => `<a class="btn btn--ghost btn--sm" href="${esc(href)}" target="_blank" rel="noopener">${esc(label)} ↗</a>`).join('');
    }
    const statusEl = $('#repoStatus');
    if (statusEl) {
      statusEl.innerHTML = `<strong>Repository linked</strong>Source tracked at ${esc(DATA.repoUrl)}. Only builds 01–10 are marked complete and runnable.`;
    }
  } else if (heroGithubEl) {
    heroGithubEl.hidden = true;
  }

  /* Detail page rendering */
  let currentProjectIndex = -1;

  function fillDetail(p) {
    currentProjectIndex = PROJECTS.indexOf(p);
    const prev = PROJECTS[(currentProjectIndex - 1 + PROJECTS.length) % PROJECTS.length];
    const next = PROJECTS[(currentProjectIndex + 1) % PROJECTS.length];
    const base = path(p.slug);
    const live = liveUrl(p);

    $('#detail').style.setProperty('--detail-accent', p.accent);
    $('#detailEyebrow').textContent = `BUILD ${p.num} / 10 · ${p.category.toUpperCase()} · ${p.brand.toUpperCase()}`;
    $('#detailTitle').textContent = p.title;
    $('#detailTagline').textContent = `${p.brand} — ${p.tagline}`;
    $('#detailSummary').textContent = p.summary;
    $('#detailIdentity').textContent = `Visual identity: ${p.identity}`;
    $('#detailImg').src = p.image;
    $('#detailImg').alt = `${p.brand} — ${p.title} editorial preview`;

    const crumbs = $('#detailBreadcrumbs');
    if (crumbs) {
      crumbs.innerHTML = `
        <a href="#top">Home</a>
        <span aria-hidden="true">/</span>
        <a href="#collection">Projects</a>
        <span aria-hidden="true">/</span>
        <button type="button" class="btn btn--ghost btn--sm" id="crumbCatBtn" style="min-height:auto;padding:2px 8px;font-size:11px;border-color:transparent;color:var(--accent)">${esc(p.category)}</button>
        <span aria-hidden="true">/</span>
        <span aria-current="page">${esc(p.brand)}</span>
      `;
      $('#crumbCatBtn')?.addEventListener('click', () => {
        setCategory(p.category);
        location.hash = '#collection';
      });
    }

    $('#detailActions').innerHTML = `
      <a class="btn btn--accent" href="${esc(live)}" target="_blank" rel="noopener">Open Flask App (:${esc(p.port)}) ↗</a>
      <a class="btn btn--ghost" href="${esc(base)}index.html" target="_blank" rel="noopener">Open Static Demo ↗</a>
      <a class="btn btn--ghost" href="${esc(p.docs)}" target="_blank" rel="noopener">Project README ↗</a>
    `;
    $('#detailBadges').innerHTML = (p.badges || []).map(b => `<span>${esc(b)}</span>`).join('');
    $('#detailHighlights').innerHTML = (p.highlights || []).map(h => `<li>${esc(h)}</li>`).join('');
    $('#detailFeatures').innerHTML = (p.features || []).map(f => `<li>${esc(f)}</li>`).join('');
    $('#detailFiles').innerHTML = (p.files || []).map(f =>
      `<li><a href="${esc(base + f)}" target="_blank" rel="noopener" style="color:var(--accent)">${esc(f)} ↗</a></li>`
    ).join('');

    const accts = DATA.demoAccounts || {};
    $('#detailCreds').innerHTML = Object.entries(accts).map(([role, [email, pass]]) =>
      `<li><strong>${esc(role)}:</strong> <code>${esc(email)}</code> / <code>${esc(pass)}</code></li>`
    ).join('');

    document.title = `${p.brand} — ${p.title} · MiniBuild 50`;
    $('#previewUrl').textContent = live;
    $('#previewOpen').href = live;
    $('#shotDesktop').src = p.screenshot;
    $('#shotDesktop').alt = `${p.brand} desktop screenshot`;
    $('#shotMobile').src = p.mobileScreenshot;
    $('#shotMobile').alt = `${p.brand} mobile screenshot`;
    $('#fallbackImg').src = p.screenshot;
    $('#fallbackImg').alt = `${p.brand} captured screenshot`;
    $('#prevProject').href = `#/project/${esc(prev.slug)}`;
    $('#prevProject').textContent = `← ${prev.num} ${prev.brand}`;
    $('#nextProject').href = `#/project/${esc(next.slug)}`;
    $('#nextProject').textContent = `${next.num} ${next.brand} →`;

    const frame = $('#previewFrame');
    frame.hidden = true;
    frame.src = 'about:blank';
    $('#previewFallback').hidden = false;
    $('#previewDot').classList.remove('is-live');
    $('#previewLabel').textContent = 'SCREENSHOT PREVIEW';
    $('#previewLoad').disabled = false;
    $('#previewLoad').textContent = 'Load live app preview';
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
    $('#previewLabel').textContent = 'LIVE FRAME REQUESTED';

    const onReady = () => {
      loadBtn.disabled = false;
      loadBtn.textContent = 'Reload live preview';
    };
    frame.addEventListener('load', onReady, { once: true });
    frame.src = openHref;
    setTimeout(onReady, 2000);
  });

  /* Navigation drawer, indicator & scroll spy */
  function closeNav() {
    $('#navLinks')?.classList.remove('is-open');
    $('#navToggle')?.setAttribute('aria-expanded', 'false');
  }

  $('#navToggle')?.addEventListener('click', () => {
    const links = $('#navLinks');
    const toggle = $('#navToggle');
    if (!links || !toggle) return;
    const open = links.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(open));
  });

  $('#navLinks')?.addEventListener('click', e => {
    if (e.target.closest('a')) closeNav();
  });

  function moveIndicator(activeLink) {
    const indicator = $('#navIndicator');
    const nav = $('#navLinks');
    if (!indicator || !nav) return;
    if (!activeLink || window.innerWidth <= 980) {
      indicator.style.opacity = '0';
      return;
    }
    const navRect = nav.getBoundingClientRect();
    const linkRect = activeLink.getBoundingClientRect();
    indicator.style.opacity = '1';
    indicator.style.width = `${linkRect.width - 20}px`;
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

  const spyIds = ['top', 'categories', 'collection', 'about'];
  function handleScrollSpy() {
    const backTop = $('#backToTop');
    if (backTop) backTop.classList.toggle('is-visible', window.scrollY > 420);

    if (!$('#detail')?.hidden || !$('#notFoundView')?.hidden) {
      moveIndicator(null);
      return;
    }
    const pos = window.scrollY + 140;
    let active = 'top';
    for (const id of spyIds) {
      const sec = $(`#${id}`);
      if (sec && !sec.hidden && sec.offsetTop <= pos) active = id;
    }
    updateActiveNav(active);
  }
  window.addEventListener('scroll', handleScrollSpy, { passive: true });
  window.addEventListener('resize', () => {
    const current = $('#navLinks a.is-active');
    moveIndicator(current);
  });

  $('#backToTop')?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
  });

  $('#navSearchBtn')?.addEventListener('click', () => {
    if (!$('#detail')?.hidden || !$('#notFoundView')?.hidden) {
      location.hash = '#collection';
    } else {
      $('#collection')?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth' });
    }
    $('#projectSearch')?.focus({ preventScroll: true });
  });

  /* Progressive reveal without hiding sections off-viewport */
  if ('IntersectionObserver' in window && !reduceMotion()) {
    const revObserver = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          en.target.classList.add('is-entering');
          revObserver.unobserve(en.target);
        }
      });
    }, { threshold: 0.05 });
    $$('[data-reveal]').forEach(el => revObserver.observe(el));
  }

  /* Routing: homepage, detail pages, custom hash 404 */
  const homeSections = ['.hero', '.ticker', '#categories', '#collection', '#about'];
  const validAnchorHashes = new Set(['', '#', '#top', '#categories', '#collection', '#about', '#architecture', '#repository']);

  function setHomeVisible(visible) {
    homeSections.forEach(sel => {
      const el = $(sel);
      if (el) el.hidden = !visible;
    });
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
      document.title = '404 — Project Not Found · MiniBuild 50';
      updateActiveNav('');
      window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
      return;
    }

    if (hash && !validAnchorHashes.has(hash)) {
      setHomeVisible(false);
      if (detail) detail.hidden = true;
      if (frame) frame.src = 'about:blank';
      if (notFound) notFound.hidden = false;
      document.title = '404 — Page Not Found · MiniBuild 50';
      updateActiveNav('');
      window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
      return;
    }

    if (detail) detail.hidden = true;
    if (notFound) notFound.hidden = true;
    if (frame) frame.src = 'about:blank';
    setHomeVisible(true);
    document.title = 'MiniBuild 50 — Portfolio Showcase · Ten Full-Stack Café Applications';

    if (hash && hash !== '#') {
      const target = $(hash);
      if (target) setTimeout(() => target.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth' }), 30);
    }
    handleScrollSpy();
  }

  window.addEventListener('hashchange', route);

  /* Keyboard shortcuts: '/' searches homepage, 'Escape' closes nav / clears focused search */
  document.addEventListener('keydown', e => {
    const tag = document.activeElement?.tagName;
    if (e.key === 'Escape') {
      closeNav();
      if (document.activeElement === $('#projectSearch') && query) {
        $('#searchClear')?.click();
      }
    }
    if (
      e.key === '/' &&
      !/^(INPUT|TEXTAREA|SELECT)$/.test(tag) &&
      $('#detail')?.hidden &&
      $('#notFoundView')?.hidden
    ) {
      e.preventDefault();
      $('#projectSearch')?.focus();
    }
  });

  renderCards();
  route();
  handleScrollSpy();
})();
