/* Mini Farm Life — 2.5D Homestead Farming Simulation (Vanilla ES6+)
 * Preserves crop timers, Villager Orders, Barn Upgrades & localStorage persistence.
 * Created & Developed by P. Prasad — "Designed, Built & Developed with passion by P. Prasad."
 */
(() => {
  'use strict';

  const SAVE_KEY = 'mb50_mini_farm_save_v1';
  const BEST_KEY = 'mb50_mini_farm_best_v1';
  const WIN_SCORE = 900;

  const CROPS = [
    { id: 'turnip', name: 'Root Turnip', emoji: '🥕', color: '#fb923c', leaf: '#22c55e', cost: 10, growTime: 6, sell: 24 },
    { id: 'berry', name: 'Sweet Berry', emoji: '🍓', color: '#f43f5e', leaf: '#10b981', cost: 18, growTime: 9, sell: 42 },
    { id: 'corn', name: 'Sun Corn', emoji: '🌽', color: '#fbbf24', leaf: '#4ade80', cost: 28, growTime: 12, sell: 65 },
    { id: 'melon', name: 'Dew Melon', emoji: '🍈', color: '#6ee7b7', leaf: '#15803d', cost: 40, growTime: 15, sell: 94 },
    { id: 'pumpkin', name: 'Gold Pumpkin', emoji: '🎃', color: '#ea580c', leaf: '#166534', cost: 58, growTime: 18, sell: 138 }
  ];

  const UPGRADES = [
    { id: 'sprinkler', name: 'Auto-Dew Sprinkler', cost: 90, desc: 'Plots stay watered passively' },
    { id: 'trowel', name: 'Crystal Trowel', cost: 120, desc: '+35% faster crop growth' },
    { id: 'fertilizerPack', name: '+3 Magic Boosts', cost: 45, desc: 'Instant grow-to-ripe charges', repeatable: true }
  ];

  const VILLAGERS = ['Chef Mochi', 'Baker Pip', 'Mayor Clover', 'Painter Lula', 'Florist Bambi'];

  const els = {
    plotStage: document.getElementById('plotStage'),
    plotGrid: document.getElementById('plotGrid'),
    farmFx: document.getElementById('farmFx'),
    seedBar: document.getElementById('seedBar'),
    orderCard: document.getElementById('orderCard'),
    basketGrid: document.getElementById('basketGrid'),
    upgradeList: document.getElementById('upgradeList'),
    hudLevel: document.getElementById('hudLevel'),
    hudCoins: document.getElementById('hudCoins'),
    hudScore: document.getElementById('hudScore'),
    hudBest: document.getElementById('hudBest'),
    hudMissed: document.getElementById('hudMissed'),
    menuBestPill: document.getElementById('menuBestPill'),
    btnMenuContinue: document.getElementById('btnMenuContinue'),
    fertCount: document.getElementById('fertCount'),
    startOverlay: document.getElementById('startOverlay'),
    pauseOverlay: document.getElementById('pauseOverlay'),
    endOverlay: document.getElementById('endOverlay'),
    endBadge: document.getElementById('endBadge'),
    endTitle: document.getElementById('endTitle'),
    endBody: document.getElementById('endBody'),
    endStats: document.getElementById('endStats'),
    btnStartPause: document.getElementById('btnStartPause'),
    btnRestart: document.getElementById('btnRestart'),
    btnMute: document.getElementById('btnMute'),
    btnHelp: document.getElementById('btnHelp'),
    btnOverlayStart: document.getElementById('btnOverlayStart'),
    btnResume: document.getElementById('btnResume'),
    btnPauseRestart: document.getElementById('btnPauseRestart'),
    btnEndRestart: document.getElementById('btnEndRestart'),
    toolButtons: Array.from(document.querySelectorAll('.tool-btn'))
  };

  const studio = window.Vol6Studio ? window.Vol6Studio.initStudio({
    num: 56, slug: '56-mini-farm-life', title: 'Mini Farm Life 2.5D',
    backend: 'svg-2.5d',
    backendLabel: '2.5D Homestead',
    controlsHint: 'Click/Tap plots or Arrow + Enter · 1-4 Tools · Space Pause · M Mute'
  }) : null;

  let audioCtx = null;
  let intervalId = null;
  let hasSavedFarm = false;

  const state = {
    started: false, paused: false, ended: false, muted: false,
    tool: 'plant', selectedCrop: 'turnip', focusIndex: 0,
    coins: 80, score: 0, bestScore: Number(localStorage.getItem(BEST_KEY) || 0),
    level: 1, missedOrders: 0, fertCharges: 3,
    upgrades: { sprinkler: false, trowel: false },
    basket: { turnip: 0, berry: 0, corn: 0, melon: 0, pumpkin: 0 },
    plots: [], order: null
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

  function playTone(freq, dur = 0.08, type = 'sine', vol = 0.07, endFreq = null) {
    const ac = getAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g); g.connect(ac.destination);
    osc.start(now); osc.stop(now + dur);
  }

  function spawnPlotPop(idx, text) {
    if (!els.farmFx || (studio && studio.isReducedMotion())) return;
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    const span = document.createElement('span');
    span.className = 'farm-pop';
    span.textContent = text;
    span.style.left = `${20 + col * 20}%`;
    span.style.top = `${28 + row * 17}%`;
    els.farmFx.appendChild(span);
    setTimeout(() => span.remove(), 900);
  }

  function makeOrder() {
    const unlockedCount = Math.min(CROPS.length, state.level + 1);
    const crop = CROPS[Math.floor(Math.random() * unlockedCount)];
    const qty = Math.min(4, 1 + Math.floor(Math.random() * (state.level + 1)));
    const villager = VILLAGERS[Math.floor(Math.random() * VILLAGERS.length)];
    return { villager, cropId: crop.id, qty, rewardCoins: crop.sell * qty + 28, rewardScore: 110 + qty * 30, timeLeft: 48 };
  }

  function resetState() {
    state.ended = false; state.coins = 80; state.score = 0; state.level = 1;
    state.missedOrders = 0; state.fertCharges = 3;
    state.upgrades = { sprinkler: false, trowel: false };
    state.basket = { turnip: 0, berry: 0, corn: 0, melon: 0, pumpkin: 0 };
    state.plots = Array.from({ length: 16 }, () => ({ cropId: null, progress: 0, watered: false }));
    state.order = makeOrder();
  }

  function saveFarm() {
    if (state.score > state.bestScore) {
      state.bestScore = Math.floor(state.score);
      localStorage.setItem(BEST_KEY, String(state.bestScore));
    }
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        coins: state.coins, score: state.score, level: state.level,
        missedOrders: state.missedOrders, fertCharges: state.fertCharges,
        upgrades: state.upgrades, basket: state.basket, plots: state.plots, order: state.order
      }));
    } catch { /* ignore */ }
  }

  function loadFarm() {
    try {
      const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (raw && Array.isArray(raw.plots) && raw.plots.length === 16) {
        Object.assign(state, {
          coins: Number(raw.coins) || 80, score: Number(raw.score) || 0,
          level: Number(raw.level) || 1, missedOrders: Number(raw.missedOrders) || 0,
          fertCharges: Number(raw.fertCharges) >= 0 ? Number(raw.fertCharges) : 3,
          upgrades: raw.upgrades || { sprinkler: false, trowel: false },
          basket: raw.basket || state.basket, plots: raw.plots, order: raw.order || makeOrder()
        });
        hasSavedFarm = state.score > 0 || state.plots.some(p => p.cropId);
        return;
      }
    } catch { /* ignore */ }
    resetState();
  }

  function recomputeLevel() {
    const steps = [0, 150, 350, 600, WIN_SCORE];
    let lvl = 1;
    steps.forEach((t, idx) => { if (state.score >= t) lvl = idx + 1; });
    state.level = Math.min(5, lvl);
    if (els.plotStage) {
      const seasonCls = state.level >= 4 ? 'season-starlight' : state.level === 3 ? 'season-sunset' : state.level === 2 ? 'season-autumn' : 'season-spring';
      els.plotStage.className = `plot-stage ${seasonCls}`;
    }
    if (!state.ended && state.score >= WIN_SCORE) finishSeason(true);
  }

  function interactPlot(index) {
    if (!state.started || state.paused || state.ended) return;
    state.focusIndex = index;
    const p = state.plots[index];
    const crop = CROPS.find(c => c.id === p.cropId);

    if (p.cropId && p.progress >= 1 && (state.tool === 'harvest' || state.tool === 'plant' || state.tool === 'water')) {
      state.basket[p.cropId] = (state.basket[p.cropId] || 0) + 1;
      state.coins += crop.sell; state.score += 35;
      p.cropId = null; p.progress = 0; p.watered = state.upgrades.sprinkler;
      playTone(660, 0.1, 'triangle', 0.08, 990);
      spawnPlotPop(index, `+${crop.sell}🪙`);
      recomputeLevel(); saveFarm(); renderAll();
      return;
    }

    if (state.tool === 'plant') {
      if (p.cropId) return;
      const seed = CROPS.find(c => c.id === state.selectedCrop);
      if (!seed || state.coins < seed.cost) { playTone(220, 0.09, 'sawtooth', 0.05, 160); return; }
      state.coins -= seed.cost; p.cropId = seed.id; p.progress = 0.05; p.watered = state.upgrades.sprinkler;
      playTone(480, 0.07, 'sine', 0.06, 620);
    } else if (state.tool === 'water') {
      if (p.cropId && !p.watered) { p.watered = true; state.score += 5; playTone(540, 0.08, 'sine', 0.05, 760); }
    } else if (state.tool === 'fert') {
      if (p.cropId && p.progress < 1 && state.fertCharges > 0) {
        state.fertCharges -= 1; p.progress = 1; state.score += 20;
        spawnPlotPop(index, '✨ Ripe!');
        playTone(720, 0.12, 'triangle', 0.08, 1080);
      }
    }
    recomputeLevel(); saveFarm(); renderAll();
  }

  function deliverOrder() {
    const ord = state.order;
    if (!ord || (state.basket[ord.cropId] || 0) < ord.qty) return;
    state.basket[ord.cropId] -= ord.qty;
    state.coins += ord.rewardCoins; state.score += ord.rewardScore;
    playTone(587.33, 0.18, 'triangle', 0.09, 1046.5);
    spawnPlotPop(5, `+${ord.rewardScore} pts!`);
    state.order = makeOrder();
    recomputeLevel(); saveFarm(); renderAll();
  }

  function finishSeason(won) {
    state.ended = true; state.paused = true;
    els.endOverlay.hidden = false;
    if (won) {
      els.endBadge.textContent = 'Harvest Trophy!';
      els.endTitle.textContent = 'Golden Harvest Master!';
      els.endBody.textContent = 'Your valley estate reached Rank 5 prosperity!';
      playTone(523.25, 0.25, 'triangle', 0.1, 1046.5);
      if (studio) studio.burstConfetti();
    } else {
      els.endBadge.textContent = 'Game Over';
      els.endTitle.textContent = 'Harvest Season Ended!';
      els.endBody.textContent = '3 Villager Orders expired before delivery. Start a fresh season!';
      playTone(260, 0.22, 'sawtooth', 0.07, 140);
    }
    els.endStats.innerHTML = `<span class="end-chip">Score: ${state.score}</span><span class="end-chip">Best: ${state.bestScore}</span><span class="end-chip">Coins: ${state.coins}</span>`;
    saveFarm(); renderAll();
  }

  function renderPlotSvg(p, crop) {
    if (!p.cropId) {
      return '<svg class="tile-svg" viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="24" cy="30" rx="14" ry="4.5" fill="rgba(0,0,0,0.28)"/><path d="M12 29 Q24 23 36 29" stroke="#5e3c23" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>';
    }
    if (p.progress < 0.5) {
      return '<svg class="tile-svg" viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="24" cy="38" rx="11" ry="4" fill="rgba(0,0,0,0.3)"/><path d="M24 37 V23 Q15 16 14 21 Q18 26 24 26 Q30 26 34 21 Q33 16 24 23" fill="#4ade80" stroke="#14532d" stroke-width="1.5"/></svg>';
    }
    if (p.progress < 1) {
      return `<svg class="tile-svg" viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="24" cy="40" rx="13" ry="4" fill="rgba(0,0,0,0.3)"/><path d="M24 39 V16 M14 26 Q24 18 34 26 M16 19 Q24 10 32 19" stroke="${crop.leaf}" stroke-width="4" stroke-linecap="round" fill="none"/><circle cx="24" cy="24" r="5" fill="${crop.color}"/></svg>`;
    }
    if (crop.id === 'turnip') {
      return `<svg class="tile-svg" viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="24" cy="41" rx="12" ry="4" fill="rgba(0,0,0,0.32)"/><path d="M16 16 L24 6 L32 16 L24 20 Z" fill="#22c55e"/><path d="M15 21 Q24 17 33 21 L24 41 Z" fill="#fb923c" stroke="#fef3c7" stroke-width="1.3"/></svg>`;
    }
    if (crop.id === 'corn') {
      return `<svg class="tile-svg" viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="24" cy="41" rx="12" ry="4" fill="rgba(0,0,0,0.32)"/><ellipse cx="24" cy="23" rx="8" ry="14" fill="#fbbf24" stroke="#fef9c3" stroke-width="1.2"/><path d="M15 26 Q24 41 33 26" fill="#4ade80" stroke="#15803d" stroke-width="1.2"/></svg>`;
    }
    return `<svg class="tile-svg" viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="24" cy="40" rx="14" ry="5" fill="rgba(0,0,0,0.35)"/><path d="M15 14 L24 6 L33 14 L24 19 Z" fill="${crop.leaf}"/><circle cx="24" cy="27" r="13" fill="${crop.color}" stroke="#fef3c7" stroke-width="1.5"/><ellipse cx="19" cy="22" rx="4" ry="2.2" transform="rotate(-25 19 22)" fill="rgba(255,255,255,0.6)"/></svg>`;
  }

  function renderSeeds() {
    els.seedBar.innerHTML = '';
    CROPS.forEach(c => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `seed-btn${state.selectedCrop === c.id ? ' is-active' : ''}`;
      btn.textContent = `${c.emoji} ${c.name.split(' ')[1]} (${c.cost}→${c.sell}🪙)`;
      btn.addEventListener('click', () => { state.selectedCrop = c.id; state.tool = 'plant'; updateToolButtons(); renderSeeds(); });
      els.seedBar.appendChild(btn);
    });
  }

  function renderPlots() {
    els.plotGrid.innerHTML = '';
    state.plots.forEach((p, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'soil-tile';
      if (p.watered) btn.classList.add('is-watered');
      if (idx === state.focusIndex) btn.classList.add('is-focused');
      const crop = CROPS.find(c => c.id === p.cropId);
      let meta = 'Empty';
      if (p.cropId) {
        if (p.progress >= 1) { btn.classList.add('is-ripe'); meta = 'Ready!'; }
        else meta = `${Math.round(p.progress * 100)}%`;
      }
      btn.innerHTML = `${p.watered && p.cropId ? '<span class="tile-water-dot">💧</span>' : ''}${renderPlotSvg(p, crop)}<span class="tile-meta">${meta}</span>`;
      btn.addEventListener('click', () => interactPlot(idx));
      els.plotGrid.appendChild(btn);
    });
  }

  function renderSidePanels() {
    const ord = state.order;
    const crop = CROPS.find(c => c.id === ord.cropId);
    const have = state.basket[ord.cropId] || 0;
    els.orderCard.innerHTML = `
      <div class="order-head"><span>${ord.villager}</span><span>⏱ ${ord.timeLeft}s</span></div>
      <div class="order-req">Needs: ${ord.qty}× ${crop.emoji} ${crop.name} (Have: ${have})</div>
      <button type="button" class="order-btn" id="btnDeliverOrder" ${have < ord.qty ? 'disabled' : ''}>Deliver (+${ord.rewardCoins}🪙 · +${ord.rewardScore} pts)</button>
    `;
    document.getElementById('btnDeliverOrder').addEventListener('click', deliverOrder);

    els.basketGrid.innerHTML = '';
    CROPS.forEach(c => {
      const div = document.createElement('div');
      div.className = 'basket-item';
      div.innerHTML = `<span>${c.emoji} ${c.name.split(' ')[1]}</span><strong>×${state.basket[c.id] || 0}</strong>`;
      els.basketGrid.appendChild(div);
    });

    els.upgradeList.innerHTML = '';
    UPGRADES.forEach(u => {
      const owned = !u.repeatable && Boolean(state.upgrades[u.id]);
      const row = document.createElement('div');
      row.className = 'upg-row';
      row.innerHTML = `<div class="upg-info"><strong>${u.name}</strong><span>${u.desc}</span></div><button type="button" class="upg-btn" ${owned || state.coins < u.cost ? 'disabled' : ''}>${owned ? 'Active ✓' : `${u.cost}🪙`}</button>`;
      row.querySelector('button').addEventListener('click', () => {
        if (owned || state.coins < u.cost) return;
        state.coins -= u.cost;
        if (u.id === 'fertilizerPack') state.fertCharges += 3;
        else state.upgrades[u.id] = true;
        state.score += 50;
        playTone(760, 0.12, 'triangle', 0.08, 1020);
        recomputeLevel(); saveFarm(); renderAll();
      });
      els.upgradeList.appendChild(row);
    });
  }

  function updateToolButtons() { els.toolButtons.forEach(b => b.classList.toggle('is-active', b.dataset.tool === state.tool)); }

  function updateHud() {
    els.hudLevel.textContent = `Lv ${state.level}/5`;
    els.hudCoins.textContent = `${state.coins} 🪙`;
    if (studio) {
      studio.animateCounter(els.hudScore, state.score);
      studio.animateCounter(els.hudBest, state.bestScore);
    } else {
      els.hudScore.textContent = String(state.score);
      els.hudBest.textContent = String(state.bestScore);
    }
    if (els.menuBestPill) els.menuBestPill.textContent = `🏆 Best Score: ${state.bestScore}`;
    if (els.btnMenuContinue) els.btnMenuContinue.hidden = !hasSavedFarm;
    els.hudMissed.textContent = `${state.missedOrders} / 3`;
    els.fertCount.textContent = String(state.fertCharges);
    els.btnStartPause.textContent = !state.started ? 'Start' : state.paused ? 'Resume' : 'Pause';
  }

  function renderAll() { renderSeeds(); renderPlots(); renderSidePanels(); updateHud(); }

  function tickSecond() {
    if (!state.started || state.paused || state.ended) return;
    state.plots.forEach(p => {
      if (!p.cropId || p.progress >= 1) return;
      const crop = CROPS.find(c => c.id === p.cropId);
      const speedMult = (p.watered || state.upgrades.sprinkler ? 1.85 : 1) * (state.upgrades.trowel ? 1.35 : 1);
      p.progress = Math.min(1, p.progress + speedMult / crop.growTime);
      if (p.progress >= 1) playTone(880, 0.06, 'sine', 0.04, 1120);
    });
    state.order.timeLeft -= 1;
    if (state.order.timeLeft <= 0) {
      state.missedOrders += 1;
      playTone(230, 0.15, 'sawtooth', 0.05, 160);
      if (state.missedOrders >= 3) { finishSeason(false); return; }
      state.order = makeOrder();
    }
    saveFarm(); renderPlots(); renderSidePanels(); updateHud();
  }

  function startGame() {
    state.started = true; state.paused = false; state.ended = false;
    els.startOverlay.hidden = true; els.pauseOverlay.hidden = true; els.endOverlay.hidden = true;
    recomputeLevel();
    renderAll();
  }

  function restartGame() { resetState(); hasSavedFarm = false; startGame(); saveFarm(); }

  els.btnOverlayStart.addEventListener('click', restartGame);
  els.btnMenuContinue?.addEventListener('click', startGame);
  els.btnStartPause.addEventListener('click', () => {
    if (!state.started) return startGame();
    if (state.ended) return;
    state.paused = !state.paused; els.pauseOverlay.hidden = !state.paused; updateHud();
  });
  els.btnResume.addEventListener('click', startGame);
  els.btnRestart.addEventListener('click', restartGame);
  els.btnPauseRestart.addEventListener('click', restartGame);
  els.btnEndRestart.addEventListener('click', restartGame);
  els.btnMute.addEventListener('click', () => {
    state.muted = !state.muted;
    els.btnMute.textContent = state.muted ? '🔇 Muted' : '🔊 SFX';
    els.btnMute.setAttribute('aria-pressed', String(state.muted));
  });
  els.btnHelp.addEventListener('click', () => { state.paused = true; els.startOverlay.hidden = false; });
  els.toolButtons.forEach(btn => btn.addEventListener('click', () => { state.tool = btn.dataset.tool; updateToolButtons(); }));

  window.addEventListener('keydown', evt => {
    if (evt.target.tagName === 'INPUT') return;
    const k = evt.key.toLowerCase();
    if (k === ' ') { evt.preventDefault(); els.btnStartPause.click(); }
    else if (k === '1') { state.tool = 'plant'; updateToolButtons(); }
    else if (k === '2') { state.tool = 'water'; updateToolButtons(); }
    else if (k === '3') { state.tool = 'harvest'; updateToolButtons(); }
    else if (k === '4') { state.tool = 'fert'; updateToolButtons(); }
    else if (k === 'm') els.btnMute.click();
    else if (k === 'enter') interactPlot(state.focusIndex);
    else if (k === 'arrowright') { state.focusIndex = (state.focusIndex + 1) % 16; renderPlots(); }
    else if (k === 'arrowleft') { state.focusIndex = (state.focusIndex + 15) % 16; renderPlots(); }
    else if (k === 'arrowdown') { state.focusIndex = (state.focusIndex + 4) % 16; renderPlots(); }
    else if (k === 'arrowup') { state.focusIndex = (state.focusIndex + 12) % 16; renderPlots(); }
  });

  loadFarm();
  recomputeLevel();
  renderAll();
  intervalId = setInterval(tickSecond, 1000);
  window.addEventListener('beforeunload', () => clearInterval(intervalId));
})();
