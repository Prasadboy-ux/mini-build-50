/* Atelier Pour — Events & Workshop Booking · vanilla JS + localStorage */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const KEY = 'mb50-atelier-bookings';
  const img = n => '../../assets/images/' + n + '.jpg';
  const CATS = ['All','Brewing','Barista','Tasting','Bakery'];
  const SEED = [
    { id:'EV-01', title:'The Pour-Over Masterclass', cat:'Brewing', date:'Sat, 12 Dec 2026', time:'10:00 – 12:30', instructor:'Clara Vance', level:'All levels', price:48, capacity:10, seats:7, image:'pour-over', desc:'Dial in ratio, grind and pour geometry across three single origins. You will brew four cups and take home a recipe card.', included:'Includes beans, filter papers and a tasting flight.' },
    { id:'EV-02', title:'Latte Art Lab', cat:'Barista', date:'Sun, 13 Dec 2026', time:'14:00 – 16:00', instructor:'Mateo Ruiz', level:'Intermediate', price:55, capacity:8, seats:3, image:'latte-art', desc:'From microfoam texture to rosettas and tulips, with one-on-one feedback at a dedicated espresso station.', included:'Includes espresso practice, milk and a takeaway flat white.' },
    { id:'EV-03', title:'Origin Cupping & Tasting', cat:'Tasting', date:'Thu, 17 Dec 2026', time:'18:30 – 20:00', instructor:'Nadia Osei', level:'All levels', price:38, capacity:14, seats:11, image:'workshop', desc:'A guided sensory flight of five washed and natural lots, exploring acidity, body and finish using the SCA cupping protocol.', included:'Includes tasting notes booklet and 10% off any retail bag.' },
    { id:'EV-04', title:'Espresso Calibration', cat:'Barista', date:'Sat, 19 Dec 2026', time:'09:30 – 11:30', instructor:'Mateo Ruiz', level:'Advanced', price:62, capacity:6, seats:2, image:'espresso-bar', desc:'Pressure profiling, dose and yield experiments on a dual-boiler machine for home baristas chasing repeatable shots.', included:'Includes 50g of house espresso beans to practise at home.' },
    { id:'EV-05', title:'Bread & Butter Morning', cat:'Bakery', date:'Sun, 20 Dec 2026', time:'08:30 – 11:00', instructor:'Elena Marsh', level:'All levels', price:52, capacity:12, seats:9, image:'pastry', desc:'Shape and bake your own cultured butter croissants from our 72-hour dough, then breakfast together in the café.', included:'Includes dough, baking apron loan and coffee.' },
    { id:'EV-06', title:'Cold Brew Studio', cat:'Brewing', date:'Fri, 25 Dec 2026', time:'16:00 – 17:30', instructor:'Clara Vance', level:'All levels', price:42, capacity:10, seats:10, image:'iced-latte', desc:'Build cold brews, flash-brewed concentrates and seasonal syrups, then bottle your own creation to take home.', included:'Includes takeaway bottle and recipe cards.' },
    { id:'EV-07', title:'Winter Blend Roasting', cat:'Tasting', date:'Sat, 26 Dec 2026', time:'13:00 – 15:30', instructor:'Clara Vance', level:'All levels', price:75, capacity:8, seats:0, image:'coffee-roast', desc:'Roast a small batch on our sample roaster, log the curve and cup the result alongside our production profile.', included:'Includes 250g of your own roasted batch.' }
  ];
  let events = SEED.map(e => ({...e})), bookings = load(), category = 'All', active = null;
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ events:events.map(e=>({id:e.id,seats:e.seats})), bookings })); } catch {} }
  function restore() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY));
      if (!raw) return;
      if (Array.isArray(raw.events)) raw.events.forEach(x => { const e = events.find(y=>y.id===x.id); if (e) e.seats = x.seats; });
      if (Array.isArray(raw.bookings)) bookings = raw.bookings;
    } catch {}
  }
  restore();
  let toastTimer;
  const toast = msg => { const el=$('#toast'); el.textContent=msg; el.classList.add('is-show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('is-show'),2600); };

  function renderFilters() { $('#eventFilters').innerHTML = CATS.map(c => `<button type="button" class="filter ${c===category?'is-active':''}" data-cat="${c}">${c}</button>`).join(''); }
  function renderEvents() {
    const items = events.filter(e => category==='All' || e.cat===category);
    $('#eventsGrid').innerHTML = items.map(e => {
      const cls = e.seats === 0 ? 'is-full' : e.seats <= 3 ? 'is-low' : '';
      const label = e.seats === 0 ? 'Sold out' : `${e.seats} of ${e.capacity} seats left`;
      return `<article class="event" data-reveal>
        <div class="event__media"><img src="${img(e.image)}" alt="${e.title}" loading="lazy"><span class="event__cat">${e.cat}</span><span class="event__seats ${cls}">${label}</span></div>
        <div class="event__body"><p class="event__date">${e.date} · ${e.time}</p><h3>${e.title}</h3><p class="event__desc">${e.desc}</p>
          <div class="event__meta"><span>✦ ${e.instructor}</span><span>◷ ${e.level}</span></div>
          <div class="event__foot"><span class="event__price">$${e.price}</span><button class="event__btn" data-open="${e.id}" ${e.seats===0?'disabled':''}>${e.seats===0?'Sold out':'View & Book'}</button></div>
        </div></article>`;
    }).join('');
    reveal();
  }
  $('#eventFilters').addEventListener('click', e => { const b=e.target.closest('[data-cat]'); if(!b) return; category=b.dataset.cat; renderFilters(); renderEvents(); });

  /* Modal */
  const open = id => $('#'+id).hidden = false;
  const close = id => $('#'+id).hidden = true;
  $('#eventModalClose').addEventListener('click', () => close('eventModal'));
  $('#confirmClose').addEventListener('click', () => close('confirmModal'));
  $('#confirmDone').addEventListener('click', () => close('confirmModal'));
  $$('.overlay').forEach(o => o.addEventListener('click', e => { if(e.target===o) o.hidden=true; }));

  function openEvent(id) {
    const e = events.find(x=>x.id===id); if (!e || e.seats<=0) return;
    active = e;
    $('#eventImg').src = img(e.image); $('#eventImg').alt = e.title;
    $('#eventCat').textContent = e.cat; $('#eventModalTitle').textContent = e.title;
    $('#eventDesc').textContent = e.desc;
    $('#eventSpecs').innerHTML = `<div><dt>Date</dt><dd>${e.date}</dd></div><div><dt>Time</dt><dd>${e.time}</dd></div><div><dt>Instructor</dt><dd>${e.instructor}</dd></div><div><dt>Level</dt><dd>${e.level}</dd></div><div><dt>Price</dt><dd>$${e.price} / seat</dd></div><div><dt>Seats left</dt><dd>${e.seats}</dd></div>`;
    $('#eventIncluded').textContent = e.included;
    const max = Math.min(4, e.seats);
    $('#rSeats').innerHTML = Array.from({length:max}, (_,i)=>`<option value="${i+1}">${i+1} seat${i?'s':''}</option>`).join('');
    $('#rName').value=''; $('#rEmail').value=''; $('#rNotes').value='';
    ['rName','rEmail'].forEach(x=>{ $('#'+x+'Err').textContent=''; $('#'+x).closest('.field').classList.remove('is-invalid'); });
    $('#registerMsg').textContent=''; updateRegisterPrice(); open('eventModal');
  }
  const updateRegisterPrice = () => $('#registerTotal').textContent = '$' + (active.price * Number($('#rSeats').value));
  $('#rSeats').addEventListener('change', updateRegisterPrice);
  $('#eventsGrid').addEventListener('click', e => { const b=e.target.closest('[data-open]'); if(b) openEvent(b.dataset.open); });

  ['rName','rEmail'].forEach(id => $('#'+id).addEventListener('input', () => { $('#'+id+'Err').textContent=''; $('#'+id).closest('.field').classList.remove('is-invalid'); }));
  $('#registerForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#rName').value.trim(), email = $('#rEmail').value.trim(), seats = Number($('#rSeats').value);
    let ok = true;
    const setErr = (id, msg) => { $('#'+id+'Err').textContent=msg; $('#'+id).closest('.field').classList.toggle('is-invalid',!!msg); };
    if (name.length < 2) { setErr('rName','Please enter your name.'); ok=false; } else setErr('rName','');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setErr('rEmail','Enter a valid email address.'); ok=false; } else setErr('rEmail','');
    if (seats > active.seats) { $('#registerMsg').textContent='Not enough seats remaining.'; ok=false; }
    if (!ok) { if (seats <= active.seats) $('#registerMsg').textContent=''; return; }
    active.seats -= seats;
    const b = { code:'AP-'+Math.floor(100000+Math.random()*900000), eventId:active.id, title:active.title, date:active.date, time:active.time, name, email, seats, notes:$('#rNotes').value.trim(), total:active.price*seats };
    bookings.unshift(b); save(); renderEvents(); renderTickets(); close('eventModal');
    $('#confirmBody').innerHTML = `<strong>${b.title}</strong><br>${b.date} · ${b.time}<br>${seats} seat${seats>1?'s':''} for ${name} · $${b.total}<br><small>Confirmation ${b.code} · Simulated booking.</small>`;
    open('confirmModal'); toast(`${seats} seat${seats>1?'s':''} reserved`);
  });

  function renderTickets() {
    $('#resetDemo').hidden = bookings.length === 0;
    $('#ticketsList').innerHTML = bookings.length ? bookings.map(b => `<article class="ticket"><div><h3>${b.title}</h3><small>${b.date} · ${b.time} · ${b.seats} seat${b.seats>1?'s':''} · ${b.name}</small></div>
      <div class="ticket__actions"><span class="ticket__code">${b.code}</span><button class="cancel-ticket" data-cancel="${b.code}">Cancel booking</button></div></article>`).join('') : '<p class="empty-tickets">No tickets yet. Choose a workshop above to reserve a seat.</p>';
  }
  $('#ticketsList').addEventListener('click', e => {
    const b = e.target.closest('[data-cancel]'); if (!b) return;
    const idx = bookings.findIndex(x=>x.code===b.dataset.cancel); if (idx<0) return;
    const t = bookings[idx], ev = events.find(x=>x.id===t.eventId);
    if (ev) ev.seats = Math.min(ev.capacity, ev.seats + t.seats);
    bookings.splice(idx,1); save(); renderEvents(); renderTickets(); toast('Booking cancelled · seats released');
  });
  $('#resetDemo').addEventListener('click', () => {
    events = SEED.map(e=>({...e})); bookings = []; save(); renderEvents(); renderTickets(); toast('Workshop seats restored');
  });

  /* Reveal */
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let io;
  if (!reduce && 'IntersectionObserver' in window) io = new IntersectionObserver(es=>es.forEach(en=>{if(en.isIntersecting){en.target.classList.add('is-revealed');io.unobserve(en.target);}}),{threshold:.08});
  function reveal() {
    $$('[data-reveal]', $('#eventsGrid')).forEach(el => {
      if (reduce || !io) el.classList.add('is-revealed'); else io.observe(el);
    });
  }
  renderFilters(); renderEvents(); renderTickets();
})();
