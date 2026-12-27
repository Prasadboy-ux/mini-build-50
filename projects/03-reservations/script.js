/* The Marble Room — Reservation system · vanilla JS + localStorage */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const KEY = 'mb50-marble-bookings';
  const TIMES = ['08:00','09:00','10:30','12:00','13:30','15:00','16:30','18:00','19:00'];
  const TABLES = [
    { id:'T1', name:'Window 1', seats:2, zone:'Window', round:false },
    { id:'T2', name:'Window 2', seats:2, zone:'Window', round:false },
    { id:'T3', name:'Alcove', seats:2, zone:'Alcove', round:true },
    { id:'T4', name:'Marble 4', seats:4, zone:'Main Room', round:false },
    { id:'T5', name:'Corner 4', seats:4, zone:'Main Room', round:false },
    { id:'T6', name:'Round 4', seats:4, zone:'Main Room', round:true },
    { id:'T7', name:'Gallery 6', seats:6, zone:'Gallery', round:false },
    { id:'T8', name:'Chef Table', seats:6, zone:'Gallery', round:false },
    { id:'T9', name:'Window 3', seats:2, zone:'Window', round:false },
    { id:'T10', name:'Garden 4', seats:4, zone:'Garden', round:true },
    { id:'T11', name:'Garden 8', seats:8, zone:'Garden', round:false },
    { id:'T12', name:'Library 2', seats:2, zone:'Library', round:false }
  ];
  let bookings = load(), date = '', time = '', party = 2, tableId = '';

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(bookings)); } catch { /* ignore */ } }
  const iso = d => d.toISOString().slice(0, 10);
  const today = new Date(); today.setHours(0,0,0,0);
  const niceDate = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d).toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'}); };
  let toastTimer;
  const toast = msg => { const el = $('#toast'); el.textContent = msg; el.classList.add('is-show'); clearTimeout(toastTimer); toastTimer = setTimeout(()=>el.classList.remove('is-show'),2600); };

  /* Deterministic pseudo-availability from date + time + table */
  function isBusy(t) {
    if (bookings.some(b => b.status === 'confirmed' && b.date === date && b.time === time && b.tableId === t.id)) return true;
    const seed = (date.replaceAll('-','') + time.replace(':','') + t.id).split('').reduce((a,c)=>a + c.charCodeAt(0),0);
    return seed % 7 === 0;
  }

  /* Date chips */
  function renderDateChips() {
    const opts = [['Today',0],['Tomorrow',1],['+2 days',2],['+3 days',3],['+4 days',4]];
    $('#dateChips').innerHTML = opts.map(([label,offset]) => {
      const d = new Date(today); d.setDate(d.getDate() + offset);
      return `<button type="button" class="chip ${iso(d)===date?'is-active':''}" data-date="${iso(d)}">${label} · ${d.toLocaleDateString('en-US',{month:'short',day:'numeric'})}</button>`;
    }).join('');
  }
  $('#dateChips').addEventListener('click', e => { const b = e.target.closest('[data-date]'); if (!b) return; date = b.dataset.date; $('#bookDate').value = date; refresh(); });
  $('#bookDate').min = iso(today);
  $('#bookDate').value = iso(today);
  date = iso(today); time = TIMES[2];

  function renderSlots() {
    $('#timeSlots').innerHTML = TIMES.map(t => `<button type="button" class="slot ${t===time?'is-active':''}" data-time="${t}">${t}</button>`).join('');
  }
  $('#timeSlots').addEventListener('click', e => { const b = e.target.closest('[data-time]'); if (!b) return; time = b.dataset.time; if (tableId && isBusy(TABLES.find(t=>t.id===tableId))) tableId=''; refresh(); });

  function renderFloor() {
    $('#floorPlan').innerHTML = TABLES.map(t => {
      const tooSmall = t.seats < party;
      const busy = !tooSmall && isBusy(t);
      const sel = t.id === tableId;
      return `<button type="button" class="table ${t.round?'table--round':''} ${sel?'is-selected':''}" data-table="${t.id}" ${tooSmall||busy?'disabled':''} aria-label="${t.name}, seats ${t.seats}, ${t.zone}, ${tooSmall?'too small for party':busy?'unavailable':'available'}"><strong>${t.id}</strong><small>${t.seats} seats · ${t.zone}</small></button>`;
    }).join('');
  }
  $('#floorPlan').addEventListener('click', e => { const b = e.target.closest('[data-table]'); if (!b) return; tableId = b.dataset.table; refresh(); });

  function renderSummary() {
    const t = TABLES.find(x => x.id === tableId);
    $('#sumDate').textContent = date ? niceDate(date) : '—';
    $('#sumTime').textContent = time || '—';
    $('#sumGuests').textContent = party + (party === 1 ? ' guest' : ' guests');
    $('#sumTable').textContent = t ? `${t.id} · ${t.name}` : 'Not selected';
    $('#sumZone').textContent = t ? t.zone : '—';
  }
  function refresh(){ renderDateChips(); renderSlots(); renderFloor(); renderSummary(); }
  $('#bookDate').addEventListener('change', e => { if (!e.target.value) return; date = e.target.value; tableId=''; refresh(); });
  $('#partySize').addEventListener('change', e => { party = Number(e.target.value); tableId=''; refresh(); });

  /* Form validation & submit */
  const setErr = (id, msg) => { $('#'+id+'Err').textContent = msg; $('#'+id).closest('.field').classList.toggle('is-invalid', !!msg); };
  ['gName','gEmail','gPhone'].forEach(id => $('#'+id).addEventListener('input', () => setErr(id,'')));
  $('#bookingForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#gName').value.trim(), email = $('#gEmail').value.trim(), phone = $('#gPhone').value.trim();
    let ok = true;
    if (name.length < 2) { setErr('gName','Please enter your name.'); ok = false; } else setErr('gName','');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setErr('gEmail','Enter a valid email address.'); ok = false; } else setErr('gEmail','');
    if (phone.replace(/\D/g,'').length < 7) { setErr('gPhone','Enter a valid phone number.'); ok = false; } else setErr('gPhone','');
    if (!date || date < iso(today)) { $('#bookStatus').textContent = 'Choose a valid date.'; ok = false; }
    if (!tableId) { $('#bookStatus').textContent = 'Please select an available table.'; ok = false; }
    if (!ok) { if (date && tableId) $('#bookStatus').textContent=''; return; }
    $('#bookStatus').textContent = '';
    const b = {
      code: 'MR-' + Math.floor(100000 + Math.random()*900000),
      name, email, phone, date, time, party, tableId,
      table: TABLES.find(t=>t.id===tableId).name,
      zone: TABLES.find(t=>t.id===tableId).zone,
      occasion: $('#occasion').value, notes: $('#gNotes').value.trim(),
      status:'confirmed', created: new Date().toLocaleString()
    };
    bookings.unshift(b); save(); renderBookings();
    $('#ticketCode').textContent = b.code;
    $('#ticketDetails').innerHTML = [
      ['Guest',b.name],['Date',niceDate(b.date)],['Time',b.time],['Party',b.party+' guests'],
      ['Table',`${b.tableId} · ${b.table} (${b.zone})`],['Occasion',b.occasion]
    ].map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    $('#confirmOverlay').hidden = false;
    $('#bookingForm').reset(); party = 2; $('#partySize').value = '2'; tableId = '';
    refresh();
    toast('Reservation confirmed · ' + b.code);
  });
  const closeTicket = () => $('#confirmOverlay').hidden = true;
  $('#ticketClose').addEventListener('click', closeTicket);
  $('#ticketDone').addEventListener('click', closeTicket);
  $('#confirmOverlay').addEventListener('click', e => { if (e.target === $('#confirmOverlay')) closeTicket(); });

  /* Booking management */
  function renderBookings() {
    const list = $('#bookingList');
    $('#clearHistory').hidden = bookings.length === 0;
    if (!bookings.length) { list.innerHTML = '<p class="empty-manage">No reservations yet. Complete the form above to create your first simulated booking.</p>'; return; }
    list.innerHTML = bookings.map(b => `<article class="booking-card">
      <div><strong>${b.code} · ${b.name}</strong><p class="meta">${niceDate(b.date)} at ${b.time} · ${b.party} guests · Table ${b.tableId} (${b.zone})${b.occasion!=='None — just coffee'?' · '+b.occasion:''}</p></div>
      <div class="booking-card__actions"><span class="badge ${b.status==='cancelled'?'badge--cancelled':''}">${b.status}</span>${b.status==='confirmed' ? `<button class="cancel-btn" data-cancel="${b.code}">Cancel</button>` : ''}</div>
    </article>`).join('');
  }
  $('#bookingList').addEventListener('click', e => {
    const btn = e.target.closest('[data-cancel]'); if (!btn) return;
    const b = bookings.find(x => x.code === btn.dataset.cancel);
    if (b) { b.status = 'cancelled'; save(); renderBookings(); refresh(); toast('Reservation ' + b.code + ' cancelled'); }
  });
  $('#clearHistory').addEventListener('click', () => { bookings = []; save(); renderBookings(); refresh(); toast('Demo reservations cleared'); });

  /* Reveal */
  const reduces = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const els = $$('[data-reveal]');
  if (reduces || !('IntersectionObserver' in window)) els.forEach(el => el.classList.add('is-revealed'));
  else {
    const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('is-revealed'); io.unobserve(en.target); } }), { threshold:.1 });
    els.forEach(el => io.observe(el));
  }
  refresh(); renderBookings();
})();
