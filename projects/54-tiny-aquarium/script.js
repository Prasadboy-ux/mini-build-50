(() => {
  'use strict';

  const STORAGE_KEY = 'mb50_tiny_aquarium_v1';
  const BEST_KEY = 'mb50_tiny_aquarium_best_v1';
  const W = 880;
  const H = 540;
  const WIN_SCORE = 1200;

  const SPECIES_CATALOG = [
    { id: 'clown', name: 'Sunny Clowny', emoji: '🐠', cost: 0, body: '#ff8e62', stripe: '#fff7ef', fin: '#ffb870', size: 22, speed: 78, desc: 'Playful reef friend' },
    { id: 'angel', name: 'Pastel Angel', emoji: '🐡', cost: 0, body: '#82d8ff', stripe: '#e8fbff', fin: '#ffb7dc', size: 24, speed: 66, desc: 'Graceful ribbon swimmer' },
    { id: 'axolotl', name: 'Strawberry Axo', emoji: '🩷', cost: 35, body: '#ff9ec7', stripe: '#ffe3f0', fin: '#ff6ca8', size: 26, speed: 60, desc: 'Loves bubble rings' },
    { id: 'seahorse', name: 'Sakura Seahorse', emoji: '🌸', cost: 55, body: '#d3a8ff', stripe: '#fff0ff', fin: '#ffb3df', size: 21, speed: 54, desc: 'Gentle kelp dancer' },
    { id: 'jelly', name: 'Starlight Jelly', emoji: '🪼', cost: 80, body: '#7be7e1', stripe: '#e8fffe', fin: '#a3b8ff', size: 25, speed: 48, desc: 'Bioluminescent drifter' },
    { id: 'koi', name: 'Royal Gold Koi', emoji: '🎏', cost: 110, body: '#ffd166', stripe: '#ff7b54', fin: '#fff4d2', size: 28, speed: 84, desc: 'Brings pearl luck' }
  ];

  const DECOR_CATALOG = [
    { id: 'bubbler', name: 'Pearl Bubbler', emoji: '🫧', cost: 40, desc: '+Joy recovery & streams' },
    { id: 'castle', name: 'Pastel Castle', emoji: '🏰', cost: 65, desc: 'Bonus pearl every feed' },
    { id: 'coral', name: 'Rainbow Coral', emoji: '🪸', cost: 85, desc: 'Slows algae buildup' }
  ];

  const THEMES = {
    day: { top: '#7bd8fc', mid: '#4eb7f0', bottom: '#2b86c8', sand: '#f6d8ae', ray: 'rgba(255,255,255,0.16)', glow: false },
    sunset: { top: '#ffb4c8', mid: '#b78ce8', bottom: '#5858a8', sand: '#efc3aa', ray: 'rgba(255,220,175,0.18)', glow: false },
    night: { top: '#182b59', mid: '#122147', bottom: '#0a142e', sand: '#4a5580', ray: 'rgba(130,245,255,0.12)', glow: true }
  };

  const els = {
    canvas: document.getElementById('aquariumCanvas'),
    hudLevel: document.getElementById('hudLevel'),
    hudScore: document.getElementById('hudScore'),
    hudBest: document.getElementById('hudBest'),
    hudPearls: document.getElementById('hudPearls'),
    hudFishCount: document.getElementById('hudFishCount'),
    valHunger: document.getElementById('valHunger'),
    valClean: document.getElementById('valClean'),
    valJoy: document.getElementById('valJoy'),
    barHunger: document.getElementById('barHunger'),
    barClean: document.getElementById('barClean'),
    barJoy: document.getElementById('barJoy'),
    missionText: document.getElementById('missionText'),
    shopList: document.getElementById('shopList'),
    stageToast: document.getElementById('stageToast'),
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
    btnEndPrimary: document.getElementById('btnEndPrimary'),
    btnEndRestart: document.getElementById('btnEndRestart'),
    btnQuickFeed: document.getElementById('btnQuickFeed'),
    btnQuickClean: document.getElementById('btnQuickClean'),
    btnQuickBubble: document.getElementById('btnQuickBubble'),
    toolButtons: Array.from(document.querySelectorAll('.tool-btn')),
    themeButtons: Array.from(document.querySelectorAll('.theme-btn'))
  };

  const ctx = els.canvas.getContext('2d');
  let audioCtx = null;
  let rafId = null;
  let lastTime = 0;
  let toastTimer = null;

  const state = {
    started: false,
    paused: false,
    ended: false,
    freeSwim: false,
    muted: false,
    tool: 'feed',
    theme: 'day',
    score: 0,
    bestScore: Number(localStorage.getItem(BEST_KEY) || 0),
    level: 1,
    pearls: 60,
    hunger: 88,
    cleanliness: 95,
    joy: 82,
    neglectTimer: 0,
    decor: { bubbler: false, castle: false, coral: false },
    fish: [],
    pellets: [],
    algae: [],
    bubbles: [],
    particles: [],
    seaweeds: Array.from({ length: 9 }, (_, i) => ({
      x: 55 + i * 98 + (i % 2) * 18,
      height: 75 + (i % 3) * 32,
      phase: i * 0.9,
      hue: i % 2 === 0 ? '#3fd2a5' : '#5bc9f5'
    })),
    pointerDown: false
  };

  function getAudio() {
    if (state.muted) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, dur = 0.09, type = 'sine', vol = 0.08, slideTo = null) {
    const ac = getAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  function showToast(msg) {
    els.stageToast.textContent = msg;
    els.stageToast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.stageToast.hidden = true;
    }, 1800);
  }

  function createFish(speciesId, x, y) {
    const spec = SPECIES_CATALOG.find(s => s.id === speciesId) || SPECIES_CATALOG[0];
    return {
      id: `${spec.id}_${Math.random().toString(36).slice(2, 7)}`,
      speciesId: spec.id,
      name: spec.name,
      body: spec.body,
      stripe: spec.stripe,
      fin: spec.fin,
      size: spec.size,
      speed: spec.speed,
      x: x ?? 140 + Math.random() * (W - 280),
      y: y ?? 110 + Math.random() * (H - 220),
      vx: (Math.random() > 0.5 ? 1 : -1) * spec.speed * 0.7,
      vy: (Math.random() - 0.5) * 24,
      targetX: 160 + Math.random() * (W - 320),
      targetY: 100 + Math.random() * (H - 200),
      phase: Math.random() * Math.PI * 2,
      blinkTimer: 2 + Math.random() * 4,
      excitedTimer: 0
    };
  }

  function spawnAlgaeSpot() {
    if (state.algae.length >= 16) return;
    state.algae.push({
      x: 70 + Math.random() * (W - 140),
      y: 70 + Math.random() * (H - 150),
      r: 14 + Math.random() * 14,
      alpha: 0.78
    });
  }

  function spawnBurst(x, y, symbol, color, count = 5) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      state.particles.push({
        x, y,
        vx: Math.cos(ang) * (25 + Math.random() * 35),
        vy: -25 - Math.random() * 40,
        life: 1.0,
        symbol,
        color
      });
    }
  }

  function seedInitialState() {
    state.score = 0;
    state.level = 1;
    state.pearls = 60;
    state.hunger = 88;
    state.cleanliness = 95;
    state.joy = 82;
    state.neglectTimer = 0;
    state.ended = false;
    state.freeSwim = false;
    state.decor = { bubbler: false, castle: false, coral: false };
    state.fish = [createFish('clown', 260, 220), createFish('angel', 560, 270)];
    state.pellets = [];
    state.algae = [{ x: 180, y: 180, r: 16, alpha: 0.65 }, { x: 680, y: 310, r: 18, alpha: 0.65 }];
    state.bubbles = Array.from({ length: 14 }, () => ({
      x: 50 + Math.random() * (W - 100),
      y: 80 + Math.random() * (H - 120),
      r: 4 + Math.random() * 7,
      speed: 24 + Math.random() * 28,
      toy: false
    }));
    state.particles = [];
  }

  function loadSavedOrSeed() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved && Array.isArray(saved.fishSpecies) && saved.fishSpecies.length > 0) {
          seedInitialState();
          state.score = Number(saved.score) || 0;
          state.pearls = Number(saved.pearls) >= 0 ? Number(saved.pearls) : 60;
          state.theme = THEMES[saved.theme] ? saved.theme : 'day';
          state.decor = { ...state.decor, ...(saved.decor || {}) };
          state.fish = saved.fishSpecies.slice(0, 8).map(id => createFish(id));
          updateThemeButtons();
          recomputeLevel();
          return;
        }
      }
    } catch {
      // ignore corrupted save
    }
    seedInitialState();
  }

  function saveState() {
    if (state.score > state.bestScore) {
      state.bestScore = Math.floor(state.score);
      localStorage.setItem(BEST_KEY, String(state.bestScore));
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        score: Math.floor(state.score),
        pearls: Math.floor(state.pearls),
        theme: state.theme,
        decor: state.decor,
        fishSpecies: state.fish.map(f => f.speciesId)
      }));
    } catch {
      // ignore storage quota errors
    }
  }

  function uniqueSpeciesCount() {
    return new Set(state.fish.map(f => f.speciesId)).size;
  }

  function recomputeLevel() {
    const thresholds = [0, 200, 450, 750, WIN_SCORE];
    let lvl = 1;
    for (let i = 1; i < thresholds.length; i++) {
      if (state.score >= thresholds[i]) lvl = i + 1;
    }
    const prev = state.level;
    state.level = Math.min(5, lvl);
    if (state.level > prev && state.started) {
      playTone(523.25, 0.12, 'triangle', 0.09, 783.99);
      showToast(`Tank Rank Up! Level ${state.level}`);
    }
  }

  function renderShop() {
    els.shopList.innerHTML = '';

    SPECIES_CATALOG.slice(1).forEach(spec => {
      const ownedCount = state.fish.filter(f => f.speciesId === spec.id).length;
      const item = document.createElement('div');
      item.className = 'shop-item';
      const canBuy = state.pearls >= Math.max(25, spec.cost) && state.fish.length < 8;
      const price = Math.max(25, spec.cost);
      item.innerHTML = `
        <div class="shop-info">
          <span class="shop-emoji">${spec.emoji}</span>
          <div>
            <span class="shop-name">${spec.name} ${ownedCount ? `(${ownedCount})` : ''}</span>
            <span class="shop-desc">${spec.desc}</span>
          </div>
        </div>
        <button type="button" class="shop-btn" ${canBuy ? '' : 'disabled'}>${state.fish.length >= 8 ? 'Tank Full' : `${price} 🫧`}</button>
      `;
      item.querySelector('button').addEventListener('click', () => {
        if (state.pearls < price || state.fish.length >= 8) return;
        state.pearls -= price;
        state.fish.push(createFish(spec.id));
        addScore(65);
        playTone(620, 0.12, 'sine', 0.09, 880);
        showToast(`Adopted ${spec.name}!`);
        saveState();
        updateHud();
        renderShop();
      });
      els.shopList.appendChild(item);
    });

    DECOR_CATALOG.forEach(dec => {
      const owned = Boolean(state.decor[dec.id]);
      const item = document.createElement('div');
      item.className = 'shop-item';
      item.innerHTML = `
        <div class="shop-info">
          <span class="shop-emoji">${dec.emoji}</span>
          <div>
            <span class="shop-name">${dec.name}</span>
            <span class="shop-desc">${dec.desc}</span>
          </div>
        </div>
        <button type="button" class="shop-btn" ${owned || state.pearls < dec.cost ? 'disabled' : ''}>${owned ? 'Placed ✓' : `${dec.cost} 🫧`}</button>
      `;
      item.querySelector('button').addEventListener('click', () => {
        if (owned || state.pearls < dec.cost) return;
        state.pearls -= dec.cost;
        state.decor[dec.id] = true;
        addScore(80);
        playTone(440, 0.15, 'triangle', 0.09, 660);
        showToast(`Placed ${dec.name}!`);
        saveState();
        updateHud();
        renderShop();
      });
      els.shopList.appendChild(item);
    });
  }

  function addScore(pts) {
    state.score += pts;
    recomputeLevel();
    if (state.score > state.bestScore) {
      state.bestScore = Math.floor(state.score);
      localStorage.setItem(BEST_KEY, String(state.bestScore));
    }
    if (!state.ended && !state.freeSwim && state.score >= WIN_SCORE && uniqueSpeciesCount() >= 4) {
      triggerEndState(true);
    }
  }

  function triggerEndState(won) {
    state.ended = true;
    state.paused = true;
    els.pauseOverlay.hidden = true;
    els.endOverlay.hidden = false;
    if (won) {
      els.endBadge.textContent = 'Sanctuary Win!';
      els.endTitle.textContent = 'Master Aquarist Trophy';
      els.endBody.textContent = 'Your pastel ocean sanctuary is sparkling, well-fed, and home to diverse sea friends!';
      els.btnEndPrimary.hidden = false;
      playTone(523.25, 0.25, 'triangle', 0.1, 1046.5);
    } else {
      els.endBadge.textContent = 'Game Over';
      els.endTitle.textContent = 'Algae Bloom Alert!';
      els.endBody.textContent = 'The glass turned cloudy and the fish got too hungry. Reset the tank to care for a fresh sanctuary!';
      els.btnEndPrimary.hidden = true;
      playTone(300, 0.25, 'sawtooth', 0.07, 140);
    }
    els.endStats.innerHTML = `
      <span class="end-stat-chip">Score: ${Math.floor(state.score)}</span>
      <span class="end-stat-chip">Best: ${state.bestScore}</span>
      <span class="end-stat-chip">Species: ${uniqueSpeciesCount()}</span>
      <span class="end-stat-chip">Pearls: ${Math.floor(state.pearls)}</span>
    `;
    saveState();
    updateHud();
  }

  function updateHud() {
    els.hudLevel.textContent = `Lv ${state.level} / 5`;
    els.hudScore.textContent = String(Math.floor(state.score));
    els.hudBest.textContent = String(state.bestScore);
    els.hudPearls.textContent = `${Math.floor(state.pearls)} 🫧`;
    els.hudFishCount.textContent = `${state.fish.length} / 8`;

    const h = Math.round(state.hunger);
    const c = Math.round(state.cleanliness);
    const j = Math.round(state.joy);
    els.valHunger.textContent = `${h}%`;
    els.valClean.textContent = `${c}%`;
    els.valJoy.textContent = `${j}%`;
    els.barHunger.style.width = `${h}%`;
    els.barClean.style.width = `${c}%`;
    els.barJoy.style.width = `${j}%`;

    const spCount = uniqueSpeciesCount();
    els.missionText.textContent = state.freeSwim
      ? 'Free Swim Mode — Relax & collect all 6 species!'
      : `Win Goal: ${Math.floor(state.score)}/${WIN_SCORE} pts · ${spCount}/4 unique species`;

    els.btnStartPause.textContent = !state.started ? 'Start' : state.paused ? 'Resume' : 'Pause';
    els.btnStartPause.setAttribute('aria-pressed', String(state.started && !state.paused));
  }

  function updateToolButtons() {
    els.toolButtons.forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.tool === state.tool);
    });
  }

  function updateThemeButtons() {
    els.themeButtons.forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.theme === state.theme);
    });
  }

  function canvasCoords(evt) {
    const rect = els.canvas.getBoundingClientRect();
    return {
      x: ((evt.clientX - rect.left) / rect.width) * W,
      y: ((evt.clientY - rect.top) / rect.height) * H
    };
  }

  function dropFood(x, y) {
    for (let i = 0; i < 3; i++) {
      state.pellets.push({
        x: Math.max(30, Math.min(W - 30, x + (Math.random() - 0.5) * 32)),
        y: Math.max(20, Math.min(H - 90, y + (Math.random() - 0.5) * 14)),
        vy: 34 + Math.random() * 14,
        r: 5.5
      });
    }
    playTone(580, 0.06, 'sine', 0.06, 720);
  }

  function scrubAt(x, y) {
    let cleaned = 0;
    state.algae = state.algae.filter(spot => {
      const dist = Math.hypot(spot.x - x, spot.y - y);
      if (dist < spot.r + 34) {
        cleaned++;
        spawnBurst(spot.x, spot.y, '✨', '#fff7ae', 4);
        return false;
      }
      return true;
    });
    if (cleaned > 0) {
      state.cleanliness = Math.min(100, state.cleanliness + cleaned * 10);
      state.pearls += cleaned * 5;
      addScore(cleaned * 22);
      playTone(760, 0.08, 'triangle', 0.07, 940);
      renderShop();
    }
  }

  function dropToyBubbles(x, y) {
    for (let i = 0; i < 5; i++) {
      state.bubbles.push({
        x: x + (Math.random() - 0.5) * 34,
        y: y + (Math.random() - 0.5) * 20,
        r: 8 + Math.random() * 7,
        speed: 48 + Math.random() * 24,
        toy: true
      });
    }
    state.joy = Math.min(100, state.joy + 6);
    state.pearls += 2;
    addScore(12);
    playTone(460, 0.1, 'sine', 0.07, 820);
    renderShop();
  }

  function petFishAt(x, y) {
    const hit = state.fish.find(f => Math.hypot(f.x - x, f.y - y) < f.size + 22);
    if (!hit) return false;
    hit.excitedTimer = 1.4;
    state.joy = Math.min(100, state.joy + 8);
    state.pearls += 4;
    addScore(20);
    spawnBurst(hit.x, hit.y - 16, '💖', '#ff6fa5', 5);
    playTone(680, 0.09, 'sine', 0.08, 920);
    renderShop();
    return true;
  }

  function handleCanvasAction(x, y, isDrag = false) {
    if (!state.started || state.paused || state.ended) return;
    if (state.tool === 'clean') {
      scrubAt(x, y);
    } else if (!isDrag) {
      if (state.tool === 'feed') dropFood(x, y);
      else if (state.tool === 'play') dropToyBubbles(x, y);
      else if (state.tool === 'pet') {
        if (!petFishAt(x, y)) showToast('Tap right on a fish to pet!');
      }
    }
    updateHud();
  }

  function updateSimulation(dt) {
    const decayRate = state.decor.coral ? 0.52 : 0.85;
    state.hunger = Math.max(0, state.hunger - dt * 1.15);
    state.cleanliness = Math.max(0, state.cleanliness - dt * decayRate);
    state.joy = Math.max(0, state.joy - dt * (state.decor.bubbler ? 0.35 : 0.72));

    if (state.cleanliness < 80 && Math.random() < dt * 0.42) {
      spawnAlgaeSpot();
    }
    if (state.decor.bubbler && Math.random() < dt * 3.5) {
      state.bubbles.push({ x: 76, y: H - 82, r: 4 + Math.random() * 6, speed: 55, toy: false });
    } else if (Math.random() < dt * 1.2) {
      state.bubbles.push({ x: 50 + Math.random() * (W - 100), y: H - 40, r: 3 + Math.random() * 5, speed: 30 + Math.random() * 22, toy: false });
    }

    // Update pellets
    state.pellets = state.pellets.filter(p => {
      p.y += p.vy * dt;
      return p.y < H - 42;
    });

    // Update bubbles
    state.bubbles = state.bubbles.filter(b => {
      b.y -= b.speed * dt;
      b.x += Math.sin(b.y * 0.05) * 14 * dt;
      return b.y > -20;
    });

    // Update particles
    state.particles = state.particles.filter(pt => {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt * 1.1;
      return pt.life > 0;
    });

    // Update fish AI
    state.fish.forEach(f => {
      f.phase += dt * 5;
      f.blinkTimer -= dt;
      if (f.blinkTimer < -0.14) f.blinkTimer = 2.4 + Math.random() * 3.8;
      if (f.excitedTimer > 0) f.excitedTimer -= dt;

      let target = null;
      if (state.pellets.length > 0) {
        let bestDist = Infinity;
        state.pellets.forEach(p => {
          const d = Math.hypot(p.x - f.x, p.y - f.y);
          if (d < bestDist) {
            bestDist = d;
            target = p;
          }
        });
      }

      if (target) {
        const dx = target.x - f.x;
        const dy = target.y - f.y;
        const dist = Math.hypot(dx, dy) || 1;
        f.vx += ((dx / dist) * f.speed * 1.5 - f.vx) * Math.min(1, dt * 4.5);
        f.vy += ((dy / dist) * f.speed * 1.5 - f.vy) * Math.min(1, dt * 4.5);
        if (dist < f.size + 6) {
          const idx = state.pellets.indexOf(target);
          if (idx !== -1) state.pellets.splice(idx, 1);
          const bonusPearl = state.decor.castle ? 8 : 5;
          state.hunger = Math.min(100, state.hunger + 12);
          state.joy = Math.min(100, state.joy + 4);
          state.pearls += bonusPearl;
          f.excitedTimer = 0.8;
          addScore(25);
          spawnBurst(f.x, f.y - 12, '🫧', '#ffffff', 4);
          playTone(740, 0.08, 'sine', 0.06, 980);
          renderShop();
        }
      } else {
        if (Math.hypot(f.targetX - f.x, f.targetY - f.y) < 30 || Math.random() < dt * 0.25) {
          f.targetX = 80 + Math.random() * (W - 160);
          f.targetY = 75 + Math.random() * (H - 165);
        }
        const dx = f.targetX - f.x;
        const dy = f.targetY - f.y;
        const dist = Math.hypot(dx, dy) || 1;
        f.vx += ((dx / dist) * f.speed - f.vx) * Math.min(1, dt * 1.8);
        f.vy += ((dy / dist) * f.speed * 0.7 - f.vy) * Math.min(1, dt * 1.8);
      }

      f.x += f.vx * dt;
      f.y += f.vy * dt + Math.sin(f.phase * 0.7) * 8 * dt;
      if (f.x < 48) { f.x = 48; f.vx = Math.abs(f.vx); }
      if (f.x > W - 48) { f.x = W - 48; f.vx = -Math.abs(f.vx); }
      if (f.y < 52) { f.y = 52; f.vy = Math.abs(f.vy); }
      if (f.y > H - 72) { f.y = H - 72; f.vy = -Math.abs(f.vy); }
    });

    if (state.hunger < 12 && state.cleanliness < 18) {
      state.neglectTimer += dt;
      if (state.neglectTimer >= 8 && !state.freeSwim) {
        triggerEndState(false);
      }
    } else {
      state.neglectTimer = 0;
    }
  }

  function drawTank(nowSec) {
    const pal = THEMES[state.theme] || THEMES.day;
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, pal.top);
    grad.addColorStop(0.55, pal.mid);
    grad.addColorStop(1, pal.bottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Light rays
    ctx.save();
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = pal.ray;
      ctx.beginPath();
      const x0 = 110 + i * 210 + Math.sin(nowSec * 0.4 + i) * 16;
      ctx.moveTo(x0, 0);
      ctx.lineTo(x0 + 70, 0);
      ctx.lineTo(x0 + 165, H - 40);
      ctx.lineTo(x0 + 40, H - 40);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Seaweeds
    state.seaweeds.forEach(sw => {
      ctx.save();
      ctx.strokeStyle = sw.hue;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sw.x, H - 34);
      const sway = Math.sin(nowSec * 1.8 + sw.phase) * 14;
      ctx.quadraticCurveTo(sw.x + sway, H - 34 - sw.height * 0.5, sw.x - sway * 0.6, H - 34 - sw.height);
      ctx.stroke();
      ctx.restore();
    });

    // Optional Decor
    if (state.decor.castle) {
      ctx.save();
      ctx.fillStyle = '#f8c8dc';
      ctx.fillRect(W - 185, H - 140, 82, 92);
      ctx.fillStyle = '#b8a9ff';
      ctx.beginPath();
      ctx.moveTo(W - 190, H - 140);
      ctx.lineTo(W - 144, H - 178);
      ctx.lineTo(W - 98, H - 140);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5e4c7c';
      ctx.beginPath();
      ctx.arc(W - 144, H - 48, 16, Math.PI, 0);
      ctx.fill();
      ctx.restore();
    }
    if (state.decor.bubbler) {
      ctx.save();
      ctx.fillStyle = '#d8f3ff';
      ctx.beginPath();
      ctx.arc(76, H - 54, 18, Math.PI, 0);
      ctx.fill();
      ctx.restore();
    }
    if (state.decor.coral) {
      ctx.save();
      ctx.strokeStyle = '#ff7eb6';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      [[420, H - 46, 398, H - 96], [420, H - 46, 444, H - 102], [420, H - 46, 420, H - 112]].forEach(([x1, y1, x2, y2]) => {
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      });
      ctx.restore();
    }

    // Pastel sand bed
    ctx.fillStyle = pal.sand;
    ctx.beginPath();
    ctx.moveTo(0, H - 48);
    ctx.quadraticCurveTo(W * 0.3, H - 64, W * 0.65, H - 44);
    ctx.quadraticCurveTo(W * 0.85, H - 36, W, H - 52);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    // Food pellets
    state.pellets.forEach(p => {
      ctx.fillStyle = '#ff8c42';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff3e0';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });

    // Fish
    state.fish.forEach(f => {
      ctx.save();
      ctx.translate(f.x, f.y);
      const facing = f.vx >= 0 ? 1 : -1;
      ctx.scale(facing, 1);

      if (pal.glow) {
        ctx.shadowColor = f.fin;
        ctx.shadowBlur = 16;
      }

      const wag = Math.sin(f.phase * 2.1) * 5;
      ctx.fillStyle = f.fin;
      ctx.beginPath();
      ctx.moveTo(-f.size * 0.78, 0);
      ctx.lineTo(-f.size * 1.35, -f.size * 0.55 + wag);
      ctx.lineTo(-f.size * 1.35, f.size * 0.55 + wag);
      ctx.closePath();
      ctx.fill();

      // Body
      ctx.fillStyle = f.body;
      ctx.beginPath();
      ctx.ellipse(0, 0, f.size, f.size * 0.66, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cute stripe
      ctx.fillStyle = f.stripe;
      ctx.beginPath();
      ctx.ellipse(-f.size * 0.16, 0, f.size * 0.2, f.size * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cheek blush
      ctx.fillStyle = 'rgba(255, 110, 155, 0.55)';
      ctx.beginPath();
      ctx.arc(f.size * 0.34, f.size * 0.18, f.size * 0.16, 0, Math.PI * 2);
      ctx.fill();

      // Eye
      ctx.fillStyle = '#1b263b';
      if (f.blinkTimer < 0) {
        ctx.fillRect(f.size * 0.36, -f.size * 0.12, f.size * 0.22, 2.5);
      } else {
        ctx.beginPath();
        ctx.arc(f.size * 0.45, -f.size * 0.1, f.size * 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(f.size * 0.49, -f.size * 0.14, f.size * 0.06, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    // Algae spots
    state.algae.forEach(a => {
      ctx.fillStyle = `rgba(92, 198, 128, ${a.alpha * 0.58})`;
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(a.x + a.r * 0.55, a.y - a.r * 0.35, a.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    });

    // Bubbles
    state.bubbles.forEach(b => {
      ctx.save();
      ctx.strokeStyle = b.toy ? '#ffd9f0' : 'rgba(255,255,255,0.82)';
      ctx.fillStyle = b.toy ? 'rgba(255,190,235,0.28)' : 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });

    // Particles
    ctx.save();
    ctx.font = '18px sans-serif';
    ctx.textAlign = 'center';
    state.particles.forEach(pt => {
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.fillText(pt.symbol, pt.x, pt.y);
    });
    ctx.restore();
  }

  function frame(ts) {
    if (!lastTime) lastTime = ts;
    const dt = Math.min(0.05, (ts - lastTime) / 1000);
    lastTime = ts;

    if (state.started && !state.paused && !state.ended) {
      updateSimulation(dt);
      if (Math.floor(ts / 1000) !== Math.floor((ts - dt * 1000) / 1000)) {
        saveState();
      }
      updateHud();
    }
    drawTank(ts / 1000);
    rafId = requestAnimationFrame(frame);
  }

  function startGame() {
    state.started = true;
    state.paused = false;
    state.ended = false;
    els.startOverlay.hidden = true;
    els.pauseOverlay.hidden = true;
    els.endOverlay.hidden = true;
    playTone(520, 0.1, 'sine', 0.08, 760);
    updateHud();
    renderShop();
  }

  function togglePause() {
    if (!state.started) {
      startGame();
      return;
    }
    if (state.ended) return;
    state.paused = !state.paused;
    els.pauseOverlay.hidden = !state.paused;
    updateHud();
  }

  function restartGame() {
    seedInitialState();
    state.started = true;
    state.paused = false;
    els.startOverlay.hidden = true;
    els.pauseOverlay.hidden = true;
    els.endOverlay.hidden = true;
    saveState();
    updateHud();
    renderShop();
    showToast('Fresh tank ready!');
  }

  // Event bindings
  els.btnOverlayStart.addEventListener('click', startGame);
  els.btnStartPause.addEventListener('click', togglePause);
  els.btnResume.addEventListener('click', togglePause);
  els.btnRestart.addEventListener('click', restartGame);
  els.btnPauseRestart.addEventListener('click', restartGame);
  els.btnEndRestart.addEventListener('click', restartGame);
  els.btnEndPrimary.addEventListener('click', () => {
    state.freeSwim = true;
    state.ended = false;
    state.paused = false;
    els.endOverlay.hidden = true;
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
    els.pauseOverlay.hidden = true;
  });

  els.toolButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      state.tool = btn.dataset.tool;
      updateToolButtons();
    });
  });

  els.themeButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      state.theme = btn.dataset.theme;
      updateThemeButtons();
      saveState();
    });
  });

  els.btnQuickFeed.addEventListener('click', () => {
    if (!state.started) startGame();
    dropFood(180 + Math.random() * (W - 360), 70);
    updateHud();
  });

  els.btnQuickClean.addEventListener('click', () => {
    if (!state.started) startGame();
    if (state.algae.length > 0) {
      const spot = state.algae[0];
      scrubAt(spot.x, spot.y);
    } else {
      state.cleanliness = Math.min(100, state.cleanliness + 4);
      showToast('Glass is already gleaming!');
    }
    updateHud();
  });

  els.btnQuickBubble.addEventListener('click', () => {
    if (!state.started) startGame();
    dropToyBubbles(160 + Math.random() * (W - 320), H - 140);
    updateHud();
  });

  els.canvas.addEventListener('pointerdown', evt => {
    state.pointerDown = true;
    const { x, y } = canvasCoords(evt);
    handleCanvasAction(x, y, false);
  });
  els.canvas.addEventListener('pointermove', evt => {
    if (!state.pointerDown) return;
    const { x, y } = canvasCoords(evt);
    handleCanvasAction(x, y, true);
  });
  window.addEventListener('pointerup', () => {
    state.pointerDown = false;
  });

  window.addEventListener('keydown', evt => {
    if (evt.target.tagName === 'INPUT' || evt.target.tagName === 'TEXTAREA') return;
    const k = evt.key.toLowerCase();
    if (k === ' ') {
      evt.preventDefault();
      togglePause();
    } else if (k === 'f') {
      state.tool = 'feed';
      updateToolButtons();
      if (state.started && !state.paused) dropFood(180 + Math.random() * (W - 360), 75);
    } else if (k === 'c') {
      state.tool = 'clean';
      updateToolButtons();
      if (state.started && !state.paused && state.algae.length > 0) {
        scrubAt(state.algae[0].x, state.algae[0].y);
      }
    } else if (k === 't') {
      state.tool = 'play';
      updateToolButtons();
      if (state.started && !state.paused) dropToyBubbles(W * 0.5, H * 0.65);
    } else if (k === 'p') {
      state.tool = 'pet';
      updateToolButtons();
    } else if (k === 'm') {
      els.btnMute.click();
    } else if (k === '1') {
      state.theme = 'day'; updateThemeButtons();
    } else if (k === '2') {
      state.theme = 'sunset'; updateThemeButtons();
    } else if (k === '3') {
      state.theme = 'night'; updateThemeButtons();
    }
    updateHud();
  });

  loadSavedOrSeed();
  updateHud();
  renderShop();
  rafId = requestAnimationFrame(frame);

  window.addEventListener('beforeunload', () => {
    cancelAnimationFrame(rafId);
  });
})();
