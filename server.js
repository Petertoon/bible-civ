// server.js - Biblical Civilization (bible-civ)
// Step 1: accounts, login, parent/child accounts, settings, password reset,
//         and one-time support access codes.
// Step 2: each player's river valley map.
// Step 3: game clock and seasons, buildings, gathering wood and stone.
// Step 4: barley and wheat fields, sheep and goats.
// Step 5: households and families.
// Genesis story chapters: Adam and Eve, Cain and Abel, Seth (story.js).
// Biblical Library and search challenges (learning.js, data/).
// Step 7: friends and visiting (friends.js).

const express = require('express');
const session = require('express-session');
const PgSession = require('connect-pg-simple')(session);
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const path = require('path');
const nodemailer = require('nodemailer');
const { pool, init } = require('./db');
const { generate } = require('./mapgen');
const game = require('./game');
const learning = require('./learning');
const Sources = require('./public/sources');
const story = require('./story');

const VERSION = '0.23.0';
const PORT = process.env.PORT || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

if (!process.env.SESSION_SECRET) {
  console.error('SESSION_SECRET is not set. Add it in Render > Environment.');
  process.exit(1);
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '100kb' }));

app.use(session({
  store: new PgSession({ pool, createTableIfMissing: true }),
  name: 'bcsid',
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: IS_PROD,
    maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
  },
}));

app.use(express.static(path.join(__dirname, 'public')));

// ---------- helpers ----------

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FRIEND_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const clean = (s, max = 60) => String(s || '').trim().slice(0, max);

function friendCode() {
  let c = '';
  for (let i = 0; i < 8; i++) c += FRIEND_CHARS[crypto.randomInt(FRIEND_CHARS.length)];
  return c.slice(0, 4) + '-' + c.slice(4);
}

