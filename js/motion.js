/* MiniBuild_50 — Zero-Dependency Motion & Choreography Engine
 * Uses GPU-composited transform/opacity animations via Web Animations API + RAF
 * and always honors prefers-reduced-motion: reduce.
 */
window.MINIBUILD_MOTION = (() => {
  'use strict';

  const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';

  function animateStagger(selector, options = {}) {
    const els = [...document.querySelectorAll(selector)];
    if (!els.length) return;
    if (reduceMotion() || typeof Element.prototype.animate !== 'function') {
      els.forEach((el) => {
        el.style.opacity = '';
        el.style.transform = '';
      });
      return;
    }
    const { y = 18, duration = 520, stagger = 55, delay = 0 } = options;
    els.forEach((el, idx) => {
      el.animate(
        [
          { opacity: 0.01, transform: `translate3d(0, ${y}px, 0)` },
          { opacity: 1, transform: 'translate3d(0, 0, 0)' }
        ],
        {
          duration,
          delay: delay + idx * stagger,
          easing: EASE_OUT,
          fill: 'backwards'
        }
      );
    });
  }

  function animateCounters(root = document) {
    const counters = [...root.querySelectorAll('[data-counter]')];
    counters.forEach((el) => {
      const target = Number(el.dataset.counter || 0);
      if (reduceMotion() || !Number.isFinite(target) || target === 0) {
        el.textContent = String(target);
        return;
      }
      const duration = 680;
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        el.textContent = String(Math.round(target * eased));
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  function observeReveals(selector = '[data-reveal]') {
    const targets = [...document.querySelectorAll(selector)];
    if (!targets.length || reduceMotion() || !('IntersectionObserver' in window)) return;
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        el.classList.add('is-entering');
        if (typeof el.animate === 'function') {
          el.animate(
            [
              { opacity: 0.55, transform: 'translate3d(0, 14px, 0)' },
              { opacity: 1, transform: 'translate3d(0, 0, 0)' }
            ],
            { duration: 480, easing: EASE_OUT, fill: 'both' }
          );
        }
        obs.unobserve(el);
      });
    }, { threshold: 0.06 });
    targets.forEach((el) => obs.observe(el));
  }

  function bindCardTilt(container) {
    if (!container || !window.matchMedia('(hover: hover)').matches) return;
    let rafId = null;
    container.addEventListener('pointermove', (e) => {
      if (reduceMotion() || container.classList.contains('is-list')) return;
      const card = e.target.closest('.card');
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        card.style.setProperty('--rx', `${(-ny * 3.8).toFixed(2)}deg`);
        card.style.setProperty('--ry', `${(nx * 4.8).toFixed(2)}deg`);
      });
    });
    container.addEventListener('pointerleave', () => {
      container.querySelectorAll('.card').forEach((c) => {
        c.style.removeProperty('--rx');
        c.style.removeProperty('--ry');
      });
    }, true);
  }

  return {
    reduceMotion,
    animateStagger,
    animateCounters,
    observeReveals,
    bindCardTilt
  };
})();
