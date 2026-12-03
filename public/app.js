// app.js - Biblical Civilization front end
// Step 1: accounts.  Step 2: the river valley map.
// Step 3: clock and seasons, gathering, buildings.
// Step 4: barley and wheat fields, sheep and goats.
// Step 5: households and families.
// Genesis story chapters: story cards, chapter tasks, offerings.
// Biblical Library: Scripture reader, people, places, timeline, daily life, challenges.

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
  say.t = setTimeout(() => box.classList.add('hidden'), kind === 'error' ? 7000 : 4000);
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
  if (typeof Sound !== 'undefined') Sound.stopSpeaking();
  $$('.view').forEach((v) => v.classList.add('hidden'));
  $(`#view-${view}`).classList.remove('hidden');
  $$('.navbtn[data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
  if (view === 'family') { loadChildren(); loadFamilyFriends(); }
  if (view === 'friends') { closeVisit(); loadFriends(); }
  if (view === 'settings') fillSettings();
  if (view === 'library') loadLibrary();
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
  Sound.set(user.prefs || {});
  $$('.child-only').forEach((el) => el.classList.toggle('hidden', user.accountType !== 'child'));
  show('home');
  loadSettlement();
  refreshBadges();
}

function signedOut() {
  me = null;
  clearInterval(tickTimer);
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

// ---------- settlement, map and game ----------

let rules = null;
let gameState = null;
let placingType = null;
let selectedTile = null;
let tickTimer = null;
let ticking = false;

const RES_ICON = { wood: '🌳', stone: '🧱', barley: '🌾', wheat: '🌾', milk: '🥛', wool: '🧶', water: '💧', firewood: '🔥', flour: '🍞', curds: '🧀', pitch: '🛢' };
const an = (word) => (/^[aeiou]/i.test(word) ? 'an ' : 'a ') + word;
const costText = (cost) => Object.entries(cost).map(([k, v]) => `${RES_ICON[k] || ''}${v}`).join(' ');
const canAfford = (cost) => Object.entries(cost).every(([k, v]) => (gameState.resources[k] || 0) >= v);

async function loadSettlement() {
  $('#map-loading').classList.remove('hidden');
  try {
    const { settlement: s, rules: r } = await api('/api/settlement');
    settlement = s;
    rules = r;
    $('#settle-name').textContent = s.name;
    $('#map-loading').classList.add('hidden');
    MapView.mount($('#map'), s.map, onTile);
    renderBuildBar();
    applyGame({ game: s.game });
    startTicking();
  } catch (err) {
    $('#map-loading').textContent = 'Could not load your map. Refresh to try again.';
    say(err.message, 'error');
  }
}

function startTicking() {
  clearInterval(tickTimer);
  tickTimer = setInterval(tick, 2500);
}

async function tick() {
  // Only while the game is on screen; a hidden or closed game is paused.
  if (ticking || !me || document.hidden || $('#view-home').classList.contains('hidden')) return;
  ticking = true;
  try { applyGame(await api('/api/game/tick', { method: 'POST' })); }
  catch (e) { /* try again next time */ }
  ticking = false;
}

// The sound for each thing the player does.
function actionSound(path, body) {
  if (path.endsWith('/build')) return 'hammer';
  if (path.endsWith('/field')) return body.work === 'sow' ? 'sow' : 'swish';
  if (path.endsWith('/offer')) return 'offer';
  if (path.endsWith('/shear')) return 'snip';
  if (path.endsWith('/gather') || path.endsWith('/remove')) return 'tap';
  return null;
}

async function act(path, body) {
  try {
    const r = await api(path, { body });
    const fx = actionSound(path, body || {});
    if (fx) Sound.play(fx);
    applyGame(r);
    return true;
  } catch (err) {
    Sound.play('error');
    say(err.message, 'error');
    // the server still sends back the latest state with errors; refresh it
    tick();
    return false;
  }
}

// Compare the game before and after an update, and play a sound for what changed.
const JOB_SOUND = { build: 'built', plow: 'swish', sow: 'sow', reap: 'harvest', shear: 'snip' };
function gameSounds(before, after) {
  if (!before || !after) return;
  const left = new Set(after.jobs.map((j) => j.id));
  const done = before.jobs.filter((j) => !left.has(j.id));
  const sounds = [];
  for (const j of done) {
    if (j.kind === 'gather') sounds.push(j.type === 'R' ? 'stone' : 'chop');
    else if (JOB_SOUND[j.kind]) sounds.push(JOB_SOUND[j.kind]);
  }
  const people = (g) => (g.households || []).reduce((n, h) => n + h.members.length, 0);
  if (people(after) > people(before)) sounds.push('birth');
  if (after.status && before.status && after.status.watch && before.status.watch && after.status.watch.lost > before.status.watch.lost) sounds.unshift('wolf');
  if (after.flock && before.flock) {
    if (after.flock.sheep > before.flock.sheep) sounds.push('sheep');
    else if (after.flock.goats > before.flock.goats) sounds.push('goat');
  }
  // at most two at once, a little apart
  [...new Set(sounds)].slice(0, 2).forEach((name, i) => setTimeout(() => Sound.play(name), i * 700));
}

function applyGame(r) {
  if (!r || !r.game) return;
  if (gameState && r.game.resetStamp && r.game.resetStamp !== gameState.resetStamp) { gameState = null; loadSettlement(); return; }
  gameSounds(gameState, r.game);
  gameState = r.game;
  MapView.setGame(gameState, r.features);
  renderHud();
  renderWork();
  renderLog();
  renderBuildBar();
  renderStory();
  renderCrew();
  renderFlock();
  renderPause();
  renderChallenge();
  renderScoreChip();
  renderArk();
  MapView.setPeople(peopleOnMap());
  if (selectedTile && !placingType) showTile(MapView.describe(selectedTile.x, selectedTile.y));
}

function renderHud() {
  const g = gameState, c = g.calendar;
  $('#hud-date').textContent = `Year ${c.year} · ${c.month}, day ${c.dayOfMonth}`;
  const se = $('#hud-season');
  se.textContent = c.season === 'mist' ? rules.climates.mist.label : c.season === 'rainy' ? 'Rainy season' : 'Dry season';
  se.className = `season ${c.season}`;
  // Morning mist before the Flood: one mist cycle per game day, matched to the speed.
  const mist = $('#mist');
  mist.classList.toggle('hidden', c.season !== 'mist');
  mist.classList.toggle('paused', !g.speed);
  const dur = g.speed ? `${rules.dayMs / g.speed / 1000}s` : '';
  if (dur && mist.style.animationDuration !== dur) mist.style.animationDuration = dur;
  const r = g.resources, f = g.flock || { sheep: 0, goats: 0 };
  const chip = (title, label, value, alert) => `<span class="res ${alert ? 'alert' : ''}" title="${title}">${label} <b>${value}</b></span>`;
  const st = g.status || {};
  $('#hud-res').innerHTML = [
    chip(st.hungry ? 'People (hungry!)' : 'People', st.hungry ? '⚠️👪' : '👪', st.people || 0, st.hungry),
    chip('Wood', '🌳', Math.floor(r.wood || 0)),
    chip('Stone', '🧱', Math.floor(r.stone || 0)),
    ...((g.flock && g.flock.cattle) ? [chip('Cattle', '🐄', g.flock.cattle)] : []),
    chip('Water (jars)', '💧', Math.floor(r.water || 0)),
    chip('Firewood', '🔥', Math.floor(r.firewood || 0)),
    chip('Flour', '🍞', Math.floor(r.flour || 0)),
    chip('Curds and butter', '🧀', Math.floor(r.curds || 0)),
    ...[['barleySheaves', 'Barley sheaves to thresh', '🌾 sheaves'], ['wheatSheaves', 'Wheat sheaves to thresh', '🌾 wheat sheaves'],
      ['fruit', 'Dried figs and raisins', '🍇'], ['skins', 'Skins', '🐏 skins'], ['leather', 'Leather', '🟫'], ['waterskins', 'Waterskins', '🎒'],
      ['harps', 'Harps', '🎵'], ['pipes', 'Pipes', '🎶'], ['ore', 'Copper ore', '⛰ ore'], ['metal', 'Bronze', '🔶'], ['pitch', 'Pitch', '🛢 pitch']]
      .filter(([k]) => (r[k] || 0) >= 1).map(([k, label, icon]) => chip(label, icon, Math.floor(r[k]))),
    chip('Barley', 'Barley', Math.floor(r.barley || 0)),
    chip('Wheat', 'Wheat', Math.floor(r.wheat || 0)),
    chip('Milk', '🥛', Math.floor(r.milk || 0)),
    chip('Wool', '🧶', Math.floor(r.wool || 0)),
    chip('Sheep', '🐑', f.sheep),
    chip('Goats', '🐐', f.goats),
    chip('Knowledge points', '📜', (g.learningSummary || {}).points || 0),
    chip('Days of food made ready at the camp', '🍲', g.status ? g.status.mealDays : 0),
    chip('People working / able to work', '👷', `${(g.crew || []).filter((w) => w.job).length}/${(g.crew || []).filter((w) => w.rate > 0).length}`),
  ].join('');
  renderFarm();
  renderPeople();
  $$('.spd').forEach((b) => b.classList.toggle('active', Number(b.dataset.speed) === g.speed));
}

function jobName(j) {
  if (j.kind === 'arkcare') { const t = (rules.arkTasks || {})[j.task]; return t ? `${t.name} ${t.icon}` : 'Caring for the animals'; }
  if (j.kind === 'plow') return 'Plowing a field';
  if (j.kind === 'sow') return `Sowing ${j.crop}`;
  if (j.kind === 'reap') return 'Reaping and threshing';
  if (j.kind === 'shear') return 'Shearing the sheep';
  if (j.kind === 'build') return j.part ? `Building the ${rules.buildings[j.type].name.toLowerCase()}: ${j.part}` : `Building ${an(rules.buildings[j.type].name.toLowerCase())}`;
  if (j.kind === 'make') return `Making ${an(rules.tools[j.tool].name.toLowerCase())}`;
  if (j.kind === 'keep') return 'Keeping the herd by day';
  if (j.kind === 'night') return 'Keeping watch by night';
  if (j.kind === 'mend') return 'Mending the pen walls';
  if (j.kind === 'craft') return `Making a ${(rules.crafts[j.craft] || { name: 'instrument' }).name.toLowerCase()}`;
  if (j.kind === 'ore') return 'Digging copper ore';
  if (j.kind === 'smelt') return 'Smelting bronze';
  if (j.kind === 'tend') return 'Tending the fruit trees and vines';
  if (j.kind === 'pick') return 'Picking the fruit';
  if (j.kind === 'camp') {
    const now = gameState && gameState.status && gameState.status.campChore;
    const doing = { water: 'fetching water', firewood: 'gathering firewood', grind: 'grinding grain', churn: 'making curds and butter', cook: 'cooking' }[now];
    return `Keeping the camp${doing ? ` · now ${doing}` : ' · watching the little ones'}`;
  }
  if (j.kind === 'chore') return (rules.chores[j.chore] || { name: 'A camp chore' }).name;
  return rules.gather[j.type].action;
}

function daysUntilMonth(monthIndex) {
  const c = gameState.calendar, per = rules.daysPerMonth;
  const now = c.monthIndex * per + (c.dayOfMonth - 1);
  return (monthIndex * per - now + per * 12) % (per * 12);
}

function sowingText() {
  const c = gameState.calendar;
  if (rules.sowMonths.includes(c.monthIndex)) {
    return rules.lateSowMonths.includes(c.monthIndex) ? 'Late sowing now (a smaller harvest)' : 'Sowing time now';
  }
  return `Sowing time begins in ${daysUntilMonth(rules.sowMonths[0])} days`;
}

// ---------- the Genesis story ----------

let modalOpen = null; // id of the story card being shown

// Story cards, cleaned for the player's Bible sources (v0.18).
function stageInfo(id) {
  const info = stageInfoRaw(id);
  if (!info || Sources.eth(mySources())) return info;
  const text = (info.text || []).map((t, i) => (info.textPlain && info.textPlain[i]) || Sources.text(t)).filter(Boolean);
  return { ...info, refs: Sources.refs(info.refs, mySources()), text };
}
const mySources = () => (me && me.sources) || 'all';
const srcText = (t) => Sources.text(t, mySources());
const srcRefs = (t) => Sources.refs(t, mySources());

function stageInfoRaw(id) {
  if (!id) return null;
  if (id.startsWith('life:')) {
    const left = Number(id.slice(5));
    return { id, title: 'A hard time', refs: `${left} lifeline${left === 1 ? '' : 's'} left`, text: [
      '“Go to the ant, thou sluggard; consider her ways, and be wise: which… provideth her meat in the summer, and gathereth her food in the harvest.” (Proverbs 6:6–8)',
      `Your family has come through a hard time, but it cost a lifeline. ${left === 1 ? 'Only one is left: if it is lost too, ' : 'If all are lost, '}${(gameState && gameState.difficulty) === 'hard' ? 'the game begins again at Genesis 1.' : 'this chapter begins again.'}`,
      'Keep food ready and stored, keep someone cooking at the camp, and keep the herds safe.'] };
  }
  if (id.startsWith('stars:')) {
    const sid = id.slice(6), st = (gameState.stars || {})[sid] || { n: 1 }, ch = (rules.stages || []).find((x) => x.id === sid);
    const qs = ((rules.chapterQs || {})[sid] || []).filter((q) => Sources.eth(mySources()) || !q.eth);
    return { id, title: `Chapter finished: ${'★'.repeat(st.n)}${'☆'.repeat(3 - st.n)}`, refs: ch ? ch.title : '', text: [
      '★ You finished the chapter.',
      sid === 'inark'
        ? (st.safe ? '★ Every story of the ark was well cared for.' : '☆ Some stories of the ark went too long without care, so this star was missed.')
        : st.safe ? '★ No hard times: no one went hungry for long and the flock was kept.' : '☆ A lifeline was lost in this chapter, so this star was missed. Play carefully next time.',
      st.learned ? `★ All ${qs.length} Bible questions from this chapter are answered.` : `☆ Answer all ${qs.length} Bible questions from this chapter in the Library (Challenges) to earn this star. You can still earn it later.`,
      'Stars add to your settlement score, which your friends can see.'] };
  }
  if (id.startsWith('ark:')) {
    const key = id.slice(4);
    const doves = {
      dove1: { title: 'The dove returns', refs: 'Genesis 8:8–9', text: ['“Also he sent forth a dove from him, to see if the waters were abated… But the dove found no rest for the sole of her foot, and she returned unto him into the ark.” (Genesis 8:8–9)', 'Wait seven days, then send her out again.'] },
      dove2: { title: 'An olive leaf', refs: 'Genesis 8:10–11', text: ['“And the dove came in to him in the evening; and, lo, in her mouth was an olive leaf pluckt off: so Noah knew that the waters were abated from off the earth.” (Genesis 8:11)', 'Wait seven days more.'] },
      dove3: { title: 'The dove does not return', refs: 'Genesis 8:12', text: ['“And he stayed yet other seven days; and sent forth the dove; which returned not again unto him any more.” (Genesis 8:12)'] },
    };
    const m = doves[key] || (rules.arkMilestones || []).find((x) => x.id === key);
    return m ? { id, title: m.title, refs: m.refs, text: m.text } : null;
  }
  if (id.startsWith('journal:')) {
    const w = (gameState.crew || []).find((x) => x.id === id.slice(8));
    if (!w) return null;
    const lines = (w.journal || []).map((j) => `Year ${j.year}: ${j.text}`);
    return { id, title: `📖 ${w.name}: family journal`, refs: w.auto ? `On their own${w.autoSince !== undefined ? ` since year ${w.autoSince}` : ''}` : 'Family journal',
      text: lines.length ? lines : ['Nothing written yet. The journal fills in as the years go by.'] };
  }
  if (id.startsWith('passed:')) {
    const name = id.slice(7), r = [...(gameState.remembered || [])].reverse().find((x) => x.name === name) || { note: '' };
    const taken = r.how === 'taken';
    return { id, title: taken ? `God took ${name}` : `${name} has died`, refs: r.ref || 'Genesis 5',
      text: [r.note, taken ? 'He is now among the Remembered.' : `${name} is now among the Remembered on the People page.`].filter(Boolean) };
  }
  if (id.startsWith('badge:')) {
    const b = (rules.badges || []).find((x) => x.id === id.slice(6)) || { icon: '🏅', title: 'Badge', how: '' };
    return { id, title: `${b.icon} New badge: ${b.title}`, refs: 'Badges', text: [b.how, 'Badges are kept for good, even if the game starts over. See them all in Library → Collection.'] };
  }
  if (id.startsWith('restart:')) {
    const hard = id === 'restart:hard';
    return { id, title: hard ? 'A new beginning' : 'The chapter begins again', refs: 'Lifelines', text: [
      hard ? 'All your lifelines were lost, so on Hard the game begins again at Genesis 1, in a new valley.' : 'All your lifelines were lost, so the chapter begins again as it was when it started.',
      'Everything you learned in the Library is kept: your knowledge points and the questions you answered.',
      '“For a just man falleth seven times, and riseth up again.” (Proverbs 24:16)'] };
  }
  if (id.startsWith('skill:')) {
    const sk = (rules.skills || []).find((x) => x.id === id.slice(6));
    return sk ? { ...sk, title: `New skill: ${sk.title}`, id } : null;
  }
  if (id.startsWith('after:')) {
    const st = rules.story.find((x) => x.id === id.slice(6));
    return st && st.after ? { ...st.after, id } : null;
  }
  const i = rules.story.findIndex((x) => x.id === id);
  return i >= 0 ? { ...rules.story[i], number: i + 1 } : null;
}

function renderStory() {
  const g = gameState;
  const strip = $('#story-strip');
  const stage = g.story && stageInfo(g.story.stage);
  if (!stage) { strip.classList.add('hidden'); }
  else {
    strip.classList.remove('hidden');
    $('#story-num').textContent = stage.phase === 2 ? `${stage.number} · Phase 2` : stage.number;
    $('.brand-sub').textContent = stage.phase === 2 ? 'Genesis: The Generations of Adam' : 'Genesis: The First Settlement';
    $('#story-refs').textContent = stage.refs;
    $('#story-title').textContent = stage.title;
    const tasks = g.storyTasks || [];
    const skills = g.skills || {};
    const skillRows = stage.id === 'families' ? (rules.skills || []).map((k) =>
      `<li class="${skills[k.id] ? 'done' : ''}">${skills[k.id] ? '' : '🔒 '}<a href="#" data-skill="${k.id}">${esc(k.title)}</a> (${esc(srcRefs(k.refs))})${skills[k.id] ? '' : ` · ${esc(k.how)}`}</li>`).join('') : '';
    $('#story-tasks').innerHTML = (tasks.length
      ? tasks.map((t) => `<li class="${t.done ? 'done' : ''}">${esc(t.label)}${t.need && !t.done ? ` (${t.have}/${t.need})` : ''}${t.challenge && !t.done ? ' · <a href="#" data-challenge="' + t.challenge + '">Answer it in the Library</a>' : ''}</li>`).join('')
      : (skillRows ? '<li class="skills-head">Skills of Lamech’s sons (Genesis 4:20–22):</li>' + skillRows : '<li class="done">The story continues in the next chapters.</li>'));
  }
  // Show the next unread story card.
  const next = g.story && g.story.cards && g.story.cards[0];
  // A brand-new game starts with the Creation scene, then the first story card.
  if (next === 'eden' && !g.seenCreation) {
    if (!Creation.isOpen()) playCreation(true);
    return;
  }
  // The Flood scene plays when the story reaches it (Genesis 7–9).
  if (next === 'scene:flood' || next === 'scene:floodin' || next === 'scene:floodout') {
    if (!Creation.isOpen()) playFlood(true, next === 'scene:flood' ? 'flood' : next.slice(6));
    return;
  }
  if (next && modalOpen !== next) openStory(next);
}

// The Flood, Genesis 7–9 (creation.js, flood scenes).
function playFlood(inStory, set = 'flood') {
  Creation.play({
    set,
    version: me && me.bibleVersion,
    onPrefs: savePrefs,
    onDone: inStory ? async () => {
      try { applyGame(await api('/api/game/story-seen', { method: 'POST' })); } catch (e) { /* shows again next time */ }
    } : null,
    onRead: (ch, from, to) => {
      reader.version = (me && me.bibleVersion) || null;
      reader.chapter = ch; reader.hl = [from, to]; libTab = 'scripture'; show('library');
    },
  });
}

// The seven days of Genesis 1 (creation.js).
function playCreation(first) {
  Creation.play({
    version: me && me.bibleVersion,
    onPrefs: savePrefs,
    onDone: first ? async () => {
      try { applyGame(await api('/api/game/creation-seen', { method: 'POST' })); } catch (e) { /* shows again next time */ }
    } : null,
    onRead: (ch, from, to) => {
      reader.version = (me && me.bibleVersion) || null;
      reader.chapter = ch;
      reader.hl = [from, to];
      libTab = 'scripture';
      show('library');
    },
  });
}

function openStory(id, rereading) {
  const card = stageInfo(id);
  if (!card) return;
  modalOpen = rereading ? null : id;
  $('#modal-refs').textContent = card.refs + (card.number ? ` · Chapter ${card.number}` : '');
  $('#modal-title').textContent = card.title;
  $('#modal-text').innerHTML = card.text.map((p) => `<p class="${p.startsWith('“') ? 'verse' : ''}">${esc(p)}</p>`).join('');
  $('#modal-ok').dataset.reread = rereading ? '1' : '';
  $('#story-modal').classList.remove('hidden');
  $('#modal-read').classList.toggle('hidden', !Sound.canSpeak());
  Sound.play('story');
  if (Sound.prefs.readAloud) setTimeout(readStoryCard, 900);
  else setReadBtn(false);
}

function setReadBtn(on) {
  const b = $('#modal-read');
  b.classList.toggle('on', on);
  b.textContent = on ? '■ Stop reading' : '🔊 Read aloud';
}

function readStoryCard() {
  if ($('#story-modal').classList.contains('hidden')) return;
  const text = $('#modal-title').textContent + '. ' + $$('#modal-text p').map((p) => p.textContent).join(' ');
  setReadBtn(true);
  Sound.speak(text, () => setReadBtn(false));
}

$('#modal-read').addEventListener('click', () => {
  if (Sound.speaking()) { Sound.stopSpeaking(); setReadBtn(false); }
  else readStoryCard();
});

$('#modal-ok').addEventListener('click', async () => {
  Sound.stopSpeaking();
  $('#story-modal').classList.add('hidden');
  if ($('#modal-ok').dataset.reread) return;
  modalOpen = null;
  await act('/api/game/story-seen', {});
});

$('#story-reread').addEventListener('click', () => gameState && gameState.story && openStory(gameState.story.stage, true));

$('#start-over').addEventListener('click', async () => {
  const level = $('#start-diff').value;
  if (!confirm(`Start over with Adam and Eve in a new valley, on ${level[0].toUpperCase() + level.slice(1)}? Everything in your current settlement will be gone for good (what you learned in the Library is kept).`)) return;
  try {
    await api('/api/settlement/reset', { body: { difficulty: level } });
    say('A new beginning.');
    show('home');
    window.scrollTo(0, 0);
    loadSettlement();
  } catch (err) { say(err.message, 'error'); }
});

function renderPeople() {
  const g = gameState, st = g.status;
  if (!g.households) return;
  const homeName = (h) => {
    if (h.home === 'camp') return 'Lives in the tent at the camp. Build a family shelter for a real home.';
    const b = g.buildings.find((x) => x.id === h.home);
    return b ? `Lives in a family shelter (spot ${b.x + 1}, ${b.y + 1})` : 'Home';
  };
  const grown = rules.grownAge;
  const cards = g.households.map((h) => `
    <div class="house">
      <h4>${esc(h.name)}</h4>
      <div class="home">${esc(homeName(h))}</div>
      ${h.note ? `<div class="person-note">${esc(h.note)}</div>` : ''}
      <ul>${h.members.slice().sort((a, b) => b.age - a.age).map((m) => {
        const works = m.created || m.age >= grown;
        const job = m.role || (works ? (m.parent ? 'parent · works' : 'works') : 'child');
        const label = { scripture: 'Bible', tradition: 'name from tradition', reconstruction: 'game family' }[m.label];
        return `
        <li><span>${esc(m.name)}, ${m.age}${m.created ? ' <span class="muted">(created)</span>' : ''}</span>
          <span>${label ? `<span class="tag ${m.label}" title="${esc(personNote(m))}">${label}</span> ` : ''}<span class="tag ${works ? 'work' : ''}">${esc(job)}</span></span></li>
        ${m.label === 'tradition' && m.note ? `<li class="person-note">${esc(personNote(m))}</li>` : ''}`;
      }).join('')}
      </ul>
    </div>`).join('') + ((g.remembered || []).length ? `
    <div class="house"><h4>Remembered</h4><ul>${g.remembered.map((r) => `<li class="person-note"><span><b>${esc(r.name)}</b>: ${esc(srcText(r.note))}</span></li>`).join('')}</ul></div>` : '');
  const days = st.eatPerDay ? Math.floor((Math.max(0, st.grain - st.seedReserve) + (g.resources.milk || 0) * rules.milkFood) / st.eatPerDay) : 0;
  const note = `${st.people} people, ${st.adults} working. They eat about ${st.eatPerDay.toFixed(1)} food a day: milk first, then barley, then wheat. ` +
    `${st.seedReserve} grain is kept back as seed for your fields. Food on hand lasts about ${days} days. ` +
    (!g.households.some((h) => !h.biblical) ? 'Children are born as the story unfolds.' :
      st.freeShelters ? `There is an empty shelter: after the harvest, a grown child may marry and move in.` :
      `Build another family shelter so a grown child can marry and start a household.`) +
    ` Children grow up and start working at ${grown}.`;
  $('#households').innerHTML = cards + `<div class="people-note">${st.hungry ? '<strong style="color:var(--error)">Your people are hungry! Work goes at half speed.</strong> ' : ''}${esc(note)}</div>`;
}

function renderFarm() {
  const st = gameState.status;
  if (!st) return;
  const box = (label, text, warn) => `<div class="fs ${warn ? 'warn' : ''}"><b>${label}</b><span>${text}</span></div>`;
  const fields = gameState.buildings.filter((b) => b.type === 'field' && b.done);
  const count = (stage) => fields.filter((b) => b.crop && b.crop.stage === stage).length;
  const animals = st.sheep + st.goats;
  const climate = rules.climates[gameState.climate || 'mist'];
  $('#farm-status').innerHTML = [
    box('Seasons', sowingText()),
    box('Watering', climate.note + (climate.study ? ` <span class="muted">${climate.study}</span>` : '')),
    box('Fields', fields.length
      ? `${fields.length} field${fields.length > 1 ? 's' : ''}: ${count('unplowed')} to plow, ${count('plowed')} ready to sow, ${count('sown')} growing, ${count('ripe')} ripe`
      : 'No fields yet. Build one on fertile soil near the river.'),
    box('Grain stored', `${st.grain} of ${st.grainCap}` + (st.grain >= st.grainCap ? ' (full: build a storehouse)' : ''), st.grain >= st.grainCap),
    box('Flock', `${st.sheep} sheep, ${st.goats} goats · room for ${st.space}` + (animals >= st.space ? ' (full: build a pen)' : ''), animals >= st.space),
    box('Meals', (st.cooks ? `Food is made ready at the camp: enough for ${st.mealDays} of ${st.mealCap} days.` : 'No one is keeping the camp, so no food is made ready. People eat raw grain and milk and work more slowly.')
      + ` <span class="muted">People working away walk back to the camp for a meal every ${rules.awayDays} days.</span>`, !st.cooks || st.hungry),
    box('Wild animals', st.watch.kept ? 'Someone is keeping the flock. It is safe.'
      : st.watch.danger ? `Wild animals take one animal every ${st.watch.every} days until someone keeps the flock${st.watch.every === rules.lossEvery.open ? ' (a pen slows them down)' : ''}.`
      : `No one is keeping the flock. Wild animals come in ${st.watch.daysLeft} days.`
      + (st.watch.lost ? ` Lost so far: ${st.watch.lost}.` : '') + ' <span class="muted">Game rule: one sheep and one goat are always left. Genesis 1:30 says the animals were first given plants to eat; the Bible does not say when wild animals began to hunt.</span>', st.watch.danger || st.watch.warning),
    box('Pasture', st.pastureOk ? `Enough grazing (feeds ${st.pastureFeeds})` : `Too little grazing (feeds ${st.pastureFeeds}). Build a pen near open grassland.`, !st.pastureOk),
    box('Water', st.water ? 'Water nearby for the flock' : 'No water nearby. Build a well, or a pen near the river.', !st.water),
  ].join('');
}

function renderWork() {
  const box = $('#work-list');
  const g = gameState;
  if (!g.jobs.length) {
    box.innerHTML = '<p class="muted">No one is working. Open 👪 People, move someone to a place and pick their work.</p>';
    return;
  }
  const nameOf = (id) => ((g.crew || []).find((w) => w.id === id) || {}).name;
  box.innerHTML = g.jobs.map((j) => `
    <div class="work">
      <div class="work-top"><span>${esc(jobName(j))}${j.worker ? ` · <b>${esc(nameOf(j.worker) || '')}</b>` : ''}</span>
        <span class="${j.worker ? '' : 'waiting'}">${['keep', 'night', 'camp'].includes(j.kind) ? 'ongoing' : j.worker ? Math.floor(j.progress * 100) + '%' : 'Waiting: send someone'}</span></div>
      ${['keep', 'night', 'camp'].includes(j.kind) ? '' : `<div class="progress"><i style="width:${Math.floor(j.progress * 100)}%"></i></div>`}
    </div>`).join('');
}

function renderLog() {
  const list = gameState.log;
  $('#log').innerHTML = list.length
    ? list.map((l) => `<li>${esc(srcText(l.text))}</li>`).join('')
    : '<li class="muted">Your family has just arrived in the valley.</li>';
}

function renderBuildBar() {
  if (!rules || !gameState) return;
  const skills = gameState.skills || {};
  // a building that comes later in the story (the ark) stays hidden until then
  const at = (rules.stages || []).findIndex((x) => x.id === (gameState.story && gameState.story.stage));
  const reached = (id) => at >= 0 && at >= (rules.stages || []).findIndex((x) => x.id === id);
  $('#build-bar').innerHTML = Object.entries(rules.buildings).filter(([type, b]) => !b.after || reached(b.after))
    .filter(([type]) => type !== 'ark' || !(gameState.buildings || []).some((x) => x.type === 'ark')).map(([type, b]) => {
    const locked = b.skill && !skills[b.skill];
    const days = b.parts ? b.parts.reduce((n, p) => n + p.days, 0) : b.days;
    return `
    <button class="bld ${placingType === type ? 'active' : ''} ${canAfford(b.cost) && !locked ? '' : 'cant'}" data-type="${type}" type="button">
      <strong>${locked ? '🔒 ' : ''}${esc(b.name)}</strong>
      <small>${locked ? 'Unlocks with ' + esc((rules.skills.find((k) => k.id === b.skill) || {}).title || 'a skill') : `${costText(b.cost)} · ${days} days${b.parts ? ` in ${b.parts.length} parts` : ''}`}</small>
    </button>`;
  }).join('');
}

$('#build-bar').addEventListener('click', (e) => {
  const btn = e.target.closest('.bld');
  if (!btn) return;
  const type = btn.dataset.type;
  if (placingType === type) return stopPlacing();
  const b = rules.buildings[type];
  if (b.skill && !(gameState.skills || {})[b.skill]) {
    const sk = rules.skills.find((k) => k.id === b.skill);
    say(`${b.name} unlocks with “${sk.title}” (${sk.refs}). ${sk.how}.`, 'error');
    return;
  }
  if (!canAfford(b.cost)) {
    say(`Not enough materials. You need ${costText(b.cost)} for ${an(b.name.toLowerCase())}. Gather wood from trees and stone from rocks.`, 'error');
    return;
  }
  startPlacing(type);
});

function canPlace(type, x, y) {
  const b = rules.buildings[type];
  const t = MapView.describe(x, y);
  return !t.isCamp && t.featureCode === '.' && !t.building && !t.job &&
    b.ground.includes(t.terrainCode) && canAfford(b.cost);
}

function startPlacing(type) {
  placingType = type;
  selectedTile = null;
  MapView.clearSelection();
  MapView.setPlacing((x, y) => canPlace(type, x, y));
  $('#place-text').textContent = `Tap a bright spot for the ${rules.buildings[type].name.toLowerCase()}`;
  $('#place-banner').classList.remove('hidden');
  $('#tile-info').innerHTML = `<strong>${esc(rules.buildings[type].name)}</strong><span>${esc(rules.buildings[type].note)}</span>`;
  $('#tile-actions').innerHTML = '';
  renderBuildBar();
}

function stopPlacing() {
  placingType = null;
  MapView.setPlacing(null);
  $('#place-banner').classList.add('hidden');
  renderBuildBar();
  showTile(null);
}

$('#place-cancel').addEventListener('click', stopPlacing);

async function onTile(t) {
  if (placingType) {
    if (!t) return;
    MapView.clearSelection();
    const type = placingType;
    const ok = await act('/api/game/build', { type, x: t.x, y: t.y });
    if (ok) {
      say(`Work has begun on the ${rules.buildings[type].name.toLowerCase()}.`);
      if (!canAfford(rules.buildings[type].cost)) stopPlacing();
      else MapView.setPlacing((x, y) => canPlace(type, x, y));
    }
    return;
  }
  selectedTile = t ? { x: t.x, y: t.y } : null;
  showTile(t);
}

function showTile(t) {
  const box = $('#tile-info');
  const actions = $('#tile-actions');
  actions.innerHTML = '';
  if (!t) {
    box.innerHTML = '<strong>Tap or click any spot on the map</strong><span class="muted">Drag to move around. Pinch, scroll, or use + and − to zoom.</span>';
    return;
  }
  const level = t.height ? ` · ${t.height === 2 ? 'High' : 'Raised'} ground` : '';
  const where = `<span class="muted">Spot ${t.x + 1}, ${t.y + 1}${level}</span>`;

  if (t.building && t.building.done && t.building.type === 'field') { showField(t, where); return crewAtTile(t); }
  if (t.building && t.building.done && t.building.type === 'pen') { showPen(t, where); return crewAtTile(t); }
  if (t.building) {
    const b = rules.buildings[t.building.type];
    const family = (gameState.households || []).find((h) => h.home === t.building.id);
    const status = family ? `Home of the ${family.name}` : t.building.done ? 'Finished' : `Being built: ${Math.floor((t.job ? t.job.progress : 0) * 100)}%`;
    box.innerHTML = `<strong>${esc(b.name)}</strong><span>${esc(b.note)}</span><span class="muted">${status} · on ${esc(t.terrain.toLowerCase())}</span>${where}`;
    const offerStage = gameState.story && (rules.stages || []).find((x) => x.id === gameState.story.stage);
    const offering = t.building.type === 'altar' && t.building.done && offerStage && offerStage.offering
      ? `<button class="btn small primary" data-act="offer" type="button">Bring ${offerStage.id === 'offerings' ? 'the offerings' : 'an offering'} (5 grain and 1 sheep)</button> ` : '';
    actions.innerHTML = offering + (t.building.done
      ? `<button class="btn small danger" data-act="remove" type="button">Take down (half the materials back)</button>`
      : `<button class="btn small" data-act="remove" type="button">Stop building (all materials back)</button>`);
    if (!t.building.done) crewAtTile(t);
    return;
  }
  if (t.job) {
    const w = (gameState.crew || []).find((c) => c.id === t.job.worker);
    box.innerHTML = `<strong>${esc(jobName(t.job))}</strong><span>${w ? esc(w.name) + ' · ' : ''}${Math.floor(t.job.progress * 100)}% done</span>${where}`;
    return crewAtTile(t);
  }
  box.innerHTML = `
    <strong>${esc(t.feature ? t.feature + ' on ' + t.terrain.toLowerCase() : t.terrain)}</strong>
    <span>${esc(t.featureNote || t.terrainNote)}</span>
    ${t.featureNote ? `<span class="muted">${esc(t.terrainNote)}</span>` : ''}
    ${where}`;
  crewAtTile(t);
}

function showField(t, where) {
  const crop = t.building.crop || { stage: 'unplowed' };
  const box = $('#tile-info'), actions = $('#tile-actions');
  const ground = t.terrainCode === 'F' ? 'Fertile soil: a full harvest' : 'Grassland: a smaller harvest than fertile soil';
  const buttons = [];
  let status = '';
  if (t.job) {
    status = `${jobName(t.job)}: ${Math.floor(t.job.progress * 100)}%`;
  } else if (crop.stage === 'unplowed') {
    status = 'Needs plowing before it can be sown (someone with a digging stick ⛏).';
  } else if (crop.stage === 'plowed') {
    status = `Plowed and ready for seed. ${sowingText()}.`;
  } else if (crop.stage === 'sown') {
    const c = rules.crops[crop.type];
    const month = rules.months[c.ripeMonth].name;
    status = `${c.name} is growing${crop.late ? ' (sown late)' : ''}. Ripens in the ${month} month, in about ${daysUntilMonth(c.ripeMonth)} days. ${c.note}`;
  } else if (crop.stage === 'ripe') {
    status = `The ${crop.type} is ripe! Send someone with a flint sickle 🌙 to reap it.`;
  }
  box.innerHTML = `<strong>Field</strong><span>${esc(status)}</span><span class="muted">${esc(ground)}</span>${where}`;
  if (!t.job) buttons.push('<button class="btn small danger" data-act="remove" type="button">Take down</button>');
  actions.innerHTML = buttons.join('');
}

function showPen(t, where) {
  const st = gameState.status, c = gameState.calendar;
  const box = $('#tile-info'), actions = $('#tile-actions');
  const inSeason = rules.shearMonths.includes(c.monthIndex);
  const done = gameState.shearedYear === c.year;
  let shearText;
  if (done) shearText = 'The sheep were sheared this year.';
  else if (inSeason) shearText = 'It is shearing time.';
  else shearText = `Shearing time is the harvest months, in about ${daysUntilMonth(rules.shearMonths[0])} days.`;
  box.innerHTML = `<strong>Sheep and goat pen</strong>
    <span>Your flock: ${st.sheep} sheep and ${st.goats} goats. Goats give most of the milk; sheep give wool.</span>
    <span class="muted">${esc(shearText)} Lambs and kids are born each year in the ${esc(rules.months[rules.birthMonth].name)} month when there is room, pasture and water.</span>${where}`;
  const buttons = [];
  if (!t.job) buttons.push('<button class="btn small danger" data-act="remove" type="button">Take down</button>');
  actions.innerHTML = buttons.join('');
}

$('#tile-actions').addEventListener('click', async (e) => {
  if (crewClick(e)) return;
  const btn = e.target.closest('button[data-act]');
  if (!btn || !selectedTile) return;
  const { x, y } = selectedTile;
  if (btn.dataset.act === 'gather') {
    if (await act('/api/game/gather', { x, y })) say('A worker is on the way.');
  } else if (['plow', 'sow', 'reap'].includes(btn.dataset.act)) {
    await act('/api/game/field', { x, y, work: btn.dataset.act, crop: btn.dataset.crop });
  } else if (btn.dataset.act === 'offer') {
    await act('/api/game/offer', { x, y });
  } else if (btn.dataset.act === 'shear') {
    await act('/api/game/shear', { x, y });
  } else if (btn.dataset.act === 'remove') {
    const t = MapView.describe(x, y);
    if (t.building && t.building.done && !confirm(`Take down the ${rules.buildings[t.building.type].name.toLowerCase()}? You get half the materials back.`)) return;
    await act('/api/game/remove', { x, y });
  }
});

$$('.spd').forEach((b) => b.addEventListener('click', () => act('/api/game/speed', { speed: Number(b.dataset.speed) })));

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

// ---------- Biblical Library ----------

let libData = null;
let libTab = 'scripture';
let reader = { version: null, chapter: 1, hl: null, eth: { book: 'jubilees', chapter: 4, hl: null } };
// A person whose name comes from Jubilees, when the Ethiopian Bible is off.
function personNote(m) {
  if (!m.note || Sources.eth(mySources())) return m.note || '';
  return `${srcText(m.note)} The name comes from an old tradition.`.trim();
}

const LABEL_NAME = { scripture: 'Bible', tradition: 'Ethiopian Bible', history: 'History', game: 'Game' };

async function loadLibrary() {
  if (!reader.version) reader.version = (me && me.bibleVersion) || 'KJV';
  if (!Sources.level(mySources()).versions.includes(reader.version)) reader.version = 'KJV';
  try {
    libData = await api('/api/library');
    renderLibrary();
  } catch (err) { say(err.message, 'error'); }
}

// Turn "Genesis 2:5–6" into a link that opens the reader at that passage.
function linkRefs(text) {
  return esc(text).replace(/Genesis (\d+):(\d+)(?:[–-](\d+))?/g, (m, c, a, b) =>
    Number(c) <= 11 ? `<a href="#" class="ref" data-ch="${c}" data-v1="${a}" data-v2="${b || a}">${m}</a>` : m)
    .replace(/(Jubilees|1 Enoch) (\d+):(\d+)(?:[–-](\d+))?/g, (m, bk, c, a, b) => !Sources.eth(mySources()) ? m :
      `<a href="#" class="ref" data-book="${bk === 'Jubilees' ? 'jubilees' : 'enoch'}" data-ch="${c}" data-v1="${a}" data-v2="${b || a}">${m}</a>`);
}

function renderLibrary() {
  if (!libData) return;
  const entries = libData.entries;
  const found = entries.filter((e) => !e.locked).length;
  const solved = libData.challenges.filter((c) => c.solved).length;
  $('#lib-progress').textContent = `${libData.points} knowledge points · ${found} of ${entries.length} discovered · ${solved} of ${libData.challenges.length} challenges solved`;
  $$('.lib-tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === libTab));
  const body = $('#lib-body');
  if (libTab === 'scripture') return renderReader();
  if (libTab === 'timeline') return renderTimeline();
  ethLegend();
  if (libTab === 'challenges') return renderChallenges();
  if (libTab === 'hunt') return renderHunt();
  if (libTab === 'collection') return renderCollection();
  const list = entries.filter((e) => e.cat === libTab);
  body.innerHTML = `<div class="lib-grid">${list.map((e) => e.locked
    ? `<div class="entry locked">🔒 Discover this as the story goes on</div>`
    : `<div class="entry">
        <span class="tag ${e.label}">${LABEL_NAME[e.label]}</span>
        <h3>${esc(e.title)}</h3>
        <div class="refs">${linkRefs(e.refs)}</div>
        <p>${linkRefs(e.explore)}</p>
        <details><summary>Study deeper</summary><p>${linkRefs(e.deeper)}</p></details>
      </div>`).join('')}</div>`;
}

async function renderReader() {
  Sound.stopSpeaking();
  const body = $('#lib-body');
  body.innerHTML = '<div class="reader"><p class="muted">Opening the scroll…</p></div>';
  try {
    const eth = reader.version === 'ETH';
    const c = eth
      ? await api(`/api/bible/ETH/${reader.eth.chapter}?book=${reader.eth.book}`)
      : await api(`/api/bible/${reader.version}/${reader.chapter}`);
    const hl = eth ? reader.eth.hl : reader.hl;
    const allowed = Sources.level(mySources()).versions;
    const verBtns = allowed.length < 2 ? '' : `<div class="ver-btns">${[['KJV', 'KJV'], ['WEB', 'WEB'], ['ETH', 'Ethiopian Bible']].filter(([k]) => allowed.includes(k)).map(([k, label]) =>
      `<button data-ver="${k}" class="${c.version === k ? 'active' : ''}">${label}</button>`).join('')}</div>`;
    const nav = eth
      ? `<div class="eth-nav">
           <div class="book-btns">${c.books.map((b) => `<button data-book="${b.key}" class="${b.key === c.bookKey ? 'active' : ''}">${esc(b.name)}</button>`).join('')}</div>
           <label>Chapter <select id="eth-ch">${c.chapters.map((n) => `<option value="${n}" ${n === c.chapter ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
           <button data-step="-1" ${c.chapter === c.chapters[0] ? 'disabled' : ''}>‹ Prev</button><button data-step="1" ${c.chapter === c.chapters[c.chapters.length - 1] ? 'disabled' : ''}>Next ›</button>
         </div>`
      : `<div class="chap-btns">${c.chapters.map((n) => `<button data-ch="${n}" class="${n === c.chapter ? 'active' : ''}">Genesis ${n}</button>`).join('')}</div>`;
    const note = eth
      ? `<div class="eth-note"><span class="tag tradition">Ethiopian Bible</span> ${esc(c.book)} is Scripture in the Ethiopian Orthodox Tewahedo Church (its Bible has 81 books). Protestant and Catholic Bibles, like the KJV and WEB, do not include it. The Ethiopian Bible's other books, like Genesis, follow the same story as the tabs beside this one.</div>`
      : '';
    body.innerHTML = `
      <div class="reader">
        <div class="reader-bar">${nav}${verBtns}</div>
        ${note}
        <div class="reader-title"><h3>${esc(c.book)} ${c.chapter}</h3>${Sound.canSpeak() ? `<button class="read-btn" id="reader-read" type="button">🔊 Read ${hl ? 'these verses' : 'aloud'}</button>` : ''}</div>
        <div class="verses">${c.verses.map(([v, t]) => {
          const on = hl && v >= hl[0] && v <= hl[1];
          return `<sup id="v${v}">${v}</sup><span data-v="${v}" class="${on ? 'hl' : ''}">${esc(t)}</span> `;
        }).join('')}</div>
        <div class="src">${esc(c.name)}. ${eth ? 'English from the Ge’ez (Ethiopic) text.' : 'Genesis 1–11 is in the Library now; more books come with later phases.'}</div>
      </div>`;
    if (hl) { const el = $(`#v${hl[0]}`); if (el) el.scrollIntoView({ block: 'center' }); }
  } catch (err) { body.innerHTML = `<div class="reader">${esc(err.message)}</div>`; }
}

function ethLegend() {
  $$('.eth-legend').forEach((el) => el.classList.toggle('hidden', !Sources.eth(mySources())));
  // the Flood scene can be watched again once the story has reached it
  const at = (rules.stages || []).findIndex((x) => x.id === (gameState && gameState.story && gameState.story.stage));
  const cov = (rules.stages || []).findIndex((x) => x.id === 'covenant');
  $('#watch-flood').classList.toggle('hidden', !(cov >= 0 && (at >= cov || (gameState && gameState.stars && gameState.stars.animals))));
}

function renderTimeline() {
  const rows = libData.timeline;
  const intro = libData.entries.find((e) => e.id === 'timeline-adam');
  $('#lib-body').innerHTML = `
    <div class="entry" style="margin-bottom:12px">
      <span class="tag scripture">Bible</span> ${libData.eth ? '<span class="tag tradition">Ethiopian Bible</span>' : ''}
      <h3>${esc(intro && !intro.locked ? intro.title : 'From Adam to Noah')}</h3>
      <p>${linkRefs(intro && !intro.locked ? intro.explore : '')}</p>
      <p class="muted">${esc(intro && !intro.locked ? intro.deeper : '')}</p>
    </div>
    <table class="tl">
      <thead><tr><th>Year</th><th>Event</th><th>Scripture</th>${libData.eth ? '<th>Jubilees (Ethiopian Bible)</th>' : ''}</tr></thead>
      <tbody>${rows.map((r) => r.locked
        ? `<tr class="locked"><td class="yr">?</td><td colspan="3">🔒 Discover this as the story goes on</td></tr>`
        : `<tr><td class="yr">${esc(r.year)}</td><td>${esc(r.event)}</td><td>${linkRefs(r.scripture)}${libData.eth ? `<span class="jub">${r.tradition === "—" ? "" : "Jubilees: " + linkRefs(r.tradition)}</span></td><td>${linkRefs(r.tradition)}` : ''}</td></tr>`).join('')}
      </tbody>
    </table>`;
}

function renderChallenges() {
  const list = libData.challenges;
  const fmt = (rw) => Object.entries(rw).map(([k, v]) => `+${v} ${k}`).join(', ');
  $('#lib-body').innerHTML = `<p class="muted" style="margin:4px 2px 12px">Look up each answer in the Scripture tab or your own Bible. Right the first time: full reward and 10 points. After a wrong try: half the reward and 5 points.</p>
    <div class="lib-grid">${list.map((c) => {
      if (c.locked) return '<div class="entry locked">🔒 Opens as the story goes on</div>';
      return `<div class="chal ${c.solved ? 'solved' : ''}" data-id="${c.id}">
        ${c.tradition ? '<span class="tag tradition">Ethiopian Bible</span>' : '<span class="tag scripture">Bible</span>'}
        <div class="look muted">Look in ${linkRefs(c.ref)} · reward ${fmt(c.reward)}</div>
        <div class="q">${esc(c.q)}</div>
        ${c.solved
          ? `<div class="result good">✔ ${esc(c.correct)}</div>`
          : `<div class="choices">${c.choices.map((ch, i) => `<button data-choice="${i}" type="button">${esc(ch)}</button>`).join('')}</div>
             <div class="result"></div>`}
      </div>`;
    }).join('')}</div>`;
}

$('.lib-tabs').addEventListener('click', (e) => {
  const t = e.target.closest('.lib-tab');
  if (!t) return;
  libTab = t.dataset.tab;
  if (libTab !== 'scripture') reader.hl = null;
  renderLibrary();
});

// Point the Scripture reader at a reference link (Genesis, Jubilees or 1 Enoch).
function pointReader(ref) {
  const span = [Number(ref.dataset.v1), Number(ref.dataset.v2)];
  if (ref.dataset.book) {
    if (reader.version !== 'ETH') reader.prev = reader.version;
    reader.version = 'ETH';
    reader.eth = { book: ref.dataset.book, chapter: Number(ref.dataset.ch), hl: span };
  } else {
    if (reader.version === 'ETH') reader.version = reader.prev || null;
    reader.chapter = Number(ref.dataset.ch);
    reader.hl = span;
  }
  libTab = 'scripture';
}

// Read the highlighted verses (or the whole chapter) aloud, one verse at a time,
// marking the verse being read.
function readChapter(btn) {
  if (Sound.speaking()) { Sound.stopSpeaking(); stopReading(btn); return; }
  const marked = $$('.verses span.hl');
  const spans = marked.length ? marked : $$('.verses span[data-v]');
  const title = $('.reader-title h3').textContent;
  btn.classList.add('on'); btn.textContent = '■ Stop reading';
  Sound.speakList([title, ...spans.map((el) => el.textContent)], (i) => {
    $$('.verses span.reading').forEach((el) => el.classList.remove('reading'));
    const el = spans[i - 1];
    if (el) { el.classList.add('reading'); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  }, () => stopReading(btn));
}
function stopReading(btn) {
  $$('.verses span.reading').forEach((el) => el.classList.remove('reading'));
  if (btn && btn.isConnected) { btn.classList.remove('on'); btn.textContent = '🔊 Read aloud'; }
}

$('#lib-body').addEventListener('click', async (e) => {
  if (e.target.closest('#reader-read')) { readChapter(e.target.closest('#reader-read')); return; }
  const ref = e.target.closest('a.ref');
  if (ref) {
    e.preventDefault();
    pointReader(ref);
    renderLibrary();
    return;
  }
  const ch = e.target.closest('.chap-btns button');
  if (ch) { reader.chapter = Number(ch.dataset.ch); reader.hl = null; renderReader(); return; }
  const ver = e.target.closest('.ver-btns button');
  if (ver) { if (reader.version !== 'ETH') reader.prev = reader.version; reader.version = ver.dataset.ver; renderReader(); return; }
  const bk = e.target.closest('.book-btns button');
  if (bk) { reader.eth = { book: bk.dataset.book, chapter: 1, hl: null }; renderReader(); return; }
  const step = e.target.closest('.eth-nav button[data-step]');
  if (step) { reader.eth.chapter += Number(step.dataset.step); reader.eth.hl = null; renderReader(); $('#lib-body').scrollIntoView({ block: 'start' }); return; }
  const pick = e.target.closest('.chal .choices button');
  if (pick && pick.closest('[data-hunt]')) return; // the weekly hunt has its own handler
  if (pick) {
    const card = pick.closest('.chal');
    const out = card.querySelector('.result');
    $$('button', card).forEach((b) => { b.disabled = true; });
    try {
      const r = await api('/api/library/answer', { body: { id: card.dataset.id, choice: Number(pick.dataset.choice) } });
      if (!r.correct) {
        Sound.play('wrong');
        out.className = 'result bad';
        out.textContent = r.hint;
        $$('button', card).forEach((b) => { b.disabled = false; });
        pick.disabled = true;
        return;
      }
      libData = r.library;
      Sound.play('correct');
      if (r.game) applyGame(r);
      const rw = Object.entries(r.reward).map(([k, v]) => `+${v} ${k}`).join(', ');
      say(`Correct! ${rw}, +${r.points} knowledge points.`);
      renderLibrary();
    } catch (err) { say(err.message, 'error'); $$('button', card).forEach((b) => { b.disabled = false; }); }
  }
});

// ---------- settings ----------

function fillSettings() {
  const f = $('#form-settings');
  f.displayName.value = me.displayName;
  f.theme.value = me.theme;
  f.bibleVersion.value = me.bibleVersion;
  f.sources.value = me.sources || 'all';
  f.sources.disabled = !!me.sourcesLocked;
  $('#sources-note').textContent = me.sourcesLocked
    ? 'Your parent chooses which Bibles your game uses.'
    : 'Which Bibles the game quotes and lets you read. The Ethiopian Bible adds the Books of Jubilees and 1 Enoch.';
  syncVersionChoices(f);
  if (f.backupEmail) f.backupEmail.value = me.backupEmail || '';
  const p = me.prefs || {};
  f.sound.checked = p.sound !== false;
  f.volume.value = p.volume ?? 70;
  $('#vol-out').textContent = f.volume.value;
  f.readAloud.checked = !!p.readAloud;
  f.readAloud.disabled = !Sound.canSpeak();
  $('#no-voice').classList.toggle('hidden', Sound.canSpeak());
  $('#code-out').classList.add('hidden');
}

$('#form-settings').theme.addEventListener('change', (e) => { setTheme(e.target.value); MapView.redraw(); });

// "King James only" leaves just KJV as the Bible text.
function syncVersionChoices(f) {
  const allowed = Sources.level(f.sources.value).versions;
  [...f.bibleVersion.options].forEach((o) => { o.hidden = !allowed.includes(o.value); });
  if (!allowed.includes(f.bibleVersion.value)) f.bibleVersion.value = 'KJV';
}
$('#form-settings').sources.addEventListener('change', (e) => syncVersionChoices(e.target.form));

$('#form-settings').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target; busy(f, true);
  try {
    const body = formData(f);
    if (me.accountType !== 'adult') delete body.backupEmail;
    body.prefs = { sound: f.sound.checked, volume: Number(f.volume.value), readAloud: f.readAloud.checked };
    delete body.sound; delete body.volume; delete body.readAloud;
    if (me.sourcesLocked) delete body.sources;
    const changed = body.sources && body.sources !== me.sources;
    const { user } = await api('/api/settings', { body });
    me = user;
    signedIn(user);
    if (changed) { reader.version = null; libData = null; loadSettlement(); }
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
        <label class="child-src">Bible sources
          <select data-act="sources">${Object.entries(Sources.LEVELS).map(([k, l]) => `<option value="${k}" ${c.sources === k ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select>
        </label>
        <div class="child-actions">
          <button class="btn small" data-act="password">New password</button>
          <button class="btn small" data-act="code">Support code</button>
          <button class="btn small danger" data-act="delete">Remove</button>
        </div>
        <div class="bigcode hidden"></div>
      </div>`).join('');
  } catch (err) { box.innerHTML = ''; say(err.message, 'error'); }
}

$('#children').addEventListener('change', async (e) => {
  const sel = e.target.closest('select[data-act="sources"]');
  if (!sel) return;
  const card = sel.closest('.child');
  try {
    await api(`/api/children/${card.dataset.id}/sources`, { body: { sources: sel.value } });
    say(`${card.querySelector('strong').textContent}'s game now uses: ${Sources.level(sel.value).name}.`);
  } catch (err) { say(err.message, 'error'); }
});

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

// Ethiopian Bible: pick a chapter from the list.
$('#lib-body').addEventListener('change', (e) => {
  if (e.target.id !== 'eth-ch') return;
  reader.eth.chapter = Number(e.target.value);
  reader.eth.hl = null;
  renderReader();
});


// ---------- friends and visiting (Step 7) ----------

let friendsData = null;
let visitMap = null;
let visitData = null;

function badge(id, n) {
  const b = $(id);
  b.textContent = n || '';
  b.classList.toggle('hidden', !n);
}

async function refreshBadges() {
  try {
    const f = await api('/api/friends');
    badge('#friends-badge', f.incoming.filter((r) => r.canAccept).length);
    if (me && me.accountType === 'adult') {
      const fam = await api('/api/family/friends');
      badge('#family-badge', fam.approve.length);
    }
  } catch (e) { /* not important */ }
}
setInterval(() => { if (me && !document.hidden) refreshBadges(); }, 60000);

async function loadFriends() {
  $('#fr-list').innerHTML = '<div class="card"><p class="muted">Loading…</p></div>';
  try {
    friendsData = await api('/api/friends');
    renderFriends();
  } catch (err) { $('#fr-list').innerHTML = ''; say(err.message, 'error'); }
}

function renderFriends() {
  const f = friendsData;
  $('#fr-code').textContent = f.code;
  $('#fr-count').textContent = `${f.friends.length} of ${f.limit}`;
  badge('#friends-badge', f.incoming.filter((r) => r.canAccept).length);
  const reqs = [
    ...f.incoming.map((r) => `
      <div class="fr-req" data-id="${r.id}">
        <div><strong>${esc(r.name)}</strong> wants to be friends${r.waitingFor ? ` <span class="muted">· waiting for ${esc(r.waitingFor)} to approve</span>` : ''}</div>
        <div class="acts">${r.canAccept ? '<button class="btn small primary" data-act="accept">Accept</button>' : ''}<button class="btn small" data-act="remove" data-msg="decline">Decline</button></div>
      </div>`),
    ...f.outgoing.map((r) => `
      <div class="fr-req" data-id="${r.id}">
        <div>Request to <strong>${esc(r.name)}</strong> <span class="muted">· waiting for ${esc(r.waitingFor)}</span></div>
        <div class="acts"><button class="btn small" data-act="remove" data-msg="cancel">Cancel</button></div>
      </div>`),
  ];
  $('#fr-requests').innerHTML = reqs.length ? `<div class="card"><h3>Requests</h3><div class="list">${reqs.join('')}</div></div>` : '';
  $('#fr-list').innerHTML = `<div class="card"><h3>Your friends</h3>${f.friends.length
    ? `<div class="fr-grid">${f.friends.map((p) => `
        <div class="fr-card" data-id="${p.id}" data-user="${p.userId}">
          <div><h3>${esc(p.name)}</h3><div class="muted">${p.settlement ? esc(p.settlement) : 'No settlement yet'}${p.year ? ` · Year ${p.year}` : ''}</div></div>
          ${p.chapter ? `<div class="muted">Story: ${esc(p.chapter)}</div>` : ''}
          ${p.settlement ? `<div class="score-line">🏆 <b>${(p.score || 0).toLocaleString()}</b> pts · ⭐ ${p.stars || 0}/${p.maxStars || 0} · 🏅 ${p.badges || 0} badges · ${esc((p.difficulty || 'normal')[0].toUpperCase() + (p.difficulty || 'normal').slice(1))}</div>` : ''}
          <div class="nums">
            <div><strong>${p.points ?? 0}</strong><span>points</span></div>
            <div><strong>${p.discovered ?? 0}/${p.totalEntries ?? 0}</strong><span>discovered</span></div>
            <div><strong>${p.solved ?? 0}/${p.totalChallenges ?? 0}</strong><span>challenges</span></div>
          </div>
          <div class="acts">
            <button class="btn small primary" data-act="visit" ${p.settlement ? '' : 'disabled'}>Visit</button>
            <button class="btn small danger" data-act="remove" data-msg="unfriend">Remove</button>
          </div>
        </div>`).join('')}</div>`
    : '<p class="muted">No friends yet. Share your friend code, or type in a friend\'s code above.</p>'}</div>`;
}

$('#form-friend').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target; busy(f, true);
  try {
    const r = await api('/api/friends', { body: { code: f.code.value } });
    f.reset();
    say(r.message);
    loadFriends();
  } catch (err) { say(err.message, 'error'); }
  busy(f, false);
});

$('#fr-copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(me.friendCode); say('Friend code copied.'); }
  catch (e) { say('Could not copy. Your code is ' + me.friendCode, 'error'); }
});

$('#view-friends').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const box = btn.closest('[data-id]');
  const id = box.dataset.id;
  const name = box.querySelector('strong, h3').textContent;
  try {
    if (btn.dataset.act === 'accept') {
      await api(`/api/friends/${id}/accept`, { method: 'POST' });
      say(`You and ${name} are now friends.`);
    } else if (btn.dataset.act === 'remove') {
      const ask = { decline: `Decline the request from ${name}?`, cancel: `Cancel your request to ${name}?`, unfriend: `Remove ${name} from your friends? You can add each other again later.` }[btn.dataset.msg];
      if (!confirm(ask)) return;
      await api(`/api/friends/${id}`, { method: 'DELETE' });
    } else if (btn.dataset.act === 'visit') {
      return openVisit(box.dataset.user);
    }
    loadFriends();
  } catch (err) { say(err.message, 'error'); }
});

