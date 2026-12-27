/* Kin & Kettle — Loyalty Program · vanilla JS + localStorage */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const KEY = 'mb50-kin-loyalty';
  const TIERS = [
    { name:'Seed', min:0, perks:['10 points per $1 spent','1 coffee stamp per purchase','Birthday pastry'] },
    { name:'Regular', min:300, perks:['Everything in Seed','Free size upgrade on Fridays','Early access to seasonal drinks'] },
    { name:'Reserve', min:800, perks:['Everything in Regular','Monthly free filter coffee','Invitations to cupping evenings'] }
  ];
  const REWARDS = [
    { id:'espresso', icon:'☕', name:'House Espresso', cost:40, desc:'A single or double shot of our seasonal espresso.' },
    { id:'pastry', icon:'🥐', name:'Morning Pastry', cost:70, desc:'Any butter croissant or danish from the morning bake.' },
    { id:'flatwhite', icon:'🥛', name:'Velvet Flat White', cost:90, desc:'Double espresso with silky steamed milk.' },
    { id:'brunch', icon:'🍳', name:'Brunch Plate', cost:180, desc:'Any kitchen brunch dish up to $15.' },
    { id:'beans', icon:'🫘', name:'250g Roast Bag', cost:260, desc:'Take home a bag of the current single origin.' },
    { id:'workshop', icon:'✦', name:'Cupping Seat', cost:400, desc:'One seat at a monthly guided tasting session.' },
    { id:'guest', icon:'🤝', name:'Coffee for a Friend', cost:120, desc:'Two house coffees, served together.' },
    { id:'tote', icon:'👜', name:'Canvas Tote', cost:220, desc:'Limited-run Kin & Kettle market tote.' }
  ];
  const defaultState = () => ({
    name:'Alex Morgan', id:'KK-4821 9043', points:185, stamps:3,
    history:[
      { when:'Yesterday, 09:12', label:'Oat flat white + croissant', points:112 },
      { when:'3 days ago, 08:40', label:'House espresso · stamp earned', points:45 },
      { when:'Last week, 14:05', label:'Redeemed: Morning Pastry', points:-70 },
      { when:'Last week, 10:22', label:'Pour-over + almond danish', points:98 }
    ]
  });
  let data;
  try { data = JSON.parse(localStorage.getItem(KEY)) || defaultState(); } catch { data = defaultState(); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {} };
  let toastTimer;
  const toast = msg => { const el=$('#toast'); el.textContent=msg; el.classList.add('is-show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('is-show'),2600); };
  const tierFor = pts => [...TIERS].reverse().find(t => pts >= t.min) || TIERS[0];
  const addHistory = (label, points) => data.history.unshift({ when: new Date().toLocaleString([], {dateStyle:'medium',timeStyle:'short'}), label, points });

  function render() {
    const tier = tierFor(data.points);
    const next = TIERS[TIERS.indexOf(tier) + 1];
    $('#cardName').textContent = data.name;
    $('#cardId').textContent = data.id + ' · MEMBER SINCE 2024';
    $('#cardTier').textContent = tier.name.toUpperCase();
    $('#cardPoints').textContent = data.points;
    $('#cardStamps').textContent = `${data.stamps} / 8`;
    $('#pointsBig').textContent = data.points;
    $('#stamps').innerHTML = Array.from({length:8}, (_,i) => `<span class="stamp ${i<data.stamps?'is-filled':''}" aria-label="Stamp ${i+1} ${i<data.stamps?'collected':'empty'}">☕</span>`).join('');
    $('#stampMessage').textContent = data.stamps >= 8 ? 'Full card! Redeem for a free house coffee.' : `${8-data.stamps} more coffee${8-data.stamps===1?'':'s'} to a free cup.`;
    $('#redeemStamp').disabled = data.stamps < 8;
    if (next) {
      const pct = Math.min(100, Math.round((data.points - tier.min) / (next.min - tier.min) * 100));
      $('#tierProgressLabel').textContent = `${pct}% of the way to ${next.name}`;
      $('#tierProgressPct').textContent = `${data.points} / ${next.min} pts`;
      $('#tierProgressBar').style.width = pct + '%';
    } else {
      $('#tierProgressLabel').textContent = 'Top tier reached — thank you for being a regular';
      $('#tierProgressPct').textContent = 'RESERVE';
      $('#tierProgressBar').style.width = '100%';
    }
    $('#rewardsGrid').innerHTML = REWARDS.map(r => `<article class="reward"><span class="reward__icon" aria-hidden="true">${r.icon}</span><h3>${r.name}</h3><div class="reward__cost">${r.cost} <span>pts</span></div><p>${r.desc}</p><button class="btn btn--light" data-reward="${r.id}" ${data.points<r.cost?'disabled':''}>${data.points<r.cost?'Not enough points':'Redeem reward'}</button></article>`).join('');
    $('#tiersGrid').innerHTML = TIERS.map(t => `<article class="tier ${t.name===tier.name?'is-current':''}">${t.name===tier.name?'<span class="tier__badge">Your level</span>':''}<h3>${t.name}</h3><p class="tier__req">${t.min === 0 ? 'Free to join' : t.min + ' lifetime points'}</p><ul>${t.perks.map(p=>`<li>${p}</li>`).join('')}</ul></article>`).join('');
    $('#historyCount').textContent = data.history.length + ' entries';
    $('#historyBody').innerHTML = data.history.map(h => `<tr><td>${h.when}</td><td>${h.label}</td><td class="${h.points>=0?'plus':'minus'}">${h.points>=0?'+':''}${h.points}</td></tr>`).join('');
  }

  /* Simulated purchases */
  $('#earnPointsBtn').addEventListener('click', () => { data.points += 65; data.stamps = Math.min(8, data.stamps + 1); addHistory('Simulated $6.50 café order', 65); save(); render(); toast('+65 points · +1 coffee stamp'); });
  $('#earnStampHero').addEventListener('click', () => { data.stamps = Math.min(8, data.stamps + 1); data.points += 55; addHistory('Simulated house coffee · stamp earned', 55); save(); render(); toast('Coffee stamp added!'); });

  /* Redemption */
  const showVoucher = (title, body, code) => {
    $('#voucherTitle').textContent = title; $('#voucherBody').textContent = body; $('#voucherCode').textContent = code;
    $('#voucherOverlay').hidden = false;
  };
  const closeVoucher = () => $('#voucherOverlay').hidden = true;
  $('#voucherClose').addEventListener('click', closeVoucher);
  $('#voucherDone').addEventListener('click', closeVoucher);
  $('#voucherOverlay').addEventListener('click', e => { if (e.target === $('#voucherOverlay')) closeVoucher(); });

  $('#redeemStamp').addEventListener('click', () => {
    if (data.stamps < 8) return;
    data.stamps = 0; addHistory('Redeemed: 8-stamp free coffee', 0); save(); render();
    showVoucher('Your coffee is on us.', 'You completed the 8-stamp card. Show this simulated code at the counter.', 'FREE-BREW-' + Math.floor(1000+Math.random()*9000));
  });
  $('#rewardsGrid').addEventListener('click', e => {
    const btn = e.target.closest('[data-reward]'); if (!btn || btn.disabled) return;
    const r = REWARDS.find(x => x.id === btn.dataset.reward);
    if (data.points < r.cost) return;
    data.points -= r.cost; addHistory('Redeemed: ' + r.name, -r.cost); save(); render();
    showVoucher(r.name + ' unlocked', `${r.cost} points redeemed. This is a simulated local reward.`, 'KK-' + Math.floor(100000+Math.random()*900000));
    toast(r.name + ' redeemed');
  });

  /* Card tilt (pointer devices only) */
  const card = $('#memberCard');
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && matchMedia('(pointer: fine)').matches) {
    card.addEventListener('pointermove', e => {
      const r = card.getBoundingClientRect();
      const rx = ((e.clientY - r.top) / r.height - 0.5) * -8;
      const ry = ((e.clientX - r.left) / r.width - 0.5) * 10;
      card.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg)`;
    });
    card.addEventListener('pointerleave', () => card.style.transform = '');
  }

  $('#resetDemo').addEventListener('click', () => { data = defaultState(); save(); render(); toast('Demo data restored'); });

  /* Reveal */
  const els = $$('[data-reveal]');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) els.forEach(el=>el.classList.add('is-revealed'));
  else { const io=new IntersectionObserver(es=>es.forEach(en=>{if(en.isIntersecting){en.target.classList.add('is-revealed');io.unobserve(en.target);}}),{threshold:.1}); els.forEach(el=>io.observe(el)); }
  render();
})();
