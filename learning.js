// learning.js - the Biblical Library and search challenges.
// What a player has discovered follows the story; answers are checked here on the server.

const lib = require('./data/library');
const story = require('./story');
const bible = require('./data/genesis.json');
const ethiopian = require('./data/ethiopian.json');
const ETH_BOOKS = ['jubilees', 'enoch'];
const Sources = require('./public/sources');
// Bible sources (v0.18): what this player sees. game.sources is copied from their settings.
const ethOn = (game) => Sources.eth(game && game.sources);
const isEth = (x) => !!x.tradition || x.label === 'tradition' || Sources.BOOKS.test(x.ref || '');
const visibleQs = (game) => lib.CHALLENGES.filter((c) => ethOn(game) || !isEth(c));
const visibleEntries = (game) => lib.ENTRIES.filter((e) => ethOn(game) || e.label !== 'tradition');
const cleanEntry = (e, s) => ({ ...e, refs: Sources.refs(e.refs, s), explore: Sources.text(e.explore, s), deeper: Sources.text(e.deeper, s) });

// Index of the chapter the player has reached (games without the story see everything).
function reached(game) {
  if (!game.story || !game.story.stage) return Infinity;
  const s = story.byId[game.story.stage];
  return s ? s.index : Infinity;
}

const unlocked = (game, stageId) => {
  const s = story.byId[stageId];
  return !s || s.index <= reached(game);
};

function ensure(game) {
  if (!game.learning) game.learning = { points: 0, answered: {}, tries: {} };
  return game.learning;
}

// Everything the Library page shows, with locked entries hidden.
function library(game) {
  const L = ensure(game);
  return {
    entries: visibleEntries(game).map((e) => (unlocked(game, e.unlock)
      ? { ...cleanEntry(e, game.sources), locked: false }
      : { id: e.id, cat: e.cat, label: e.label, locked: true })),
    timeline: lib.TIMELINE.map((t) => (unlocked(game, t.unlock)
      ? { ...t, event: Sources.text(t.event, game.sources), tradition: ethOn(game) ? t.tradition : undefined, locked: false }
      : { locked: true })),
    eth: ethOn(game),
    challenges: visibleQs(game).map((c) => {
      const open = unlocked(game, c.unlock);
      if (!open) return { id: c.id, locked: true };
      const { answer, ...rest } = c; // never send the answer
      return { ...rest, locked: false, solved: !!L.answered[c.id], tries: L.tries[c.id] || 0, correct: L.answered[c.id] ? c.choices[answer] : undefined };
    }),
    points: L.points,
  };
}

// A short summary friends can see later (Step 7).
function summary(game) {
  const L = ensure(game);
  return {
    points: L.points,
    discovered: visibleEntries(game).filter((e) => unlocked(game, e.unlock)).length,
    totalEntries: visibleEntries(game).length,
    solved: Object.keys(L.answered).length,
    verses: (L.verses || []).length,
    huntsDone: L.huntsDone || 0,
    totalChallenges: visibleQs(game).length,
  };
}

// What a friend sees on a visit: the Bible history this player has discovered.
// Titles and references only; challenge answers are never shared.
function profile(game) {
  return {
    ...summary(game),
    entries: lib.ENTRIES.filter((e) => unlocked(game, e.unlock))
      .map((e) => ({ id: e.id, cat: e.cat, label: e.label, title: e.title, refs: e.refs })),
    timeline: lib.TIMELINE.filter((t) => unlocked(game, t.unlock))
      .map((t) => ({ year: t.year, event: t.event, scripture: t.scripture, tradition: t.tradition })),
  };
}


// ---------- weekly Scripture hunt (v0.17) ----------
// Every week (starting Monday, midnight in the central U.S.) everyone gets the same 3 verses
// to find: two from Genesis 1–5 (KJV) and one from Jubilees 1–12 (Ethiopian Bible).
// The player says which chapter each one is in. Found verses go into their collection.
const WEEK_MS = 7 * 24 * 3600 * 1000;
const HUNT_EPOCH = Date.UTC(2024, 0, 1, 6); // a Monday, 00:00 Central time
const weekOf = (now = Date.now()) => Math.floor((now - HUNT_EPOCH) / WEEK_MS);