// ----- visiting -----

function closeVisit() {
  $('#visit').classList.add('hidden');
  $('#friends-home').classList.remove('hidden');
  visitData = null;
}

async function openVisit(userId) {
  try {
    visitData = await api(`/api/visit/${userId}`);
  } catch (err) { say(err.message, 'error'); return; }
  const v = visitData, s = v.settlement, g = s.game, c = g.calendar;
  $('#friends-home').classList.add('hidden');
  $('#visit').classList.remove('hidden');
  window.scrollTo(0, 0);
  $('#visit-title').textContent = `Visiting ${s.name}`;
  $('#visit-sub').textContent = `${v.name}'s settlement · Year ${c.year} · ${c.month}`;
  $('#visit-tile').innerHTML = '<strong>Tap the map to look around</strong><span class="muted">You can look, but not change anything.</span>';
  if (!visitMap) visitMap = createMapView();
  visitMap.mount($('#visit-map'), s.map, showVisitTile);
  visitMap.setGame(g);
  renderVisitBody();
}

function showVisitTile(x, y) {
  const t = visitMap.describe(x, y);
  const parts = [`<strong>${esc(t.terrain)}</strong>`];
  if (t.building) {
    const b = t.building;
    const label = rules && rules.buildings[b.type] ? rules.buildings[b.type].name : b.type;
    parts.push(`<span>${esc(label)}${b.done ? '' : ' (being built)'}${b.crop && b.crop.type ? ` · ${esc(b.crop.type)}, ${esc(b.crop.stage)}` : ''}</span>`);
  } else if (t.isCamp) {
    parts.push(`<span>${esc(visitData.name)}'s family camp</span>`);
  } else if (t.feature) {
    parts.push(`<span>${esc(t.feature)}</span>`);
  }
  parts.push(`<span class="muted">${esc(t.terrainNote)}</span>`);
  $('#visit-tile').innerHTML = parts.join('');
}

