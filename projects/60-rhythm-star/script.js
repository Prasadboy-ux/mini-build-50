/* Rhythm Star — Real-Time WebGL2 3D Perspective Concert Stage (Vanilla ES6+)
 * Renders 3D tilted note runway (pattern 2 beat grid), stage truss, volumetric spotlight cones,
 * speaker towers, torus receptors, crowd lightsticks & beveled 3D star gems via Vol6WebGL.
 * Created & Developed by P. Prasad — "Designed, Built & Developed with passion by P. Prasad."
 */
(() => {
  'use strict';

  const BEST_KEY = 'mb50_rhythm_star_best_v1';
  const TRAVEL_SEC = 1.7;

  const LANE_RGB = [
    [0.98, 0.30, 0.56],
    [0.24, 0.76, 0.98],
    [0.22, 0.84, 0.64],
    [0.98, 0.75, 0.20]
  ];
  const KEY_MAP = { d: 0, f: 1, j: 2, k: 3 };
  const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];

  const TRACKS = [
    { id: 'starlight', name: 'Sugar Starlight', bpm: 96, beats: 32, diff: 'Easy', pattern: [0, 1, 2, 3, 2, 1, 0, 2] },
    { id: 'candy', name: 'Pastel Candy Rush', bpm: 118, beats: 44, diff: 'Medium', pattern: [0, 2, 1, 3, 0, 1, 3, 2] },
    { id: 'galaxy', name: 'Galaxy Encore Pop', bpm: 138, beats: 56, diff: 'Hard', pattern: [0, 3, 1, 2, 3, 0, 2, 1] }
  ];

  const els = {
    canvas: document.getElementById('rhythmCanvas'),
    trackPicker: document.getElementById('trackPicker'),
    judgeBanner: document.getElementById('judgeBanner'),
    hudScore: document.getElementById('hudScore'),
    hudBest: document.getElementById('hudBest'),
    hudCombo: document.getElementById('hudCombo'),
    hudAcc: document.getElementById('hudAcc'),
    hpFill: document.getElementById('hpFill'),
    menuBestPill: document.getElementById('menuBestPill'),
    rankMedal: document.getElementById('rankMedal'),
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
    lanePads: Array.from(document.querySelectorAll('.lane-pad'))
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
      quad: G.buildQuadMesh(gl),
      box: G.buildBoxMesh(gl),
      cone: G.buildCylinderMesh(gl, 16, 0.16, 1.0),
      torus: G.buildTorusMesh(gl, 22, 10, 1.0, 0.2),
      gem: G.buildGemMesh(gl, 5),
      orb: G.buildSphereMesh(gl, 12, 16)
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

  let bestMap = {};
  try { bestMap = JSON.parse(localStorage.getItem(BEST_KEY) || '{}'); } catch { bestMap = {}; }

  const crowd = Array.from({ length: 16 }, (_, i) => ({
    x: -6.8 + i * 0.9,
    z: -16.5 - (i % 3) * 1.2,
    phase: i * 0.65,
    rgb: LANE_RGB[i % 4]
  }));

  const state = {
    trackIdx: 0, started: false, paused: false, ended: false, muted: false,
    songTime: 0, lastFrameMs: 0, lastBeatPlayed: -1,
    notes: [], sparks: [], laneFlash: [0, 0, 0, 0],
    score: 0, combo: 0, maxCombo: 0, hp: 100,
    hits: 0, totalJudged: 0, totalWeight: 0, durationSec: 20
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

  function playSynth(freq, dur = 0.14, type = 'triangle', vol = 0.06) {
    const ac = getAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g); g.connect(ac.destination);
    osc.start(now); osc.stop(now + dur);
  }

  function buildTrack(idx) {
    state.trackIdx = idx;
    const tr = TRACKS[idx];
    const secPerBeat = 60 / tr.bpm;
    state.notes = [];
    for (let b = 2; b < tr.beats; b++) {
      state.notes.push({ beat: b, time: b * secPerBeat, lane: tr.pattern[(b + idx) % tr.pattern.length], hit: false, missed: false });
    }
    state.durationSec = (tr.beats + 2) * secPerBeat;
    state.songTime = 0; state.lastBeatPlayed = -1;
    state.score = 0; state.combo = 0; state.maxCombo = 0; state.hp = 100;
    state.hits = 0; state.totalJudged = 0; state.totalWeight = 0; state.sparks = [];
    els.judgeBanner.textContent = tr.name.toUpperCase();
    renderTrackPicker();
    updateHud();
  }

  function renderTrackPicker() {
    els.trackPicker.innerHTML = '';
    TRACKS.forEach((tr, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `track-btn${state.trackIdx === i ? ' is-active' : ''}`;
      btn.innerHTML = `<strong>🎵 ${tr.name}</strong><span class="track-meta">${tr.diff} · ${tr.bpm} BPM · Best: ${bestMap[tr.id] || 0}</span>`;
      btn.addEventListener('click', () => { buildTrack(i); startGame(); });
      els.trackPicker.appendChild(btn);
    });
  }

  function updateHud() {
    const tr = TRACKS[state.trackIdx];
    const acc = state.totalJudged === 0 ? 100 : Math.round((state.totalWeight / state.totalJudged) * 100);
    if (studio) {
      studio.animateCounter(els.hudScore, state.score);
      studio.animateCounter(els.hudBest, bestMap[tr.id] || 0);
    } else {
      els.hudScore.textContent = String(state.score);
      els.hudBest.textContent = String(bestMap[tr.id] || 0);
    }
    if (els.menuBestPill) els.menuBestPill.textContent = `🏆 Best (${tr.name}): ${bestMap[tr.id] || 0}`;
    els.hudCombo.textContent = `${state.combo}×${state.combo >= 12 ? ' 🔥' : ''}`;
    els.hudAcc.textContent = `${acc}%`;
    els.hpFill.style.width = `${Math.max(0, state.hp)}%`;
    els.btnStartPause.textContent = !state.started ? 'Start' : state.paused ? 'Resume' : 'Pause';
  }

  function spawnSparks(lane) {
    const lx = (lane - 1.5) * 1.35;
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      state.sparks.push({ x: lx, y: 0.4, vx: Math.cos(a) * 2.8, vy: Math.abs(Math.sin(a)) * 3.2 + 1.0, life: 0.55, rgb: LANE_RGB[lane] });
    }
  }

  function judgeLane(lane) {
    if (!state.started || state.paused || state.ended) return;
    state.laneFlash[lane] = 0.18;
    const pad = els.lanePads[lane];
    if (pad) { pad.classList.add('is-pressed'); setTimeout(() => pad.classList.remove('is-pressed'), 110); }

    let bestNote = null, bestDiff = Infinity;
    state.notes.forEach(n => {
      if (n.hit || n.missed || n.lane !== lane) return;
      const diff = Math.abs(n.time - state.songTime);
      if (diff < bestDiff) { bestDiff = diff; bestNote = n; }
    });

    if (!bestNote || bestDiff > 0.22) { playSynth(210, 0.05, 'sine', 0.03); return; }

    bestNote.hit = true;
    state.hits += 1; state.totalJudged += 1;
    const feverMult = state.combo >= 12 ? 2 : 1;

    if (bestDiff <= 0.075) {
      state.combo += 1; state.score += 120 * feverMult; state.totalWeight += 1; state.hp = Math.min(100, state.hp + 4);
      els.judgeBanner.textContent = feverMult > 1 ? 'FEVER PERFECT! ★' : 'PERFECT! ★';
      playSynth(SCALE[(lane + 3) % SCALE.length], 0.13, 'triangle', 0.08);
    } else if (bestDiff <= 0.135) {
      state.combo += 1; state.score += 80 * feverMult; state.totalWeight += 0.75; state.hp = Math.min(100, state.hp + 2);
      els.judgeBanner.textContent = 'GREAT!';
      playSynth(SCALE[(lane + 1) % SCALE.length], 0.11, 'triangle', 0.06);
    } else {
      state.combo += 1; state.score += 40 * feverMult; state.totalWeight += 0.45;
      els.judgeBanner.textContent = 'GOOD';
      playSynth(SCALE[lane], 0.09, 'sine', 0.05);
    }

    state.maxCombo = Math.max(state.maxCombo, state.combo);
    spawnSparks(lane);

    const trId = TRACKS[state.trackIdx].id;
    if (state.score > (bestMap[trId] || 0)) {
      bestMap[trId] = state.score;
      localStorage.setItem(BEST_KEY, JSON.stringify(bestMap));
    }
    updateHud();
  }

  function finishConcert(won) {
    state.ended = true; state.paused = true;
    els.endOverlay.hidden = false;
    const acc = state.totalJudged === 0 ? 100 : Math.round((state.totalWeight / state.totalJudged) * 100);
    const rankChar = acc >= 92 ? 'S' : acc >= 80 ? 'A' : acc >= 65 ? 'B' : 'C';
    if (els.rankMedal) els.rankMedal.textContent = won ? rankChar : '×';

    if (won) {
      els.endBadge.textContent = 'Concert Clear!';
      els.endTitle.textContent = `Idol Encore ${rankChar}-Rank!`;
      els.endBody.textContent = `You conquered "${TRACKS[state.trackIdx].name}" under 3D arena spotlights!`;
      playSynth(523.25, 0.25, 'triangle', 0.09);
      if (studio) studio.burstConfetti();
    } else {
      els.endBadge.textContent = 'Game Over';
      els.endTitle.textContent = 'Encore Dropped!';
      els.endBody.textContent = 'Stage Energy ran empty during the chorus. Hit Replay to try again!';
      playSynth(180, 0.25, 'sawtooth', 0.06);
    }
    els.endStats.innerHTML = `
      <span class="end-chip">Score: ${state.score}</span>
      <span class="end-chip">Best: ${bestMap[TRACKS[state.trackIdx].id] || 0}</span>
      <span class="end-chip">Max Combo: ${state.maxCombo}×</span>
      <span class="end-chip">Accuracy: ${acc}%</span>`;
    renderTrackPicker();
    updateHud();
  }

  function update(dt) {
    state.songTime += dt;
    const tr = TRACKS[state.trackIdx];
    const secPerBeat = 60 / tr.bpm;
    const curBeat = Math.floor(state.songTime / secPerBeat);

    if (curBeat !== state.lastBeatPlayed && curBeat >= 0 && curBeat < tr.beats) {
      state.lastBeatPlayed = curBeat;
      playSynth(curBeat % 2 === 0 ? 130.81 : 196.0, 0.14, 'sine', 0.045);
      playSynth(SCALE[(curBeat * 3 + state.trackIdx) % SCALE.length], 0.11, 'triangle', 0.035);
    }

    for (let i = 0; i < 4; i++) if (state.laneFlash[i] > 0) state.laneFlash[i] = Math.max(0, state.laneFlash[i] - dt);

    state.sparks = state.sparks.filter(s => { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; return s.life > 0; });

    let missedNow = false;
    state.notes.forEach(n => {
      if (!n.hit && !n.missed && state.songTime - n.time > 0.22) {
        n.missed = true; missedNow = true;
        state.combo = 0; state.totalJudged += 1; state.hp = Math.max(0, state.hp - 12);
        els.judgeBanner.textContent = 'MISS';
      }
    });

    if (missedNow) {
      updateHud();
      if (state.hp <= 0) { finishConcert(false); return; }
    }
    if (state.songTime >= state.durationSec) finishConcert(true);
  }

  function drawMesh(mesh, m, col, acc, spec = 0.75, fres = 0.45, em = 0.1, caust = 0.0, alpha = 1.0, pattern = 0.0) {
    gl.uniformMatrix4fv(uLoc.uModel, false, m);
    gl.uniform3fv(uLoc.uColor, col);
    gl.uniform3fv(uLoc.uAccent, acc);
    gl.uniform1f(uLoc.uSpecular, spec);
    gl.uniform1f(uLoc.uFresnel, fres);
    gl.uniform1f(uLoc.uEmissive, em);
    gl.uniform1f(uLoc.uCaustic, caust);
    if (uLoc.uPattern) gl.uniform1f(uLoc.uPattern, pattern);
    gl.uniform1f(uLoc.uAlpha, alpha);
    gl.bindVertexArray(mesh.vao);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }

  function drawWebGL3D(nowSec) {
    const G = window.Vol6WebGL;
    if (!gl || !G) return;
    const dpr = studio ? studio.getDpr() : 1.5;
    const cw = Math.round(els.canvas.clientWidth * dpr) || 520;
    const ch = Math.round(els.canvas.clientHeight * dpr) || 540;
    if (els.canvas.width !== cw || els.canvas.height !== ch) { els.canvas.width = cw; els.canvas.height = ch; }
    gl.viewport(0, 0, cw, ch);

    const fever = state.combo >= 12;
    gl.clearColor(fever ? 0.11 : 0.04, 0.03, fever ? 0.22 : 0.12, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(prog);

    const proj = G.mat4Perspective((50 * Math.PI) / 180, cw / Math.max(1, ch), 0.1, 80);
    const view = G.mat4Transform(0, -1.55, -5.4, 1, 1, 1, 0.36, 0, 0);
    gl.uniformMatrix4fv(uLoc.uProj, false, proj);
    gl.uniformMatrix4fv(uLoc.uView, false, view);
    gl.uniform3f(uLoc.uCamPos, 0, 3.0, 5.4);
    gl.uniform3f(uLoc.uLightDir, Math.sin(nowSec) * 0.4, 0.9, 0.45);
    gl.uniform3f(uLoc.uFogColor, fever ? 0.11 : 0.04, 0.03, fever ? 0.22 : 0.12);
    gl.uniform1f(uLoc.uTime, nowSec * 2.5);

    // 1. Perspective 3D Concert Runway Deck (pattern 2.0 = beat-synced concert scanline grid)
    drawMesh(
      meshes.quad,
      G.mat4Transform(0, -0.05, -7.8, 2.9, 1, 10.6),
      [0.08, 0.07, 0.18], fever ? [0.98, 0.38, 0.76] : [0.38, 0.65, 0.98],
      0.85, 0.32, 0.06, 0.65, 1.0, 2.0
    );

    // 2. Chrome Lane Divider Rails & Side Curbs
    for (let i = 0; i < 5; i++) {
      const rx = (i - 2) * 1.35;
      drawMesh(meshes.box, G.mat4Transform(rx, 0.0, -7.8, 0.035, 0.04, 10.6), [0.68, 0.74, 0.92], [0.85, 0.92, 1.0], 1.0, 0.4, 0.15);
    }

    // 3. Overhead Metallic Stage Truss & Side Equalizer Speaker Towers
    drawMesh(meshes.box, G.mat4Transform(0, 4.4, -15.5, 5.8, 0.16, 0.18), [0.35, 0.38, 0.48], [0.8, 0.85, 1], 0.9, 0.3, 0.06);
    drawMesh(meshes.box, G.mat4Transform(-4.6, 2.1, -15.5, 0.22, 2.4, 0.22), [0.28, 0.30, 0.40], [0.7, 0.8, 1], 0.8, 0.3, 0.05);
    drawMesh(meshes.box, G.mat4Transform(4.6, 2.1, -15.5, 0.22, 2.4, 0.22), [0.28, 0.30, 0.40], [0.7, 0.8, 1], 0.8, 0.3, 0.05);

    const beatPulse = 0.2 + 0.15 * Math.abs(Math.sin(nowSec * 4.5));
    [-3.65, 3.65].forEach((sx, si) => {
      drawMesh(meshes.box, G.mat4Transform(sx, 0.9, -12.0, 0.42, 0.95, 0.42), [0.14, 0.15, 0.24], LANE_RGB[si === 0 ? 0 : 1], 0.7, 0.5, 0.08);
      drawMesh(meshes.torus, G.mat4Transform(sx, 1.15, -11.55, 0.24, 0.24, 0.24, Math.PI / 2, 0, 0), LANE_RGB[si === 0 ? 0 : 1], [1, 1, 1], 0.9, 0.6, beatPulse);
      drawMesh(meshes.torus, G.mat4Transform(sx, 0.55, -11.55, 0.26, 0.26, 0.26, Math.PI / 2, 0, 0), LANE_RGB[si === 0 ? 3 : 2], [1, 1, 1], 0.9, 0.6, beatPulse);
    });

    // 4. Sweeping Volumetric Spotlight Cones from Truss
    if (!studio || studio.getQuality() !== 'low') {
      for (let s = 0; s < 3; s++) {
        const bx = -2.6 + s * 2.6;
        const swing = Math.sin(nowSec * 1.4 + s * 1.5) * 0.35;
        const spotCol = fever ? LANE_RGB[(s + 3) % 4] : LANE_RGB[s];
        drawMesh(meshes.cone, G.mat4Transform(bx + swing * 1.2, 2.2, -13.5, 1.4, 2.6, 0.9, 0.15, 0, swing), spotCol, spotCol, 0.0, 0.1, 0.65, 0.0, fever ? 0.14 : 0.08);
      }
    }

    // 5. Audience Silhouettes & Waving Glowsticks
    crowd.forEach(c => {
      const bounce = Math.abs(Math.sin(nowSec * 5 + c.phase)) * 0.32;
      drawMesh(meshes.orb, G.mat4Transform(c.x, -0.1, c.z, 0.28, 0.34, 0.22), [0.06, 0.06, 0.12], [0.2, 0.2, 0.35], 0.2, 0.3, 0.02);
      drawMesh(meshes.orb, G.mat4Transform(c.x + 0.14, 0.42 + bounce, c.z, 0.09, 0.24, 0.09), c.rgb, c.rgb, 0.5, 0.6, 0.72);
    });

    // 6. Hit Receptor Bar & Illuminated 3D Torus Target Rings (z = +0.4)
    const HIT_Z = 0.4;
    drawMesh(meshes.box, G.mat4Transform(0, 0.03, HIT_Z, 2.8, 0.03, 0.12), [0.85, 0.88, 1.0], [0.9, 0.95, 1], 0.9, 0.4, 0.2, 0, 0.75);

    for (let l = 0; l < 4; l++) {
      const lx = (l - 1.5) * 1.35;
      const fl = state.laneFlash[l];
      const baseRgb = LANE_RGB[l];
      const accRgb = baseRgb.map(v => Math.min(1, v * 1.15 + 0.12));
      if (fl > 0) {
        drawMesh(meshes.quad, G.mat4Transform(lx, 0.01, -7.2, 0.62, 1, 9.6), baseRgb, accRgb, 0.5, 0.3, 0.42, 0, fl * 2.2);
      }
      drawMesh(meshes.torus, G.mat4Transform(lx, 0.11 + fl * 0.35, HIT_Z, 0.42, 0.34, 0.42), baseRgb, accRgb, 0.95, 0.5, 0.32 + fl * 1.8);
      drawMesh(meshes.orb, G.mat4Transform(lx, 0.09 + fl * 0.35, HIT_Z, 0.26, 0.08, 0.26), baseRgb, [1, 1, 1], 0.9, 0.4, 0.2 + fl * 1.4, 0, 0.85);
    }

    // 7. Descending 3D Beveled Star Gems
    state.notes.forEach(n => {
      if (n.hit || n.missed) return;
      const dt = n.time - state.songTime;
      if (dt > TRAVEL_SEC || dt < -0.25) return;
      const z = HIT_Z - (dt / TRAVEL_SEC) * 17.6;
      const lx = (n.lane - 1.5) * 1.35;
      const baseRgb = LANE_RGB[n.lane];
      const rimRgb = baseRgb.map(v => Math.min(1, v * 1.2 + 0.1));
      drawMesh(
        meshes.gem,
        G.mat4Transform(lx, 0.38, z, 0.48, 0.48, 0.48, -0.36, nowSec * 2.8 + n.beat, 0),
        baseRgb, rimRgb, 0.95, 0.42, 0.2
      );
    });

    // 8. Hit Spark Shards
    state.sparks.forEach(s => {
      drawMesh(meshes.gem, G.mat4Transform(s.x, s.y, HIT_Z, 0.14, 0.14, 0.14, nowSec * 7, 0, 0), s.rgb, s.rgb, 0.9, 0.5, 0.5, 0, Math.max(0, s.life * 1.5));
    });
  }

  function frame(ts) {
    if (!state.lastFrameMs) state.lastFrameMs = ts;
    const dt = Math.min(0.05, (ts - state.lastFrameMs) / 1000);
    state.lastFrameMs = ts;
    if (state.started && !state.paused && !state.ended) update(dt);
    drawWebGL3D(ts / 1000);
    rafId = requestAnimationFrame(frame);
  }

  function startGame() {
    state.started = true; state.paused = false; state.ended = false;
    els.startOverlay.hidden = true; els.pauseOverlay.hidden = true; els.endOverlay.hidden = true;
    updateHud();
  }

  function restartGame() { buildTrack(state.trackIdx); startGame(); }

  studio = window.Vol6Studio ? window.Vol6Studio.initStudio({
    num: 60, slug: '60-rhythm-star', title: 'Rhythm Star 3D',
    backend: 'webgl2-3d',
    backendLabel: 'WebGL2 3D Stage',
    controlsHint: 'Hit notes with D, F, J, K or Tap Lane Pads · Space Pause · R Restart · M Mute'
  }) : null;

  initWebGL();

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
  els.btnMute.addEventListener('click', () => {
    state.muted = !state.muted;
    els.btnMute.textContent = state.muted ? '🔇 Muted' : '🔊 SFX';
    els.btnMute.setAttribute('aria-pressed', String(state.muted));
  });
  els.btnHelp.addEventListener('click', () => { state.paused = true; els.startOverlay.hidden = false; });

  els.lanePads.forEach(pad => pad.addEventListener('pointerdown', evt => { evt.preventDefault(); judgeLane(Number(pad.dataset.lane)); }));

  window.addEventListener('keydown', evt => {
    if (evt.target.tagName === 'INPUT') return;
    const k = evt.key.toLowerCase();
    if (k in KEY_MAP && !evt.repeat) judgeLane(KEY_MAP[k]);
    else if (k === ' ') { evt.preventDefault(); els.btnStartPause.click(); }
    else if (k === 'r') restartGame();
    else if (k === 'm') els.btnMute.click();
  });

  buildTrack(0);
  rafId = requestAnimationFrame(frame);
  window.addEventListener('beforeunload', () => cancelAnimationFrame(rafId));
})();
