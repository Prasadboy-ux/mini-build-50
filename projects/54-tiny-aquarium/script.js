/* Tiny Aquarium — Real-Time WebGL2 3D Coral Reef Sanctuary (Vanilla ES6+)
 * Renders 3D perspective aquarium, animated caustic sand mesh, 3D lit swimming fish meshes,
 * 3D bubbles & coral decor via Vol6WebGL while preserving Pearl economy & localStorage saves.
 * Created & Developed by P. Prasad — "Designed, Built & Developed with passion by P. Prasad."
 */
(() => {
  'use strict';

  const STORAGE_KEY = 'mb50_tiny_aquarium_v1';
  const BEST_KEY = 'mb50_tiny_aquarium_best_v1';
  const W = 880;
  const H = 540;
  const WIN_SCORE = 1200;

  function hexRgb(hex) {
    const n = parseInt(hex.replace('#', ''), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  const SPECIES_CATALOG = [
    { id: 'clown', name: 'Sunny Clowny', emoji: '🐠', cost: 0, body: '#ff7f50', fin: '#ffd166', size: 0.42, speed: 78, desc: 'Playful 3D reef fish' },
    { id: 'angel', name: 'Sapphire Angel', emoji: '🐡', cost: 0, body: '#38bdf8', fin: '#f472b6', size: 0.46, speed: 66, desc: 'Ribbon fin swimmer' },
    { id: 'axolotl', name: 'Coral Axolotl', emoji: '🩷', cost: 35, body: '#fb7185', fin: '#fecdd3', size: 0.50, speed: 60, desc: 'Loves bubble rings' },
    { id: 'seahorse', name: 'Violet Seahorse', emoji: '🌸', cost: 55, body: '#a78bfa', fin: '#f9a8d4', size: 0.40, speed: 54, desc: 'Gentle kelp dancer' },
    { id: 'jelly', name: 'Lumen Jelly', emoji: '🪼', cost: 80, body: '#2dd4bf', fin: '#a5f3fc', size: 0.48, speed: 48, desc: 'Bioluminescent drifter' },
    { id: 'koi', name: 'Royal Gold Koi', emoji: '🎏', cost: 110, body: '#fbbf24', fin: '#f97316', size: 0.52, speed: 84, desc: 'Brings pearl luck' }
  ];

  const DECOR_CATALOG = [
    { id: 'bubbler', name: 'Pearl Bubbler', emoji: '🫧', cost: 40, desc: '+Joy recovery & 3D stream' },
    { id: 'castle', name: 'Stone Keep', emoji: '🏰', cost: 65, desc: 'Bonus pearl every feed' },
    { id: 'coral', name: 'Prism Coral', emoji: '🪸', cost: 85, desc: 'Slows algae buildup' }
  ];

  const THEMES = {
    day: { clear: [0.06, 0.25, 0.40, 1], fog: [0.07, 0.28, 0.44], sand: [0.76, 0.65, 0.48], caustic: 0.48, light: [0.35, 0.9, 0.5] },
    sunset: { clear: [0.16, 0.12, 0.28, 1], fog: [0.22, 0.14, 0.30], sand: [0.68, 0.50, 0.44], caustic: 0.34, light: [-0.45, 0.75, 0.4] },
    night: { clear: [0.03, 0.06, 0.14, 1], fog: [0.03, 0.06, 0.14], sand: [0.22, 0.28, 0.40], caustic: 0.26, light: [0.1, 0.95, 0.3] }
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

  let studio = null;
  let gl = null;
  let prog = null;
  let meshes = null;
  let uLoc = null;

  function initWebGL() {
    const G = window.Vol6WebGL;
    if (!G) return false;
    gl = els.canvas.getContext('webgl2', { antialias: true, alpha: false });
    if (!gl) return false;
    prog = G.createProgram(gl, G.STANDARD_VS, G.STANDARD_FS);
    meshes = {
      sphere: G.buildSphereMesh(gl, 16, 22),
      quad: G.buildQuadMesh(gl),
      box: G.buildBoxMesh(gl),
      fin: G.buildGemMesh(gl, 4)
    };
    uLoc = {
      uProj: gl.getUniformLocation(prog, 'uProj'),
      uView: gl.getUniformLocation(prog, 'uView'),
      uModel: gl.getUniformLocation(prog, 'uModel'),
      uCamPos: gl.getUniformLocation(prog, 'uCamPos'),
      uColor: gl.getUniformLocation(prog, 'uColor'),
      uAccent: gl.getUniformLocation(prog, 'uAccent'),
      uLightDir: gl.getUniformLocation(prog, 'uLightDir'),
      uFogColor: gl.getUniformLocation(prog, 'uFogColor'),
      uSpecular: gl.getUniformLocation(prog, 'uSpecular'),
      uFresnel: gl.getUniformLocation(prog, 'uFresnel'),
      uEmissive: gl.getUniformLocation(prog, 'uEmissive'),
      uCaustic: gl.getUniformLocation(prog, 'uCaustic'),
      uTime: gl.getUniformLocation(prog, 'uTime'),
      uAlpha: gl.getUniformLocation(prog, 'uAlpha')
    };
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    return true;
  }

  let audioCtx = null;
  let rafId = null;
  let lastTime = 0;
  let toastTimer = null;

  const state = {
    started: false, paused: false, ended: false, freeSwim: false, muted: false,
    tool: 'feed', theme: 'day', score: 0,
    bestScore: Number(localStorage.getItem(BEST_KEY) || 0),
    level: 1, pearls: 60, hunger: 88, cleanliness: 95, joy: 82, neglectTimer: 0,
    decor: { bubbler: false, castle: false, coral: false },
    fish: [], pellets: [], algae: [], bubbles: [],
    seaweeds: Array.from({ length: 10 }, (_, i) => ({
      x: 70 + i * 84, z: -2.2 - (i % 3) * 1.1, height: 1.4 + (i % 3) * 0.55, phase: i * 0.85,
      color: i % 2 === 0 ? [0.16, 0.72, 0.54] : [0.22, 0.65, 0.74]
    })),
    pointerDown: false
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

  function playTone(freq, dur = 0.09, type = 'sine', vol = 0.07, slideTo = null) {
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
    osc.connect(gain); gain.connect(ac.destination);
    osc.start(now); osc.stop(now + dur);
  }

  function showToast(msg) {
    els.stageToast.textContent = msg;
    els.stageToast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { els.stageToast.hidden = true; }, 1800);
  }

  function createFish(speciesId, x, y) {
    const spec = SPECIES_CATALOG.find(s => s.id === speciesId) || SPECIES_CATALOG[0];
    return {
      id: `${spec.id}_${Math.random().toString(36).slice(2, 7)}`,
      speciesId: spec.id, name: spec.name,
      bodyRgb: hexRgb(spec.body), finRgb: hexRgb(spec.fin),
      size: spec.size, speed: spec.speed,
      x: x ?? 150 + Math.random() * (W - 300),
      y: y ?? 110 + Math.random() * (H - 220),
      z: (Math.random() - 0.5) * 2.8,
      vx: (Math.random() > 0.5 ? 1 : -1) * spec.speed * 0.7,
      vy: (Math.random() - 0.5) * 24,
      targetX: 160 + Math.random() * (W - 320),
      targetY: 100 + Math.random() * (H - 200),
      phase: Math.random() * Math.PI * 2,
      excitedTimer: 0
    };
  }

  function spawnAlgaeSpot() {
    if (state.algae.length >= 16) return;
    state.algae.push({ x: 80 + Math.random() * (W - 160), y: 80 + Math.random() * (H - 160), r: 16 + Math.random() * 14 });
  }

  function seedInitialState() {
    state.score = 0; state.level = 1; state.pearls = 60;
    state.hunger = 88; state.cleanliness = 95; state.joy = 82; state.neglectTimer = 0;
    state.ended = false; state.freeSwim = false;
    state.decor = { bubbler: false, castle: false, coral: false };
    state.fish = [createFish('clown', 260, 220), createFish('angel', 560, 270)];
    state.pellets = [];
    state.algae = [{ x: 180, y: 180, r: 18 }, { x: 680, y: 310, r: 18 }];
    state.bubbles = Array.from({ length: 16 }, () => ({
      x: 50 + Math.random() * (W - 100), y: 60 + Math.random() * (H - 100),
      z: (Math.random() - 0.5) * 3.0, r: 0.08 + Math.random() * 0.1, speed: 24 + Math.random() * 28, toy: false
    }));
  }

  function loadSavedOrSeed() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (raw && Array.isArray(raw.fishSpecies) && raw.fishSpecies.length > 0) {
        seedInitialState();
        state.score = Number(raw.score) || 0;
        state.pearls = Number(raw.pearls) >= 0 ? Number(raw.pearls) : 60;
        state.theme = THEMES[raw.theme] ? raw.theme : 'day';
        state.decor = { ...state.decor, ...(raw.decor || {}) };
        state.fish = raw.fishSpecies.slice(0, 8).map(id => createFish(id));
        updateThemeButtons();
        recomputeLevel();
        return;
      }
    } catch { /* ignore */ }
    seedInitialState();
  }

  function saveState() {
    if (state.score > state.bestScore) {
      state.bestScore = Math.floor(state.score);
      localStorage.setItem(BEST_KEY, String(state.bestScore));
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        score: Math.floor(state.score), pearls: Math.floor(state.pearls),
        theme: state.theme, decor: state.decor, fishSpecies: state.fish.map(f => f.speciesId)
      }));
    } catch { /* ignore */ }
  }

  function uniqueSpeciesCount() { return new Set(state.fish.map(f => f.speciesId)).size; }

  function recomputeLevel() {
    const thresholds = [0, 200, 450, 750, WIN_SCORE];
    let lvl = 1;
    for (let i = 1; i < thresholds.length; i++) if (state.score >= thresholds[i]) lvl = i + 1;
    const prev = state.level;
    state.level = Math.min(5, lvl);
    if (state.level > prev && state.started) {
      playTone(523.25, 0.12, 'triangle', 0.09, 783.99);
      showToast(`Tank Rank Up! Level ${state.level}`);
      if (studio) studio.burstConfetti();
    }
  }

  function renderShop() {
    els.shopList.innerHTML = '';
    SPECIES_CATALOG.slice(1).forEach(spec => {
      const ownedCount = state.fish.filter(f => f.speciesId === spec.id).length;
      const item = document.createElement('div');
      item.className = 'shop-item';
      const price = Math.max(25, spec.cost);
      const canBuy = state.pearls >= price && state.fish.length < 8;
      item.innerHTML = `
        <div class="shop-info"><span class="shop-emoji">${spec.emoji}</span>
          <div><span class="shop-name">${spec.name} ${ownedCount ? `(${ownedCount})` : ''}</span><span class="shop-desc">${spec.desc}</span></div>
        </div>
        <button type="button" class="shop-btn" ${canBuy ? '' : 'disabled'}>${state.fish.length >= 8 ? 'Full' : `${price} 🫧`}</button>`;
      item.querySelector('button').addEventListener('click', () => {
        if (state.pearls < price || state.fish.length >= 8) return;
        state.pearls -= price; state.fish.push(createFish(spec.id));
        addScore(65); playTone(620, 0.12, 'sine', 0.08, 880);
        showToast(`Adopted ${spec.name}!`); saveState(); updateHud(); renderShop();
      });
      els.shopList.appendChild(item);
    });

    DECOR_CATALOG.forEach(dec => {
      const owned = Boolean(state.decor[dec.id]);
      const item = document.createElement('div');
      item.className = 'shop-item';
      item.innerHTML = `
        <div class="shop-info"><span class="shop-emoji">${dec.emoji}</span>
          <div><span class="shop-name">${dec.name}</span><span class="shop-desc">${dec.desc}</span></div>
        </div>
        <button type="button" class="shop-btn" ${owned || state.pearls < dec.cost ? 'disabled' : ''}>${owned ? 'Placed ✓' : `${dec.cost} 🫧`}</button>`;
      item.querySelector('button').addEventListener('click', () => {
        if (owned || state.pearls < dec.cost) return;
        state.pearls -= dec.cost; state.decor[dec.id] = true;
        addScore(80); playTone(440, 0.15, 'triangle', 0.08, 660);
        showToast(`Placed ${dec.name}!`); saveState(); updateHud(); renderShop();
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
    state.ended = true; state.paused = true;
    els.pauseOverlay.hidden = true; els.endOverlay.hidden = false;
    if (won) {
      els.endBadge.textContent = '3D Sanctuary Clear!';
      els.endTitle.textContent = 'Master Aquarist Trophy';
      els.endBody.textContent = 'Your WebGL2 3D reef flourishes cleanly across all needs & species!';
      els.btnEndPrimary.hidden = false;
      playTone(523.25, 0.25, 'triangle', 0.1, 1046.5);
      if (studio) studio.burstConfetti();
    } else {
      els.endBadge.textContent = 'Game Over';
      els.endTitle.textContent = 'Algae Bloom Alert!';
      els.endBody.textContent = 'The glass turned murky while fish grew hungry. Reset to restore your 3D reef!';
      els.btnEndPrimary.hidden = true;
      playTone(300, 0.25, 'sawtooth', 0.07, 140);
    }
    els.endStats.innerHTML = `
      <span class="end-stat-chip">Score: ${Math.floor(state.score)}</span>
      <span class="end-stat-chip">Best: ${state.bestScore}</span>
      <span class="end-stat-chip">Species: ${uniqueSpeciesCount()}</span>
      <span class="end-stat-chip">Pearls: ${Math.floor(state.pearls)}</span>`;
    saveState(); updateHud();
  }

  function updateHud() {
    els.hudLevel.textContent = `Lv ${state.level}/5`;
    els.hudScore.textContent = String(Math.floor(state.score));
    els.hudBest.textContent = String(state.bestScore);
    els.hudPearls.textContent = `${Math.floor(state.pearls)} 🫧`;
    els.hudFishCount.textContent = `${state.fish.length} / 8`;

    const h = Math.round(state.hunger), c = Math.round(state.cleanliness), j = Math.round(state.joy);
    els.valHunger.textContent = `${h}%`; els.valClean.textContent = `${c}%`; els.valJoy.textContent = `${j}%`;
    els.barHunger.style.width = `${h}%`; els.barClean.style.width = `${c}%`; els.barJoy.style.width = `${j}%`;

    els.missionText.textContent = state.freeSwim
      ? 'Free Swim Mode — Collect all 6 3D species!'
      : `Win Goal: ${Math.floor(state.score)}/${WIN_SCORE} pts · ${uniqueSpeciesCount()}/4 species`;

    els.btnStartPause.textContent = !state.started ? 'Start' : state.paused ? 'Resume' : 'Pause';
    els.btnStartPause.setAttribute('aria-pressed', String(state.started && !state.paused));
  }

  function updateToolButtons() { els.toolButtons.forEach(b => b.classList.toggle('is-active', b.dataset.tool === state.tool)); }
  function updateThemeButtons() { els.themeButtons.forEach(b => b.classList.toggle('is-active', b.dataset.theme === state.theme)); }

  function canvasCoords(evt) {
    const rect = els.canvas.getBoundingClientRect();
    return { x: ((evt.clientX - rect.left) / rect.width) * W, y: ((evt.clientY - rect.top) / rect.height) * H };
  }

  function dropFood(x, y) {
    for (let i = 0; i < 3; i++) {
      state.pellets.push({
        x: Math.max(30, Math.min(W - 30, x + (Math.random() - 0.5) * 32)),
        y: Math.max(20, Math.min(H - 90, y + (Math.random() - 0.5) * 14)),
        z: (Math.random() - 0.5) * 1.4, vy: 34 + Math.random() * 14
      });
    }
    playTone(580, 0.06, 'sine', 0.06, 720);
  }

  function scrubAt(x, y) {
    let cleaned = 0;
    state.algae = state.algae.filter(spot => {
      if (Math.hypot(spot.x - x, spot.y - y) < spot.r + 36) { cleaned++; return false; }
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
    for (let i = 0; i < 6; i++) {
      state.bubbles.push({
        x: x + (Math.random() - 0.5) * 34, y: y + (Math.random() - 0.5) * 20,
        z: (Math.random() - 0.5) * 1.8, r: 0.14 + Math.random() * 0.1, speed: 48 + Math.random() * 24, toy: true
      });
    }
    state.joy = Math.min(100, state.joy + 6);
    state.pearls += 2;
    addScore(12);
    playTone(460, 0.1, 'sine', 0.07, 820);
    renderShop();
  }

  function petFishAt(x, y) {
    const hit = state.fish.find(f => Math.hypot(f.x - x, f.y - y) < 42);
    if (!hit) return false;
    hit.excitedTimer = 1.4;
    state.joy = Math.min(100, state.joy + 8);
    state.pearls += 4;
    addScore(20);
    playTone(680, 0.09, 'sine', 0.08, 920);
    renderShop();
    return true;
  }

  function handleCanvasAction(x, y, isDrag = false) {
    if (!state.started || state.paused || state.ended) return;
    if (state.tool === 'clean') scrubAt(x, y);
    else if (!isDrag) {
      if (state.tool === 'feed') dropFood(x, y);
      else if (state.tool === 'play') dropToyBubbles(x, y);
      else if (state.tool === 'pet' && !petFishAt(x, y)) showToast('Tap directly on a 3D fish to pet!');
    }
    updateHud();
  }

  function updateSimulation(dt) {
    const decayRate = state.decor.coral ? 0.52 : 0.85;
    state.hunger = Math.max(0, state.hunger - dt * 1.15);
    state.cleanliness = Math.max(0, state.cleanliness - dt * decayRate);
    state.joy = Math.max(0, state.joy - dt * (state.decor.bubbler ? 0.35 : 0.72));

    if (state.cleanliness < 80 && Math.random() < dt * 0.4) spawnAlgaeSpot();
    const bubbleSpawnProb = studio && studio.getQuality() === 'low' ? 0.6 : 1.5;
    if (state.decor.bubbler && Math.random() < dt * 3.2) {
      state.bubbles.push({ x: 110, y: H - 70, z: -1.4, r: 0.09 + Math.random() * 0.08, speed: 55, toy: false });
    } else if (Math.random() < dt * bubbleSpawnProb) {
      state.bubbles.push({ x: 50 + Math.random() * (W - 100), y: H - 40, z: (Math.random() - 0.5) * 3, r: 0.07 + Math.random() * 0.07, speed: 32 + Math.random() * 20, toy: false });
    }

    state.pellets = state.pellets.filter(p => { p.y += p.vy * dt; return p.y < H - 42; });
    state.bubbles = state.bubbles.filter(b => { b.y -= b.speed * dt; b.x += Math.sin(b.y * 0.05) * 14 * dt; return b.y > -20; });

    state.fish.forEach(f => {
      f.phase += dt * 5;
      if (f.excitedTimer > 0) f.excitedTimer -= dt;
      let target = null;
      if (state.pellets.length > 0) {
        let bestD = Infinity;
        state.pellets.forEach(p => {
          const d = Math.hypot(p.x - f.x, p.y - f.y);
          if (d < bestD) { bestD = d; target = p; }
        });
      }
      if (target) {
        const dx = target.x - f.x, dy = target.y - f.y, dist = Math.hypot(dx, dy) || 1;
        f.vx += ((dx / dist) * f.speed * 1.5 - f.vx) * Math.min(1, dt * 4.5);
        f.vy += ((dy / dist) * f.speed * 1.5 - f.vy) * Math.min(1, dt * 4.5);
        if (dist < 28) {
          const idx = state.pellets.indexOf(target);
          if (idx !== -1) state.pellets.splice(idx, 1);
          state.hunger = Math.min(100, state.hunger + 12);
          state.joy = Math.min(100, state.joy + 4);
          state.pearls += state.decor.castle ? 8 : 5;
          f.excitedTimer = 0.8;
          addScore(25);
          playTone(740, 0.08, 'sine', 0.06, 980);
          renderShop();
        }
      } else {
        if (Math.hypot(f.targetX - f.x, f.targetY - f.y) < 30 || Math.random() < dt * 0.25) {
          f.targetX = 80 + Math.random() * (W - 160);
          f.targetY = 75 + Math.random() * (H - 165);
        }
        const dx = f.targetX - f.x, dy = f.targetY - f.y, dist = Math.hypot(dx, dy) || 1;
        f.vx += ((dx / dist) * f.speed - f.vx) * Math.min(1, dt * 1.8);
        f.vy += ((dy / dist) * f.speed * 0.7 - f.vy) * Math.min(1, dt * 1.8);
      }
      f.x += f.vx * dt;
      f.y += f.vy * dt + Math.sin(f.phase * 0.7) * 8 * dt;
      if (f.x < 50) { f.x = 50; f.vx = Math.abs(f.vx); }
      if (f.x > W - 50) { f.x = W - 50; f.vx = -Math.abs(f.vx); }
      if (f.y < 54) { f.y = 54; f.vy = Math.abs(f.vy); }
      if (f.y > H - 76) { f.y = H - 76; f.vy = -Math.abs(f.vy); }
    });

    if (state.hunger < 12 && state.cleanliness < 18) {
      state.neglectTimer += dt;
      if (state.neglectTimer >= 8 && !state.freeSwim) triggerEndState(false);
    } else {
      state.neglectTimer = 0;
    }
  }

  function toWorldX(x) { return ((x / W) - 0.5) * 11.4; }
  function toWorldY(y) { return -((y / H) - 0.5) * 6.8; }

  function drawMesh(mesh, modelMat, color, accent, spec = 0.5, fres = 0.25, emissive = 0.0, caustic = 0.0, alpha = 1.0) {
    gl.uniformMatrix4fv(uLoc.uModel, false, modelMat);
    gl.uniform3fv(uLoc.uColor, color);
    gl.uniform3fv(uLoc.uAccent, accent);
    gl.uniform1f(uLoc.uSpecular, spec);
    gl.uniform1f(uLoc.uFresnel, fres);
    gl.uniform1f(uLoc.uEmissive, emissive);
    gl.uniform1f(uLoc.uCaustic, caustic);
    gl.uniform1f(uLoc.uAlpha, alpha);
    gl.bindVertexArray(mesh.vao);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }

  function drawWebGL3D(nowSec) {
    const G = window.Vol6WebGL;
    if (!gl || !G) return;
    const dpr = studio ? studio.getDpr() : 1.5;
    const cw = Math.round(els.canvas.clientWidth * dpr) || 880;
    const ch = Math.round(els.canvas.clientHeight * dpr) || 540;
    if (els.canvas.width !== cw || els.canvas.height !== ch) {
      els.canvas.width = cw;
      els.canvas.height = ch;
    }
    gl.viewport(0, 0, cw, ch);

    const th = THEMES[state.theme] || THEMES.day;
    gl.clearColor(th.clear[0], th.clear[1], th.clear[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.useProgram(prog);
    const proj = G.mat4Perspective((44 * Math.PI) / 180, cw / Math.max(1, ch), 0.1, 60);
    const camY = Math.sin(nowSec * 0.35) * 0.12;
    const view = G.mat4Transform(0, -camY, -10.4, 1, 1, 1, 0.08, 0, 0);

    gl.uniformMatrix4fv(uLoc.uProj, false, proj);
    gl.uniformMatrix4fv(uLoc.uView, false, view);
    gl.uniform3f(uLoc.uCamPos, 0, camY, 10.4);
    gl.uniform3fv(uLoc.uLightDir, th.light);
    gl.uniform3fv(uLoc.uFogColor, th.fog);
    gl.uniform1f(uLoc.uTime, nowSec);

    // 1. Textured Caustic Sand Floor Bed
    drawMesh(
      meshes.quad,
      G.mat4Transform(0, -3.1, -1.0, 12, 1, 8, 0, 0, 0),
      th.sand, [0.45, 0.85, 1.0], 0.15, 0.0, 0.0, th.caustic, 1.0
    );

    // 2. Smooth Tapered 3D Kelp Fronds Swaying in Current
    state.seaweeds.forEach(sw => {
      const sway = Math.sin(nowSec * 1.9 + sw.phase) * 0.16;
      const swayZ = Math.cos(nowSec * 1.4 + sw.phase) * 0.08;
      drawMesh(
        meshes.fin,
        G.mat4Transform(toWorldX(sw.x) + sway * 0.35, -3.0 + sw.height * 0.72, sw.z, 0.22, sw.height * 0.92, 0.16, swayZ, 0, sway),
        sw.color, [0.28, 0.92, 0.72], 0.38, 0.22, 0.04, th.caustic * 0.35, 1.0
      );
    });

    // 3. Optional 3D Decor Meshes
    if (state.decor.castle) {
      drawMesh(meshes.box, G.mat4Transform(3.2, -2.3, -1.6, 0.65, 0.85, 0.55), [0.82, 0.74, 0.78], [0.95, 0.88, 0.82], 0.3, 0.1, 0.05);
      drawMesh(meshes.fin, G.mat4Transform(3.2, -1.1, -1.6, 0.72, 0.65, 0.72), [0.68, 0.52, 0.88], [0.88, 0.72, 1], 0.45, 0.2, 0.1);
    }
    if (state.decor.coral) {
      drawMesh(meshes.fin, G.mat4Transform(-2.8, -2.5, -1.2, 0.55, 0.8, 0.55, 0, 0.4, 0.1), [0.95, 0.45, 0.68], [1, 0.6, 0.85], 0.6, 0.35, 0.15);
    }
    if (state.decor.bubbler) {
      drawMesh(meshes.sphere, G.mat4Transform(-4.2, -2.9, -1.4, 0.42, 0.28, 0.42), [0.55, 0.82, 0.95], [0.75, 0.95, 1], 0.8, 0.4, 0.1);
    }

    // 4. Sinking Food Pellets
    state.pellets.forEach(p => {
      drawMesh(meshes.sphere, G.mat4Transform(toWorldX(p.x), toWorldY(p.y), p.z, 0.11, 0.11, 0.11), [0.98, 0.56, 0.24], [1, 0.9, 0.6], 0.7, 0.3, 0.2);
    });

    // 5. 3D Articulated Lit Fish
    const isNight = state.theme === 'night';
    state.fish.forEach(f => {
      const fx = toWorldX(f.x);
      const fy = toWorldY(f.y);
      const facing = f.vx >= 0 ? 1 : -1;
      const tilt = Math.max(-0.32, Math.min(0.32, -f.vy * 0.005));
      const wag = Math.sin(f.phase * 2.2) * 0.32;

      // Body Ellipsoid
      drawMesh(
        meshes.sphere,
        G.mat4Transform(fx, fy, f.z, f.size * 1.25, f.size * 0.78, f.size * 0.55, 0, 0, tilt * facing),
        f.bodyRgb, f.finRgb, 0.78, 0.32, isNight ? 0.18 : 0.04, th.caustic * 0.3, 1.0
      );
      // Dorsal Fin
      drawMesh(
        meshes.fin,
        G.mat4Transform(fx - facing * f.size * 0.12, fy + f.size * 0.78, f.z, f.size * 0.46, f.size * 0.4, f.size * 0.16, 0, 0, -0.3 * facing),
        f.finRgb, f.finRgb, 0.65, 0.28, isNight ? 0.2 : 0.05
      );
      // Articulated Tail Fin
      drawMesh(
        meshes.fin,
        G.mat4Transform(fx - facing * f.size * 1.28, fy, f.z, f.size * 0.68, f.size * 0.62, f.size * 0.2, 0, wag, 0.35 * facing),
        f.finRgb, f.finRgb, 0.65, 0.28, isNight ? 0.22 : 0.05
      );
      // Specular Eye Dot
      drawMesh(
        meshes.sphere,
        G.mat4Transform(fx + facing * f.size * 0.62, fy + f.size * 0.16, f.z + f.size * 0.42, 0.08, 0.08, 0.06),
        [0.06, 0.08, 0.12], [0.85, 0.9, 1], 1.0, 0.2, 0.0
      );
    });

    // 6. Translucent Algae Decals on Glass Plane + Rising 3D Fresnel Bubbles
    state.algae.forEach(a => {
      drawMesh(
        meshes.sphere,
        G.mat4Transform(toWorldX(a.x), toWorldY(a.y), 2.8, a.r / 48, a.r / 48, 0.05),
        [0.25, 0.76, 0.45], [0.5, 0.9, 0.6], 0.1, 0.2, 0.05, 0.0, 0.62
      );
    });

    state.bubbles.forEach(b => {
      drawMesh(
        meshes.sphere,
        G.mat4Transform(toWorldX(b.x), toWorldY(b.y), b.z, b.r, b.r, b.r),
        b.toy ? [1.0, 0.72, 0.92] : [0.75, 0.94, 1.0],
        [1.0, 1.0, 1.0], 1.0, 0.95, 0.08, 0.0, 0.52
      );
    });
  }

  function frame(ts) {
    if (!lastTime) lastTime = ts;
    const dt = Math.min(0.05, (ts - lastTime) / 1000);
    lastTime = ts;
    if (state.started && !state.paused && !state.ended) {
      updateSimulation(dt);
      if (Math.floor(ts / 1000) !== Math.floor((ts - dt * 1000) / 1000)) saveState();
      updateHud();
    }
    drawWebGL3D(ts / 1000);
    rafId = requestAnimationFrame(frame);
  }

  function startGame() {
    state.started = true; state.paused = false; state.ended = false;
    els.startOverlay.hidden = true; els.pauseOverlay.hidden = true; els.endOverlay.hidden = true;
    playTone(520, 0.1, 'sine', 0.08, 760);
    updateHud(); renderShop();
  }

  function togglePause() {
    if (!state.started) return startGame();
    if (state.ended) return;
    state.paused = !state.paused;
    els.pauseOverlay.hidden = !state.paused;
    updateHud();
  }

  function restartGame() {
    seedInitialState();
    startGame();
    saveState();
    showToast('Fresh 3D reef ready!');
  }

  studio = window.Vol6Studio ? window.Vol6Studio.initStudio({
    num: 54, slug: '54-tiny-aquarium', title: 'Tiny Aquarium 3D',
    backendLabel: 'WebGL2 3D',
    controlsHint: 'F Feed · C Clean · T Bubbles · P Pet · 1/2/3 Lighting · Space Pause'
  }) : null;

  initWebGL();

  els.btnOverlayStart.addEventListener('click', startGame);
  els.btnStartPause.addEventListener('click', togglePause);
  els.btnResume.addEventListener('click', togglePause);
  els.btnRestart.addEventListener('click', restartGame);
  els.btnPauseRestart.addEventListener('click', restartGame);
  els.btnEndRestart.addEventListener('click', restartGame);
  els.btnEndPrimary.addEventListener('click', () => {
    state.freeSwim = true; state.ended = false; state.paused = false;
    els.endOverlay.hidden = true; updateHud();
  });
  els.btnMute.addEventListener('click', () => {
    state.muted = !state.muted;
    els.btnMute.textContent = state.muted ? '🔇 Muted' : '🔊 SFX';
    els.btnMute.setAttribute('aria-pressed', String(state.muted));
  });
  els.btnHelp.addEventListener('click', () => {
    state.paused = true; els.startOverlay.hidden = false; els.pauseOverlay.hidden = true;
  });

  els.toolButtons.forEach(btn => btn.addEventListener('click', () => { state.tool = btn.dataset.tool; updateToolButtons(); }));
  els.themeButtons.forEach(btn => btn.addEventListener('click', () => { state.theme = btn.dataset.theme; updateThemeButtons(); saveState(); }));

  els.btnQuickFeed.addEventListener('click', () => {
    if (!state.started) startGame();
    dropFood(180 + Math.random() * (W - 360), 75); updateHud();
  });
  els.btnQuickClean.addEventListener('click', () => {
    if (!state.started) startGame();
    if (state.algae.length > 0) scrubAt(state.algae[0].x, state.algae[0].y);
    else { state.cleanliness = Math.min(100, state.cleanliness + 4); showToast('Glass is crystal clear!'); }
    updateHud();
  });
  els.btnQuickBubble.addEventListener('click', () => {
    if (!state.started) startGame();
    dropToyBubbles(160 + Math.random() * (W - 320), H - 140); updateHud();
  });

  els.canvas.addEventListener('pointerdown', evt => { state.pointerDown = true; const c = canvasCoords(evt); handleCanvasAction(c.x, c.y, false); });
  els.canvas.addEventListener('pointermove', evt => { if (state.pointerDown) { const c = canvasCoords(evt); handleCanvasAction(c.x, c.y, true); } });
  window.addEventListener('pointerup', () => { state.pointerDown = false; });

  window.addEventListener('keydown', evt => {
    if (evt.target.tagName === 'INPUT' || evt.target.tagName === 'TEXTAREA') return;
    const k = evt.key.toLowerCase();
    if (k === ' ') { evt.preventDefault(); togglePause(); }
    else if (k === 'f') { state.tool = 'feed'; updateToolButtons(); if (state.started && !state.paused) dropFood(180 + Math.random() * (W - 360), 75); }
    else if (k === 'c') { state.tool = 'clean'; updateToolButtons(); if (state.started && !state.paused && state.algae.length > 0) scrubAt(state.algae[0].x, state.algae[0].y); }
    else if (k === 't') { state.tool = 'play'; updateToolButtons(); if (state.started && !state.paused) dropToyBubbles(W * 0.5, H * 0.65); }
    else if (k === 'p') { state.tool = 'pet'; updateToolButtons(); }
    else if (k === 'm') els.btnMute.click();
    else if (k === '1') { state.theme = 'day'; updateThemeButtons(); }
    else if (k === '2') { state.theme = 'sunset'; updateThemeButtons(); }
    else if (k === '3') { state.theme = 'night'; updateThemeButtons(); }
    updateHud();
  });

  loadSavedOrSeed();
  updateHud();
  renderShop();
  rafId = requestAnimationFrame(frame);
  window.addEventListener('beforeunload', () => cancelAnimationFrame(rafId));
})();
