/* Counter OS — POS Terminal · vanilla JS + localStorage */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const money = n => '$' + n.toFixed(2);
  const KEY = 'mb50-counter-orders';
  const TAX = 0.085;
  const CATS = ['All','Coffee','Pastry','Kitchen','Retail'];
  const PRODUCTS = [
    { sku:'ESP-01', name:'Espresso', cat:'Coffee', price:3.75 },
    { sku:'COF-02', name:'Flat White', cat:'Coffee', price:5.50 },
    { sku:'COF-03', name:'Cappuccino', cat:'Coffee', price:5.25 },
    { sku:'COF-04', name:'V60 Filter', cat:'Coffee', price:6.00 },
    { sku:'COF-05', name:'Cold Brew', cat:'Coffee', price:5.75 },
    { sku:'COF-06', name:'Oat Latte', cat:'Coffee', price:6.25 },
    { sku:'COF-07', name:'Batch Filter', cat:'Coffee', price:3.50 },
    { sku:'PAS-01', name:'Butter Croissant', cat:'Pastry', price:4.75 },
    { sku:'PAS-02', name:'Almond Danish', cat:'Pastry', price:5.25 },
    { sku:'PAS-03', name:'Cinnamon Bun', cat:'Pastry', price:5.50 },
    { sku:'PAS-04', name:'Banana Bread', cat:'Pastry', price:4.50 },
    { sku:'KIT-01', name:'Avo Toast', cat:'Kitchen', price:13.50 },
    { sku:'KIT-02', name:'Granola Bowl', cat:'Kitchen', price:9.50 },
    { sku:'KIT-03', name:'Breakfast Brioche', cat:'Kitchen', price:12.00 },
    { sku:'KIT-04', name:'Soup & Sourdough', cat:'Kitchen', price:11.50 },
    { sku:'RET-01', name:'250g House Beans', cat:'Retail', price:19.00 },
    { sku:'RET-02', name:'Ceramic Mug', cat:'Retail', price:24.00 },
    { sku:'RET-03', name:'Brew Guide Card', cat:'Retail', price:6.00 }
  ];
  const DISCOUNTS = { STAFF20:0.20, LOYAL5:0.05, MORNING10:0.10 };
  let cart = [], orders = load(), category = 'All', search = '', payMethod = 'Card', discountCode = null, lastReceipt = null, highlightedSku = null;

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(orders)); } catch {} }
  let toastTimer;
  const toast = msg => { const el=$('#toast'); el.textContent=msg; el.classList.add('is-show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('is-show'),2200); };

  function renderFilters() {
    $('#posFilters').innerHTML = CATS.map(c => `<button type="button" class="filter ${c===category?'is-active':''}" data-cat="${c}">${c}</button>`).join('');
  }
  function renderTiles() {
    const q = search.trim().toLowerCase();
    const items = PRODUCTS.filter(p => (category==='All'||p.cat===category) && (!q || (p.name+' '+p.sku).toLowerCase().includes(q)));
    if (!items.some(p => p.sku === highlightedSku)) highlightedSku = items.length ? items[0].sku : null;
    $('#productTiles').innerHTML = items.map(p => `<button type="button" class="tile ${p.sku === highlightedSku ? 'is-highlighted' : ''}" data-sku="${p.sku}"><span class="tile__sku">${p.sku} · ${p.cat.toUpperCase()}</span><span class="tile__name">${p.name}</span><span class="tile__foot"><span class="tile__price">${money(p.price)}</span><span class="tile__add" aria-hidden="true">+</span></span></button>`).join('') || '<p class="till-empty">No matching products.</p>';
  }
  function addProduct(sku) {
    const p = PRODUCTS.find(x => x.sku === sku); if (!p) return;
    highlightedSku = p.sku;
    const line = cart.find(i => i.sku === sku);
    if (line) line.qty++; else cart.push({ sku:p.sku, name:p.name, price:p.price, qty:1 });
    renderTill();
    renderTiles();
  }
  $('#posFilters').addEventListener('click', e => { const b=e.target.closest('[data-cat]'); if(!b) return; category=b.dataset.cat; renderFilters(); renderTiles(); });
  $('#posSearch').addEventListener('input', e => { search=e.target.value; renderTiles(); });
  $('#productTiles').addEventListener('click', e => { const b=e.target.closest('[data-sku]'); if(b) addProduct(b.dataset.sku); });

  function totals() {
    const subtotal = cart.reduce((s,i)=>s+i.price*i.qty,0);
    const discount = discountCode ? subtotal * DISCOUNTS[discountCode] : 0;
    const taxable = Math.max(0, subtotal - discount);
    const tax = taxable * TAX;
    return { subtotal, discount, tax, total: taxable + tax };
  }
  function renderTill() {
    $('#tillItems').innerHTML = cart.length ? cart.map(i => `<div class="line"><div class="line__info"><strong>${i.name}</strong><small>${i.sku} · ${money(i.price)} ea</small></div><div class="line__right"><div class="line__qty"><button data-q="-1" data-sku="${i.sku}" aria-label="Decrease ${i.name}">−</button><span>${i.qty}</span><button data-q="1" data-sku="${i.sku}" aria-label="Increase ${i.name}">+</button></div><span class="line__price">${money(i.price*i.qty)}</span></div></div>`).join('') : '<p class="till-empty">Tap a product to start an order.</p>';
    const t = totals();
    $('#posSubtotal').textContent = money(t.subtotal);
    $('#posDiscountRow').hidden = !discountCode;
    $('#posDiscount').textContent = '−' + money(t.discount);
    $('#posTax').textContent = money(t.tax);
    $('#posTotal').textContent = money(t.total);
    $('#chargeAmount').textContent = money(t.total);
    $('#chargeBtn').disabled = cart.length === 0;
  }
  $('#tillItems').addEventListener('click', e => {
    const b = e.target.closest('[data-q]'); if (!b) return;
    const item = cart.find(i => i.sku === b.dataset.sku);
    item.qty += Number(b.dataset.q);
    if (item.qty <= 0) cart = cart.filter(i => i.sku !== item.sku);
    renderTill();
  });
  $('#clearCart').addEventListener('click', () => { cart=[]; discountCode=null; $('#discountCode').value=''; $('#discountMsg').textContent=''; renderTill(); toast('Till cleared'); });
  $('#applyDiscount').addEventListener('click', () => {
    const code = $('#discountCode').value.trim().toUpperCase();
    if (DISCOUNTS[code]) { discountCode=code; $('#discountMsg').textContent = `${code} · ${DISCOUNTS[code]*100}% off applied`; }
    else { discountCode=null; $('#discountMsg').textContent = 'Invalid code (try STAFF20, LOYAL5, MORNING10)'; }
    renderTill();
  });
  $$('.pay').forEach(b => b.addEventListener('click', () => { $$('.pay').forEach(x=>x.classList.remove('is-active')); b.classList.add('is-active'); payMethod=b.dataset.pay; }));

  /* Charge & receipt */
  $('#chargeBtn').addEventListener('click', () => {
    if (!cart.length) return;
    const t = totals();
    const order = {
      id:'POS-' + String(Date.now()).slice(-6),
      time:new Date().toLocaleString(),
      items:cart.map(i=>({...i})),
      subtotal:t.subtotal, discount:t.discount, tax:t.tax, total:t.total,
      pay:payMethod, code:discountCode
    };
    orders.unshift(order); save(); cart=[]; discountCode=null; $('#discountCode').value=''; $('#discountMsg').textContent='';
    renderTill(); renderHistory();
    showReceipt(order); toast('Payment approved · ' + money(order.total));
  });
  function showReceipt(o) {
    lastReceipt = o;
    $('#receiptMethod').textContent = `${o.pay} · ${o.id} · ${o.time}`;
    $('#receiptPaper').innerHTML = `
      <div class="r-row"><span>${o.items.reduce((s,i)=>s+i.qty,0)} ITEMS</span><span>RECEIPT ${o.id}</span></div>
      ${o.items.map(i=>`<div class="r-row"><span>${i.qty} × ${i.name}</span><span>${money(i.qty*i.price)}</span></div>`).join('')}
      <div class="r-rule"></div>
      <div class="r-row"><span>SUBTOTAL</span><span>${money(o.subtotal)}</span></div>
      ${o.discount ? `<div class="r-row"><span>DISCOUNT ${o.code||''}</span><span>−${money(o.discount)}</span></div>` : ''}
      <div class="r-row"><span>TAX 8.5%</span><span>${money(o.tax)}</span></div>
      <div class="r-row r-rule r-grand"><span>TOTAL PAID</span><span>${money(o.total)}</span></div>
      <div class="r-row"><span>SIMULATED TRANSACTION</span><span>THANK YOU</span></div>`;
    $('#receiptOverlay').hidden = false;
  }
  const closeReceipt = () => $('#receiptOverlay').hidden = true;
  $('#newOrder').addEventListener('click', closeReceipt);
  $('#receiptOverlay').addEventListener('click', e => { if (e.target === $('#receiptOverlay')) closeReceipt(); });
  $('#printReceipt').addEventListener('click', () => window.print());

  function renderHistory() {
    const today = new Date().toDateString();
    const todays = orders.filter(o => new Date(o.time).toDateString() === today);
    $('#todaySales').textContent = money(todays.reduce((s,o)=>s+o.total,0));
    $('#todayOrders').textContent = todays.length;
    $('#historyBadge').textContent = orders.length;
    $('#historyBody').innerHTML = orders.length ? orders.map(o => `<tr><td class="mono">${o.id}</td><td>${o.time}</td><td>${o.items.map(i=>`${i.qty}× ${i.name}`).join(', ')}</td><td>${o.pay}</td><td>${money(o.total)}</td><td><button class="receipt-link" data-receipt="${o.id}">Receipt</button></td></tr>`).join('') : '<tr><td colspan="6" class="empty-history">No completed orders yet.</td></tr>';
  }
  $('#historyBody').addEventListener('click', e => { const b=e.target.closest('[data-receipt]'); if(!b) return; const o=orders.find(x=>x.id===b.dataset.receipt); if(o) showReceipt(o); });
  $('#resetOrders').addEventListener('click', () => { orders=[]; save(); renderHistory(); toast('Demo history cleared'); });

  /* View switching */
  $$('.nav-item').forEach(b => b.addEventListener('click', () => {
    $$('.nav-item').forEach(x=>x.classList.toggle('is-active',x===b));
    const v = b.dataset.view;
    $('#view-pos').hidden = v !== 'pos';
    $('#view-history').hidden = v !== 'history';
    $('#viewTitle').textContent = v === 'pos' ? 'Point of Sale' : 'Order History';
  }));

  /* Keyboard shortcuts */
  document.addEventListener('keydown', e => {
    const active = document.activeElement;
    if (e.key === '/' && active.tagName !== 'INPUT') { e.preventDefault(); $('#posSearch').focus(); }
    if (e.key === 'Escape') { closeReceipt(); if (active === $('#posSearch')) $('#posSearch').blur(); }
    if (e.key === 'Enter' && $('#receiptOverlay').hidden && !$('#view-pos').hidden && highlightedSku) {
      if (active === $('#posSearch') || (active.tagName !== 'INPUT' && active.tagName !== 'BUTTON')) {
        e.preventDefault();
        const p = PRODUCTS.find(x => x.sku === highlightedSku);
        addProduct(highlightedSku);
        if (p) toast('Added ' + p.name);
      }
    }
  });

  renderFilters(); renderTiles(); renderTill(); renderHistory();
})();
