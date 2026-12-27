/* Grand Table Catering — Package & Quotation Builder · vanilla JS + localStorage */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const money = n => '$' + n.toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2});
  const KEY = 'mb50-grandtable-requests';
  const img = n => '../../assets/images/' + n + '.jpg';
  const PACKAGES = [
    { id:'morning', name:'Morning Meeting', tag:'MINIMUM 10 GUESTS', per:14, min:10, image:'brunch-table', desc:'A punctual, polished coffee break that keeps the room focused.', items:['Batch filter & espresso bar','Cultured butter croissants','Seasonal fruit platter','Oat & dairy milk, sweeteners'] },
    { id:'brunch', name:'Brunch Buffet', tag:'MOST POPULAR', per:26, min:15, image:'brunch-table', desc:'Generous shared plates and a barista station for relaxed gatherings.', items:['Full espresso & pour-over bar','Smashed avo toast & granola','Pastry tower','Fresh juice & sparkling water'] },
    { id:'afternoon', name:'Afternoon Tea', tag:'MINIMUM 12 GUESTS', per:19, min:12, image:'catering', desc:'Fine leaf teas, delicate pastries and a quiet touch of ceremony.', items:['Loose-leaf tea selection','Finger sandwiches','Mini pastries & scones','Ceramic service ware'] },
    { id:'conference', name:'Full-Day Conference', tag:'ALL-DAY SERVICE', per:42, min:20, image:'catering', desc:'From first coffee to mid-afternoon reset, with a dedicated barista.', items:['Morning coffee & pastry service','Working lunch platter','Afternoon filter & sweet bites','On-site barista for 6 hours'] }
  ];
  const ADDONS = [
    { id:'oat', name:'Extra oat barista milk', per:2, flat:false, note:'per guest' },
    { id:'coldbrew', name:'Cold brew carafe', per:4, flat:false, note:'per guest' },
    { id:'vegan', name:'Vegan pastry selection', per:5, flat:false, note:'per guest' },
    { id:'fruit', name:'Seasonal fruit & berries', per:3.5, flat:false, note:'per guest' },
    { id:'flowers', name:'Table florals', per:0, flat:45, note:'flat fee' },
    { id:'barista', name:'Additional barista hour', per:0, flat:35, note:'flat fee' }
  ];
  let requests = load(), activePkg = PACKAGES[1];
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(requests)); } catch {} }
  let toastTimer;
  const toast = msg => { const el=$('#toast'); el.textContent=msg; el.classList.add('is-show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('is-show'),2600); };
  const STAGES = ['Request Received','Reviewing Details','Quote Sent','Confirmed'];

  /* Packages */
  $('#packagesGrid').innerHTML = PACKAGES.map(p => `<article class="pkg" data-reveal>
    <div class="pkg__media"><img src="${img(p.image)}" alt="${p.name} catering spread" loading="lazy"></div>
    <div class="pkg__body"><span class="pkg__tag">${p.tag}</span><h3>${p.name}</h3><p>${p.desc}</p>
      <ul>${p.items.map(i=>`<li>${i}</li>`).join('')}</ul>
      <div class="pkg__foot"><span class="pkg__price">$${p.per} <small>/ guest</small></span><button class="pkg__btn" data-pick="${p.id}">Select</button></div>
    </div></article>`).join('');
  $('#qPackage').innerHTML = PACKAGES.map(p => `<option value="${p.id}" ${p.id==='brunch'?'selected':''}>${p.name} — $${p.per}/guest (min ${p.min})</option>`).join('');
  $('#addonGrid').innerHTML = ADDONS.map(a => `<label class="addon"><span><input type="checkbox" value="${a.id}">${a.name}<small>${a.note}</small></span><strong>${a.flat ? '+$'+a.flat : '+$'+a.per+'/guest'}</strong></label>`).join('');
  const today = new Date(); const iso = d => d.toISOString().slice(0,10);
  $('#qDate').min = iso(today);

  function selectedAddons() { return ADDONS.filter(a => $(`#addonGrid input[value="${a.id}"]`).checked); }
  function calculate() {
    const pkg = PACKAGES.find(p=>p.id===$('#qPackage').value);
    const guests = Number($('#qGuests').value);
    const base = pkg.per * guests;
    const addons = selectedAddons().map(a => ({ name:a.name, amount: a.flat ? a.flat : a.per * guests }));
    const addonTotal = addons.reduce((s,a)=>s+a.amount,0);
    const delivery = guests <= 30 ? 35 : guests <= 75 ? 65 : 110;
    const service = (base + addonTotal) * 0.10;
    return { pkg, guests, base, addons, addonTotal, delivery, service, total: base + addonTotal + delivery + service };
  }
  function renderQuote() {
    const c = calculate(); activePkg = c.pkg;
    $('#guestValue').textContent = c.guests;
    $('#qPackageDesc').textContent = c.pkg.desc;
    $('#quoteMeta').textContent = `${c.pkg.name} · ${c.guests} guests · ${$('#qService').value}`;
    $('#quoteLines').innerHTML = [
      ['Package (' + c.guests + ' × $' + c.pkg.per + ')', c.base],
      ...c.addons.map(a => [a.name, a.amount]),
      ['Delivery & setup', c.delivery],
      ['Service charge (10%)', c.service]
    ].map(([label,amount])=>`<div><dt>${label}</dt><dd>${money(amount)}</dd></div>`).join('');
    $('#quoteTotal').textContent = money(c.total);
    $('#quotePer').textContent = `≈ ${money(c.total / c.guests)} per guest`;
  }
  ['qPackage','qGuests','qService','qType'].forEach(id => $('#'+id).addEventListener('input', renderQuote));
  $('#addonGrid').addEventListener('change', renderQuote);
  $('#packagesGrid').addEventListener('click', e => {
    const b = e.target.closest('[data-pick]'); if (!b) return;
    $('#qPackage').value = b.dataset.pick; renderQuote();
    $('#builder').scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
    toast(PACKAGES.find(p=>p.id===b.dataset.pick).name + ' selected');
  });

  /* Submit quotation request */
  $('#quoteForm').addEventListener('submit', e => {
    e.preventDefault();
    const c = calculate();
    const name = $('#qName').value.trim(), email = $('#qEmail').value.trim(), date = $('#qDate').value;
    let ok = true;
    const setErr = (id,msg) => { $('#'+id+'Err').textContent=msg; };
    if (name.length < 2) { setErr('qName','Please enter your name.'); ok=false; } else setErr('qName','');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setErr('qEmail','Enter a valid email address.'); ok=false; } else setErr('qEmail','');
    if (!date || date < iso(today)) { setErr('qDate','Choose today or a future date.'); ok=false; } else setErr('qDate','');
    const msg = $('#quoteMsg');
    if (!ok) { msg.classList.remove('is-ok'); msg.textContent='Please fix the highlighted fields.'; return; }
    const req = {
      id:'GT-'+Math.floor(100000+Math.random()*900000),
      name, email, date, guests:c.guests, pkg:c.pkg.name, type:$('#qType').value,
      service:$('#qService').value, notes:$('#qNotes').value.trim(),
      total:c.total, stage:0, created:new Date().toLocaleString()
    };
    requests.unshift(req); save(); renderRequests();
    msg.classList.add('is-ok'); msg.textContent = 'Request ' + req.id + ' submitted (simulated). Track its status below.';
    $('#successBody').innerHTML = `<strong>${req.id}</strong> · ${req.pkg} for ${req.guests} guests on ${req.date}<br>Estimated total: ${money(req.total)}<br><small>Simulated request only — no email was sent.</small>`;
    $('#successOverlay').hidden = false;
    toast('Quotation request ' + req.id + ' created');
  });
  const closeSuccess = () => $('#successOverlay').hidden = true;
  $('#successClose').addEventListener('click', closeSuccess);
  $('#successDone').addEventListener('click', () => { closeSuccess(); $('#requests').scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'}); });

  function renderRequests() {
    $('#resetDemo').hidden = requests.length === 0;
    $('#requestsList').innerHTML = requests.length ? requests.map(r => `<article class="req">
      <div><strong>${r.id} · ${r.pkg}</strong><small>${r.name} · ${r.type} · ${r.guests} guests · ${r.date} · ${r.service}${r.notes?' · '+r.notes:''}</small></div>
      <div class="req__right"><span class="stage stage--${r.stage}">${STAGES[r.stage]}</span><span class="req__total">${money(r.total)}</span>
        ${r.stage < 3 ? `<button class="advance" data-advance="${r.id}">Advance status →</button>` : ''}</div>
    </article>`).join('') : '<p class="empty-req">No quotation requests yet. Build an estimate above and submit it to see tracking in action.</p>';
  }
  $('#requestsList').addEventListener('click', e => {
    const b = e.target.closest('[data-advance]'); if (!b) return;
    const r = requests.find(x=>x.id===b.dataset.advance);
    if (r && r.stage < 3) { r.stage++; save(); renderRequests(); toast(`${r.id}: ${STAGES[r.stage]}`); }
  });
  $('#resetDemo').addEventListener('click', () => { requests=[]; save(); renderRequests(); toast('Demo requests cleared'); });

  /* Reveal */
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const els = $$('[data-reveal]');
  if (reduce || !('IntersectionObserver' in window)) els.forEach(el=>el.classList.add('is-revealed'));
  else { const io=new IntersectionObserver(es=>es.forEach(en=>{if(en.isIntersecting){en.target.classList.add('is-revealed');io.unobserve(en.target);}}),{threshold:.08}); els.forEach(el=>io.observe(el)); }
  renderQuote(); renderRequests();
})();
