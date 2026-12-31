(() => {
  'use strict';

  const BEST_KEY = 'mb50_bubble_galaxy_best_v1';
  const W = 520;
  const H = 620;
  const R = 21;
  const ROW_H = R * 1.732;
  const COLS = 11;
  const MAX_ROWS = 12;
  const DANGER_Y = H - 102;
  const SHOOTER_X = W / 2;
  const SHOOTER_Y = H - 46;

  const COLORS = [
    { id: 0, fill: '#ff7fb6', hi: '#ffd4e7', name: 'Rose' },
    { id: 1, fill: '#6fd3ff', hi: '#dcf4ff', name: 'Sky' },
    { id: 2, fill: '#5ee3b7', hi: '#dbfff2', name: 'Mint' },
    { id: 3, fill: '#ffd466', hi: '#fff4cf', name: 'Star' },
    { id: 4, fill: '#b492ff', hi: '#eee4ff', name: 'Nova' }
  ];

  const els = {
    canvas: document.getElementById('galaxyCanvas'),
    hudLevel: document.getElementById('hudLevel'),
    hudScore: document.getElementById('hudScore'),
    hudBest: document.getElementById('hudBest'),
    hudRemain: document.getElementById('hudRemain'),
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
    btnSwap: document.getElementById('btnSwap'),
    btnOverlayStart: document.getElementById('btnOverlayStart'),
    btnResume: document.getElementById('btnResume'),
    btnPauseRestart: document.getElementById('btnPauseRestart'),
    btnEndRestart: document.getElementById('btnEndRestart'),
    btnAimLeft: document.getElementById('btnAimLeft'),
    btnAimRight: document.getElementById('btnAimRight'),
    btnFire: document.getElementById('btnFire')
  };

  const ctx = els.canvas.getContext('2d');
  let audioCtx = null;
  let rafId = null;
  let lastTs = 0;

  const stars = Array.from({ length: 40 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    r: 1 + Math.random() * 2.2,
    phase: Math.random() * Math.PI * 2
  }));

  const state = {
    started: false,
    paused: false,
    ended: false,
    muted: false,
    level: 1,
    score: 0,
    bestScore: Number(localStorage.getItem(BEST_KEY) || 0),
    aimAngle: -Math.PI / 2,
    grid: [],
    currentColor: 0,
    nextColor: 1,
    shot: null,
    particles: [],
    shotsWithoutPop: 0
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

  function playTone(freq, dur = 0.08, type = 'sine', vol = 0.07, slide = null) {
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

  function cellPos(r, c) {
    const offset = (r % 2) * R;
    return {
      x: 34 + c * (R * 2) + offset,
      y: 34 + r * ROW_H
    };
  }

  function colsInRow(r) {
    return r % 2 === 1 ? COLS - 1 : COLS;
  }

  function activeColors() {
    const present = new Set();
    state.grid.forEach(row => row.forEach(cell => {
      if (cell !== null) present.add(cell);
    }));
    const list = Array.from(present);
    return list.length ? list : [0, 1, 2];
  }

  function pickColor() {
    const list = activeColors();
    return list[Math.floor(Math.random() * list.length)];
  }

  function initLevel(lvl) {
    state.level = lvl;
    state.grid = Array.from({ length: MAX_ROWS }, () => Array(COLS).fill(null));
    const fillRows = 3 + lvl;
    const maxColors = Math.min(COLORS.length, 3 + lvl - 1);
    for (let r = 0; r < fillRows; r++) {
      const limit = colsInRow(r);
      for (let c = 0; c < limit; c++) {
        state.grid[r][c] = Math.floor(Math.random() * maxColors);
      }
    }
    state.shot = null;
    state.shotsWithoutPop = 0;
    state.currentColor = pickColor();
    state.nextColor = pickColor();
    updateHud();
  }

  function countRemaining() {
    let n = 0;
    state.grid.forEach(row => row.forEach(v => { if (v !== null) n++; }));
    return n;
  }

  function updateHud() {
    els.hudLevel.textContent = `${state.level} / 3`;
    els.hudScore.textContent = String(state.score);
    els.hudBest.textContent = String(state.bestScore);
    els.hudRemain.textContent = String(countRemaining());
    els.btnStartPause.textContent = !state.started ? 'Start' : state.paused ? 'Resume' : 'Pause';
  }

  function neighbors(r, c) {
    const even = r % 2 === 0;
    const dirs = even
      ? [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]]
      : [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]];
    return dirs
      .map(([dr, dc]) => [r + dr, c + dc])
      .filter(([nr, nc]) => nr >= 0 && nr < MAX_ROWS && nc >= 0 && nc < colsInRow(nr));
  }

  function spawnPopBurst(x, y, fill) {
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      state.particles.push({ x, y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, life: 0.7, fill });
    }
  }

  function snapShotToGrid(sx, sy, color) {
    let best = { r: 0, c: 0, d: Infinity };
    for (let r = 0; r < MAX_ROWS; r++) {
      const limit = colsInRow(r);
      for (let c = 0; c < limit; c++) {
        if (state.grid[r][c] !== null) continue;
        const p = cellPos(r, c);
        const d = Math.hypot(p.x - sx, p.y - sy);
        if (d < best.d) best = { r, c, d };
      }
    }
    state.grid[best.r][best.c] = color;

    // BFS match of same color
    const visited = new Set([`${best.r},${best.c}`]);
    const queue = [[best.r, best.c]];
    const cluster = [];
    while (queue.length) {
      const [cr, cc] = queue.shift();
      cluster.push([cr, cc]);
      neighbors(cr, cc).forEach(([nr, nc]) => {
        const key = `${nr},${nc}`;
        if (!visited.has(key) && state.grid[nr][nc] === color) {
          visited.add(key);
          queue.push([nr, nc]);
        }
      });
    }

    if (cluster.length >= 3) {
      state.shotsWithoutPop = 0;
      cluster.forEach(([cr, cc]) => {
        const pos = cellPos(cr, cc);
        spawnPopBurst(pos.x, pos.y, COLORS[color].fill);
        state.grid[cr][cc] = null;
      });
      state.score += cluster.length * 15;

      // Drop disconnected clusters
      const anchored = new Set();
      const q2 = [];
      for (let c = 0; c < colsInRow(0); c++) {
        if (state.grid[0][c] !== null) {
          anchored.add(`0,${c}`);
          q2.push([0, c]);
        }
      }
      while (q2.length) {
        const [cr, cc] = q2.shift();
        neighbors(cr, cc).forEach(([nr, nc]) => {
          const key = `${nr},${nc}`;
          if (!anchored.has(key) && state.grid[nr][nc] !== null) {
            anchored.add(key);
            q2.push([nr, nc]);
          }
        });
      }
      let dropped = 0;
      for (let r = 0; r < MAX_ROWS; r++) {
        for (let c = 0; c < colsInRow(r); c++) {
          if (state.grid[r][c] !== null && !anchored.has(`${r},${c}`)) {
            const pos = cellPos(r, c);
            spawnPopBurst(pos.x, pos.y, COLORS[state.grid[r][c]].fill);
            state.grid[r][c] = null;
            dropped++;
          }
        }
      }
      state.score += dropped * 25;
      playTone(620, 0.12, 'triangle', 0.08, 1020);
    } else {
      state.shotsWithoutPop += 1;
      playTone(340, 0.06, 'sine', 0.05, 290);
      if (state.shotsWithoutPop >= 6) {
        state.shotsWithoutPop = 0;
        addCeilingRow();
      }
    }

    if (state.score > state.bestScore) {
      state.bestScore = state.score;
      localStorage.setItem(BEST_KEY, String(state.bestScore));
    }

    // Check loss (bubbles crossed danger line)
    for (let r = 0; r < MAX_ROWS; r++) {
      for (let c = 0; c < colsInRow(r); c++) {
        if (state.grid[r][c] !== null && cellPos(r, c).y + R >= DANGER_Y) {
          endGame(false);
          return;
        }
      }
    }

    // Check stage clear / win
    if (countRemaining() === 0) {
      state.score += 150 * state.level;
      if (state.score > state.bestScore) {
        state.bestScore = state.score;
        localStorage.setItem(BEST_KEY, String(state.bestScore));
      }
      if (state.level >= 3) {
        endGame(true);
        return;
      }
      initLevel(state.level + 1);
    } else {
      const avail = activeColors();
      if (!avail.includes(state.nextColor)) state.nextColor = pickColor();
      state.currentColor = state.nextColor;
      state.nextColor = pickColor();
    }
    updateHud();
  }

  function addCeilingRow() {
    for (let r = MAX_ROWS - 1; r > 0; r--) {
      for (let c = 0; c < colsInRow(r); c++) {
        state.grid[r][c] = c < colsInRow(r - 1) ? state.grid[r - 1][c] : null;
      }
    }
    const maxColors = Math.min(COLORS.length, 3 + state.level - 1);
    for (let c = 0; c < colsInRow(0); c++) {
      state.grid[0][c] = Math.floor(Math.random() * maxColors);
    }
  }

  function fireBubble() {
    if (!state.started || state.paused || state.ended || state.shot) return;
    const speed = 640;
    state.shot = {
      x: SHOOTER_X,
      y: SHOOTER_Y,
      vx: Math.cos(state.aimAngle) * speed,
      vy: Math.sin(state.aimAngle) * speed,
      color: state.currentColor
    };
    playTone(460, 0.08, 'sine', 0.07, 740);
  }

  function endGame(won) {
    state.ended = true;
    state.paused = true;
    els.endOverlay.hidden = false;
    if (won) {
      els.endBadge.textContent = 'Galaxy Cleared!';
      els.endTitle.textContent = 'Galaxy Champion!';
      els.endBody.textContent = 'Every star-bubble constellation across 3 galaxies popped!';
      playTone(587.33, 0.25, 'triangle', 0.1, 1174.66);
    } else {
      els.endBadge.textContent = 'Game Over';
      els.endTitle.textContent = 'Nebula Overflow!';
      els.endBody.textContent = 'The bubbles drifted past the orbital safety line. Launch another run!';
      playTone(240, 0.22, 'sawtooth', 0.07, 130);
    }
    els.endStats.innerHTML = `
      <span class="end-chip">Score: ${state.score}</span>
      <span class="end-chip">Best: ${state.bestScore}</span>
      <span class="end-chip">Galaxy: ${state.level} / 3</span>
    `;
    updateHud();
  }

  function drawBubble(x, y, colIdx) {
    const col = COLORS[colIdx] || COLORS[0];
    ctx.save();
    ctx.fillStyle = col.fill;
    ctx.beginPath();
    ctx.arc(x, y, R - 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = col.hi;
    ctx.beginPath();
    ctx.arc(x - R * 0.3, y - R * 0.3, R * 0.28, 0, Math.PI * 2);
    ctx.fill();

    // Kawaii face dots
    ctx.fillStyle = 'rgba(34, 24, 58, 0.72)';
    ctx.beginPath();
    ctx.arc(x - 5, y + 1, 2, 0, Math.PI * 2);
    ctx.arc(x + 5, y + 1, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function update(dt) {
    state.particles = state.particles.filter(p => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      return p.life > 0;
    });

    if (state.shot) {
      const s = state.shot;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.x <= R + 4) { s.x = R + 4; s.vx = Math.abs(s.vx); }
      if (s.x >= W - R - 4) { s.x = W - R - 4; s.vx = -Math.abs(s.vx); }

      let hit = s.y <= 34;
      if (!hit) {
        outer: for (let r = 0; r < MAX_ROWS; r++) {
          for (let c = 0; c < colsInRow(r); c++) {
            if (state.grid[r][c] === null) continue;
            const pos = cellPos(r, c);
            if (Math.hypot(pos.x - s.x, pos.y - s.y) <= R * 1.86) {
              hit = true;
              break outer;
            }
          }
        }
      }
      if (hit) {
        const col = s.color;
        const sx = s.x;
        const sy = s.y;
        state.shot = null;
        snapShotToGrid(sx, sy, col);
      }
    }
  }

  function draw(nowSec) {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#1f194d');
    grad.addColorStop(0.6, '#2e2469');
    grad.addColorStop(1, '#462e78');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Twinkling stars
    stars.forEach(st => {
      ctx.fillStyle = `rgba(255, 255, 255, ${0.35 + 0.4 * Math.sin(nowSec * 2 + st.phase)})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Danger line
    ctx.save();
    ctx.setLineDash([7, 7]);
    ctx.strokeStyle = 'rgba(255, 126, 178, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, DANGER_Y);
    ctx.lineTo(W, DANGER_Y);
    ctx.stroke();
    ctx.restore();

    // Grid bubbles
    for (let r = 0; r < MAX_ROWS; r++) {
      for (let c = 0; c < colsInRow(r); c++) {
        if (state.grid[r][c] !== null) {
          const p = cellPos(r, c);
          drawBubble(p.x, p.y, state.grid[r][c]);
        }
      }
    }

    // Dotted trajectory aim guide
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.setLineDash([5, 7]);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    let ax = SHOOTER_X;
    let ay = SHOOTER_Y;
    let vx = Math.cos(state.aimAngle);
    let vy = Math.sin(state.aimAngle);
    ctx.moveTo(ax, ay);
    for (let step = 0; step < 36; step++) {
      ax += vx * 12;
      ay += vy * 12;
      if (ax < R + 4) { ax = R + 4; vx = -vx; }
      if (ax > W - R - 4) { ax = W - R - 4; vx = -vx; }
      ctx.lineTo(ax, ay);
      if (ay < 60) break;
    }
    ctx.stroke();
    ctx.restore();

    // Moving shot
    if (state.shot) drawBubble(state.shot.x, state.shot.y, state.shot.color);

    // Next preview & active shooter bubble
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('NEXT', 40, H - 56);
    drawBubble(56, H - 30, state.nextColor);
    drawBubble(SHOOTER_X, SHOOTER_Y, state.currentColor);

    // Particles
    state.particles.forEach(p => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.fill;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function frame(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.04, (ts - lastTs) / 1000);
    lastTs = ts;
    if (state.started && !state.paused && !state.ended) {
      update(dt);
    }
    draw(ts / 1000);
    rafId = requestAnimationFrame(frame);
  }

  function aimAtClient(evt) {
    const rect = els.canvas.getBoundingClientRect();
    const x = ((evt.clientX - rect.left) / rect.width) * W;
    const y = ((evt.clientY - rect.top) / rect.height) * H;
    const ang = Math.atan2(y - SHOOTER_Y, x - SHOOTER_X);
    state.aimAngle = Math.max(-Math.PI + 0.18, Math.min(-0.18, ang));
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
    state.score = 0;
    initLevel(1);
    startGame();
  }

  els.canvas.addEventListener('pointermove', aimAtClient);
  els.canvas.addEventListener('pointerdown', evt => {
    aimAtClient(evt);
    fireBubble();
  });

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
  els.btnSwap.addEventListener('click', () => {
    [state.currentColor, state.nextColor] = [state.nextColor, state.currentColor];
    playTone(620, 0.05, 'sine', 0.05, 760);
  });

  els.btnAimLeft.addEventListener('click', () => { state.aimAngle = Math.max(-Math.PI + 0.18, state.aimAngle - 0.12); });
  els.btnAimRight.addEventListener('click', () => { state.aimAngle = Math.min(-0.18, state.aimAngle + 0.12); });
  els.btnFire.addEventListener('click', fireBubble);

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
    if (k === 'arrowleft') state.aimAngle = Math.max(-Math.PI + 0.18, state.aimAngle - 0.08);
    else if (k === 'arrowright') state.aimAngle = Math.min(-0.18, state.aimAngle + 0.08);
    else if (k === ' ') { evt.preventDefault(); fireBubble(); }
    else if (k === 'q') els.btnSwap.click();
    else if (k === 'p') els.btnStartPause.click();
    else if (k === 'm') els.btnMute.click();
  });

  initLevel(1);
  rafId = requestAnimationFrame(frame);
  window.addEventListener('beforeunload', () => cancelAnimationFrame(rafId));
})();
