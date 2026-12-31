/* MiniBuild_60 Volume 6 Shared Studio Manager, Graphics Quality, Confetti & Settings UI
 * Created & Developed by P. Prasad — "Designed, Built & Developed with passion by P. Prasad."
 */
(() => {
  'use strict';

  const QUALITY_KEY = 'mb50_gfx_quality';
  const MOTION_KEY = 'mb50_reduce_motion';

  /** @type {Readonly<Record<'low'|'medium'|'high', number>>} */
  const DPR_MAP = Object.freeze({ low: 1, medium: 1.5, high: 2 });

  function getQuality() {
    const q = localStorage.getItem(QUALITY_KEY);
    return q === 'low' || q === 'medium' || q === 'high' ? q : 'high';
  }

  function setQuality(q) {
    if (q !== 'low' && q !== 'medium' && q !== 'high') return;
    try { localStorage.setItem(QUALITY_KEY, q); } catch { /* ignore */ }
  }

  function getDpr() {
    const cap = DPR_MAP[getQuality()];
    return Math.min(window.devicePixelRatio || 1, cap);
  }

  function isReducedMotion() {
    const pref = localStorage.getItem(MOTION_KEY);
    if (pref === 'on') return true;
    if (pref === 'off') return false;
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function setReducedMotionPref(val) {
    if (val !== 'auto' && val !== 'on' && val !== 'off') return;
    try { localStorage.setItem(MOTION_KEY, val); } catch { /* ignore */ }
    document.documentElement.classList.toggle('v6-reduce-motion', isReducedMotion());
  }

  function getMotionPref() {
    const v = localStorage.getItem(MOTION_KEY);
    return v === 'on' || v === 'off' ? v : 'auto';
  }

  const counterTimers = new WeakMap();

  /**
   * Smoothly animates a numeric HUD counter when its value changes.
   * Falls back to instant assignment when Reduced Motion is active.
   */
  function animateCounter(el, toValue, suffix = '') {
    if (!el) return;
    const target = Math.round(Number(toValue) || 0);
    const prevAttr = Number(el.dataset.v6Count ?? el.textContent.replace(/[^\d-]/g, ''));
    const start = Number.isFinite(prevAttr) ? prevAttr : target;
    el.dataset.v6Count = String(target);
    if (isReducedMotion() || start === target || Math.abs(target - start) < 2) {
      el.textContent = `${target}${suffix}`;
      return;
    }
    const prevRaf = counterTimers.get(el);
    if (prevRaf) cancelAnimationFrame(prevRaf);
    const t0 = performance.now();
    const dur = 240;
    function tick(now) {
      const p = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = Math.round(start + (target - start) * eased);
      el.textContent = `${val}${suffix}`;
      if (p < 1) {
        counterTimers.set(el, requestAnimationFrame(tick));
      } else {
        el.classList.remove('v6-hud-bump');
        void el.offsetWidth;
        el.classList.add('v6-hud-bump');
      }
    }
    counterTimers.set(el, requestAnimationFrame(tick));
  }

  /**
   * Animated GPU-friendly celebration confetti burst on victory/level-up.
   * Respects Reduced Motion & Graphics Quality tier.
   */
  function burstConfetti(palette = ['#fbbf24', '#38bdf8', '#f472b6', '#34d399', '#a78bfa']) {
    if (isReducedMotion()) return;
    const count = getQuality() === 'low' ? 32 : getQuality() === 'medium' ? 56 : 85;
    const c = document.createElement('canvas');
    c.className = 'v6-confetti-canvas';
    c.width = window.innerWidth;
    c.height = window.innerHeight;
    document.body.appendChild(c);
    const ctx = c.getContext('2d');
    const pieces = Array.from({ length: count }, (_, i) => ({
      x: c.width * (0.2 + Math.random() * 0.6),
      y: c.height * (0.28 + Math.random() * 0.2),
      vx: (Math.random() - 0.5) * 460,
      vy: -220 - Math.random() * 340,
      size: 5 + Math.random() * 6,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 9,
      color: palette[i % palette.length],
      life: 1.9
    }));
    let last = 0;
    function step(ts) {
      if (!last) last = ts;
      const dt = Math.min(0.05, (ts - last) / 1000);
      last = ts;
      ctx.clearRect(0, 0, c.width, c.height);
      let alive = 0;
      for (const p of pieces) {
        if (p.life <= 0) continue;
        alive++;
        p.vy += 680 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        p.life -= dt;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
        ctx.restore();
      }
      if (alive > 0) requestAnimationFrame(step);
      else c.remove();
    }
    requestAnimationFrame(step);
  }

  /**
   * Initialize Settings + Credits modal and inject header Settings button.
   * Also binds any menu-level Settings or Sound triggers (`[data-v6-open-settings]`, `[data-v6-toggle-mute]`).
   * @param {import('./vol6-types').StudioGameConfig} cfg
   */
  function initStudio(cfg) {
    document.documentElement.classList.toggle('v6-reduce-motion', isReducedMotion());
    document.body.dataset.quality = getQuality();

    const actionsHost = document.querySelector('.topbar__actions, .header-actions');
    if (actionsHost && !document.getElementById('v6SettingsBtn')) {
      if (cfg.backendLabel) {
        const qBadge = document.createElement('span');
        qBadge.className = 'v6-quality-badge';
        qBadge.id = 'v6EngineBadge';
        qBadge.textContent = `${cfg.backendLabel} · ${getQuality().toUpperCase()}`;
        actionsHost.prepend(qBadge);
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'v6-shell-btn';
      btn.id = 'v6SettingsBtn';
      btn.setAttribute('aria-label', 'Graphics, audio settings and credits');
      btn.textContent = '⚙ Settings';
      actionsHost.appendChild(btn);
    }

    const modalRoot = document.createElement('div');
    modalRoot.className = 'v6-modal-backdrop';
    modalRoot.id = 'v6SettingsModal';
    modalRoot.hidden = true;
    const hintText = Array.isArray(cfg.controlsHint) ? cfg.controlsHint.join(' · ') : (cfg.controlsHint || 'Keyboard & touch controls active.');
    modalRoot.innerHTML = `
      <div class="v6-modal" role="dialog" aria-modal="true" aria-labelledby="v6ModalTitle">
        <div class="v6-modal__head">
          <div>
            <p class="v6-modal__eyebrow">MiniBuild_60 Studio Settings</p>
            <h2 id="v6ModalTitle">${cfg.title || 'Game Settings'}</h2>
          </div>
          <button type="button" class="v6-modal__close" id="v6CloseModal" aria-label="Close settings">×</button>
        </div>

        <div class="v6-setting-group">
          <div class="v6-setting-label">
            <span>Graphics Quality</span>
            <span id="v6QualityHint">${cfg.backendLabel || '2.5D'}</span>
          </div>
          <div class="v6-seg" role="group" aria-label="Graphics quality tier">
            <button type="button" class="v6-seg-btn" data-q="low">Low</button>
            <button type="button" class="v6-seg-btn" data-q="medium">Medium</button>
            <button type="button" class="v6-seg-btn" data-q="high">High</button>
          </div>
        </div>

        <div class="v6-setting-group">
          <div class="v6-setting-label">
            <span>Motion Preference</span>
            <span id="v6MotionHint">Respects OS settings</span>
          </div>
          <div class="v6-seg" role="group" aria-label="Reduced motion mode">
            <button type="button" class="v6-seg-btn" data-m="auto">System</button>
            <button type="button" class="v6-seg-btn" data-m="off">Full FX</button>
            <button type="button" class="v6-seg-btn" data-m="on">Reduced</button>
          </div>
        </div>

        <div class="v6-setting-group" id="v6AudioRow">
          <div class="v6-setting-label">
            <span>Audio &amp; Controls</span>
            <button type="button" class="v6-shell-btn" id="v6ModalMuteBtn">Toggle SFX</button>
          </div>
          <p style="margin:4px 0 0;font-size:0.8rem;color:#b8c4e4">${hintText}</p>
        </div>

        <div class="v6-credits-box">
          <strong>Created &amp; Developed by P. Prasad</strong>
          <span>MiniBuild_60 · Volume 6 Studio Edition · </span>
          <em>"Designed, Built &amp; Developed with passion by P. Prasad."</em>
        </div>
      </div>
    `;
    document.body.appendChild(modalRoot);

    function syncModalUI() {
      const q = getQuality();
      const m = getMotionPref();
      document.body.dataset.quality = q;
      modalRoot.querySelectorAll('[data-q]').forEach(b => b.classList.toggle('is-active', b.dataset.q === q));
      modalRoot.querySelectorAll('[data-m]').forEach(b => b.classList.toggle('is-active', b.dataset.m === m));
      const badge = document.getElementById('v6EngineBadge');
      if (badge && cfg.backendLabel) badge.textContent = `${cfg.backendLabel} · ${q.toUpperCase()}`;
      const muteBtn = document.querySelector('#muteBtn, #btnMute');
      const mBtn = document.getElementById('v6ModalMuteBtn');
      const isMuted = muteBtn && muteBtn.getAttribute('aria-pressed') === 'true';
      if (muteBtn && mBtn) {
        mBtn.textContent = isMuted ? '🔇 Muted (Unmute)' : '🔊 SFX On (Mute)';
      }
      document.querySelectorAll('[data-v6-toggle-mute]').forEach(el => {
        el.textContent = isMuted ? '🔇 Sound: Off' : '🔊 Sound: On';
        el.setAttribute('aria-pressed', String(Boolean(isMuted)));
      });
    }

    function openModal() {
      syncModalUI();
      modalRoot.hidden = false;
      document.getElementById('v6CloseModal')?.focus();
    }

    function closeModal() {
      modalRoot.hidden = true;
    }

    document.getElementById('v6SettingsBtn')?.addEventListener('click', openModal);
    document.getElementById('v6CloseModal')?.addEventListener('click', closeModal);
    modalRoot.addEventListener('click', e => {
      if (e.target === modalRoot) closeModal();
    });
    modalRoot.querySelectorAll('[data-q]').forEach(b => {
      b.addEventListener('click', () => {
        setQuality(b.dataset.q);
        syncModalUI();
        if (typeof cfg.onQualityChange === 'function') cfg.onQualityChange(getQuality(), getDpr());
      });
    });
    modalRoot.querySelectorAll('[data-m]').forEach(b => {
      b.addEventListener('click', () => {
        setReducedMotionPref(b.dataset.m);
        syncModalUI();
        if (typeof cfg.onQualityChange === 'function') cfg.onQualityChange(getQuality(), getDpr());
      });
    });
    document.getElementById('v6ModalMuteBtn')?.addEventListener('click', () => {
      document.querySelector('#muteBtn, #btnMute')?.click();
      syncModalUI();
    });

    document.addEventListener('click', e => {
      const sBtn = e.target.closest('[data-v6-open-settings]');
      if (sBtn) { openModal(); return; }
      const mTrigger = e.target.closest('[data-v6-toggle-mute]');
      if (mTrigger) {
        document.querySelector('#muteBtn, #btnMute')?.click();
        setTimeout(syncModalUI, 10);
      }
    });

    window.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !modalRoot.hidden) closeModal();
    });

    syncModalUI();
    return {
      getQuality,
      getDpr,
      isReducedMotion,
      burstConfetti,
      animateCounter,
      openSettings: openModal,
      closeSettings: closeModal
    };
  }

  window.Vol6Studio = {
    getQuality,
    setQuality,
    getDpr,
    isReducedMotion,
    burstConfetti,
    animateCounter,
    initStudio
  };
})();
