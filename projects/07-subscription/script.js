/* Solstice Roast Club — Coffee Subscription Store · vanilla JS + localStorage */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const money = n => '$' + n.toFixed(2);
  const KEY = 'mb50-solstice-subscriptions';
  const img = n => '../../assets/images/' + n + '.jpg';
  const FREQ = { weekly:{label:'Weekly', discount:0.10, perMonth:4}, biweekly:{label:'Bi-weekly', discount:0.05, perMonth:2}, monthly:{label:'Monthly', discount:0, perMonth:1} };
  const COFFEES = [
    { id:'huila', name:'Huila Reserve', origin:'Colombia · Huila', notes:'Dark chocolate, toasted almond, cane sugar', roast:'Medium', process:'Washed', price:16, image:'coffee-beans' },
    { id:'yirga', name:'Yirgacheffe Bloom', origin:'Ethiopia · Yirgacheffe', notes:'Bergamot, jasmine, white peach', roast:'Light', process:'Washed', price:19, image:'pour-over' },
    { id:'antigua', name:'Antigua Sol', origin:'Guatemala · Antigua', notes:'Cocoa nib, brown sugar, orange zest', roast:'Medium-Dark', process:'Washed', price:17, image:'espresso-bar' },
    { id:'sumatra', name:'Sumatra Rain', origin:'Indonesia · Sumatra', notes:'Cedar, dark cocoa, sweet tobacco', roast:'Dark', process:'Wet-hulled', price:18, image:'coffee-roast' },
    { id:'kenya', name:'Nyeri AA', origin:'Kenya · Nyeri', notes:'Blackcurrant, hibiscus, grapefruit', roast:'Light', process:'Washed', price:21, image:'coffee-flatlay' },
    { id:'solstice', name:'Solstice House Blend', origin:'Brazil + Colombia', notes:'Milk chocolate, hazelnut, caramel', roast:'Medium', process:'Natural + Washed', price:15, image:'coffee-cup' },
    { id:'decaf', name:'Evening Decaf', origin:'Peru · Cajamarca', notes:'Molasses, roasted walnut, cocoa', roast:'Medium', process:'Swiss Water', price:17, image:'coffee-beans' },
    { id:'seasonal', name:'Midnight Harvest', origin:'Seasonal Micro-lot', notes:'Plum, spiced cherry, dark honey', roast:'Medium-Dark', process:'Natural', price:23, image:'coffee-roast' }
  ];
  let bag = [], subs = load(), activeCoffee = COFFEES[0];
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(subs)); } catch {} }
  let toastTimer;
  const toast = msg => { const el=$('#toast'); el.textContent=msg; el.classList.add('is-show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('is-show'),2600); };

  /* Catalogue */
  $('#coffeeGrid').innerHTML = COFFEES.map(c => `<article class="coffee">
    <div class="coffee__media"><img src="${img(c.image)}" alt="${c.name} coffee beans" loading="lazy"><span class="coffee__origin">${c.origin}</span></div>
    <div class="coffee__body"><div class="coffee__meta"><span>${c.roast} roast</span><span>${c.process}</span></div>
      <h3>${c.name}</h3><p class="coffee__notes">${c.notes}</p>
      <div class="coffee__foot"><span class="coffee__price">${money(c.price)}</span><button class="coffee__btn" data-coffee="${c.id}">Add to bag</button></div>
    </div></article>`).join('');
  $('#bCoffee').innerHTML = COFFEES.map(c => `<option value="${c.id}">${c.name} — ${c.origin} (${money(c.price)})</option>`).join('');

  /* Bag modal */
  const open = id => $('#'+id).hidden = false;
  const close = id => $('#'+id).hidden = true;
  ['modalClose','bagClose','bagConfirmClose','bagConfirmDone'].forEach(id => $('#'+id).addEventListener('click', () => {
    if (id==='bagConfirmDone') { close('bagConfirm'); close('bagOverlay'); }
    else if (id==='bagConfirmClose') close('bagConfirm');
    else close(id==='modalClose'?'coffeeModal':'bagOverlay');
  }));
  $$('.overlay').forEach(o => o.addEventListener('click', e => { if (e.target === o) o.hidden = true; }));

  $('#coffeeGrid').addEventListener('click', e => {
    const b = e.target.closest('[data-coffee]'); if (!b) return;
    activeCoffee = COFFEES.find(c => c.id === b.dataset.coffee);
    $('#modalImg').src = img(activeCoffee.image); $('#modalImg').alt = activeCoffee.name;
    $('#modalOrigin').textContent = activeCoffee.origin; $('#modalTitle').textContent = activeCoffee.name;
    $('#modalNotes').textContent = activeCoffee.notes;
    $('#modalSpecs').innerHTML = `<div><dt>Roast</dt><dd>${activeCoffee.roast}</dd></div><div><dt>Process</dt><dd>${activeCoffee.process}</dd></div><div><dt>Tasting</dt><dd>${activeCoffee.notes}</dd></div><div><dt>Base price</dt><dd>${money(activeCoffee.price)} / 250g</dd></div>`;
    $('#bagSize').value='16'; updateBagPrice(); open('coffeeModal');
  });
  const selectedBagPrice = () => Number($('#bagSize').value) + (activeCoffee.price - 16);
  const updateBagPrice = () => $('#bagPrice').textContent = money(selectedBagPrice());
  $('#bagSize').addEventListener('change', updateBagPrice);
  $('#bagForm').addEventListener('submit', e => {
    e.preventDefault();
    const label = $('#bagSize').selectedOptions[0].textContent.split(' · ')[0];
    const key = activeCoffee.id + '|' + label + '|' + $('#bagGrind').value;
    const existing = bag.find(i => i.key === key);
    if (existing) existing.qty++;
    else bag.push({ key, name:activeCoffee.name, variant:`${label} · ${$('#bagGrind').value}`, price:selectedBagPrice(), qty:1, image:activeCoffee.image });
    close('coffeeModal'); renderBag(); toast(activeCoffee.name + ' added to your bag');
  });

  function renderBag() {
    const count = bag.reduce((s,i)=>s+i.qty,0);
    $('#cartCount').textContent = count;
    $('#bagItems').innerHTML = bag.length ? bag.map((i,idx) => `<div class="bag-line"><div><strong>${i.name}</strong><small>${i.variant}</small><small>Qty ${i.qty} × ${money(i.price)}</small></div><div><strong>${money(i.qty*i.price)}</strong><br><button class="link" data-remove="${idx}" style="border:0;background:none;color:#8C4159;text-decoration:underline;font-size:11px">Remove</button></div></div>`).join('') : '<p class="bag-empty">Your bag is empty.</p>';
    const sub = bag.reduce((s,i)=>s+i.qty*i.price,0);
    const ship = sub >= 40 || sub === 0 ? 0 : 4.5;
    $('#bagSubtotal').textContent = money(sub); $('#bagShipping').textContent = ship ? money(ship) : 'Free';
    $('#bagTotal').textContent = money(sub+ship);
    $('#bagCheckout').disabled = bag.length === 0;
  }
  $('#bagItems').addEventListener('click', e => { const b=e.target.closest('[data-remove]'); if(!b) return; bag.splice(Number(b.dataset.remove),1); renderBag(); });
  $('#cartBtn').addEventListener('click', () => { renderBag(); open('bagOverlay'); });
  $('#bagCheckout').addEventListener('click', () => {
    const total = $('#bagTotal').textContent;
    const code = 'SOL-' + Math.floor(100000+Math.random()*900000);
    $('#bagConfirmBody').textContent = `Simulated order ${code} · ${bag.reduce((s,i)=>s+i.qty,0)} bag(s) · ${total}. No payment was processed.`;
    bag = []; renderBag(); close('bagOverlay'); open('bagConfirm');
  });

  /* Subscription builder */
  function updatePreview() {
    const c = COFFEES.find(x => x.id === $('#bCoffee').value);
    const freq = FREQ[$('input[name="freq"]:checked').value];
    const bags = Number($('#bBags').value);
    const price = c.price * bags * (1 - freq.discount);
    $('#previewName').textContent = c.name;
    $('#previewMeta').textContent = `${bags} × 250g · ${$('#bGrind').value} · ${freq.label} delivery`;
    $('#previewPrice').textContent = money(price);
    $('#previewPerMonth').textContent = `per delivery (~${money(price*freq.perMonth)}/month)`;
  }
  $('#builderForm').addEventListener('change', updatePreview);
  $('#builderForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#bName').value.trim(), email = $('#bEmail').value.trim();
    let ok = true;
    $('#bNameErr').textContent = name.length < 2 ? 'Please enter your name.' : ''; if (name.length < 2) ok = false;
    $('#bEmailErr').textContent = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? '' : 'Enter a valid email address.'; if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) ok = false;
    const msg = $('#builderMsg');
    if (!ok) { msg.classList.remove('is-ok'); msg.textContent = 'Please fix the highlighted fields.'; return; }
    const c = COFFEES.find(x => x.id === $('#bCoffee').value);
    const freqKey = $('input[name="freq"]:checked').value;
    const bags = Number($('#bBags').value);
    const price = c.price * bags * (1 - FREQ[freqKey].discount);
    subs.unshift({ id:'SUB-'+Math.floor(1000+Math.random()*9000), name, email, coffee:c.name, freq:freqKey, bags, grind:$('#bGrind').value, price, status:'active', skipped:0, created:new Date().toLocaleDateString() });
    save(); renderSubs();
    msg.classList.add('is-ok'); msg.textContent = `${c.name} subscription created (simulated). Manage it below.`;
    toast('Subscription activated · ' + c.name);
    $('#bName').value=''; $('#bEmail').value='';
  });

  function renderSubs() {
    $('#subsList').innerHTML = subs.length ? subs.map(s => `<article class="sub">
      <div><span class="sub__status ${s.status==='paused'?'is-paused':''}">${s.status.toUpperCase()}</span><strong>${s.coffee}</strong>
        <small>${s.name} · ${s.bags} × 250g · ${s.grind} · ${FREQ[s.freq].label} · ${money(s.price)} per delivery${s.skipped?' · '+s.skipped+' skip(s)':''}</small></div>
      <div class="sub__actions"><button data-act="pause" data-id="${s.id}">${s.status==='paused'?'Resume':'Pause'}</button><button data-act="skip" data-id="${s.id}" ${s.status==='paused'?'disabled':''}>Skip next</button><button data-act="freq" data-id="${s.id}">Change frequency</button><button class="danger" data-act="cancel" data-id="${s.id}">Cancel</button></div>
    </article>`).join('') : '<p class="empty-sub">No active subscriptions yet — build your first plan above.</p>';
  }
  $('#subsList').addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const s = subs.find(x => x.id === b.dataset.id); if (!s) return;
    if (b.dataset.act === 'pause') s.status = s.status === 'active' ? 'paused' : 'active';
    if (b.dataset.act === 'skip' && s.status === 'active') { s.skipped++; toast('Next delivery skipped'); }
    if (b.dataset.act === 'freq') {
      const order = ['weekly','biweekly','monthly'];
      s.freq = order[(order.indexOf(s.freq)+1) % order.length];
      const c = COFFEES.find(x => x.name === s.coffee);
      if (c) s.price = c.price * s.bags * (1 - FREQ[s.freq].discount);
      toast('Frequency changed to ' + FREQ[s.freq].label);
    }
    if (b.dataset.act === 'cancel') subs = subs.filter(x => x.id !== s.id);
    save(); renderSubs();
    if (b.dataset.act === 'cancel') toast('Subscription cancelled');
  });

  updatePreview(); renderBag(); renderSubs();
})();
