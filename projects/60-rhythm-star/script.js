(() => {
  'use strict';

  const BEST_KEY = 'mb50_rhythm_star_best_v1';
  const W = 520;
  const H = 580;
  const HIT_Y = H - 78;
  const LANE_W = W / 4;
  const TRAVEL_SEC = 1.65;

  const LANE_COLORS = ['#ff69a8', '#55c4ff', '#43d1a2', '#ffbf47'];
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

  const ctx = els.canvas.getContext('2d');
  let audioCtx = null;
  let rafId = null;

  let bestMap = {};
  try { bestMap = JSON.parse(localStorage.getItem(BEST_KEY) || '{}'); } catch { bestMap = {}; }

  const state = {
    trackIdx: 0,
    started: false,
    paused: false,
    ended: false,
    muted: false,
    songTime: 0,
    lastFrameMs: 0,
    lastBeatPlayed: -1,
    notes: [],
    sparks: [],
    laneFlash: [0, 0, 0, 0],
    score: 0,
    combo: 0,
    maxCombo: 0,
    hp: 100,
    hits: 0,
    totalJudged: 0,
    totalWeight: 0,
    durationSec: 20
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
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  function buildTrack(idx) {
    state.trackIdx = idx;
    const tr = TRACKS[idx];
    const secPerBeat = 60 / tr.bpm;
    state.notes = [];
    for (let b = 2; b < tr.beats; b++) {
      const lane = tr.pattern[(b + idx) % tr.pattern.length];
      state.notes.push({
        beat: b,
        time: b * secPerBeat,
        lane,
        hit: false,
        missed: false
      });
    }
    state.durationSec = (tr.beats + 2) * secPerBeat;
    state.songTime = 0;
    state.lastBeatPlayed = -1;
    state.score = 0;
    state.combo = 0;
    state.maxCombo = 0;
    state.hp = 100;
    state.hits = 0;
    state.totalJudged = 0;
    state.totalWeight = 0;
    state.sparks = [];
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
      btn.addEventListener('click', () => {
        buildTrack(i);
        startGame();
      });
      els.trackPicker.appendChild(btn);
    });
  }

  function updateHud() {
    const tr = TRACKS[state.trackIdx];
    const acc = state.totalJudged === 0 ? 100 : Math.round((state.totalWeight / state.totalJudged) * 100);
    els.hudScore.textContent = String(state.score);
    els.hudBest.textContent = String(bestMap[tr.id] || 0);
    els.hudCombo.textContent = `${state.combo}×${state.combo >= 12 ? ' 🔥' : ''}`;
    els.hudAcc.textContent = `${acc}%`;
    els.hpFill.style.width = `${Math.max(0, state.hp)}%`;
    els.btnStartPause.textContent = !state.started ? 'Start' : state.paused ? 'Resume' : 'Pause';
  }

  function spawnSparks(lane) {
    const cx = lane * LANE_W + LANE_W / 2;
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      state.sparks.push({ x: cx, y: HIT_Y, vx: Math.cos(a) * 95, vy: Math.sin(a) * 95 - 30, life: 0.55, color: LANE_COLORS[lane] });
    }
  }

  function judgeLane(lane) {
    if (!state.started || state.paused || state.ended) return;
    state.laneFlash[lane] = 0.16;
    const pad = els.lanePads[lane];
    if (pad) {
      pad.classList.add('is-pressed');
      setTimeout(() => pad.classList.remove('is-pressed'), 110);
    }

    let bestNote = null;
    let bestDiff = Infinity;
    state.notes.forEach(n => {
      if (n.hit || n.missed || n.lane !== lane) return;
      const diff = Math.abs(n.time - state.songTime);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestNote = n;
      }
    });

    if (!bestNote || bestDiff > 0.22) {
      playSynth(210, 0.05, 'sine', 0.03);
      return;
    }

    bestNote.hit = true;
    state.hits += 1;
    state.totalJudged += 1;
    const feverMult = state.combo >= 12 ? 2 : 1;

    if (bestDiff <= 0.075) {
      state.combo += 1;
      state.score += 120 * feverMult;
      state.totalWeight += 1;
      state.hp = Math.min(100, state.hp + 4);
      els.judgeBanner.textContent = feverMult > 1 ? 'FEVER PERFECT! ★' : 'PERFECT! ★';
      playSynth(SCALE[(lane + 3) % SCALE.length], 0.13, 'triangle', 0.08);
    } else if (bestDiff <= 0.135) {
      state.combo += 1;
      state.score += 80 * feverMult;
      state.totalWeight += 0.75;
      state.hp = Math.min(100, state.hp + 2);
      els.judgeBanner.textContent = 'GREAT!';
      playSynth(SCALE[(lane + 1) % SCALE.length], 0.11, 'triangle', 0.06);
    } else {
      state.combo += 1;
      state.score += 40 * feverMult;
      state.totalWeight += 0.45;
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
    state.ended = true;
    state.paused = true;
    els.endOverlay.hidden = false;
    const acc = state.totalJudged === 0 ? 100 : Math.round((state.totalWeight / state.totalJudged) * 100);
    const rank = acc >= 92 ? 'S-Rank' : acc >= 80 ? 'A-Rank' : acc >= 65 ? 'B-Rank' : 'C-Rank';

    if (won) {
      els.endBadge.textContent = 'Concert Clear!';
      els.endTitle.textContent = `Idol Encore ${rank}!`;
      els.endBody.textContent = `You rocked "${TRACKS[state.trackIdx].name}" under pastel stage lights!`;
      playSynth(523.25, 0.25, 'triangle', 0.09);
    } else {
      els.endBadge.textContent = 'Game Over';
      els.endTitle.textContent = 'Encore Dropped!';
      els.endBody.textContent = 'Star HP ran empty during the chorus. Take a breath and replay!';
      playSynth(180, 0.25, 'sawtooth', 0.06);
    }
    els.endStats.innerHTML = `
      <span class="end-chip">Score: ${state.score}</span>
      <span class="end-chip">Best: ${bestMap[TRACKS[state.trackIdx].id] || 0}</span>
      <span class="end-chip">Max Combo: ${state.maxCombo}×</span>
      <span class="end-chip">Accuracy: ${acc}%</span>
    `;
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
      const bass = curBeat % 2 === 0 ? 130.81 : 196.0;
      const mel = SCALE[(curBeat * 3 + state.trackIdx) % SCALE.length];
      playSynth(bass, 0.14, 'sine', 0.045);
      playSynth(mel, 0.11, 'triangle', 0.035);
    }

    for (let i = 0; i < 4; i++) {
      if (state.laneFlash[i] > 0) state.laneFlash[i] = Math.max(0, state.laneFlash[i] - dt);
    }

    state.sparks = state.sparks.filter(s => {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      return s.life > 0;
    });

    let missedNow = false;
    state.notes.forEach(n => {
      if (!n.hit && !n.missed && state.songTime - n.time > 0.22) {
        n.missed = true;
        missedNow = true;
        state.combo = 0;
        state.totalJudged += 1;
        state.hp = Math.max(0, state.hp - 12);
        els.judgeBanner.textContent = 'MISS';
      }
    });

    if (missedNow) {
      updateHud();
      if (state.hp <= 0) {
        finishConcert(false);
        return;
      }
    }

    if (state.songTime >= state.durationSec) {
      finishConcert(true);
    }
  }

  function draw() {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, state.combo >= 12 ? '#291a59' : '#1b1540');
    grad.addColorStop(1, '#311f66');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // 4 lanes + flash
    for (let i = 0; i < 4; i++) {
      const lx = i * LANE_W;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 2;
      ctx.strokeRect(lx, 0, LANE_W, H);

      if (state.laneFlash[i] > 0) {
        ctx.fillStyle = `${LANE_COLORS[i]}33`;
        ctx.fillRect(lx, 0, LANE_W, H);
      }

      // Target receptor circle
      ctx.strokeStyle = LANE_COLORS[i];
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(lx + LANE_W / 2, HIT_Y, 24, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Hit line
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(0, HIT_Y - 2, W, 4);

    // Notes
    state.notes.forEach(n => {
      if (n.hit || n.missed) return;
      const dt = n.time - state.songTime;
      if (dt > TRAVEL_SEC || dt < -0.25) return;
      const y = HIT_Y - (dt / TRAVEL_SEC) * (HIT_Y + 20);
      const x = n.lane * LANE_W + LANE_W / 2;
      ctx.fillStyle = LANE_COLORS[n.lane];
      ctx.beginPath();
      ctx.arc(x, y, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', x, y + 1);
    });

    // Sparks
    state.sparks.forEach(s => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, s.life * 1.5);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function frame(ts) {
    if (!state.lastFrameMs) state.lastFrameMs = ts;
    const dt = Math.min(0.05, (ts - state.lastFrameMs) / 1000);
    state.lastFrameMs = ts;

    if (state.started && !state.paused && !state.ended) {
      update(dt);
    }
    draw();
    rafId = requestAnimationFrame(frame);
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
    buildTrack(state.trackIdx);
    startGame();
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

  els.btnMute.addEventListener('click', () => {
    state.muted = !state.muted;
    els.btnMute.textContent = state.muted ? '🔇 Muted' : '🔊 SFX On';
    els.btnMute.setAttribute('aria-pressed', String(state.muted));
  });
  els.btnHelp.addEventListener('click', () => {
    state.paused = true;
    els.startOverlay.hidden = false;
  });

  els.lanePads.forEach(pad => {
    pad.addEventListener('pointerdown', evt => {
      evt.preventDefault();
      judgeLane(Number(pad.dataset.lane));
    });
  });

  window.addEventListener('keydown', evt => {
    if (evt.target.tagName === 'INPUT') return;
    const k = evt.key.toLowerCase();
    if (k in KEY_MAP && !evt.repeat) {
      judgeLane(KEY_MAP[k]);
    } else if (k === ' ') {
      evt.preventDefault();
      els.btnStartPause.click();
    } else if (k === 'r') {
      restartGame();
    } else if (k === 'm') {
      els.btnMute.click();
    }
  });

  buildTrack(0);
  rafId = requestAnimationFrame(frame);
  window.addEventListener('beforeunload', () => cancelAnimationFrame(rafId));
})();
