/* Mill & Stock — Inventory Management · vanilla JS + localStorage */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const money = n => '$' + n.toFixed(2);
  const KEY = 'mb50-mill-inventory';
  const SUPPLIERS = [
    { id:'SUP-01', name:'Cascade Roasters', contact:'trade@cascaderoasters.example', lead:'2 days', cat:'Coffee' },
    { id:'SUP-02', name:'Willamette Dairy Co.', contact:'orders@willamettedairy.example', lead:'1 day', cat:'Dairy' },
    { id:'SUP-03', name:'Hearth Bake Supply', contact:'hello@hearthbake.example', lead:'3 days', cat:'Bakery' },
    { id:'SUP-04', name:'Northfield Provisions', contact:'sales@northfield.example', lead:'4 days', cat:'Pantry & Produce' },
    { id:'SUP-05', name:'Evergreen Packaging', contact:'supply@evergreenpack.example', lead:'5 days', cat:'Packaging' }
  ];
  const SEED = [
    ['ESP-01','House Espresso Beans','Coffee','SUP-01',18,12,19.50,'kg'],
    ['FLT-02','Single Origin Filter','Coffee','SUP-01',6,8,24.00,'kg'],
    ['DEC-03','Decaf Espresso','Coffee','SUP-01',4,5,22.00,'kg'],
    ['MIL-01','Whole Milk','Dairy','SUP-02',32,24,1.15,'L'],
    ['MIL-02','Oat Barista Milk','Dairy','SUP-02',14,18,2.40,'L'],
    ['MIL-03','Almond Milk','Dairy','SUP-02',8,10,2.60,'L'],
    ['BTR-04','Cultured Butter','Dairy','SUP-02',5,6,8.20,'kg'],
    ['CRM-05','Heavy Cream','Dairy','SUP-02',3,5,4.80,'L'],
    ['FLR-01','Bread Flour','Bakery','SUP-03',28,20,1.30,'kg'],
    ['FLR-02','Pastry Flour','Bakery','SUP-03',9,15,1.65,'kg'],
    ['SGR-01','Cane Sugar','Bakery','SUP-03',16,10,2.10,'kg'],
    ['YST-02','Instant Yeast','Bakery','SUP-03',1.2,2,14.00,'kg'],
    ['CHC-03','Dark Chocolate 70%','Bakery','SUP-03',4.5,5,12.40,'kg'],
    ['SYR-01','Vanilla Syrup','Pantry','SUP-04',3,6,11.50,'L'],
    ['SYR-02','Brown Sugar Syrup','Pantry','SUP-04',2,5,12.00,'L'],
    ['HNY-03','Wildflower Honey','Pantry','SUP-04',4,3,9.80,'kg'],
    ['TEA-01','Ceremonial Matcha','Pantry','SUP-04',0.6,1,68.00,'kg'],
    ['AVO-01','Ripe Avocados','Produce','SUP-04',22,30,1.25,'ea'],
    ['BRY-02','Seasonal Berries','Produce','SUP-04',3,6,7.50,'kg'],
    ['LEM-03','Lemons','Produce','SUP-04',18,12,0.65,'ea'],
    ['CUP-01','12oz Takeaway Cups','Packaging','SUP-05',180,250,0.09,'ea'],
    ['CUP-02','8oz Hot Cups','Packaging','SUP-05',260,200,0.08,'ea'],
    ['LID-03','Cup Lids','Packaging','SUP-05',120,250,0.05,'ea'],
    ['BAG-04','Kraft Pastry Bags','Packaging','SUP-05',90,150,0.12,'ea']
  ];
  const defaultData = () => ({
    items: SEED.map(([sku,name,cat,supplier,stock,par,cost,unit]) => ({ sku,name,cat,supplier,stock,par,cost,unit })),
    history: [
      { when:'Today, 07:15', sku:'MIL-01', name:'Whole Milk', type:'out', delta:-12, newLevel:32, reason:'Daily service usage' },
      { when:'Today, 06:50', sku:'FLR-02', name:'Pastry Flour', type:'out', delta:-4, newLevel:9, reason:'Daily service usage' },
      { when:'Yesterday, 16:30', sku:'ESP-01', name:'House Espresso Beans', type:'in', delta:20, newLevel:18, reason:'Delivery received' },
      { when:'Yesterday, 15:10', sku:'CUP-01', name:'12oz Takeaway Cups', type:'out', delta:-70, newLevel:180, reason:'Daily service usage' }
    ]
  });
  let data;
  try { data = JSON.parse(localStorage.getItem(KEY)) || defaultData(); } catch { data = defaultData(); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {} };
  let toastTimer;
  const toast = msg => { const el=$('#toast'); el.textContent=msg; el.classList.add('is-show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('is-show'),2400); };
  const sup = id => SUPPLIERS.find(s=>s.id===id);
  const stockStatus = i => i.stock <= 0 ? 'out' : i.stock < i.par ? 'low' : 'ok';

  function renderKpis() {
    const low = data.items.filter(i => stockStatus(i) !== 'ok').length;
    const value = data.items.reduce((s,i)=>s+i.stock*i.cost,0);
    $('#kpiSkus').textContent = data.items.length;
    $('#kpiLow').textContent = low;
    $('#kpiValue').textContent = money(value);
    $('#kpiSuppliers').textContent = SUPPLIERS.length;
    $('#lastUpdated').textContent = new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});
  }
  function renderStock() {
    const q = $('#stockSearch').value.trim().toLowerCase();
    const cat = $('#catFilter').value, st = $('#statusFilter').value;
    const items = data.items.filter(i =>
      (cat==='all'||i.cat===cat) && (st==='all'||stockStatus(i)===st) &&
      (!q || (i.name+' '+i.sku+' '+sup(i.supplier).name).toLowerCase().includes(q))
    );
    $('#stockBody').innerHTML = items.map(i => {
      const status = stockStatus(i), pct = Math.min(100, Math.round(i.stock / (i.par * 1.5) * 100));
      return `<tr><td><span class="sku">${i.sku}</span><span class="ing-name">${i.name}</span></td><td>${i.cat}</td><td>${sup(i.supplier).name}</td>
        <td class="num"><span class="bar ${status!=='ok'?'bar--low':''}"><i style="width:${pct}%"></i></span><strong>${i.stock} ${i.unit}</strong></td>
        <td class="num">${i.par} ${i.unit}</td><td class="num">${money(i.cost)}</td>
        <td><span class="status status--${status}">${status==='out'?'Out of stock':status==='low'?'Low stock':'Healthy'}</span></td>
        <td><button class="row-btn" data-adjust="${i.sku}">Adjust</button></td></tr>`;
    }).join('');
    $('#stockEmpty').hidden = items.length > 0;
  }
  function renderAlerts() {
    const low = data.items.filter(i => stockStatus(i) !== 'ok').sort((a,b)=>a.stock/a.par - b.stock/b.par);
    $('#alertCount').textContent = low.length + (low.length===1?' item':' items');
    $('#alertsList').innerHTML = low.length ? low.map(i => `<article class="alert"><strong>${i.name}</strong><p>${i.sku} · ${sup(i.supplier).name} · Lead time ${sup(i.supplier).lead}</p><div class="row"><span class="stock-num">${i.stock} <small>${i.unit}</small></span><button class="btn btn--accent" data-restock="${i.sku}">Quick stock-in</button></div></article>`).join('') : '<p class="all-good">✓ All ingredients are at or above par level.</p>';
  }
  function renderSuppliers() {
    $('#suppliersGrid').innerHTML = SUPPLIERS.map(s => `<article class="supplier"><small>${s.id}</small><h3>${s.name}</h3><p>${s.cat}</p><dl><div><dt>Contact</dt><dd>${s.contact}</dd></div><div><dt>Lead time</dt><dd>${s.lead}</dd></div></dl></article>`).join('');
  }
  function renderHistory() {
    $('#historyBody').innerHTML = data.history.slice(0,60).map(h => `<tr><td>${h.when}</td><td><span class="sku">${h.sku}</span>${h.name}</td><td>${h.type==='in'?'Stock-in':'Stock-out'}</td><td>${h.reason}</td><td class="num" style="color:${h.delta>0?'#2F6D4B':'#B94E20'};font-weight:700">${h.delta>0?'+':''}${h.delta}</td><td class="num">${h.newLevel}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">No movements recorded yet.</td></tr>';
  }

  /* Movement modal */
  function openMovement(sku) {
    $('#mIngredient').innerHTML = data.items.map(i => `<option value="${i.sku}" ${i.sku===sku?'selected':''}>${i.sku} — ${i.name} (${i.stock} ${i.unit})</option>`).join('');
    $('#mQty').value = ''; $('#mMsg').textContent = '';
    $('#movementOverlay').hidden = false;
  }
  const closeMovement = () => $('#movementOverlay').hidden = true;
  $('#openMovement').addEventListener('click', () => openMovement());
  $('#closeMovement').addEventListener('click', closeMovement);
  $('#movementOverlay').addEventListener('click', e => { if (e.target === $('#movementOverlay')) closeMovement(); });
  document.addEventListener('keydown', e => { if (e.key==='Escape') closeMovement(); });
  $('#stockBody').addEventListener('click', e => { const b=e.target.closest('[data-adjust]'); if(b) openMovement(b.dataset.adjust); });
  $('#alertsList').addEventListener('click', e => {
    const b=e.target.closest('[data-restock]'); if(!b) return;
    const i = data.items.find(x=>x.sku===b.dataset.restock);
    openMovement(i.sku); $('#mType').value='in'; $('#mQty').value=String(Math.max(1, i.par - i.stock + 2)); $('#mReason').value='Delivery received';
  });
  $('#movementForm').addEventListener('submit', e => {
    e.preventDefault();
    const item = data.items.find(i=>i.sku===$('#mIngredient').value);
    const qty = Number($('#mQty').value);
    if (!item || !Number.isFinite(qty) || qty <= 0) { $('#mMsg').textContent='Enter a quantity greater than zero.'; return; }
    const type = $('#mType').value;
    const delta = type==='in' ? qty : -qty;
    if (item.stock + delta < 0) { $('#mMsg').textContent=`Cannot remove ${qty} ${item.unit} — only ${item.stock} on hand.`; return; }
    item.stock = Math.round((item.stock + delta) * 100) / 100;
    data.history.unshift({ when:new Date().toLocaleString([],{dateStyle:'medium',timeStyle:'short'}), sku:item.sku, name:item.name, type, delta, newLevel:item.stock, reason:$('#mReason').value });
    save(); renderAll(); closeMovement(); toast(`${type==='in'?'Stock-in':'Stock-out'}: ${item.name} ${delta>0?'+':''}${delta} ${item.unit}`);
  });
  ['stockSearch','catFilter','statusFilter'].forEach(id => $('#'+id).addEventListener('input', renderStock));
  ['catFilter','statusFilter'].forEach(id => $('#'+id).addEventListener('change', renderStock));

  /* CSV export */
  $('#exportCsv').addEventListener('click', () => {
    const header = ['SKU','Ingredient','Category','Supplier','On hand','Par level','Unit','Unit cost','Status'];
    const rows = data.items.map(i => [i.sku,i.name,i.cat,sup(i.supplier).name,i.stock,i.par,i.unit,i.cost,stockStatus(i)]);
    const csv = [header,...rows].map(r => r.map(v => '"' + String(v).replaceAll('"','""') + '"').join(',')).join('\r\n');
    const blob = new Blob([csv], {type:'text/csv;charset=utf-8'});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'mill-and-stock-inventory.csv'; a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000); toast('Inventory CSV exported');
  });
  $('#resetDemo').addEventListener('click', () => { data = defaultData(); save(); renderAll(); toast('Demo inventory restored'); });

  function renderAll() { renderKpis(); renderStock(); renderAlerts(); renderHistory(); }
  renderSuppliers(); renderAll();
})();
