// app.js - Biblical Civilization front end
// Step 1: accounts.  Step 2: the river valley map.

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

let me = null;
let settlement = null;

// ---------- helpers ----------

async function api(path, options = {}) {
  const res = await fetch(path, {
    method: options.method || (options.body ? 'POST' : 'GET'),
    headers: options.body ? { 'Content-Type': 'application/json' } : {},
    body: options.body ? JSON.stringify(options.body) : undefined,
    credentials: 'same-origin',
  });
  let data = {};
  try { data = await res.json(); } catch (e) { /* empty */ }
  if (!res.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}

function say(text, kind = 'ok') {
  const box = $('#msg');
  box.textContent = text;
  box.className = `msg ${kind}`;
  clearTimeout(say.t);
  say.t = setTimeout(() => box.classList.add('hidden'), 6000);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function busy(form, on) {
  $$('button', form).forEach((b) => { b.disabled = on; });
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme === 'dark' ? 'dark' : 'ranch';
  try { localStorage.setItem('bc-theme', document.documentElement.dataset.theme); } catch (e) { /* ignore */ }
}

function show(view) {
  $$('.view').forEach((v) => v.classList.add('hidden'));
  $(`#view-${view}`).classList.remove('hidden');
  $$('.navbtn[data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
  if (view === 'family') loadChildren();
  if (view === 'settings') fillSettings();
}

function authForm(name) {
  ['login', 'signup', 'forgot', 'reset'].forEach((n) => $(`#form-${n}`).classList.toggle('hidden', n !== name));
  $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
  $('.tabs').classList.toggle('hidden', name === 'forgot' || name === 'reset');
}

// ---------- signed in / out ----------

function signedIn(user) {
  me = user;
  setTheme(user.theme);
  $('#nav').classList.remove('hidden');
  $('#nav-family').classList.toggle('hidden', user.accountType !== 'adult');
  $('#nav-admin').classList.toggle('hidden', !user.isAdmin);
  $$('.adult-only').forEach((el) => el.classList.toggle('hidden', user.accountType !== 'adult'));
  $('#welcome').textContent = `Welcome, ${user.displayName}. Genesis era.`;
  $('#home-code').textContent = user.friendCode;
  $('#home-bible').textContent = user.bibleVersion;
  show('home');
  loadSettlement();
}

function signedOut() {
  me = null;
  $('#nav').classList.add('hidden');
  show('auth');
  authForm('login');
}

// ---------- auth forms ----------

$$('.tab').forEach((t) => t.addEventListener('click', () => authForm(t.dataset.tab)));
$('#show-forgot').addEventListener('click', () => authForm('forgot'));
$('[data-back]').addEventListener('click', () => authForm('login'));

$('#form-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target; busy(f, true);
  try {
    const { user } = await api('/api/login', { body: formData(f) });
    f.reset();
    signedIn(user);
  } catch (err) { say(err.message, 'error'); }
  busy(f, false);
});

$('#form-signup').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const d = formData(f);
  if (d.over13 === 'no') {
    say('Players under 13 need a parent to make their account. Ask a parent to sign up and add you under Family.', 'error');
    return;
  }
  busy(f, true);
  try {
    const { user } = await api('/api/register', { body: { ...d, over13: d.over13 === 'yes' } });
    f.reset();
    signedIn(user);
    say('Welcome! Your account is ready.');
  } catch (err) { say(err.message, 'error'); }
  busy(f, false);
});

$('#form-forgot').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target; busy(f, true);
  try {
    const r = await api('/api/forgot', { body: formData(f) });
    f.reset();
    say(r.message);
    authForm('login');
  } catch (err) { say(err.message, 'error'); }
  busy(f, false);
});

$('#form-reset').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target; busy(f, true);
  const token = new URLSearchParams(location.search).get('reset');
  try {
    await api('/api/reset', { body: { token, password: formData(f).password } });
    f.reset();
    history.replaceState(null, '', '/');
    say('Password saved. Log in with your new password.');
    authForm('login');
  } catch (err) { say(err.message, 'error'); }
  busy(f, false);
});

$('#logout').addEventListener('click', async () => {
  try { await api('/api/logout', { method: 'POST' }); } catch (e) { /* ignore */ }
  signedOut();
});

