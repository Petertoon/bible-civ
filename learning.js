// learning.js - the Biblical Library and search challenges.
// What a player has discovered follows the story; answers are checked here on the server.

const lib = require('./data/library');
const story = require('./story');
const bible = require('./data/genesis.json');
const ethiopian = require('./data/ethiopian.json');
const ETH_BOOKS = ['jubilees', 'enoch'];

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
    entries: lib.ENTRIES.map((e) => (unlocked(game, e.unlock)
      ? { ...e, locked: false }
      : { id: e.id, cat: e.cat, label: e.label, locked: true })),
    timeline: lib.TIMELINE.map((t) => (unlocked(game, t.unlock) ? { ...t, locked: false } : { locked: true })),
    challenges: lib.CHALLENGES.map((c) => {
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
    discovered: lib.ENTRIES.filter((e) => unlocked(game, e.unlock)).length,
    totalEntries: lib.ENTRIES.length,
    solved: Object.keys(L.answered).length,
    totalChallenges: lib.CHALLENGES.length,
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

// Returns { error } or { correct, reward, points }.
function answer(game, id, choice) {
  const L = ensure(game);
  const c = lib.CHALLENGES.find((x) => x.id === id);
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

module.exports = { library, summary, profile, answer, chapter, ensure };