async function insertUser(fields) {
  // Retry if a friend code happens to collide.
  for (let tries = 0; tries < 5; tries++) {
    try {
      const r = await pool.query(
        `INSERT INTO users (username, display_name, email, password_hash, account_type, parent_id, friend_code, is_admin, prefs)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
        [fields.username, fields.displayName, fields.email || null, fields.passwordHash,
         fields.accountType, fields.parentId || null, friendCode(), !!fields.isAdmin,
         { sources: fields.sources || Sources.DEFAULT_NEW }]
      );
      return r.rows[0].id;
    } catch (e) {
      if (e.code === '23505' && /friend_code/.test(e.constraint || '')) continue;
      throw e;
    }
  }
  throw new Error('Could not create a friend code');
}

function publicUser(u) {
  return {
    id: u.id,
    username: u.username,
    displayName: u.display_name,
    email: u.email,
    backupEmail: u.backup_email,
    accountType: u.account_type,
    friendCode: u.friend_code,
    theme: u.theme,
    bibleVersion: u.bible_version,
    isAdmin: u.is_admin,
    prefs: soundPrefs(u.prefs),
    sources: sourcesOf(u),
    sourcesLocked: u.account_type === 'child', // a parent sets this for a child
  };
}

// Bible sources (v0.18). Players from before v0.18 have none saved and keep all three.
function sourcesOf(u) {
  const s = u && u.prefs && u.prefs.sources;
  return Sources.LEVELS[s] ? s : Sources.DEFAULT_OLD;
}

// Sound settings, with safe defaults: sound on, volume 70, reading aloud off.
function soundPrefs(p = {}, next = {}) {
  const pick = (k, d) => (next[k] !== undefined ? next[k] : p && p[k] !== undefined ? p[k] : d);
  const vol = Number.parseInt(pick('volume', 70), 10);
  return {
    ...(p && p.sources ? { sources: p.sources } : {}), // changed only through setSources
    sound: pick('sound', true) === true || pick('sound', true) === 'on',
    volume: Number.isFinite(vol) ? Math.max(0, Math.min(100, vol)) : 70,
    readAloud: pick('readAloud', false) === true || pick('readAloud', false) === 'on',
  };
}

async function getUser(id) {
  const r = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
  return r.rows[0];
}

const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

function requireLogin(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: 'Please log in.' });
  next();
}

async function requireAdult(req, res, next) {
  const u = await getUser(req.session.userId);
  if (!u || u.account_type !== 'adult') return res.status(403).json({ error: 'Only parent accounts can do that.' });
  req.user = u;
  next();
}

async function requireAdmin(req, res, next) {
  const u = await getUser(req.session.userId);
  if (!u || !u.is_admin) return res.status(403).json({ error: 'Admin only.' });
  req.user = u;
  next();
}

// Simple in-memory limit on login and reset attempts.
const attempts = new Map();
function tooMany(key, max = 10, windowMs = 15 * 60 * 1000) {
  const now = Date.now();
  const list = (attempts.get(key) || []).filter((t) => now - t < windowMs);
  list.push(now);
  attempts.set(key, list);
  return list.length > max;
}

// Email (optional). Without SMTP settings, reset links are written to the Render log.
const mailer = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    })
  : null;

async function sendMail(to, subject, text) {
  if (!mailer) {
    console.log(`[mail not configured] To: ${to} | ${subject}\n${text}`);
    return;
  }
  await mailer.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text });
}

function appUrl(req) {
  return (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
}

async function makeSupportCode(userId) {
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  await pool.query('UPDATE support_codes SET used = true WHERE user_id = $1 AND used = false', [userId]);
  await pool.query(
    `INSERT INTO support_codes (user_id, code_hash, expires_at) VALUES ($1, $2, now() + interval '30 minutes')`,
    [userId, sha256(code)]
  );
  return code;
}

// ---------- account routes ----------

app.get('/healthz', (req, res) => res.json({ ok: true, version: VERSION }));

app.post('/api/register', wrap(async (req, res) => {
  const { over13 } = req.body;
  if (over13 !== true) {
    return res.status(400).json({ error: 'Players under 13 need a parent to make their account. Ask a parent to sign up and add you under Family.' });
  }
  const displayName = clean(req.body.displayName, 40);
  const username = clean(req.body.username, 20).toLowerCase();
  const email = clean(req.body.email, 120).toLowerCase();
  const password = String(req.body.password || '');

  if (!displayName) return res.status(400).json({ error: 'Enter your name.' });
  if (!USERNAME_RE.test(username)) return res.status(400).json({ error: 'Username: 3–20 letters, numbers or _.' });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Enter a valid email.' });
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });

  const taken = await pool.query('SELECT 1 FROM users WHERE username = $1 OR email = $2', [username, email]);
  if (taken.rowCount) return res.status(400).json({ error: 'That username or email is already in use.' });

  const isAdmin = !!process.env.ADMIN_EMAIL && email === process.env.ADMIN_EMAIL.toLowerCase();
  const id = await insertUser({
    username, displayName, email, passwordHash: await bcrypt.hash(password, 10),
    accountType: 'adult', isAdmin,
  });
  req.session.userId = id;
  res.json({ user: publicUser(await getUser(id)) });
}));

app.post('/api/login', wrap(async (req, res) => {
  const login = clean(req.body.login, 120).toLowerCase();
  const password = String(req.body.password || '');
  if (tooMany(`login:${req.ip}:${login}`)) {
    return res.status(429).json({ error: 'Too many tries. Wait 15 minutes and try again.' });
  }
  const r = await pool.query('SELECT * FROM users WHERE username = $1 OR email = $1', [login]);
  const u = r.rows[0];
  if (!u || !(await bcrypt.compare(password, u.password_hash))) {
    return res.status(400).json({ error: 'Wrong username or password.' });
  }
  await pool.query('UPDATE users SET last_login = now() WHERE id = $1', [u.id]);
  req.session.regenerate((err) => {
    if (err) return res.status(500).json({ error: 'Could not log in.' });
    req.session.userId = u.id;
    res.json({ user: publicUser(u) });
  });
}));

app.post('/api/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('bcsid');
    res.json({ ok: true });
  });
});

app.get('/api/me', wrap(async (req, res) => {
  if (!req.session.userId) return res.json({ user: null });
  const u = await getUser(req.session.userId);
  if (!u) return res.json({ user: null });
  res.json({ user: publicUser(u) });
}));

app.post('/api/settings', requireLogin, wrap(async (req, res) => {
  const u = await getUser(req.session.userId);
  const theme = ['ranch', 'dark'].includes(req.body.theme) ? req.body.theme : u.theme;
  const bible = ['KJV', 'WEB'].includes(req.body.bibleVersion) ? req.body.bibleVersion : u.bible_version;
  const displayName = clean(req.body.displayName, 40) || u.display_name;
  let backup = u.backup_email;
  if (u.account_type === 'adult' && req.body.backupEmail !== undefined) {
    backup = clean(req.body.backupEmail, 120).toLowerCase() || null;
    if (backup && !EMAIL_RE.test(backup)) return res.status(400).json({ error: 'Backup email is not valid.' });
  }
  const prefs = req.body.prefs ? soundPrefs(u.prefs, req.body.prefs) : soundPrefs(u.prefs);
  if (u.account_type !== 'child' && Sources.LEVELS[req.body.sources]) prefs.sources = req.body.sources;
  const sources = prefs.sources || sourcesOf(u);
  const version = Sources.level(sources).versions.includes(bible) ? bible : 'KJV';
  await pool.query(
    'UPDATE users SET theme=$1, bible_version=$2, display_name=$3, backup_email=$4, prefs=$5 WHERE id=$6',
    [theme, version, displayName, backup, prefs, u.id]
  );
  res.json({ user: publicUser(await getUser(u.id)) });
}));

// Quick sound changes (the 🔊 buttons) without the rest of Settings.
app.post('/api/prefs', requireLogin, wrap(async (req, res) => {
  const u = await getUser(req.session.userId);
  const prefs = soundPrefs(u.prefs, req.body || {});
  await pool.query('UPDATE users SET prefs=$1 WHERE id=$2', [prefs, u.id]);
  res.json({ prefs });
}));

app.post('/api/password', requireLogin, wrap(async (req, res) => {
  const u = await getUser(req.session.userId);
  const min = u.account_type === 'child' ? 6 : 8;
  if (!(await bcrypt.compare(String(req.body.current || ''), u.password_hash))) {
    return res.status(400).json({ error: 'Current password is wrong.' });
  }
  const next = String(req.body.next || '');
  if (next.length < min) return res.status(400).json({ error: `New password must be at least ${min} characters.` });
  await pool.query('UPDATE users SET password_hash=$1 WHERE id=$2', [await bcrypt.hash(next, 10), u.id]);
  res.json({ ok: true });
}));

// Forgot password: sends a link to the main email and the backup email.
app.post('/api/forgot', wrap(async (req, res) => {
  const email = clean(req.body.email, 120).toLowerCase();
  const generic = { ok: true, message: 'If that email is on an account, a reset link is on its way.' };
  if (tooMany(`forgot:${req.ip}`, 5)) return res.json(generic);
  const r = await pool.query(
    "SELECT * FROM users WHERE account_type='adult' AND (email=$1 OR backup_email=$1)", [email]
  );
  const u = r.rows[0];
  if (u) {
    const token = crypto.randomBytes(32).toString('hex');
    await pool.query(
      `INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES ($1,$2, now() + interval '1 hour')`,
      [sha256(token), u.id]
    );
    const link = `${appUrl(req)}/?reset=${token}`;
    const text = `Hi ${u.display_name},\n\nUse this link within 1 hour to set a new password for Biblical Civilization (username: ${u.username}):\n\n${link}\n\nIf you didn't ask for this, you can ignore this email.`;
    const to = [u.email, u.backup_email].filter(Boolean).join(', ');
    try { await sendMail(to, 'Reset your Biblical Civilization password', text); }
    catch (e) { console.error('Reset email failed:', e.message); }
  }
  res.json(generic);
}));

