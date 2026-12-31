(() => {
  'use strict';

  const BEST_KEY = 'mb50_dream_room_best_v1';
  const SLOTS_KEY = 'mb50_dream_room_slots_v1';

  const FURNITURE = [
    { id: 'bed', name: 'Oak Platform Bed', emoji: '🛏️', cost: 130, x: 25, y: 68, small: false },
    { id: 'sofa', name: 'Bouclé Sofa', emoji: '🛋️', cost: 110, x: 35, y: 74, small: false },
    { id: 'desk', name: 'Studio Desk', emoji: '🖥️', cost: 140, x: 74, y: 66, small: false },
    { id: 'plant', name: 'Monstera Planter', emoji: '🪴', cost: 45, x: 14, y: 72, small: true },
    { id: 'lamp', name: 'Brass Floor Lamp', emoji: '🏮', cost: 55, x: 86, y: 72, small: false },
    { id: 'books', name: 'Walnut Bookcase', emoji: '📚', cost: 75, x: 20, y: 54, small: false },
    { id: 'cat', name: 'Calico Cat', emoji: '🐈', cost: 65, x: 54, y: 80, small: true },
    { id: 'lights', name: 'Edison Garland', emoji: '🪩', cost: 60, x: 50, y: 24, small: false },
    { id: 'beanbag', name: 'Corduroy Lounger', emoji: '🪑', cost: 70, x: 64, y: 80, small: true },
    { id: 'music', name: 'Turntable Console', emoji: '🎵', cost: 80, x: 80, y: 54, small: false },
    { id: 'tea', name: 'Tea Coffee Table', emoji: '🫖', cost: 50, x: 46, y: 82, small: true },
    { id: 'art', name: 'Brass Wall Art', emoji: '🖼️', cost: 40, x: 28, y: 34, small: true },
    { id: 'boba', name: 'Chill Mini Fridge', emoji: '🧃', cost: 85, x: 86, y: 62, small: true },
    { id: 'bear', name: 'Mohair Plush', emoji: '🧸', cost: 55, x: 42, y: 64, small: true }
  ];

  const BRIEFS = [
    { title: 'Warm Studio Nook', budget: 400, reqIds: ['desk', 'lights', 'beanbag'], labels: ['Studio Desk', 'Edison Garland', 'Corduroy Lounger'] },
    { title: 'Cat Lover Retreat', budget: 380, reqIds: ['sofa', 'cat', 'plant'], labels: ['Bouclé Sofa', 'Calico Cat', 'Monstera Planter'] },
    { title: 'Cozy Timber Study', budget: 420, reqIds: ['bed', 'books', 'tea'], labels: ['Oak Platform Bed', 'Walnut Bookcase', 'Tea Coffee Table'] },
    { title: 'Twilight Vinyl Loft', budget: 450, reqIds: ['music', 'lights', 'art', 'bear'], labels: ['Turntable Console', 'Edison Garland', 'Brass Wall Art', 'Mohair Plush'] }
  ];

  const els = {
    roomCanvas: document.getElementById('roomCanvas'),
    itemsLayer: document.getElementById('itemsLayer'),
    catalogGrid: document.getElementById('catalogGrid'),
    slotRow: document.getElementById('slotRow'),
    briefBar: document.getElementById('briefBar'),
    briefTitle: document.getElementById('briefTitle'),
    briefReqs: document.getElementById('briefReqs'),
    hudLevel: document.getElementById('hudLevel'),
    hudTimer: document.getElementById('hudTimer'),
    hudBudget: document.getElementById('hudBudget'),
    hudScore: document.getElementById('hudScore'),
    hudBest: document.getElementById('hudBest'),
    startOverlay: document.getElementById('startOverlay'),
    pauseOverlay: document.getElementById('pauseOverlay'),
    endOverlay: document.getElementById('endOverlay'),
    endBadge: document.getElementById('endBadge'),
    endTitle: document.getElementById('endTitle'),
    endBody: document.getElementById('endBody'),
    endStats: document.getElementById('endStats'),
    btnMenuLoadSave: document.getElementById('btnMenuLoadSave'),
    btnModeToggle: document.getElementById('btnModeToggle'),
    btnStartPause: document.getElementById('btnStartPause'),
    btnRestart: document.getElementById('btnRestart'),
    btnMute: document.getElementById('btnMute'),
    btnHelp: document.getElementById('btnHelp'),
    btnOverlayStart: document.getElementById('btnOverlayStart'),
    btnResume: document.getElementById('btnResume'),
    btnPauseRestart: document.getElementById('btnPauseRestart'),
    btnEndRestart: document.getElementById('btnEndRestart'),
    btnOpenSandbox: document.getElementById('btnOpenSandbox'),
    btnFlipSel: document.getElementById('btnFlipSel'),
    btnRemoveSel: document.getElementById('btnRemoveSel'),
    btnClearRoom: document.getElementById('btnClearRoom'),
    btnSnapshot: document.getElementById('btnSnapshot'),
    btnSubmitRoom: document.getElementById('btnSubmitRoom'),
    wallBtns: Array.from(document.querySelectorAll('[data-wall]')),
    lightBtns: Array.from(document.querySelectorAll('[data-light]'))
  };

  let audioCtx = null;
  let timerId = null;
  let draggingUid = null;

  const studio = window.Vol6Studio ? window.Vol6Studio.initStudio({
    num: 59,
    slug: '59-dream-room-designer',
    title: 'Dream Room Designer',
    backendLabel: '2.5D Studio',
    controlsHint: 'Click catalog pieces to add them, drag inside the cutaway (or nudge with Arrow keys). Press F to flip, Del to remove, Enter to deliver brief, and M to mute.',
    onQualityChange: () => {}
  }) : null;

  const state = {
    mode: 'challenge',
    started: false,
    paused: false,
    ended: false,
    muted: false,
    briefIdx: 0,
    timeLeft: 65,
    score: 0,
    bestScore: Number(localStorage.getItem(BEST_KEY) || 0),
    wall: 'blush',
    light: 'day',
    selectedUid: null,
    items: []
  };

  function getAudio() {
    if (state.muted) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function playTone(freq, dur = 0.08, type = 'sine', vol = 0.06, slide = null) {
    const ac = getAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  function furnitureSvg(id, suffix = 'cat') {
    const k = `${id}_${suffix}`;
    switch (id) {
      case 'bed':
        return `<svg viewBox="0 0 80 64"><defs><linearGradient id="${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f3e8ff"/><stop offset="100%" stop-color="#c4b5fd"/></linearGradient></defs>
          <rect x="8" y="16" width="64" height="22" rx="4" fill="#9a6842" stroke="#5b3a22" stroke-width="1.6"/>
          <rect x="12" y="24" width="56" height="26" rx="5" fill="#fffdf9" stroke="#d6cfc2" stroke-width="1.4"/>
          <rect x="16" y="24" width="22" height="10" rx="3" fill="#fef3c7" stroke="#d9b978" stroke-width="1"/>
          <rect x="42" y="24" width="22" height="10" rx="3" fill="#fef3c7" stroke="#d9b978" stroke-width="1"/>
          <rect x="12" y="34" width="56" height="17" rx="4" fill="url(#${k})" stroke="#8b5cf6" stroke-width="1.3"/>
          <rect x="10" y="51" width="6" height="7" fill="#6d4628"/><rect x="64" y="51" width="6" height="7" fill="#6d4628"/></svg>`;
      case 'sofa':
        return `<svg viewBox="0 0 80 64"><defs><linearGradient id="${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fef2f2"/><stop offset="100%" stop-color="#e5c1bd"/></linearGradient></defs>
          <rect x="12" y="20" width="56" height="20" rx="8" fill="url(#${k})" stroke="#a1716c" stroke-width="1.6"/>
          <rect x="8" y="30" width="64" height="18" rx="6" fill="url(#${k})" stroke="#a1716c" stroke-width="1.6"/>
          <rect x="18" y="30" width="21" height="11" rx="4" fill="#fff5f5" stroke="#c89e9a" stroke-width="1"/>
          <rect x="41" y="30" width="21" height="11" rx="4" fill="#fff5f5" stroke="#c89e9a" stroke-width="1"/>
          <rect x="14" y="48" width="5" height="8" rx="1" fill="#7c5335"/><rect x="61" y="48" width="5" height="8" rx="1" fill="#7c5335"/></svg>`;
      case 'desk':
        return `<svg viewBox="0 0 80 64"><defs><linearGradient id="${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#312e81"/></linearGradient></defs>
          <rect x="22" y="10" width="36" height="20" rx="3" fill="#18181b" stroke="#52525b" stroke-width="1.5"/>
          <rect x="24" y="12" width="32" height="16" rx="2" fill="url(#${k})"/>
          <rect x="37" y="30" width="6" height="6" fill="#71717a"/>
          <rect x="10" y="36" width="60" height="6" rx="2" fill="#b47b4e" stroke="#6f4729" stroke-width="1.4"/>
          <rect x="14" y="42" width="5" height="16" fill="#8b5a34"/><rect x="61" y="42" width="5" height="16" fill="#8b5a34"/></svg>`;
      case 'plant':
        return `<svg viewBox="0 0 64 64"><defs><radialGradient id="${k}" cx="35%" cy="35%"><stop offset="0%" stop-color="#86efac"/><stop offset="100%" stop-color="#15803d"/></radialGradient></defs>
          <ellipse cx="24" cy="24" rx="10" ry="7" transform="rotate(-25 24 24)" fill="url(#${k})" stroke="#14532d" stroke-width="1.2"/>
          <ellipse cx="40" cy="22" rx="10" ry="7" transform="rotate(25 40 22)" fill="url(#${k})" stroke="#14532d" stroke-width="1.2"/>
          <ellipse cx="32" cy="17" rx="8" ry="11" fill="url(#${k})" stroke="#14532d" stroke-width="1.2"/>
          <path d="M21 36h22l-3 20H24z" fill="#c9714b" stroke="#7c3a20" stroke-width="1.5"/>
          <rect x="19" y="34" width="26" height="4" rx="2" fill="#da845f" stroke="#7c3a20" stroke-width="1.2"/></svg>`;
      case 'lamp':
        return `<svg viewBox="0 0 64 64"><defs><radialGradient id="${k}" cx="50%" cy="50%"><stop offset="0%" stop-color="#fef08a"/><stop offset="100%" stop-color="#f59e0b" stop-opacity="0"/></radialGradient></defs>
          <circle cx="32" cy="22" r="20" fill="url(#${k})"/>
          <path d="M22 26l4-14h12l4 14z" fill="#fef3c7" stroke="#b45309" stroke-width="1.5"/>
          <line x1="32" y1="26" x2="32" y2="54" stroke="#b45309" stroke-width="3"/>
          <ellipse cx="32" cy="56" rx="11" ry="3.5" fill="#92400e"/></svg>`;
      case 'books':
        return `<svg viewBox="0 0 64 64">
          <rect x="14" y="10" width="36" height="46" rx="3" fill="#7c4a28" stroke="#452712" stroke-width="1.6"/>
          <rect x="17" y="14" width="30" height="12" fill="#4f2e17"/><rect x="17" y="29" width="30" height="12" fill="#4f2e17"/><rect x="17" y="44" width="30" height="9" fill="#4f2e17"/>
          <rect x="19" y="15" width="5" height="11" fill="#f87171"/><rect x="25" y="16" width="5" height="10" fill="#60a5fa"/><rect x="31" y="15" width="6" height="11" fill="#fbbf24"/>
          <rect x="22" y="30" width="6" height="11" fill="#34d399"/><rect x="30" y="31" width="5" height="10" fill="#a78bfa"/></svg>`;
      case 'cat':
        return `<svg viewBox="0 0 64 64"><defs><radialGradient id="${k}" cx="40%" cy="40%"><stop offset="0%" stop-color="#fff7ed"/><stop offset="100%" stop-color="#e5c7a7"/></radialGradient></defs>
          <ellipse cx="32" cy="48" rx="20" ry="7" fill="#a78bfa" stroke="#6d28d9" stroke-width="1.2"/>
          <ellipse cx="34" cy="40" rx="13" ry="10" fill="url(#${k})" stroke="#854d0e" stroke-width="1.4"/>
          <circle cx="24" cy="34" r="8" fill="url(#${k})" stroke="#854d0e" stroke-width="1.4"/>
          <polygon points="18,28 19,21 24,26" fill="#d97706"/><polygon points="26,26 30,21 31,28" fill="#451a03"/>
          <circle cx="22" cy="34" r="1.4" fill="#1c1917"/><circle cx="27" cy="34" r="1.4" fill="#1c1917"/></svg>`;
      case 'lights':
        return `<svg viewBox="0 0 80 44"><path d="M6 12 Q 40 28 74 12" fill="none" stroke="#475569" stroke-width="2"/>
          <circle cx="18" cy="17" r="4.5" fill="#fef08a"/><circle cx="32" cy="20" r="4.5" fill="#fde047"/>
          <circle cx="48" cy="20" r="4.5" fill="#fef08a"/><circle cx="62" cy="17" r="4.5" fill="#fde047"/></svg>`;
      case 'beanbag':
        return `<svg viewBox="0 0 64 64"><defs><radialGradient id="${k}" cx="35%" cy="30%"><stop offset="0%" stop-color="#fde68a"/><stop offset="100%" stop-color="#d97706"/></radialGradient></defs>
          <path d="M12 42c0-15 8-22 20-22s20 7 20 22c0 8-8 12-20 12s-20-4-20-12z" fill="url(#${k})" stroke="#92400e" stroke-width="1.5"/>
          <path d="M18 39c6 4 22 4 28 0" fill="none" stroke="#b45309" stroke-width="1.5"/></svg>`;
      case 'music':
        return `<svg viewBox="0 0 64 64"><rect x="12" y="24" width="40" height="26" rx="4" fill="#8b5a34" stroke="#452712" stroke-width="1.6"/>
          <rect x="14" y="18" width="36" height="9" rx="2" fill="#d4b48c" stroke="#78350f" stroke-width="1.2"/>
          <ellipse cx="29" cy="21" rx="8" ry="2.6" fill="#18181b"/><circle cx="29" cy="21" r="2" fill="#f87171"/>
          <rect x="17" y="50" width="4" height="7" fill="#5b3a22"/><rect x="43" y="50" width="4" height="7" fill="#5b3a22"/></svg>`;
      case 'tea':
        return `<svg viewBox="0 0 64 64"><ellipse cx="32" cy="40" rx="20" ry="7" fill="#e7ded0" stroke="#9e8f7a" stroke-width="1.5"/>
          <line x1="20" y1="45" x2="18" y2="56" stroke="#78563a" stroke-width="2.5"/><line x1="44" y1="45" x2="46" y2="56" stroke="#78563a" stroke-width="2.5"/>
          <circle cx="31" cy="31" r="7" fill="#93c5fd" stroke="#1e40af" stroke-width="1.4"/><circle cx="42" cy="34" r="3" fill="#fff" stroke="#475569" stroke-width="1.2"/></svg>`;
      case 'art':
        return `<svg viewBox="0 0 64 64"><rect x="12" y="12" width="40" height="36" rx="3" fill="#fef3c7" stroke="#b45309" stroke-width="3"/>
          <rect x="16" y="16" width="32" height="28" fill="#bae6fd"/>
          <path d="M16 38 Q 28 28 38 35 T 48 33 L 48 44 L 16 44Z" fill="#0ea5e9"/><circle cx="24" cy="23" r="4" fill="#fde047"/></svg>`;
      case 'boba':
        return `<svg viewBox="0 0 64 64"><rect x="18" y="12" width="28" height="44" rx="5" fill="#99f6e4" stroke="#0f766e" stroke-width="1.6"/>
          <line x1="18" y1="28" x2="46" y2="28" stroke="#0f766e" stroke-width="1.5"/>
          <rect x="22" y="18" width="3" height="7" rx="1" fill="#f8fafc"/><rect x="22" y="34" width="3" height="10" rx="1" fill="#f8fafc"/></svg>`;
      default:
        return `<svg viewBox="0 0 64 64"><defs><radialGradient id="${k}" cx="40%" cy="35%"><stop offset="0%" stop-color="#e7c39c"/><stop offset="100%" stop-color="#9a6439"/></radialGradient></defs>
          <circle cx="22" cy="18" r="6" fill="url(#${k})" stroke="#5c381c" stroke-width="1.3"/><circle cx="42" cy="18" r="6" fill="url(#${k})" stroke="#5c381c" stroke-width="1.3"/>
          <circle cx="32" cy="26" r="12" fill="url(#${k})" stroke="#5c381c" stroke-width="1.4"/>
          <ellipse cx="32" cy="45" rx="12" ry="11" fill="url(#${k})" stroke="#5c381c" stroke-width="1.4"/>
          <circle cx="28" cy="25" r="1.8" fill="#1c1917"/><circle cx="36" cy="25" r="1.8" fill="#1c1917"/>
          <ellipse cx="32" cy="29" rx="3" ry="2" fill="#f5deb3"/></svg>`;
    }
  }

  function currentSpend() {
    return state.items.reduce((sum, it) => sum + (it.cost || 0), 0);
  }

  function addItem(fur) {
    if (!state.started) startOrResume();
    const uid = `${fur.id}_${Math.random().toString(36).slice(2, 7)}`;
    const jitter = () => (Math.random() - 0.5) * 10;
    const placed = {
      uid,
      id: fur.id,
      name: fur.name,
      emoji: fur.emoji,
      cost: fur.cost,
      x: Math.max(10, Math.min(90, fur.x + jitter())),
      y: Math.max(18, Math.min(88, fur.y + jitter())),
      flipped: false
    };
    state.items.push(placed);
    state.selectedUid = uid;
    playTone(580, 0.07, 'sine', 0.06, 760);
    renderRoom();
    updateHud();
  }

  function renderCatalog() {
    els.catalogGrid.innerHTML = '';
    FURNITURE.forEach(fur => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cat-item';
      btn.innerHTML = `
        <span class="cat-ico">${furnitureSvg(fur.id, 'cat')}</span>
        <span><strong>${fur.name}</strong><span class="cat-cost">${fur.cost} 🪙</span></span>
      `;
      btn.addEventListener('click', () => addItem(fur));
      els.catalogGrid.appendChild(btn);
    });
  }

  function renderRoom() {
    els.roomCanvas.className = `room-canvas wall-${state.wall} light-${state.light}`;
    els.itemsLayer.innerHTML = '';
    state.items.forEach((it, idx) => {
      const furMeta = FURNITURE.find(f => f.id === it.id);
      const el = document.createElement('div');
      el.className = `placed-item${furMeta?.small ? ' is-small' : ''}`;
      if (it.uid === state.selectedUid) el.classList.add('is-selected');
      if (it.flipped) el.classList.add('is-flipped');
      el.style.left = `${it.x}%`;
      el.style.top = `${it.y}%`;
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      el.setAttribute('aria-label', `${it.name} at ${Math.round(it.x)}%, ${Math.round(it.y)}%`);
      el.innerHTML = `<span class="placed-svg-wrap">${furnitureSvg(it.id, `rm_${idx}`)}</span><span class="placed-label">${it.name}</span>`;
      el.addEventListener('pointerdown', evt => {
        evt.stopPropagation();
        state.selectedUid = it.uid;
        draggingUid = it.uid;
        renderRoom();
      });
      els.itemsLayer.appendChild(el);
    });
  }

  function updateHud() {
    const isChall = state.mode === 'challenge';
    els.briefBar.hidden = !isChall;
    els.btnSubmitRoom.hidden = !isChall;
    els.btnModeToggle.textContent = isChall ? 'Mode: Client Challenge' : 'Mode: Sandbox';

    const spend = currentSpend();
    if (isChall) {
      const b = BRIEFS[state.briefIdx];
      els.briefTitle.textContent = b.title;
      els.briefReqs.innerHTML = '';
      b.reqIds.forEach((reqId, idx) => {
        const met = state.items.some(it => it.id === reqId);
        const tag = document.createElement('span');
        tag.className = `req-tag${met ? ' is-met' : ''}`;
        tag.textContent = `${met ? '✓ ' : ''}${b.labels[idx]}`;
        els.briefReqs.appendChild(tag);
      });
      els.hudLevel.textContent = `${state.briefIdx + 1} / ${BRIEFS.length}`;
      els.hudTimer.textContent = `${state.timeLeft}s`;
      els.hudBudget.textContent = `${spend} / ${b.budget} 🪙`;
      els.hudBudget.style.color = spend > b.budget ? '#fb7185' : 'inherit';
    } else {
      els.hudLevel.textContent = 'Sandbox';
      els.hudTimer.textContent = '∞';
      els.hudBudget.textContent = `${spend} 🪙`;
      els.hudBudget.style.color = 'inherit';
    }

    els.hudScore.textContent = String(state.score);
    els.hudBest.textContent = String(state.bestScore);
    const mb = document.getElementById('menuBestPill');
    if (mb) mb.textContent = `🏆 Best Score: ${state.bestScore}`;
    els.btnStartPause.textContent = !state.started ? 'Start' : state.paused ? 'Resume' : 'Pause';
    els.btnStartPause.setAttribute('aria-pressed', String(state.started && !state.paused));
  }

  function renderSlots() {
    let slots = {};
    try { slots = JSON.parse(localStorage.getItem(SLOTS_KEY) || '{}'); } catch { slots = {}; }
    const firstKey = Object.keys(slots).find(k => slots[k]?.items?.length >= 0);
    if (els.btnMenuLoadSave) els.btnMenuLoadSave.hidden = !firstKey;

    els.slotRow.innerHTML = '';
    [1, 2, 3].forEach(num => {
      const has = Boolean(slots[`slot_${num}`]);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'slot-btn';
      btn.textContent = has ? `📂 Load #${num}` : `💾 Save #${num}`;
      btn.addEventListener('click', () => {
        let cur = {};
        try { cur = JSON.parse(localStorage.getItem(SLOTS_KEY) || '{}'); } catch { cur = {}; }
        if (cur[`slot_${num}`] && state.items.length === 0) {
          const data = cur[`slot_${num}`];
          state.wall = data.wall || 'blush';
          state.light = data.light || 'day';
          state.items = data.items || [];
          syncFinishButtons();
          renderRoom();
          updateHud();
        } else {
          cur[`slot_${num}`] = { wall: state.wall, light: state.light, items: state.items };
          localStorage.setItem(SLOTS_KEY, JSON.stringify(cur));
          renderSlots();
        }
        playTone(720, 0.08, 'triangle', 0.06, 920);
      });
      els.slotRow.appendChild(btn);
    });
  }

  function syncFinishButtons() {
    els.wallBtns.forEach(b => b.classList.toggle('is-active', b.dataset.wall === state.wall));
    els.lightBtns.forEach(b => b.classList.toggle('is-active', b.dataset.light === state.light));
  }

  function submitRoom() {
    if (state.mode !== 'challenge' || !state.started || state.paused || state.ended) return;
    const b = BRIEFS[state.briefIdx];
    const spend = currentSpend();
    const hasAll = b.reqIds.every(reqId => state.items.some(it => it.id === reqId));
    if (hasAll && spend <= b.budget) {
      state.score += 180 + state.timeLeft * 3;
      if (state.score > state.bestScore) {
        state.bestScore = state.score;
        localStorage.setItem(BEST_KEY, String(state.bestScore));
      }
      playTone(620, 0.14, 'triangle', 0.08, 1020);
      if (state.briefIdx >= BRIEFS.length - 1) {
        finishGame(true);
      } else {
        state.briefIdx += 1;
        state.items = [];
        state.selectedUid = null;
        state.timeLeft = 65;
        renderRoom();
        updateHud();
      }
    } else {
      playTone(250, 0.15, 'sawtooth', 0.05, 160);
    }
  }

  function finishGame(won) {
    state.ended = true;
    state.paused = true;
    els.endOverlay.hidden = false;
    if (won) {
      els.endBadge.textContent = 'Client Portfolio Complete!';
      els.endTitle.textContent = 'Master Interior Architect!';
      els.endBody.textContent = 'Every client room hit its aesthetic & budget target!';
      playTone(587.33, 0.25, 'triangle', 0.1, 1174);
      if (studio) studio.burstConfetti();
    } else {
      els.endBadge.textContent = 'Game Over';
      els.endTitle.textContent = 'Studio Deadline Passed!';
      els.endBody.textContent = 'Time ran out before the room could be delivered.';
      playTone(240, 0.2, 'sawtooth', 0.06, 130);
    }
    els.endStats.innerHTML = `
      <span class="end-chip">Score: ${state.score}</span>
      <span class="end-chip">Best: ${state.bestScore}</span>
      <span class="end-chip">Rooms: ${won ? 4 : state.briefIdx} / 4</span>
    `;
    updateHud();
  }

  function loadSvgAsImage(svgMarkup) {
    return new Promise(resolve => {
      const fullSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 80 64">${svgMarkup.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`;
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(fullSvg)}`;
    });
  }

  async function exportSnapshot() {
    const c = document.createElement('canvas');
    c.width = 880;
    c.height = 540;
    const g = c.getContext('2d');
    const wallMap = { blush: '#dfc0c8', mint: '#b5cfc4', lavender: '#c4b8da', cream: '#e1cfb2' };
    g.fillStyle = wallMap[state.wall] || '#dfc0c8';
    g.fillRect(0, 0, 880, 335);
    g.fillStyle = '#fcfaf6';
    g.fillRect(0, 323, 880, 12);
    const flGrad = g.createLinearGradient(0, 335, 0, 540);
    flGrad.addColorStop(0, '#c89d72');
    flGrad.addColorStop(1, '#be8654');
    g.fillStyle = flGrad;
    g.fillRect(0, 335, 880, 205);

    g.fillStyle = '#f7f3ec';
    g.fillRect(340, 42, 200, 160);
    g.fillStyle = state.light === 'fairy' ? '#131936' : state.light === 'sunset' ? '#fb923c' : '#74c0fc';
    g.fillRect(348, 50, 184, 144);

    if (state.light === 'fairy') {
      g.fillStyle = 'rgba(10, 12, 32, 0.44)';
      g.fillRect(0, 0, 880, 540);
    }

    const loadedImgs = await Promise.all(
      state.items.map((it, idx) => loadSvgAsImage(furnitureSvg(it.id, `exp_${idx}`)))
    );

    state.items.forEach((it, idx) => {
      const ix = (it.x / 100) * 880;
      const iy = (it.y / 100) * 540;
      g.fillStyle = 'rgba(20, 14, 10, 0.25)';
      g.beginPath();
      g.ellipse(ix, iy + 28, 32, 9, 0, 0, Math.PI * 2);
      g.fill();
      const img = loadedImgs[idx];
      if (img) {
        g.drawImage(img, ix - 48, iy - 48, 96, 96);
      } else {
        g.font = '44px sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(it.emoji, ix, iy);
      }
    });

    g.fillStyle = 'rgba(24, 18, 28, 0.78)';
    g.fillRect(16, 494, 410, 30);
    g.fillStyle = '#fde68a';
    g.font = 'bold 14px sans-serif';
    g.textAlign = 'left';
    g.fillText('Dream Room Designer · MiniBuild_60 · P. Prasad', 28, 510);

    const filename = `dream-room-${Date.now()}.png`;
    const blob = await new Promise(resolve => c.toBlob(resolve, 'image/png'));
    const href = blob ? URL.createObjectURL(blob) : c.toDataURL('image/png');
    const a = document.createElement('a');
    a.download = filename;
    a.href = href;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      if (blob) URL.revokeObjectURL(href);
    }, 1500);
    if (els.statusLine) els.statusLine.textContent = `Exported PNG snapshot (${filename})!`;
  }

  function startOrResume() {
    state.started = true;
    state.paused = false;
    state.ended = false;
    els.startOverlay.hidden = true;
    els.pauseOverlay.hidden = true;
    els.endOverlay.hidden = true;
    updateHud();
  }

  function restartGame() {
    state.briefIdx = 0;
    state.timeLeft = 65;
    state.score = 0;
    state.items = [];
    state.selectedUid = null;
    startOrResume();
    renderRoom();
    updateHud();
  }

  els.roomCanvas.addEventListener('pointermove', evt => {
    if (!draggingUid) return;
    const item = state.items.find(i => i.uid === draggingUid);
    if (!item) return;
    const rect = els.roomCanvas.getBoundingClientRect();
    item.x = Math.max(8, Math.min(92, ((evt.clientX - rect.left) / rect.width) * 100));
    item.y = Math.max(15, Math.min(90, ((evt.clientY - rect.top) / rect.height) * 100));
    renderRoom();
  });
  window.addEventListener('pointerup', () => { draggingUid = null; });

  els.wallBtns.forEach(b => b.addEventListener('click', () => {
    state.wall = b.dataset.wall;
    syncFinishButtons();
    renderRoom();
  }));

  els.lightBtns.forEach(b => b.addEventListener('click', () => {
    state.light = b.dataset.light;
    syncFinishButtons();
    renderRoom();
  }));

  els.btnFlipSel.addEventListener('click', () => {
    const it = state.items.find(i => i.uid === state.selectedUid);
    if (!it) return;
    it.flipped = !it.flipped;
    renderRoom();
  });
  els.btnRemoveSel.addEventListener('click', () => {
    if (!state.selectedUid) return;
    state.items = state.items.filter(i => i.uid !== state.selectedUid);
    state.selectedUid = state.items[0]?.uid || null;
    renderRoom();
    updateHud();
  });
  els.btnClearRoom.addEventListener('click', () => {
    state.items = [];
    state.selectedUid = null;
    renderRoom();
    updateHud();
  });
  els.btnSnapshot.addEventListener('click', exportSnapshot);
  els.btnSubmitRoom.addEventListener('click', submitRoom);

  els.btnOverlayStart.addEventListener('click', startOrResume);
  if (els.btnMenuLoadSave) {
    els.btnMenuLoadSave.addEventListener('click', () => {
      let slots = {};
      try { slots = JSON.parse(localStorage.getItem(SLOTS_KEY) || '{}'); } catch { slots = {}; }
      const firstKey = Object.keys(slots).find(k => slots[k]?.items);
      if (firstKey) {
        state.mode = 'sandbox';
        state.wall = slots[firstKey].wall || 'blush';
        state.light = slots[firstKey].light || 'day';
        state.items = slots[firstKey].items || [];
        syncFinishButtons();
        startOrResume();
        renderRoom();
        updateHud();
      }
    });
  }
  els.btnStartPause.addEventListener('click', () => {
    if (!state.started) return startOrResume();
    if (state.ended) return;
    state.paused = !state.paused;
    els.pauseOverlay.hidden = !state.paused;
    updateHud();
  });
  els.btnResume.addEventListener('click', startOrResume);
  els.btnRestart.addEventListener('click', restartGame);
  els.btnPauseRestart.addEventListener('click', restartGame);
  els.btnEndRestart.addEventListener('click', restartGame);
  els.btnModeToggle.addEventListener('click', () => {
    state.mode = state.mode === 'challenge' ? 'sandbox' : 'challenge';
    startOrResume();
    updateHud();
  });
  els.btnOpenSandbox.addEventListener('click', () => {
    state.mode = 'sandbox';
    startOrResume();
    updateHud();
  });
  els.btnMute.addEventListener('click', () => {
    state.muted = !state.muted;
    els.btnMute.textContent = state.muted ? '🔇 Muted' : '🔊 SFX';
    els.btnMute.setAttribute('aria-pressed', String(state.muted));
  });
  els.btnHelp.addEventListener('click', () => {
    state.paused = true;
    els.startOverlay.hidden = false;
    updateHud();
  });

  window.addEventListener('keydown', evt => {
    if (evt.target.tagName === 'INPUT') return;
    const k = evt.key.toLowerCase();
    const sel = state.items.find(i => i.uid === state.selectedUid);
    if (k === 'f') els.btnFlipSel.click();
    else if (k === 'delete' || k === 'backspace') els.btnRemoveSel.click();
    else if (k === 'enter') submitRoom();
    else if (k === 'm') els.btnMute.click();
    else if (k === ' ') { evt.preventDefault(); els.btnStartPause.click(); }
    else if (sel && k === 'arrowleft') { sel.x = Math.max(8, sel.x - 4); renderRoom(); }
    else if (sel && k === 'arrowright') { sel.x = Math.min(92, sel.x + 4); renderRoom(); }
    else if (sel && k === 'arrowup') { sel.y = Math.max(15, sel.y - 4); renderRoom(); }
    else if (sel && k === 'arrowdown') { sel.y = Math.min(90, sel.y + 4); renderRoom(); }
  });

  timerId = setInterval(() => {
    if (state.mode === 'challenge' && state.started && !state.paused && !state.ended) {
      state.timeLeft -= 1;
      if (state.timeLeft <= 0) finishGame(false);
      else els.hudTimer.textContent = `${state.timeLeft}s`;
    }
  }, 1000);

  renderCatalog();
  renderSlots();
  syncFinishButtons();
  renderRoom();
  updateHud();
  window.addEventListener('beforeunload', () => clearInterval(timerId));
})();
