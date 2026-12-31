(() => {
  'use strict';

  const BEST_KEY = 'mb50_memory_magic_best_v1';

  const CHARMS = [
    { id: 'moon', icon: '🌙', name: 'Moon Gem', tint: '#f3ebff' },
    { id: 'wand', icon: '🪄', name: 'Star Wand', tint: '#ffeaf5' },
    { id: 'potion', icon: '🧪', name: 'Mint Elixir', tint: '#e4fff4' },
    { id: 'crown', icon: '👑', name: 'Idol Crown', tint: '#fff7db' },
    { id: 'bunny', icon: '🐰', name: 'Mochi Bun', tint: '#fff0f7' },
    { id: 'ribbon', icon: '🎀', name: 'Silk Bow', tint: '#ffe4ef' },
    { id: 'cupcake', icon: '🧁', name: 'Berry Tart', tint: '#fff1e6' },
    { id: 'frog', icon: '🐸', name: 'Dew Frog', tint: '#e8fce8' },
    { id: 'diamond', icon: '💎', name: 'Sky Prism', tint: '#e6f6ff' },
    { id: 'sakura', icon: '🌸', name: 'Sakura', tint: '#ffeef6' },
    { id: 'cat', icon: '🐱', name: 'Neko Bell', tint: '#fff5e4' },
    { id: 'comet', icon: '🌠', name: 'Wish Star', tint: '#ecebff' }
  ];

  const STAGES = [
    { pairs: 6, cols: 'cols-4', time: 55 },
    { pairs: 8, cols: 'cols-4', time: 70 },
    { pairs: 10, cols: 'cols-5', time: 85 },
    { pairs: 12, cols: 'cols-6', time: 100 }
  ];

  const els = {
    cardGrid: document.getElementById('cardGrid'),
    hudLevel: document.getElementById('hudLevel'),
    hudTimer: document.getElementById('hudTimer'),
    hudMoves: document.getElementById('hudMoves'),
    hudCombo: document.getElementById('hudCombo'),
    hudScore: document.getElementById('hudScore'),
    peekCount: document.getElementById('peekCount'),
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
      btn.setAttribute('aria-label', card.flipped || card.matched ? card.charm.name : 'Hidden spell card');
      btn.innerHTML = `
        <div class="mem-card-inner">
          <div class="card-face card-back">✦</div>
          <div class="card-face card-front" style="background:${card.charm.tint}">
            <span class="charm-icon">${card.charm.icon}</span>
            <span class="charm-label">${card.charm.name}</span>
          </div>
        </div>
      `;
      btn.addEventListener('click', () => flipCard(idx));
      els.cardGrid.appendChild(btn);
    });
  }

  function updateHud() {
    els.hudLevel.textContent = `${state.stageIdx + 1} / ${STAGES.length}`;
    els.hudTimer.textContent = `${state.timeLeft}s`;
    els.hudMoves.textContent = String(state.moves);
    els.hudCombo.textContent = `×${state.combo}`;
    els.hudScore.textContent = `${state.score} / ${state.bestScore}`;
    els.peekCount.textContent = String(state.peeks);
    els.btnPeek.disabled = state.peeks <= 0 || !state.started || state.paused || state.lockBoard;
    els.btnStartPause.textContent = !state.started ? 'Start' : state.paused ? 'Resume' : 'Pause';
  }

  function flipCard(idx) {
    if (!state.started || state.paused || state.ended || state.lockBoard) return;
    const card = state.deck[idx];
    if (!card || card.flipped || card.matched) return;

    state.focusIndex = idx;
    card.flipped = true;
    state.flipped.push(card);
    playTone(540, 0.06, 'sine', 0.06, 700);
    renderBoard();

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
        renderBoard();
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
          renderBoard();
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
    playNotePeek();
    renderBoard();
    updateHud();
    setTimeout(() => {
      revealed.forEach(c => { c.flipped = false; });
      state.lockBoard = false;
      renderBoard();
      updateHud();
    }, 1500);
  }

  function playNotePeek() {
    playTone(784, 0.18, 'triangle', 0.08, 1174);
  }

  function finishGame(won) {
    state.ended = true;
    state.paused = true;
    els.endOverlay.hidden = false;
    if (won) {
      els.endBadge.textContent = 'Spellbook Complete!';
      els.endTitle.textContent = 'Grand Memory Mage!';
      els.endBody.textContent = 'You matched every charm across all 4 stages!';
      playTone(587.33, 0.25, 'triangle', 0.1, 1174.66);
    } else {
      els.endBadge.textContent = 'Game Over';
      els.endTitle.textContent = 'Hourglass Empty!';
      els.endBody.textContent = 'Time ran out before the spell cards were paired. Try another run!';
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
      els.hudTimer.textContent = `${state.timeLeft}s`;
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