$$('.navbtn[data-view]').forEach((b) => b.addEventListener('click', () => show(b.dataset.view)));

$('#copy-code').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(me.friendCode); say('Friend code copied.'); }
  catch (e) { say('Could not copy. Your code is ' + me.friendCode, 'error'); }
});

// ---------- settlement and map ----------

async function loadSettlement() {
  $('#map-loading').classList.remove('hidden');
  try {
    const { settlement: s } = await api('/api/settlement');
    settlement = s;
    $('#settle-name').textContent = s.name;
    $('#map-loading').classList.add('hidden');
    MapView.mount($('#map'), s.map, showTile);
  } catch (err) {
    $('#map-loading').textContent = 'Could not load your map. Refresh to try again.';
    say(err.message, 'error');
  }
}

function showTile(t) {
  const box = $('#tile-info');
  if (!t) {
    box.innerHTML = '<strong>Tap or click any spot on the map</strong><span class="muted">Drag to move around. Pinch, scroll, or use + and − to zoom.</span>';
    return;
  }
  const level = t.height ? ` · ${t.height === 2 ? 'High' : 'Raised'} ground` : '';
  box.innerHTML = `
    <strong>${esc(t.feature ? t.feature + ' on ' + t.terrain.toLowerCase() : t.terrain)}</strong>
    <span>${esc(t.featureNote || t.terrainNote)}</span>
    ${t.featureNote ? `<span class="muted">${esc(t.terrainNote)}</span>` : ''}
    <span class="muted">Spot ${t.x + 1}, ${t.y + 1}${level}</span>`;
}

$('#zoom-in').addEventListener('click', () => MapView.zoomIn());
$('#zoom-out').addEventListener('click', () => MapView.zoomOut());
$('#map-home').addEventListener('click', () => MapView.home());

$('#rename').addEventListener('click', async () => {
  if (!settlement) return;
  const name = prompt('Name your settlement:', settlement.name);
  if (!name || !name.trim()) return;
  try {
    const { settlement: s } = await api('/api/settlement/name', { body: { name } });
    settlement.name = s.name;
    $('#settle-name').textContent = s.name;
    say('Settlement renamed.');
  } catch (err) { say(err.message, 'error'); }
});

// ---------- settings ----------

function fillSettings() {
  const f = $('#form-settings');
  f.displayName.value = me.displayName;
  f.theme.value = me.theme;
  f.bibleVersion.value = me.bibleVersion;
  if (f.backupEmail) f.backupEmail.value = me.backupEmail || '';
  $('#code-out').classList.add('hidden');
}

$('#form-settings').theme.addEventListener('change', (e) => { setTheme(e.target.value); MapView.redraw(); });

$('#form-settings').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target; busy(f, true);
  try {
    const body = formData(f);
    if (me.accountType !== 'adult') delete body.backupEmail;
    const { user } = await api('/api/settings', { body });
    me = user;
    signedIn(user);
    show('settings');
    say('Settings saved.');
  } catch (err) { say(err.message, 'error'); }
  busy(f, false);
});

$('#form-password').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target; busy(f, true);
  try {
    await api('/api/password', { body: formData(f) });
    f.reset();
    say('Password changed.');
  } catch (err) { say(err.message, 'error'); }
  busy(f, false);
});

$('#make-code').addEventListener('click', async () => {
  try {
    const { code, minutes } = await api('/api/support-code', { method: 'POST' });
    const out = $('#code-out');
    out.textContent = code;
    out.classList.remove('hidden');
    say(`Read this code to support. It works once and expires in ${minutes} minutes.`);
  } catch (err) { say(err.message, 'error'); }
});

// ---------- family ----------

async function loadChildren() {
  const box = $('#children');
  box.innerHTML = '<p class="muted">Loading…</p>';
  try {
    const { children } = await api('/api/children');
    if (!children.length) { box.innerHTML = '<p class="muted">No child accounts yet.</p>'; return; }
    box.innerHTML = children.map((c) => `
      <div class="child" data-id="${c.id}">
        <div class="child-head">
          <div><strong>${esc(c.displayName)}</strong> <span class="muted">@${esc(c.username)}</span></div>
          <div class="muted">Friend code ${esc(c.friendCode)}</div>
        </div>
        <div class="child-actions">
          <button class="btn small" data-act="password">New password</button>
          <button class="btn small" data-act="code">Support code</button>
          <button class="btn small danger" data-act="delete">Remove</button>
        </div>
        <div class="bigcode hidden"></div>
      </div>`).join('');
  } catch (err) { box.innerHTML = ''; say(err.message, 'error'); }
}

