/* Aurelia Coffee House — interactions (vanilla JS, no dependencies) */
(() => {
  'use strict';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];

  /* Intro curtain */
  const loader = $('#loader');
  const finishLoad = () => loader && loader.classList.add('is-done');
  if (document.readyState === 'complete') setTimeout(finishLoad, 220);
  else window.addEventListener('load', () => setTimeout(finishLoad, 220));
  setTimeout(finishLoad, 1400);

  /* Navigation */
  const nav = $('#nav');
  const navToggle = $('#navToggle');
  const navMenu = $('#navMenu');
  const progress = $('#scrollProgress');
  const toTop = $('#toTop');
  const heroMedia = $('#heroMedia');
  const bandMedia = $('#bandMedia');
  let ticking = false;

  const onScroll = () => {
    const y = window.scrollY;
    nav.classList.toggle('is-scrolled', y > 40);
    toTop.classList.toggle('is-visible', y > 700);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.width = (max > 0 ? Math.min(100, (y / max) * 100) : 0) + '%';
    $$('[data-reveal]:not(.is-revealed)').forEach(el => {
      if (el.getBoundingClientRect().top <= window.innerHeight * 0.96) el.classList.add('is-revealed');
    });
    if (!reduceMotion) {
      if (heroMedia && y < window.innerHeight * 1.3) heroMedia.style.transform = `translate3d(0, ${y * 0.18}px, 0)`;
      if (bandMedia) {
        const rect = bandMedia.parentElement.getBoundingClientRect();
        if (rect.top < window.innerHeight && rect.bottom > 0) {
          bandMedia.style.transform = `translate3d(0, ${(rect.top - window.innerHeight / 2) * -0.12}px, 0)`;
        }
      }
    }
    ticking = false;
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { requestAnimationFrame(onScroll); ticking = true; }
  }, { passive: true });
  onScroll();

  navToggle.addEventListener('click', () => {
    const open = navToggle.getAttribute('aria-expanded') !== 'true';
    navToggle.setAttribute('aria-expanded', String(open));
    navMenu.classList.toggle('is-open', open);
  });
  $$('a', navMenu).forEach(link => link.addEventListener('click', () => {
    navToggle.setAttribute('aria-expanded', 'false');
    navMenu.classList.remove('is-open');
  }));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && navMenu.classList.contains('is-open')) {
      navToggle.setAttribute('aria-expanded', 'false');
      navMenu.classList.remove('is-open');
      navToggle.focus();
    }
  });

  /* Scroll reveal */
  const revealEls = $$('[data-reveal]');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach(el => el.classList.add('is-revealed'));
  } else {
    revealEls.forEach(el => {
      if (el.getBoundingClientRect().top <= window.innerHeight * 0.96) el.classList.add('is-revealed');
    });
    document.documentElement.classList.add('js-motion');
    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.01, rootMargin: '80px 0px 80px 0px' });
    revealEls.forEach((el, i) => {
      if (el.closest('.hero__content')) el.style.transitionDelay = `${i * 110}ms`;
      if (!el.classList.contains('is-revealed')) io.observe(el);
    });
  }

  /* Animated counters */
  const counters = $$('.counter');
  const animateCounter = (el) => {
    const target = Number(el.dataset.target) || 0;
    const suffix = el.dataset.suffix || '';
    if (reduceMotion) { el.textContent = target + suffix; return; }
    const start = performance.now();
    const duration = 1200;
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = Math.round(target * eased) + suffix;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if ('IntersectionObserver' in window) {
    const cio = new IntersectionObserver((entries) => {
      entries.forEach(e => { if (e.isIntersecting) { animateCounter(e.target); cio.unobserve(e.target); } });
    }, { threshold: 0.6 });
    counters.forEach(c => cio.observe(c));
  } else counters.forEach(animateCounter);

  /* Live opening status (sample hours, local browser time) */
  const statusEl = $('#openStatus');
  if (statusEl) {
    const now = new Date();
    const day = now.getDay();
    const mins = now.getHours() * 60 + now.getMinutes();
    const hours = day === 0 ? [8 * 60, 16 * 60] : day === 6 ? [7 * 60 + 30, 19 * 60] : [6 * 60 + 30, 18 * 60];
    const open = mins >= hours[0] && mins < hours[1];
    statusEl.textContent = open ? '● Open now — come on in' : '○ Currently closed';
    statusEl.style.color = open ? '#2E6B46' : '#8A5A3C';
  }

  /* Contact form validation (simulated submit) */
  const form = $('#contactForm');
  const setError = (id, msg) => {
    const input = $('#' + id);
    const err = $('#' + id + 'Err');
    if (err) err.textContent = msg;
    input.closest('.field').classList.toggle('is-invalid', Boolean(msg));
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('#cName').value.trim();
    const email = $('#cEmail').value.trim();
    const message = $('#cMessage').value.trim();
    let ok = true;
    if (name.length < 2) { setError('cName', 'Please enter your name.'); ok = false; } else setError('cName', '');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError('cEmail', 'Enter a valid email address.'); ok = false; } else setError('cEmail', '');
    if (message.length < 10) { setError('cMessage', 'Please write at least 10 characters.'); ok = false; } else setError('cMessage', '');
    const status = $('#formStatus');
    if (!ok) { status.style.color = '#A63D2F'; status.textContent = 'Please fix the highlighted fields.'; return; }
    status.style.color = '#356B4E';
    status.textContent = `Thank you, ${name}. Your note about “${$('#cTopic').value.toLowerCase()}” has been recorded for this demo — no email was sent.`;
    form.reset();
  });
  ['cName', 'cEmail', 'cMessage'].forEach(id => $('#' + id).addEventListener('input', () => setError(id, '')));

  /* Newsletter (simulated) */
  $('#newsletterForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('#nlEmail');
    const status = $('#nlStatus');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim())) {
      status.textContent = 'Please enter a valid email address.';
      return;
    }
    status.textContent = 'Subscribed for this demo. Roast notes at your inbox.';
    input.value = '';
  });
})();
