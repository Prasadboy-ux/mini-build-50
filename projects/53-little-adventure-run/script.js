/* Little Adventure Run — 2.5D Atmospheric Wilderness Endless Runner (Vanilla ES6+)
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
    { name: 'Lv 1 · Pinewood', minScore: 0, skyTop: '#244564', skyMid: '#5c849f', skyBot: '#e3cba8', sun: '#fff5b8', mist: 'rgba(227, 203, 168, 0.24)', mtnFar: '#39556d', mtnNear: '#274446', ridgeRim: '#7ca2b8', trees: '#1b3530', soil: '#523826', grass: '#3a7a4f' },
    { name: 'Lv 2 · Amber Dusk', minScore: 600, skyTop: '#3e1e3e', skyMid: '#944b5a', skyBot: '#f4a261', sun: '#fde047', mist: 'rgba(244, 162, 97, 0.24)', mtnFar: '#543249', mtnNear: '#3d2136', ridgeRim: '#e08972', trees: '#271526', soil: '#462820', grass: '#854738' },
    { name: 'Lv 3 · Moonlit Ridge', minScore: 1400, skyTop: '#0b1326', skyMid: '#1f2854', skyBot: '#383b74', sun: '#eef2ff', mist: 'rgba(129, 140, 248, 0.16)', mtnFar: '#1c2742', mtnNear: '#15183a', ridgeRim: '#6d82bf', trees: '#0e1324', soil: '#23203d', grass: '#364a7e' },
    { name: 'Lv 4 · Alpine Dawn', minScore: 2400, skyTop: '#134659', skyMid: '#488894', skyBot: '#fde68a', sun: '#ffffff', mist: 'rgba(253, 230, 138, 0.24)', mtnFar: '#285f6f', mtnNear: '#1a4552', ridgeRim: '#9be0e8', trees: '#10313a', soil: '#483428', grass: '#2d9c82' }
  ];

  const studio = window.Vol6Studio ? window.Vol6Studio.initStudio({
    num: 53,
    slug: '53-little-adventure-run',
    title: 'Little Adventure Run',
    backend: 'canvas-2.5d',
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
  const clouds = Array.from({ length: 6 }, (_, i) => ({
    x: i * 190 + 40,
    y: 44 + (i % 3) * 34,
    w: 96 + (i % 2) * 42,
    spd: 0.08 + (i % 3) * 0.03
  }));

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
      emitParticles(player.x + 20, player.y, '#e7d8c9', 7);
    }
  }

  function slide(active = true) {
    if (!running || paused || gameOver) return;
    player.sliding = active;
    if (active) {
      player.slideTimer = 0.65;
      if (player.y < GROUND_Y) player.vy = Math.max(player.vy, 450);
      emitParticles(player.x + 14, GROUND_Y - 2, '#b08968', 4);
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

  function showOverlay(title, text, btnLabel, handler, isMainMenu = false) {
    $('#overlay').hidden = false;
    const emblem = `
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <defs><radialGradient id="hareBadge" cx="38%" cy="30%"><stop offset="0%" stop-color="#fff8f0"/><stop offset="100%" stop-color="#e3b79c"/></radialGradient></defs>
        <ellipse cx="24" cy="18" rx="5.5" ry="13" transform="rotate(-12 24 18)" fill="url(#hareBadge)"/>
        <ellipse cx="38" cy="18" rx="5.5" ry="13" transform="rotate(10 38 18)" fill="url(#hareBadge)"/>
        <ellipse cx="32" cy="39" rx="16" ry="15" fill="url(#hareBadge)"/>
        <path d="M16 42 Q8 46 6 52" stroke="#f43f5e" stroke-width="5" stroke-linecap="round" fill="none"/>
        <circle cx="37" cy="36" r="2.6" fill="#1e293b"/>
      </svg>`;
    $('#overlayCard').innerHTML = `
      <div class="v6-menu-hero">
        ${isMainMenu ? `<div class="v6-menu-emblem">${emblem}</div>` : ''}
        <span class="v6-menu-kicker">Volume 6 · 2.5D Wilderness</span>
        <h2 class="${isMainMenu ? 'v6-menu-title' : ''}">${title}</h2>
      </div>
      <p>${text}</p>
      <div class="v6-menu-stats"><span class="v6-best-pill">🏆 Best Score: ${best}</span></div>
      <div class="v6-menu-actions">
        <button class="pill pill--mint ${isMainMenu ? 'v6-play-pulse' : ''}" id="ovBtn" type="button" style="min-height:42px;padding:8px 26px">${btnLabel}</button>
      </div>
      ${isMainMenu ? `
      <div class="v6-menu-utils">
        <button type="button" class="v6-util-btn" data-v6-open-settings>⚙ Settings</button>
        <button type="button" class="v6-util-btn" data-v6-toggle-mute aria-pressed="${muted}">${muted ? '🔇 Sound: Off' : '🔊 Sound: On'}</button>
        <button type="button" class="v6-util-btn" id="menuHelpTrigger">❓ Controls</button>
      </div>` : ''}
      <div class="menu-credit" style="margin-top:10px;font-size:11px;color:#98b8b0">Created &amp; Developed by P. Prasad</div>
    `;
    $('#ovBtn').addEventListener('click', handler);
    $('#menuHelpTrigger')?.addEventListener('click', () => $('#helpBtn').click());
  }

  function spawnObstacle() {
    const r = Math.random();
    if (r < 0.45) obstacles.push({ kind: 'slime', x: W + 30, y: GROUND_Y, w: 46, h: 36, hop: 0 });
    else if (r < 0.78) obstacles.push({ kind: 'bush', x: W + 30, y: GROUND_Y, w: 52, h: 46 });
    else obstacles.push({ kind: 'owl', x: W + 30, y: GROUND_Y - 56, w: 46, h: 34, wing: 0 });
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

    const wasAir = player.y < GROUND_Y - 2;
    player.vy += 1750 * dt;
    player.y += player.vy * dt;
    if (player.y >= GROUND_Y) {
      if (wasAir) emitParticles(player.x + 18, GROUND_Y, '#c9a684', 5);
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
          showOverlay('Expedition Ended!', `${wonMsg}Score: <strong>${Math.floor(score)}</strong> · Stars: <strong>${starsCount}</strong>`, 'Run Again ↻', resetGame);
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
          emitParticles(it.x, it.y, '#fbbf24', 8);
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

  function drawOrganicRidge(yBase, amp, freq, shift, fill, rimColor) {
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    for (let x = 0; x <= W; x += 24) {
      const wx = x + shift;
      const h = yBase + Math.sin(wx * freq) * amp + Math.cos(wx * freq * 2.3 + 1.1) * (amp * 0.45);
      ctx.lineTo(x, GROUND_Y - Math.max(24, h));
    }
    ctx.lineTo(W, GROUND_Y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (rimColor) {
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.25;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function drawLayeredCedar(tx, scale, color) {
    const h = 112 * scale;
    const w = 44 * scale;
    ctx.fillStyle = color;
    ctx.fillRect(tx - 4 * scale, GROUND_Y - 26 * scale, 8 * scale, 26 * scale);
    for (let tier = 0; tier < 3; tier++) {
      const ty = GROUND_Y - 22 * scale - tier * (h * 0.24);
      const tw = w * (1 - tier * 0.22);
      const th = h * 0.42;
      ctx.beginPath();
      ctx.moveTo(tx, ty - th);
      ctx.quadraticCurveTo(tx + tw * 0.55, ty - th * 0.2, tx + tw, ty);
      ctx.quadraticCurveTo(tx, ty + 6 * scale, tx - tw, ty);
      ctx.quadraticCurveTo(tx - tw * 0.55, ty - th * 0.2, tx, ty - th);
      ctx.fill();
    }
  }

  function draw() {
    const bio = currentBiome();
    const q = studio ? studio.getQuality() : 'high';

    // 1. Multi-stop Atmospheric Sky & Solar Halo
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, bio.skyTop);
    sky.addColorStop(0.58, bio.skyMid);
    sky.addColorStop(1, bio.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    const sunGrad = ctx.createRadialGradient(780, 88, 12, 780, 88, 145);
    sunGrad.addColorStop(0, bio.sun);
    sunGrad.addColorStop(0.24, `${bio.sun}66`);
    sunGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = sunGrad;
    ctx.beginPath(); ctx.arc(780, 88, 145, 0, Math.PI * 2); ctx.fill();

    // Soft drifting clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    clouds.forEach(c => {
      const cx = ((c.x - bgOffset * c.spd) % (W + 240) + (W + 240)) % (W + 240) - 120;
      ctx.beginPath();
      ctx.ellipse(cx, c.y, c.w * 0.5, 14, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - c.w * 0.22, c.y + 5, c.w * 0.3, 11, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + c.w * 0.24, c.y + 5, c.w * 0.28, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // 2. Far Organic Alpine Ridges (0.12x) + Mist Band
    drawOrganicRidge(115, 42, 0.0065, bgOffset * 0.12, bio.mtnFar, bio.ridgeRim);
    const mistGrad = ctx.createLinearGradient(0, GROUND_Y - 120, 0, GROUND_Y);
    mistGrad.addColorStop(0, 'transparent');
    mistGrad.addColorStop(1, bio.mist);
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, GROUND_Y - 120, W, 120);

    // 3. Midground Forest Hills (0.28x)
    drawOrganicRidge(72, 26, 0.011, bgOffset * 0.28, bio.mtnNear, null);

    // 4. Volumetric Light Shafts + Layered Cedar Silhouettes (0.50x)
    if (q !== 'low') {
      ctx.fillStyle = 'rgba(255, 245, 210, 0.07)';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        const bx = 260 + i * 240;
        ctx.moveTo(bx, 0); ctx.lineTo(bx + 84, 0); ctx.lineTo(bx - 75, GROUND_Y); ctx.lineTo(bx - 180, GROUND_Y);
        ctx.closePath(); ctx.fill();
      }
    }
    const pShift = (bgOffset * 0.50) % 140;
    for (let x = -140, i = 0; x <= W + 140; x += 140, i++) {
      const tx = x - pShift;
      drawLayeredCedar(tx + 40, 0.85 + (i % 3) * 0.16, bio.trees);
      drawLayeredCedar(tx + 108, 0.65 + ((i + 1) % 2) * 0.14, bio.trees);
    }

    // 5. Textured Foreground Trail + Grass Blades (1.0x)
    const gGrad = ctx.createLinearGradient(0, GROUND_Y, 0, H);
    gGrad.addColorStop(0, bio.grass);
    gGrad.addColorStop(0.16, bio.soil);
    gGrad.addColorStop(1, '#1a110c');
    ctx.fillStyle = gGrad;
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.fillRect(0, GROUND_Y, W, 3);
    const gShift = bgOffset % 64;
    for (let x = -64, k = 0; x <= W + 64; x += 64, k++) {
      const gx = x - gShift;
      ctx.fillStyle = bio.grass;
      ctx.beginPath();
      ctx.moveTo(gx + 10, GROUND_Y);
      ctx.lineTo(gx + 14, GROUND_Y - 11);
      ctx.lineTo(gx + 19, GROUND_Y);
      ctx.lineTo(gx + 24, GROUND_Y - 8);
      ctx.lineTo(gx + 28, GROUND_Y);
      ctx.fill();

      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.beginPath();
      ctx.ellipse(gx + 18, GROUND_Y + 26, 10, 4, 0, 0, Math.PI * 2);
      ctx.ellipse(gx + 46, GROUND_Y + 46, 7, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Collectibles with specular glint
    items.forEach(it => {
      const y = it.y + Math.sin(it.bob) * 5;
      ctx.save();
      ctx.translate(it.x, y);
      if (it.kind === 'star') {
        const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 24);
        aura.addColorStop(0, 'rgba(253, 224, 71, 0.45)');
        aura.addColorStop(1, 'transparent');
        ctx.fillStyle = aura;
        ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fill();

        const sg = ctx.createRadialGradient(-4, -4, 2, 0, 0, 16);
        sg.addColorStop(0, '#fffbeb'); sg.addColorStop(0.5, '#fbbf24'); sg.addColorStop(1, '#b45309');
        ctx.fillStyle = sg;
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          ctx.lineTo(Math.cos((18 + i * 72) * Math.PI / 180) * 15, -Math.sin((18 + i * 72) * Math.PI / 180) * 15);
          ctx.lineTo(Math.cos((54 + i * 72) * Math.PI / 180) * 6.5, -Math.sin((54 + i * 72) * Math.PI / 180) * 6.5);
        }
        ctx.closePath(); ctx.fill();
      } else {
        const og = ctx.createRadialGradient(-4, -4, 2, 0, 0, 16);
        og.addColorStop(0, '#ffffff');
        og.addColorStop(0.4, it.kind === 'shield' ? '#38bdf8' : '#f472b6');
        og.addColorStop(1, it.kind === 'shield' ? '#0369a1' : '#9d174d');
        ctx.fillStyle = og;
        ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(it.kind === 'shield' ? '🛡' : '🧲', 0, 1);
      }
      ctx.restore();
    });

    // Obstacles (glossy slimes, mossy rune stones, feathered twilight owls)
    obstacles.forEach(o => {
      const y = o.y - (o.hop || 0);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(o.x + o.w / 2, GROUND_Y + 4, o.w * 0.44, 5, 0, 0, Math.PI * 2); ctx.fill();
      if (o.kind === 'slime') {
        const sl = ctx.createRadialGradient(o.x + 15, y - 24, 3, o.x + 23, y - 16, 26);
        sl.addColorStop(0, '#ede9fe'); sl.addColorStop(0.55, '#8b5cf6'); sl.addColorStop(1, '#4c1d95');
        ctx.fillStyle = sl;
        ctx.beginPath();
        ctx.ellipse(o.x + o.w / 2, y - o.h / 2 + 4, o.w / 2, o.h / 2, 0, Math.PI, 0);
        ctx.lineTo(o.x + o.w, y); ctx.lineTo(o.x, y); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath(); ctx.ellipse(o.x + 14, y - 24, 5, 2.5, -0.35, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(o.x + 17, y - 14, 2.6, 0, Math.PI * 2); ctx.arc(o.x + 29, y - 14, 2.6, 0, Math.PI * 2); ctx.fill();
      } else if (o.kind === 'bush') {
        const rk = ctx.createLinearGradient(o.x, y - 46, o.x + o.w, y);
        rk.addColorStop(0, '#94a3b8'); rk.addColorStop(1, '#334155');
        ctx.fillStyle = rk;
        ctx.beginPath();
        ctx.moveTo(o.x + 4, y);
        ctx.lineTo(o.x + 12, y - 34);
        ctx.lineTo(o.x + 28, y - 46);
        ctx.lineTo(o.x + 44, y - 30);
        ctx.lineTo(o.x + o.w - 2, y);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#4ade80';
        ctx.beginPath(); ctx.ellipse(o.x + 24, y - 41, 10, 4, -0.2, 0, Math.PI * 2); ctx.fill();
      } else {
        const og = ctx.createRadialGradient(o.x + 20, y - 20, 4, o.x + 23, y - 16, 22);
        og.addColorStop(0, '#94a3b8'); og.addColorStop(1, '#334155');
        ctx.fillStyle = og;
        ctx.beginPath(); ctx.ellipse(o.x + 23, y - 16, 18, 13, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e2e8f0';
        const flap = Math.sin(o.wing) * 9;
        ctx.beginPath(); ctx.ellipse(o.x + 20, y - 18 + flap, 13, 5.5, 0.22, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath(); ctx.arc(o.x + 13, y - 18, 2.4, 0, Math.PI * 2); ctx.fill();
      }
    });

    // Grounded dynamic shadow shrinking with altitude
    const alt = Math.max(0, GROUND_Y - player.y);
    const shScale = Math.max(0.35, 1 - alt / 260);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.38 * shScale})`;
    ctx.beginPath(); ctx.ellipse(player.x + player.w / 2, GROUND_Y + 5, 25 * shScale, 6.5 * shScale, 0, 0, Math.PI * 2); ctx.fill();

    // Articulated Volumetric Hare Companion
    const pH = player.sliding ? 28 : player.h;
    const py = player.y - pH;
    const bounceY = (!player.sliding && player.y >= GROUND_Y - 1) ? Math.abs(Math.sin(player.runPhase)) * 3 : 0;
    const drawY = py - bounceY;

    if (player.shield) {
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.beginPath(); ctx.arc(player.x + player.w / 2, drawY + pH / 2, 36, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    // Fluttering two-tone explorer scarf
    ctx.strokeStyle = '#e11d48'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(player.x + 12, drawY + 24);
    ctx.quadraticCurveTo(player.x - 10, drawY + 19 + Math.sin(player.runPhase) * 6, player.x - 24, drawY + 26 - Math.sin(player.runPhase) * 4);
    ctx.stroke();

    // Animated running legs
    if (!player.sliding) {
      const stride = Math.sin(player.runPhase) * 8;
      ctx.fillStyle = '#d4a383';
      ctx.beginPath();
      ctx.ellipse(player.x + 16 - stride * 0.5, player.y - 4, 7, 5, 0, 0, Math.PI * 2);
      ctx.ellipse(player.x + 34 + stride * 0.5, player.y - 4, 7, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const bodyGrad = ctx.createRadialGradient(player.x + 20, drawY + 16, 4, player.x + 24, drawY + pH / 2, 36);
    bodyGrad.addColorStop(0, '#fffaf5');
    bodyGrad.addColorStop(0.6, '#f6d5c1');
    bodyGrad.addColorStop(1, '#d89f7e');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath(); ctx.roundRect(player.x, drawY, player.w, pH - 2, 18); ctx.fill();

    if (!player.sliding) {
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(player.x + 14, drawY - 9, 6.5, 15, -0.22, 0, Math.PI * 2);
      ctx.ellipse(player.x + 33, drawY - 9, 6.5, 15, 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f9a8d4';
      ctx.beginPath();
      ctx.ellipse(player.x + 14, drawY - 8, 3, 9, -0.22, 0, Math.PI * 2);
      ctx.ellipse(player.x + 33, drawY - 8, 3, 9, 0.16, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cheek blush & specular eyes
    ctx.fillStyle = 'rgba(244, 114, 182, 0.5)';
    ctx.beginPath(); ctx.ellipse(player.x + 28, drawY + (player.sliding ? 15 : 24), 4.5, 2.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(player.x + 31, drawY + (player.sliding ? 11 : 18), 3.4, 0, Math.PI * 2);
    ctx.arc(player.x + 41, drawY + (player.sliding ? 11 : 18), 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(player.x + 32, drawY + (player.sliding ? 10 : 17), 1.2, 0, Math.PI * 2);
    ctx.arc(player.x + 42, drawY + (player.sliding ? 10 : 17), 1.2, 0, Math.PI * 2);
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
    const pct = Math.min(100, Math.round((score / 2400) * 100));
    if ($('#biomeFill')) $('#biomeFill').style.width = `${pct}%`;
    if ($('#biomePct')) $('#biomePct').textContent = `${pct}%`;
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
  showOverlay('Little Adventure Run', 'Dash through 4 atmospheric wilderness biomes, dodge slimes, rune boulders &amp; owls!', 'Start Running ★', resetGame, true);
})();
