/* Bubble Pop Galaxy — Real-Time WebGL2 3D Crystal Orb Shooter (Vanilla ES6+)
 * Renders 3D Fresnel glass spheres, ringed cosmic planet, nebula backdrop, metallic cannon turret,
 * & exploding crystal shards via Vol6WebGL while preserving hex-grid matching & cascade drops.
 * Created & Developed by P. Prasad — "Designed, Built & Developed with passion by P. Prasad."
 */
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
    { id: 0, fill: '#f43f5e', rgb: [0.96, 0.28, 0.48], rim: [1.0, 0.78, 0.88] },
    { id: 1, fill: '#38bdf8', rgb: [0.22, 0.74, 0.98], rim: [0.85, 0.96, 1.0] },
    { id: 2, fill: '#10b981', rgb: [0.12, 0.82, 0.62], rim: [0.78, 1.0, 0.92] },
    { id: 3, fill: '#f59e0b', rgb: [0.98, 0.74, 0.20], rim: [1.0, 0.95, 0.75] },
    { id: 4, fill: '#a855f7', rgb: [0.68, 0.42, 0.98], rim: [0.92, 0.84, 1.0] }
  ];

  const els = {
    canvas: document.getElementById('galaxyCanvas'),
    hudLevel: document.getElementById('hudLevel'),
    hudScore: document.getElementById('hudScore'),
    hudBest: document.getElementById('hudBest'),
    hudRemain: document.getElementById('hudRemain'),
    menuBestPill: document.getElementById('menuBestPill'),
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
      sphere: G.buildSphereMesh(gl, 12, 16),
      dotSphere: G.buildSphereMesh(gl, 7, 10),
      cylinder: G.buildCylinderMesh(gl, 14, 0.85, 1.0),
      torus: G.buildTorusMesh(gl, 22, 10, 1.0, 0.14),
      box: G.buildBoxMesh(gl),
      shard: G.buildGemMesh(gl, 4)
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
      uPattern: gl.getUniformLocation(prog, 'uPattern'),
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
  let lastTs = 0;

  const stars = Array.from({ length: 42 }, () => ({
    x: (Math.random() - 0.5) * 20,
    y: (Math.random() - 0.5) * 22,
    z: -4 - Math.random() * 16,
    s: 0.035 + Math.random() * 0.06
  }));

  const state = {
    started: false, paused: false, ended: false, muted: false,
    level: 1, score: 0,
    bestScore: Number(localStorage.getItem(BEST_KEY) || 0),
    aimAngle: -Math.PI / 2, grid: [], currentColor: 0, nextColor: 1,
    shot: null, particles: [], shotsWithoutPop: 0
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
    osc.connect(g); g.connect(ac.destination);
    osc.start(now); osc.stop(now + dur);
  }

  function cellPos(r, c) {
    const offset = (r % 2) * R;
    return { x: 34 + c * (R * 2) + offset, y: 34 + r * ROW_H };
  }
  function colsInRow(r) { return r % 2 === 1 ? COLS - 1 : COLS; }
  function activeColors() {
    const present = new Set();
    state.grid.forEach(row => row.forEach(cell => { if (cell !== null) present.add(cell); }));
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
      for (let c = 0; c < colsInRow(r); c++) state.grid[r][c] = Math.floor(Math.random() * maxColors);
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
    if (studio) {
      studio.animateCounter(els.hudScore, state.score);
      studio.animateCounter(els.hudBest, state.bestScore);
    } else {
      els.hudScore.textContent = String(state.score);
      els.hudBest.textContent = String(state.bestScore);
    }
    if (els.menuBestPill) els.menuBestPill.textContent = `🏆 Best Score: ${state.bestScore}`;
    els.hudRemain.textContent = String(countRemaining());
    els.btnStartPause.textContent = !state.started ? 'Start' : state.paused ? 'Resume' : 'Pause';
  }

  function neighbors(r, c) {
    const even = r % 2 === 0;
    const dirs = even
      ? [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]]
      : [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]];
    return dirs.map(([dr, dc]) => [r + dr, c + dc]).filter(([nr, nc]) => nr >= 0 && nr < MAX_ROWS && nc >= 0 && nc < colsInRow(nr));
  }

  function spawnPopBurst(x, y, colObj) {
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      state.particles.push({ x, y, vx: Math.cos(a) * 110, vy: Math.sin(a) * 110, life: 0.7, rgb: colObj.rgb, rim: colObj.rim });
    }
  }

  function snapShotToGrid(sx, sy, color) {
    let best = { r: 0, c: 0, d: Infinity };
    for (let r = 0; r < MAX_ROWS; r++) {
      for (let c = 0; c < colsInRow(r); c++) {
        if (state.grid[r][c] !== null) continue;
        const p = cellPos(r, c);
        const d = Math.hypot(p.x - sx, p.y - sy);
        if (d < best.d) best = { r, c, d };
      }
    }
    state.grid[best.r][best.c] = color;

    const visited = new Set([`${best.r},${best.c}`]);
    const queue = [[best.r, best.c]];
    const cluster = [];
    while (queue.length) {
      const [cr, cc] = queue.shift();
      cluster.push([cr, cc]);
      neighbors(cr, cc).forEach(([nr, nc]) => {
        const key = `${nr},${nc}`;
        if (!visited.has(key) && state.grid[nr][nc] === color) { visited.add(key); queue.push([nr, nc]); }
      });
    }

    if (cluster.length >= 3) {
      state.shotsWithoutPop = 0;
      cluster.forEach(([cr, cc]) => {
        const pos = cellPos(cr, cc);
        spawnPopBurst(pos.x, pos.y, COLORS[color]);
        state.grid[cr][cc] = null;
      });
      state.score += cluster.length * 15;

      const anchored = new Set();
      const q2 = [];
      for (let c = 0; c < colsInRow(0); c++) if (state.grid[0][c] !== null) { anchored.add(`0,${c}`); q2.push([0, c]); }
      while (q2.length) {
        const [cr, cc] = q2.shift();
        neighbors(cr, cc).forEach(([nr, nc]) => {
          const key = `${nr},${nc}`;
          if (!anchored.has(key) && state.grid[nr][nc] !== null) { anchored.add(key); q2.push([nr, nc]); }
        });
      }
      let dropped = 0;
      for (let r = 0; r < MAX_ROWS; r++) {
        for (let c = 0; c < colsInRow(r); c++) {
          if (state.grid[r][c] !== null && !anchored.has(`${r},${c}`)) {
            const pos = cellPos(r, c);
            spawnPopBurst(pos.x, pos.y, COLORS[state.grid[r][c]]);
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
      if (state.shotsWithoutPop >= 6) { state.shotsWithoutPop = 0; addCeilingRow(); }
    }

    if (state.score > state.bestScore) {
      state.bestScore = state.score;
      localStorage.setItem(BEST_KEY, String(state.bestScore));
    }

    for (let r = 0; r < MAX_ROWS; r++) {
      for (let c = 0; c < colsInRow(r); c++) {
        if (state.grid[r][c] !== null && cellPos(r, c).y + R >= DANGER_Y) { endGame(false); return; }
      }
    }

    if (countRemaining() === 0) {
      state.score += 150 * state.level;
      if (state.score > state.bestScore) { state.bestScore = state.score; localStorage.setItem(BEST_KEY, String(state.bestScore)); }
      if (state.level >= 3) { endGame(true); return; }
      if (studio) studio.burstConfetti();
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
      for (let c = 0; c < colsInRow(r); c++) state.grid[r][c] = c < colsInRow(r - 1) ? state.grid[r - 1][c] : null;
    }
    const maxColors = Math.min(COLORS.length, 3 + state.level - 1);
    for (let c = 0; c < colsInRow(0); c++) state.grid[0][c] = Math.floor(Math.random() * maxColors);
  }

  function fireBubble() {
    if (!state.started || state.paused || state.ended || state.shot) return;
    const speed = 640;
    state.shot = {
      x: SHOOTER_X, y: SHOOTER_Y,
      vx: Math.cos(state.aimAngle) * speed, vy: Math.sin(state.aimAngle) * speed, color: state.currentColor
    };
    playTone(460, 0.08, 'sine', 0.07, 740);
  }

  function endGame(won) {
    state.ended = true; state.paused = true;
    els.endOverlay.hidden = false;
    if (won) {
      els.endBadge.textContent = '3D Sectors Cleared!';
      els.endTitle.textContent = 'Galaxy Champion!';
      els.endBody.textContent = 'Every crystal orb cluster across all 3 sectors shattered cleanly!';
      playTone(587.33, 0.25, 'triangle', 0.1, 1174.66);
      if (studio) studio.burstConfetti();
    } else {
      els.endBadge.textContent = 'Game Over';
      els.endTitle.textContent = 'Nebula Overflow!';
      els.endBody.textContent = 'Crystal orbs drifted past the orbital safety barrier.';
      playTone(240, 0.22, 'sawtooth', 0.07, 130);
    }
    els.endStats.innerHTML = `
      <span class="end-chip">Score: ${state.score}</span>
      <span class="end-chip">Best: ${state.bestScore}</span>
      <span class="end-chip">Sector: ${state.level} / 3</span>`;
    updateHud();
  }

  function update(dt) {
    state.particles = state.particles.filter(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; return p.life > 0; });
    if (state.shot) {
      const s = state.shot;
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.x <= R + 4) { s.x = R + 4; s.vx = Math.abs(s.vx); }
      if (s.x >= W - R - 4) { s.x = W - R - 4; s.vx = -Math.abs(s.vx); }
      let hit = s.y <= 34;
      if (!hit) {
        outer: for (let r = 0; r < MAX_ROWS; r++) {
          for (let c = 0; c < colsInRow(r); c++) {
            if (state.grid[r][c] === null) continue;
            const pos = cellPos(r, c);
            if (Math.hypot(pos.x - s.x, pos.y - s.y) <= R * 1.86) { hit = true; break outer; }
          }
        }
      }
      if (hit) {
        const col = s.color, sx = s.x, sy = s.y;
        state.shot = null;
        snapShotToGrid(sx, sy, col);
      }
    }
  }

  function wx(x) { return (x - W / 2) / 56; }
  function wy(y) { return -(y - H / 2) / 56; }

  function drawMesh(mesh, m, col, acc, spec = 0.85, fres = 0.65, em = 0.08, alpha = 1.0, pattern = 0.0, caustic = 0.0) {
    gl.uniformMatrix4fv(uLoc.uModel, false, m);
    gl.uniform3fv(uLoc.uColor, col);
    gl.uniform3fv(uLoc.uAccent, acc);
    gl.uniform1f(uLoc.uSpecular, spec);
    gl.uniform1f(uLoc.uFresnel, fres);
    gl.uniform1f(uLoc.uEmissive, em);
    gl.uniform1f(uLoc.uCaustic, caustic);
    if (uLoc.uPattern) gl.uniform1f(uLoc.uPattern, pattern);
    gl.uniform1f(uLoc.uAlpha, alpha);
    gl.bindVertexArray(mesh.vao);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }

  function drawWebGL(nowSec) {
    const G = window.Vol6WebGL;
    if (!gl || !G) return;
    const dpr = studio ? studio.getDpr() : 1.5;
    const cw = Math.round(els.canvas.clientWidth * dpr) || 520;
    const ch = Math.round(els.canvas.clientHeight * dpr) || 620;
    if (els.canvas.width !== cw || els.canvas.height !== ch) { els.canvas.width = cw; els.canvas.height = ch; }
    gl.viewport(0, 0, cw, ch);
    gl.clearColor(0.05, 0.05, 0.14, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(prog);

    const proj = G.mat4Perspective((44 * Math.PI) / 180, cw / Math.max(1, ch), 0.1, 80);
    const view = G.mat4Transform(0, 0, -13.6, 1, 1, 1);
    gl.uniformMatrix4fv(uLoc.uProj, false, proj);
    gl.uniformMatrix4fv(uLoc.uView, false, view);
    gl.uniform3f(uLoc.uCamPos, 0, 0, 13.6);
    gl.uniform3f(uLoc.uLightDir, 0.45, 0.8, 0.65);
    gl.uniform3f(uLoc.uFogColor, 0.05, 0.05, 0.14);
    gl.uniform1f(uLoc.uTime, nowSec);

    // 1. Cosmic Nebula Clouds + Distant 3D Ringed Gas Planet
    drawMesh(meshes.sphere, G.mat4Transform(3.2, -1.6, -15.0, 2.2, 2.2, 1.2), [0.32, 0.24, 0.62], [0.95, 0.55, 0.85], 0.3, 0.85, 0.18, 0.92, 3.0, 0.4);
    drawMesh(meshes.torus, G.mat4Transform(3.2, -1.6, -15.0, 3.4, 0.7, 3.4, 0.45, nowSec * 0.1, -0.32), [0.82, 0.68, 0.98], [0.5, 0.85, 1.0], 0.6, 0.6, 0.22, 0.72);
    drawMesh(meshes.sphere, G.mat4Transform(-3.6, 1.4, -17.0, 3.2, 3.2, 0.6), [0.16, 0.22, 0.48], [0.38, 0.72, 0.98], 0.1, 0.5, 0.24, 0.28, 3.0, 0.6);

    stars.forEach((st, i) => {
      drawMesh(meshes.dotSphere, G.mat4Transform(st.x, st.y, st.z, st.s, st.s, st.s), [0.88, 0.92, 1], [0.65, 0.82, 1], 0.5, 0.8, 0.5 + 0.3 * Math.sin(nowSec * 2 + i));
    });

    // 2. Danger barrier laser rail
    drawMesh(meshes.box, G.mat4Transform(0, wy(DANGER_Y), 0, 4.7, 0.024, 0.04), [0.98, 0.28, 0.48], [1, 0.6, 0.7], 0.8, 0.7, 0.65, 0.78);

    // 3. Hex-grid 3D Fresnel glass spheres
    const rad = R / 57;
    for (let r = 0; r < MAX_ROWS; r++) {
      for (let c = 0; c < colsInRow(r); c++) {
        const val = state.grid[r][c];
        if (val === null) continue;
        const p = cellPos(r, c);
        const col = COLORS[val];
        drawMesh(meshes.sphere, G.mat4Transform(wx(p.x), wy(p.y), 0, rad, rad, rad), col.rgb, col.rim, 1.0, 0.92, 0.1, 0.96);
      }
    }

    // 4. 3D Dotted Trajectory Preview Spheres
    let ax = SHOOTER_X, ay = SHOOTER_Y, vx = Math.cos(state.aimAngle), vy = Math.sin(state.aimAngle);
    for (let step = 0; step < 16; step++) {
      ax += vx * 26; ay += vy * 26;
      if (ax < R + 4) { ax = R + 4; vx = -vx; }
      if (ax > W - R - 4) { ax = W - R - 4; vx = -vx; }
      if (ay < 60) break;
      drawMesh(meshes.dotSphere, G.mat4Transform(wx(ax), wy(ay), 0.1, 0.055, 0.055, 0.055), [0.9, 0.95, 1], [1, 1, 1], 0.5, 0.6, 0.45, 0.65);
    }

    // 5. 3D Metallic Cylindrical Cannon + Gyro Torus Ring + Orbs
    const turretAngle = state.aimAngle + Math.PI / 2;
    drawMesh(meshes.torus, G.mat4Transform(wx(SHOOTER_X), wy(SHOOTER_Y), -0.18, 0.52, 0.52, 0.52, Math.PI / 2, 0, nowSec * 0.6), [0.62, 0.70, 0.88], [0.5, 0.85, 1], 1.0, 0.55, 0.12);
    drawMesh(meshes.cylinder, G.mat4Transform(wx(SHOOTER_X), wy(SHOOTER_Y), -0.1, 0.14, 0.54, 0.14, 0, 0, -turretAngle), [0.60, 0.68, 0.86], [0.9, 0.95, 1], 1.0, 0.45, 0.08);

    const curC = COLORS[state.currentColor];
    drawMesh(meshes.sphere, G.mat4Transform(wx(SHOOTER_X), wy(SHOOTER_Y), 0.15, rad, rad, rad), curC.rgb, curC.rim, 1.0, 0.92, 0.14, 0.98);

    const nxtC = COLORS[state.nextColor];
    drawMesh(meshes.sphere, G.mat4Transform(wx(56), wy(H - 30), 0.1, rad * 0.76, rad * 0.76, rad * 0.76), nxtC.rgb, nxtC.rim, 1.0, 0.92, 0.12, 0.95);

    if (state.shot) {
      const shC = COLORS[state.shot.color];
      drawMesh(meshes.sphere, G.mat4Transform(wx(state.shot.x), wy(state.shot.y), 0.15, rad, rad, rad), shC.rgb, shC.rim, 1.0, 0.94, 0.18, 0.98);
    }

    // 6. 3D Exploding Crystal Shards
    state.particles.forEach(p => {
      drawMesh(meshes.shard, G.mat4Transform(wx(p.x), wy(p.y), 0.25, 0.15, 0.15, 0.15, nowSec * 6, nowSec * 4, 0), p.rgb, p.rim, 1.0, 0.9, 0.42, Math.max(0, p.life));
    });
  }

  function frame(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.04, (ts - lastTs) / 1000);
    lastTs = ts;
    if (state.started && !state.paused && !state.ended) update(dt);
    drawWebGL(ts / 1000);
    rafId = requestAnimationFrame(frame);
  }

  function aimAtClient(evt) {
    const rect = els.canvas.getBoundingClientRect();
    const x = ((evt.clientX - rect.left) / rect.width) * W;
    const y = ((evt.clientY - rect.top) / rect.height) * H;
    state.aimAngle = Math.max(-Math.PI + 0.18, Math.min(-0.18, Math.atan2(y - SHOOTER_Y, x - SHOOTER_X)));
  }

  function startGame() {
    state.started = true; state.paused = false; state.ended = false;
    els.startOverlay.hidden = true; els.pauseOverlay.hidden = true; els.endOverlay.hidden = true;
    updateHud();
  }

  function restartGame() {
    state.score = 0; initLevel(1); startGame();
  }

  studio = window.Vol6Studio ? window.Vol6Studio.initStudio({
    num: 58, slug: '58-bubble-pop-galaxy', title: 'Bubble Pop Galaxy 3D',
    backend: 'webgl2-3d',
    backendLabel: 'WebGL2 3D',
    controlsHint: 'Aim Pointer or ←/→ · Space/Tap Shoot · Q Swap Next · P Pause · M Mute'
  }) : null;

  initWebGL();

  els.canvas.addEventListener('pointermove', aimAtClient);
  els.canvas.addEventListener('pointerdown', evt => { aimAtClient(evt); fireBubble(); });
  els.btnOverlayStart.addEventListener('click', startGame);
  els.btnStartPause.addEventListener('click', () => {
    if (!state.started) return startGame();
    if (state.ended) return;
    state.paused = !state.paused; els.pauseOverlay.hidden = !state.paused; updateHud();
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
    els.btnMute.textContent = state.muted ? '🔇 Muted' : '🔊 SFX';
    els.btnMute.setAttribute('aria-pressed', String(state.muted));
  });
  els.btnHelp.addEventListener('click', () => { state.paused = true; els.startOverlay.hidden = false; });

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
