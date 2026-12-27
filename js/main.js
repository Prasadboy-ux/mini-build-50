/* MiniBuild 50 — Showcase controller (Vanilla JS, no dependencies) */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const DATA = window.MINIBUILD;
  const PROJECTS = DATA.projects;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const path = slug => `projects/${slug}/`;
  let category = 'All';
  let query = '';
  let toastTimer;

  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-show'), 2400);
  }

  /* Ticker */
  const names = PROJECTS.map(p => p.brand);
  $('#tickerTrack').innerHTML = [...names, ...names]
    .map(n => `<span class="ticker__item">${esc(n)}</span>`).join('');

  /* Category chips */
  const categories = ['All', ...new Set(PROJECTS.map(p => p.category))];
  $('#categoryFilters').innerHTML = categories.map(c => {
    const count = c === 'All' ? PROJECTS.length : PROJECTS.filter(p => p.category === c).length;
    return `<button type="button" class="chip ${c === 'All' ? 'is-active' : ''}" data-cat="${esc(c)}" aria-pressed="${c === 'All'}">${esc(c)} <span aria-hidden="true">· ${count}</span></button>`;
  }).join('');

  $('#categoryFilters').addEventListener('click', e => {
    const btn = e.target.closest('[data-cat]');
    if (!btn) return;
    category = btn.dataset.cat;
    $$('.chip').forEach(c => {
      const active = c === btn;
      c.classList.toggle('is-active', active);
      c.setAttribute('aria-pressed', String(active));
    });
    renderCards();
  });

  $('#projectSearch').addEventListener('input', e => { query = e.target.value.trim().toLowerCase(); renderCards(); });

  function matches(p) {
    if (category !== 'All' && p.category !== category) return false;
    if (!query) return true;
    const hay = [p.num, p.brand, p.title, p.category, p.tagline, p.summary, ...p.features, ...p.highlights].join(' ').toLowerCase();
    return query.split(/\s+/).every(term => hay.includes(term));
  }

  function renderCards() {
    const list = PROJECTS.filter(matches);
    $('#projectGrid').innerHTML = list.map(p => `
      <article class="card" data-reveal style="--card-accent:${p.accent};--card-surface:${p.surface}">
        <a class="card__media" href="#/project/${p.slug}" aria-label="Open ${esc(p.brand)} project detail">
          <img src="${p.image}" alt="${esc(p.brand)} — ${esc(p.title)}" loading="lazy">
          <span class="card__num">${p.num} / 10</span>
          <span class="card__cat">${esc(p.category)}</span>
        </a>
        <div class="card__body">
          <p class="card__brand">${esc(p.brand)}</p>
          <h3 class="card__title">${esc(p.title)}</h3>
          <p class="card__tagline">${esc(p.tagline)}</p>
          <div class="card__foot">
            <a class="card__open" href="#/project/${p.slug}">View project →</a>
            <a class="card__source" href="${path(p.slug)}index.html" target="_blank" rel="noopener">index.html ↗</a>
          </div>
        </div>
      </article>`).join('');
    $('#resultCount').textContent = `${list.length} OF ${PROJECTS.length} SHOWN`;
    $('#emptyState').hidden = list.length > 0;
    observeReveals();
  }

  /* Reveal + counters */
  let io;
  function observeReveals() {
    const els = $$('[data-reveal]:not(.is-revealed)');
    if (reduce || !('IntersectionObserver' in window)) { els.forEach(el => el.classList.add('is-revealed')); return; }
    if (!io) io = new IntersectionObserver(entries => entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('is-revealed'); io.unobserve(en.target); }
    }), { threshold: .08 });
    els.forEach(el => io.observe(el));
  }

  const counters = $$('.counter');
  function runCounters() {
    if (reduce) { counters.forEach(el => el.textContent = el.dataset.target); return; }
    const start = performance.now(), duration = 1100;
    const step = now => {
      const t = Math.min(1, (now - start) / duration), eased = 1 - Math.pow(1 - t, 3);
      counters.forEach(el => el.textContent = String(Math.round(Number(el.dataset.target) * eased)));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  if ('IntersectionObserver' in window) {
    const cio = new IntersectionObserver(es => es.forEach(en => {
      if (en.isIntersecting) { runCounters(); cio.disconnect(); }
    }), { threshold: .2 });
    cio.observe($('.hero__stats'));
  } else runCounters();

  /* Repository panel */
  const repoLinks = [
    ['Main README', 'README.md'],
    ['Project catalog', 'docs/PROJECT_CATALOG.md'],
    ['Design system', 'docs/DESIGN_SYSTEM.md'],
    ['Testing & QA', 'docs/TESTING.md'],
    ['Contributing', 'CONTRIBUTING.md'],
    ['License', 'LICENSE']
  ];
  $('#repoLinks').innerHTML = repoLinks.map(([label, href]) =>
    `<a class="btn btn--ghost" href="${href}" target="_blank" rel="noopener">${label} ↗</a>`).join('');
  if (DATA.repoUrl) {
    $('#repoLinks').insertAdjacentHTML('afterbegin', `<a class="btn btn--accent" href="${esc(DATA.repoUrl)}" target="_blank" rel="noopener">GitHub repository ↗</a>`);
    $('#repoStatus').innerHTML = `<strong>Published on GitHub</strong>Clone or browse the full source at ${esc(DATA.repoUrl)}.`;
  } else {
    $('#repoStatus').innerHTML = '<strong>Local workspace · no remote repository connected</strong>All source files are available directly in this folder. Set <code>repoUrl</code> in <code>js/projects-data.js</code> to surface a GitHub link after publishing.';
  }

  /* Detail view */
  function fillDetail(p) {
    const idx = PROJECTS.indexOf(p);
    const prev = PROJECTS[(idx - 1 + PROJECTS.length) % PROJECTS.length];
    const next = PROJECTS[(idx + 1) % PROJECTS.length];
    const base = path(p.slug);
    $('#detail').style.setProperty('--detail-accent', p.accent);
    $('#detailEyebrow').textContent = `BUILD ${p.num} / 10 · ${p.category.toUpperCase()} · ${p.brand.toUpperCase()}`;
    $('#detailTitle').textContent = p.title;
    $('#detailTagline').textContent = p.brand + ' — ' + p.tagline;
    $('#detailSummary').textContent = p.summary;
    $('#detailImg').src = p.image;
    $('#detailImg').alt = `${p.brand} — ${p.title} editorial photograph`;
    $('#detailActions').innerHTML = `
      <a class="btn btn--accent" href="${base}" target="_blank" rel="noopener">Open live build ↗</a>
      <a class="btn btn--ghost" href="${base}index.html" target="_blank" rel="noopener">View source ↗</a>
      <a class="btn btn--ghost" href="${base}README.md" target="_blank" rel="noopener">README ↗</a>`;
    $('#detailHighlights').innerHTML = p.highlights.map(h => `<li>${esc(h)}</li>`).join('');
    $('#detailFeatures').innerHTML = p.features.map(f => `<li>${esc(f)}</li>`).join('');
    $('#detailFiles').innerHTML = p.files.map(f => `<li><a href="${base}${f}" target="_blank" rel="noopener" style="color:var(--accent-2)">${esc(f)} ↗</a></li>`).join('');
    document.title = `${p.brand} — ${p.title} · MiniBuild 50`;
    $('#previewUrl').textContent = base;
    $('#previewOpen').href = base;
    $('#previewFrame').src = base;
    $('#prevProject').href = `#/project/${prev.slug}`;
    $('#prevProject').textContent = `← ${prev.num} ${prev.brand}`;
    $('#nextProject').href = `#/project/${next.slug}`;
    $('#nextProject').textContent = `${next.num} ${next.brand} →`;
  }

  function route() {
    const hash = location.hash;
    const match = hash.match(/^#\/project\/([\w-]+)$/);
    const homeOnly = ['.hero', '.ticker', '#collection', '#about', '#repository'];
    if (match) {
      const p = PROJECTS.find(x => x.slug === match[1]);
      if (p) {
        homeOnly.forEach(s => { $(s).hidden = true; });
        $('#detail').hidden = false;
        fillDetail(p);
        window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
        $$('.nav__links a').forEach(a => a.classList.remove('is-active'));
        closeNav();
        return;
      }
    }
    homeOnly.forEach(s => { $(s).hidden = false; });
    $('#detail').hidden = true;
    $('#previewFrame').src = 'about:blank';
    document.title = 'MiniBuild 50 — Ten Cafés, One Open Web';
    $$('.nav__links a').forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === hash));
    closeNav();
    if (hash && hash.startsWith('#') && !hash.startsWith('#/')) {
      const target = $(hash);
      if (target) setTimeout(() => target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }), 30);
    }
  }
  window.addEventListener('hashchange', route);

  /* Mobile navigation */
  function closeNav() {
    $('#navLinks').classList.remove('is-open');
    $('#navToggle').setAttribute('aria-expanded', 'false');
  }
  $('#navToggle').addEventListener('click', () => {
    const open = $('#navLinks').classList.toggle('is-open');
    $('#navToggle').setAttribute('aria-expanded', String(open));
  });
  $('#navLinks').addEventListener('click', e => { if (e.target.closest('a')) closeNav(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeNav();
    if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && !$('#detail').hidden) {
      e.preventDefault(); $('#projectSearch').focus();
    }
  });

  renderCards();
  route();
  observeReveals();
})();