function renderVisitBody() {
  const v = visitData, g = v.settlement.game, p = v.profile, mine = v.mine || {};
  const people = (g.households || []).flatMap((h) => h.members || []);
  const built = (g.buildings || []).filter((b) => b.done);
  const count = (type) => built.filter((b) => b.type === type).length;
  const row = (label, a, b) => `<tr><td>${label}</td><td class="${a > b ? 'lead' : ''}">${a}</td><td class="${b > a ? 'lead' : ''}">${b}</td></tr>`;
  const groups = [['people', 'People'], ['places', 'Places'], ['life', 'Daily life'], ['timeline', 'Timeline']];
  const entries = (cat) => p.entries.filter((e) => e.cat === cat);
  $('#visit-body').innerHTML = `
    <div class="card">
      <h3>The settlement</h3>
      <div class="stats">
        <div class="stat"><span>People</span><strong>${people.length}</strong></div>
        <div class="stat"><span>Households</span><strong>${(g.households || []).length}</strong></div>
        <div class="stat"><span>Homes · fields · pens</span><strong>${count('shelter')} · ${count('field')} · ${count('pen')}</strong></div>
        <div class="stat"><span>Flock</span><strong>🐑 ${g.flock ? g.flock.sheep : 0} · 🐐 ${g.flock ? g.flock.goats : 0}</strong></div>
        <div class="stat"><span>Story chapter</span><strong>${esc(v.chapter || '—')}</strong></div>
      </div>
      ${people.length ? `<p class="muted" style="margin-top:10px">Living here: ${people.map((m) => esc(m.name)).join(', ')}</p>` : ''}
    </div>
    <div class="card">
      <h3>Bible history: you and ${esc(v.name)}</h3>
      <table class="compare">
        <thead><tr><th></th><th>You</th><th>${esc(v.name)}</th></tr></thead>
        <tbody>
          ${row('Knowledge points', mine.points || 0, p.points)}
          ${row(`Discovered (of ${p.totalEntries})`, mine.discovered || 0, p.discovered)}
          ${row(`Challenges solved (of ${p.totalChallenges})`, mine.solved || 0, p.solved)}
        </tbody>
      </table>
    </div>
    <div class="card">
      <h3>What ${esc(v.name)} has discovered</h3>
      <p class="muted">Tap a reference to read it in your Library.</p>
      ${groups.map(([cat, label]) => entries(cat).length ? `
        <h4>${label}</h4>
        <div class="found-list">${entries(cat).map((e) => `
          <div class="found"><span class="tag ${e.label}">${LABEL_NAME[e.label]}</span><strong>${esc(e.title)}</strong><div class="refs">${linkRefs(e.refs)}</div></div>`).join('')}</div>` : '').join('')}
      ${p.timeline.length ? `
        <h4>Their timeline</h4>
        <table class="visit-tl"><tbody>${p.timeline.map((t) => `
          <tr><td class="yr">Year ${esc(t.year)}</td><td>${esc(t.event)}<div class="muted">${linkRefs(t.scripture)}${t.tradition && t.tradition !== '—' ? ` · ${linkRefs(t.tradition)}` : ''}</div></td></tr>`).join('')}</tbody></table>` : ''}
    </div>`;
}

