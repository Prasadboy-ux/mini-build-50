/* Sable & Ember — Café Analytics Dashboard · vanilla JS SVG charts + CSV */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const money = n => '$' + Math.round(n).toLocaleString('en-US');
  const money2 = n => '$' + n.toFixed(2);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let toastTimer;
  const toast = msg => { const el=$('#toast'); el.textContent=msg; el.classList.add('is-show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('is-show'),2400); };

  /* Deterministic pseudo-random generator so the demo dataset never changes */
  let seed = 48217;
  const rand = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const PRODUCTS = [
    { name:'Velvet Flat White', cat:'Coffee', price:5.5, weight:18 },
    { name:'Brown Sugar Cold Brew', cat:'Coffee', price:6.25, weight:13 },
    { name:'Cultured Butter Croissant', cat:'Pastry', price:4.75, weight:15 },
    { name:'Batch Filter', cat:'Coffee', price:3.5, weight:12 },
    { name:'Avo & Poached Egg Toast', cat:'Kitchen', price:13.5, weight:9 },
    { name:'Yirgacheffe V60', cat:'Coffee', price:6.0, weight:8 },
    { name:'Almond & Orange Danish', cat:'Pastry', price:5.25, weight:8 },
    { name:'Spiced Honey Cappuccino', cat:'Coffee', price:5.75, weight:7 },
    { name:'Honeyed Granola Bowl', cat:'Kitchen', price:9.5, weight:6 },
    { name:'250g House Beans', cat:'Retail', price:19.0, weight:4 }
  ];
  const HOURS = Array.from({length:12}, (_,i)=>i+7); // 07:00 – 18:00
  const HOURLY_WEIGHTS = [6,14,18,12,9,10,8,7,6,5,3,2];
  const CAT_COLORS = ['--ice','--mint','--coral','--gold'];

  /* Generate 90 days of sample daily records */
  const DAYS = [];
  const end = new Date(); end.setHours(0,0,0,0);
  for (let i=89; i>=0; i--) {
    const d = new Date(end); d.setDate(end.getDate() - i);
    const dow = d.getDay();
    const weekend = dow === 0 || dow === 6 ? 1.28 : 1;
    const trend = 0.85 + (89 - i) / 89 * 0.32;
    const noise = 0.86 + rand() * 0.28;
    const orders = Math.round(112 * weekend * trend * noise);
    const aov = 13.4 + rand() * 2.6 + (weekend > 1 ? 1.1 : 0);
    const revenue = Math.round(orders * aov * 100) / 100;
    DAYS.push({ date: d.toISOString().slice(0,10), label: d.toLocaleDateString('en-US',{month:'short',day:'numeric'}), orders, aov:revenue/orders, revenue });
  }
  let range = 30;
  const period = () => DAYS.slice(-range);
  const previous = () => DAYS.slice(-range*2, -range);

  function animateValue(el, from, to, format) {
    if (reduce) { el.textContent = format(to); return; }
    const start = performance.now(), duration = 850;
    const step = now => {
      const t = Math.min(1, (now-start)/duration), eased = 1 - Math.pow(1-t,3);
      el.textContent = format(from + (to-from)*eased);
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function renderKpis() {
    const cur = period(), prev = previous();
    const rev = cur.reduce((s,d)=>s+d.revenue,0), prevRev = prev.reduce((s,d)=>s+d.revenue,0);
    const ord = cur.reduce((s,d)=>s+d.orders,0), prevOrd = prev.reduce((s,d)=>s+d.orders,0);
    const aov = rev / ord, growth = prevRev ? (rev-prevRev)/prevRev*100 : 0;
    animateValue($('#kpiRevenue'), 0, rev, money);
    animateValue($('#kpiOrders'), 0, ord, n => Math.round(n).toLocaleString());
    animateValue($('#kpiAov'), 0, aov, money2);
    animateValue($('#kpiGrowth'), 0, growth, n => (n>=0?'+':'') + n.toFixed(1) + '%');
    $('#kpiRevenueSub').textContent = `${range}-day simulated total`;
    $('#kpiOrdersSub').textContent = prevOrd ? `${ord-prevOrd >= 0 ? '+' : ''}${ord-prevOrd} vs previous ${range} days` : 'completed transactions';
  }

  /* SVG trend chart */
  function renderChart() {
    const data = period();
    const svg = $('#trendChart');
    const W = 800, H = 300, pad = {t:20,r:38,b:36,l:56};
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    const maxRev = Math.max(...data.map(d=>d.revenue)) * 1.12;
    const maxOrd = Math.max(...data.map(d=>d.orders)) * 1.12;
    const x = i => pad.l + (i / Math.max(1, data.length-1)) * iw;
    const yR = v => pad.t + ih - (v / maxRev) * ih;
    const yO = v => pad.t + ih - (v / maxOrd) * ih;
    const ticks = 4;
    let grid = '';
    for (let t=0; t<=ticks; t++) {
      const y = pad.t + (t/ticks)*ih;
      grid += `<line class="chart-grid" x1="${pad.l}" y1="${y}" x2="${W-pad.r}" y2="${y}"/>`;
      grid += `<text class="chart-axis" x="${pad.l-8}" y="${y+3}" text-anchor="end">$${Math.round(maxRev*(1-t/ticks))}</text>`;
    }
    const labelEvery = Math.max(1, Math.ceil(data.length / 7));
    let xlabels = '';
    data.forEach((d,i) => { if (i % labelEvery === 0 || i === data.length-1) xlabels += `<text class="chart-axis" x="${x(i)}" y="${H-10}" text-anchor="middle">${d.label}</text>`; });
    const revPath = data.map((d,i) => `${i?'L':'M'}${x(i).toFixed(1)} ${yR(d.revenue).toFixed(1)}`).join(' ');
    const ordPath = data.map((d,i) => `${i?'L':'M'}${x(i).toFixed(1)} ${yO(d.orders).toFixed(1)}`).join(' ');
    const area = `${revPath} L${x(data.length-1).toFixed(1)} ${pad.t+ih} L${pad.l} ${pad.t+ih} Z`;
    const dots = data.map((d,i) => `<circle class="chart-dot" cx="${x(i).toFixed(1)}" cy="${yR(d.revenue).toFixed(1)}" r="3" data-i="${i}"><title>${d.label}: ${money2(d.revenue)} · ${d.orders} orders</title></circle>`).join('');
    svg.innerHTML = `<defs><linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#79C6E8" stop-opacity=".28"/><stop offset="100%" stop-color="#79C6E8" stop-opacity="0"/></linearGradient></defs>
      ${grid}${xlabels}<path class="chart-area" d="${area}"/><path class="chart-line--orders" d="${ordPath}"/><path class="chart-line" d="${revPath}"/>${dots}
      <line id="hoverLine" x1="0" y1="${pad.t}" x2="0" y2="${pad.t+ih}" stroke="#EDF3F6" stroke-opacity=".25" stroke-dasharray="3 3" visibility="hidden"/>`;
    const tip = $('#chartTooltip'), line = $('#hoverLine');
    svg.onmousemove = e => {
      const rect = svg.getBoundingClientRect();
      const sx = (e.clientX - rect.left) / rect.width * W;
      const idx = Math.max(0, Math.min(data.length-1, Math.round((sx - pad.l) / iw * (data.length-1))));
      const d = data[idx];
      line.setAttribute('x1', x(idx)); line.setAttribute('x2', x(idx)); line.setAttribute('visibility','visible');
      tip.hidden = false;
      tip.innerHTML = `<strong>${d.label}</strong><br>Revenue ${money2(d.revenue)}<br>Orders ${d.orders} · AOV ${money2(d.aov)}`;
      tip.style.left = Math.min(rect.width - 160, Math.max(0, e.clientX - rect.left + 12)) + 'px';
      tip.style.top = Math.max(0, e.clientY - rect.top - 55) + 'px';
    };
    svg.onmouseleave = () => { tip.hidden = true; line.setAttribute('visibility','hidden'); };
    const avg = data.reduce((s,d)=>s+d.revenue,0)/data.length;
    const best = data.reduce((a,b)=>b.revenue>a.revenue?b:a);
    $('#trendFoot').textContent = `Daily average ${money2(avg)} · Strongest day ${best.label} (${money2(best.revenue)})`;
  }

  /* Category performance based on product mix */
  function renderCategories() {
    const data = period();
    const share = data.reduce((s,d)=>s+d.orders,0);
    const totalUnits = PRODUCTS.reduce((s,p)=>s+p.weight,0);
    const cats = [...new Set(PRODUCTS.map(p=>p.cat))].map((cat, idx) => {
      const units = PRODUCTS.filter(p=>p.cat===cat).reduce((s,p)=>s+p.weight,0);
      const revenue = units / totalUnits * data.reduce((s,d)=>s+d.revenue,0);
      return { cat, revenue, orders: Math.round(units/totalUnits*share) };
    }).sort((a,b)=>b.revenue-a.revenue);
    const max = Math.max(...cats.map(c=>c.revenue));
    $('#categoryBars').innerHTML = cats.map((c,i) => `<div class="bar-row"><div class="bar-row__top"><strong>${c.cat}</strong><span>${money(c.revenue)} · ${c.orders} orders</span></div><div class="bar-track"><i class="bar-fill bar-fill--${['','--mint','--coral','--gold'][i] || ''}" style="width:${(c.revenue/max*100).toFixed(1)}%"></i></div></div>`).join('');
  }

  /* Best sellers */
  function renderProducts() {
    const data = period();
    const rev = data.reduce((s,d)=>s+d.revenue,0), orders = data.reduce((s,d)=>s+d.orders,0);
    const totalUnits = PRODUCTS.reduce((s,p)=>s+p.weight,0);
    const rows = PRODUCTS.map(p => {
      const units = Math.round(p.weight / totalUnits * orders * (range/30));
      return { ...p, units, revenue: units * p.price };
    }).sort((a,b)=>b.revenue-a.revenue);
    $('#productPeriod').textContent = `LAST ${range} DAYS`;
    $('#productBody').innerHTML = rows.map((p,i) => `<tr><td class="rank">${String(i+1).padStart(2,'0')}</td><td><strong>${p.name}</strong></td><td>${p.cat}</td><td class="num">${p.units.toLocaleString()}</td><td class="num">${money(p.revenue)}</td><td class="num">${(p.revenue/rev*100).toFixed(1)}%<span class="share-bar"><i style="width:${Math.min(100,p.revenue/rows[0].revenue*100)}%"></i></span></td></tr>`).join('');
  }

  /* Hourly bars */
  function renderHours() {
    const totalOrders = period().reduce((s,d)=>s+d.orders,0);
    const wsum = HOURLY_WEIGHTS.reduce((a,b)=>a+b,0);
    const vals = HOURLY_WEIGHTS.map(w => Math.round(w/wsum * totalOrders));
    const max = Math.max(...vals);
    const peak = vals.indexOf(max);
    $('#hourBars').innerHTML = HOURS.map((h,i) => `<div class="hour-col ${i===peak?'is-peak':''}" title="${String(h).padStart(2,'0')}:00 — ${vals[i]} orders"><i style="height:${(vals[i]/max*100).toFixed(1)}%"></i><span>${h}</span></div>`).join('');
  }

  /* Daily table */
  function renderDaily() {
    const data = [...period()].reverse();
    const mean = data.reduce((s,d)=>s+d.revenue,0)/data.length;
    $('#rowCount').textContent = data.length + ' DAYS';
    $('#dailyBody').innerHTML = data.map(d => {
      const diff = (d.revenue - mean) / mean * 100;
      return `<tr><td>${d.date}</td><td class="num">${d.orders}</td><td class="num">${money2(d.revenue)}</td><td class="num">${money2(d.aov)}</td><td class="num" style="color:${diff>=0?'var(--mint)':'var(--coral)'}">${diff>=0?'+':''}${diff.toFixed(1)}%</td></tr>`;
    }).join('');
  }

  /* Date range */
  $('#ranges').addEventListener('click', e => {
    const b = e.target.closest('[data-days]'); if (!b) return;
    range = Number(b.dataset.days);
    $$('#ranges button').forEach(x=>x.classList.toggle('is-active',x===b));
    renderAll(); toast(`Showing last ${range} days`);
  });

  /* CSV export */
  $('#exportCsv').addEventListener('click', () => {
    const rows = [['Date','Orders','Revenue','Average Order'], ...period().map(d=>[d.date,d.orders,d.revenue.toFixed(2),d.aov.toFixed(2)])];
    const csv = rows.map(r=>r.join(',')).join('\r\n');
    const blob = new Blob([csv], {type:'text/csv;charset=utf-8'});
    const a = document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=`sable-ember-analytics-${range}d.csv`; a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000); toast('CSV exported (' + range + ' days)');
  });

  function renderAll() { renderKpis(); renderChart(); renderCategories(); renderProducts(); renderHours(); renderDaily(); }
  renderAll();
})();
