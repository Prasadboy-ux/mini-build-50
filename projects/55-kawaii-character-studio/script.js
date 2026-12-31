(() => {
  'use strict';

  const LOOKBOOK_KEY = 'mb50_kawaii_lookbook_v1';
  const BEST_KEY = 'mb50_kawaii_studio_best_v1';

  const SKINS = [
    { id: 'porcelain', name: 'Peach Cream', hex: '#ffe3d8', shadow: '#f6c3b2' },
    { id: 'ivory', name: 'Soft Vanilla', hex: '#fff0e5', shadow: '#edd1be' },
    { id: 'warm', name: 'Honey Glow', hex: '#f4c7a5', shadow: '#dc9f77' },
    { id: 'caramel', name: 'Warm Cocoa', hex: '#d39773', shadow: '#b17450' },
    { id: 'pastel', name: 'Moon Mint', hex: '#ddf9ef', shadow: '#b5e3d4' },
    { id: 'lavskin', name: 'Fairy Lilac', hex: '#efe2ff', shadow: '#cfb9f0' }
  ];

  const HAIR_COLORS = ['#3b2c4e', '#ff85b3', '#7cc6fe', '#ffd166', '#b388ff', '#5fd4b2', '#ff7f66', '#fff5fa'];
  const OUTFIT_COLORS = ['#ff88b8', '#7ac7ff', '#9c88ff', '#56d1a8', '#ffba6b', '#414068', '#fff4f9'];

  const HAIRSTYLES = [
    { id: 'bob', name: 'Fluffy Bob' },
    { id: 'pigtails', name: 'Twin Buns & Tails' },
    { id: 'waves', name: 'Dreamy Waves' },
    { id: 'short', name: 'Sparky Short' },
    { id: 'braids', name: 'Ribbon Braids' },
    { id: 'curly', name: 'Cloud Curls' }
  ];

  const EXPRESSIONS = [
    { id: 'happy', name: 'Happy Sparkle' },
    { id: 'wink', name: 'Cheeky Wink' },
    { id: 'starry', name: 'Starry Eyes' },
    { id: 'shy', name: 'Pastel Shy' },
    { id: 'cool', name: 'Idol Shades' }
  ];

  const OUTFITS = [
    { id: 'hoodie', name: 'Cozy Hoodie' },
    { id: 'sailor', name: 'Sailor Dress' },
    { id: 'overalls', name: 'Star Overalls' },
    { id: 'idol', name: 'Idol Ribbon Top' },
    { id: 'kimono', name: 'Sakura Haori' }
  ];

  const HEADWEAR = [
    { id: 'none', name: 'Bare Hair' },
    { id: 'cat', name: 'Cat Ears' },
    { id: 'bunny', name: 'Bunny Ears' },
    { id: 'beret', name: 'Pastel Beret' },
    { id: 'crown', name: 'Star Crown' },
    { id: 'bow', name: 'Giant Ribbon' }
  ];

  const PROPS = [
    { id: 'none', name: 'No Prop' },
    { id: 'boba', name: 'Strawberry Boba' },
    { id: 'wand', name: 'Magic Wand' },
    { id: 'gamepad', name: 'Pastel Gamepad' },
    { id: 'bear', name: 'Plushie Bear' }
  ];

  const BACKDROPS = [
    { id: 'sakura', name: 'Sakura Cloud', top: '#ffd8eb', bot: '#fff5fb' },
    { id: 'sky', name: 'Sky Soda', top: '#bde9ff', bot: '#f2fbff' },
    { id: 'twilight', name: 'Idol Lavender', top: '#cbb9ff', bot: '#ffe9f8' },
    { id: 'mint', name: 'Matcha Cream', top: '#bdf7e2', bot: '#f4fff9' }
  ];

  const CHALLENGES = [
    { title: 'Cozy Café Neko', req: { headwear: 'cat', outfit: 'hoodie', prop: 'boba' }, labels: ['Cat Ears', 'Cozy Hoodie', 'Strawberry Boba'] },
    { title: 'Starlight Idol Debut', req: { headwear: 'crown', outfit: 'sailor', prop: 'wand' }, labels: ['Star Crown', 'Sailor Dress', 'Magic Wand'] },
    { title: 'Arcade Bunny Pro', req: { headwear: 'bunny', outfit: 'overalls', prop: 'gamepad' }, labels: ['Bunny Ears', 'Star Overalls', 'Pastel Gamepad'] },
    { title: 'Bakery Painter', req: { headwear: 'beret', expression: 'wink', prop: 'bear' }, labels: ['Pastel Beret', 'Cheeky Wink', 'Plushie Bear'] },
    { title: 'Cherry Blossom Festival', req: { headwear: 'bow', outfit: 'kimono', expression: 'starry' }, labels: ['Giant Ribbon', 'Sakura Haori', 'Starry Eyes'] }
  ];

  const TABS = [
    { id: 'hair', label: '1. Hair' },
    { id: 'face', label: '2. Face & Skin' },
    { id: 'outfit', label: '3. Outfit' },
    { id: 'head', label: '4. Ears & Hats' },
    { id: 'prop', label: '5. Props' },
    { id: 'bg', label: '6. Backdrop' }
  ];

  const els = {
    svg: document.getElementById('chibiSvg'),
    categoryTabs: document.getElementById('categoryTabs'),
    optionPanel: document.getElementById('optionPanel'),
    briefBanner: document.getElementById('briefBanner'),
    briefTitle: document.getElementById('briefTitle'),
    briefReqs: document.getElementById('briefReqs'),
    lookbookGrid: document.getElementById('lookbookGrid'),
    lookCount: document.getElementById('lookCount'),
    hudRound: document.getElementById('hudRound'),
    hudTimer: document.getElementById('hudTimer'),
    hudHearts: document.getElementById('hudHearts'),
    hudScore: document.getElementById('hudScore'),
    hudBest: document.getElementById('hudBest'),
    startOverlay: document.getElementById('startOverlay'),
    pauseOverlay: document.getElementById('pauseOverlay'),
    endOverlay: document.getElementById('endOverlay'),
    endBadge: document.getElementById('endBadge'),
    endTitle: document.getElementById('endTitle'),
    endBody: document.getElementById('endBody'),
    endStats: document.getElementById('endStats'),
    btnModeToggle: document.getElementById('btnModeToggle'),
    btnStartPause: document.getElementById('btnStartPause'),
    btnRestart: document.getElementById('btnRestart'),
    btnMute: document.getElementById('btnMute'),
    btnHelp: document.getElementById('btnHelp'),
    btnOverlayStart: document.getElementById('btnOverlayStart'),
    btnResume: document.getElementById('btnResume'),
    btnPauseRestart: document.getElementById('btnPauseRestart'),
    btnEndRestart: document.getElementById('btnEndRestart'),
    btnSwitchFree: document.getElementById('btnSwitchFree'),
    btnRandomize: document.getElementById('btnRandomize'),
    btnSaveLook: document.getElementById('btnSaveLook'),
    btnExportPng: document.getElementById('btnExportPng'),
    btnSubmitLook: document.getElementById('btnSubmitLook')
  };

  let audioCtx = null;
  let timerId = null;

  const state = {
    mode: 'challenge', // 'challenge' | 'free'
    started: false,
    paused: false,
    ended: false,
    muted: false,
    activeTab: 'hair',
    roundIndex: 0,
    timeLeft: 45,
    hearts: 3,
    score: 0,
    bestScore: Number(localStorage.getItem(BEST_KEY) || 0),
    lookbook: [],
    avatar: {
      skin: 'porcelain',
      hair: 'pigtails',
      hairColor: '#ff85b3',
      expression: 'happy',
      outfit: 'sailor',
      outfitColor: '#7ac7ff',
      headwear: 'cat',
      prop: 'boba',
      backdrop: 'sakura'
    }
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

  function playNote(freq, dur = 0.08, type = 'sine', vol = 0.07, endFreq = null) {
    const ac = getAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  function renderAvatar() {
    const av = state.avatar;
    const skin = SKINS.find(s => s.id === av.skin) || SKINS[0];
    const bg = BACKDROPS.find(b => b.id === av.backdrop) || BACKDROPS[0];

    let hairBack = '';
    if (av.hair === 'pigtails') {
      hairBack = `
        <path d="M106 142 Q64 162 72 248 Q98 258 122 222 Z" fill="${av.hairColor}"/>
        <path d="M254 142 Q296 162 288 248 Q262 258 238 222 Z" fill="${av.hairColor}"/>
        <circle cx="104" cy="140" r="24" fill="${av.hairColor}"/>
        <circle cx="256" cy="140" r="24" fill="${av.hairColor}"/>
      `;
    } else if (av.hair === 'waves') {
      hairBack = `<path d="M102 150 Q78 245 104 316 Q180 330 256 316 Q282 245 258 150 Z" fill="${av.hairColor}"/>`;
    } else if (av.hair === 'braids') {
      hairBack = `
        <rect x="100" y="195" width="24" height="106" rx="12" fill="${av.hairColor}"/>
        <rect x="236" y="195" width="24" height="106" rx="12" fill="${av.hairColor}"/>
        <circle cx="112" cy="285" r="7" fill="#ff73b3"/>
        <circle cx="248" cy="285" r="7" fill="#ff73b3"/>
      `;
    } else if (av.hair === 'curly') {
      hairBack = `
        <circle cx="108" cy="185" r="36" fill="${av.hairColor}"/>
        <circle cx="252" cy="185" r="36" fill="${av.hairColor}"/>
        <circle cx="118" cy="240" r="30" fill="${av.hairColor}"/>
        <circle cx="242" cy="240" r="30" fill="${av.hairColor}"/>
      `;
    } else if (av.hair === 'bob') {
      hairBack = `<path d="M104 164 Q94 236 118 256 L242 256 Q266 236 256 164 Z" fill="${av.hairColor}"/>`;
    }

    let hairFront = '';
    if (av.hair === 'short') {
      hairFront = `<path d="M112 162 Q138 112 180 112 Q222 112 248 162 Q224 140 198 158 Q180 132 162 158 Q136 140 112 162 Z" fill="${av.hairColor}"/>`;
    } else {
      hairFront = `<path d="M110 172 Q120 108 180 108 Q240 108 250 172 Q222 146 180 164 Q138 146 110 172 Z" fill="${av.hairColor}"/>`;
    }

    let eyesMarkup = '';
    if (av.expression === 'wink') {
      eyesMarkup = `
        <ellipse cx="152" cy="186" rx="10" ry="12" fill="#2b2142"/>
        <circle cx="149" cy="182" r="3.5" fill="#fff"/>
        <path d="M196 186 Q208 176 220 186" stroke="#2b2142" stroke-width="4" fill="none" stroke-linecap="round"/>
      `;
    } else if (av.expression === 'starry') {
      eyesMarkup = `
        <ellipse cx="152" cy="186" rx="11" ry="13" fill="#2b2142"/>
        <ellipse cx="208" cy="186" rx="11" ry="13" fill="#2b2142"/>
        <text x="152" y="190" font-size="13" fill="#ffe169" text-anchor="middle">★</text>
        <text x="208" y="190" font-size="13" fill="#ffe169" text-anchor="middle">★</text>
      `;
    } else if (av.expression === 'shy') {
      eyesMarkup = `
        <circle cx="152" cy="188" r="9" fill="#2b2142"/>
        <circle cx="208" cy="188" r="9" fill="#2b2142"/>
        <circle cx="149" cy="184" r="3" fill="#fff"/>
        <circle cx="205" cy="184" r="3" fill="#fff"/>
      `;
    } else if (av.expression === 'cool') {
      eyesMarkup = `
        <rect x="132" y="175" width="38" height="20" rx="7" fill="#2b2142" stroke="#ff73b3" stroke-width="2.5"/>
        <rect x="190" y="175" width="38" height="20" rx="7" fill="#2b2142" stroke="#ff73b3" stroke-width="2.5"/>
        <line x1="170" y1="183" x2="190" y2="183" stroke="#ff73b3" stroke-width="3"/>
      `;
    } else {
      eyesMarkup = `
        <ellipse cx="152" cy="186" rx="10" ry="12" fill="#2b2142"/>
        <ellipse cx="208" cy="186" rx="10" ry="12" fill="#2b2142"/>
        <circle cx="149" cy="181" r="3.5" fill="#fff"/>
        <circle cx="205" cy="181" r="3.5" fill="#fff"/>
      `;
    }

    let outfitMarkup = '';
    if (av.outfit === 'sailor') {
      outfitMarkup = `
        <path d="M124 252 L236 252 L254 364 L106 364 Z" fill="#ffffff" stroke="#d9d8eb" stroke-width="2"/>
        <path d="M132 252 L180 294 L228 252 Z" fill="${av.outfitColor}"/>
        <circle cx="180" cy="289" r="8" fill="#ff66a3"/>
      `;
    } else if (av.outfit === 'hoodie') {
      outfitMarkup = `
        <rect x="116" y="250" width="128" height="114" rx="28" fill="${av.outfitColor}"/>
        <rect x="148" y="302" width="64" height="34" rx="12" fill="rgba(255,255,255,0.35)"/>
        <line x1="168" y1="256" x2="168" y2="286" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
        <line x1="192" y1="256" x2="192" y2="286" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
      `;
    } else if (av.outfit === 'overalls') {
      outfitMarkup = `
        <rect x="122" y="252" width="116" height="112" rx="18" fill="#fff6fb"/>
        <rect x="134" y="286" width="92" height="78" rx="12" fill="${av.outfitColor}"/>
        <rect x="142" y="252" width="14" height="38" fill="${av.outfitColor}"/>
        <rect x="204" y="252" width="14" height="38" fill="${av.outfitColor}"/>
        <text x="180" y="330" font-size="22" fill="#ffe169" text-anchor="middle">★</text>
      `;
    } else if (av.outfit === 'kimono') {
      outfitMarkup = `
        <path d="M112 252 L248 252 L258 364 L102 364 Z" fill="${av.outfitColor}"/>
        <path d="M150 252 L180 302 L210 252" fill="none" stroke="#fff5fa" stroke-width="10"/>
        <rect x="130" y="304" width="100" height="22" fill="#ff73b3"/>
      `;
    } else {
      outfitMarkup = `
        <path d="M126 252 L234 252 L246 364 L114 364 Z" fill="${av.outfitColor}"/>
        <path d="M150 252 Q180 280 210 252" fill="#fff" opacity="0.75"/>
        <circle cx="180" cy="284" r="9" fill="#ffe169"/>
      `;
    }

    let headMarkup = '';
    if (av.headwear === 'cat') {
      headMarkup = `
        <polygon points="116,136 108,82 152,118" fill="#fff" stroke="#ff73b3" stroke-width="4"/>
        <polygon points="244,136 252,82 208,118" fill="#fff" stroke="#ff73b3" stroke-width="4"/>
      `;
    } else if (av.headwear === 'bunny') {
      headMarkup = `
        <ellipse cx="144" cy="78" rx="15" ry="42" fill="#fff" stroke="#ff88bc" stroke-width="4"/>
        <ellipse cx="216" cy="78" rx="15" ry="42" fill="#fff" stroke="#ff88bc" stroke-width="4"/>
        <ellipse cx="144" cy="82" rx="7" ry="26" fill="#ffc2df"/>
        <ellipse cx="216" cy="82" rx="7" ry="26" fill="#ffc2df"/>
      `;
    } else if (av.headwear === 'beret') {
      headMarkup = `
        <ellipse cx="184" cy="108" rx="68" ry="24" transform="rotate(-10 184 108)" fill="#ff84b7"/>
        <rect x="178" y="80" width="8" height="14" rx="4" fill="#c94b82"/>
      `;
    } else if (av.headwear === 'crown') {
      headMarkup = `
        <polygon points="142,118 152,82 180,104 208,82 218,118" fill="#ffd966" stroke="#f0a830" stroke-width="3"/>
        <circle cx="180" cy="104" r="6" fill="#ff73b3"/>
      `;
    } else if (av.headwear === 'bow') {
      headMarkup = `
        <polygon points="180,110 132,84 138,128" fill="#ff6ca8"/>
        <polygon points="180,110 228,84 222,128" fill="#ff6ca8"/>
        <circle cx="180" cy="110" r="10" fill="#ff9ac4"/>
      `;
    }

    let propMarkup = '';
    if (av.prop === 'boba') {
      propMarkup = `
        <rect x="266" y="256" width="42" height="58" rx="10" fill="#ffd6e8" stroke="#c96e95" stroke-width="3"/>
        <line x1="287" y1="226" x2="294" y2="262" stroke="#ff6ba9" stroke-width="6" stroke-linecap="round"/>
        <circle cx="279" cy="302" r="4" fill="#4f3548"/>
        <circle cx="294" cy="304" r="4" fill="#4f3548"/>
        <circle cx="286" cy="293" r="4" fill="#4f3548"/>
      `;
    } else if (av.prop === 'wand') {
      propMarkup = `
        <line x1="284" y1="322" x2="300" y2="230" stroke="#c89eff" stroke-width="7" stroke-linecap="round"/>
        <text x="301" y="232" font-size="34" fill="#ffd966" text-anchor="middle">★</text>
      `;
    } else if (av.prop === 'gamepad') {
      propMarkup = `
        <rect x="252" y="268" width="76" height="44" rx="20" fill="#a8e6ff" stroke="#538fd1" stroke-width="3"/>
        <circle cx="274" cy="290" r="7" fill="#fff"/>
        <circle cx="308" cy="285" r="4" fill="#ff6ba9"/>
        <circle cx="308" cy="296" r="4" fill="#ffd166"/>
      `;
    } else if (av.prop === 'bear') {
      propMarkup = `
        <circle cx="274" cy="258" r="9" fill="#d9a477"/>
        <circle cx="304" cy="258" r="9" fill="#d9a477"/>
        <circle cx="289" cy="276" r="24" fill="#e5b88f"/>
        <circle cx="281" cy="274" r="3" fill="#2b2142"/>
        <circle cx="297" cy="274" r="3" fill="#2b2142"/>
        <ellipse cx="289" cy="284" rx="8" ry="6" fill="#fff5eb"/>
      `;
    }

    els.svg.innerHTML = `
      <defs>
        <linearGradient id="bgGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${bg.top}"/>
          <stop offset="100%" stop-color="${bg.bot}"/>
        </linearGradient>
      </defs>
      <rect width="360" height="400" rx="24" fill="url(#bgGrad)"/>
      <circle cx="72" cy="74" r="20" fill="rgba(255,255,255,0.45)"/>
      <circle cx="296" cy="96" r="14" fill="rgba(255,255,255,0.45)"/>
      ${hairBack}
      <!-- Neck & Body -->
      <rect x="166" y="226" width="28" height="32" rx="10" fill="${skin.shadow}"/>
      ${outfitMarkup}
      <!-- Arms -->
      <ellipse cx="106" cy="296" rx="16" ry="28" transform="rotate(14 106 296)" fill="${skin.hex}"/>
      <ellipse cx="254" cy="296" rx="16" ry="28" transform="rotate(-14 254 296)" fill="${skin.hex}"/>
      <!-- Head -->
      <ellipse cx="180" cy="176" rx="68" ry="64" fill="${skin.hex}"/>
      <ellipse cx="136" cy="202" rx="12" ry="7" fill="rgba(255,112,155,0.38)"/>
      <ellipse cx="224" cy="202" rx="12" ry="7" fill="rgba(255,112,155,0.38)"/>
      ${eyesMarkup}
      <path d="M172 206 Q180 214 188 206" stroke="#c95b7f" stroke-width="3" fill="none" stroke-linecap="round"/>
      ${hairFront}
      ${headMarkup}
      ${propMarkup}
    `;
  }

  function renderTabsAndOptions() {
    els.categoryTabs.innerHTML = '';
    TABS.forEach(tab => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cat-tab${state.activeTab === tab.id ? ' is-active' : ''}`;
      btn.textContent = tab.label;
      btn.addEventListener('click', () => {
        state.activeTab = tab.id;
        renderTabsAndOptions();
      });
      els.categoryTabs.appendChild(btn);
    });

    els.optionPanel.innerHTML = '';
    if (state.activeTab === 'hair') {
      appendOptionGrid('Hairstyle', HAIRSTYLES, 'hair');
      appendSwatches('Hair Color', HAIR_COLORS, 'hairColor');
    } else if (state.activeTab === 'face') {
      appendOptionGrid('Expression', EXPRESSIONS, 'expression');
      appendOptionGrid('Skin Tone', SKINS, 'skin');
    } else if (state.activeTab === 'outfit') {
      appendOptionGrid('Outfit', OUTFITS, 'outfit');
      appendSwatches('Outfit Color', OUTFIT_COLORS, 'outfitColor');
    } else if (state.activeTab === 'head') {
      appendOptionGrid('Ears & Hats', HEADWEAR, 'headwear');
    } else if (state.activeTab === 'prop') {
      appendOptionGrid('Handheld Prop', PROPS, 'prop');
    } else if (state.activeTab === 'bg') {
      appendOptionGrid('Studio Backdrop', BACKDROPS, 'backdrop');
    }
  }

  function appendOptionGrid(label, items, field) {
    const title = document.createElement('div');
    title.className = 'option-section-label';
    title.textContent = label;
    els.optionPanel.appendChild(title);

    const grid = document.createElement('div');
    grid.className = 'option-grid';
    items.forEach(it => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `opt-chip${state.avatar[field] === it.id ? ' is-selected' : ''}`;
      btn.textContent = it.name;
      btn.addEventListener('click', () => {
        state.avatar[field] = it.id;
        playNote(640, 0.06, 'sine', 0.06, 780);
        refreshAll();
      });
      grid.appendChild(btn);
    });
    els.optionPanel.appendChild(grid);
  }

  function appendSwatches(label, colors, field) {
    const title = document.createElement('div');
    title.className = 'option-section-label';
    title.textContent = label;
    els.optionPanel.appendChild(title);

    const row = document.createElement('div');
    row.className = 'swatch-row';
    colors.forEach(hex => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `swatch-btn${state.avatar[field] === hex ? ' is-selected' : ''}`;
      btn.style.backgroundColor = hex;
      btn.setAttribute('aria-label', `${label} ${hex}`);
      btn.addEventListener('click', () => {
        state.avatar[field] = hex;
        playNote(720, 0.05, 'triangle', 0.05, 860);
        refreshAll();
      });
      row.appendChild(btn);
    });
    els.optionPanel.appendChild(row);
  }

  function updateBriefAndHud() {
    const isChallenge = state.mode === 'challenge';
    els.briefBanner.hidden = !isChallenge;
    els.btnSubmitLook.hidden = !isChallenge;
    els.btnModeToggle.textContent = isChallenge ? 'Mode: Style Challenge' : 'Mode: Free Studio';

    if (isChallenge) {
      const ch = CHALLENGES[state.roundIndex];
      els.briefTitle.textContent = ch.title;
      els.briefReqs.innerHTML = '';
      Object.entries(ch.req).forEach(([k, val], idx) => {
        const pill = document.createElement('span');
        const met = state.avatar[k] === val;
        pill.className = `req-pill${met ? ' is-met' : ''}`;
        pill.textContent = `${met ? '✓ ' : ''}${ch.labels[idx]}`;
        els.briefReqs.appendChild(pill);
      });
    }

    els.hudRound.textContent = isChallenge ? `${state.roundIndex + 1} / ${CHALLENGES.length}` : 'Free';
    els.hudTimer.textContent = isChallenge ? `${state.timeLeft}s` : '∞';
    els.hudHearts.textContent = isChallenge ? ('❤️'.repeat(state.hearts) || '💔') : '✨';
    els.hudScore.textContent = String(state.score);
    els.hudBest.textContent = String(state.bestScore);
    els.btnStartPause.textContent = !state.started ? 'Start' : state.paused ? 'Resume' : 'Pause';
  }

  function refreshAll() {
    renderAvatar();
    renderTabsAndOptions();
    updateBriefAndHud();
  }

  function submitLook() {
    if (state.mode !== 'challenge' || !state.started || state.paused || state.ended) return;
    const ch = CHALLENGES[state.roundIndex];
    const allMet = Object.entries(ch.req).every(([k, val]) => state.avatar[k] === val);
    if (allMet) {
      const bonus = 100 + state.timeLeft * 3;
      state.score += bonus;
      if (state.score > state.bestScore) {
        state.bestScore = state.score;
        localStorage.setItem(BEST_KEY, String(state.bestScore));
      }
      playNote(587.33, 0.14, 'triangle', 0.08, 987.77);
      if (state.roundIndex >= CHALLENGES.length - 1) {
        finishGame(true);
      } else {
        state.roundIndex += 1;
        state.timeLeft = 45;
        refreshAll();
      }
    } else {
      state.hearts = Math.max(0, state.hearts - 1);
      playNote(260, 0.16, 'sawtooth', 0.06, 180);
      if (state.hearts <= 0) {
        finishGame(false);
      } else {
        updateBriefAndHud();
      }
    }
  }

  function finishGame(won) {
    state.ended = true;
    state.paused = true;
    els.endOverlay.hidden = false;
    if (won) {
      els.endBadge.textContent = 'Runway Victory!';
      els.endTitle.textContent = 'S-Rank Pastel Stylist!';
      els.endBody.textContent = 'Every single runway brief matched flawlessly before the countdown finished.';
    } else {
      els.endBadge.textContent = 'Game Over';
      els.endTitle.textContent = 'Out of Time & Hearts!';
      els.endBody.textContent = 'The runway clock ran out before completing all 5 looks. Try another styling run!';
    }
    els.endStats.innerHTML = `
      <span class="end-chip">Score: ${state.score}</span>
      <span class="end-chip">Best: ${state.bestScore}</span>
      <span class="end-chip">Rounds Cleared: ${won ? 5 : state.roundIndex} / 5</span>
    `;
    updateBriefAndHud();
  }

  function randomizeAvatar() {
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    state.avatar.skin = pick(SKINS).id;
    state.avatar.hair = pick(HAIRSTYLES).id;
    state.avatar.hairColor = pick(HAIR_COLORS);
    state.avatar.expression = pick(EXPRESSIONS).id;
    state.avatar.outfit = pick(OUTFITS).id;
    state.avatar.outfitColor = pick(OUTFIT_COLORS);
    state.avatar.headwear = pick(HEADWEAR).id;
    state.avatar.prop = pick(PROPS).id;
    state.avatar.backdrop = pick(BACKDROPS).id;
    playNote(740, 0.08, 'sine', 0.07, 980);
    refreshAll();
  }

  function loadLookbook() {
    try {
      const raw = JSON.parse(localStorage.getItem(LOOKBOOK_KEY) || '[]');
      state.lookbook = Array.isArray(raw) ? raw.slice(0, 6) : [];
    } catch {
      state.lookbook = [];
    }
    renderLookbook();
  }

  function renderLookbook() {
    els.lookCount.textContent = String(state.lookbook.length);
    els.lookbookGrid.innerHTML = '';
    state.lookbook.forEach((entry, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'look-chip';
      btn.innerHTML = `<span>Look #${idx + 1}</span> <i class="look-del" title="Remove">×</i>`;
      btn.addEventListener('click', evt => {
        if (evt.target.classList.contains('look-del')) {
          state.lookbook.splice(idx, 1);
          localStorage.setItem(LOOKBOOK_KEY, JSON.stringify(state.lookbook));
          renderLookbook();
          return;
        }
        state.avatar = { ...state.avatar, ...entry };
        refreshAll();
      });
      els.lookbookGrid.appendChild(btn);
    });
  }

  function exportPng() {
    const svgStr = new XMLSerializer().serializeToString(els.svg);
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = 720;
      c.height = 800;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0, 720, 800);
      g.fillStyle = 'rgba(49, 37, 67, 0.72)';
      g.font = 'bold 16px sans-serif';
      g.fillText('MiniBuild_50 · P. Prasad', 20, 782);
      URL.revokeObjectURL(url);
      const a = document.createElement('a');
      a.download = `kawaii-character-${Date.now()}.png`;
      a.href = c.toDataURL('image/png');
      a.click();
    };
    img.src = url;
  }

  function startOrResume() {
    state.started = true;
    state.paused = false;
    state.ended = false;
    els.startOverlay.hidden = true;
    els.pauseOverlay.hidden = true;
    els.endOverlay.hidden = true;
    updateBriefAndHud();
  }

  function restartRun() {
    state.roundIndex = 0;
    state.timeLeft = 45;
    state.hearts = 3;
    state.score = 0;
    state.started = true;
    state.paused = false;
    state.ended = false;
    els.startOverlay.hidden = true;
    els.pauseOverlay.hidden = true;
    els.endOverlay.hidden = true;
    refreshAll();
  }

  function tick() {
    if (state.mode === 'challenge' && state.started && !state.paused && !state.ended) {
      state.timeLeft -= 1;
      if (state.timeLeft <= 0) {
        state.hearts -= 1;
        playNote(240, 0.14, 'sawtooth', 0.06, 160);
        if (state.hearts <= 0) {
          finishGame(false);
        } else {
          state.timeLeft = 45;
          updateBriefAndHud();
        }
      } else {
        els.hudTimer.textContent = `${state.timeLeft}s`;
      }
    }
  }

  els.btnOverlayStart.addEventListener('click', startOrResume);
  els.btnStartPause.addEventListener('click', () => {
    if (!state.started) return startOrResume();
    if (state.ended) return;
    state.paused = !state.paused;
    els.pauseOverlay.hidden = !state.paused;
    updateBriefAndHud();
  });
  els.btnResume.addEventListener('click', startOrResume);
  els.btnRestart.addEventListener('click', restartRun);
  els.btnPauseRestart.addEventListener('click', restartRun);
  els.btnEndRestart.addEventListener('click', restartRun);

  els.btnModeToggle.addEventListener('click', () => {
    state.mode = state.mode === 'challenge' ? 'free' : 'challenge';
    startOrResume();
    refreshAll();
  });
  els.btnSwitchFree.addEventListener('click', () => {
    state.mode = 'free';
    startOrResume();
    refreshAll();
  });

  els.btnMute.addEventListener('click', () => {
    state.muted = !state.muted;
    els.btnMute.textContent = state.muted ? '🔇 Muted' : '🔊 SFX On';
    els.btnMute.setAttribute('aria-pressed', String(state.muted));
  });
  els.btnHelp.addEventListener('click', () => {
    state.paused = true;
    els.startOverlay.hidden = false;
  });
  els.btnRandomize.addEventListener('click', randomizeAvatar);
  els.btnSaveLook.addEventListener('click', () => {
    if (state.lookbook.length >= 6) state.lookbook.shift();
    state.lookbook.push({ ...state.avatar });
    localStorage.setItem(LOOKBOOK_KEY, JSON.stringify(state.lookbook));
    renderLookbook();
    playNote(820, 0.08, 'sine', 0.06, 980);
  });
  els.btnExportPng.addEventListener('click', exportPng);
  els.btnSubmitLook.addEventListener('click', submitLook);

  window.addEventListener('keydown', evt => {
    if (evt.target.tagName === 'INPUT') return;
    const k = evt.key.toLowerCase();
    if (k === 'r') randomizeAvatar();
    else if (k === 'enter') submitLook();
    else if (k === 'm') els.btnMute.click();
    else if (k === ' ') { evt.preventDefault(); els.btnStartPause.click(); }
    else if (/^[1-6]$/.test(k)) {
      state.activeTab = TABS[Number(k) - 1].id;
      renderTabsAndOptions();
    }
  });

  loadLookbook();
  refreshAll();
  timerId = setInterval(tick, 1000);
  window.addEventListener('beforeunload', () => clearInterval(timerId));
})();