$('#visit-back').addEventListener('click', () => { closeVisit(); loadFriends(); });
$('#vzoom-in').addEventListener('click', () => visitMap && visitMap.zoomIn());
$('#vzoom-out').addEventListener('click', () => visitMap && visitMap.zoomOut());
$('#vmap-home').addEventListener('click', () => visitMap && visitMap.home());
$('#visit-body').addEventListener('click', (e) => {
  const ref = e.target.closest('a.ref');
  if (!ref) return;
  e.preventDefault();
  pointReader(ref);
  show('library');
});

// ----- parents approve their children's friends -----

async function loadFamilyFriends() {
  const box = $('#family-friends');
  box.innerHTML = '<p class="muted">Loading…</p>';
  try {
    const { approve, active } = await api('/api/family/friends');
    badge('#family-badge', approve.length);
    const items = [
      ...approve.map((r) => `
        <div class="fr-req" data-id="${r.id}">
          <div>${r.sent ? `<strong>${esc(r.child)}</strong> wants to add <strong>${esc(r.other)}</strong>` : `<strong>${esc(r.other)}</strong> wants to be friends with <strong>${esc(r.child)}</strong>`}</div>
          <div class="acts"><button class="btn small primary" data-act="approve">Approve</button><button class="btn small" data-act="deny">Say no</button></div>
        </div>`),
      ...active.map((r) => `
        <div class="fr-req" data-id="${r.id}">
          <div><strong>${esc(r.child)}</strong> and <strong>${esc(r.other)}</strong> are friends</div>
          <div class="acts"><button class="btn small danger" data-act="deny">Remove</button></div>
        </div>`),
    ];
    box.innerHTML = items.length ? items.join('') : '<p class="muted">No friend requests for your children.</p>';
  } catch (err) { box.innerHTML = ''; say(err.message, 'error'); }
}

