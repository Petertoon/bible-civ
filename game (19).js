// game.js - the settlement's rules: clock, seasons, buildings, gathering.
// The server runs all of this, so every player's game follows the same rules.
//
// Time only moves while the game is open: the page checks in every few seconds,
// and the server never moves the clock more than MAX_STEP_MS per check-in.

const DAY_MS = 10000;        // 1 game day = 10 real seconds at 1x speed
const MAX_STEP_MS = 15000;   // closed tab = paused clock
const DAYS_PER_MONTH = 5;
const MONTHS_PER_YEAR = 12;
const DAYS_PER_YEAR = DAYS_PER_MONTH * MONTHS_PER_YEAR;
const SPEEDS = [0, 1, 2, 4];
const START_WORKERS = 4;

// Months follow the Gezer Calendar, a farming calendar carved in limestone
// in ancient Israel (about the 10th century BC), found at Gezer in 1908.
const MONTHS = [
  { name: 'Olive harvest', season: 'dry' },
  { name: 'Olive harvest', season: 'rainy' },
  { name: 'Sowing', season: 'rainy' },
  { name: 'Sowing', season: 'rainy' },
  { name: 'Late sowing', season: 'rainy' },
  { name: 'Late sowing', season: 'rainy' },
  { name: 'Hoeing flax', season: 'rainy' },
  { name: 'Barley harvest', season: 'dry' },
  { name: 'Wheat harvest and feasting', season: 'dry' },
  { name: 'Vine tending', season: 'dry' },
  { name: 'Vine tending', season: 'dry' },
  { name: 'Summer fruit', season: 'dry' },
];

const BUILDINGS = {
  shelter: {
    name: 'Family shelter', cost: { wood: 10, stone: 2 }, days: 3,
    ground: ['G', 'F', 'H'],
    note: 'A simple home of stone, wood and mud for one family.',
  },
  field: {
    name: 'Field', cost: { wood: 2 }, days: 2,
    ground: ['F', 'G'],
    note: 'Cleared, plowed ground for wheat and barley. Fertile soil grows the most.',
  },
  pen: {
    name: 'Sheep and goat pen', cost: { wood: 12 }, days: 3,
    ground: ['G', 'H', 'F'],
    note: 'A fenced fold to keep the flock safe at night.',
  },
  well: {
    name: 'Well', cost: { stone: 8 }, days: 4,
    ground: ['G', 'F'],
    note: 'Water for the family and the flocks, closer than the river.',
  },
  storehouse: {
    name: 'Storehouse', cost: { wood: 8, stone: 6 }, days: 4,
    ground: ['G', 'F', 'H'],
    note: 'Keeps grain, wool and tools dry and safe.',
  },
  altar: {
    name: 'Altar', cost: { stone: 6 }, days: 2,
    ground: ['G', 'F', 'H', 'S'],
    note: 'A place of worship and offering, as Abel and Noah built (Genesis 4:4; 8:20).',
  },
};

// What a worker can gather from things on the map.
const GATHER = {
  T: { action: 'Cut wood', days: 2, gives: { wood: 5 } },
  U: { action: 'Clear brush', days: 1, gives: { wood: 1 } },
  R: { action: 'Quarry stone', days: 3, gives: { stone: 4 } },
};

const RESOURCE_NAMES = { wood: 'wood', stone: 'stone' };

// ---------- calendar ----------

function calendar(day) {
  const d = Math.floor(day);
  const year = Math.floor(d / DAYS_PER_YEAR) + 1;
  const dayOfYear = d % DAYS_PER_YEAR;
  const monthIndex = Math.floor(dayOfYear / DAYS_PER_MONTH);
  const month = MONTHS[monthIndex];
  return {
    year,
    monthIndex,
    month: month.name,
    dayOfMonth: (dayOfYear % DAYS_PER_MONTH) + 1,
    season: month.season,
  };
}

// ---------- state ----------

function newGame() {
  return {
    version: 1,
    day: 2 * DAYS_PER_MONTH, // start at sowing time
    speed: 1,
    lastTick: Date.now(),
    workers: START_WORKERS,
    resources: { wood: 20, stone: 10 },
    buildings: [],  // { id, type, x, y, done }
    jobs: [],       // { id, kind: 'build'|'gather', x, y, type, days, progress, buildingId? }
    nextId: 1,
    log: [],        // newest first, short messages
  };
}

function addLog(game, text) {
  const c = calendar(game.day);
  game.log.unshift({ day: Math.floor(game.day), text: `Year ${c.year}, ${c.month}: ${text}` });
  game.log = game.log.slice(0, 20);
}

