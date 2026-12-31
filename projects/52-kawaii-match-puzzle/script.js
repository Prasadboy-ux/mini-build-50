/* Kawaii Match Puzzle — 8x8 Match-Three Game (Vanilla ES6+)
 * Created & Developed by P. Prasad · MiniBuild_50 Volume 6
 */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const SIZE = 8;
  const TYPES = ['berry', 'star', 'boba', 'moon', 'frog', 'cloud'];
  const BEST_KEY = 'mb50_kawaii_match3_best_v1';

  const CHARM_SVG = {
    berry: '<circle cx="24" cy="26" r="14" fill="#FF76B4"/><path d="M16 14 L24 8 L32 14 L26 16 L24 12 L22 16 Z" fill="#5ED3A2"/><circle cx="19" cy="25" r="2" fill="#382B47"/><circle cx="29" cy="25" r="2" fill="#382B47"/><path d="M21 29 Q24 32 27 29" fill="none" stroke="#382B47" stroke-width="2" stroke-linecap="round"/>',
    star: '<polygon points="24,6 29,17 41,19 32,27 34,39 24,33 14,39 16,27 7,19 19,17" fill="#FBBF24" stroke="#D97706" stroke-width="1.5"/><circle cx="20" cy="23" r="1.8" fill="#382B47"/><circle cx="28" cy="23" r="1.8" fill="#382B47"/>',
    boba: '<rect x="14" y="15" width="20" height="24" rx="5" fill="#E9D5FF" stroke="#7E22CE" stroke-width="1.5"/><rect x="14" y="15" width="20" height="6" rx="2" fill="#C084FC"/><rect x="22" y="6" width="4" height="10" fill="#FF76B4"/><circle cx="20" cy="34" r="2.2" fill="#382B47"/><circle cx="28" cy="34" r="2.2" fill="#382B47"/><circle cx="24" cy="31" r="2.2" fill="#382B47"/>',
    moon: '<path d="M30 10 A14 14 0 1 0 36 33 A11 11 0 1 1 30 10 Z" fill="#6CC5FF" stroke="#0284C7" stroke-width="1.5"/><circle cx="19" cy="23" r="1.8" fill="#382B47"/><circle cx="23" cy="28" r="1.5" fill="#FF76B4"/>',
    frog: '<circle cx="16" cy="17" r="5" fill="#6EE7B7"/><circle cx="32" cy="17" r="5" fill="#6EE7B7"/><ellipse cx="24" cy="27" rx="14" ry="11" fill="#6EE7B7" stroke="#059669" stroke-width="1.5"/><circle cx="16" cy="17" r="2" fill="#382B47"/><circle cx="32" cy="17" r="2" fill="#382B47"/><path d="M19 29 Q24 33 29 29" fill="none" stroke="#382B47" stroke-width="2" stroke-linecap="round"/>',
    cloud: '<path d="M14 33 H35 A7 7 0 0 0 36 20 A9 9 0 0 0 19 16 A8 8 0 0 0 14 33 Z" fill="#FFFFFF" stroke="#93C5FD" stroke-width="2"/><circle cx="21" cy="26" r="1.7" fill="#382B47"/><circle cx="28" cy="26" r="1.7" fill="#382B47"/>'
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

  function playNote(freq, dur = 0.08) {
    if (muted) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, audioCtx.currentTime);
      g.gain.setValueAtTime(0.09, audioCtx.currentTime);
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
        if (popped && popped[r][c]) btn.classList.add('is-pop');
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
    $('#hudScore').textContent = String(score);
    $('#hudTarget').textContent = String(target);
    if (score > best) {
      best = score;
      try { localStorage.setItem(BEST_KEY, String(best)); } catch { /* ignore */ }
    }
    $('#hudBest').textContent = String(best);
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

    // Power-up expansion & spawning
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

    let cleared = 0;
    let popR = 0, popC = 0;
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
      if (matched[r][c]) { cleared++; popR = r; popC = c; }
    }
    const gained = cleared * 35 * combo;
    score += gained;
    playNote(440 + combo * 95, 0.1);
    spawnPopup(popR, popC, `+${gained}${combo > 1 ? ` x${combo}!` : ''}`);
    renderBoard(matched);
    renderHud(combo);

    await new Promise(res => setTimeout(res, 240));

    // Gravity collapse
    for (let c = 0; c < SIZE; c++) {
      const col = [];
      for (let r = SIZE - 1; r >= 0; r--) {
        if (!matched[r][c]) col.push(board[r][c]);
      }
      while (col.length < SIZE) col.push({ type: randType(), power: null });
      for (let r = SIZE - 1, idx = 0; r >= 0; r--, idx++) board[r][c] = col[idx];
    }

    spawnPower.forEach(({ pos, type, power }) => {
      board[pos[0]][pos[1]] = { type, power };
    });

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
      const b1 = $(`[data-r="${r1}"][data-c="${c1}"]`);
      const b2 = $(`[data-r="${r2}"][data-c="${c2}"]`);
      b1?.classList.add('is-shake');
      b2?.classList.add('is-shake');
      playNote(210, 0.08);
      await new Promise(res => setTimeout(res, 260));
      swapCells(r1, c1, r2, c2);
      renderBoard();
      busy = false;
      return;
    }
    moves -= 1;
    $('#statusMsg').textContent = 'Great swap! Watch the combos cascade!';
    renderHud(1);
    await resolveMatches(1);
  }

  function checkEndState() {
    if (score >= target) {
      paused = true;
      playNote(660, 0.14);
      setTimeout(() => playNote(880, 0.2), 120);
      showOverlay(`🎉 Level ${level} Cleared!`, `You scored ${score} points with ${moves} move(s) remaining!`, 'Next Level →', () => {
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
      showOverlay('🍬 Out of Moves!', `You reached ${score} / ${target} points on Level ${level}. High Score: ${best}`, 'Try Again', () => startNewGame());
    }
  }

  function showOverlay(title, desc, btnText, onAction) {
    $('#overlay').hidden = false;
    $('#overlayBox').innerHTML = `
      <h2>${title}</h2>
      <p>${desc}</p>
      <button class="pill pill--pink" id="ovActionBtn" type="button" style="min-height:42px;padding:8px 20px">${btnText}</button>
    `;
    $('#ovActionBtn').addEventListener('click', onAction);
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
    $('#statusMsg').textContent = 'Game started! Match 3+ charms to reach 1,200 points.';
  }

  // Pointer swipe + click support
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
      if (!selected) {
        selected = { r, c };
        renderBoard();
      } else if (selected.r === r && selected.c === c) {
        selected = null;
        renderBoard();
      } else if (Math.abs(selected.r - r) + Math.abs(selected.c - c) === 1) {
        trySwap(selected.r, selected.c, r, c);
      } else {
        selected = { r, c };
        renderBoard();
      }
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
    if (paused) showOverlay('Paused', 'Take a break! Your puzzle board is waiting.', 'Resume', () => {
      paused = false; $('#pauseBtn').textContent = 'Pause'; $('#overlay').hidden = true;
    });
    else $('#overlay').hidden = true;
  });
  $('#restartBtn').addEventListener('click', startNewGame);
  $('#helpBtn').addEventListener('click', () => {
    paused = true;
    showOverlay('How to Play', 'Swap adjacent charms to make rows or columns of 3+. Match 4 for a Star Bomb or 5 for a Rainbow Clear! Reach the target score before moves run out.', 'Play Now', () => {
      paused = false; $('#overlay').hidden = true;
    });
  });
  $('#muteBtn').addEventListener('click', () => {
    muted = !muted;
    $('#muteBtn').textContent = muted ? 'SFX: Muted' : 'SFX: On';
    $('#muteBtn').setAttribute('aria-pressed', String(muted));
  });

  createCleanBoard();
  renderHud(1);
  renderBoard();
  showOverlay('Kawaii Match Puzzle', 'Match cute pastel charms across 8×8 grids, chain combos, and unlock Star Bombs!', 'Start Game ★', startNewGame);
})();