$('#family-friends').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const id = btn.closest('[data-id]').dataset.id;
  try {
    if (btn.dataset.act === 'approve') {
      const r = await api(`/api/family/friends/${id}/approve`, { method: 'POST' });
      say(r.message);
    } else {
      if (!confirm('Remove this friend request or friendship?')) return;
      await api(`/api/friends/${id}`, { method: 'DELETE' });
    }
    loadFamilyFriends();
  } catch (err) { say(err.message, 'error'); }
});

$('#watch-creation').addEventListener('click', () => playCreation(false));
$('#watch-flood').addEventListener('click', () => playFlood(false));


// ---------- sound (sound.js) ----------

// Save a sound change (from a 🔊 button) and apply it right away.
async function savePrefs(change) {
  Sound.set(change);
  if (me) me.prefs = { ...Sound.prefs };
  try { await api('/api/prefs', { body: change }); } catch (e) { /* kept on this device for now */ }
}

function showSoundBtn() {
  $('#sound-btn').textContent = Sound.prefs.sound ? '🔊' : '🔇';
  $('#sound-btn').title = Sound.prefs.sound ? 'Sound is on' : 'Sound is off';
}
Sound.onChange(showSoundBtn);
$('#sound-btn').addEventListener('click', () => {
  savePrefs({ sound: !Sound.prefs.sound });
  if (Sound.prefs.sound) setTimeout(() => Sound.play('tap'), 50);
});