const tileIndex = (map, x, y) => y * map.w + x;
const inside = (map, x, y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < map.w && y < map.h;

function setFeature(map, x, y, code) {
  const i = tileIndex(map, x, y);
  map.features = map.features.slice(0, i) + code + map.features.slice(i + 1);
}

function occupied(game, x, y) {
  return game.buildings.some((b) => b.x === x && b.y === y) ||
         game.jobs.some((j) => j.x === x && j.y === y);
}

function canAfford(game, cost) {
  return Object.entries(cost).every(([k, v]) => (game.resources[k] || 0) >= v);
}

const an = (word) => (/^[aeiou]/i.test(word) ? 'an ' : 'a ') + word;
const An = (word) => an(word).replace(/^a/, 'A');

function costText(cost) {
  return Object.entries(cost).map(([k, v]) => `${v} ${RESOURCE_NAMES[k] || k}`).join(' and ');
}

// ---------- the clock ----------

function advance(game, map, now = Date.now()) {
  const elapsed = Math.max(0, Math.min(now - (game.lastTick || now), MAX_STEP_MS));
  game.lastTick = now;
  if (!game.speed) return false;
  let days = (elapsed / DAY_MS) * game.speed;
  let mapChanged = false;

  // Step through in small pieces so jobs finish on the right day.
  while (days > 0) {
    const step = Math.min(days, 0.25);
    days -= step;
    const before = calendar(game.day);
    game.day += step;
    const after = calendar(game.day);
    if (after.season !== before.season) {
      addLog(game, after.season === 'rainy' ? 'The early rains have come.' : 'The rains have ended. The dry season begins.');
    }

    // The first jobs in line get the workers.
    const working = game.jobs.slice(0, game.workers);
    for (const job of working) {
      job.progress = Math.min(1, job.progress + step / job.days);
    }
    for (const job of working.filter((j) => j.progress >= 1)) {
      game.jobs = game.jobs.filter((j) => j.id !== job.id);
      if (job.kind === 'build') {
        const b = game.buildings.find((x) => x.id === job.buildingId);
        if (b) {
          b.done = true;
          addLog(game, `The ${BUILDINGS[b.type].name.toLowerCase()} is finished.`);
        }
      } else if (job.kind === 'gather') {
        const g = GATHER[job.type];
        for (const [k, v] of Object.entries(g.gives)) game.resources[k] = (game.resources[k] || 0) + v;
        setFeature(map, job.x, job.y, '.');
        mapChanged = true;
        addLog(game, `${g.action} done: +${costText(g.gives)}.`);
      }
    }
  }
  return mapChanged;
}

// ---------- player actions (each returns an error message, or null if it worked) ----------

function setSpeed(game, speed) {
  if (!SPEEDS.includes(speed)) return 'That speed is not available.';
  game.speed = speed;
  return null;
}

function build(game, map, type, x, y) {
  const def = BUILDINGS[type];
  if (!def) return 'Unknown building.';
  if (!inside(map, x, y)) return 'Pick a spot on the map.';
  const i = tileIndex(map, x, y);
  const ground = map.terrain[i];
  if (map.start && map.start.x === x && map.start.y === y) return "That's your family's camp. Pick a spot beside it.";
  if (map.features[i] !== '.') return 'Clear that spot first (cut the tree, clear the brush, or quarry the rock).';
  if (occupied(game, x, y)) return 'Something is already there.';
  if (!def.ground.includes(ground)) return `${An(def.name.toLowerCase())} can't go on that ground.`;
  if (!canAfford(game, def.cost)) return `Not enough materials. ${An(def.name.toLowerCase())} needs ${costText(def.cost)}.`;

  for (const [k, v] of Object.entries(def.cost)) game.resources[k] -= v;
  const id = game.nextId++;
  game.buildings.push({ id, type, x, y, done: false });
  game.jobs.push({ id: game.nextId++, kind: 'build', type, x, y, days: def.days, progress: 0, buildingId: id });
  return null;
}

function gather(game, map, x, y) {
  if (!inside(map, x, y)) return 'Pick a spot on the map.';
  const f = map.features[tileIndex(map, x, y)];
  const g = GATHER[f];
  if (!g) return f === 'O' ? 'Olive trees are kept for their fruit and oil.' : 'Nothing to gather there.';
  if (occupied(game, x, y)) return 'Someone is already working there.';
  game.jobs.push({ id: game.nextId++, kind: 'gather', type: f, x, y, days: g.days, progress: 0 });
  return null;
}

// Cancel a job or take down a building. Unfinished buildings refund everything;
// finished ones give back half.
function remove(game, x, y) {
  const job = game.jobs.find((j) => j.x === x && j.y === y);
  const b = game.buildings.find((k) => k.x === x && k.y === y);
  if (b) {
    const def = BUILDINGS[b.type];
    const share = b.done ? 0.5 : 1;
    for (const [k, v] of Object.entries(def.cost)) game.resources[k] += Math.floor(v * share);
    game.buildings = game.buildings.filter((k) => k.id !== b.id);
    game.jobs = game.jobs.filter((j) => j.buildingId !== b.id);
    addLog(game, b.done ? `Took down the ${def.name.toLowerCase()}.` : `Stopped building the ${def.name.toLowerCase()}.`);
    return null;
  }
  if (job) {
    game.jobs = game.jobs.filter((j) => j.id !== job.id);
    return null;
  }
  return 'Nothing to remove there.';
}

// Rules the page needs to show buttons and highlight good spots.
function rules() {
  return {
    dayMs: DAY_MS,
    daysPerMonth: DAYS_PER_MONTH,
    months: MONTHS,
    speeds: SPEEDS,
    buildings: BUILDINGS,
    gather: GATHER,
  };
}

module.exports = { newGame, advance, setSpeed, build, gather, remove, rules, calendar };
