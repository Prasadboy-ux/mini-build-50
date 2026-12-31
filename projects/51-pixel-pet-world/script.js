/* Pixel Pet World — 2.5D Virtual Pet Sanctuary (Vanilla ES6+)
 * Preserves localStorage persistence, care loops, mini-game, evolution & shortcuts.
 * Created & Developed by P. Prasad — "Designed, Built & Developed with passion by P. Prasad."
 */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const STORAGE_KEY = 'mb50_pixel_pet_state_v1';
  const BEST_KEY = 'mb50_pixel_pet_best_v1';
  const LEVELS = [
    { lv: 1, title: 'Baby', xpNeed: 100 },
    { lv: 2, title: 'Toddler', xpNeed: 160 },
    { lv: 3, title: 'Junior', xpNeed: 220 },
    { lv: 4, title: 'Star', xpNeed: 300 },
    { lv: 5, title: 'Royal Companion', xpNeed: 9999 }
  ];

  const SPECIES = {
    cat: { label: 'Mochi Cat', light: '#fff2f7', mid: '#f8bdd6', dark: '#c9789d', ear: '#f472b6', cheek: '#fb7185' },
    bunny: { label: 'Silver Bunny', light: '#f4f8ff', mid: '#c7dbf6', dark: '#83a4d4', ear: '#93c5fd', cheek: '#f9a8d4' },
    dino: { label: 'Moss Dino', light: '#ecfdf5', mid: '#9ae6b4', dark: '#48bb78', ear: '#f6ad55', cheek: '#fbd38d' }
  };

  let audioCtx = null;
  let muted = false;

  function tone(freq, dur = 0.09, type = 'triangle', vol = 0.09) {
    if (muted) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(vol, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + dur);
    } catch { /* ignore audio errors */ }
  }

  let state = loadState();
  let best = Number(localStorage.getItem(BEST_KEY) || 0);
  let selectedSpecies = state.species || 'cat';
  let miniTimerId = null;
  let miniSpawnId = null;
  let miniSec = 0;
  let miniCaught = 0;

  function defaultState() {
    return {
      species: 'cat',
      name: 'Mochi',
      hunger: 82,
      happiness: 82,
      energy: 88,
      cleanliness: 88,
      xp: 0,
      level: 1,
      coins: 30,
      score: 0,
      sleeping: false,
      started: false,
      paused: false,
      won: false,
      gameOver: false
    };
  }

  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (raw && typeof raw.hunger === 'number') return { ...defaultState(), ...raw, paused: false };
    } catch { /* ignore corrupt save */ }
    return defaultState();
  }

  function saveState() {
    if (state.score > best) {
      best = state.score;
      try { localStorage.setItem(BEST_KEY, String(best)); } catch { /* ignore */ }
    }
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* ignore */ }
  }

  function clamp(v) { return Math.max(0, Math.min(100, Math.round(v))); }

  const studio = window.Vol6Studio ? window.Vol6Studio.initStudio({
    num: 51,
    slug: '51-pixel-pet-world',
    title: 'Pixel Pet World',
    backend: 'svg-2.5d',
    backendLabel: '2.5D Cozy Studio',
    controlsHint: 'Keys: 1 Feed · 2 Star Catch · 3 Bath · 4 Nap · Space Pet · P Pause · M Mute'
  }) : null;

  function buildPetIllustration(speciesId, levelVal, sleeping, moodSad) {
    const sp = SPECIES[speciesId] || SPECIES.cat;
    const eyes = sleeping
      ? '<path d="M62 82 Q72 89 82 82 M98 82 Q108 89 118 82" fill="none" stroke="#2d2038" stroke-width="4" stroke-linecap="round"/><path d="M84 96 Q90 100 96 96" fill="none" stroke="#2d2038" stroke-width="2.6" stroke-linecap="round"/>'
      : moodSad
        ? '<circle cx="72" cy="82" r="5.5" fill="#2d2038"/><circle cx="108" cy="82" r="5.5" fill="#2d2038"/><path d="M81 104 Q90 97 99 104" fill="none" stroke="#2d2038" stroke-width="3.5" stroke-linecap="round"/>'
        : '<ellipse cx="72" cy="81" rx="7" ry="8.2" fill="#20162b"/><circle cx="74.5" cy="77.5" r="2.7" fill="#fff"/><circle cx="70" cy="84" r="1.4" fill="rgba(255,255,255,0.75)"/><ellipse cx="108" cy="81" rx="7" ry="8.2" fill="#20162b"/><circle cx="110.5" cy="77.5" r="2.7" fill="#fff"/><circle cx="106" cy="84" r="1.4" fill="rgba(255,255,255,0.75)"/><ellipse cx="90" cy="90" rx="3.2" ry="2.2" fill="#eb6d92"/><path d="M82 96 Q90 104 98 96" fill="none" stroke="#2d2038" stroke-width="3" stroke-linecap="round"/>';

    const tail = speciesId === 'bunny'
      ? '<circle cx="138" cy="126" r="12" fill="url(#furGrad)" stroke="#3c2a42" stroke-width="2.8"/>'
      : speciesId === 'dino'
        ? '<path d="M134 118 Q162 108 156 132 Q146 142 130 132 Z" fill="url(#furGrad)" stroke="#3c2a42" stroke-width="2.8"/>'
        : '<path d="M136 124 Q166 102 154 78" fill="none" stroke="url(#furGrad)" stroke-width="11" stroke-linecap="round"/><path d="M136 124 Q166 102 154 78" fill="none" stroke="#3c2a42" stroke-width="2.5" stroke-linecap="round" opacity="0.55"/>';

    let ears = '';
    if (speciesId === 'bunny') {
      ears = `
        <ellipse cx="64" cy="36" rx="14" ry="30" transform="rotate(-10 64 36)" fill="url(#furGrad)" stroke="#3c2a42" stroke-width="3"/>
        <ellipse cx="64" cy="38" rx="7" ry="19" transform="rotate(-10 64 38)" fill="${sp.ear}" opacity="0.82"/>
        <ellipse cx="116" cy="36" rx="14" ry="30" transform="rotate(10 116 36)" fill="url(#furGrad)" stroke="#3c2a42" stroke-width="3"/>
        <ellipse cx="116" cy="38" rx="7" ry="19" transform="rotate(10 116 38)" fill="${sp.ear}" opacity="0.82"/>
      `;
    } else if (speciesId === 'dino') {
      ears = `
        <polygon points="78,42 90,18 102,42" fill="${sp.ear}" stroke="#3c2a42" stroke-width="2.8"/>
        <polygon points="58,52 65,30 76,45" fill="${sp.ear}" stroke="#3c2a42" stroke-width="2.8"/>
        <polygon points="104,45 115,30 122,52" fill="${sp.ear}" stroke="#3c2a42" stroke-width="2.8"/>
      `;
    } else {
      ears = `
        <polygon points="44,68 50,28 78,52" fill="url(#furGrad)" stroke="#3c2a42" stroke-width="3"/>
        <polygon points="52,62 55,39 71,52" fill="${sp.ear}" opacity="0.85"/>
        <polygon points="136,68 130,28 102,52" fill="url(#furGrad)" stroke="#3c2a42" stroke-width="3"/>
        <polygon points="128,62 125,39 109,52" fill="${sp.ear}" opacity="0.85"/>
      `;
    }
    const collar = levelVal >= 2
      ? '<path d="M54 128 Q90 138 126 128" fill="none" stroke="#e11d48" stroke-width="5.5" stroke-linecap="round"/><circle cx="90" cy="136" r="6" fill="url(#goldGrad)" stroke="#78350f" stroke-width="1.6"/>'
      : '';
    const crown = levelVal >= 5
      ? '<polygon points="68,40 76,17 90,30 104,17 112,40" fill="url(#goldGrad)" stroke="#5b3a08" stroke-width="2.5"/><circle cx="90" cy="31" r="3.5" fill="#f43f5e"/>'
      : '';

    return `
      <defs>
        <radialGradient id="furGrad" cx="38%" cy="28%" r="70%">
          <stop offset="0%" stop-color="${sp.light}"/>
          <stop offset="56%" stop-color="${sp.mid}"/>
          <stop offset="100%" stop-color="${sp.dark}"/>
        </radialGradient>
        <linearGradient id="goldGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fef08a"/><stop offset="100%" stop-color="#d97706"/>
        </linearGradient>
      </defs>
      <ellipse cx="90" cy="154" rx="52" ry="11" fill="rgba(20, 12, 6, 0.3)"/>
      ${tail}${ears}${crown}
      <rect x="38" y="46" width="104" height="94" rx="46" fill="url(#furGrad)" stroke="#3c2a42" stroke-width="3.2"/>
      <ellipse cx="90" cy="110" rx="34" ry="23" fill="rgba(255,255,255,0.48)"/>
      <path d="M54 61 Q76 49 106 53" fill="none" stroke="rgba(255,255,255,0.62)" stroke-width="4" stroke-linecap="round"/>
      <ellipse cx="56" cy="94" rx="9.5" ry="5.8" fill="${sp.cheek}" opacity="0.72"/>
      <ellipse cx="124" cy="94" rx="9.5" ry="5.8" fill="${sp.cheek}" opacity="0.72"/>
      ${eyes}${collar}
      <ellipse cx="64" cy="139" rx="13" ry="9" fill="url(#furGrad)" stroke="#3c2a42" stroke-width="3"/>
      <ellipse cx="116" cy="139" rx="13" ry="9" fill="url(#furGrad)" stroke="#3c2a42" stroke-width="3"/>
    `;
  }

  function renderPetSvg() {
    const moodSad = state.hunger < 25 || state.happiness < 25 || state.cleanliness < 25;
    $('#petSvg').innerHTML = buildPetIllustration(state.species, state.level, state.sleeping, moodSad);
    $('#petSprite').classList.toggle('is-sleeping', state.sleeping);
    $('#petZzz').hidden = !state.sleeping;
    $('#petViewport').classList.toggle('is-night', state.sleeping);
  }

  function spawnParticle(emoji, count = 3) {
    const cap = studio && studio.getQuality() === 'low' ? Math.max(1, Math.floor(count / 2)) : count;
    const layer = $('#particleLayer');
    for (let i = 0; i < cap; i++) {
      const span = document.createElement('span');
      span.className = 'pop-particle';
      span.textContent = emoji;
      span.style.left = `${34 + Math.random() * 32}%`;
      span.style.top = `${36 + Math.random() * 24}%`;
      layer.appendChild(span);
      setTimeout(() => span.remove(), 1000);
    }
  }

  function addXp(amount, points) {
    state.xp += amount;
    state.score += points;
    const cur = LEVELS.find(l => l.lv === state.level) || LEVELS[4];
    if (state.level < 5 && state.xp >= cur.xpNeed) {
      state.xp -= cur.xpNeed;
      state.level += 1;
      state.coins += 25;
      state.score += 150;
      tone(587, 0.12);
      setTimeout(() => tone(880, 0.2), 110);
      spawnParticle('✨', 7);
      if (studio) studio.burstConfetti();
      setStatus(`Level Up! ${state.name} evolved to Lv ${state.level} (${LEVELS[state.level - 1].title})!`);
      if (state.level === 5 && !state.won) {
        state.won = true;
        showWinOverlay();
      }
    }
  }

  function setStatus(msg) { $('#statusLine').textContent = msg; }

  function renderHud() {
    const lvInfo = LEVELS[Math.min(4, state.level - 1)];
    $('#hudName').textContent = state.name;
    $('#hudLevel').textContent = `${state.level} · ${lvInfo.title}`;
    if (studio) {
      studio.animateCounter($('#hudCoins'), state.coins);
      studio.animateCounter($('#hudScore'), state.score);
      studio.animateCounter($('#hudBest'), Math.max(best, state.score));
    } else {
      $('#hudCoins').textContent = String(state.coins);
      $('#hudScore').textContent = String(state.score);
      $('#hudBest').textContent = String(Math.max(best, state.score));
    }

    $('#valHunger').textContent = `${state.hunger}%`;
    $('#barHunger').style.width = `${state.hunger}%`;
    $('#valHappy').textContent = `${state.happiness}%`;
    $('#barHappy').style.width = `${state.happiness}%`;
    $('#valEnergy').textContent = `${state.energy}%`;
    $('#barEnergy').style.width = `${state.energy}%`;
    $('#valClean').textContent = `${state.cleanliness}%`;
    $('#barClean').style.width = `${state.cleanliness}%`;

    const xpPct = state.level >= 5 ? 100 : Math.min(100, Math.round((state.xp / lvInfo.xpNeed) * 100));
    $('#valXp').textContent = state.level >= 5 ? 'MAX' : `${state.xp} / ${lvInfo.xpNeed}`;
    $('#barXp').style.width = `${xpPct}%`;

    renderPetSvg();
    saveState();
  }

  function showStartOverlay() {
    const ov = $('#stageOverlay');
    ov.hidden = false;
    const hasSavedRun = state.started && !state.gameOver && (state.score > 0 || state.xp > 0 || state.level > 1);
    const bestVal = Math.max(best, state.score);
    $('#overlayContent').innerHTML = `
      <div class="v6-menu-hero">
        <div class="v6-menu-emblem"><svg id="menuPetPreview" viewBox="0 0 180 180" aria-hidden="true">${buildPetIllustration(selectedSpecies, 2, false, false)}</svg></div>
        <span class="v6-menu-kicker">Volume 6 · 2.5D Pet Sanctuary</span>
        <h2 class="v6-menu-title">Pixel Pet World</h2>
      </div>
      <p>Adopt a companion in a sunlit timber studio. Nurture Hunger, Joy, Energy &amp; Hygiene up to Level 5 Royal Companion!</p>
      <div class="v6-menu-stats"><span class="v6-best-pill">🏆 Best Score: ${bestVal}</span></div>
      <div class="species-grid">
        ${Object.entries(SPECIES).map(([id, sp]) => `
          <button type="button" class="species-btn ${selectedSpecies === id ? 'is-active' : ''}" data-pick-species="${id}">${sp.label}</button>
        `).join('')}
      </div>
      <input class="name-input" id="petNameInput" type="text" maxlength="16" value="${state.name}" placeholder="Companion name (e.g. Mochi)">
      <div class="v6-menu-actions" style="flex-direction:column;gap:8px;width:100%">
        ${hasSavedRun ? `<button class="v6-continue-btn" id="continueSavedPetBtn" type="button" style="width:100%">Continue with ${state.name} (Lv ${state.level}) →</button>` : ''}
        <button class="pill-btn pill-btn--accent v6-play-pulse" id="startAdoptBtn" type="button" style="width:100%;min-height:42px">${hasSavedRun ? 'Adopt Fresh Companion ★' : 'Start Adventure ★'}</button>
      </div>
      <div class="v6-menu-utils">
        <button type="button" class="v6-util-btn" data-v6-open-settings>⚙ Settings</button>
        <button type="button" class="v6-util-btn" data-v6-toggle-mute aria-pressed="${muted}">${muted ? '🔇 Sound: Off' : '🔊 Sound: On'}</button>
        <button type="button" class="v6-util-btn" id="menuHelpTrigger">❓ How to Play</button>
      </div>
      <div class="menu-credit">Created &amp; Developed by P. Prasad</div>
    `;
    $('#overlayContent').querySelectorAll('[data-pick-species]').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedSpecies = btn.dataset.pickSpecies;
        $('#overlayContent').querySelectorAll('[data-pick-species]').forEach(b => b.classList.toggle('is-active', b === btn));
        const preview = $('#menuPetPreview');
        if (preview) preview.innerHTML = buildPetIllustration(selectedSpecies, 2, false, false);
      });
    });
    $('#menuHelpTrigger')?.addEventListener('click', showHelpOverlay);
    $('#continueSavedPetBtn')?.addEventListener('click', () => {
      state.paused = false;
      ov.hidden = true;
      setStatus(`Welcome back, ${state.name}!`);
      renderHud();
    });
    $('#startAdoptBtn').addEventListener('click', () => {
      const nameVal = ($('#petNameInput').value || 'Mochi').trim().slice(0, 16) || 'Mochi';
      state = { ...defaultState(), species: selectedSpecies, name: nameVal, started: true };
      ov.hidden = true;
      tone(523, 0.1);
      setTimeout(() => tone(659, 0.14), 100);
      spawnParticle('💖', 4);
      setStatus(`Welcome home, ${state.name}!`);
      renderHud();
    });
  }

  function showHelpOverlay() {
    state.paused = true;
    $('#stageOverlay').hidden = false;
    $('#overlayContent').innerHTML = `
      <span class="v6-menu-kicker">Guide &amp; Controls</span>
      <h2>How to Play</h2>
      <p><strong>Care Keys:</strong> <code>1</code> Feed Berry · <code>2</code> Star Catch · <code>3</code> Warm Bath · <code>4</code> Nap/Wake · <code>Space</code> Pet.<br><br>
      <strong>Win Goal:</strong> Evolve to Level 5 Royal Companion while keeping meters above zero. Adjust Graphics Quality in ⚙ Settings anytime.</p>
      <button class="pill-btn pill-btn--accent" id="closeHelpBtn" type="button" style="min-height:42px;padding:8px 24px">Back to Sanctuary</button>
    `;
    $('#closeHelpBtn').addEventListener('click', () => {
      if (state.started && !state.gameOver) {
        state.paused = false;
        $('#stageOverlay').hidden = true;
      } else {
        showStartOverlay();
      }
    });
  }

  function showWinOverlay() {
    state.paused = true;
    $('#stageOverlay').hidden = false;
    if (studio) studio.burstConfetti();
    $('#overlayContent').innerHTML = `
      <span class="v6-menu-kicker">Sanctuary Triumph</span>
      <h2>👑 Royal Companion Unlocked!</h2>
      <p>${state.name} reached Level 5 with a score of <strong>${state.score}</strong> (Best: ${Math.max(best, state.score)})!</p>
      <div class="v6-menu-actions">
        <button class="pill-btn pill-btn--accent" id="continuePlayBtn" type="button">Keep Playing</button>
        <button class="pill-btn" id="winRestartBtn" type="button">Adopt New Pet</button>
      </div>
    `;
    $('#continuePlayBtn').addEventListener('click', () => { state.paused = false; $('#stageOverlay').hidden = true; });
    $('#winRestartBtn').addEventListener('click', showStartOverlay);
  }

  function showGameOverOverlay() {
    state.gameOver = true;
    state.paused = true;
    stopMiniGame(false);
    tone(220, 0.25, 'sawtooth', 0.08);
    $('#stageOverlay').hidden = false;
    $('#overlayContent').innerHTML = `
      <span class="v6-menu-kicker">Rest Required</span>
      <h2>☁️ Off to the Cozy Spa!</h2>
      <p>${state.name} grew exhausted. Final Score: <strong>${state.score}</strong> (Best: ${Math.max(best, state.score)}).</p>
      <button class="pill-btn pill-btn--accent" id="retryPetBtn" type="button" style="min-height:42px;padding:8px 22px">Adopt &amp; Try Again</button>
    `;
    $('#retryPetBtn').addEventListener('click', showStartOverlay);
  }

  function bouncePet() {
    const el = $('#petSprite');
    el.classList.remove('is-happy');
    void el.offsetWidth;
    el.classList.add('is-happy');
  }

  function doFeed() {
    if (!state.started || state.paused || state.gameOver) return;
    if (state.sleeping) { setStatus(`${state.name} is napping! Wake them up first.`); return; }
    state.hunger = clamp(state.hunger + 24);
    state.happiness = clamp(state.happiness + 6);
    addXp(18, 20);
    tone(520, 0.09);
    spawnParticle('🍓', 4);
    bouncePet();
    setStatus(`${state.name} munched a fresh strawberry!`);
    renderHud();
  }

  function doClean() {
    if (!state.started || state.paused || state.gameOver) return;
    if (state.sleeping) { setStatus(`${state.name} is sleeping!`); return; }
    state.cleanliness = clamp(state.cleanliness + 32);
    state.happiness = clamp(state.happiness + 8);
    addXp(16, 20);
    tone(660, 0.09);
    spawnParticle('🫧', 5);
    bouncePet();
    setStatus(`Sparkling clean after a warm bubble bath!`);
    renderHud();
  }

  function doSleep() {
    if (!state.started || state.paused || state.gameOver) return;
    stopMiniGame(false);
    state.sleeping = !state.sleeping;
    tone(state.sleeping ? 330 : 587, 0.12);
    setStatus(state.sleeping ? `${state.name} curled up for a cozy nap.` : `${state.name} woke up refreshed!`);
    renderHud();
  }

  function stopMiniGame(reward = true) {
    clearInterval(miniTimerId);
    clearInterval(miniSpawnId);
    miniTimerId = null;
    miniSpawnId = null;
    $('#miniGameLayer').hidden = true;
    $('#miniArena').innerHTML = '';
    if (reward && miniCaught > 0) {
      const bonus = miniCaught * 5;
      state.coins += bonus;
      state.happiness = clamp(state.happiness + miniCaught * 4);
      addXp(miniCaught * 8, miniCaught * 15);
      setStatus(`Star Catch finished! Earned +${bonus} coins!`);
      renderHud();
    }
  }

  function startMiniGame() {
    if (!state.started || state.paused || state.gameOver) return;
    if (state.sleeping) { setStatus(`Wake ${state.name} up before playing!`); return; }
    if (state.energy < 15) { setStatus(`${state.name} is too tired — take a nap first!`); return; }
    stopMiniGame(false);
    miniSec = 12;
    miniCaught = 0;
    $('#miniTimer').textContent = '12';
    $('#miniCaught').textContent = '0';
    $('#miniGameLayer').hidden = false;

    const spawnStar = () => {
      const arena = $('#miniArena');
      if (!arena || $('#miniGameLayer').hidden) return;
      const star = document.createElement('button');
      star.type = 'button';
      star.className = 'falling-star';
      star.textContent = '★';
      star.setAttribute('aria-label', 'Catch falling star');
      const maxX = Math.max(40, arena.clientWidth - 48);
      star.style.left = `${Math.random() * maxX}px`;
      star.style.top = '-44px';
      arena.appendChild(star);

      let y = -44;
      const speed = 2.2 + Math.random() * 1.8;
      const fall = () => {
        if (!star.isConnected || $('#miniGameLayer').hidden) return;
        y += speed;
        star.style.top = `${y}px`;
        if (y > arena.clientHeight) { star.remove(); return; }
        requestAnimationFrame(fall);
      };
      star.addEventListener('pointerdown', () => {
        miniCaught += 1;
        $('#miniCaught').textContent = String(miniCaught);
        tone(784 + miniCaught * 30, 0.08);
        spawnParticle('✨', 2);
        star.remove();
      });
      requestAnimationFrame(fall);
    };

    spawnStar();
    miniSpawnId = setInterval(spawnStar, 620);
    miniTimerId = setInterval(() => {
      miniSec -= 1;
      $('#miniTimer').textContent = String(miniSec);
      if (miniSec <= 0) {
        state.energy = clamp(state.energy - 12);
        stopMiniGame(true);
      }
    }, 1000);
  }

  function buyItem(kind) {
    if (!state.started || state.paused || state.gameOver) return;
    const shop = {
      cake: { cost: 15, hunger: 35, happy: 18, xp: 28, icon: '🧁', msg: 'Star Cake boosted Hunger & Joy!' },
      boba: { cost: 12, energy: 25, happy: 15, xp: 22, icon: '🧋', msg: 'Sweet Boba Tea restored Energy!' },
      plush: { cost: 20, happy: 40, xp: 35, icon: '🧸', msg: 'Plush Toy made your companion ecstatic!' }
    }[kind];
    if (!shop || state.coins < shop.cost) {
      setStatus(`Not enough coins! Play Star Catch to earn more.`);
      tone(240, 0.08);
      return;
    }
    state.coins -= shop.cost;
    state.hunger = clamp(state.hunger + (shop.hunger || 0));
    state.happiness = clamp(state.happiness + (shop.happy || 0));
    state.energy = clamp(state.energy + (shop.energy || 0));
    addXp(shop.xp, 35);
    tone(740, 0.11);
    spawnParticle(shop.icon, 5);
    bouncePet();
    setStatus(shop.msg);
    renderHud();
  }

  $('#petSprite').addEventListener('click', () => {
    if (!state.started || state.paused || state.gameOver || state.sleeping) return;
    state.happiness = clamp(state.happiness + 4);
    addXp(5, 5);
    tone(620, 0.06);
    spawnParticle('💖', 3);
    bouncePet();
    renderHud();
  });

  $('#actFeed').addEventListener('click', doFeed);
  $('#actPlay').addEventListener('click', startMiniGame);
  $('#actClean').addEventListener('click', doClean);
  $('#actSleep').addEventListener('click', doSleep);
  $('#miniStopBtn').addEventListener('click', () => stopMiniGame(true));
  document.querySelectorAll('[data-buy]').forEach(btn => btn.addEventListener('click', () => buyItem(btn.dataset.buy)));

  $('#helpBtn').addEventListener('click', showHelpOverlay);
  $('#muteBtn').addEventListener('click', () => {
    muted = !muted;
    $('#muteBtn').textContent = muted ? '🔇 Muted' : '🔊 SFX';
    $('#muteBtn').setAttribute('aria-pressed', String(muted));
  });
  $('#pauseBtn').addEventListener('click', () => {
    if (!state.started || state.gameOver) return;
    state.paused = !state.paused;
    $('#pauseBtn').textContent = state.paused ? 'Resume' : 'Pause';
    if (state.paused) {
      stopMiniGame(false);
      $('#stageOverlay').hidden = false;
      $('#overlayContent').innerHTML = `
        <span class="v6-menu-kicker">Paused</span>
        <h2>Sanctuary Paused</h2>
        <p>Take a break! Your pet's needs are safely paused.</p>
        <button class="pill-btn pill-btn--accent" id="resumeNowBtn" type="button" style="min-height:42px;padding:8px 24px">Resume</button>`;
      $('#resumeNowBtn').addEventListener('click', () => {
        state.paused = false;
        $('#pauseBtn').textContent = 'Pause';
        $('#stageOverlay').hidden = true;
      });
    } else {
      $('#stageOverlay').hidden = true;
    }
  });
  $('#restartBtn').addEventListener('click', () => {
    stopMiniGame(false);
    showStartOverlay();
  });

  document.addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
    if (e.key === '1') doFeed();
    else if (e.key === '2') startMiniGame();
    else if (e.key === '3') doClean();
    else if (e.key === '4') doSleep();
    else if (e.key.toLowerCase() === 'p') $('#pauseBtn').click();
    else if (e.key.toLowerCase() === 'm') $('#muteBtn').click();
    else if (e.key === ' ') { e.preventDefault(); $('#petSprite').click(); }
  });

  const tickTimer = setInterval(() => {
    if (!state.started || state.paused || state.gameOver) return;
    if (state.sleeping) {
      state.energy = clamp(state.energy + 4);
      state.hunger = clamp(state.hunger - 1);
      if (state.energy >= 100) {
        state.sleeping = false;
        setStatus(`${state.name} is fully rested and awake!`);
      }
    } else {
      state.hunger = clamp(state.hunger - 2);
      state.happiness = clamp(state.happiness - 1.5);
      state.energy = clamp(state.energy - 1);
      state.cleanliness = clamp(state.cleanliness - 1);
    }
    if (state.hunger === 0 && state.happiness === 0 && state.energy === 0) {
      showGameOverOverlay();
      return;
    }
    renderHud();
  }, 3000);

  window.addEventListener('beforeunload', () => clearInterval(tickTimer));
  renderHud();
  showStartOverlay();
})();