const settingsForm = $('#form-settings');
settingsForm.volume.addEventListener('input', (e) => {
  $('#vol-out').textContent = e.target.value;
  Sound.set({ volume: Number(e.target.value) }); // hear the change before saving
});
settingsForm.volume.addEventListener('change', () => Sound.play('built'));


// ---------- 👪 People cards (like the Farm Game's tractor cards) ----------
// Each person (later, each household) has a card. Move it to a place, hand it a tool,
// and pick its work there. Field and pen cards on the map show who is there.

const PLACE_COLOR = { camp: '#7a5a3a', woods: '#2f6b34', stones: '#6b6b6b', field: '#a16207', pen: '#6b4a2b', orchard: '#6d3f7a', forge: '#7c2d12', site: '#64748b', auto: '#3b6e8f' };
const placeColor = (p) => (p.done === false ? PLACE_COLOR.site : PLACE_COLOR[p.type] || '#64748b');
const placeIcon = (p) => (p.done === false ? '🏗' : { camp: '🏕', woods: '🌲', stones: '🧱', field: '🌾', pen: '🐑', orchard: '🍇', forge: '⚒', auto: '🏡' }[p.type] || '🏗');
let homeView = (() => { try { return localStorage.getItem('bc_view') || 'people'; } catch (e) { return 'people'; } })();

function setHomeView(v) {
  homeView = v;
  try { localStorage.setItem('bc_view', v); } catch (e) { /* fine */ }
  $$('#home-views button').forEach((b) => b.classList.toggle('on', b.dataset.hv === v));
  $('#people-view').classList.toggle('hidden', v !== 'people');
  $('#flock-view').classList.toggle('hidden', v !== 'flock');
  $('#map-view').classList.toggle('hidden', v !== 'map');
  if (v === 'map') MapView.redraw();
}
$('#home-views').addEventListener('click', (e) => { const b = e.target.closest('[data-hv]'); if (b) setHomeView(b.dataset.hv); });
setHomeView(homeView);

const toolInfo = (kind) => rules.tools[kind];
function personIcon(w) {
  if (w.kind === 'team') return '🏠';
  if (w.age < 14 && !w.created) return w.sex === 'f' ? '👧' : '👦';
  return w.sex === 'f' ? '👩' : '👨';
}

// One card. compact = the smaller card in the map's panel.
function crewCard(w, compact) {
  const g = gameState;
  const color = w.rate <= 0 ? '#94a3b8' : w.job ? '#16a34a' : '#d97706';
  const sub = w.kind === 'team'
    ? `Men and boys · work like ${w.rate % 1 ? w.rate.toFixed(1) : w.rate} ${w.rate === 1 ? 'person' : 'people'}${w.women ? ` · ${w.women} women and girls keep their camp` : ''}`
    : `Age ${w.age}${w.created ? ' (created)' : ''}${w.role ? ' · ' + w.role : ''}`;
  let h = `<div class="tc pc" ${w.rate > 0 ? 'draggable="true"' : ''} data-who="${w.id}" style="--c:${color}">
    <div class="t">${personIcon(w)} ${esc(w.name)}</div><div class="d">${esc(sub)}</div>`;
  if (w.auto) return h + autoCardBody(w) + '</div>';
  if (w.rate <= 0) return h + `<div class="m"><span class="tmr t-grey">${w.kind === 'team' ? 'No men or boys old enough to work yet' : `Too young to work · helps from age ${rules.workAge}`}</span></div></div>`;
  if (w.speed < 1) h += `<div class="m"><span class="tmr t-grey" title="People slow down after 150 years in the game (a game rule)">🐢 Speed ${Math.round(w.speed * 100)}%: slower with the years · Auto is an option</span></div>`;
  if (w.rate < 1 && w.kind === 'person') h += '<div class="m"><span class="tmr t-grey">Young helper · half pace</span></div>';
  // the tool it carries (drop a tool here)
  h += w.tool
    ? `<div class="hitch" data-drop-tool="${w.id}">🔗 ${toolInfo(w.tool.kind).icon} ${esc(toolInfo(w.tool.kind).name)}<button type="button" data-untool="${w.tool.id}" title="Put it back at the camp">✕</button></div>`
    : `<div class="hitch empty" data-drop-tool="${w.id}">No tool · drag one here${toolsAtCamp().length ? '' : ''}</div>`;
  // what it is doing
  if (w.waitingMeal) h += `<div class="m"><span class="tmr t-orange">🍲 Waiting at the camp: no food is ready${gameState.status && gameState.status.cooks && !gameState.jobs.some((j) => j.kind === 'camp' && j.worker) ? ' (cooking it himself, slowly)' : ''}</span></div>`;
  else if (w.eating) h += '<div class="m"><span class="tmr t-blue">🍲 Back at the camp for a meal</span></div>';
  else if (w.job && w.place !== 'camp' && w.away > 0) h += `<div class="m"><span class="tmr t-grey">Out ${w.away} of ${rules.awayDays} days before a meal at camp</span></div>`;
  if (w.job) {
    const pct = Math.floor(w.job.progress * 100);
    h += `<div class="jobline"><span>${esc(jobName(w.job))}</span>${['keep', 'night', 'camp'].includes(w.job.kind) ? '<span class="tmr">ongoing</span>' : `<span class="dbar"><i style="width:${pct}%"></i></span><span class="wpct">${pct}%</span>`}
      <button type="button" data-stop="${w.id}">✕ Stop</button></div>`;
  } else {
    h += `<div class="m"><span class="tmr t-orange">💤 Idle at the ${esc(w.placeName.toLowerCase())}</span></div>`;
  }
  // work that can be done here
  if (!w.job && w.options.length) {
    h += `<div class="mjobs">${w.options.map((o, i) => `<div class="mjob"><button type="button" class="${o.ok ? 'primary' : ''}" data-start="${i}" ${o.ok ? '' : 'disabled'}>▶ ${esc(o.label)}${o.days ? ` <small>⏱ ${o.days < 1 ? 'under a day' : Math.ceil(o.days) + ' day' + (Math.ceil(o.days) > 1 ? 's' : '')}</small>` : ''}</button></div>${o.ok || !o.why ? '' : `<div class="mhint">${esc(o.why)}</div>`}`).join('')}</div>`;
  } else if (!w.job) {
    h += '<div class="mhint">Nothing to do here right now. Move to another place.</div>';
  }
  // move and tool pickers (handy on a phone)
  if (!compact) {
    const atCamp = toolGroups();
    h += `<div class="pickers">
      <label>📍 Move to <select data-move="${w.id}">${g.places.map((p) => `<option value="${p.id}" ${p.id === w.place ? 'selected' : ''}>${placeIcon(p)} ${esc(p.name)}</option>`).join('')}</select></label>
      ${atCamp.length ? `<label>🔗 Take <select data-take="${w.id}"><option value="">—</option>${atCamp.map((t) => `<option value="${t.id}">${toolInfo(t.kind).icon} ${esc(toolInfo(t.kind).name)}${t.count > 1 ? ` (${t.count})` : ''}</option>`).join('')}</select></label>` : ''}
    </div>`;
  }
  return h + '</div>';
}

// A card on Auto: no jobs to plan. Shows their speed, how long they've been on their own,
// and the latest line of their family journal.
function autoCardBody(w) {
  const last = (w.journal || [])[0];
  return `<div class="m"><span class="tmr t-blue">🏡 On their own${w.autoSince !== undefined ? ` since year ${w.autoSince}` : ''}${w.speed < 1 ? ` · speed ${Math.round(w.speed * 100)}%` : ''}</span></div>
    ${last ? `<div class="auto-last">📖 Year ${last.year}: ${esc(srcText(last.text))}</div>` : '<div class="auto-last muted">Their journal begins this year.</div>'}
    <div class="auto-btns"><button type="button" class="btn small" data-journal="${w.id}">📖 Family journal</button>
    <button type="button" class="btn small" data-send="${w.id}" data-place="camp">↩ Back to the camp</button></div>`;
}

function sheavesChip() {
  const r = gameState.resources, n = Math.floor((r.barleySheaves || 0) + (r.wheatSheaves || 0));
  return n ? `<span class="cnt-orange">🌾 ${n} sheaves waiting: thresh and winnow them at the camp</span>` : '';
}

// Food made ready at the camp, for the People board.
function mealChip() {
  const st = gameState.status;
  if (!st) return '';
  let h = '';
  if (st.hungry) h += '<span class="cnt-red">🍲 Hungry! Not enough food</span>';
  else if (gameState.ark) h += '<span class="cnt-ok">🍲 In the ark the family eats sparingly from the stores</span>';
  else if (!st.cooks) h += '<span class="cnt-orange">🍲 No one is cooking · people eat raw food and work slower</span>';
  else h += `<span class="${st.mealDays ? 'cnt-ok' : 'cnt-orange'}">🍲 Food ready for ${st.mealDays} day${st.mealDays === 1 ? '' : 's'}</span>`;
  if (st.littleOnesAlone) h += '<span class="cnt-orange">👶 The little ones need someone at the camp</span>';
  return h;
}

// The flock's watch, for the People board.
function flockChip() {
  const w = gameState.status && gameState.status.watch;
  if (!w || !(gameState.flock.sheep + gameState.flock.goats)) return '';
  if (w.kept) return '<span class="cnt-ok">🐑 Every herd is safe</span>';
  if (w.danger) return `<span class="cnt-red">🐺 Wild animals are taking the flock! Keep it with a shepherd’s staff 🦯</span>`;
  if (w.warning) return `<span class="cnt-orange">🐑 No one is keeping the flock · danger in ${w.daysLeft} days</span>`;
  return `<span>🐑 Flock unwatched · safe for ${w.daysLeft} more days</span>`;
}

const toolsAtCamp = () => (gameState.tools || []).filter((t) => !t.holder);
// Tools at the camp grouped by kind: one card each, with how many there are.
function toolGroups() {
  const groups = [];
  for (const t of toolsAtCamp()) {
    const g = groups.find((x) => x.kind === t.kind);
    if (g) g.count++; else groups.push({ kind: t.kind, id: t.id, count: 1 });
  }
  return groups;
}

function renderCrew() {
  const g = gameState;
  if (!g || !g.crew || !rules.tools) return;
  const able = g.crew.filter((w) => w.rate > 0), idle = able.filter((w) => !w.job);
  $('#crew-counts').innerHTML = `<span>👷 ${able.length - idle.length} of ${able.length} working</span>` +
    (idle.length ? `<span class="cnt-orange">💤 Idle: ${idle.map((w) => esc(w.name)).join(', ')}</span>` : '<span class="cnt-ok">✓ Everyone is busy</span>') +
    mealChip() + flockChip() + sheavesChip();
  badge('#idle-badge', idle.length);
  const tools = toolGroups();
  $('#tool-tray').innerHTML = `<span class="tray-label">🧰 Tools at the camp</span>` + (tools.length
    ? tools.map((t) => `<div class="tc toolc" draggable="true" data-tool="${t.id}" style="--c:#8a6a3a" title="Drag onto a person to hand over one"><div class="t">${toolInfo(t.kind).icon} ${esc(toolInfo(t.kind).name)}<span class="tool-count" aria-label="${t.count} at the camp">${t.count}</span></div><div class="d">For ${esc(toolInfo(t.kind).use)}</div></div>`).join('')
    : '<span class="muted">None. Every tool is being carried. Make more at the camp.</span>');
  const board = $('#crew-board'), keep = board.scrollLeft;
  board.innerHTML = g.places.map((p) => {
    const here = g.crew.filter((w) => w.place === p.id);
    return `<section class="col" data-col="${p.id}" style="--c:${placeColor(p)}">
      <div class="colhead"><div><b>${placeIcon(p)} ${esc(p.name.toUpperCase())}</b><small>${esc(p.note || '')}${p.note ? ' · ' : ''}${here.length || 'nobody'} here</small></div></div>
      <div class="cards">${here.map((w) => crewCard(w)).join('') || '<div class="empty">—</div>'}</div></section>`;
  }).join('');
  board.scrollLeft = keep;
}

// The place a map tile belongs to, if people can work there.
function placeForTile(t) {
  if (!t) return null;
  if (t.isCamp) return 'camp';
  if (t.building) return (t.building.done && !['field', 'pen', 'orchard', 'forge'].includes(t.building.type)) ? null : `b${t.building.id}`;
  if (t.job && t.job.kind === 'gather') return t.job.type === 'R' ? 'stones' : 'woods';
  if (t.featureCode === 'T' || t.featureCode === 'U') return 'woods';
  if (t.featureCode === 'R') return 'stones';
  return null;
}

// The map's panel: the cards of people at this place, and who could be sent.
function crewAtTile(t) {
  const place = placeForTile(t);
  if (!place || !gameState.crew) return;
  const here = gameState.crew.filter((w) => w.place === place);
  const others = gameState.crew.filter((w) => w.place !== place && w.rate > 0);
  const p = gameState.places.find((x) => x.id === place);
  $('#tile-actions').insertAdjacentHTML('beforeend', `
    <div class="tile-crew">
      ${here.length ? `<div class="tile-crew-cards">${here.map((w) => crewCard(w, true)).join('')}</div>` : `<div class="muted">Nobody is at the ${esc((p ? p.name : 'place').toLowerCase())}.</div>`}
      ${others.length ? `<div class="send-row"><span>Send here:</span>${others.map((w) => `<button type="button" class="btn small" data-send="${w.id}" data-place="${place}">${personIcon(w)} ${esc(w.name)}${w.tool ? ' ' + toolInfo(w.tool.kind).icon : ''}${w.job ? ' <small>(busy)</small>' : ''}</button>`).join('')}</div>` : ''}
    </div>`);
}

