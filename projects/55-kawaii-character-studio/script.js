/* Kawaii Character Studio — 2.5D Lit Portrait Stage & Outfit Creator (Vanilla ES6+)
 * Renders volumetric spotlight cyclorama, rim-shaded character materials, animated poses & PNG export
 * while preserving Challenge/Free modes, Lookbook saves & keyboard/touch navigation.
 * Created & Developed by P. Prasad — "Designed, Built & Developed with passion by P. Prasad."
 */
(() => {
  'use strict';

  const LOOKBOOK_KEY = 'mb50_kawaii_lookbook_v1';
  const BEST_KEY = 'mb50_kawaii_studio_best_v1';

  const SKINS = [
    { id: 'porcelain', name: 'Peach Cream', hex: '#fde0d2', shadow: '#e4b19d' },
    { id: 'ivory', name: 'Soft Vanilla', hex: '#fdede1', shadow: '#dab69f' },
    { id: 'warm', name: 'Honey Glow', hex: '#f0bf9a', shadow: '#c58a60' },
    { id: 'caramel', name: 'Warm Cocoa', hex: '#cc8f6b', shadow: '#9c6240' },
    { id: 'pastel', name: 'Moon Mint', hex: '#d3f4e8', shadow: '#9ad0bd' },
    { id: 'lavskin', name: 'Fairy Lilac', hex: '#e9dbfc', shadow: '#b9a2dc' }
  ];

  const HAIR_COLORS = ['#3b2c4e', '#f472b6', '#38bdf8', '#fbbf24', '#a78bfa', '#34d399', '#fb7185', '#f1f5f9'];
  const OUTFIT_COLORS = ['#f472b6', '#38bdf8', '#8b5cf6', '#10b981', '#f59e0b', '#334155', '#f8fafc'];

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
    { id: 'sakura', name: 'Rose Studio', top: '#3c2539', mid: '#783c67', bot: '#1f1526', light: '#f9a8d4' },
    { id: 'sky', name: 'Azure Loft', top: '#18334e', mid: '#2f6592', bot: '#102033', light: '#7dd3fc' },
    { id: 'twilight', name: 'Velvet Stage', top: '#251c48', mid: '#56409a', bot: '#141029', light: '#c4b5fd' },
    { id: 'mint', name: 'Matcha Conservatory', top: '#14332a', mid: '#296b59', bot: '#0c1f1a', light: '#6ee7b7' }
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
    { id: 'face', label: '2. Face' },
    { id: 'outfit', label: '3. Outfit' },
    { id: 'head', label: '4. Hats' },
    { id: 'prop', label: '5. Props' },
    { id: 'bg', label: '6. Stage' }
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
    menuBestPill: document.getElementById('menuBestPill'),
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
    btnSubmitLook: document.getElementById('btnSubmitLook'),
    poseBtns: Array.from(document.querySelectorAll('[data-pose]'))
  };

  const studio = window.Vol6Studio ? window.Vol6Studio.initStudio({
    num: 55, slug: '55-kawaii-character-studio', title: 'Character Studio 2.5D',
    backend: 'svg-2.5d',
    backendLabel: '2.5D Portrait Stage',
    controlsHint: '1-6 Categories · R Randomize · Enter Submit · Space Pause · M Mute'
  }) : null;

  let audioCtx = null;
  let timerId = null;

  const state = {
    mode: 'challenge', started: false, paused: false, ended: false, muted: false,
    activeTab: 'hair', pose: 'stand', roundIndex: 0, timeLeft: 45, hearts: 3, score: 0,
    bestScore: Number(localStorage.getItem(BEST_KEY) || 0), lookbook: [],
    avatar: {
      skin: 'porcelain', hair: 'pigtails', hairColor: '#f472b6', expression: 'happy',
      outfit: 'sailor', outfitColor: '#38bdf8', headwear: 'cat', prop: 'boba', backdrop: 'sakura'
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
    osc.connect(g); g.connect(ac.destination);
    osc.start(now); osc.stop(now + dur);
  }

  function braidSegment(cx, y) {
    return `
      <ellipse cx="${cx - 4}" cy="${y}" rx="10" ry="12" transform="rotate(-18 ${cx - 4} ${y})" fill="url(#hairGrad)"/>
      <ellipse cx="${cx + 4}" cy="${y + 8}" rx="10" ry="12" transform="rotate(18 ${cx + 4} ${y + 8})" fill="url(#hairGrad)"/>
    `;
  }

  function renderAvatar() {
    const av = state.avatar;
    const skin = SKINS.find(s => s.id === av.skin) || SKINS[0];
    const bg = BACKDROPS.find(b => b.id === av.backdrop) || BACKDROPS[0];

    let hairBack = '';
    if (av.hair === 'pigtails') {
      hairBack = `
        <path d="M104 146 Q62 170 72 252 Q98 262 122 224 Z" fill="url(#hairGrad)"/>
        <path d="M256 146 Q298 170 288 252 Q262 262 238 224 Z" fill="url(#hairGrad)"/>
        <circle cx="102" cy="142" r="24" fill="url(#hairGrad)"/>
        <circle cx="258" cy="142" r="24" fill="url(#hairGrad)"/>
        <circle cx="108" cy="158" r="7" fill="#f472b6"/><circle cx="252" cy="158" r="7" fill="#f472b6"/>
      `;
    } else if (av.hair === 'waves') {
      hairBack = `<path d="M102 150 Q78 245 104 318 Q180 332 256 318 Q282 245 258 150 Z" fill="url(#hairGrad)"/>`;
    } else if (av.hair === 'braids') {
      hairBack = `
        <g>
          ${braidSegment(106, 206)}${braidSegment(106, 230)}${braidSegment(106, 254)}${braidSegment(106, 278)}
          ${braidSegment(254, 206)}${braidSegment(254, 230)}${braidSegment(254, 254)}${braidSegment(254, 278)}
          <circle cx="106" cy="298" r="8" fill="#fb7185"/><circle cx="254" cy="298" r="8" fill="#fb7185"/>
        </g>
      `;
    } else if (av.hair === 'curly') {
      hairBack = `
        <circle cx="108" cy="185" r="36" fill="url(#hairGrad)"/><circle cx="252" cy="185" r="36" fill="url(#hairGrad)"/>
        <circle cx="118" cy="240" r="30" fill="url(#hairGrad)"/><circle cx="242" cy="240" r="30" fill="url(#hairGrad)"/>
      `;
    } else if (av.hair === 'bob') {
      hairBack = `<path d="M102 164 Q92 238 118 258 L242 258 Q268 238 258 164 Z" fill="url(#hairGrad)"/>`;
    }

    const hairFront = av.hair === 'short'
      ? `<path d="M112 162 Q138 110 180 110 Q222 110 248 162 Q224 140 198 158 Q180 132 162 158 Q136 140 112 162 Z" fill="url(#hairGrad)"/>`
      : `<path d="M108 172 Q118 106 180 106 Q242 106 252 172 Q222 146 180 164 Q138 146 108 172 Z" fill="url(#hairGrad)"/>`;

    let eyesMarkup = '';
    if (av.expression === 'wink') {
      eyesMarkup = `
        <ellipse cx="152" cy="186" rx="10.5" ry="12.5" fill="#1e1b2e"/><circle cx="149" cy="181" r="3.6" fill="#fff"/><circle cx="155" cy="190" r="1.6" fill="rgba(255,255,255,0.7)"/>
        <path d="M196 186 Q208 175 220 186" stroke="#1e1b2e" stroke-width="4" fill="none" stroke-linecap="round"/>
      `;
    } else if (av.expression === 'starry') {
      eyesMarkup = `
        <ellipse cx="152" cy="186" rx="11.5" ry="13.5" fill="#1e1b2e"/><ellipse cx="208" cy="186" rx="11.5" ry="13.5" fill="#1e1b2e"/>
        <text x="152" y="191" font-size="14" fill="#fde047" text-anchor="middle">★</text><text x="208" y="191" font-size="14" fill="#fde047" text-anchor="middle">★</text>
      `;
    } else if (av.expression === 'shy') {
      eyesMarkup = `<circle cx="152" cy="188" r="9.5" fill="#1e1b2e"/><circle cx="208" cy="188" r="9.5" fill="#1e1b2e"/><circle cx="149" cy="184" r="3.2" fill="#fff"/><circle cx="205" cy="184" r="3.2" fill="#fff"/>`;
    } else if (av.expression === 'cool') {
      eyesMarkup = `
        <rect x="130" y="174" width="40" height="21" rx="8" fill="#0f172a" stroke="#f472b6" stroke-width="2.5"/>
        <rect x="190" y="174" width="40" height="21" rx="8" fill="#0f172a" stroke="#f472b6" stroke-width="2.5"/>
        <line x1="170" y1="183" x2="190" y2="183" stroke="#f472b6" stroke-width="3"/>
      `;
    } else {
      eyesMarkup = `
        <ellipse cx="152" cy="186" rx="10.5" ry="12.5" fill="#1e1b2e"/><ellipse cx="208" cy="186" rx="10.5" ry="12.5" fill="#1e1b2e"/>
        <circle cx="149" cy="181" r="3.6" fill="#fff"/><circle cx="205" cy="181" r="3.6" fill="#fff"/>
        <circle cx="155" cy="190" r="1.6" fill="rgba(255,255,255,0.75)"/><circle cx="211" cy="190" r="1.6" fill="rgba(255,255,255,0.75)"/>
      `;
    }

    let outfitMarkup = '';
    if (av.outfit === 'sailor') {
      outfitMarkup = `
        <path d="M124 252 L236 252 L254 364 L106 364 Z" fill="url(#fabricWhite)" stroke="rgba(0,0,0,0.2)" stroke-width="1.5"/>
        <path d="M130 252 L180 296 L230 252 Z" fill="url(#outGrad)"/>
        <path d="M138 258 L180 290 L222 258" fill="none" stroke="rgba(255,255,255,0.7)" stroke-width="2"/>
        <polygon points="180,290 169,310 191,310" fill="#fb7185"/>
      `;
    } else if (av.outfit === 'hoodie') {
      outfitMarkup = `
        <rect x="116" y="250" width="128" height="114" rx="28" fill="url(#outGrad)"/>
        <rect x="148" y="304" width="64" height="34" rx="12" fill="rgba(0,0,0,0.18)"/>
        <line x1="168" y1="256" x2="168" y2="286" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
        <line x1="192" y1="256" x2="192" y2="286" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
      `;
    } else if (av.outfit === 'overalls') {
      outfitMarkup = `
        <rect x="122" y="252" width="116" height="112" rx="18" fill="url(#fabricWhite)"/>
        <rect x="134" y="286" width="92" height="78" rx="12" fill="url(#outGrad)"/>
        <rect x="142" y="252" width="14" height="38" fill="url(#outGrad)"/><rect x="204" y="252" width="14" height="38" fill="url(#outGrad)"/>
        <circle cx="149" cy="288" r="3" fill="#fde047"/><circle cx="211" cy="288" r="3" fill="#fde047"/>
        <text x="180" y="330" font-size="22" fill="#fde047" text-anchor="middle">★</text>
      `;
    } else if (av.outfit === 'kimono') {
      outfitMarkup = `
        <path d="M112 252 L248 252 L258 364 L102 364 Z" fill="url(#outGrad)"/>
        <path d="M150 252 L180 302 L210 252" fill="none" stroke="#fff5fa" stroke-width="10"/>
        <rect x="130" y="304" width="100" height="22" rx="4" fill="#fb7185"/>
        <circle cx="180" cy="315" r="7" fill="#fde047"/>
      `;
    } else {
      outfitMarkup = `
        <path d="M126 252 L234 252 L246 364 L114 364 Z" fill="url(#outGrad)"/>
        <path d="M150 252 Q180 280 210 252" fill="#fff" opacity="0.72"/>
        <circle cx="180" cy="284" r="9" fill="#fde047"/>
      `;
    }

    let headMarkup = '';
    if (av.headwear === 'cat') headMarkup = `<polygon points="118,142 110,90 152,122" fill="#f8fafc" stroke="#f472b6" stroke-width="3.2"/><polygon points="242,142 250,90 208,122" fill="#f8fafc" stroke="#f472b6" stroke-width="3.2"/>`;
    else if (av.headwear === 'bunny') headMarkup = `<ellipse cx="144" cy="84" rx="15" ry="40" fill="#f8fafc" stroke="#f472b6" stroke-width="3.2"/><ellipse cx="216" cy="84" rx="15" ry="40" fill="#f8fafc" stroke="#f472b6" stroke-width="3.2"/><ellipse cx="144" cy="88" rx="7" ry="24" fill="#fbcfe8"/><ellipse cx="216" cy="88" rx="7" ry="24" fill="#fbcfe8"/>`;
    else if (av.headwear === 'beret') headMarkup = `<ellipse cx="182" cy="115" rx="64" ry="21" transform="rotate(-9 182 115)" fill="#fb7185" stroke="#be185d" stroke-width="2"/><rect x="178" y="90" width="7" height="12" rx="3.5" fill="#9d174d"/>`;
    else if (av.headwear === 'crown') headMarkup = `<polygon points="142,122 152,88 180,108 208,88 218,122" fill="#fbbf24" stroke="#b45309" stroke-width="2.8"/><circle cx="180" cy="108" r="6" fill="#f43f5e"/>`;
    else if (av.headwear === 'bow') headMarkup = `<polygon points="180,116 134,90 140,132" fill="#f43f5e"/><polygon points="180,116 226,90 220,132" fill="#f43f5e"/><circle cx="180" cy="116" r="10" fill="#fda4af"/>`;

    let propMarkup = '';
    if (av.prop === 'boba') propMarkup = `<rect x="266" y="256" width="42" height="58" rx="10" fill="#fbcfe8" stroke="#9d174d" stroke-width="2.5"/><line x1="287" y1="226" x2="294" y2="262" stroke="#f43f5e" stroke-width="5.5" stroke-linecap="round"/><circle cx="279" cy="302" r="4" fill="#311022"/><circle cx="294" cy="304" r="4" fill="#311022"/><circle cx="286" cy="293" r="4" fill="#311022"/>`;
    else if (av.prop === 'wand') propMarkup = `<line x1="284" y1="322" x2="300" y2="230" stroke="#c084fc" stroke-width="7" stroke-linecap="round"/><text x="301" y="232" font-size="34" fill="#fde047" text-anchor="middle">★</text>`;
    else if (av.prop === 'gamepad') propMarkup = `<rect x="252" y="268" width="76" height="44" rx="20" fill="#7dd3fc" stroke="#0369a1" stroke-width="2.5"/><circle cx="274" cy="290" r="7" fill="#fff"/><circle cx="308" cy="285" r="4" fill="#f43f5e"/><circle cx="308" cy="296" r="4" fill="#fde047"/>`;
    else if (av.prop === 'bear') propMarkup = `<circle cx="274" cy="258" r="9" fill="#b47b4e"/><circle cx="304" cy="258" r="9" fill="#b47b4e"/><circle cx="289" cy="276" r="24" fill="#d99f72"/><circle cx="281" cy="274" r="3" fill="#1e1b2e"/><circle cx="297" cy="274" r="3" fill="#1e1b2e"/><ellipse cx="289" cy="284" rx="8" ry="6" fill="#fff5eb"/>`;

    const leftArm = state.pose === 'wave'
      ? `<ellipse cx="98" cy="236" rx="15" ry="28" transform="rotate(-38 98 236)" fill="url(#skinGrad)"/>`
      : state.pose === 'idol'
        ? `<ellipse cx="96" cy="264" rx="15" ry="28" transform="rotate(-22 96 264)" fill="url(#skinGrad)"/>`
        : `<ellipse cx="106" cy="296" rx="16" ry="28" transform="rotate(14 106 296)" fill="url(#skinGrad)"/>`;

    const rightArm = state.pose === 'idol'
      ? `<ellipse cx="264" cy="252" rx="15" ry="28" transform="rotate(28 264 252)" fill="url(#skinGrad)"/>`
      : `<ellipse cx="254" cy="296" rx="16" ry="28" transform="rotate(-14 254 296)" fill="url(#skinGrad)"/>`;

    const poseRot = state.pose === 'wave' ? 'rotate(-1.5 180 260)' : state.pose === 'idol' ? 'rotate(1.8 180 260)' : '';

    els.svg.innerHTML = `
      <defs>
        <radialGradient id="stageBg" cx="50%" cy="38%" r="68%">
          <stop offset="0%" stop-color="${bg.mid}"/>
          <stop offset="65%" stop-color="${bg.top}"/>
          <stop offset="100%" stop-color="${bg.bot}"/>
        </radialGradient>
        <radialGradient id="skinGrad" cx="38%" cy="32%" r="68%">
          <stop offset="0%" stop-color="${skin.hex}"/><stop offset="100%" stop-color="${skin.shadow}"/>
        </radialGradient>
        <linearGradient id="hairGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${av.hairColor}"/><stop offset="100%" stop-color="#1e152c" stop-opacity="0.45"/>
        </linearGradient>
        <linearGradient id="outGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${av.outfitColor}"/><stop offset="100%" stop-color="#0f172a" stop-opacity="0.42"/>
        </linearGradient>
        <linearGradient id="fabricWhite" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#cbd5e1"/>
        </linearGradient>
      </defs>
      <rect width="360" height="400" rx="22" fill="url(#stageBg)"/>
      <circle cx="180" cy="180" r="145" fill="${bg.light}" opacity="0.16"/>
      <ellipse cx="180" cy="368" rx="112" ry="18" fill="rgba(0,0,0,0.45)"/>
      <ellipse cx="180" cy="366" rx="92" ry="11" fill="none" stroke="${bg.light}" stroke-opacity="0.35" stroke-width="2"/>
      <g transform="${poseRot}">
        ${hairBack}
        <rect x="166" y="226" width="28" height="32" rx="10" fill="${skin.shadow}"/>
        ${outfitMarkup}
        ${leftArm}
        ${rightArm}
        <ellipse cx="180" cy="176" rx="68" ry="64" fill="url(#skinGrad)"/>
        <ellipse cx="136" cy="202" rx="12" ry="7" fill="rgba(244,114,182,0.42)"/>
        <ellipse cx="224" cy="202" rx="12" ry="7" fill="rgba(244,114,182,0.42)"/>
        ${eyesMarkup}
        <path d="M172 206 Q180 214 188 206" stroke="#c95b7f" stroke-width="3" fill="none" stroke-linecap="round"/>
        ${hairFront}
        <path d="M138 142 Q180 120 222 142" fill="none" stroke="rgba(255,255,255,0.34)" stroke-width="5" stroke-linecap="round"/>
        ${headMarkup}
        ${propMarkup}
      </g>
    `;
  }

  function renderTabsAndOptions() {
    els.categoryTabs.innerHTML = '';
    TABS.forEach(tab => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cat-tab${state.activeTab === tab.id ? ' is-active' : ''}`;
      btn.textContent = tab.label;
      btn.addEventListener('click', () => { state.activeTab = tab.id; renderTabsAndOptions(); });
      els.categoryTabs.appendChild(btn);
    });

    els.optionPanel.innerHTML = '';
    if (state.activeTab === 'hair') { appendOptionGrid('Hairstyle', HAIRSTYLES, 'hair'); appendSwatches('Hair Color', HAIR_COLORS, 'hairColor'); }
    else if (state.activeTab === 'face') { appendOptionGrid('Expression', EXPRESSIONS, 'expression'); appendOptionGrid('Skin Tone', SKINS, 'skin'); }
    else if (state.activeTab === 'outfit') { appendOptionGrid('Outfit', OUTFITS, 'outfit'); appendSwatches('Outfit Color', OUTFIT_COLORS, 'outfitColor'); }
    else if (state.activeTab === 'head') appendOptionGrid('Headwear', HEADWEAR, 'headwear');
    else if (state.activeTab === 'prop') appendOptionGrid('Prop', PROPS, 'prop');
    else if (state.activeTab === 'bg') appendOptionGrid('Lighting Stage', BACKDROPS, 'backdrop');
  }

  function appendOptionGrid(label, items, field) {
    const title = document.createElement('div');
    title.className = 'option-section-label'; title.textContent = label;
    els.optionPanel.appendChild(title);
    const grid = document.createElement('div');
    grid.className = 'option-grid';
    items.forEach(it => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `opt-chip${state.avatar[field] === it.id ? ' is-selected' : ''}`;
      btn.textContent = it.name;
      btn.addEventListener('click', () => { state.avatar[field] = it.id; playNote(640, 0.06, 'sine', 0.06, 780); refreshAll(); });
      grid.appendChild(btn);
    });
    els.optionPanel.appendChild(grid);
  }

  function appendSwatches(label, colors, field) {
    const title = document.createElement('div');
    title.className = 'option-section-label'; title.textContent = label;
    els.optionPanel.appendChild(title);
    const row = document.createElement('div');
    row.className = 'swatch-row';
    colors.forEach(hex => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `swatch-btn${state.avatar[field] === hex ? ' is-selected' : ''}`;
      btn.style.backgroundColor = hex;
      btn.setAttribute('aria-label', `${label} ${hex}`);
      btn.addEventListener('click', () => { state.avatar[field] = hex; playNote(720, 0.05, 'triangle', 0.05, 860); refreshAll(); });
      row.appendChild(btn);
    });
    els.optionPanel.appendChild(row);
  }

  function updateBriefAndHud() {
    const isChallenge = state.mode === 'challenge';
    els.briefBanner.hidden = !isChallenge;
    els.btnSubmitLook.hidden = !isChallenge;
    els.btnModeToggle.textContent = isChallenge ? 'Mode: Challenge' : 'Mode: Free Studio';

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
    if (studio) {
      studio.animateCounter(els.hudScore, state.score);
      studio.animateCounter(els.hudBest, state.bestScore);
    } else {
      els.hudScore.textContent = String(state.score);
      els.hudBest.textContent = String(state.bestScore);
    }
    if (els.menuBestPill) els.menuBestPill.textContent = `🏆 Best Score: ${state.bestScore}`;
    els.btnStartPause.textContent = !state.started ? 'Start' : state.paused ? 'Resume' : 'Pause';
  }

  function refreshAll() { renderAvatar(); renderTabsAndOptions(); updateBriefAndHud(); }

  function submitLook() {
    if (state.mode !== 'challenge' || !state.started || state.paused || state.ended) return;
    const ch = CHALLENGES[state.roundIndex];
    const allMet = Object.entries(ch.req).every(([k, val]) => state.avatar[k] === val);
    if (allMet) {
      state.score += 100 + state.timeLeft * 3;
      if (state.score > state.bestScore) { state.bestScore = state.score; localStorage.setItem(BEST_KEY, String(state.bestScore)); }
      playNote(587.33, 0.14, 'triangle', 0.08, 987.77);
      if (state.roundIndex >= CHALLENGES.length - 1) finishGame(true);
      else { state.roundIndex += 1; state.timeLeft = 45; refreshAll(); }
    } else {
      state.hearts = Math.max(0, state.hearts - 1);
      playNote(260, 0.16, 'sawtooth', 0.06, 180);
      if (state.hearts <= 0) finishGame(false);
      else updateBriefAndHud();
    }
  }

  function finishGame(won) {
    state.ended = true; state.paused = true;
    els.endOverlay.hidden = false;
    if (won) {
      els.endBadge.textContent = 'Runway Victory!';
      els.endTitle.textContent = 'S-Rank Studio Stylist!';
      els.endBody.textContent = 'Every runway brief lit up cleanly before countdown end.';
      if (studio) studio.burstConfetti();
    } else {
      els.endBadge.textContent = 'Game Over';
      els.endTitle.textContent = 'Out of Time & Hearts!';
      els.endBody.textContent = 'The studio clock ran down before completing all 5 runway rounds.';
    }
    els.endStats.innerHTML = `
      <span class="end-chip">Score: ${state.score}</span>
      <span class="end-chip">Best: ${state.bestScore}</span>
      <span class="end-chip">Rounds: ${won ? 5 : state.roundIndex} / 5</span>`;
    updateBriefAndHud();
  }

  function randomizeAvatar() {
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    state.avatar.skin = pick(SKINS).id; state.avatar.hair = pick(HAIRSTYLES).id;
    state.avatar.hairColor = pick(HAIR_COLORS); state.avatar.expression = pick(EXPRESSIONS).id;
    state.avatar.outfit = pick(OUTFITS).id; state.avatar.outfitColor = pick(OUTFIT_COLORS);
    state.avatar.headwear = pick(HEADWEAR).id; state.avatar.prop = pick(PROPS).id;
    state.avatar.backdrop = pick(BACKDROPS).id;
    playNote(740, 0.08, 'sine', 0.07, 980);
    refreshAll();
  }

  function loadLookbook() {
    try {
      const raw = JSON.parse(localStorage.getItem(LOOKBOOK_KEY) || '[]');
      state.lookbook = Array.isArray(raw) ? raw.slice(0, 6) : [];
    } catch { state.lookbook = []; }
    renderLookbook();
  }

  function renderLookbook() {
    els.lookCount.textContent = String(state.lookbook.length);
    els.lookbookGrid.innerHTML = '';
    state.lookbook.forEach((entry, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'look-chip';
      btn.innerHTML = `<span>Look #${idx + 1}</span> <i class="look-del" title="Remove">×</i>`;
      btn.addEventListener('click', evt => {
        if (evt.target.classList.contains('look-del')) {
          state.lookbook.splice(idx, 1);
          localStorage.setItem(LOOKBOOK_KEY, JSON.stringify(state.lookbook));
          renderLookbook(); return;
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
      const c = document.createElement('canvas'); c.width = 720; c.height = 800;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0, 720, 800);
      g.fillStyle = 'rgba(255,255,255,0.75)'; g.font = 'bold 16px sans-serif';
      g.fillText('MiniBuild_60 Studio · P. Prasad', 20, 782);
      URL.revokeObjectURL(url);
      const a = document.createElement('a'); a.download = `character-portrait-${Date.now()}.png`;
      a.href = c.toDataURL('image/png'); a.click();
    };
    img.src = url;
  }

  function startOrResume() {
    state.started = true; state.paused = false; state.ended = false;
    els.startOverlay.hidden = true; els.pauseOverlay.hidden = true; els.endOverlay.hidden = true;
    updateBriefAndHud();
  }

  function restartRun() {
    state.roundIndex = 0; state.timeLeft = 45; state.hearts = 3; state.score = 0;
    startOrResume(); refreshAll();
  }

  els.poseBtns.forEach(b => b.addEventListener('click', () => {
    state.pose = b.dataset.pose;
    els.poseBtns.forEach(x => x.classList.toggle('is-active', x === b));
    renderAvatar();
  }));
  els.btnOverlayStart.addEventListener('click', startOrResume);
  els.btnStartPause.addEventListener('click', () => {
    if (!state.started) return startOrResume();
    if (state.ended) return;
    state.paused = !state.paused; els.pauseOverlay.hidden = !state.paused; updateBriefAndHud();
  });
  els.btnResume.addEventListener('click', startOrResume);
  els.btnRestart.addEventListener('click', restartRun);
  els.btnPauseRestart.addEventListener('click', restartRun);
  els.btnEndRestart.addEventListener('click', restartRun);
  els.btnModeToggle.addEventListener('click', () => { state.mode = state.mode === 'challenge' ? 'free' : 'challenge'; startOrResume(); refreshAll(); });
  els.btnSwitchFree.addEventListener('click', () => { state.mode = 'free'; startOrResume(); refreshAll(); });
  els.btnMute.addEventListener('click', () => {
    state.muted = !state.muted;
    els.btnMute.textContent = state.muted ? '🔇 Muted' : '🔊 SFX';
    els.btnMute.setAttribute('aria-pressed', String(state.muted));
  });
  els.btnHelp.addEventListener('click', () => { state.paused = true; els.startOverlay.hidden = false; });
  els.btnRandomize.addEventListener('click', randomizeAvatar);
  els.btnSaveLook.addEventListener('click', () => {
    if (state.lookbook.length >= 6) state.lookbook.shift();
    state.lookbook.push({ ...state.avatar });
    localStorage.setItem(LOOKBOOK_KEY, JSON.stringify(state.lookbook));
    renderLookbook(); playNote(820, 0.08, 'sine', 0.06, 980);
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
    else if (/^[1-6]$/.test(k)) { state.activeTab = TABS[Number(k) - 1].id; renderTabsAndOptions(); }
  });

  loadLookbook();
  refreshAll();
  timerId = setInterval(() => {
    if (state.mode === 'challenge' && state.started && !state.paused && !state.ended) {
      state.timeLeft -= 1;
      if (state.timeLeft <= 0) {
        state.hearts -= 1; playNote(240, 0.14, 'sawtooth', 0.06, 160);
        if (state.hearts <= 0) finishGame(false);
        else { state.timeLeft = 45; updateBriefAndHud(); }
      } else els.hudTimer.textContent = `${state.timeLeft}s`;
    }
  }, 1000);
  window.addEventListener('beforeunload', () => clearInterval(timerId));
})();
