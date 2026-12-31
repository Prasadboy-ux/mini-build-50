/* Little Adventure Run — 60fps Canvas 2D Endless Runner (Vanilla ES6+)
 * Created & Developed by P. Prasad · MiniBuild_50 Volume 6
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
    { name: 'Lv 1 · Meadow', minScore: 0, skyTop: '#CBEFFF', skyBot: '#FFF1F7', hill1: '#A7F3D0', hill2: '#6EE7B7', ground: '#34D399' },
    { name: 'Lv 2 · Sunset', minScore: 600, skyTop: '#FDE68A', skyBot: '#FBCFE8', hill1: '#FDBA74', hill2: '#FB923C', ground: '#F472B6' },
    { name: 'Lv 3 · Starlight', minScore: 1400, skyTop: '#312E81', skyBot: '#7E22CE', hill1: '#6D28D9', hill2: '#4C1D95', ground: '#818CF8' },
    { name: 'Lv 4 · Rainbow Peak', minScore: 2400, skyTop: '#A5F3FC', skyBot: '#FDE68A', hill1: '#F9A8D4', hill2: '#C4B5FD', ground: '#2DD4BF' }
  ];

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
    x: 130, y: GROUND_Y, w: 46, h: 52, vy: 0, jumps: 0, sliding: false, slideTimer: 0,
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
      g.gain.setValueAtTime(0.09, audioCtx.currentTime);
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
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 140;
      particles.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 40, life: 0.55, color, r: 3 + Math.random() * 4 });
    }
  }

  function jump() {
    if (!running || paused || gameOver) return;
    if (player.jumps < 2) {
      player.vy = player.jumps === 0 ? -620 : -540;
      player.jumps += 1;
      player.sliding = false;
      sfx(player.jumps === 1 ? 520 : 680, 0.09);
      emitParticles(player.x + 20, player.y, '#FFFFFF', 5);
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
      <h2>${title}</h2>
      <p>${text}</p>
      <button class="pill pill--mint" id="ovBtn" type="button" style="min-height:42px;padding:8px 22px">${btnLabel}</button>
    `;
    $('#ovBtn').addEventListener('click', handler);
  }

  function spawnObstacle() {
    const r = Math.random();
    if (r < 0.45) {
      obstacles.push({ kind: 'slime', x: W + 30, y: GROUND_Y, w: 42, h: 36, hop: 0 });
    } else if (r < 0.78) {
      obstacles.push({ kind: 'bush', x: W + 30, y: GROUND_Y, w: 50, h: 46 });
    } else {
      obstacles.push({ kind: 'owl', x: W + 30, y: GROUND_Y - 56, w: 44, h: 34, wing: 0 });
    }
  }

  function spawnItem() {
    const r = Math.random();
    const kind = r < 0.8 ? 'star' : r < 0.9 ? 'shield' : 'magnet';
    items.push({ kind, x: W + 30, y: GROUND_Y - (48 + Math.random() * 115), r: 15, bob: Math.random() * 6 });
  }

  function update(dt) {
    bgOffset = (bgOffset + speed * dt) % W;
    speed = Math.min(720, 360 + score * 0.08);
    score += dt * 45;
    if (score > best) {
      best = Math.floor(score);
      try { localStorage.setItem(BEST_KEY, String(best)); } catch { /* ignore */ }
    }

    if (score >= 2400 && !wonCelebrated) {
      wonCelebrated = true;
      sfx(880, 0.2);
      emitParticles(player.x + 20, player.y - 30, '#FBBF24', 18);
    }

    // Player physics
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
          emitParticles(player.x + 24, player.y - 24, '#60A5FA', 14);
        } else {
          gameOver = true;
          running = false;
          sfx(180, 0.25, 'sawtooth');
          emitParticles(player.x + 24, player.y - 24, '#FF7EB6', 20);
          const wonMsg = wonCelebrated ? '🏆 You reached Rainbow Peak! ' : '';
          showOverlay('Adventure Complete!', `${wonMsg}Score: <strong>${Math.floor(score)}</strong> · Stars: <strong>${starsCount}</strong> · Best: <strong>${best}</strong>`, 'Run Again ↻', resetGame);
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
          emitParticles(it.x, it.y, '#FBBF24', 6);
        } else if (it.kind === 'shield') {
          player.shield = true;
          sfx(620, 0.14);
          emitParticles(it.x, it.y, '#60A5FA', 10);
        } else if (it.kind === 'magnet') {
          player.magnetTimer = 7;
          sfx(720, 0.14);
          emitParticles(it.x, it.y, '#F472B6', 10);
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
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, bio.skyTop);
    sky.addColorStop(1, bio.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Parallax hills
    ctx.fillStyle = bio.hill1;
    for (let i = -1; i <= 2; i++) {
      const hx = i * 480 - (bgOffset * 0.25) % 480;
      ctx.beginPath();
      ctx.ellipse(hx + 240, GROUND_Y, 280, 120, 0, Math.PI, 0);
      ctx.fill();
    }
    ctx.fillStyle = bio.hill2;
    for (let i = -1; i <= 3; i++) {
      const hx = i * 340 - (bgOffset * 0.5) % 340;
      ctx.beginPath();
      ctx.ellipse(hx + 170, GROUND_Y, 200, 70, 0, Math.PI, 0);
      ctx.fill();
    }

    // Ground
    ctx.fillStyle = bio.ground;
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillRect(0, GROUND_Y, W, 6);

    // Collectibles
    items.forEach(it => {
      const y = it.y + Math.sin(it.bob) * 5;
      ctx.save();
      ctx.translate(it.x, y);
      if (it.kind === 'star') {
        ctx.fillStyle = '#FBBF24';
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          ctx.lineTo(Math.cos((18 + i * 72) * Math.PI / 180) * 14, -Math.sin((18 + i * 72) * Math.PI / 180) * 14);
          ctx.lineTo(Math.cos((54 + i * 72) * Math.PI / 180) * 6, -Math.sin((54 + i * 72) * Math.PI / 180) * 6);
        }
        ctx.closePath(); ctx.fill();
      } else {
        ctx.fillStyle = it.kind === 'shield' ? '#60A5FA' : '#F472B6';
        ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(it.kind === 'shield' ? '🛡' : '🧲', 0, 1);
      }
      ctx.restore();
    });

    // Obstacles
    obstacles.forEach(o => {
      const y = o.y - (o.hop || 0);
      if (o.kind === 'slime') {
        ctx.fillStyle = '#A78BFA';
        ctx.beginPath();
        ctx.ellipse(o.x + o.w / 2, y - o.h / 2 + 4, o.w / 2, o.h / 2, 0, Math.PI, 0);
        ctx.lineTo(o.x + o.w, y); ctx.lineTo(o.x, y); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#1E1B4B';
        ctx.beginPath(); ctx.arc(o.x + 15, y - 14, 2.5, 0, Math.PI * 2); ctx.arc(o.x + 27, y - 14, 2.5, 0, Math.PI * 2); ctx.fill();
      } else if (o.kind === 'bush') {
        ctx.fillStyle = '#FB7185';
        ctx.beginPath();
        ctx.arc(o.x + 14, y - 16, 16, 0, Math.PI * 2);
        ctx.arc(o.x + 26, y - 26, 18, 0, Math.PI * 2);
        ctx.arc(o.x + 38, y - 16, 15, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#F472B6';
        ctx.beginPath(); ctx.ellipse(o.x + 22, y - 16, 18, 13, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#FBCFE8';
        const flap = Math.sin(o.wing) * 8;
        ctx.beginPath(); ctx.ellipse(o.x + 22, y - 18 + flap, 12, 6, 0.2, 0, Math.PI * 2); ctx.fill();
      }
    });

    // Cute Chibi Runner
    const pH = player.sliding ? 28 : player.h;
    const py = player.y - pH;
    if (player.shield) {
      ctx.strokeStyle = '#60A5FA'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(player.x + player.w / 2, py + pH / 2, 34, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = '#FF9EC9';
    ctx.beginPath(); ctx.roundRect(player.x, py, player.w, pH, 16); ctx.fill();
    // Ears
    if (!player.sliding) {
      ctx.beginPath();
      ctx.ellipse(player.x + 12, py - 6, 6, 12, -0.2, 0, Math.PI * 2);
      ctx.ellipse(player.x + 34, py - 6, 6, 12, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Eyes
    ctx.fillStyle = '#22303C';
    ctx.beginPath();
    ctx.arc(player.x + 28, py + (player.sliding ? 11 : 18), 3, 0, Math.PI * 2);
    ctx.arc(player.x + 38, py + (player.sliding ? 11 : 18), 3, 0, Math.PI * 2);
    ctx.fill();

    // Particles
    particles.forEach(pt => {
      ctx.globalAlpha = Math.max(0, pt.life * 1.6);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;

    // HUD DOM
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

  // Controls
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
      showOverlay('Game Paused', 'Catch your breath before dashing onward!', 'Resume Run', () => {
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
    showOverlay('Controls & Power-ups', '<strong>Jump / Double-Jump:</strong> Space, Up Arrow, or Tap.<br><strong>Slide:</strong> Down Arrow or Slide button.<br>Collect Stars, Shields 🛡 and Magnets 🧲 across 4 pastel biomes!', 'Start / Resume', () => {
      if (!running) resetGame();
      else {
        paused = false; $('#overlay').hidden = true;
        lastTime = performance.now(); rafId = requestAnimationFrame(loop);
      }
    });
  });
  $('#muteBtn').addEventListener('click', () => {
    muted = !muted;
    $('#muteBtn').textContent = muted ? 'SFX: Muted' : 'SFX: On';
    $('#muteBtn').setAttribute('aria-pressed', String(muted));
  });

  draw();
  showOverlay('Little Adventure Run', 'Double-jump over slimes, slide under sleepy owls, and race across 4 pastel sky biomes!', 'Start Running ★', resetGame);
})();