// Clicks on cards, wherever they are (board or map panel). Returns true if handled.
function crewClick(e) {
  if (Date.now() - drag.dropped < 400) return true;
  const start = e.target.closest('[data-start]');
  if (start) {
    const who = start.closest('[data-who]').dataset.who;
    const w = gameState.crew.find((x) => x.id === who), o = w && w.options[Number(start.dataset.start)];
    if (o) act('/api/game/start', { who, work: o.work, crop: o.crop, tool: o.tool, job: o.job, chore: o.chore, craft: o.craft });
    return true;
  }
  const stop = e.target.closest('[data-stop]');
  if (stop) { act('/api/game/stop', { who: stop.dataset.stop }); return true; }
  const jr = e.target.closest('[data-journal]');
  if (jr) { openStory(`journal:${jr.dataset.journal}`, true); return true; }
  const un = e.target.closest('[data-untool]');
  if (un) { act('/api/game/tool', { tool: Number(un.dataset.untool), who: null }); return true; }
  const send = e.target.closest('[data-send]');
  if (send) {
    const w = gameState.crew.find((x) => x.id === send.dataset.send);
    if (w && w.job && !confirm(`${w.name} is busy (${jobName(w.job)}). Stop that and go?`)) return true;
    act('/api/game/move', { who: send.dataset.send, place: send.dataset.place }).then((ok) => { if (ok) Sound.play('tap'); });
    return true;
  }
  return false;
}
$('#crew-board').addEventListener('click', crewClick);
$('#people-view').addEventListener('change', (e) => {
  const mv = e.target.closest('[data-move]');
  if (mv) {
    const w = gameState.crew.find((x) => x.id === mv.dataset.move);
    if (w && w.job && !confirm(`${w.name} is busy (${jobName(w.job)}). Stop that and go?`)) { mv.value = w.place; return; }
    act('/api/game/move', { who: mv.dataset.move, place: mv.value });
  }
  const tk = e.target.closest('[data-take]');
  if (tk && tk.value) act('/api/game/tool', { tool: Number(tk.value), who: tk.dataset.take });
});

// Dragging: a person onto a column (move), or a tool onto a person (hand it over).
// Mouse: drag and drop. Finger: press and hold, then drag (the Farm Game way).
function setDrag(c) {
  if (c.dataset.herd) { drag.kind = 'herd'; drag.id = `${c.dataset.herd}|${c.dataset.from}`; }
  else if (c.dataset.tool) { drag.kind = 'tool'; drag.id = c.dataset.tool; }
  else { drag.kind = 'who'; drag.id = c.dataset.who; }
}
const drag = { kind: null, id: null, timer: null, ghost: null, x0: 0, y0: 0, x: 0, y: 0, dropped: 0, scroll: 0 };
function dropTarget(el) {
  if (!el) return null;
  if (drag.kind === 'tool') return el.closest('#people-view [data-who]');
  if (drag.kind === 'herd') return el.closest('#flock-board [data-hcol]');
  return el.closest('#crew-board [data-col]');
}
function doDrop(target) {
  const id = drag.id, kind = drag.kind;
  drag.id = null; drag.kind = null; drag.dropped = Date.now();
  $$('.dragging, .drop').forEach((x) => x.classList.remove('dragging', 'drop'));
  if (!target) return;
  if (kind === 'herd') {
    const [herd, from] = id.split('|');
    if (target.dataset.hcol !== from) act('/api/game/herd', { kind: herd, from, to: target.dataset.hcol, n: 999 }).then((ok) => ok && Sound.play(herd === 'goats' ? 'goat' : 'sheep'));
    return;
  }
  if (kind === 'tool') act('/api/game/tool', { tool: Number(id), who: target.dataset.who }).then((ok) => ok && Sound.play('tap'));
  else if (target.dataset.col !== (gameState.crew.find((w) => w.id === id) || {}).place) {
    const w = gameState.crew.find((x) => x.id === id);
    if (w && w.job && !confirm(`${w.name} is busy (${jobName(w.job)}). Stop that and go?`)) return;
    act('/api/game/move', { who: id, place: target.dataset.col }).then((ok) => ok && Sound.play('tap'));
  }
}
const pv = $('#view-home'); // people cards, tools and herd cards all drag inside the home page
pv.addEventListener('dragstart', (e) => {
  const c = e.target.closest('[data-who][draggable], [data-tool], [data-herd]');
  if (!c) return;
  setDrag(c);
  c.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', drag.id);
});
pv.addEventListener('dragend', () => { $$('.dragging, .drop').forEach((x) => x.classList.remove('dragging', 'drop')); });
pv.addEventListener('dragover', (e) => {
  if (!drag.kind) return;
  const t = dropTarget(e.target); if (!t) return;
  e.preventDefault();
  $$('.drop').forEach((x) => x !== t && x.classList.remove('drop')); t.classList.add('drop');
});
pv.addEventListener('drop', (e) => { if (!drag.kind) return; const t = dropTarget(e.target); if (!t) return; e.preventDefault(); doDrop(t); });
pv.addEventListener('touchstart', (e) => {
  const c = e.target.closest('[data-who][draggable], [data-tool], [data-herd]');
  if (!c || e.touches.length > 1 || e.target.closest('button, select, label, input')) return;
  const t = e.touches[0]; drag.x0 = t.clientX; drag.y0 = t.clientY;
  drag.timer = setTimeout(() => {
    setDrag(c);
    c.classList.add('dragging');
    const g = c.cloneNode(true); g.className = 'tc ghost'; g.style.width = Math.min(260, c.offsetWidth) + 'px';
    document.body.appendChild(g); drag.ghost = g;
    g.style.left = drag.x0 - 30 + 'px'; g.style.top = drag.y0 - 20 + 'px';
    if (navigator.vibrate) navigator.vibrate(30);
  }, 450);
}, { passive: true });
pv.addEventListener('touchmove', (e) => {
  const t = e.touches[0];
  if (!drag.ghost) { if (Math.hypot(t.clientX - drag.x0, t.clientY - drag.y0) > 10) { clearTimeout(drag.timer); drag.timer = null; } return; }
  e.preventDefault();
  drag.ghost.style.left = t.clientX - 30 + 'px'; drag.ghost.style.top = t.clientY - 20 + 'px';
  drag.x = t.clientX; drag.y = t.clientY; hilite();
  // near the edges the board keeps scrolling, so far columns can be reached
  if (!drag.scroll) {
    const step = () => {
      if (!drag.ghost) { drag.scroll = 0; return; }
      const b = drag.kind === 'herd' ? $('#flock-board') : $('#crew-board'), r = b.getBoundingClientRect();
      const d = drag.x > r.right - 50 ? 14 : drag.x < r.left + 50 ? -14 : 0;
      if (d) { b.scrollLeft += d; hilite(); }
      drag.scroll = requestAnimationFrame(step);
    };
    drag.scroll = requestAnimationFrame(step);
  }
}, { passive: false });
function hilite() {
  drag.ghost.style.display = 'none';
  const t = dropTarget(document.elementFromPoint(drag.x, drag.y));
  drag.ghost.style.display = '';
  $$('.drop').forEach((x) => x !== t && x.classList.remove('drop'));
  if (t) t.classList.add('drop');
}
pv.addEventListener('touchend', (e) => {
  clearTimeout(drag.timer); drag.timer = null;
  if (!drag.ghost) return;
  const t = e.changedTouches[0];
  drag.ghost.remove(); drag.ghost = null; cancelAnimationFrame(drag.scroll); drag.scroll = 0;
  doDrop(dropTarget(document.elementFromPoint(t.clientX, t.clientY)));
});

// Where each card stands on the map.
function peopleOnMap() {
  const g = gameState, map = MapView.map;
  if (!g || !g.crew || !map) return [];
  const near = (codes) => {
    let best = null, bd = Infinity;
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
      if (!codes.includes(map.features[y * map.w + x])) continue;
      const d = Math.abs(x - map.start.x) + Math.abs(y - map.start.y);
      if (d < bd) { bd = d; best = { x, y }; }
    }
    return best || map.start;
  };
  return g.crew.map((w) => {
    let at = map.start;
    const job = g.jobs.find((j) => j.worker === w.id);
    if (w.eating) at = map.start;
    else if (job) at = { x: job.x, y: job.y };
    else if (w.place === 'woods') at = near('TU');
    else if (w.place === 'stones') at = near('R');
    else if (w.place.startsWith('b')) { const b = g.buildings.find((k) => `b${k.id}` === w.place); if (b) at = { x: b.x, y: b.y }; }
    return { x: at.x, y: at.y, name: w.name, kind: w.kind, sex: w.sex, young: w.rate < 1 && w.kind === 'person', working: !!job && !w.eating };
  });
}


// ---------- 🐑 Flock board (Stage B): herds by place ----------

function renderFlock() {
  const g = gameState;
  if (!g || !g.herds) return;
  const total = g.flock.sheep + g.flock.goats;
  const risky = g.herds.filter((h) => h.sheep + h.goats > 0 && h.safety !== 'safe');
  const bare = g.herds.filter((h) => h.sheep + h.goats > 0 && h.grazeLabel !== 'good');
  $('#flock-counts').innerHTML = `<span>🐑 ${g.flock.sheep} sheep · 🐐 ${g.flock.goats} goats${g.flock.cattle ? ` · 🐄 ${g.flock.cattle} cattle` : ''}</span>` +
    (risky.length ? `<span class="${risky.some((h) => h.danger) ? 'cnt-red' : 'cnt-orange'}">🐺 Not safe at night: ${risky.map((h) => esc(h.name)).join(', ')}</span>` : (total ? '<span class="cnt-ok">✓ Every herd is safe</span>' : '')) +
    (bare.length ? `<span class="cnt-orange">🌿 Grazing ${bare.map((h) => `${h.grazeLabel} at ${esc(h.name)}`).join(', ')}</span>` : '');
  badge('#flock-badge', risky.filter((h) => h.danger).length + bare.filter((h) => h.grazeLabel === 'bare').length);
  const nameOf = (id) => ((g.crew || []).find((w) => w.id === id) || {}).name || '';
  const board = $('#flock-board'), keep = board.scrollLeft;
  board.innerHTML = g.herds.map((h) => {
    const color = h.id === 'camp' ? '#7a5a3a' : '#6b4a2b';
    const safe = { safe: '✓ safe', day: 'kept by day only', open: 'no one keeping it' }[h.safety];
    const grazeColor = h.grazeLabel === 'good' ? '#16a34a' : h.grazeLabel === 'thin' ? '#d97706' : '#b91c1c';
    const ICON = { sheep: '🐑', goats: '🐐', cattle: '🐄' }, NOTE = { sheep: 'Wool, some milk', goats: 'Most of the milk', cattle: 'Milk; a yoke of oxen plows twice as fast. Each takes the room of two sheep.' };
    const cards = ['sheep', 'goats', 'cattle'].filter((k) => h[k] > 0).map((k) => `
      <div class="tc hc" draggable="true" data-herd="${k}" data-from="${h.id}" data-count="${h[k]}" style="--c:${{ sheep: '#a3a3a3', goats: '#8a6a3a', cattle: '#7a4b2a' }[k]}">
        <div class="t">${ICON[k]} ${h[k]} ${k}</div>
        <div class="d">${NOTE[k]}</div>
        ${g.herds.length > 1 ? `<div class="pickers"><label>Move <input type="number" min="1" max="${h[k]}" value="${h[k]}" data-n> to
          <select data-to>${g.herds.filter((x) => x.id !== h.id).map((x) => `<option value="${x.id}">${esc(x.name)} (${x.space - x.used} room)</option>`).join('')}</select></label>
          <button type="button" class="btn small" data-herd-move>Move</button></div>` : ''}
      </div>`).join('');
    const keepers = h.keepers.map((k) => `<span class="tmr">${k.kind === 'night' ? '🌙 Night watch' : '🦯 By day'}: ${esc(nameOf(k.who))}</span>`).join(' ');
    return `<section class="col" data-hcol="${h.id}" style="--c:${color}">
      <div class="colhead"><div><b>${h.id === 'camp' ? '🏕' : '🐑'} ${esc(h.name.toUpperCase())}</b>
        <small>${h.used} of ${h.space} room · ${h.water ? 'water nearby' : 'no water nearby'}${h.repair !== null ? ` · walls ${h.repair}%` : ''}</small></div></div>
      <div class="cards">
        <div class="graze"><span>Grazing: <b style="color:${grazeColor}">${h.grazeLabel}</b></span><span class="dbar"><i style="width:${h.graze}%;background:${grazeColor}"></i></span></div>
        <div class="m"><span class="tmr ${h.safety === 'safe' ? '' : h.danger ? 't-red' : 't-orange'}">${h.sheep + h.goats ? safe : 'empty'}</span> ${keepers}</div>
        ${h.repair !== null && h.repair < 50 ? '<div class="mhint">The walls are worn: wild animals can get in. Send someone to mend them.</div>' : ''}
        ${cards || '<div class="empty">No animals here</div>'}
      </div></section>`;
  }).join('');
  board.scrollLeft = keep;
}

$('#flock-board').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-herd-move]');
  if (!btn) return;
  const card = btn.closest('[data-herd]');
  act('/api/game/herd', { kind: card.dataset.herd, from: card.dataset.from, to: card.querySelector('[data-to]').value, n: Number(card.querySelector('[data-n]').value) })
    .then((ok) => ok && Sound.play(card.dataset.herd === 'sheep' ? 'sheep' : 'goat'));
});


// A skill's card can be read again from the story strip.
$('#story-tasks').addEventListener('click', (e) => {
  const a = e.target.closest('[data-skill]');
  if (!a) return;
  e.preventDefault();
  openStory(`skill:${a.dataset.skill}`, true);
});

// ---------- ⏸ Pause next to Rename ----------
// One big button to stop the clock while you look things over, then pick up at the same speed.
let speedBeforePause = (() => { try { return Number(localStorage.getItem('bc_speed')) || 1; } catch (e) { return 1; } })();
function renderPause() {
  const paused = gameState && !gameState.speed;
  const btn = $('#pause-btn');
  btn.textContent = paused ? '▶ Resume' : '⏸ Pause';
  btn.classList.toggle('primary', paused);
  $('#paused-note').classList.toggle('hidden', !paused);
}
$('#pause-btn').addEventListener('click', async () => {
  if (!gameState) return;
  if (gameState.speed) {
    speedBeforePause = gameState.speed;
    try { localStorage.setItem('bc_speed', String(speedBeforePause)); } catch (e) { /* fine */ }
    await act('/api/game/speed', { speed: 0 });
  } else {
    await act('/api/game/speed', { speed: speedBeforePause || 1 });
  }
  renderPause();
});


