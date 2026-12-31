/* Kin & Kettle — server-backed loyalty dashboard and counter console */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
  const icon = (id, cls = 'icon') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${id}"></use></svg>`;
  const dateText = (iso) => iso ? iso.slice(0, 16).replace('T', ' ') : '';
  const STAMP_COUNT = 10;

  const state = {
    csrf: '',
    user: null,
    member: null,
    rewards: [],
    tiers: [],
    adminTab: 'earn',
    editingReward: null,
    console: { members: [], vouchers: [], rewards: [] },
    authMode: 'login',
  };

  let toastTimer;
  function toast(message, isError = false) {
    const el = $('#liveToast');
    el.textContent = message;
    el.style.borderLeftColor = isError ? '#E9B49F' : '#B95C42';
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 4200);
  }

  function setStatus(el, message, kind = '') {
    el.textContent = message || '';
    el.className = (el.id === 'consoleStatus' ? 'console-status' : 'form-status') + (kind ? ` is-${kind}` : '');
  }

  function showFieldErrors(form, fields = {}) {
    $$('[aria-invalid]', form).forEach((input) => input.removeAttribute('aria-invalid'));
    $$('.field-error', form).forEach((n) => n.remove());
    Object.entries(fields).forEach(([name, msg]) => {
      const input = form.elements[name];
      if (!input) return;
      input.setAttribute('aria-invalid', 'true');
      const hint = document.createElement('span');
      hint.className = 'field-error';
      hint.textContent = msg;
      input.insertAdjacentElement('afterend', hint);
    });
  }

  function formPayload(form) {
    const data = {};
    for (const el of form.elements) {
      if (!el.name || el.disabled) continue;
      if (el.type === 'checkbox') data[el.name] = el.checked;
      else if (el.type === 'number') data[el.name] = el.value === '' ? null : Number(el.value);
      else data[el.name] = el.value;
    }
    return data;
  }

  async function api(path, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const headers = { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}) };
    if (state.csrf && !['GET', 'HEAD'].includes(method)) headers['X-CSRFToken'] = state.csrf;
    const res = await fetch(path, { credentials: 'same-origin', ...options, headers });
    let data = {};
    try { data = await res.json(); } catch { /* non-JSON response */ }
    if (data.csrf_token) state.csrf = data.csrf_token;
    if (!res.ok) {
      const err = new Error(data.message || `Request failed (${res.status})`);
      err.status = res.status;
      err.fields = data.fields || {};
      throw err;
    }
    return data;
  }

  const isStaff = () => state.user && (state.user.role === 'admin' || state.user.role === 'staff');
  const isAdmin = () => state.user && state.user.role === 'admin';

  function statePanel(message, retryId) {
    return `<div class="state-panel" role="status">${icon('cup')}<span>${esc(message)}</span>` +
      (retryId ? `<button class="btn btn-small btn-outline-light" type="button" id="${retryId}">Retry</button>` : '') +
      '</div>';
  }

  // ---- Header & session ----
  function syncHeader() {
    const signedIn = !!state.user;
    $('#headUser').hidden = !signedIn;
    $('#headUser').textContent = signedIn ? `${state.user.name} · ${state.user.role}` : '';
    $('#authTrigger').hidden = signedIn;
    $('#logoutBtn').hidden = !signedIn;
    $('#navWallet').hidden = !signedIn;
    $('#navLedger').hidden = !signedIn;
    $('#navConsole').hidden = !isStaff();
    $('#console').hidden = !isStaff();
    $('#tabRewards').hidden = !isAdmin();
    if (state.user && state.user.role === 'customer') {
      $('#heroAuthBtn').textContent = 'View my card';
    } else if (isStaff()) {
      $('#heroAuthBtn').textContent = 'Open counter console';
    } else {
      $('#heroAuthBtn').textContent = 'Sign in to your card';
    }
  }

  async function refreshSession() {
    try {
      const data = await api('/api/auth/session');
      state.user = data.user;
      state.csrf = data.csrf_token || state.csrf;
    } catch {
      state.user = null;
    }
    syncHeader();
  }

  // ---- Member card & dashboard ----
  function stampStrip(count) {
    return Array.from({ length: STAMP_COUNT }, (_, i) => (
      `<span class="stamp ${i < count ? 'is-filled' : ''}">${icon('stamp')}</span>`
    )).join('');
  }

  function renderCard() {
    const account = state.member?.account;
    $('#cardTier').textContent = account ? account.tier : 'GUEST';
    $('#cardLabel').textContent = account ? 'NEIGHBOURHOOD MEMBER' : 'NEIGHBOURHOOD CARD';
    $('#cardName').textContent = account ? state.user.name : 'Your seat is waiting';
    $('#cardCode').textContent = account ? account.member_code : 'Sign in to see your member code';
    $('#cardPoints').textContent = account ? account.points_balance : '—';
    $('#cardStamps').textContent = `${account ? account.stamps : 0} / ${STAMP_COUNT}`;
    $('#cardFootNote').textContent = account ? '10TH CUP ON US' : 'MEMBER ACCESS';
    const strip = $('#cardStampStrip');
    strip.innerHTML = stampStrip(account ? account.stamps : 0);
    strip.setAttribute('aria-label', account
      ? `Coffee stamp card: ${account.stamps} of ${STAMP_COUNT} stamps collected`
      : 'Ten empty coffee stamp circles');
  }

  function renderBalance() {
    const host = $('#balanceGrid');
    if (!state.user) {
      $('#cardNote').textContent = 'Sign in to see your live points balance, tier progress and stamp card.';
      host.innerHTML = `<div class="panel">
        <p class="panel-label">MEMBER STANDING</p>
        <h3>Join the table in a minute.</h3>
        <p class="panel-sub">Your points, 10-stamp card and vouchers are kept in a real SQLite ledger — never lost in a browser tab.</p>
        <div class="form-actions" style="margin-top:16px"><button class="btn btn-clay" type="button" id="balanceSignIn">Sign in or join</button></div>
      </div>
      <div class="panel">
        <p class="panel-label">HOW IT WORKS</p>
        <h3>Sip, stamp, redeem.</h3>
        <p class="panel-sub">Counter staff credit your visits. Every 10 coffee stamps unlocks a house coffee; points buy pastries, breakfast and stoneware.</p>
      </div>`;
      $('#balanceSignIn')?.addEventListener('click', () => openAuth());
      return;
    }
    if (!state.member) { host.innerHTML = statePanel('Loading your balance…'); return; }
    const account = state.member.account;
    const progress = state.member.progress || { tier: account.tier, next_tier: null, points_to_next: 0, percent: 0 };
    const tiers = state.member.tiers || state.tiers || [];
    $('#cardNote').textContent = `Member ${account.member_code} · joined ${dateText(account.created_at)}`;
    const ladder = tiers.map((t) => `<li class="${t.name === account.tier ? 'is-current' : ''}">
      <span>${esc(t.name)}</span><span>${t.min_points} pts</span></li>`).join('');
    host.innerHTML = `<div class="panel">
        <p class="panel-label">AVAILABLE POINTS</p>
        <strong class="big-number">${account.points_balance}</strong>
        <p class="panel-sub">Current standing: <strong>${esc(account.tier)}</strong> · ${account.stamps} of ${STAMP_COUNT} coffee stamps collected.</p>
        <div class="progress">
          <div class="progress-head"><span>${progress.next_tier ? `Next: ${esc(progress.next_tier)}` : 'Top tier reached'}</span><span>${progress.next_tier ? `${progress.points_to_next} pts to go` : '100%'}</span></div>
          <div class="progress-track" role="progressbar" aria-valuenow="${progress.percent}" aria-valuemin="0" aria-valuemax="100" aria-label="Progress to next tier"><div class="progress-fill" style="width:${progress.percent}%"></div></div>
        </div>
      </div>
      <div class="panel">
        <p class="panel-label">TIER LADDER</p>
        <ul class="tier-ladder">${ladder}</ul>
        <p class="panel-sub">Tiers are calculated automatically from your points balance: Neighbour, Regular (500), Regular+ (1,200) and House (2,500).</p>
      </div>`;
  }

  function renderRewards() {
    const host = $('#rewardGrid');
    $('#rewardsNote').textContent = state.user ? 'Redeem directly into your voucher wallet.' : 'Public preview — sign in as a member to redeem.';
    if (!state.rewards.length) {
      host.innerHTML = '<p class="empty-note">No active rewards on the shelf right now.</p>';
      return;
    }
    const account = state.member?.account;
    host.innerHTML = state.rewards.map((r) => {
      const canAfford = account && account.points_balance >= r.points_cost && account.stamps >= r.stamps_cost;
      const costs = [];
      if (r.points_cost) costs.push(`<span class="cost-chip">${r.points_cost} pts</span>`);
      if (r.stamps_cost) costs.push(`<span class="cost-chip">${r.stamps_cost} stamps</span>`);
      let hint = '';
      if (!state.user) hint = 'Sign in to redeem this reward.';
      else if (!canAfford) hint = 'Not enough points or stamps yet.';
      return `<article class="reward-card ${canAfford ? '' : 'is-unaffordable'}">
        <div class="reward-top"><h3>${esc(r.name)}</h3>${icon('cup')}</div>
        <p class="reward-desc">${esc(r.description)}</p>
        <div class="cost-row">${costs.join('')}</div>
        <div class="reward-foot">
          <button class="btn btn-clay full" type="button" data-redeem="${r.id}" ${canAfford ? '' : 'disabled'}>Redeem reward</button>
          ${hint ? `<p class="reward-hint">${hint}</p>` : ''}
        </div>
      </article>`;
    }).join('');
    $$('[data-redeem]', host).forEach((btn) => btn.addEventListener('click', () => redeemReward(Number(btn.dataset.redeem), btn)));
  }

  async function redeemReward(id, btn) {
    btn.disabled = true;
    btn.textContent = 'Issuing…';
    try {
      const data = await api(`/api/rewards/${id}/redeem`, { method: 'POST', body: '{}' });
      toast(`Voucher ${data.voucher.code} added to your wallet.`);
      await Promise.all([loadMember(), loadRewards(), isStaff() ? loadConsole() : Promise.resolve()]);
    } catch (err) {
      toast(err.message, true);
      btn.disabled = false;
      btn.textContent = 'Redeem reward';
    }
  }

  function renderWallet() {
    $('#wallet').hidden = !state.user;
    if (!state.user || !state.member) return;
    const vouchers = state.member.vouchers || [];
    const active = vouchers.filter((v) => v.status === 'active');
    const used = vouchers.filter((v) => v.status !== 'active');
    $('#walletGrid').innerHTML = active.length ? active.map((v) => `
      <article class="voucher">
        <div class="voucher-head"><span>${icon('ticket')} <strong>${esc(v.reward_name)}</strong></span><span class="status-tag">Active</span></div>
        <p class="voucher-meta">Issued ${dateText(v.issued_at)} · Show this code once at the counter</p>
        <p class="voucher-code">${esc(v.code)}</p>
      </article>`).join('') : '<p class="empty-note">No active vouchers yet. Redeem a reward to receive a code.</p>';
    $('#usedWrap').hidden = used.length === 0;
    $('#usedList').innerHTML = used.map((v) => `
      <div class="used-row"><span><strong>${esc(v.reward_name)}</strong> · <span class="mono">${esc(v.code)}</span></span>
      <span>${esc(v.status)} ${v.redeemed_at ? '· ' + dateText(v.redeemed_at) : ''}</span></div>`).join('');
  }

  function renderLedger() {
    $('#ledger').hidden = !state.user;
    if (!state.user || !state.member) return;
    const entries = state.member.ledger || [];
    $('#ledgerCount').textContent = `${entries.length} recorded ${entries.length === 1 ? 'entry' : 'entries'}`;
    $('#ledgerBody').innerHTML = entries.length ? entries.map((e) => `
      <tr>
        <td>${esc(dateText(e.created_at))}</td>
        <td>${esc(e.reason)}</td>
        <td>${esc(e.kind)}</td>
        <td class="${e.delta >= 0 ? 'delta-pos' : 'delta-neg'}">${e.delta >= 0 ? '+' : ''}${e.delta}</td>
        <td class="mono">${e.balance_after}</td>
      </tr>`).join('') : '<tr><td colspan="5">No ledger entries yet. Visit the counter to earn your first points.</td></tr>';
  }

  async function loadMember() {
    if (!state.user) {
      state.member = null;
      renderCard(); renderBalance(); renderRewards(); renderWallet(); renderLedger();
      return;
    }
    try {
      state.member = await api('/api/loyalty/me');
    } catch (err) {
      state.member = null;
      $('#balanceGrid').innerHTML = statePanel(err.message, 'retryMember');
      $('#retryMember')?.addEventListener('click', loadMember);
      toast(err.message, true);
      return;
    }
    renderCard(); renderBalance(); renderRewards(); renderWallet(); renderLedger();
  }

  async function loadRewards() {
    try {
      const data = await api('/api/rewards');
      state.rewards = data.rewards || [];
      state.tiers = data.tiers || [];
      renderRewards();
    } catch (err) {
      $('#rewardGrid').innerHTML = statePanel(err.message, 'retryRewards');
      $('#retryRewards')?.addEventListener('click', loadRewards);
    }
  }

  // ---- Counter console ----
  function setConsoleTab(tab) {
    state.adminTab = tab;
    state.editingReward = null;
    $$('[data-console-tab]').forEach((t) => {
      const active = t.dataset.consoleTab === tab;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    });
    renderConsole();
  }
  $$('[data-console-tab]').forEach((t) => t.addEventListener('click', () => setConsoleTab(t.dataset.consoleTab)));

  async function loadConsole() {
    if (!isStaff()) {
      $('#console').hidden = true;
      return;
    }
    $('#console').hidden = false;
    try {
      const jobs = [api('/api/admin/members'), api('/api/admin/vouchers')];
      if (isAdmin()) jobs.push(api('/api/admin/rewards'));
      const [members, vouchers, rewards] = await Promise.all(jobs);
      state.console = { members: members.members || [], vouchers: vouchers.vouchers || [], rewards: rewards?.rewards || [] };
      renderConsole();
    } catch (err) {
      setStatus($('#consoleStatus'), err.message, 'error');
      $('#consoleBody').innerHTML = statePanel(err.message, 'retryConsole');
      $('#retryConsole')?.addEventListener('click', loadConsole);
    }
  }

  function renderConsole() {
    const host = $('#consoleBody');
    if (!isStaff()) { host.innerHTML = ''; return; }
    const tab = state.adminTab;
    if (tab === 'rewards' && !isAdmin()) setConsoleTab('earn');

    if (tab === 'earn') {
      const options = state.console.members.map((m) => (
        `<option value="${m.user.id}">${esc(m.user.name)} · ${esc(m.user.email)} (${m.account.points_balance} pts)</option>`
      )).join('');
      host.innerHTML = `<div class="console-grid">
        <div><h3>Credit a member</h3>
          <form id="earnForm" class="stack-form" novalidate>
            <label class="field">Member <select name="user_id" required>${options}</select></label>
            <div class="form-row two">
              <label class="field">Points <input name="points" type="number" min="0" max="100000" value="0"></label>
              <label class="field">Coffee stamps <input name="stamps" type="number" min="0" max="10" value="0"></label>
            </div>
            <label class="field">Reason <input name="reason" type="text" required minlength="3" maxlength="255" placeholder="Saturday morning order"></label>
            <div class="form-actions"><button class="btn btn-clay" type="submit">Add to ledger</button></div>
          </form>
        </div>
        <div><h3>Ledger rules</h3>
          <p class="panel-sub">Credits write a dated entry with the resulting balance. Ten stamps is the maximum on a card; redeem a full card before adding more. Tiers update from points automatically.</p>
        </div>
      </div>`;
      $('#earnForm').addEventListener('submit', saveEarn);
      return;
    }

    if (tab === 'members') {
      const exportBar = '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px"><h3 style="margin:0">Members &amp; recent ledger</h3><a class="btn btn-ghost" href="/api/admin/members/export.csv">Export Members CSV ↗</a></div>';
      host.innerHTML = state.console.members.length ? `${exportBar}<div class="console-list">${
        state.console.members.map((m) => {
          const recent = (m.recent_entries || []).slice(0, 3).map((e) => (
            `<span>${esc(dateText(e.created_at))} · ${esc(e.reason)} (${e.delta >= 0 ? '+' : ''}${e.delta} ${esc(e.kind)})</span>`
          )).join('<br>');
          return `<article class="console-row">
            <div><h4>${esc(m.user.name)} <span class="status-tag">${esc(m.tier)}</span></h4>
              <p>${esc(m.user.email)} · <span class="mono">${esc(m.account.member_code)}</span></p>
              <p>${m.account.points_balance} pts · ${m.account.stamps}/10 stamps · ${m.voucher_count} vouchers</p>
              ${recent ? `<p class="cell-sub">${recent}</p>` : ''}
            </div>
          </article>`;
        }).join('')}</div>` : '<p class="empty-note">No members yet.</p>';
      return;
    }

    if (tab === 'vouchers') {
      const active = state.console.vouchers.filter((v) => v.status === 'active');
      const used = state.console.vouchers.filter((v) => v.status !== 'active');
      host.innerHTML = `<h3>Redemption desk</h3>
        ${active.length ? `<div class="console-list">${active.map((v) => `
          <article class="console-row">
            <div><h4>${esc(v.reward_name)}</h4>
              <p class="mono">${esc(v.code)}</p>
              <p>${esc(v.member_name)} · ${esc(v.member_email)} · issued ${dateText(v.issued_at)}</p>
            </div>
            <div class="row-actions"><button class="btn btn-clay btn-small" type="button" data-use-code="${esc(v.code)}">Mark used</button></div>
          </article>`).join('')}</div>` : '<p class="empty-note">No active vouchers to redeem.</p>'}
        ${used.length ? `<h3 class="subhead" style="margin-top:22px">Recently used</h3><div class="used-list">${
          used.slice(0, 8).map((v) => `<div class="used-row"><span><strong>${esc(v.reward_name)}</strong> · <span class="mono">${esc(v.code)}</span> · ${esc(v.member_name)}</span><span>${esc(v.status)} ${v.redeemed_at ? '· ' + dateText(v.redeemed_at) : ''}</span></div>`).join('')
        }</div>` : ''}`;
      $$('[data-use-code]', host).forEach((btn) => btn.addEventListener('click', () => useVoucher(btn.dataset.useCode)));
      return;
    }

    if (tab === 'rewards') {
      const e = state.editingReward || {};
      host.innerHTML = `<div class="console-grid">
        <div><h3>${state.editingReward ? 'Edit reward' : 'Add reward'}</h3>
          <form id="rewardForm" class="stack-form" novalidate>
            <label class="field">Name <input name="name" value="${esc(e.name || '')}" required minlength="2" maxlength="120"></label>
            <label class="field">Description <textarea name="description" rows="2" required minlength="5" maxlength="500">${esc(e.description || '')}</textarea></label>
            <div class="form-row two">
              <label class="field">Points cost <input name="points_cost" type="number" min="0" max="100000" value="${e.points_cost ?? 0}"></label>
              <label class="field">Stamps cost <input name="stamps_cost" type="number" min="0" max="10" value="${e.stamps_cost ?? 0}"></label>
            </div>
            <div class="form-row two">
              <label class="field">Sort order <input name="sort_order" type="number" min="0" max="999" value="${e.sort_order ?? 0}"></label>
              <label class="checkbox-field"><input type="checkbox" name="is_active" ${e.is_active !== false ? 'checked' : ''}> Active on the shelf</label>
            </div>
            <div class="form-actions">
              <button class="btn btn-clay" type="submit">${state.editingReward ? 'Save changes' : 'Create reward'}</button>
              ${state.editingReward ? '<button class="btn btn-ghost btn-small" type="button" id="cancelRewardEdit">Cancel</button>' : ''}
            </div>
          </form>
        </div>
        <div><h3>Catalogue</h3>
          ${state.console.rewards.length ? `<div class="console-list">${state.console.rewards.map((r) => `
            <article class="console-row">
              <div><h4>${esc(r.name)} <span class="status-tag ${r.is_active ? '' : 'is-used'}">${r.is_active ? 'Active' : 'Hidden'}</span></h4>
                <p>${esc(r.description)}</p>
                <p class="mono">${r.points_cost} pts · ${r.stamps_cost} stamps · order ${r.sort_order}</p>
              </div>
              <div class="row-actions"><button class="btn btn-ghost btn-small" type="button" data-edit-reward="${r.id}">Edit</button>
                <button class="btn btn-ghost btn-small" type="button" data-del-reward="${r.id}">Delete</button></div>
            </article>`).join('')}</div>` : '<p class="empty-note">No rewards configured yet.</p>'}
        </div>
      </div>`;
      $('#rewardForm').addEventListener('submit', saveReward);
      $('#cancelRewardEdit')?.addEventListener('click', () => { state.editingReward = null; renderConsole(); });
      $$('[data-edit-reward]', host).forEach((btn) => btn.addEventListener('click', () => {
        state.editingReward = state.console.rewards.find((r) => r.id === Number(btn.dataset.editReward));
        renderConsole();
        $('#rewardForm')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }));
      $$('[data-del-reward]', host).forEach((btn) => btn.addEventListener('click', () => deleteReward(Number(btn.dataset.delReward))));
    }
  }

  async function saveEarn(e) {
    e.preventDefault();
    const form = e.currentTarget;
    showFieldErrors(form);
    const payload = formPayload(form);
    const btn = $('button[type="submit"]', form);
    btn.disabled = true;
    try {
      const data = await api('/api/loyalty/earn', { method: 'POST', body: JSON.stringify(payload) });
      setStatus($('#consoleStatus'), data.message, 'success');
      toast(data.message);
      form.reset();
      await Promise.all([loadMember(), loadConsole(), loadRewards()]);
    } catch (err) {
      showFieldErrors(form, err.fields);
      setStatus($('#consoleStatus'), err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  }

  async function useVoucher(code) {
    try {
      const data = await api(`/api/vouchers/${encodeURIComponent(code)}/use`, { method: 'POST', body: '{}' });
      setStatus($('#consoleStatus'), data.message, 'success');
      toast(data.message);
      await Promise.all([loadConsole(), loadMember()]);
    } catch (err) {
      setStatus($('#consoleStatus'), err.message, 'error');
      toast(err.message, true);
    }
  }

  async function saveReward(e) {
    e.preventDefault();
    const form = e.currentTarget;
    showFieldErrors(form);
    const payload = formPayload(form);
    const id = state.editingReward?.id;
    try {
      await api(`/api/admin/rewards${id ? '/' + id : ''}`, {
        method: id ? 'PUT' : 'POST', body: JSON.stringify(payload),
      });
      setStatus($('#consoleStatus'), 'Reward saved to SQLite.', 'success');
      state.editingReward = null;
      await Promise.all([loadRewards(), loadConsole()]);
    } catch (err) {
      showFieldErrors(form, err.fields);
      setStatus($('#consoleStatus'), err.message, 'error');
    }
  }

  async function deleteReward(id) {
    if (!confirm('Delete this reward? Vouchers already issued for it will keep it visible.')) return;
    try {
      await api(`/api/admin/rewards/${id}`, { method: 'DELETE' });
      setStatus($('#consoleStatus'), 'Reward deleted.', 'success');
      if (state.editingReward?.id === id) state.editingReward = null;
      await Promise.all([loadRewards(), loadConsole()]);
    } catch (err) {
      setStatus($('#consoleStatus'), err.message, 'error');
      toast(err.message, true);
    }
  }

  // ---- Auth dialog ----
  const authDialog = $('#authDialog');
  function openAuth() {
    setAuthMode('login');
    if (!authDialog.open) authDialog.showModal();
  }
  $('#authTrigger').addEventListener('click', openAuth);
  $('#heroAuthBtn').addEventListener('click', () => {
    if (!state.user) openAuth();
    else document.querySelector(isStaff() ? '#console' : '#card')?.scrollIntoView({ behavior: 'smooth' });
  });

  function setAuthMode(mode) {
    state.authMode = mode;
    $$('[data-auth-tab]').forEach((tab) => {
      const active = tab.dataset.authTab === mode;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
    });
    $('#authNameField').hidden = mode !== 'register';
    $('#authSubmit').textContent = mode === 'register' ? 'Join the club' : 'Sign in';
    $('#authForm').elements.password.autocomplete = mode === 'register' ? 'new-password' : 'current-password';
    setStatus($('#authStatus'), '');
    showFieldErrors($('#authForm'));
  }
  $$('[data-auth-tab]').forEach((tab) => tab.addEventListener('click', () => setAuthMode(tab.dataset.authTab)));

  $('#authForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    showFieldErrors(form);
    setStatus($('#authStatus'), '');
    const payload = formPayload(form);
    const btn = $('#authSubmit');
    btn.disabled = true;
    try {
      const data = await api(`/api/auth/${state.authMode}`, { method: 'POST', body: JSON.stringify(payload) });
      state.user = data.user;
      state.csrf = data.csrf_token || state.csrf;
      form.reset();
      authDialog.close();
      syncHeader();
      await Promise.all([loadRewards(), loadMember(), isStaff() ? loadConsole() : Promise.resolve()]);
      toast(`Welcome, ${state.user.name}.`);
    } catch (err) {
      showFieldErrors(form, err.fields);
      setStatus($('#authStatus'), err.message, 'error');
      if (err.status === 429) form.elements.password.value = '';
    } finally {
      btn.disabled = false;
    }
  });

  $('#logoutBtn').addEventListener('click', async () => {
    try { await api('/api/auth/logout', { method: 'POST', body: '{}' }); } catch { /* local sign out */ }
    state.user = null;
    state.member = null;
    state.console = { members: [], vouchers: [], rewards: [] };
    state.editingReward = null;
    $('#consoleBody').innerHTML = '';
    syncHeader();
    renderCard(); renderBalance(); renderRewards(); renderWallet(); renderLedger();
    toast('Signed out.');
  });

  // ---- 3D tactile perspective tilt ----
  const memberCard = $('.member-card');
  if (memberCard && matchMedia('(hover: hover) and (pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    memberCard.addEventListener('pointermove', (e) => {
      const r = memberCard.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      memberCard.style.transform = `rotateY(${(x * 8).toFixed(2)}deg) rotateX(${(-y * 8).toFixed(2)}deg)`;
    });
    memberCard.addEventListener('pointerleave', () => {
      memberCard.style.transform = '';
    });
  }

  // ---- Boot ----
  (async () => {
    try { const csrf = await api('/api/csrf'); state.csrf = csrf.csrf_token; } catch { /* handled per request */ }
    await Promise.all([refreshSession(), loadRewards()]);
    await loadMember();
    if (isStaff()) await loadConsole();
  })();
})();