app.post('/api/reset', wrap(async (req, res) => {
  const token = String(req.body.token || '');
  const password = String(req.body.password || '');
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  const r = await pool.query(
    'SELECT * FROM password_resets WHERE token_hash=$1 AND used=false AND expires_at > now()', [sha256(token)]
  );
  const row = r.rows[0];
  if (!row) return res.status(400).json({ error: 'This reset link has expired or was already used. Ask for a new one.' });
  await pool.query('UPDATE users SET password_hash=$1 WHERE id=$2', [await bcrypt.hash(password, 10), row.user_id]);
  await pool.query('UPDATE password_resets SET used=true WHERE user_id=$1', [row.user_id]);
  res.json({ ok: true });
}));

// ---------- family (parent and child accounts) ----------

app.get('/api/children', requireLogin, wrap(requireAdult), wrap(async (req, res) => {
  const r = await pool.query(
    'SELECT * FROM users WHERE parent_id=$1 ORDER BY created_at', [req.user.id]
  );
  res.json({ children: r.rows.map(publicUser) });
}));

app.post('/api/children', requireLogin, wrap(requireAdult), wrap(async (req, res) => {
  const displayName = clean(req.body.displayName, 40);
  const username = clean(req.body.username, 20).toLowerCase();
  const password = String(req.body.password || '');
  if (!displayName) return res.status(400).json({ error: "Enter the child's first name or nickname." });
  if (!USERNAME_RE.test(username)) return res.status(400).json({ error: 'Username: 3–20 letters, numbers or _.' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  const count = await pool.query('SELECT count(*)::int AS n FROM users WHERE parent_id=$1', [req.user.id]);
  if (count.rows[0].n >= 10) return res.status(400).json({ error: 'Up to 10 children per parent account.' });
  const taken = await pool.query('SELECT 1 FROM users WHERE username=$1', [username]);
  if (taken.rowCount) return res.status(400).json({ error: 'That username is already in use.' });
  await insertUser({
    username, displayName, passwordHash: await bcrypt.hash(password, 10),
    accountType: 'child', parentId: req.user.id, sources: sourcesOf(req.user),
  });
  res.json({ ok: true });
}));

async function ownChild(parentId, childId) {
  const r = await pool.query('SELECT * FROM users WHERE id=$1 AND parent_id=$2', [childId, parentId]);
  return r.rows[0];
}

// A parent picks which Bible sources a child's game uses. The child can't change it.
app.post('/api/children/:id/sources', requireLogin, wrap(requireAdult), wrap(async (req, res) => {
  const child = await ownChild(req.user.id, Number(req.params.id));
  if (!child) return res.status(404).json({ error: 'Child account not found.' });
  const sources = String(req.body.sources || '');
  if (!Sources.LEVELS[sources]) return res.status(400).json({ error: 'Pick a Bible sources choice.' });
  const prefs = { ...(child.prefs || {}), sources };
  const version = Sources.level(sources).versions.includes(child.bible_version) ? child.bible_version : 'KJV';
  await pool.query('UPDATE users SET prefs=$1, bible_version=$2 WHERE id=$3', [prefs, version, child.id]);
  res.json({ ok: true, sources });
}));

app.post('/api/children/:id/password', requireLogin, wrap(requireAdult), wrap(async (req, res) => {
  const child = await ownChild(req.user.id, Number(req.params.id));
  if (!child) return res.status(404).json({ error: 'Child account not found.' });
  const password = String(req.body.password || '');
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  await pool.query('UPDATE users SET password_hash=$1 WHERE id=$2', [await bcrypt.hash(password, 10), child.id]);
  res.json({ ok: true });
}));

app.post('/api/children/:id/support-code', requireLogin, wrap(requireAdult), wrap(async (req, res) => {
  const child = await ownChild(req.user.id, Number(req.params.id));
  if (!child) return res.status(404).json({ error: 'Child account not found.' });
  res.json({ code: await makeSupportCode(child.id), minutes: 30 });
}));

app.delete('/api/children/:id', requireLogin, wrap(requireAdult), wrap(async (req, res) => {
  const child = await ownChild(req.user.id, Number(req.params.id));
  if (!child) return res.status(404).json({ error: 'Child account not found.' });
  await pool.query('DELETE FROM users WHERE id=$1', [child.id]);
  res.json({ ok: true });
}));

// ---------- support access codes ----------

// The account owner makes a one-time code and reads it to the admin.
app.post('/api/support-code', requireLogin, wrap(requireAdult), wrap(async (req, res) => {
  res.json({ code: await makeSupportCode(req.user.id), minutes: 30 });
}));

// The admin needs that code to open someone's account.
app.post('/api/admin/open', requireLogin, wrap(requireAdmin), wrap(async (req, res) => {
  const username = clean(req.body.username, 20).toLowerCase();
  const code = clean(req.body.code, 6);
  if (tooMany(`admin:${req.user.id}`, 10)) return res.status(429).json({ error: 'Too many tries. Wait 15 minutes.' });
  const ur = await pool.query('SELECT * FROM users WHERE username=$1', [username]);
  const target = ur.rows[0];
  if (!target) return res.status(400).json({ error: 'Username or code is wrong.' });
  const cr = await pool.query(
    `SELECT * FROM support_codes WHERE user_id=$1 AND code_hash=$2 AND used=false AND expires_at > now()`,
    [target.id, sha256(code)]
  );
  if (!cr.rowCount) return res.status(400).json({ error: 'Username or code is wrong, or the code expired.' });
  await pool.query('UPDATE support_codes SET used=true WHERE id=$1', [cr.rows[0].id]);
  const kids = await pool.query('SELECT username, display_name FROM users WHERE parent_id=$1', [target.id]);
  const parent = target.parent_id ? await getUser(target.parent_id) : null;
  res.json({
    account: {
      ...publicUser(target),
      createdAt: target.created_at,
      lastLogin: target.last_login,
      parent: parent ? parent.username : null,
      children: kids.rows.map((k) => k.username),
    },
  });
}));

// Admin can set a temporary password once they have the owner's code.
app.post('/api/admin/temp-password', requireLogin, wrap(requireAdmin), wrap(async (req, res) => {
  const username = clean(req.body.username, 20).toLowerCase();
  const ur = await pool.query('SELECT * FROM users WHERE username=$1', [username]);
  const target = ur.rows[0];
  if (!target) return res.status(404).json({ error: 'Account not found.' });
  // Only allowed within 30 minutes of a code being used for this account.
  const ok = await pool.query(
    `SELECT 1 FROM support_codes WHERE user_id=$1 AND used=true AND expires_at > now()`, [target.id]
  );
  if (!ok.rowCount) return res.status(403).json({ error: 'Open the account with a support code first.' });
  const temp = crypto.randomBytes(5).toString('hex');
  await pool.query('UPDATE users SET password_hash=$1 WHERE id=$2', [await bcrypt.hash(temp, 10), target.id]);
  res.json({ tempPassword: temp });
}));

// ---------- settlement (map + game) ----------

function publicSettlement(s) {
  return {
    id: s.id,
    name: s.name,
    era: s.era,
    saveVersion: s.save_version,
    map: s.data.map,
    game: publicGame(s.data.game, s.data.map),
    updatedAt: s.updated_at,
  };
}

function publicGame(g, map) {
  if (!g) return null;
  const { lastTick, nextId, checkpoint, ...rest } = g; // the chapter checkpoint stays on the server
  return {
    ...rest,
    calendar: game.calendar(g.day, g.climate),
    status: map ? game.flockStatus(g, map) : null,
    storyTasks: map ? game.storyTasks(g, map) : null,
    crew: map ? game.crewView(g, map) : null,
    herds: map ? game.herdView(g, map) : null,
    places: game.placesList(g),
    learningSummary: learning.summary(g),
    score: game.scoreOf(g),
    ark: game.arkView(g),
  };
}

async function createSettlement(uid, difficulty) {
  const u = await getUser(uid);
  const data = { map: generate(crypto.randomInt(1, 2 ** 31)), game: game.newGame() };
  const level = game.DIFFICULTY[difficulty] ? difficulty : 'normal';
  data.game.difficulty = level;
  data.game.lives = game.DIFFICULTY[level].lives === Infinity ? null : game.DIFFICULTY[level].lives;
  await pool.query(
    `INSERT INTO settlements (user_id, name, data) VALUES ($1,$2,$3) ON CONFLICT (user_id) DO NOTHING`,
    [uid, `${u.display_name}'s Settlement`.slice(0, 40), data]
  );
}

// Runs fn on the player's settlement inside a transaction, with the row locked,
// so the clock and the player's actions never step on each other.
async function withSettlement(uid, fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    let r = await client.query('SELECT * FROM settlements WHERE user_id=$1 FOR UPDATE', [uid]);
    if (!r.rowCount) {
      await client.query('ROLLBACK');
      await createSettlement(uid);
      await client.query('BEGIN');
      r = await client.query('SELECT * FROM settlements WHERE user_id=$1 FOR UPDATE', [uid]);
    }
    const row = r.rows[0];
    const data = row.data;
    if (!data.game) data.game = game.newGame(); // settlements made before Step 3
    game.migrate(data.game);                    // add anything newer versions need
    const who = await client.query('SELECT prefs FROM users WHERE id=$1', [uid]);
    data.game.sources = sourcesOf(who.rows[0]);  // Bible sources setting (v0.18)
    const result = fn(data, row);
    await client.query('UPDATE settlements SET data=$1, updated_at=now() WHERE id=$2', [data, row.id]);
    await client.query('COMMIT');
    row.data = data;
    return { row, result };
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

// Returns the player's settlement, making it (and its map) the first time.
app.get('/api/settlement', requireLogin, wrap(async (req, res) => {
  const { row } = await withSettlement(req.session.userId, (data) => {
    data.game.lastTick = Date.now(); // opening the game starts the clock fresh
  });
  res.json({ settlement: publicSettlement(row), rules: game.rules() });
}));

// Start over: a new valley and a new game from the beginning of the story.
app.post('/api/settlement/reset', requireLogin, wrap(async (req, res) => {
  // keep what the player has learned (Library points and answers) across a new start
  const old = await pool.query('SELECT data FROM settlements WHERE user_id=$1', [req.session.userId]);
  const learned = old.rows[0] && old.rows[0].data && old.rows[0].data.game ? old.rows[0].data.game.learning : null;
  await pool.query('DELETE FROM settlements WHERE user_id=$1', [req.session.userId]);
  await createSettlement(req.session.userId, String(req.body.difficulty || 'normal'));
  if (learned) {
    const r = await pool.query('SELECT data FROM settlements WHERE user_id=$1', [req.session.userId]);
    const d = r.rows[0].data; d.game.learning = learned;
    await pool.query('UPDATE settlements SET data=$1 WHERE user_id=$2', [d, req.session.userId]);
  }
  res.json({ ok: true });
}));

app.post('/api/settlement/name', requireLogin, wrap(async (req, res) => {
  const name = clean(req.body.name, 40);
  if (!name) return res.status(400).json({ error: 'Enter a name for your settlement.' });
  const r = await pool.query(
    'UPDATE settlements SET name=$1, updated_at=now() WHERE user_id=$2 RETURNING *',
    [name, req.session.userId]
  );
  if (!r.rowCount) return res.status(404).json({ error: 'Settlement not found.' });
  res.json({ settlement: publicSettlement(r.rows[0]) });
}));

// The page checks in every few seconds while it's open; that moves the clock.
// Actions move the clock up to "now" first, then apply the change.
function gameRoute(action) {
  return wrap(async (req, res) => {
    let error = null;
    const { row, result } = await withSettlement(req.session.userId, (data) => {
      const mapChanged = game.advance(data.game, data.map);
      error = action ? action(data, req.body || {}) : null;
      game.checkStory(data.game, data.map);
      return { mapChanged };
    });
    const g = publicGame(row.data.game, row.data.map);
    res.status(error ? 400 : 200).json({
      error: error || undefined,
      game: g,
      features: row.data.map.features,
      mapChanged: result.mapChanged,
    });
  });
}

const num = (v) => (Number.isInteger(v) ? v : Number.parseInt(v, 10));

app.post('/api/game/tick', requireLogin, gameRoute(null));
app.post('/api/game/speed', requireLogin, gameRoute((d, b) => game.setSpeed(d.game, num(b.speed))));
app.post('/api/game/build', requireLogin, gameRoute((d, b) => game.build(d.game, d.map, String(b.type || ''), num(b.x), num(b.y))));
app.post('/api/game/gather', requireLogin, gameRoute((d, b) => game.gather(d.game, d.map, num(b.x), num(b.y))));
app.post('/api/game/field', requireLogin, gameRoute((d, b) => game.fieldWork(d.game, d.map, num(b.x), num(b.y), String(b.work || ''), String(b.crop || ''))));
app.post('/api/game/shear', requireLogin, gameRoute((d, b) => game.shear(d.game, num(b.x), num(b.y))));
app.post('/api/game/offer', requireLogin, gameRoute((d, b) => game.offer(d.game, d.map, num(b.x), num(b.y))));
// People cards (v0.10): move a card, hand it a tool, start or stop its work.
const who = (v) => String(v || '').slice(0, 12);
app.post('/api/game/move', requireLogin, gameRoute((d, b) => game.moveWorker(d.game, who(b.who), String(b.place || ''))));
app.post('/api/game/tool', requireLogin, gameRoute((d, b) => game.giveTool(d.game, num(b.tool), b.who ? who(b.who) : null)));
app.post('/api/game/start', requireLogin, gameRoute((d, b) => game.startWork(d.game, d.map, who(b.who), {
  work: String(b.work || ''), crop: b.crop ? String(b.crop) : undefined, tool: b.tool ? String(b.tool) : undefined, job: b.job ? num(b.job) : undefined,
  chore: b.chore ? String(b.chore) : undefined, craft: b.craft ? String(b.craft) : undefined,
})));
app.post('/api/game/herd', requireLogin, gameRoute((d, b) => game.moveHerd(d.game, String(b.kind || ''), num(b.n) || 0, String(b.from || ''), String(b.to || ''))));
app.post('/api/game/trouble', requireLogin, gameRoute((d, b) => game.answerTrouble(d.game, num(b.id), String(b.choice || ''))));
// Difficulty can be lowered at any time; raising it means starting over (Settings → Start over).
app.post('/api/game/difficulty', requireLogin, gameRoute((d, b) => {
  const order = ['easy', 'normal', 'hard'], to = String(b.level || ''), from = d.game.difficulty || 'normal';
  if (!order.includes(to)) return 'Pick Easy, Normal or Hard.';
  if (order.indexOf(to) > order.indexOf(from)) return 'To play on a harder level, start over in Settings and pick it there.';
  d.game.difficulty = to;
  const lives = game.DIFFICULTY[to].lives;
  d.game.lives = lives === Infinity ? null : Math.min(d.game.lives ?? lives, lives);
  if (d.game.speed > game.DIFFICULTY[to].maxSpeed) d.game.speed = game.DIFFICULTY[to].maxSpeed;
  return null;
}));
app.post('/api/game/stop', requireLogin, gameRoute((d, b) => game.stopWork(d.game, who(b.who))));
// In the ark (v0.23): send out the raven or the dove, or remove the covering (Genesis 8:6–13).
app.post('/api/game/ark', requireLogin, gameRoute((d, b) => game.arkAction(d.game, String(b.act || ''))));
app.post('/api/game/story-seen', requireLogin, gameRoute((d) => game.storySeen(d.game)));
app.post('/api/game/creation-seen', requireLogin, gameRoute((d) => { d.game.seenCreation = true; return null; }));
// ---------- Biblical Library ----------

app.get('/api/library', requireLogin, wrap(async (req, res) => {
  const { row } = await withSettlement(req.session.userId, () => {});
  res.json(learning.library(row.data.game));
}));

app.get('/api/bible/:version/:chapter', requireLogin, wrap(async (req, res) => {
  const version = String(req.params.version).toUpperCase();
  const u = await getUser(req.session.userId);
  if (!Sources.level(sourcesOf(u)).versions.includes(version)) {
    return res.status(403).json({ error: 'That Bible is turned off in Settings → Bible sources.' });
  }
  const c = learning.chapter(version, req.params.chapter, String(req.query.book || ''));
  if (!c) return res.status(404).json({ error: 'That chapter is not in the Library yet.' });
  res.json(c);
}));

// Weekly Scripture hunt (v0.17): the same 3 verses for everyone this week.
app.get('/api/hunt', requireLogin, wrap(async (req, res) => {
  const { row } = await withSettlement(req.session.userId, (data) => { learning.hunt(data.game); });
  res.json(learning.hunt(row.data.game));
}));

app.post('/api/hunt/answer', requireLogin, wrap(async (req, res) => {
  let result;
  const { row } = await withSettlement(req.session.userId, (data) => {
    game.advance(data.game, data.map);
    result = learning.huntAnswer(data.game, String(req.body.id || ''), num(req.body.choice));
    game.checkStory(data.game, data.map); // badges
  });
  if (result.error) return res.status(400).json({ error: result.error });
  res.json({ ...result, hunt: learning.hunt(row.data.game), game: publicGame(row.data.game, row.data.map) });
}));

app.post('/api/library/answer', requireLogin, wrap(async (req, res) => {
  let result;
  const { row } = await withSettlement(req.session.userId, (data) => {
    game.advance(data.game, data.map);
    result = learning.answer(data.game, String(req.body.id || ''), num(req.body.choice));
    game.checkStory(data.game, data.map); // a Bible question may finish a chapter
  });
  if (result.error) return res.status(400).json({ error: result.error });
  res.json({ ...result, game: publicGame(row.data.game, row.data.map), library: learning.library(row.data.game) });
}));

app.post('/api/game/remove', requireLogin, gameRoute((d, b) => game.remove(d.game, num(b.x), num(b.y))));

// ---------- errors and start ----------

require('./friends')(app, { pool, getUser, wrap, requireLogin, tooMany, game, learning, story, publicGame });

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

init()
  .then(() => app.listen(PORT, () => console.log(`Biblical Civilization v${VERSION} on port ${PORT}`)))
  .catch((e) => { console.error('Startup failed:', e); process.exit(1); });
