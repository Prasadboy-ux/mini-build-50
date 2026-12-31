/* Little Adventure Run — 2.5D Layered Wilderness Endless Runner (Vanilla ES6+)
 * Preserves biome progression, jump/double-jump/slide mechanics, items & localStorage best score.
 * Created & Developed by P. Prasad — "Designed, Built & Developed with passion by P. Prasad."
 */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const canvas = $('#runnerCanvas');
  const ctx = canvas.getContext('2d');
  const W = 960;
  const H = 440;
  const GROUND_Y = 362;
  const BEST_KEY = 'mb50_runner_best_v1';

  const BIOMES = [
    { name: 'Lv 1 · Pinewood', minScore: 0, skyTop: '#31577a', skyBot: '#d9c6a5', sun: '#fef08a', mtnFar: '#3d5a73', mtnNear: '#2d4a4c', trees: '#1f3b36', soil: '#593e2b', grass: '#3a7a4f' },
    { name: 'Lv 2 · Amber Dusk', minScore: 600, skyTop: '#4a2545', skyBot: '#f4a261', sun: '#fde047', mtnFar: '#5e3850', mtnNear: '#46263d', trees: '#2c182b', soil: '#4c2c24', grass: '#8a4c3e' },
    { name: 'Lv 3 · Moonlit Ridge', minScore: 1400, skyTop: '#0f172a', skyBot: '#312e81', sun: '#e2e8f0', mtnFar: '#1e293b', mtnNear: '#1e1b4b', trees: '#111827', soil: '#272343', grass: '#3b4d82' },
    { name: 'Lv 4 · Alpine Dawn', minScore: 2400, skyTop: '#164e63', skyBot: '#fde68a', sun: '#ffffff', mtnFar: '#2c6878', mtnNear: '#1f4e5c', trees: '#123842', soil: '#4e392d', grass: '#2d9c82' }
  ];

  const studio = window.Vol6Studio ? window.Vol6Studio.initStudio({
    num: 53,
    slug: '53-little-adventure-run',
    title: 'Little Adventure Run',
    backendLabel: '2.5D Wilderness',
    controlsHint: 'Jump / Double Jump: Space, ↑ or Tap · Slide: ↓ or S · P Pause · M Mute'
  }) : null;

  let best = Number(localStorage.getItem(BEST_KEY) || 0);
  let muted = false;
  let audioCtx = null;

  let running = false;
  let paused = false;
  let gameOver = false;
  let wonCelebrated = false;
  let rafId = null;
  let lastTime = 0;

  let score = 0;
  let starsCount = 0;
  let speed = 350;
  let spawnTimer = 0;
  let starTimer = 0;
  let bgOffset = 0;

  const player = {
    x: 130, y: GROUND_Y, w: 48, h: 52, vy: 0, jumps: 0, sliding: false, slideTimer: 0,
    shield: false, magnetTimer: 0, runPhase: 0
  };
  let obstacles = [];
  let items = [];
  let particles = [];

  function sfx(freq, dur = 0.08, type = 'triangle') {
    if (muted) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, audioCtx.currentTime);
      g.gain.setValueAtTime(0.08, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(); o.stop(audioCtx.currentTime + dur);
    } catch { /* ignore */ }
  }

  function currentBiome() {
    let cur = BIOMES[0];
    for (const b of BIOMES) if (score >= b.minScore) cur = b;
    return cur;
  }

  function emitParticles(x, y, color, count = 8) {
    const mult = studio && studio.getQuality() === 'low' ? 0.5 : 1;
    const n = Math.max(2, Math.round(count * mult));
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 145;
      particles.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 45, life: 0.55, color, r: 2.5 + Math.random() * 4 });
    }
  }

  function jump() {
    if (!running || paused || gameOver) return;
    if (player.jumps < 2) {
      player.vy = player.jumps === 0 ? -620 : -540;
      player.jumps += 1;
      player.sliding = false;
      sfx(player.jumps === 1 ? 520 : 680, 0.09);
      emitParticles(player.x + 20, player.y, '#e7d8c9', 6);
    }
  }

  function slide(active = true) {
    if (!running || paused || gameOver) return;
    player.sliding = active;
    if (active) {
      player.slideTimer = 0.65;
      if (player.y < GROUND_Y) player.vy = Math.max(player.vy, 450);
    }
  }

  function resetGame() {
    score = 0;
    starsCount = 0;
    speed = 360;
    spawnTimer = 0.9;
    starTimer = 0.5;
    obstacles = [];
    items = [];
    particles = [];
    player.y = GROUND_Y;
    player.vy = 0;
    player.jumps = 0;
    player.sliding = false;
    player.shield = false;
    player.magnetTimer = 0;
    running = true;
    paused = false;
    gameOver = false;
    wonCelebrated = false;
    $('#pauseBtn').textContent = 'Pause';
    $('#overlay').hidden = true;
    lastTime = performance.now();
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  }

  function showOverlay(title, text, btnLabel, handler) {
    $('#overlay').hidden = false;
    $('#overlayCard').innerHTML = `
      <span class="v6-menu-kicker">Volume 6 · 2.5D Wilderness</span>
      <h2>${title}</h2>
      <p>${text}</p>
      <button class="pill pill--mint" id="ovBtn" type="button" style="min-height:42px;padding:8px 24px">${btnLabel}</button>
      <div class="menu-credit" style="margin-top:10px;font-size:11px;color:#98b8b0">Created &amp; Developed by P. Prasad</div>
    `;
    $('#ovBtn').addEventListener('click', handler);
  }

  function spawnObstacle() {
    const r = Math.random();
    if (r < 0.45) obstacles.push({ kind: 'slime', x: W + 30, y: GROUND_Y, w: 44, h: 36, hop: 0 });
    else if (r < 0.78) obstacles.push({ kind: 'bush', x: W + 30, y: GROUND_Y, w: 50, h: 46 });
    else obstacles.push({ kind: 'owl', x: W + 30, y: GROUND_Y - 56, w: 44, h: 34, wing: 0 });
  }

  function spawnItem() {
    const r = Math.random();
    const kind = r < 0.8 ? 'star' : r < 0.9 ? 'shield' : 'magnet';
    items.push({ kind, x: W + 30, y: GROUND_Y - (48 + Math.random() * 115), r: 15, bob: Math.random() * 6 });
  }

  function update(dt) {
    bgOffset += speed * dt;
    speed = Math.min(720, 360 + score * 0.08);
    score += dt * 45;
    if (score > best) {
      best = Math.floor(score);
      try { localStorage.setItem(BEST_KEY, String(best)); } catch { /* ignore */ }
    }

    if (score >= 2400 && !wonCelebrated) {
      wonCelebrated = true;
      sfx(880, 0.22);
      if (studio) studio.burstConfetti();
      emitParticles(player.x + 20, player.y - 30, '#fde047', 18);
    }

    player.vy += 1750 * dt;
    player.y += player.vy * dt;
    if (player.y >= GROUND_Y) {
      player.y = GROUND_Y;
      player.vy = 0;
      player.jumps = 0;
    }
    if (player.sliding) {
      player.slideTimer -= dt;
      if (player.slideTimer <= 0) player.sliding = false;
    }
    if (player.magnetTimer > 0) player.magnetTimer -= dt;
    player.runPhase += dt * 14;

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnObstacle();
      spawnTimer = Math.max(0.72, 1.55 - score * 0.00025) + Math.random() * 0.45;
    }
    starTimer -= dt;
    if (starTimer <= 0) {
      spawnItem();
      starTimer = 0.75 + Math.random() * 0.7;
    }

    const pH = player.sliding ? 28 : player.h;
    const pBox = { x: player.x + 8, y: player.y - pH + 4, w: player.w - 14, h: pH - 6 };

    obstacles.forEach(o => {
      o.x -= speed * dt;
      if (o.kind === 'slime') o.hop = Math.abs(Math.sin(performance.now() * 0.006)) * 12;
      if (o.kind === 'owl') o.wing += dt * 12;
      const oy = o.y - o.h - (o.hop || 0);
      if (pBox.x < o.x + o.w - 6 && pBox.x + pBox.w > o.x + 6 && pBox.y < o.y - (o.hop || 0) && pBox.y + pBox.h > oy + 6) {
        if (player.shield) {
          player.shield = false;
          o.x = -999;
          sfx(340, 0.14);
          emitParticles(player.x + 24, player.y - 24, '#38bdf8', 14);
        } else {
          gameOver = true;
          running = false;
          sfx(180, 0.25, 'sawtooth');
          emitParticles(player.x + 24, player.y - 24, '#fb7185', 20);
          const wonMsg = wonCelebrated ? '🏆 Alpine Summit Reached! ' : '';
          showOverlay('Expedition Ended!', `${wonMsg}Score: <strong>${Math.floor(score)}</strong> · Stars: <strong>${starsCount}</strong> · Best: <strong>${best}</strong>`, 'Run Again ↻', resetGame);
        }
      }
    });
    obstacles = obstacles.filter(o => o.x > -100);

    items.forEach(it => {
      if (player.magnetTimer > 0 && it.kind === 'star') {
        it.x += (player.x - it.x) * 6 * dt;
        it.y += (player.y - 24 - it.y) * 6 * dt;
      } else {
        it.x -= speed * dt;
      }
      it.bob += dt * 5;
      const dx = (player.x + player.w / 2) - it.x;
      const dy = (player.y - pH / 2) - it.y;
      if (Math.hypot(dx, dy) < 34) {
        it.collected = true;
        if (it.kind === 'star') {
          starsCount += 1;
          score += 50;
          sfx(840, 0.07);
          emitParticles(it.x, it.y, '#fbbf24', 7);
        } else if (it.kind === 'shield') {
          player.shield = true;
          sfx(620, 0.14);
          emitParticles(it.x, it.y, '#38bdf8', 10);
        } else if (it.kind === 'magnet') {
          player.magnetTimer = 7;
          sfx(720, 0.14);
          emitParticles(it.x, it.y, '#f472b6', 10);
        }
      }
    });
    items = items.filter(it => !it.collected && it.x > -50);

    particles.forEach(pt => {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
    });
    particles = particles.filter(pt => pt.life > 0);
  }

  function draw() {
    const bio = currentBiome();
    const q = studio ? studio.getQuality() : 'high';

    // 1. Atmospheric Sky + Halo
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, bio.skyTop);
    sky.addColorStop(1, bio.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    const sunGrad = ctx.createRadialGradient(780, 92, 10, 780, 92, 120);
    sunGrad.addColorStop(0, bio.sun);
    sunGrad.addColorStop(0.28, `${bio.sun}55`);
    sunGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = sunGrad;
    ctx.beginPath(); ctx.arc(780, 92, 120, 0, Math.PI * 2); ctx.fill();

    // 2. Far Mountain Ridges (0.12x parallax)
    ctx.fillStyle = bio.mtnFar;
    const mShift = (bgOffset * 0.12) % 320;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    for (let x = -320; x <= W + 320; x += 160) {
      const peakH = ((Math.abs(Math.round(x / 160)) % 2) === 0 ? 150 : 105);
      ctx.lineTo(x - mShift + 80, GROUND_Y - peakH);
      ctx.lineTo(x - mShift + 160, GROUND_Y);
    }
    ctx.fill();

    // 3. Midground Forest Silhouette Ridge (0.30x)
    ctx.fillStyle = bio.mtnNear;
    const tShift = (bgOffset * 0.30) % 240;
    ctx.beginPath();
    for (let x = -240; x <= W + 240; x += 120) {
      ctx.moveTo(x - tShift, GROUND_Y);
      ctx.quadraticCurveTo(x - tShift + 60, GROUND_Y - 108, x - tShift + 120, GROUND_Y);
    }
    ctx.fill();

    // 4. Conifer Treeline + Volumetric Light Shafts (0.52x)
    if (q !== 'low') {
      ctx.fillStyle = 'rgba(255, 245, 210, 0.08)';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        const bx = 220 + i * 260;
        ctx.moveTo(bx, 0); ctx.lineTo(bx + 75, 0); ctx.lineTo(bx - 60, GROUND_Y); ctx.lineTo(bx - 165, GROUND_Y);
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.fillStyle = bio.trees;
    const pShift = (bgOffset * 0.52) % 90;
    for (let x = -90; x <= W + 90; x += 90) {
      const tx = x - pShift;
      ctx.beginPath();
      ctx.moveTo(tx + 35, GROUND_Y - 96);
      ctx.lineTo(tx + 8, GROUND_Y - 18);
      ctx.lineTo(tx + 62, GROUND_Y - 18);
      ctx.closePath(); ctx.fill();
    }

    // 5. Textured Foreground Terrain (1.0x)
    const gGrad = ctx.createLinearGradient(0, GROUND_Y, 0, H);
    gGrad.addColorStop(0, bio.grass);
    gGrad.addColorStop(0.18, bio.soil);
    gGrad.addColorStop(1, '#1d130e');
    ctx.fillStyle = gGrad;
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(0, GROUND_Y, W, 3);
    const gShift = bgOffset % 64;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    for (let x = -64; x <= W + 64; x += 64) {
      ctx.fillRect(x - gShift + 12, GROUND_Y + 24, 18, 5);
      ctx.fillRect(x - gShift + 40, GROUND_Y + 46, 12, 4);
    }

    // Collectibles with specular glint
    items.forEach(it => {
      const y = it.y + Math.sin(it.bob) * 5;
      ctx.save();
      ctx.translate(it.x, y);
      if (it.kind === 'star') {
        const sg = ctx.createRadialGradient(-3, -3, 2, 0, 0, 16);
        sg.addColorStop(0, '#fef9c3'); sg.addColorStop(1, '#d97706');
        ctx.fillStyle = sg;
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          ctx.lineTo(Math.cos((18 + i * 72) * Math.PI / 180) * 15, -Math.sin((18 + i * 72) * Math.PI / 180) * 15);
          ctx.lineTo(Math.cos((54 + i * 72) * Math.PI / 180) * 6.5, -Math.sin((54 + i * 72) * Math.PI / 180) * 6.5);
        }
        ctx.closePath(); ctx.fill();
      } else {
        ctx.fillStyle = it.kind === 'shield' ? '#38bdf8' : '#f472b6';
        ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(it.kind === 'shield' ? '🛡' : '🧲', 0, 1);
      }
      ctx.restore();
    });

    // Obstacles (shaded stone slimes, bramble boulders, twilight owls)
    obstacles.forEach(o => {
      const y = o.y - (o.hop || 0);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(o.x + o.w / 2, GROUND_Y + 4, o.w * 0.44, 5, 0, 0, Math.PI * 2); ctx.fill();
      if (o.kind === 'slime') {
        const sl = ctx.createRadialGradient(o.x + 14, y - 22, 3, o.x + 22, y - 16, 26);
        sl.addColorStop(0, '#ddd6fe'); sl.addColorStop(1, '#6d28d9');
        ctx.fillStyle = sl;
        ctx.beginPath();
        ctx.ellipse(o.x + o.w / 2, y - o.h / 2 + 4, o.w / 2, o.h / 2, 0, Math.PI, 0);
        ctx.lineTo(o.x + o.w, y); ctx.lineTo(o.x, y); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(o.x + 16, y - 14, 2.5, 0, Math.PI * 2); ctx.arc(o.x + 28, y - 14, 2.5, 0, Math.PI * 2); ctx.fill();
      } else if (o.kind === 'bush') {
        ctx.fillStyle = '#64748b';
        ctx.beginPath();
        ctx.arc(o.x + 15, y - 16, 16, 0, Math.PI * 2);
        ctx.arc(o.x + 27, y - 26, 18, 0, Math.PI * 2);
        ctx.arc(o.x + 39, y - 16, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#475569';
        ctx.beginPath(); ctx.arc(o.x + 30, y - 18, 12, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#475569';
        ctx.beginPath(); ctx.ellipse(o.x + 22, y - 16, 18, 13, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#cbd5e1';
        const flap = Math.sin(o.wing) * 8;
        ctx.beginPath(); ctx.ellipse(o.x + 22, y - 18 + flap, 12, 6, 0.2, 0, Math.PI * 2); ctx.fill();
      }
    });

    // Grounded dynamic shadow shrinking with jump altitude
    const alt = Math.max(0, GROUND_Y - player.y);
    const shScale = Math.max(0.35, 1 - alt / 260);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.35 * shScale})`;
    ctx.beginPath(); ctx.ellipse(player.x + player.w / 2, GROUND_Y + 5, 24 * shScale, 6 * shScale, 0, 0, Math.PI * 2); ctx.fill();

    // Volumetric Hare Companion with scarf ribbon
    const pH = player.sliding ? 28 : player.h;
    const py = player.y - pH;
    if (player.shield) {
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.beginPath(); ctx.arc(player.x + player.w / 2, py + pH / 2, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    // Fluttering explorer scarf
    ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(player.x + 12, py + 24);
    ctx.quadraticCurveTo(player.x - 10, py + 20 + Math.sin(player.runPhase) * 6, player.x - 22, py + 26 - Math.sin(player.runPhase) * 4);
    ctx.stroke();

    const bodyGrad = ctx.createLinearGradient(player.x, py, player.x + player.w, py + pH);
    bodyGrad.addColorStop(0, '#fff5eb');
    bodyGrad.addColorStop(1, '#e6b89c');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath(); ctx.roundRect(player.x, py, player.w, pH, 16); ctx.fill();

    if (!player.sliding) {
      ctx.beginPath();
      ctx.ellipse(player.x + 13, py - 8, 6, 13, -0.25, 0, Math.PI * 2);
      ctx.ellipse(player.x + 33, py - 8, 6, 13, 0.18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(player.x + 30, py + (player.sliding ? 11 : 18), 3.2, 0, Math.PI * 2);
    ctx.arc(player.x + 40, py + (player.sliding ? 11 : 18), 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Particles
    particles.forEach(pt => {
      ctx.globalAlpha = Math.max(0, pt.life * 1.6);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;

    $('#hudBiome').textContent = bio.name;
    $('#hudScore').textContent = String(Math.floor(score));
    $('#hudStars').textContent = String(starsCount);
    $('#hudBest').textContent = String(best);
    const pw = [player.shield ? 'Shield' : '', player.magnetTimer > 0 ? `Magnet (${Math.ceil(player.magnetTimer)}s)` : ''].filter(Boolean).join(' + ');
    $('#hudPower').textContent = pw || 'None';
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (running && !paused && !gameOver) update(dt);
    draw();
    if (running && !paused && !gameOver) rafId = requestAnimationFrame(loop);
  }

  $('#jumpBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); jump(); });
  $('#slideBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); slide(true); });
  canvas.addEventListener('pointerdown', () => jump());

  document.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
      if (document.activeElement?.closest('.topbar')) return;
      e.preventDefault();
      if (!running && !gameOver && !paused) resetGame();
      else jump();
    } else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') {
      e.preventDefault();
      slide(true);
    } else if (e.key.toLowerCase() === 'p') {
      $('#pauseBtn').click();
    } else if (e.key.toLowerCase() === 'm') {
      $('#muteBtn').click();
    }
  });

  $('#pauseBtn').addEventListener('click', () => {
    if (!running || gameOver) return;
    paused = !paused;
    $('#pauseBtn').textContent = paused ? 'Resume' : 'Pause';
    if (paused) {
      showOverlay('Paused', 'Take a breath along the pine trail!', 'Resume Run', () => {
        paused = false;
        $('#pauseBtn').textContent = 'Pause';
        $('#overlay').hidden = true;
        lastTime = performance.now();
        rafId = requestAnimationFrame(loop);
      });
    } else {
      $('#overlay').hidden = true;
      lastTime = performance.now();
      rafId = requestAnimationFrame(loop);
    }
  });
  $('#restartBtn').addEventListener('click', resetGame);
  $('#helpBtn').addEventListener('click', () => {
    if (running) paused = true;
    showOverlay('Controls & Power-Ups', '<strong>Jump / Double-Jump:</strong> Space, Up Arrow or Tap.<br><strong>Slide:</strong> Down Arrow or Slide button.<br>Collect Stars, Shields &amp; Magnets across 4 wilderness biomes!', 'Start / Resume', () => {
      if (!running) resetGame();
      else {
        paused = false; $('#overlay').hidden = true;
        lastTime = performance.now(); rafId = requestAnimationFrame(loop);
      }
    });
  });
  $('#muteBtn').addEventListener('click', () => {
    muted = !muted;
    $('#muteBtn').textContent = muted ? '🔇 Muted' : '🔊 SFX';
    $('#muteBtn').setAttribute('aria-pressed', String(muted));
  });

  draw();
  showOverlay('Little Adventure Run', `Dash through 4 atmospheric wilderness biomes, dodge boulders &amp; owls, and beat your High Score: <strong>${best}</strong>`, 'Start Running ★', resetGame);
})();