// ---------- Challenge: lifelines, difficulty, troubles (v0.16) ----------

function renderChallenge() {
  const g = gameState, d = rules.difficulty[g.difficulty || 'normal'];
  $('#diff-badge').textContent = d.name;
  $('#diff-badge').className = `diff-badge ${g.difficulty || 'normal'}`;
  $('#lives').innerHTML = d.lives === null ? '<span class="muted">No lifelines lost on Easy</span>'
    : Array.from({ length: d.lives }, (_, i) => `<span class="${i < (g.lives ?? d.lives) ? 'on' : 'off'}">❤</span>`).join('') + ` <small>${g.lives ?? d.lives} of ${d.lives} lifelines</small>`;
  $$('.spd').forEach((b) => { b.disabled = Number(b.dataset.speed) > d.maxSpeed; });
  // troubles that need an answer, and the latest results
  const open = (g.troubles || []).filter((t) => !t.done);
  const recent = (g.troubles || []).filter((t) => t.done && (t.arkDay !== undefined && g.ark ? g.ark.day - t.arkDay < 10 : g.day - t.day < 10)).slice(0, 2);
  const box = $('#troubles');
  box.classList.toggle('hidden', !open.length && !recent.length);
  box.innerHTML = open.map((t) => {
    const T = rules.troubles[t.kind], left = t.deadline ? Math.max(0, Math.ceil(t.deadline - (t.arkDays && g.ark ? g.ark.day : g.day))) : null;
    return `<div class="trouble open"><b>${T.icon} ${esc(T.title)}</b>${left !== null ? ` <span class="tmr t-red">${left} day${left === 1 ? '' : 's'} left</span>` : ''}<div>${esc(t.text)}</div>
      ${(t.choices || []).map((c) => `<button type="button" class="btn small ${c.id === 'help' ? 'primary' : ''}" data-trouble="${t.id}" data-choice="${c.id}">${esc(c.label)}</button>`).join(' ')}</div>`;
  }).join('') + recent.map((t) => `<div class="trouble"><b>${rules.troubles[t.kind].icon} ${esc(rules.troubles[t.kind].title)}</b> <span class="muted">${esc(t.result || t.text)}</span></div>`).join('');
  // Settings
  $('#diff-now').textContent = d.name;
  $('#diff-note').textContent = d.note;
  const order = ['easy', 'normal', 'hard'], at = order.indexOf(g.difficulty || 'normal');
  $('#diff-lower').innerHTML = `<option value="">—</option>` + order.slice(0, at).map((k) => `<option value="${k}">${rules.difficulty[k].name}</option>`).join('');
  $('#diff-lower').disabled = at === 0;
}

$('#troubles').addEventListener('click', (e) => {
  const b = e.target.closest('[data-trouble]');
  if (b) act('/api/game/trouble', { id: Number(b.dataset.trouble), choice: b.dataset.choice });
});
$('#diff-lower').addEventListener('change', async (e) => {
  const level = e.target.value;
  if (!level) return;
  if (!confirm(`Make this game ${rules.difficulty[level].name}? You can't raise it again without starting over.`)) { e.target.value = ''; return; }
  if (await act('/api/game/difficulty', { level })) say(`Now playing on ${rules.difficulty[level].name}.`);
});
$('#story-tasks').addEventListener('click', (e) => {
  const a = e.target.closest('[data-challenge]');
  if (!a) return;
  e.preventDefault();
  libTab = 'challenges';
  show('library');
  setTimeout(() => { const el = document.querySelector(`.chal[data-id="${a.dataset.challenge}"]`); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('flash'); } }, 900);
});


// ---------- Stars, score, weekly hunt, badges and collection (v0.17) ----------

let huntData = null;

function renderScoreChip() {
  const sc = gameState && gameState.score;
  if (!sc) return;
  const badges = Object.keys(gameState.badges || {}).length;
  $('#score-chip').innerHTML = `⭐ ${sc.stars}/${sc.maxStars} · 🏅 ${badges} · <b>${sc.total.toLocaleString()}</b> pts`;
}
$('#score-chip').addEventListener('click', (e) => { e.preventDefault(); libTab = 'collection'; show('library'); });

async function renderHunt() {
  const body = $('#lib-body');
  try { huntData = await api('/api/hunt'); } catch (err) { body.innerHTML = `<p class="muted">${esc(err.message)}</p>`; return; }
  const h = huntData;
  const left = Math.max(0, h.endsAt - Date.now()), days = Math.floor(left / 864e5), hours = Math.floor((left % 864e5) / 36e5);
  const gift = Object.entries(h.reward.gift).map(([k, v]) => `+${v} ${k}`).join(', ');
  body.innerHTML = `<div class="hunt-head">
      <h3>🔎 This week's Scripture hunt</h3>
      <p class="muted">Everyone gets the same 3 verses this week. Find which chapter each one is in: open the chapters in the Scripture tab and read until you find it. Found verses go into your collection.</p>
      <p><b>${h.questions.filter((q) => q.found).length} of ${h.questions.length} found</b> · new verses in ${days} day${days === 1 ? '' : 's'} ${hours} hr · find all 3 for +${h.reward.points} points and ${gift}</p>
      ${h.done ? '<div class="result good">✔ You finished this week\'s hunt. Come back Monday for new verses.</div>' : ''}
    </div>
    <div class="lib-grid">${h.questions.map((q) => `<div class="chal hunt ${q.found ? 'solved' : ''}" data-hunt="${q.id}">
      <span class="tag ${q.book === 'Genesis' ? 'scripture' : 'tradition'}">${q.book === 'Genesis' ? 'Bible (KJV)' : 'Ethiopian Bible'}</span>
      <blockquote class="hunt-verse">“${esc(q.text)}”</blockquote>
      ${q.found ? `<div class="result good">✔ Found: ${linkRefs(q.ref)}</div>`
        : `<div class="q">Which chapter is this verse in?</div>
           <div class="choices">${q.choices.map((c, i) => `<button data-choice="${i}" type="button">${esc(c)}</button>`).join('')}</div>
           <div class="look muted">Read: ${q.choices.map((c) => { const n = c.split(' ').pop(); return q.book === 'Genesis' ? `<a href="#" class="ref" data-ch="${n}" data-v1="0" data-v2="0">${esc(c)}</a>` : `<a href="#" class="ref" data-book="jubilees" data-ch="${n}" data-v1="0" data-v2="0">${esc(c)}</a>`; }).join(' · ')}</div>
           <div class="result"></div>`}
    </div>`).join('')}</div>
    <p class="muted" style="margin-top:10px">Weekly hunts finished: ${h.huntsDone} · verses collected: ${h.verses}</p>`;
}

$('#lib-body').addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-hunt] [data-choice]');
  if (!btn) return;
  const card = btn.closest('[data-hunt]');
  card.querySelectorAll('button').forEach((b) => { b.disabled = true; });
  try {
    const r = await api('/api/hunt/answer', { body: { id: card.dataset.hunt, choice: Number(btn.dataset.choice) } });
    if (r.correct) {
      Sound.play('built');
      say(r.finished ? `Hunt finished! All 3 verses found: +${r.points} points, plus the weekly reward.` : `Found it: ${r.ref} (+${r.points} points). It's in your collection.`);
      if (r.game) applyGame({ game: r.game });
      if (libData && r.game && r.game.learning) libData.points = r.game.learning.points;
      renderLibrary();
    } else {
      Sound.play('error');
      card.querySelector('.result').textContent = r.hint;
      btn.classList.add('wrong');
      card.querySelectorAll('button').forEach((b) => { if (!b.classList.contains('wrong')) b.disabled = false; });
    }
  } catch (err) { say(err.message, 'error'); card.querySelectorAll('button').forEach((b) => { b.disabled = false; }); }
});

const shownBadges = () => rules.badges.filter((b) => b.id !== 'ethiopian' || Sources.eth(mySources()) || (gameState && gameState.badges && gameState.badges.ethiopian));

async function renderCollection() {
  const body = $('#lib-body');
  // make sure the hunt record (and the verse collection) is fresh
  try { huntData = await api('/api/hunt'); } catch (e) { /* show what we have */ }
  const g = gameState || {}, sc = g.score || { total: 0, parts: {}, stars: 0, maxStars: 0, rate: 1 };
  const earned = g.badges || {};
  const verses = (g.learning && g.learning.verses) || [];
  const chapters = (rules.stages || []).filter((st) => st.tasks > 0);
  const P = sc.parts || {};
  body.innerHTML = `
    <div class="card coll">
      <h3>Settlement score: ${sc.total.toLocaleString()}</h3>
      <p class="muted">Stars ${P.stars || 0} · people ${P.people || 0} · flock ${P.flock || 0} · buildings ${P.buildings || 0} · badges ${P.badges || 0} · knowledge ${P.knowledge || 0}${sc.rate !== 1 ? ` · × ${sc.rate} for ${rules.difficulty[g.difficulty || 'normal'].name}` : ''}${g.best && g.best.score ? ` · best ever ${g.best.score.toLocaleString()}` : ''}</p>
      <h4>Stars (${sc.stars} of ${sc.maxStars})</h4>
      <div class="star-list">${chapters.map((st) => { const s = (g.stars || {})[st.id]; return `<div class="star-row"><span>${esc(st.title)}</span><span class="stars">${s ? '★'.repeat(s.n) + '☆'.repeat(3 - s.n) : '<span class="muted">not yet</span>'}</span></div>`; }).join('')}</div>
      <p class="muted">★ finish the chapter · ★ no lifeline lost in it · ★ answer all its Bible questions (can be earned later)</p>
    </div>
    <div class="card coll">
      <h3>Badges (${Object.keys(earned).length} of ${shownBadges().length})</h3>
      <div class="badge-grid">${shownBadges().map((b) => `<div class="badge ${earned[b.id] ? 'on' : ''}"><div class="b-icon">${earned[b.id] ? b.icon : '🔒'}</div><b>${esc(b.title)}</b><small>${esc(b.how)}</small>${earned[b.id] ? `<small class="muted">Earned in year ${earned[b.id].year}</small>` : ''}</div>`).join('')}</div>
    </div>
    <div class="card coll">
      <h3>Verse collection (${verses.length})</h3>
      ${verses.length ? verses.map((v) => `<div class="verse-card"><div class="refs">${linkRefs(v.ref)} <span class="muted">${v.version === 'ETH' ? 'Ethiopian Bible' : v.version}</span></div><div>“${esc(v.text)}”</div></div>`).join('')
        : '<p class="muted">Verses you find in the weekly Scripture hunt are kept here, even if the game starts over.</p>'}
    </div>`;
}


// ---------- In the ark (v0.23) ----------
const MONTHS_ORD = (n) => `${n}${[, 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th'}`;
function renderArk() {
  const a = gameState && gameState.ark, box = $('#ark-panel');
  box.classList.toggle('hidden', !a);
  if (!a) return;
  const meter = (label, v) => `<div class="am"><span>${label}</span><i><b style="width:${Math.round(v)}%;background:${v < 30 ? '#c0392b' : v < 60 ? '#e0a84f' : '#4a8a3a'}"></b></i></div>`;
  const deck = (id, name, holds) => {
    const m = a.decks[id];
    return `<div class="ark-deck"><div class="ad-head"><b>${name}</b> <small class="muted">${holds}</small>
      <span class="ad-health ${m.health < 50 ? 'bad' : ''}">${m.health < 50 ? '⚠ ' : ''}Health ${Math.round(m.health)}%</span></div>
      ${meter('🌾 Fed', m.fed)}${meter('💧 Water', m.water)}${meter('🧹 Clean', m.clean)}</div>`;
  };
  const { year, month, day } = a.date;
  box.innerHTML = `<h3>🚢 In the ark · day ${a.day} of ${a.dry}</h3>
    <p class="muted">The ${MONTHS_ORD(day)} day of the ${MONTHS_ORD(month)} month, in Noah’s ${MONTHS_ORD(year)} year (Genesis 7:11; 8:13–14)</p>
    ${deck('deck1', 'Lower story', 'cattle and the great beasts')}
    ${deck('deck2', 'Second story', 'sheep, goats, small beasts, the stores')}
    ${deck('deck3', 'Third story', 'the birds; the family’s rooms')}
    <p class="ark-stores">🌿 Hay ${a.hay} · 🛢 Pitch ${a.pitch} · 🌾 Grain ${Math.floor(gameState.resources.barley + gameState.resources.wheat)} · Days with poor care: <b>${a.neglect}</b> <small class="muted">(15 or fewer keeps the care star)</small></p>
    <div class="ark-acts">
      ${a.raven ? '<span class="done">✔ Raven sent</span>' : `<button type="button" class="btn small ${a.canRaven ? 'primary' : ''}" data-ark="raven" ${a.canRaven ? '' : 'disabled'}>🐦 Send out the raven${a.canRaven ? '' : ' (day 264)'}</button>`}
      ${a.doves >= 3 ? '<span class="done">✔ The dove did not return</span>' : `<button type="button" class="btn small ${a.canDove ? 'primary' : ''}" data-ark="dove" ${a.canDove ? '' : 'disabled'}>🕊 Send out the dove (${a.doves}/3)${!a.raven ? '' : a.doveWait ? ` · wait ${a.doveWait} day${a.doveWait === 1 ? '' : 's'}` : ''}</button>`}
      ${a.covering ? '<span class="done">✔ Covering removed</span>' : `<button type="button" class="btn small ${a.canCover ? 'primary' : ''}" data-ark="covering" ${a.canCover ? '' : 'disabled'}>☀ Remove the covering${a.canCover ? '' : ' (day 314)'}</button>`}
    </div>`;
}
$('#ark-panel').addEventListener('click', (e) => {
  const b = e.target.closest('[data-ark]');
  if (b) act('/api/game/ark', { act: b.dataset.ark });
});
