(() => {
  'use strict';

  const BEST_KEY = 'mb50_dream_room_best_v1';
  const SLOTS_KEY = 'mb50_dream_room_slots_v1';

  const FURNITURE = [
    { id: 'bed', name: 'Pastel Bed', emoji: '🛏️', cost: 130, x: 25, y: 68 },
    { id: 'sofa', name: 'Cloud Sofa', emoji: '🛋️', cost: 110, x: 35, y: 74 },
    { id: 'desk', name: 'Gamer Desk', emoji: '🖥️', cost: 140, x: 74, y: 66 },
    { id: 'plant', name: 'Monstera Pot', emoji: '🪴', cost: 45, x: 14, y: 72 },
    { id: 'lamp', name: 'Star Lamp', emoji: '🛋️', cost: 55, icon: '🏮', x: 86, y: 72 },
    { id: 'books', name: 'Bookshelf', emoji: '📚', cost: 75, x: 20, y: 54 },
    { id: 'cat', name: 'Calico Cat', emoji: '🐈', cost: 65, x: 54, y: 80 },
    { id: 'lights', name: 'Fairy Lights', emoji: '🪩', cost: 60, x: 50, y: 24 },
    { id: 'beanbag', name: 'Plush Chair', emoji: '🪑', cost: 70, x: 64, y: 80 },
    { id: 'music', name: 'Record Player', emoji: '🎵', cost: 80, x: 80, y: 54 },
    { id: 'tea', name: 'Tea Table', emoji: '🫖', cost: 50, x: 46, y: 82 },
    { id: 'art', name: 'Wall Frame', emoji: '🖼️', cost: 40, x: 28, y: 34 },
    { id: 'boba', name: 'Mini Fridge', emoji: '🧃', cost: 85, x: 86, y: 62 },
    { id: 'bear', name: 'Giant Plush', emoji: '🧸', cost: 55, x: 42, y: 64 }
  ];
  // normalize icons cleanly
  FURNITURE[4].emoji = '🏮';

  const BRIEFS = [
    { title: 'Pastel Gamer Nook', budget: 400, reqIds: ['desk', 'lights', 'beanbag'], labels: ['Gamer Desk', 'Fairy Lights', 'Plush Chair'] },
    { title: 'Cat Lover Retreat', budget: 380, reqIds: ['sofa', 'cat', 'plant'], labels: ['Cloud Sofa', 'Calico Cat', 'Monstera Pot'] },
    { title: 'Cozy Study Studio', budget: 420, reqIds: ['bed', 'books', 'tea'], labels: ['Pastel Bed', 'Bookshelf', 'Tea Table'] },
    { title: 'Starlight Music Loft', budget: 450, reqIds: ['music', 'lights', 'art', 'bear'], labels: ['Record Player', 'Fairy Lights', 'Wall Frame', 'Giant Plush'] }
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

  const state = {
    mode: 'challenge', // 'challenge' | 'sandbox'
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
        <span class="cat-ico">${fur.emoji}</span>
        <span><strong>${fur.name}</strong><span class="cat-cost">${fur.cost} 🪙</span></span>
      `;
      btn.addEventListener('click', () => addItem(fur));
      els.catalogGrid.appendChild(btn);
    });
  }

  function renderRoom() {
    els.roomCanvas.className = `room-canvas wall-${state.wall} light-${state.light}`;
    els.itemsLayer.innerHTML = '';
    state.items.forEach(it => {
      const el = document.createElement('div');
      el.className = 'placed-item';
      if (it.uid === state.selectedUid) el.classList.add('is-selected');
      if (it.flipped) el.classList.add('is-flipped');
      el.style.left = `${it.x}%`;
      el.style.top = `${it.y}%`;
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      el.setAttribute('aria-label', `${it.name} at ${Math.round(it.x)}%, ${Math.round(it.y)}%`);
      el.innerHTML = `<span class="placed-emoji">${it.emoji}</span><span class="placed-label">${it.name}</span>`;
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
      els.hudBudget.style.color = spend > b.budget ? '#d42c66' : 'inherit';
    } else {
      els.hudLevel.textContent = 'Sandbox';
      els.hudTimer.textContent = '∞';
      els.hudBudget.textContent = `${spend} 🪙`;
      els.hudBudget.style.color = 'inherit';
    }

    els.hudScore.textContent = String(state.score);
    els.hudBest.textContent = String(state.bestScore);
    els.btnStartPause.textContent = !state.started ? 'Start' : state.paused ? 'Resume' : 'Pause';
  }

  function renderSlots() {
    let slots = {};
    try { slots = JSON.parse(localStorage.getItem(SLOTS_KEY) || '{}'); } catch { slots = {}; }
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
      els.endTitle.textContent = 'Master Interior Stylist!';
      els.endBody.textContent = 'Every client room hit its cozy aesthetic & budget target!';
      playTone(587.33, 0.25, 'triangle', 0.1, 1174);
    } else {
      els.endBadge.textContent = 'Game Over';
      els.endTitle.textContent = 'Studio Deadline Passed!';
      els.endBody.textContent = 'Time ran out before the cozy room could be delivered.';
      playTone(240, 0.2, 'sawtooth', 0.06, 130);
    }
    els.endStats.innerHTML = `
      <span class="end-chip">Score: ${state.score}</span>
      <span class="end-chip">Best: ${state.bestScore}</span>
      <span class="end-chip">Rooms: ${won ? 4 : state.briefIdx} / 4</span>
    `;
    updateHud();
  }

  function exportSnapshot() {
    const c = document.createElement('canvas');
    c.width = 800;
    c.height = 500;
    const g = c.getContext('2d');
    const wallMap = { blush: '#ffe6f0', mint: '#ddf8ec', lavender: '#ebe2ff', cream: '#fff2d8' };
    g.fillStyle = wallMap[state.wall] || '#ffe6f0';
    g.fillRect(0, 0, 800, 310);
    g.fillStyle = '#f0d1b2';
    g.fillRect(0, 310, 800, 190);
    g.font = '48px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    state.items.forEach(it => {
      g.fillText(it.emoji, (it.x / 100) * 800, (it.y / 100) * 500);
    });
    g.fillStyle = 'rgba(54,40,61,0.7)';
    g.font = 'bold 15px sans-serif';
    g.textAlign = 'left';
    g.fillText('Dream Room Designer · MiniBuild_50 · P. Prasad', 20, 480);
    const a = document.createElement('a');
    a.download = `dream-room-${Date.now()}.png`;
    a.href = c.toDataURL('image/png');
    a.click();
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
    els.wallBtns.forEach(x => x.classList.remove('is-active'));
    b.classList.add('is-active');
    state.wall = b.dataset.wall;
    renderRoom();
  }));

  els.lightBtns.forEach(b => b.addEventListener('click', () => {
    els.lightBtns.forEach(x => x.classList.remove('is-active'));
    b.classList.add('is-active');
    state.light = b.dataset.light;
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
    els.btnMute.textContent = state.muted ? '🔇 Muted' : '🔊 SFX On';
    els.btnMute.setAttribute('aria-pressed', String(state.muted));
  });
  els.btnHelp.addEventListener('click', () => {
    state.paused = true;
    els.startOverlay.hidden = false;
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
  renderRoom();
  updateHud();
  window.addEventListener('beforeunload', () => clearInterval(timerId));
})();