function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const clean = (t) => t.replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
const short = (t) => { const w = t.split(' '); return w.length > 32 ? w.slice(0, 32).join(' ') + ' …' : t; };

function pickVerse(r, chapters, minWords, used) {
  for (let i = 0; i < 200; i++) {
    const ch = chapters[Math.floor(r() * chapters.length)];
    const vs = ch.verses;
    const v = vs[Math.floor(r() * vs.length)];
    const text = clean(v[1]);
    if (text.split(' ').length < minWords || used.has(`${ch.n}:${v[0]}`)) continue;
    used.add(`${ch.n}:${v[0]}`);
    return { ch: ch.n, verse: v[0], text };
  }
  return null;
}

function choicesFor(r, right, from, to) {
  const all = []; for (let n = from; n <= to; n++) all.push(n);
  const others = all.filter((n) => n !== right).sort(() => r() - 0.5).slice(0, 3);
  return [right, ...others].sort((a, b) => a - b);
}

function huntFor(week, eth = true) {
  const r = rng(week + 77);
  const gen = Object.entries(bible.KJV.chapters).map(([n, verses]) => ({ n: Number(n), verses }));
  const jub = Object.entries(ethiopian.jubilees.chapters).map(([n, verses]) => ({ n: Number(n), verses })).filter((c) => c.n <= 12);
  const used = new Set();
  const out = [];
  for (let i = 0; i < 2; i++) {
    const v = pickVerse(r, gen, 9, used);
    out.push({ id: `h${week}-${i}`, book: 'Genesis', version: 'KJV', ch: v.ch, verse: v.verse, text: v.text, choices: choicesFor(r, v.ch, 1, gen.length) });
  }
  const j = pickVerse(r, jub, 9, used);
  const lo = Math.max(1, Math.min(j.ch - 3, 12 - 6));
  if (eth) {
    out.push({ id: `h${week}-2`, book: 'Jubilees', version: 'ETH', ch: j.ch, verse: j.verse, text: j.text, choices: choicesFor(r, j.ch, lo, lo + 6) });
  } else { // King James (and WEB) players get a third Genesis verse instead
    const v = pickVerse(r, gen, 9, used);
    out.push({ id: `h${week}-2g`, book: 'Genesis', version: 'KJV', ch: v.ch, verse: v.verse, text: v.text, choices: choicesFor(r, v.ch, 1, gen.length) });
  }
  return out;
}

function ensureHunt(game, week = weekOf()) {
  const L = ensure(game);
  if (!L.hunt || L.hunt.week !== week) L.hunt = { week, found: {}, tries: {} };
  L.verses = L.verses || [];
  return L;
}

// What the Hunt tab shows. The right chapter is only sent once it is found.
function hunt(game, now = Date.now()) {
  const week = weekOf(now);
  const L = ensureHunt(game, week);
  const qs = huntFor(week, ethOn(game)).map((q) => {
    const found = !!L.hunt.found[q.id];
    return { id: q.id, book: q.book, version: q.version, text: short(q.text),
      choices: q.choices.map((n) => `${q.book} ${n}`), found, tries: L.hunt.tries[q.id] || 0,
      ref: found ? `${q.book} ${q.ch}:${q.verse}` : undefined };
  });
  return { week, endsAt: HUNT_EPOCH + (week + 1) * WEEK_MS, questions: qs, done: qs.every((q) => q.found),
    huntsDone: L.huntsDone || 0, verses: L.verses.length, reward: HUNT_REWARD };
}

const HUNT_REWARD = { points: 15, gift: { wood: 4, stone: 3, fruit: 4 } };

