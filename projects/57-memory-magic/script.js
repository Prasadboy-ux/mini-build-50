(() => {
  'use strict';

  const BEST_KEY = 'mb50_memory_magic_best_v1';

  const CHARMS = [
    { id: 'moon', name: 'Moon Gem' },
    { id: 'wand', name: 'Star Wand' },
    { id: 'potion', name: 'Mint Elixir' },
    { id: 'crown', name: 'Idol Crown' },
    { id: 'bunny', name: 'Mochi Bun' },
    { id: 'ribbon', name: 'Silk Bow' },
    { id: 'cupcake', name: 'Berry Tart' },
    { id: 'frog', name: 'Dew Frog' },
    { id: 'diamond', name: 'Sky Prism' },
    { id: 'sakura', name: 'Sakura Crest' },
    { id: 'cat', name: 'Neko Bell' },
    { id: 'comet', name: 'Wish Star' }
  ];

  const STAGES = [
    { pairs: 6, cols: 'cols-4', time: 55 },
    { pairs: 8, cols: 'cols-4', time: 70 },
    { pairs: 10, cols: 'cols-5', time: 85 },
    { pairs: 12, cols: 'cols-6', time: 100 }
  ];

  const els = {
    cardGrid: document.getElementById('cardGrid'),
    sparkleLayer: document.getElementById('sparkleLayer'),
    hudLevel: document.getElementById('hudLevel'),
    hudTimer: document.getElementById('hudTimer'),
    hudMoves: document.getElementById('hudMoves'),
    hudCombo: document.getElementById('hudCombo'),
    hudScore: document.getElementById('hudScore'),
    peekCount: document.getElementById('peekCount'),
    menuBestBadge: document.getElementById('menuBestBadge'),
    startOverlay: document.getElementById('startOverlay'),
    pauseOverlay: document.getElementById('pauseOverlay'),
    endOverlay: document.getElementById('endOverlay'),
    endBadge: document.getElementById('endBadge'),
    endTitle: document.getElementById('endTitle'),
    endBody: document.getElementById('endBody'),
    endStats: document.getElementById('endStats'),
    btnPeek: document.getElementById('btnPeek'),
    btnStartPause: document.getElementById('btnStartPause'),
    btnRestart: document.getElementById('btnRestart'),
    btnMute: document.getElementById('btnMute'),
    btnHelp: document.getElementById('btnHelp'),
    btnOverlayStart: document.getElementById('btnOverlayStart'),
    btnResume: document.getElementById('btnResume'),
    btnPauseRestart: document.getElementById('btnPauseRestart'),
    btnEndRestart: document.getElementById('btnEndRestart')
  };

  let audioCtx = null;
  let tickTimer = null;

  const studio = window.Vol6Studio ? window.Vol6Studio.initStudio({
    num: 57,
    slug: '57-memory-magic',
    title: 'Memory Magic',
    backendLabel: 'CSS 3D Salon',
    controlsHint: 'Click/tap cards or navigate with Arrow keys + Enter to flip. Press P for Magic Peek, Space to Pause, and M to mute.',
    onQualityChange: () => { /* CSS rules listen to body[data-quality] */ }
  }) : null;

  const state = {
    started: false,
    paused: false,
    ended: false,
    muted: false,
    stageIdx: 0,
    timeLeft: 55,
    moves: 0,
    combo: 1,
    score: 0,
    bestScore: Number(localStorage.getItem(BEST_KEY) || 0),
    peeks: 2,
    deck: [],
    flipped: [],
    lockBoard: false,
    focusIndex: 0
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
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  function cardBackEmblemSvg() {
    return `<svg class="card-back-emblem" viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="cbGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fde68a"/><stop offset="100%" stop-color="#b7832f"/>
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="26" fill="none" stroke="url(#cbGold)" stroke-width="2" opacity="0.8"/>
      <polygon points="32,8 37,26 55,32 37,38 32,56 27,38 9,32 27,26" fill="url(#cbGold)" opacity="0.9"/>
      <circle cx="32" cy="32" r="5" fill="#1b1533" stroke="url(#cbGold)" stroke-width="2"/>
    </svg>`;
  }

  function charmSvg(id, uid) {
    const gid = `g_${id}_${uid}`;
    switch (id) {
      case 'moon':
        return `<svg viewBox="0 0 64 64"><defs><radialGradient id="${gid}" cx="35%" cy="30%"><stop offset="0%" stop-color="#fef08a"/><stop offset="55%" stop-color="#eab308"/><stop offset="100%" stop-color="#854d0e"/></radialGradient></defs>
          <path d="M40 10A22 22 0 1 0 54 44A17 17 0 1 1 40 10Z" fill="url(#${gid})" stroke="#713f12" stroke-width="1.5"/>
          <circle cx="46" cy="22" r="5" fill="#7dd3fc" stroke="#0284c7" stroke-width="1.4"/><circle cx="44" cy="20" r="1.5" fill="#fff"/></svg>`;
      case 'wand':
        return `<svg viewBox="0 0 64 64"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f9a8d4"/><stop offset="100%" stop-color="#db2777"/></linearGradient></defs>
          <line x1="12" y1="54" x2="40" y2="26" stroke="#854d0e" stroke-width="5" stroke-linecap="round"/>
          <line x1="12" y1="54" x2="40" y2="26" stroke="#fde68a" stroke-width="2" stroke-linecap="round"/>
          <polygon points="44,8 48,19 59,19 50,26 53,37 44,30 35,37 38,26 29,19 40,19" fill="url(#${gid})" stroke="#9d174d" stroke-width="1.5"/>
          <circle cx="44" cy="23" r="4" fill="#fff" opacity="0.8"/></svg>`;
      case 'potion':
        return `<svg viewBox="0 0 64 64"><defs><radialGradient id="${gid}" cx="35%" cy="35%"><stop offset="0%" stop-color="#a7f3d0"/><stop offset="60%" stop-color="#10b981"/><stop offset="100%" stop-color="#065f46"/></radialGradient></defs>
          <rect x="26" y="8" width="12" height="7" rx="2" fill="#d97706" stroke="#78350f" stroke-width="1.3"/>
          <path d="M27 15h10v6l13 18c2 4-1 17-18 17s-20-13-18-17l13-18z" fill="url(#${gid})" stroke="#064e3b" stroke-width="1.8"/>
          <path d="M22 39c3 6 16 6 20 0" fill="none" stroke="#ecfdf5" stroke-width="2" opacity="0.7"/><circle cx="25" cy="31" r="3" fill="#fff" opacity="0.65"/></svg>`;
      case 'crown':
        return `<svg viewBox="0 0 64 64"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="100%" stop-color="#ca8a04"/></linearGradient></defs>
          <path d="M10 46L8 20l14 11 10-17 10 17 14-11-2 26z" fill="url(#${gid})" stroke="#713f12" stroke-width="1.8" stroke-linejoin="round"/>
          <rect x="10" y="45" width="44" height="7" rx="3" fill="#a16207"/>
          <circle cx="32" cy="34" r="4" fill="#ef4444"/><circle cx="19" cy="36" r="2.8" fill="#38bdf8"/><circle cx="45" cy="36" r="2.8" fill="#38bdf8"/></svg>`;
      case 'bunny':
        return `<svg viewBox="0 0 64 64"><defs><radialGradient id="${gid}" cx="40%" cy="35%"><stop offset="0%" stop-color="#fff"/><stop offset="100%" stop-color="#f3d4de"/></radialGradient></defs>
          <ellipse cx="23" cy="18" rx="5.5" ry="13" fill="url(#${gid})" stroke="#a16e7e" stroke-width="1.5"/>
          <ellipse cx="41" cy="18" rx="5.5" ry="13" fill="url(#${gid})" stroke="#a16e7e" stroke-width="1.5"/>
          <ellipse cx="32" cy="40" rx="18" ry="15" fill="url(#${gid})" stroke="#a16e7e" stroke-width="1.6"/>
          <circle cx="25" cy="38" r="2.4" fill="#3b2630"/><circle cx="39" cy="38" r="2.4" fill="#3b2630"/>
          <ellipse cx="32" cy="43" rx="2.6" ry="1.8" fill="#ec4899"/></svg>`;
      case 'ribbon':
        return `<svg viewBox="0 0 64 64"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fb7185"/><stop offset="100%" stop-color="#be123c"/></linearGradient></defs>
          <path d="M32 30L12 16c-5 8-5 20 0 28l20-14z" fill="url(#${gid})" stroke="#881337" stroke-width="1.6"/>
          <path d="M32 30l20-14c5 8 5 20 0 28L32 30z" fill="url(#${gid})" stroke="#881337" stroke-width="1.6"/>
          <path d="M26 35l-8 19M38 35l8 19" stroke="#be123c" stroke-width="4" stroke-linecap="round"/>
          <circle cx="32" cy="30" r="6" fill="#fda4af" stroke="#881337" stroke-width="1.6"/></svg>`;
      case 'cupcake':
        return `<svg viewBox="0 0 64 64"><defs><radialGradient id="${gid}" cx="40%" cy="30%"><stop offset="0%" stop-color="#fce7f3"/><stop offset="100%" stop-color="#f472b6"/></radialGradient></defs>
          <path d="M16 36h32l-4 18H20z" fill="#d97706" stroke="#78350f" stroke-width="1.6"/>
          <path d="M14 35c0-10 8-16 18-16s18 6 18 16z" fill="url(#${gid})" stroke="#be185d" stroke-width="1.6"/>
          <circle cx="32" cy="14" r="5" fill="#dc2626" stroke="#7f1d1d" stroke-width="1.3"/><circle cx="30" cy="12.5" r="1.5" fill="#fff"/></svg>`;
      case 'frog':
        return `<svg viewBox="0 0 64 64"><defs><radialGradient id="${gid}" cx="40%" cy="35%"><stop offset="0%" stop-color="#bbf7d0"/><stop offset="100%" stop-color="#16a34a"/></radialGradient></defs>
          <circle cx="21" cy="24" r="7" fill="url(#${gid})" stroke="#14532d" stroke-width="1.5"/>
          <circle cx="43" cy="24" r="7" fill="url(#${gid})" stroke="#14532d" stroke-width="1.5"/>
          <ellipse cx="32" cy="38" rx="20" ry="14" fill="url(#${gid})" stroke="#14532d" stroke-width="1.6"/>
          <circle cx="21" cy="24" r="3" fill="#111827"/><circle cx="43" cy="24" r="3" fill="#111827"/>
          <path d="M24 41c4 3 12 3 16 0" fill="none" stroke="#14532d" stroke-width="2" stroke-linecap="round"/></svg>`;
      case 'diamond':
        return `<svg viewBox="0 0 64 64"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e0f2fe"/><stop offset="50%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0369a1"/></linearGradient></defs>
          <polygon points="18,14 46,14 56,28 32,54 8,28" fill="url(#${gid})" stroke="#0c4a6e" stroke-width="1.6" stroke-linejoin="round"/>
          <polyline points="8,28 56,28" fill="none" stroke="#bae6fd" stroke-width="1.5"/>
          <polyline points="18,14 25,28 32,54 39,28 46,14" fill="none" stroke="#e0f2fe" stroke-width="1.3"/></svg>`;
      case 'sakura':
        return `<svg viewBox="0 0 64 64"><defs><radialGradient id="${gid}" cx="50%" cy="50%"><stop offset="0%" stop-color="#fdf2f8"/><stop offset="100%" stop-color="#f472b6"/></radialGradient></defs>
          <g fill="url(#${gid})" stroke="#be185d" stroke-width="1.2">
            <ellipse cx="32" cy="17" rx="7" ry="11"/><ellipse cx="46" cy="27" rx="11" ry="7" transform="rotate(20 46 27)"/>
            <ellipse cx="41" cy="45" rx="7" ry="11" transform="rotate(-35 41 45)"/><ellipse cx="23" cy="45" rx="7" ry="11" transform="rotate(35 23 45)"/>
            <ellipse cx="18" cy="27" rx="11" ry="7" transform="rotate(-20 18 27)"/>
          </g><circle cx="32" cy="32" r="5" fill="#fde047" stroke="#b45309" stroke-width="1.2"/></svg>`;
      case 'cat':
        return `<svg viewBox="0 0 64 64"><defs><radialGradient id="${gid}" cx="35%" cy="30%"><stop offset="0%" stop-color="#fef3c7"/><stop offset="100%" stop-color="#d97706"/></radialGradient></defs>
          <path d="M18 19l28 0" stroke="#dc2626" stroke-width="6" stroke-linecap="round"/>
          <circle cx="32" cy="37" r="15" fill="url(#${gid})" stroke="#78350f" stroke-width="1.8"/>
          <line x1="20" y1="38" x2="44" y2="38" stroke="#78350f" stroke-width="2"/><circle cx="32" cy="43" r="3" fill="#451a03"/></svg>`;
      default:
        return `<svg viewBox="0 0 64 64"><defs><radialGradient id="${gid}" cx="35%" cy="35%"><stop offset="0%" stop-color="#fef9c3"/><stop offset="100%" stop-color="#a855f7"/></radialGradient></defs>
          <polygon points="32,8 38,24 56,24 41,34 47,52 32,41 17,52 23,34 8,24 26,24" fill="url(#${gid})" stroke="#581c87" stroke-width="1.6"/>
          <circle cx="32" cy="31" r="4" fill="#fff"/></svg>`;
    }
  }

  function spawnSparkles(cardEl) {
    if (studio && studio.isReducedMotion()) return;
    const quality = studio ? studio.getQuality() : 'high';
    const count = quality === 'low' ? 0 : quality === 'medium' ? 6 : 12;
    if (!count || !els.sparkleLayer) return;
    const frameRect = els.sparkleLayer.getBoundingClientRect();
    const cardRect = cardEl.getBoundingClientRect();
    const cx = cardRect.left - frameRect.left + cardRect.width / 2;
    const cy = cardRect.top - frameRect.top + cardRect.height / 2;
    for (let i = 0; i < count; i++) {
      const sp = document.createElement('span');
      sp.className = 'sparkle-dot';
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const dist = 24 + Math.random() * 28;
      sp.style.left = `${cx}px`;
      sp.style.top = `${cy}px`;
      sp.style.setProperty('--dx', `${Math.cos(ang) * dist}px`);
      sp.style.setProperty('--dy', `${Math.sin(ang) * dist}px`);
      els.sparkleLayer.appendChild(sp);
      setTimeout(() => sp.remove(), 680);
    }
  }

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function buildStage(idx) {
    const cfg = STAGES[idx];
    const chosen = CHARMS.slice(0, cfg.pairs);
    const cards = shuffle([...chosen, ...chosen]).map((charm, i) => ({
      uid: i,
      charm,
      flipped: false,
      matched: false
    }));
    state.stageIdx = idx;
    state.timeLeft = cfg.time;
    state.deck = cards;
    state.flipped = [];
    state.lockBoard = false;
    state.focusIndex = 0;
    renderBoard();
    updateHud();
  }

  function renderBoard() {
    const cfg = STAGES[state.stageIdx];
    els.cardGrid.className = `card-grid ${cfg.cols}`;
    els.cardGrid.innerHTML = '';

    state.deck.forEach((card, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mem-card';
      if (card.flipped) btn.classList.add('is-flipped');
      if (card.matched) btn.classList.add('is-matched');
      btn.setAttribute('aria-label', card.flipped || card.matched ? card.charm.name : 'Hidden salon card');
      btn.innerHTML = `
        <div class="mem-card-inner">
          <div class="card-face card-back">${cardBackEmblemSvg()}</div>
          <div class="card-face card-front">
            <span class="charm-svg-wrap">${charmSvg(card.charm.id, card.uid)}</span>
            <span class="charm-label">${card.charm.name}</span>
          </div>
        </div>
      `;
      btn.addEventListener('click', () => flipCard(idx));
      els.cardGrid.appendChild(btn);
    });
  }

  function syncCardStates() {
    state.deck.forEach((card, idx) => {
      const btn = els.cardGrid.children[idx];
      if (!btn) return;
      btn.classList.toggle('is-flipped', card.flipped);
      btn.classList.toggle('is-matched', card.matched);
      btn.setAttribute('aria-label', card.flipped || card.matched ? card.charm.name : 'Hidden salon card');
    });
  }

  function updateHud() {
    els.hudLevel.textContent = `${state.stageIdx + 1} / ${STAGES.length}`;
    els.hudTimer.textContent = `${state.timeLeft}s`;
    els.hudMoves.textContent = String(state.moves);
    els.hudCombo.textContent = `×${state.combo}`;
    els.hudScore.textContent = `${state.score} / ${state.bestScore}`;
    els.peekCount.textContent = String(state.peeks);
    if (els.menuBestBadge) els.menuBestBadge.textContent = `🏆 Best: ${state.bestScore}`;
    const rail = document.getElementById('stageRail');
    if (rail) {
      Array.from(rail.children).forEach((pill, i) => {
        pill.classList.toggle('is-active', i === state.stageIdx);
        pill.classList.toggle('is-done', i < state.stageIdx);
      });
    }
    els.btnPeek.disabled = state.peeks <= 0 || !state.started || state.paused || state.lockBoard;
    els.btnStartPause.textContent = !state.started ? 'Start' : state.paused ? 'Resume' : 'Pause';
    els.btnStartPause.setAttribute('aria-pressed', String(state.started && !state.paused));
    const timerCard = els.hudTimer.closest('.hud-card');
    if (timerCard) timerCard.classList.toggle('is-warn', state.timeLeft <= 10);
  }

  function flipCard(idx) {
    if (!state.started || state.paused || state.ended || state.lockBoard) return;
    const card = state.deck[idx];
    if (!card || card.flipped || card.matched) return;

    state.focusIndex = idx;
    card.flipped = true;
    state.flipped.push(card);
    playTone(540, 0.06, 'sine', 0.06, 700);
    syncCardStates();

    if (state.flipped.length === 2) {
      state.moves += 1;
      const [a, b] = state.flipped;
      if (a.charm.id === b.charm.id) {
        a.matched = true;
        b.matched = true;
        state.score += 50 * state.combo;
        state.combo = Math.min(6, state.combo + 1);
        if (state.score > state.bestScore) {
          state.bestScore = state.score;
          localStorage.setItem(BEST_KEY, String(state.bestScore));
        }
        state.flipped = [];
        playTone(660, 0.12, 'triangle', 0.08, 980);
        syncCardStates();
        const aEl = els.cardGrid.children[a.uid];
        const bEl = els.cardGrid.children[b.uid];
        if (aEl) spawnSparkles(aEl);
        if (bEl) spawnSparkles(bEl);
        updateHud();

        if (state.deck.every(c => c.matched)) {
          state.score += state.timeLeft * 4;
          if (state.score > state.bestScore) {
            state.bestScore = state.score;
            localStorage.setItem(BEST_KEY, String(state.bestScore));
          }
          if (state.stageIdx >= STAGES.length - 1) {
            finishGame(true);
          } else {
            state.lockBoard = true;
            setTimeout(() => {
              buildStage(state.stageIdx + 1);
            }, 650);
          }
        }
      } else {
        state.combo = 1;
        state.lockBoard = true;
        playTone(280, 0.09, 'sawtooth', 0.04, 210);
        updateHud();
        setTimeout(() => {
          a.flipped = false;
          b.flipped = false;
          state.flipped = [];
          state.lockBoard = false;
          syncCardStates();
          updateHud();
        }, 680);
      }
    } else {
      updateHud();
    }
  }

  function useMagicPeek() {
    if (!state.started || state.paused || state.ended || state.peeks <= 0 || state.lockBoard) return;
    state.peeks -= 1;
    state.lockBoard = true;
    const revealed = state.deck.filter(c => !c.flipped && !c.matched);
    revealed.forEach(c => { c.flipped = true; });
    playTone(784, 0.18, 'triangle', 0.08, 1174);
    syncCardStates();
    updateHud();
    setTimeout(() => {
      revealed.forEach(c => { c.flipped = false; });
      state.lockBoard = false;
      syncCardStates();
      updateHud();
    }, 1500);
  }

  function finishGame(won) {
    state.ended = true;
    state.paused = true;
    els.endOverlay.hidden = false;
    if (won) {
      els.endBadge.textContent = 'Salon Complete!';
      els.endTitle.textContent = 'Grand Memory Archivist!';
      els.endBody.textContent = 'You cleared every medallion stage before time ran out!';
      playTone(587.33, 0.25, 'triangle', 0.1, 1174.66);
      if (studio) studio.burstConfetti();
    } else {
      els.endBadge.textContent = 'Game Over';
      els.endTitle.textContent = 'Hourglass Empty!';
      els.endBody.textContent = 'Time ran out before all velvet pairs were matched.';
      playTone(260, 0.22, 'sawtooth', 0.07, 135);
    }
    els.endStats.innerHTML = `
      <span class="end-chip">Score: ${state.score}</span>
      <span class="end-chip">Best: ${state.bestScore}</span>
      <span class="end-chip">Moves: ${state.moves}</span>
    `;
    updateHud();
  }

  function startGame() {
    state.started = true;
    state.paused = false;
    state.ended = false;
    els.startOverlay.hidden = true;
    els.pauseOverlay.hidden = true;
    els.endOverlay.hidden = true;
    updateHud();
  }

  function restartGame() {
    state.moves = 0;
    state.combo = 1;
    state.score = 0;
    state.peeks = 2;
    buildStage(0);
    startGame();
  }

  function tick() {
    if (!state.started || state.paused || state.ended) return;
    state.timeLeft -= 1;
    if (state.timeLeft <= 0) {
      finishGame(false);
    } else {
      updateHud();
    }
  }

  els.btnOverlayStart.addEventListener('click', startGame);
  els.btnStartPause.addEventListener('click', () => {
    if (!state.started) return startGame();
    if (state.ended) return;
    state.paused = !state.paused;
    els.pauseOverlay.hidden = !state.paused;
    updateHud();
  });
  els.btnResume.addEventListener('click', startGame);
  els.btnRestart.addEventListener('click', restartGame);
  els.btnPauseRestart.addEventListener('click', restartGame);
  els.btnEndRestart.addEventListener('click', restartGame);
  els.btnPeek.addEventListener('click', useMagicPeek);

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
    if (k === 'p') useMagicPeek();
    else if (k === 'm') els.btnMute.click();
    else if (k === ' ') { evt.preventDefault(); els.btnStartPause.click(); }
    else if (k === 'enter') flipCard(state.focusIndex);
    else if (k === 'arrowright') {
      state.focusIndex = (state.focusIndex + 1) % state.deck.length;
      els.cardGrid.children[state.focusIndex]?.focus();
    } else if (k === 'arrowleft') {
      state.focusIndex = (state.focusIndex - 1 + state.deck.length) % state.deck.length;
      els.cardGrid.children[state.focusIndex]?.focus();
    }
  });

  buildStage(0);
  tickTimer = setInterval(tick, 1000);
  window.addEventListener('beforeunload', () => clearInterval(tickTimer));
})();
