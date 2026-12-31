/* Kawaii Match Puzzle — 2.5D Velvet Crystal Gem Match-Three (Vanilla ES6+)
 * Preserves scoring, levels, power tiles, keyboard & swipe controls, and localStorage high score.
 * Created & Developed by P. Prasad — "Designed, Built & Developed with passion by P. Prasad."
 */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const SIZE = 8;
  const TYPES = ['berry', 'star', 'boba', 'moon', 'frog', 'cloud'];
  const BEST_KEY = 'mb50_kawaii_match3_best_v1';

  const GEM_COLORS = {
    berry: '#fb7185',
    star: '#fbbf24',
    boba: '#c084fc',
    moon: '#38bdf8',
    frog: '#34d399',
    cloud: '#e2e8f0'
  };

  /** Sculpted 2.5D faceted jewel medallions with bevel rims, specular glint & ambient depth */
  const CHARM_SVG = {
    berry: `
      <defs>
        <radialGradient id="gBerry" cx="32%" cy="26%" r="72%">
          <stop offset="0%" stop-color="#ffe4ec"/><stop offset="35%" stop-color="#fb7185"/><stop offset="72%" stop-color="#e11d48"/><stop offset="100%" stop-color="#881337"/>
        </radialGradient>
      </defs>
      <circle cx="24" cy="27" r="16" fill="rgba(0,0,0,0.32)"/>
      <circle cx="24" cy="25.5" r="15.5" fill="url(#gBerry)" stroke="#fecdd3" stroke-opacity="0.7" stroke-width="1.3"/>
      <polygon points="15,12 24,5.5 33,12 27.5,16 24,10.5 20.5,16" fill="#34d399" stroke="#065f46" stroke-width="0.9"/>
      <ellipse cx="18.5" cy="18.5" rx="5.2" ry="2.5" transform="rotate(-26 18.5 18.5)" fill="rgba(255,255,255,0.72)"/>
      <circle cx="19.8" cy="26" r="1.9" fill="#2a0a18"/><circle cx="28.2" cy="26" r="1.9" fill="#2a0a18"/>
      <path d="M21 30.5 Q24 33.5 27 30.5" fill="none" stroke="#2a0a18" stroke-width="1.7" stroke-linecap="round"/>
    `,
    star: `
      <defs>
        <linearGradient id="gStar" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fef9c3"/><stop offset="45%" stop-color="#fbbf24"/><stop offset="100%" stop-color="#b45309"/>
        </linearGradient>
      </defs>
      <polygon points="24,5 30,17 43,19 33.5,28 35.8,41 24,34.5 12.2,41 14.5,28 5,19 18,17" fill="url(#gStar)" stroke="#fef08a" stroke-width="1.3" stroke-linejoin="round"/>
      <polygon points="24,7.5 27.5,18 24,26 20.5,18" fill="rgba(255,255,255,0.52)"/>
      <polygon points="24,26 39,20 31,27" fill="rgba(255,255,255,0.28)"/>
      <circle cx="20.5" cy="24.5" r="1.7" fill="#451a03"/><circle cx="27.5" cy="24.5" r="1.7" fill="#451a03"/>
    `,
    boba: `
      <defs>
        <linearGradient id="gBoba" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f5e9ff"/><stop offset="48%" stop-color="#a855f7"/><stop offset="100%" stop-color="#4c1d95"/>
        </linearGradient>
      </defs>
      <rect x="12" y="14" width="24" height="27" rx="7" fill="url(#gBoba)" stroke="#e9d5ff" stroke-opacity="0.72" stroke-width="1.3"/>
      <rect x="12" y="14" width="24" height="6.5" rx="3" fill="#ddd6fe"/>
      <rect x="22" y="4.5" width="4.5" height="10.5" rx="1.8" fill="#f472b6"/>
      <line x1="16.5" y1="22.5" x2="16.5" y2="36" stroke="rgba(255,255,255,0.65)" stroke-width="2.3" stroke-linecap="round"/>
      <circle cx="20" cy="35" r="2.3" fill="#2e1065"/><circle cx="28" cy="35" r="2.3" fill="#2e1065"/><circle cx="24" cy="31" r="2.3" fill="#2e1065"/>
    `,
    moon: `
      <defs>
        <radialGradient id="gMoon" cx="28%" cy="28%" r="74%">
          <stop offset="0%" stop-color="#f0f9ff"/><stop offset="48%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0369a1"/>
        </radialGradient>
      </defs>
      <path d="M32 7.5 A16.5 16.5 0 1 0 39 36 A12.5 12.5 0 1 1 32 7.5 Z" fill="url(#gMoon)" stroke="#bae6fd" stroke-width="1.3"/>
      <path d="M18 15 Q13 21 15 29" fill="none" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round"/>
      <circle cx="19" cy="24" r="1.8" fill="#082f49"/><circle cx="24" cy="29.5" r="1.6" fill="#f472b6"/>
    `,
    frog: `
      <defs>
        <radialGradient id="gFrog" cx="32%" cy="26%" r="72%">
          <stop offset="0%" stop-color="#ecfdf5"/><stop offset="46%" stop-color="#10b981"/><stop offset="100%" stop-color="#064e3b"/>
        </radialGradient>
      </defs>
      <circle cx="15.5" cy="16.5" r="5.5" fill="url(#gFrog)" stroke="#a7f3d0" stroke-width="1"/>
      <circle cx="32.5" cy="16.5" r="5.5" fill="url(#gFrog)" stroke="#a7f3d0" stroke-width="1"/>
      <ellipse cx="24" cy="28" rx="15.5" ry="11.8" fill="url(#gFrog)" stroke="#a7f3d0" stroke-opacity="0.7" stroke-width="1.3"/>
      <ellipse cx="18" cy="23" rx="4.5" ry="2" transform="rotate(-20 18 23)" fill="rgba(255,255,255,0.42)"/>
      <circle cx="15.5" cy="16.5" r="2.1" fill="#022c22"/><circle cx="32.5" cy="16.5" r="2.1" fill="#022c22"/>
      <path d="M18.5 30 Q24 34 29.5 30" fill="none" stroke="#022c22" stroke-width="1.9" stroke-linecap="round"/>
    `,
    cloud: `
      <defs>
        <linearGradient id="gCloud" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff"/><stop offset="58%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#64748b"/>
        </linearGradient>
      </defs>
      <path d="M12 34.5 H36 A7.8 7.8 0 0 0 37 19.5 A10.2 10.2 0 0 0 18 15 A8.8 8.8 0 0 0 12 34.5 Z" fill="url(#gCloud)" stroke="#ffffff" stroke-width="1.3"/>
      <path d="M19 17 Q24 14 29 17" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
      <circle cx="20.5" cy="26" r="1.7" fill="#1e293b"/><circle cx="28.5" cy="26" r="1.7" fill="#1e293b"/>
    `
  };

  let board = [];
  let level = 1;
  let score = 0;
  let best = Number(localStorage.getItem(BEST_KEY) || 0);
  let moves = 20;
  let target = 1200;
  let selected = null;
  let cursor = { r: 3, c: 3 };
  let busy = false;
  let paused = true;
  let muted = false;
  let audioCtx = null;

  const studio = window.Vol6Studio ? window.Vol6Studio.initStudio({
    num: 52,
    slug: '52-kawaii-match-puzzle',
    title: 'Kawaii Match Puzzle',
    backend: 'svg-2.5d',
    backendLabel: '2.5D Jewel Board',
    controlsHint: 'Click/Swipe adjacent gems · Arrow keys + Space/Enter · Match 4 = Bomb · Match 5 = Prism'
  }) : null;

  function populateGemGallery() {
    const host = $('#gemGallery');
    if (!host) return;
    host.innerHTML = TYPES.map(t => `
      <div class="gem-chip">
        <svg viewBox="0 0 48 48" aria-hidden="true">${CHARM_SVG[t]}</svg>
        <span>${t}</span>
      </div>
    `).join('');
  }

  function playNote(freq, dur = 0.08) {
    if (muted) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, audioCtx.currentTime);
      g.gain.setValueAtTime(0.08, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(); o.stop(audioCtx.currentTime + dur);
    } catch { /* ignore */ }
  }

  function randType() { return TYPES[Math.floor(Math.random() * TYPES.length)]; }

  function createCleanBoard() {
    board = Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => ({ type: randType(), power: null })));
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        while (
          (c >= 2 && board[r][c].type === board[r][c - 1].type && board[r][c].type === board[r][c - 2].type) ||
          (r >= 2 && board[r][c].type === board[r - 1][c].type && board[r][c].type === board[r - 2][c].type)
        ) {
          board[r][c].type = randType();
        }
      }
    }
    if (!hasValidMove()) createCleanBoard();
  }

  function findMatches() {
    const matched = Array.from({ length: SIZE }, () => Array(SIZE).fill(false));
    const runs = [];
    for (let r = 0; r < SIZE; r++) {
      let c = 0;
      while (c < SIZE) {
        let len = 1;
        while (c + len < SIZE && board[r][c + len].type === board[r][c].type) len++;
        if (len >= 3) {
          const cells = [];
          for (let k = 0; k < len; k++) { matched[r][c + k] = true; cells.push([r, c + k]); }
          runs.push(cells);
        }
        c += len;
      }
    }
    for (let c = 0; c < SIZE; c++) {
      let r = 0;
      while (r < SIZE) {
        let len = 1;
        while (r + len < SIZE && board[r + len][c].type === board[r][c].type) len++;
        if (len >= 3) {
          const cells = [];
          for (let k = 0; k < len; k++) { matched[r + k][c] = true; cells.push([r + k, c]); }
          runs.push(cells);
        }
        r += len;
      }
    }
    return { matched, runs };
  }

  function hasValidMove() {
    const dirs = [[0, 1], [1, 0]];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        for (const [dr, dc] of dirs) {
          const nr = r + dr, nc = c + dc;
          if (nr >= SIZE || nc >= SIZE) continue;
          swapCells(r, c, nr, nc);
          const ok = findMatches().runs.length > 0;
          swapCells(r, c, nr, nc);
          if (ok) return true;
        }
      }
    }
    return false;
  }

  function swapCells(r1, c1, r2, c2) {
    const tmp = board[r1][c1];
    board[r1][c1] = board[r2][c2];
    board[r2][c2] = tmp;
  }

  function spawnPopup(r, c, text) {
    const fx = $('#fxLayer');
    const el = document.createElement('span');
    el.className = 'float-pop';
    el.textContent = text;
    el.style.left = `${(c + 0.5) * (100 / SIZE)}%`;
    el.style.top = `${(r + 0.3) * (100 / SIZE)}%`;
    fx.appendChild(el);
    setTimeout(() => el.remove(), 800);
  }

  function spawnShatter(r, c, type) {
    if (studio && (studio.isReducedMotion() || studio.getQuality() === 'low')) return;
    const fx = $('#fxLayer');
    const color = GEM_COLORS[type] || '#fbbf24';
    const sparks = studio && studio.getQuality() === 'medium' ? 4 : 6;
    for (let i = 0; i < sparks; i++) {
      const dot = document.createElement('span');
      dot.className = 'spark-dot';
      dot.style.background = color;
      dot.style.color = color;
      dot.style.left = `${(c + 0.5) * (100 / SIZE)}%`;
      dot.style.top = `${(r + 0.5) * (100 / SIZE)}%`;
      const ang = (Math.PI * 2 * i) / sparks + Math.random() * 0.5;
      const dist = 22 + Math.random() * 26;
      dot.style.setProperty('--dx', `${Math.round(Math.cos(ang) * dist)}px`);
      dot.style.setProperty('--dy', `${Math.round(Math.sin(ang) * dist)}px`);
      fx.appendChild(dot);
      setTimeout(() => dot.remove(), 550);
    }
  }

  function renderBoard(popped = null) {
    const host = $('#board');
    host.innerHTML = '';
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const cell = board[r][c];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tile';
        if (selected && selected.r === r && selected.c === c) btn.classList.add('is-selected');
        if (cursor.r === r && cursor.c === c) btn.classList.add('is-cursor');
        if (cell.power === 'bomb') btn.classList.add('is-power-bomb');
        else if (cell.power === 'rainbow') btn.classList.add('is-power-rainbow');
        if (popped && popped[r][c]) {
          btn.classList.add('is-pop');
          spawnShatter(r, c, cell.type);
        }
        btn.dataset.r = String(r);
        btn.dataset.c = String(c);
        btn.setAttribute('aria-label', `${cell.type} row ${r + 1} col ${c + 1}`);
        btn.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${CHARM_SVG[cell.type]}</svg>` +
          (cell.power === 'bomb' ? '<span class="tile-badge">★</span>' : cell.power === 'rainbow' ? '<span class="tile-badge">🌈</span>' : '');
        host.appendChild(btn);
      }
    }
  }

  function renderHud(combo = 1) {
    $('#hudLevel').textContent = String(level);
    $('#hudMoves').textContent = String(moves);
    $('#hudTarget').textContent = String(target);
    if (score > best) {
      best = score;
      try { localStorage.setItem(BEST_KEY, String(best)); } catch { /* ignore */ }
    }
    if (studio) {
      studio.animateCounter($('#hudScore'), score);
      studio.animateCounter($('#hudBest'), best);
    } else {
      $('#hudScore').textContent = String(score);
      $('#hudBest').textContent = String(best);
    }
    $('#hudCombo').textContent = `x${combo}`;
    const pct = Math.min(100, Math.round((score / target) * 100));
    $('#goalPct').textContent = `${pct}%`;
    $('#goalFill').style.width = `${pct}%`;
  }

  async function resolveMatches(combo = 1) {
    const { matched, runs } = findMatches();
    if (!runs.length) {
      if (!hasValidMove()) {
        createCleanBoard();
        $('#statusMsg').textContent = 'No moves left — board auto-shuffled!';
        renderBoard();
      }
      busy = false;
      checkEndState();
      return;
    }

    const spawnPower = [];
    runs.forEach(cells => {
      if (cells.length >= 5) spawnPower.push({ pos: cells[2], type: board[cells[2][0]][cells[2][1]].type, power: 'rainbow' });
      else if (cells.length === 4) spawnPower.push({ pos: cells[1], type: board[cells[1][0]][cells[1][1]].type, power: 'bomb' });
    });

    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (!matched[r][c]) continue;
        if (board[r][c].power === 'bomb') {
          for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
            if (r + dr >= 0 && r + dr < SIZE && c + dc >= 0 && c + dc < SIZE) matched[r + dr][c + dc] = true;
          }
        } else if (board[r][c].power === 'rainbow') {
          const t = board[r][c].type;
          for (let rr = 0; rr < SIZE; rr++) for (let cc = 0; cc < SIZE; cc++) {
            if (board[rr][cc].type === t) matched[rr][cc] = true;
          }
        }
      }
    }

    let cleared = 0, popR = 0, popC = 0;
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
      if (matched[r][c]) { cleared++; popR = r; popC = c; }
    }
    const gained = cleared * 35 * combo;
    score += gained;
    playNote(440 + combo * 95, 0.1);
    spawnPopup(popR, popC, `+${gained}${combo > 1 ? ` x${combo}!` : ''}`);
    renderBoard(matched);
    renderHud(combo);

    await new Promise(res => setTimeout(res, 230));

    for (let c = 0; c < SIZE; c++) {
      const col = [];
      for (let r = SIZE - 1; r >= 0; r--) if (!matched[r][c]) col.push(board[r][c]);
      while (col.length < SIZE) col.push({ type: randType(), power: null });
      for (let r = SIZE - 1, idx = 0; r >= 0; r--, idx++) board[r][c] = col[idx];
    }

    spawnPower.forEach(({ pos, type, power }) => { board[pos[0]][pos[1]] = { type, power }; });

    renderBoard();
    await new Promise(res => setTimeout(res, 150));
    await resolveMatches(combo + 1);
  }

  async function trySwap(r1, c1, r2, c2) {
    if (busy || paused) return;
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return;
    busy = true;
    selected = null;
    swapCells(r1, c1, r2, c2);
    const { runs } = findMatches();
    if (!runs.length) {
      renderBoard();
      $(`[data-r="${r1}"][data-c="${c1}"]`)?.classList.add('is-shake');
      $(`[data-r="${r2}"][data-c="${c2}"]`)?.classList.add('is-shake');
      playNote(210, 0.08);
      await new Promise(res => setTimeout(res, 250));
      swapCells(r1, c1, r2, c2);
      renderBoard();
      busy = false;
      return;
    }
    moves -= 1;
    $('#statusMsg').textContent = 'Cascade chain active!';
    renderHud(1);
    await resolveMatches(1);
  }

  function checkEndState() {
    if (score >= target) {
      paused = true;
      playNote(660, 0.14);
      setTimeout(() => playNote(880, 0.2), 120);
      if (studio) studio.burstConfetti();
      showOverlay(`🏆 Level ${level} Cleared!`, `You scored <strong>${score}</strong> points with <strong>${moves}</strong> move(s) remaining!`, 'Next Level →', () => {
        level += 1;
        moves = 20 + level * 2;
        target = Math.round(target + 1400 * level * 0.85);
        paused = false;
        createCleanBoard();
        renderHud(1);
        renderBoard();
        $('#overlay').hidden = true;
      });
    } else if (moves <= 0) {
      paused = true;
      playNote(220, 0.2);
      showOverlay('💎 Out of Moves!', `You reached <strong>${score} / ${target}</strong> points on Level ${level}.`, 'Try Again ↻', () => startNewGame());
    }
  }

  function showOverlay(title, desc, btnText, onAction, isMainMenu = false) {
    $('#overlay').hidden = false;
    $('#overlayBox').innerHTML = `
      <div class="v6-menu-hero">
        ${isMainMenu ? `<div class="v6-menu-emblem"><svg viewBox="0 0 48 48" aria-hidden="true">${CHARM_SVG.star}</svg></div>` : ''}
        <span class="v6-menu-kicker">Volume 6 · Crystal Match</span>
        <h2 class="${isMainMenu ? 'v6-menu-title' : ''}">${title}</h2>
      </div>
      <p>${desc}</p>
      <div class="v6-menu-stats"><span class="v6-best-pill">🏆 Best Score: ${best}</span></div>
      <div class="v6-menu-actions">
        <button class="pill pill--accent ${isMainMenu ? 'v6-play-pulse' : ''}" id="ovActionBtn" type="button" style="min-height:42px;padding:8px 26px">${btnText}</button>
      </div>
      ${isMainMenu ? `
      <div class="v6-menu-utils">
        <button type="button" class="v6-util-btn" data-v6-open-settings>⚙ Settings</button>
        <button type="button" class="v6-util-btn" data-v6-toggle-mute aria-pressed="${muted}">${muted ? '🔇 Sound: Off' : '🔊 Sound: On'}</button>
        <button type="button" class="v6-util-btn" id="menuHelpTrigger">❓ How to Play</button>
      </div>` : ''}
      <div class="menu-credit" style="margin-top:10px;font-size:11px;color:#9aa7c5">Created &amp; Developed by P. Prasad</div>
    `;
    $('#ovActionBtn').addEventListener('click', onAction);
    $('#menuHelpTrigger')?.addEventListener('click', () => $('#helpBtn').click());
  }

  function startNewGame() {
    level = 1;
    score = 0;
    moves = 20;
    target = 1200;
    selected = null;
    busy = false;
    paused = false;
    createCleanBoard();
    renderHud(1);
    renderBoard();
    $('#overlay').hidden = true;
    $('#statusMsg').textContent = 'Game active! Match 3+ crystal charms toward 1,200 points.';
  }

  let dragStart = null;
  $('#board').addEventListener('pointerdown', (e) => {
    const tile = e.target.closest('.tile');
    if (!tile || busy || paused) return;
    dragStart = { r: Number(tile.dataset.r), c: Number(tile.dataset.c), x: e.clientX, y: e.clientY };
    cursor = { r: dragStart.r, c: dragStart.c };
  });
  $('#board').addEventListener('pointerup', (e) => {
    if (!dragStart || busy || paused) { dragStart = null; return; }
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    if (Math.hypot(dx, dy) > 18) {
      const nr = Math.abs(dx) > Math.abs(dy) ? dragStart.r : dragStart.r + Math.sign(dy);
      const nc = Math.abs(dx) > Math.abs(dy) ? dragStart.c + Math.sign(dx) : dragStart.c;
      if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE) trySwap(dragStart.r, dragStart.c, nr, nc);
    } else {
      const { r, c } = dragStart;
      if (!selected) { selected = { r, c }; renderBoard(); }
      else if (selected.r === r && selected.c === c) { selected = null; renderBoard(); }
      else if (Math.abs(selected.r - r) + Math.abs(selected.c - c) === 1) trySwap(selected.r, selected.c, r, c);
      else { selected = { r, c }; renderBoard(); }
    }
    dragStart = null;
  });

  document.addEventListener('keydown', (e) => {
    if (paused || busy) return;
    const dirs = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if (dirs[e.key]) {
      e.preventDefault();
      const [dr, dc] = dirs[e.key];
      const nr = Math.max(0, Math.min(SIZE - 1, cursor.r + dr));
      const nc = Math.max(0, Math.min(SIZE - 1, cursor.c + dc));
      if (selected && (Math.abs(selected.r - nr) + Math.abs(selected.c - nc) === 1)) {
        trySwap(selected.r, selected.c, nr, nc);
        cursor = { r: nr, c: nc };
      } else {
        cursor = { r: nr, c: nc };
        renderBoard();
      }
    } else if (e.key === ' ' || e.key === 'Enter') {
      if (document.activeElement?.closest('.topbar')) return;
      e.preventDefault();
      selected = (selected && selected.r === cursor.r && selected.c === cursor.c) ? null : { ...cursor };
      renderBoard();
    }
  });

  $('#pauseBtn').addEventListener('click', () => {
    paused = !paused;
    $('#pauseBtn').textContent = paused ? 'Resume' : 'Pause';
    if (paused) showOverlay('Paused', 'Your crystal board is waiting.', 'Resume', () => {
      paused = false; $('#pauseBtn').textContent = 'Pause'; $('#overlay').hidden = true;
    });
    else $('#overlay').hidden = true;
  });
  $('#restartBtn').addEventListener('click', startNewGame);
  $('#helpBtn').addEventListener('click', () => {
    paused = true;
    showOverlay('How to Play', 'Swap adjacent gems to form lines of 3+. Match 4 for a ★ Star Bomb (3×3 explosion) or 5 for a 🌈 Prism Clear!', 'Play Now ★', () => {
      paused = false; $('#overlay').hidden = true;
    });
  });
  $('#muteBtn').addEventListener('click', () => {
    muted = !muted;
    $('#muteBtn').textContent = muted ? '🔇 Muted' : '🔊 SFX';
    $('#muteBtn').setAttribute('aria-pressed', String(muted));
  });

  populateGemGallery();
  createCleanBoard();
  renderHud(1);
  renderBoard();
  showOverlay('Kawaii Match Puzzle', 'Swap faceted crystal charms on the 8×8 velvet jewel board!', 'Start Game ★', startNewGame, true);
})();