function huntAnswer(game, id, choice) {
  const week = weekOf();
  const L = ensureHunt(game, week);
  const q = huntFor(week, ethOn(game)).find((x) => x.id === id);
  if (!q) return { error: 'That verse is from an earlier week.' };
  if (L.hunt.found[id]) return { error: 'You already found this one.' };
  if (!Number.isInteger(choice) || choice < 0 || choice >= q.choices.length) return { error: 'Pick a chapter.' };
  if (q.choices[choice] !== q.ch) {
    L.hunt.tries[id] = (L.hunt.tries[id] || 0) + 1;
    return { correct: false, hint: `Not in that chapter. Open the Library and read ${q.book} ${q.choices.join(', ')} to find it.` };
  }
  const points = L.hunt.tries[id] ? 3 : 5;
  L.hunt.found[id] = true;
  L.points += points;
  const ref = `${q.book} ${q.ch}:${q.verse}`;
  if (!L.verses.some((v) => v.ref === ref)) L.verses.unshift({ ref, version: q.version, text: q.text, week });
  L.verses = L.verses.slice(0, 300);
  const result = { correct: true, points, ref };
  if (!L.hunt.completed && huntFor(week, ethOn(game)).every((x) => L.hunt.found[x.id])) {
    L.hunt.completed = true; // once a week, even if Bible sources change mid-week
    L.huntsDone = (L.huntsDone || 0) + 1;
    L.points += HUNT_REWARD.points;
    for (const [k, v] of Object.entries(HUNT_REWARD.gift)) game.resources[k] = (game.resources[k] || 0) + v;
    result.finished = true;
  }
  return result;
}

// Returns { error } or { correct, reward, points }.
function answer(game, id, choice) {
  const L = ensure(game);
  const c = visibleQs(game).find((x) => x.id === id);
  if (!c || !unlocked(game, c.unlock)) return { error: 'That challenge is not open yet.' };
  if (L.answered[id]) return { error: 'You already answered this one.' };
  if (!Number.isInteger(choice) || choice < 0 || choice >= c.choices.length) return { error: 'Pick an answer.' };
  if (choice !== c.answer) {
    L.tries[id] = (L.tries[id] || 0) + 1;
    return { correct: false, hint: `Not quite. Look it up in ${c.ref} and try again.` };
  }
  const first = !L.tries[id];
  const points = first ? lib.POINTS.first : lib.POINTS.retry;
  L.answered[id] = true;
  L.points += points;
  // Right the first time: the full reward. After a wrong try: half (at least 1).
  const reward = {};
  for (const [k, v] of Object.entries(c.reward)) {
    reward[k] = first ? v : Math.max(1, Math.floor(v / 2));
    game.resources[k] = (game.resources[k] || 0) + reward[k];
  }
  return { correct: true, reward, points, ref: c.ref };
}

// Books of the Ethiopian Orthodox Bible that KJV and WEB do not have.
function ethChapter(book, n) {
  const key = ETH_BOOKS.includes(book) ? book : 'jubilees';
  const b = ethiopian[key];
  const verses = b.chapters[String(n)];
  if (!verses) return null;
  return {
    version: 'ETH', bookKey: key, book: b.name, chapter: Number(n), verses,
    chapters: Object.keys(b.chapters).map(Number),
    books: ETH_BOOKS.map((k) => ({ key: k, name: ethiopian[k].name })),
    name: 'R. H. Charles translation (public domain)',
  };
}

function chapter(version, n, book) {
  if (version === 'ETH') return ethChapter(book, n);
  const v = bible[version] || bible.KJV;
  const verses = v.chapters[String(n)];
  if (!verses) return null;
  return { version: version in bible ? version : 'KJV', name: v.name, book: v.book, chapter: Number(n), verses, chapters: Object.keys(v.chapters).map(Number) };
}

module.exports = { library, summary, profile, answer, chapter, ensure, hunt, huntAnswer, weekOf, visibleQs, isEth };