$('#children').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const card = btn.closest('.child');
  const id = card.dataset.id;
  const name = card.querySelector('strong').textContent;
  try {
    if (btn.dataset.act === 'password') {
      const pw = prompt(`New password for ${name} (at least 6 characters):`);
      if (!pw) return;
      await api(`/api/children/${id}/password`, { body: { password: pw } });
      say(`Password changed for ${name}.`);
    } else if (btn.dataset.act === 'code') {
      const { code } = await api(`/api/children/${id}/support-code`, { method: 'POST' });
      const out = card.querySelector('.bigcode');
      out.textContent = code;
      out.classList.remove('hidden');
      say(`Support code for ${name}. It works once and expires in 30 minutes.`);
    } else if (btn.dataset.act === 'delete') {
      if (!confirm(`Remove ${name}'s account and everything they've built? This can't be undone.`)) return;
      await api(`/api/children/${id}`, { method: 'DELETE' });
      say(`${name}'s account was removed.`);
      loadChildren();
    }
  } catch (err) { say(err.message, 'error'); }
});

$('#form-child').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target; busy(f, true);
  try {
    const d = formData(f);
    await api('/api/children', { body: d });
    f.reset();
    say(`${d.displayName}'s account is ready. They log in with username "${d.username.toLowerCase()}".`);
    loadChildren();
  } catch (err) { say(err.message, 'error'); }
  busy(f, false);
});

// ---------- admin ----------

$('#form-admin').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target; busy(f, true);
  const out = $('#admin-out');
  try {
    const { account: a } = await api('/api/admin/open', { body: formData(f) });
    out.innerHTML = `
      <dl class="kv">
        <dt>Name</dt><dd>${esc(a.displayName)}</dd>
        <dt>Username</dt><dd>@${esc(a.username)}</dd>
        <dt>Type</dt><dd>${a.accountType === 'child' ? 'Child (parent: @' + esc(a.parent) + ')' : 'Adult'}</dd>
        <dt>Email</dt><dd>${esc(a.email || '—')}</dd>
        <dt>Backup email</dt><dd>${esc(a.backupEmail || '—')}</dd>
        <dt>Friend code</dt><dd>${esc(a.friendCode)}</dd>
        <dt>Children</dt><dd>${a.children.length ? a.children.map((c) => '@' + esc(c)).join(', ') : '—'}</dd>
        <dt>Created</dt><dd>${new Date(a.createdAt).toLocaleString()}</dd>
        <dt>Last login</dt><dd>${a.lastLogin ? new Date(a.lastLogin).toLocaleString() : '—'}</dd>
      </dl>
      <button class="btn" id="temp-pw" data-user="${esc(a.username)}" type="button">Set a temporary password</button>
      <div id="temp-out" class="bigcode hidden"></div>`;
    out.classList.remove('hidden');
    f.reset();
  } catch (err) { out.classList.add('hidden'); say(err.message, 'error'); }
  busy(f, false);
});

$('#admin-out').addEventListener('click', async (e) => {
  if (e.target.id !== 'temp-pw') return;
  if (!confirm('Replace this account\'s password with a temporary one?')) return;
  try {
    const { tempPassword } = await api('/api/admin/temp-password', { body: { username: e.target.dataset.user } });
    const t = $('#temp-out');
    t.textContent = tempPassword;
    t.classList.remove('hidden');
    say('Give this temporary password to the owner and ask them to change it in Settings.');
  } catch (err) { say(err.message, 'error'); }
});

// ---------- start ----------

(async function start() {
  try { setTheme(localStorage.getItem('bc-theme') || 'ranch'); } catch (e) { /* ignore */ }
  try {
    const h = await api('/healthz');
    $('#ver').textContent = 'v' + h.version;
  } catch (e) { /* ignore */ }

  if (new URLSearchParams(location.search).get('reset')) {
    show('auth');
    authForm('reset');
    return;
  }
  try {
    const { user } = await api('/api/me');
    if (user) signedIn(user); else signedOut();
  } catch (e) { signedOut(); }
})();
