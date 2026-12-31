/* Pixel Pet World — Virtual Pet Simulator (Vanilla ES6+)
 * Created & Developed by P. Prasad · MiniBuild_50 Volume 6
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
    cat: { label: 'Mochi Cat', body: '#FFD6EA', ear: '#FF9EC9', cheek: '#FF7EB6' },
    bunny: { label: 'Boba Bunny', body: '#E0F2FE', ear: '#7DD3FC', cheek: '#F9A8D4' },
    dino: { label: 'Sprout Dino', body: '#DCFCE7', ear: '#86EFAC', cheek: '#FDBA74' }
  };

  let audioCtx = null;
  let muted = false;

  function tone(freq, dur = 0.09, type = 'triangle', vol = 0.1) {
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
  let tickTimer = null;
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

  function renderPetSvg() {
    const sp = SPECIES[state.species] || SPECIES.cat;
    const moodSad = state.hunger < 25 || state.happiness < 25 || state.cleanliness < 25;
    const eyes = state.sleeping
      ? '<path d="M56 76 Q64 82 72 76 M88 76 Q96 82 104 76" fill="none" stroke="#3B2D4A" stroke-width="4" stroke-linecap="round"/>'
      : moodSad
        ? '<circle cx="64" cy="76" r="5" fill="#3B2D4A"/><circle cx="96" cy="76" r="5" fill="#3B2D4A"/><path d="M72 96 Q80 90 88 96" fill="none" stroke="#3B2D4A" stroke-width="3.5" stroke-linecap="round"/>'
        : '<circle cx="64" cy="75" r="6" fill="#3B2D4A"/><circle cx="66" cy="73" r="2" fill="#fff"/><circle cx="96" cy="75" r="6" fill="#3B2D4A"/><circle cx="98" cy="73" r="2" fill="#fff"/><path d="M72 90 Q80 98 88 90" fill="none" stroke="#3B2D4A" stroke-width="3.5" stroke-linecap="round"/>';

    let ears = '';
    if (state.species === 'bunny') {
      ears = `<ellipse cx="56" cy="34" rx="13" ry="28" fill="${sp.body}" stroke="#3B2D4A" stroke-width="3.5"/><ellipse cx="56" cy="35" rx="7" ry="18" fill="${sp.ear}"/><ellipse cx="104" cy="34" rx="13" ry="28" fill="${sp.body}" stroke="#3B2D4A" stroke-width="3.5"/><ellipse cx="104" cy="35" rx="7" ry="18" fill="${sp.ear}"/>`;
    } else if (state.species === 'dino') {
      ears = `<polygon points="70,38 80,20 90,38" fill="${sp.ear}" stroke="#3B2D4A" stroke-width="3"/><polygon points="52,46 58,28 68,40" fill="${sp.ear}" stroke="#3B2D4A" stroke-width="3"/><polygon points="92,40 102,28 108,46" fill="${sp.ear}" stroke="#3B2D4A" stroke-width="3"/>`;
    } else {
      ears = `<polygon points="40,62 46,28 70,48" fill="${sp.body}" stroke="#3B2D4A" stroke-width="3.5"/><polygon points="47,56 50,36 64,48" fill="${sp.ear}"/><polygon points="120,62 114,28 90,48" fill="${sp.body}" stroke="#3B2D4A" stroke-width="3.5"/><polygon points="113,56 110,36 96,48" fill="${sp.ear}"/>`;
    }
    const crown = state.level >= 5 ? '<polygon points="62,36 68,18 80,28 92,18 98,36" fill="#FBBF24" stroke="#3B2D4A" stroke-width="2.5"/>' : '';

    $('#petSvg').innerHTML = `
      <ellipse cx="80" cy="138" rx="44" ry="10" fill="rgba(59,45,74,0.14)"/>
      ${ears}${crown}
      <rect x="34" y="42" width="92" height="84" rx="42" fill="${sp.body}" stroke="#3B2D4A" stroke-width="3.5"/>
      <ellipse cx="52" cy="86" rx="8" ry="5" fill="${sp.cheek}" opacity="0.75"/>
      <ellipse cx="108" cy="86" rx="8" ry="5" fill="${sp.cheek}" opacity="0.75"/>
      ${eyes}
      <ellipse cx="58" cy="126" rx="11" ry="8" fill="${sp.body}" stroke="#3B2D4A" stroke-width="3"/>
      <ellipse cx="102" cy="126" rx="11" ry="8" fill="${sp.body}" stroke="#3B2D4A" stroke-width="3"/>
    `;
    $('#petSprite').classList.toggle('is-sleeping', state.sleeping);
    $('#petZzz').hidden = !state.sleeping;
    $('#petViewport').classList.toggle('is-night', state.sleeping);
  }

  function spawnParticle(emoji, count = 3) {
    const layer = $('#particleLayer');
    for (let i = 0; i < count; i++) {
      const span = document.createElement('span');
      span.className = 'pop-particle';
      span.textContent = emoji;
      span.style.left = `${35 + Math.random() * 30}%`;
      span.style.top = `${36 + Math.random() * 24}%`;
      layer.appendChild(span);
      setTimeout(() => span.remove(), 1050);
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
      spawnParticle('✨', 6);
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
    $('#hudCoins').textContent = String(state.coins);
    $('#hudScore').textContent = String(state.score);
    $('#hudBest').textContent = String(Math.max(best, state.score));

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
    $('#overlayContent').innerHTML = `
      <h2>Adopt Your Pixel Pet</h2>
      <p>Keep Hunger, Happiness, Energy, and Cleanliness healthy. Play Star Catch for coins and evolve to Level 5 Royal Companion!</p>
      <div class="species-grid">
        ${Object.entries(SPECIES).map(([id, sp]) => `
          <button type="button" class="species-btn ${selectedSpecies === id ? 'is-active' : ''}" data-pick-species="${id}">${sp.label}</button>
        `).join('')}
      </div>
      <input class="name-input" id="petNameInput" type="text" maxlength="16" value="${state.name}" placeholder="Pet name (e.g. Mochi)">
      <button class="pill-btn pill-btn--pink" id="startAdoptBtn" type="button" style="width:100%;min-height:44px">Start Adventure ★</button>
    `;
    $('#overlayContent').querySelectorAll('[data-pick-species]').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedSpecies = btn.dataset.pickSpecies;
        $('#overlayContent').querySelectorAll('[data-pick-species]').forEach(b => b.classList.toggle('is-active', b === btn));
      });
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
      <h2>How to Play</h2>
      <p><strong>Care:</strong> Keys <code>1</code> Feed, <code>2</code> Star Catch mini-game, <code>3</code> Bubble Bath, <code>4</code> Nap/Wake, or click your pet for hearts!<br><br>
      <strong>Goal:</strong> Reach Level 5 Royal Companion to win! Don't let all three main meters hit zero.</p>
      <button class="pill-btn pill-btn--pink" id="closeHelpBtn" type="button">Resume Game</button>
    `;
    $('#closeHelpBtn').addEventListener('click', () => {
      state.paused = false;
      $('#stageOverlay').hidden = true;
    });
  }

  function showWinOverlay() {
    state.paused = true;
    $('#stageOverlay').hidden = false;
    $('#overlayContent').innerHTML = `
      <h2>👑 Royal Companion Unlocked!</h2>
      <p>${state.name} reached Level 5 with a score of <strong>${state.score}</strong>!</p>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
        <button class="pill-btn pill-btn--pink" id="continuePlayBtn" type="button">Keep Playing</button>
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
      <h2>☁️ Off to the Pet Spa!</h2>
      <p>${state.name} got exhausted and wandered to the Cozy Spa. Final Score: <strong>${state.score}</strong> (Best: ${Math.max(best, state.score)}).</p>
      <button class="pill-btn pill-btn--pink" id="retryPetBtn" type="button">Adopt &amp; Try Again</button>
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
    setStatus(`${state.name} munched a sweet strawberry!`);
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
    setStatus(`Sparkling clean after a bubble bath!`);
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
      star.textContent = '⭐';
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
      plush: { cost: 20, happy: 40, xp: 35, icon: '🧸', msg: 'New Plushie made your pet ecstatic!' }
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
    $('#muteBtn').textContent = muted ? 'SFX: Muted' : 'SFX: On';
    $('#muteBtn').setAttribute('aria-pressed', String(muted));
  });
  $('#pauseBtn').addEventListener('click', () => {
    if (!state.started || state.gameOver) return;
    state.paused = !state.paused;
    $('#pauseBtn').textContent = state.paused ? 'Resume' : 'Pause';
    if (state.paused) {
      stopMiniGame(false);
      $('#stageOverlay').hidden = false;
      $('#overlayContent').innerHTML = `<h2>Game Paused</h2><p>Take a breather! Your pet's needs are safely paused.</p><button class="pill-btn pill-btn--pink" id="resumeNowBtn" type="button">Resume</button>`;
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

  tickTimer = setInterval(() => {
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

  renderHud();
  if (!state.started || state.gameOver) showStartOverlay();
  else $('#stageOverlay').hidden = true;
})();
