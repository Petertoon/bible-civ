// game.js - the settlement's rules: clock, seasons, buildings, gathering,
// crops (barley and wheat), the flock (sheep and goats), households, and the
// Genesis story chapters (see story.js).
//
// Climate: before the Flood there is no rain; a mist goes up from the earth and
// waters the ground (Genesis 2:5-6). Rain and the rainy/dry seasons begin with
// the Flood (Phase 3). The rain rules are kept here, switched off by climate 'mist'.
// The server runs all of this, so every player's game follows the same rules.
//
// Time only moves while the game is open: the page checks in every few seconds,
// and the server never moves the clock more than MAX_STEP_MS per check-in.

const story = require('./story');

const DAY_MS = 10000;        // 1 game day = 10 real seconds at 1x speed
const MAX_STEP_MS = 15000;   // closed tab = paused clock
const DAYS_PER_MONTH = 5;
const MONTHS_PER_YEAR = 12;
const DAYS_PER_YEAR = DAYS_PER_MONTH * MONTHS_PER_YEAR;
const SPEEDS = [0, 1, 2, 4];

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

const CLIMATES = {
  mist: {
    label: 'Mist waters the ground',
    note: 'There is no rain yet. A mist goes up from the earth each morning and waters the whole face of the ground (Genesis 2:5–6).',
    study: 'Readers differ on whether Genesis 2:5–6 describes all the time before the Flood or only the days before plants and people were made. This game follows the first view: the first rain falls at the Flood (Genesis 7:11–12).',
  },
  rain: {
    label: 'Rainy and dry seasons',
    note: 'After the Flood: "seedtime and harvest, and cold and heat, and summer and winter" (Genesis 8:22).',
  },
};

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

const RESOURCE_NAMES = { wood: 'wood', stone: 'stone', barley: 'barley', wheat: 'wheat', milk: 'milk', wool: 'wool', water: 'water', firewood: 'firewood', flour: 'flour', curds: 'curds' };

// ---------- people at work: cards and tools (like the Farm Game's tractor cards) ----------
// Each person in Adam's family has a card; every later household shares one card.
// A card is moved to a place (the camp, the woods, the stony ground, a field, a pen,
// or a building site). The card shows the work that can be done there with the tool
// it carries. One job at a time.
const TOOLS = {
  axe: { name: 'Stone axe', icon: '🪓', cost: { wood: 1, stone: 2 }, days: 2, use: 'cutting wood' },
  digger: { name: 'Digging stick', icon: '⛏', cost: { wood: 2 }, days: 1, use: 'plowing a field' },
  sickle: { name: 'Flint sickle', icon: '🌙', cost: { wood: 1, stone: 2 }, days: 2, use: 'reaping and shearing' },
  staff: { name: 'Shepherd’s staff', icon: '🦯', cost: { wood: 2 }, days: 1, use: 'keeping the flock' },
};
const PLACES = {
  camp: { name: 'Camp', icon: '🏕' },
  woods: { name: 'Woods', icon: '🌲' },
  stones: { name: 'Stony ground', icon: '🧱' },
};
const WORK_AGE = 8;

// Meals and the camp. Food has to be made ready (grain ground and baked, milk made
// into curds) by someone keeping the camp. People working away from the camp walk
// back for a meal every few days. In the family's way of life, the women and girls
// keep the camp (cooking and watching the little ones) and the men and boys go out
// to the fields and flocks; the player can still send anyone anywhere.
const COOK_RATE = 1.5;    // food made ready per day by one person keeping the camp (about 10 people's food)
const MEAL_DAYS = 5;      // the camp keeps up to this many days of ready food
const AWAY_DAYS = 3;      // days away from the camp before walking back for a meal
const MEAL_BREAK = 0.5;   // days a meal trip takes (walking back, eating, walking out)
const MEAL_PORTION = 0.1; // ready food one person eats on a meal trip
const SELF_COOK = 0.3;    // with no one keeping the camp, someone waiting cooks for themselves, slowly
const UNPREPARED_PACE = 0.75; // eating raw, unprepared food slows work

// Camp chores (Stage A1). Cooking needs water, firewood, and flour or curds/milk.
// Whoever keeps the camp does the chores as they are needed; any of them can also be
// ordered one at a time from a person's card at the camp.
const CHORES = {
  water: { name: 'Fetch water', icon: '💧', days: 0.5, gives: { water: 4 }, note: 'Jars of water from the river or the well' },
  firewood: { name: 'Gather firewood', icon: '🔥', days: 0.25, gives: { firewood: 4 }, note: 'Kindling, branches and dried dung for the fire' },
  grind: { name: 'Grind grain', icon: '🌾', days: 0.25, uses: 2, gives: { flour: 2 }, note: 'Grain ground into flour on a hand mill' },
  churn: { name: 'Make curds and butter', icon: '🧀', days: 0.25, uses: 4, gives: { curds: 2 }, note: 'Milk churned in a skin bag; curds keep, milk spoils' },
};
const CAMP_CAP = { water: 30, firewood: 40, flour: 40, curds: 30 };
const COOK_USES = { water: 0.5, firewood: 0.25 };  // per unit of food made ready
const CURDS_FOOD = 0.5;                            // food in one unit of curds (two milk)
const MILK_SPOIL = 0.1;                            // a tenth of the milk spoils each day
const NEAR_WATER = 4;                              // a river this close (or a well) makes water trips short

// Wild animals and an unwatched flock (a game rule).
// After WATCH_GRACE days with no one keeping the flock, wild animals take one
// animal every few days: slower if there is a pen, faster if not.
// At least one sheep and one goat are always left, so the flock can grow back.
const WATCH_GRACE = 15;          // days (three months) before the danger starts
const LOSS_EVERY = { pen: 6, open: 3 };
const WATCH_WARN = 5;            // warn this many days before the danger starts   // children help from 8 (at half pace); grown at GROWN_AGE

// ---------- crops ----------
// Sow in the Sowing or Late sowing months; the crop ripens in its harvest month.
const SOW_MONTHS = [2, 3, 4, 5];
const LATE_SOW_MONTHS = [4, 5];
const CROPS = {
  barley: { name: 'Barley', ripeMonth: 7, seed: 2, yield: 10, note: 'Ripens first, in the Barley harvest month (Ruth 1:22).' },
  wheat: { name: 'Wheat', ripeMonth: 8, seed: 2, yield: 12, note: 'Ripens a month after barley, in the Wheat harvest (Ruth 2:23).' },
};
const FIELD_JOBS = {
  plow: { action: 'Plow', days: 1 },
  sow: { action: 'Sow', days: 1 },
  reap: { action: 'Reap and thresh', days: 2 },
};
const GRAIN_BASE = 40;        // grain the family can keep without a storehouse
const GRAIN_PER_STORE = 100;  // each storehouse adds this

// ---------- flock ----------
const CAMP_SPACE = 6;         // animals the camp can hold without a pen
const PEN_SPACE = 10;         // each finished pen adds this
const PASTURE_RADIUS = 5;
const MILK = { goats: 0.5, sheep: 0.2 }; // per animal per day
const MILK_CAP = 20;          // milk keeps only a few days
const BIRTH_MONTH = 6;        // lambs and kids arrive in the Hoeing flax month
const SHEAR_MONTHS = [7, 8];  // sheep shearing at harvest time (Genesis 31:19)
const WATER_RADIUS = 6;

// ---------- households ----------
// Player families are made up (not people named in Scripture), so the two are never confused.
const EAT = { adult: 0.15, child: 0.1 };  // food per person per day
const MILK_FOOD = 0.25;                   // food in one unit of milk
const GROWN_AGE = 14;                     // children start working at this age
const BIRTH_FEAST_MONTH = 8;              // Wheat harvest and feasting
const MARRY_MONTH = 9;                    // new households set up after the harvest
const MAX_CHILDREN = 4;
const NAMES = {
  m: ['Oren', 'Ziv', 'Amir', 'Tomer', 'Tal', 'Lavi', 'Eshel', 'Rotem', 'Nir', 'Ofer', 'Roni', 'Doron', 'Erez', 'Shai', 'Idan', 'Shaked'],
  f: ['Noga', 'Ronit', 'Shira', 'Hadas', 'Neta', 'Rimona', 'Gali', 'Orli', 'Talya', 'Maayan', 'Ella', 'Liat', 'Yarden', 'Shani', 'Inbal', 'Dafna'],
};

// ---------- calendar ----------

function calendar(day, climate = 'mist') {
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
    season: climate === 'mist' ? 'mist' : month.season,
  };
}

// ---------- state ----------

function newGame() {
  return {
    version: 5,
    climate: 'mist',         // no rain before the Flood
    day: 2 * DAYS_PER_MONTH, // start at sowing time
    speed: 1,
    lastTick: Date.now(),
    workers: 2,
    hungry: false,
    households: [adamHousehold()],
    nextPerson: 3,
    remembered: [],   // people who have died or gone away
    story: { stage: 'eden', cards: ['eden'] },
    stats: { wood: 0, stone: 0, sown: 0, reaped: 0, offerings: 0 },
    resources: { wood: 12, stone: 6, barley: 6, wheat: 6, milk: 0, wool: 0, water: 8, firewood: 6, flour: 2, curds: 0 },
    flock: { sheep: 2, goats: 2 },
    shearedYear: 0,
    buildings: [],  // { id, type, x, y, done }
    jobs: [],       // { id, kind, x, y, days, progress, worker: 'p1' | 'h2' | null, buildingId? }
    meals: 1,       // food made ready to eat (cooked), in food units
    tools: [        // { id, kind, holder: worker id or null (at the camp) }
      { id: 1, kind: 'axe', holder: 'p1' },
      { id: 2, kind: 'digger', holder: null },
      { id: 3, kind: 'sickle', holder: null },
    ],
    nextId: 4,
    log: [{ day: 10, text: 'Year 1, Sowing: Adam and Eve begin their life east of Eden. A mist goes up from the earth and waters the ground (Genesis 2:6).' }],
  };
}

function adamHousehold() {
  return {
    id: 1,
    name: 'Adam and Eve',
    home: 'camp',
    biblical: true,
    members: [
      { id: 1, name: 'Adam', sex: 'm', age: 1, parent: true, created: true, label: 'scripture', ref: 'Genesis 2:7', note: 'Formed by God “of the dust of the ground” (Genesis 2:7).' },
      { id: 2, name: 'Eve', sex: 'f', age: 1, parent: true, created: true, label: 'scripture', ref: 'Genesis 2:22; 3:20', note: '“The mother of all living” (Genesis 3:20).' },
    ],
  };
}

function startingHousehold() {
  return {
    id: 1,
    name: 'House of Tavor',
    home: 'camp', // or a shelter's building id
    members: [
      { id: 1, name: 'Tavor', sex: 'm', age: 40, parent: true },
      { id: 2, name: 'Lina', sex: 'f', age: 38, parent: true },
      { id: 3, name: 'Oren', sex: 'm', age: 17 },
      { id: 4, name: 'Noga', sex: 'f', age: 15 },
      { id: 5, name: 'Ziv', sex: 'm', age: 9 },
    ],
  };
}

function pickName(game, sex) {
  const used = new Set(game.households.flatMap((h) => h.members.map((m) => m.name)));
  const list = NAMES[sex].filter((n) => !used.has(n));
  const pool = list.length ? list : NAMES[sex];
  return pool[Math.floor(Math.random() * pool.length)];
}

const people = (game) => game.households.flatMap((h) => h.members);
const isGrown = (m) => m.created || m.age >= GROWN_AGE;
const adults = (game) => people(game).filter(isGrown).length;

// Brings games saved by older versions up to date.
function migrate(game) {
  if (!game.climate) {
    game.climate = 'mist';
    addLog(game, 'A mist goes up from the earth and waters the ground (Genesis 2:6).');
  }
  if (!game.flock) game.flock = { sheep: 4, goats: 3 };
  if (game.shearedYear === undefined) game.shearedYear = 0;
  for (const k of ['barley', 'wheat']) if (game.resources[k] === undefined) game.resources[k] = 6;
  for (const k of ['milk', 'wool']) if (game.resources[k] === undefined) game.resources[k] = 0;
  for (const b of game.buildings) if (b.type === 'field' && !b.crop) b.crop = { stage: 'unplowed' };
  if (!game.households) {
    game.households = [startingHousehold()];
    game.nextPerson = 6;
    game.hungry = false;
    const home = finished(game, 'shelter')[0];
    if (home) game.households[0].home = home.id;
    addLog(game, 'Meet your family, the House of Tavor: Tavor, Lina, Oren, Noga and young Ziv.');
  }
  if (!game.story) game.story = { stage: null, cards: [] }; // games from before the story: free play
  if (!game.stats) game.stats = { wood: 0, stone: 0, sown: 0, reaped: 0, offerings: 0 };
  if (!game.remembered) game.remembered = [];
  if (!game.tools) {
    // Version 5: people cards and tools. Hand out tools, and give waiting jobs to free people.
    game.tools = ['axe', 'digger', 'sickle'].map((kind) => ({ id: game.nextId++, kind, holder: null }));
    const crewNow = crew(game).filter((w) => w.rate > 0);
    crewNow.slice(0, 2).forEach((w, i) => { game.tools[i].holder = w.id; });
    for (const job of game.jobs) {
      const free = crewNow.find((w) => !game.jobs.some((j) => j.worker === w.id));
      job.worker = free ? free.id : null;
      if (free) free.obj.place = placeOfJob(job);
    }
    addLog(game, 'New: each person has a card in 👪 People. Move them to a place and choose their work.');
  }
  game.workers = adults(game);
  game.version = 5;
  return game;
}

// Everyone who can be given work: Adam's family one by one, other households as one card each.
function workRate(m) {
  if (m.created || m.age >= GROWN_AGE) return 1;
  if (m.age >= WORK_AGE) return 0.5;
  return 0;
}
function crew(game) {
  const list = [];
  for (const h of game.households) {
    if (h.biblical) {
      for (const m of h.members) list.push({ id: `p${m.id}`, kind: 'person', name: m.name, obj: m, rate: workRate(m) });
    } else {
      // the household card is its men and boys; the women and girls keep their camp
      const rate = h.members.filter((m) => m.sex !== 'f').reduce((n, m) => n + workRate(m), 0);
      list.push({ id: `h${h.id}`, kind: 'team', name: h.name, obj: h, rate });
    }
  }
  for (const w of list) {
    const p = w.obj.place;
    if (!p || (!PLACES[p] && !game.buildings.some((b) => `b${b.id}` === p))) w.obj.place = 'camp';
  }
  return list;
}
const worker = (game, id) => crew(game).find((w) => w.id === id);
const jobOf = (game, id) => game.jobs.find((j) => j.worker === id);
const toolOf = (game, id) => game.tools.find((t) => t.holder === id);
const placeOfJob = (job) => (job.kind === 'gather' ? (job.type === 'R' ? 'stones' : 'woods')
  : job.kind === 'make' || job.kind === 'camp' || job.kind === 'chore' ? 'camp' : job.buildingId ? `b${job.buildingId}` : 'camp');

function placeName(game, place) {
  if (PLACES[place]) return PLACES[place].name;
  const b = game.buildings.find((k) => `b${k.id}` === place);
  if (!b) return 'Camp';
  const def = BUILDINGS[b.type];
  const same = game.buildings.filter((k) => k.type === b.type);
  const n = same.length > 1 ? ` ${same.indexOf(b) + 1}` : '';
  return b.done ? `${def.name}${n}` : `${def.name}${n} (to build)`;
}

// Map tile nearest the camp with this feature that nobody is working on.
function nearestFeature(game, map, codes) {
  const s0 = map.start || { x: 0, y: 0 };
  let best = null, bd = Infinity;
  for (let y = 0; y < map.h; y++) {
    for (let x = 0; x < map.w; x++) {
      if (!codes.includes(map.features[tileIndex(map, x, y)])) continue;
      if (occupied(game, x, y)) continue;
      const d = Math.abs(x - s0.x) + Math.abs(y - s0.y);
      if (d < bd) { bd = d; best = { x, y }; }
    }
  }
  return best;
}

function addLog(game, text) {
  const c = calendar(game.day, game.climate);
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

// ---------- farm and flock status ----------

const finished = (game, type) => game.buildings.filter((b) => b.type === type && b.done);
const grainCap = (game) => GRAIN_BASE + GRAIN_PER_STORE * finished(game, 'storehouse').length;
const animalSpace = (game) => CAMP_SPACE + PEN_SPACE * finished(game, 'pen').length;
const animals = (game) => game.flock.sheep + game.flock.goats;

function flockStatus(game, map) {
  const centers = [map.start, ...finished(game, 'pen')];
  const built = new Set(game.buildings.map((b) => tileIndex(map, b.x, b.y)));
  const seen = new Set();
  for (const c of centers) {
    for (let y = c.y - PASTURE_RADIUS; y <= c.y + PASTURE_RADIUS; y++) {
      for (let x = c.x - PASTURE_RADIUS; x <= c.x + PASTURE_RADIUS; x++) {
        if (!inside(map, x, y)) continue;
        const i = tileIndex(map, x, y);
        const t = map.terrain[i], f = map.features[i];
        if ((t === 'G' || t === 'H' || t === 'B') && f !== 'T' && f !== 'R' && !built.has(i)) seen.add(i);
      }
    }
  }
  const dry = calendar(game.day, game.climate).season === 'dry';
  const pastureFeeds = Math.floor(seen.size * (dry ? 0.5 : 1));

  let water = finished(game, 'well').length > 0;
  if (!water) {
    outer: for (const c of centers) {
      for (let y = c.y - WATER_RADIUS; y <= c.y + WATER_RADIUS; y++) {
        for (let x = c.x - WATER_RADIUS; x <= c.x + WATER_RADIUS; x++) {
          if (inside(map, x, y) && map.terrain[tileIndex(map, x, y)] === 'W') { water = true; break outer; }
        }
      }
    }
  }
  const count = animals(game);
  return {
    sheep: game.flock.sheep,
    goats: game.flock.goats,
    space: animalSpace(game),
    pastureFeeds,
    pastureOk: count <= pastureFeeds,
    water,
    grain: Math.floor((game.resources.barley || 0) + (game.resources.wheat || 0)),
    grainCap: grainCap(game),
    people: people(game).length,
    adults: adults(game),
    eatPerDay: people(game).reduce((n, m) => n + (isGrown(m) ? EAT.adult : EAT.child), 0),
    seedReserve: seedReserve(game),
    freeShelters: Math.max(0, finished(game, 'shelter').length - game.households.filter((h) => h.home !== 'camp').length),
    hungry: !!game.hungry,
    watch: watchStatus(game),
    meals: Math.floor(game.meals || 0),
    campChore: game.campChore || null,
    waterNear: null,
    mealDays: dailyNeed(game) ? Math.floor((game.meals || 0) / dailyNeed(game)) : 0,
    mealCap: MEAL_DAYS,
    cooks: cookRate(game),
    unprepared: !!game.unprepared,
    littleOnes: people(game).filter((m) => !m.created && m.age < WORK_AGE).length,
    littleOnesAlone: people(game).some((m) => !m.created && m.age < WORK_AGE && game.households.find((h) => h.members.includes(m)).biblical)
      && !game.jobs.some((j) => j.kind === 'camp' && j.worker),
  };
}

// Is someone keeping the flock, and how long has it been left alone?
function watchStatus(game) {
  const kept = game.jobs.some((j) => j.kind === 'keep' && j.worker);
  const alone = kept ? 0 : Math.floor(game.unwatched || 0);
  const left = Math.max(0, WATCH_GRACE - (game.unwatched || 0));
  return {
    kept, alone, daysLeft: Math.ceil(left),
    danger: !kept && left <= 0,
    warning: !kept && left > 0 && left <= WATCH_WARN,
    lost: game.flockLost || 0,
    every: finished(game, 'pen').length ? LOSS_EVERY.pen : LOSS_EVERY.open,
  };
}

function wildAnimals(game, step) {
  const kept = game.jobs.some((j) => j.kind === 'keep' && j.worker);
  if (kept || animals(game) === 0) { game.unwatched = 0; game.predator = 0; game.flockWarned = false; return; }
  game.unwatched = (game.unwatched || 0) + step;
  if (!game.flockWarned && game.unwatched >= WATCH_GRACE - WATCH_WARN) {
    game.flockWarned = true;
    addLog(game, `No one is keeping the flock. Wild animals are near. Send someone with a shepherd’s staff to the pen.`);
  }
  if (game.unwatched < WATCH_GRACE) return;
  game.predator = (game.predator || 0) + step;
  const every = finished(game, 'pen').length ? LOSS_EVERY.pen : LOSS_EVERY.open;
  while (game.predator >= every) {
    game.predator -= every;
    // take from the bigger group, but always leave one sheep and one goat
    const kind = game.flock.sheep >= game.flock.goats ? 'sheep' : 'goats';
    const other = kind === 'sheep' ? 'goats' : 'sheep';
    const pick = game.flock[kind] > 1 ? kind : game.flock[other] > 1 ? other : null;
    if (!pick) return;
    game.flock[pick] -= 1;
    game.flockLost = (game.flockLost || 0) + 1;
    game.flockLossNews = (game.flockLossNews || 0) + 1;   // for the page's sound
    addLog(game, `A wild animal took one of your ${pick === 'sheep' ? 'sheep' : 'goats'} in the night. Keep the flock!`);
  }
}

function addGrain(game, crop, amount) {
  const room = Math.max(0, grainCap(game) - (game.resources.barley + game.resources.wheat));
  const kept = Math.min(room, amount);
  game.resources[crop] += kept;
  return { kept, lost: amount - kept };
}

// ---------- households: food, homes, growing families ----------

const seedReserve = (game) => 2 * finished(game, 'field').length; // grain kept back for sowing

// Everyone eats a little every step: milk first (it spoils), then barley, then wheat.
// Seed grain is only eaten when there is nothing else.
// Take raw food (milk first, then barley, then wheat, keeping seed back while we can).
// Returns how much could not be found.
function takeRaw(game, need) {
  const r = game.resources;
  const fromCurds = Math.min(need, (r.curds || 0) * CURDS_FOOD);
  r.curds = (r.curds || 0) - fromCurds / CURDS_FOOD;
  need -= fromCurds;
  const fromFlour = Math.min(need, r.flour || 0);
  r.flour = (r.flour || 0) - fromFlour;
  need -= fromFlour;
  const fromMilk = Math.min(need, (r.milk || 0) * MILK_FOOD);
  r.milk -= fromMilk / MILK_FOOD;
  need -= fromMilk;
  const reserve = seedReserve(game);
  for (const pass of ['spare', 'seed']) {
    for (const crop of ['barley', 'wheat']) {
      if (need <= 0) break;
      const keep = pass === 'spare' ? Math.min(r[crop], reserve / 2) : 0;
      const eat = Math.min(need, Math.max(0, r[crop] - keep));
      if (pass === 'seed' && eat > 0 && !game.ateSeed) {
        game.ateSeed = true;
        addLog(game, 'Food ran short, so the family ate grain that was kept for seed.');
      }
      r[crop] -= eat;
      need -= eat;
    }
  }
  return Math.max(0, need);
}

const dailyNeed = (game) => people(game).reduce((n, m) => n + (isGrown(m) ? EAT.adult : EAT.child), 0);

// Whoever keeps the camp makes food ready: Adam's family by the card on "Keep the camp",
// other households by their own women and girls.
function cookRate(game) {
  let rate = 0;
  for (const j of game.jobs) {
    if (j.kind !== 'camp' || !j.worker) continue;
    const w = worker(game, j.worker);
    if (w) rate += w.rate;
  }
  for (const h of game.households) {
    if (!h.biblical) rate += h.members.filter((m) => m.sex === 'f').reduce((n, m) => n + workRate(m), 0);
  }
  if (rate === 0) {
    // nobody keeps the camp: whoever is waiting there for a meal has to cook it themselves
    for (const w of crew(game)) if (w.obj.waitingMeal) rate += w.rate * SELF_COOK;
  }
  return rate;
}

// Is there a river near the camp, or a well? Then water trips are short.
function waterNear(game, map) {
  if (finished(game, 'well').length) return true;
  const c = map.start;
  for (let y = c.y - NEAR_WATER; y <= c.y + NEAR_WATER; y++) {
    for (let x = c.x - NEAR_WATER; x <= c.x + NEAR_WATER; x++) {
      if (inside(map, x, y) && map.terrain[tileIndex(map, x, y)] === 'W') return true;
    }
  }
  return false;
}
function choreDays(game, map, kind) {
  return kind === 'water' && !waterNear(game, map) ? 1 : CHORES[kind].days;
}

// Do one chore: returns false if it cannot be done (nothing to grind, no milk, store full).
function doChore(game, kind, fraction = 1) {
  const r = game.resources, c = CHORES[kind];
  const [res, amount] = Object.entries(c.gives)[0];
  if ((r[res] || 0) >= CAMP_CAP[res]) return false;
  let k = fraction;
  if (kind === 'grind') {
    const spare = Math.max(0, (r.barley + r.wheat) - seedReserve(game));
    if (spare <= 0.01) return false;
    k = Math.min(k, spare / c.uses);
    let take = c.uses * k;
    for (const crop of ['barley', 'wheat']) { const t = Math.min(take, r[crop]); r[crop] -= t; take -= t; }
  }
  if (kind === 'churn') {
    if ((r.milk || 0) < 1) return false;
    k = Math.min(k, r.milk / c.uses);
    r.milk -= c.uses * k;
  }
  r[res] = Math.min(CAMP_CAP[res], (r[res] || 0) + amount * k);
  return true;
}

// Food made ready from flour, curds and milk, using water and firewood.
function cookFood(game, want) {
  const r = game.resources;
  const can = Math.min(want, (r.water || 0) / COOK_USES.water, (r.firewood || 0) / COOK_USES.firewood);
  let need = can;
  const fromFlour = Math.min(need, r.flour || 0); r.flour -= fromFlour; need -= fromFlour;
  const fromCurds = Math.min(need, (r.curds || 0) * CURDS_FOOD); r.curds -= fromCurds / CURDS_FOOD; need -= fromCurds;
  const fromMilk = Math.min(need, (r.milk || 0) * MILK_FOOD); r.milk -= fromMilk / MILK_FOOD; need -= fromMilk;
  const made = can - need;
  r.water -= made * COOK_USES.water;
  r.firewood -= made * COOK_USES.firewood;
  game.meals = (game.meals || 0) + made;
  return made;
}

// Keeping the camp: the keepers' time goes to whatever is needed most, in small pieces.
function campChores(game, map, step) {
  let time = cookRate(game) * step;           // days of work at the camp this step
  if (time <= 0) { game.campChore = null; return; }
  const r = game.resources;
  const need = dailyNeed(game);
  const target = MEAL_DAYS * need;
  const ingredients = () => (r.flour || 0) + (r.curds || 0) * CURDS_FOOD + (r.milk || 0) * MILK_FOOD;
  const spareGrain = () => Math.max(0, (r.barley + r.wheat) - seedReserve(game));
  let last = null, guard = 0;
  while (time > 0.0001 && guard++ < 40) {
    let chore = null;
    const short = (game.meals || 0) < target;
    if (short && (r.water || 0) < COOK_USES.water * 2) chore = 'water';
    else if (short && (r.firewood || 0) < COOK_USES.firewood * 2) chore = 'firewood';
    else if (short && ingredients() < 1 && spareGrain() > 0.01) chore = 'grind';
    else if (short && ingredients() > 0.05) chore = 'cook';
    else if ((r.milk || 0) >= MILK_CAP * 0.5) chore = 'churn';
    else if ((r.water || 0) < CAMP_CAP.water * 0.5) chore = 'water';
    else if ((r.firewood || 0) < CAMP_CAP.firewood * 0.4) chore = 'firewood';
    else if ((r.flour || 0) < 8 && spareGrain() > 2) chore = 'grind';
    if (!chore) break;                          // all done: the keepers rest and watch the children
    const slice = Math.min(time, 0.05);
    time -= slice;
    if (chore === 'cook') cookFood(game, Math.min(slice * COOK_RATE, target - game.meals));
    else if (!doChore(game, chore, slice / choreDays(game, map, chore))) break;
    last = chore;
  }
  game.campChore = last;
}

function feed(game, step) {
  let need = dailyNeed(game) * step;
  const fromMeals = Math.min(need, game.meals || 0);
  game.meals = (game.meals || 0) - fromMeals;
  need -= fromMeals;
  const unprepared = need > 0.0001;
  const short = unprepared ? takeRaw(game, need) : 0;
  const hungry = short > 0.0001;
  if (hungry && !game.hungry) addLog(game, 'Your people are hungry! Work goes slowly. Milk the goats, reap grain, and build up your stores.');
  if (!hungry && game.hungry) addLog(game, 'Your people have enough to eat again.');
  if (unprepared && !hungry && !game.unprepared) addLog(game, 'No food is ready, so people eat raw grain and milk as they work. Have someone keep the camp and cook.');
  game.hungry = hungry;
  game.unprepared = unprepared && !hungry;
}

function freeShelter(game) {
  const taken = new Set(game.households.map((h) => h.home));
  return finished(game, 'shelter').find((b) => !taken.has(b.id));
}

function familyEvents(game, c) {
  const grain = () => game.resources.barley + game.resources.wheat;

  // A new year: everyone grows a year older.
  if (c.monthIndex === 0) {
    for (const m of people(game)) {
      m.age += 1;
      if (m.age === GROWN_AGE) addLog(game, `${m.name} has grown up and now works with the family.`);
    }
  }

  // Wheat harvest and feasting: well-fed families may welcome a child.
  if (c.monthIndex === BIRTH_FEAST_MONTH && !game.hungry) {
    for (const h of game.households) {
      if (h.biblical) continue; // biblical births follow the story, not chance
      const parents = h.members.filter((m) => m.parent);
      const kids = h.members.filter((m) => !m.parent && !isGrown(m)).length;
      if (parents.length === 2 && kids < MAX_CHILDREN && grain() >= seedReserve(game) + 5 && Math.random() < 0.6) {
        const sex = Math.random() < 0.5 ? 'm' : 'f';
        const name = pickName(game, sex);
        h.members.push({ id: game.nextPerson++, name, sex, age: 0 });
        addLog(game, `A ${sex === 'm' ? 'son' : 'daughter'}, ${name}, was born to the ${h.name}.`);
      }
    }
  }

  // After the harvest: a grown child with an empty shelter waiting marries and starts a household.
  if (c.monthIndex === MARRY_MONTH && !game.hungry) {
    const home = freeShelter(game);
    if (!home) return;
    for (const h of game.households) {
      if (h.biblical) continue;
      const child = h.members.find((m) => !m.parent && m.age >= 16);
      if (!child) continue;
      h.members = h.members.filter((m) => m.id !== child.id);
      const sex = child.sex === 'm' ? 'f' : 'm';
      const spouse = { id: game.nextPerson++, name: pickName(game, sex), sex, age: child.age + (sex === 'm' ? 2 : -1), parent: true };
      game.households.push({
        id: Math.max(...game.households.map((x) => x.id)) + 1,
        name: `House of ${child.sex === 'm' ? child.name : spouse.name}`,
        home: home.id,
        members: [{ ...child, parent: true }, spouse],
      });
      addLog(game, `${child.name} married ${spouse.name}, from a neighboring family. They moved into the new shelter.`);
      return; // one wedding a year
    }
  }
}

// When a shelter is finished, the family living in the camp tent moves in.
function moveIn(game, shelter) {
  const h = game.households.find((x) => x.home === 'camp');
  if (h) {
    h.home = shelter.id;
    addLog(game, `The ${h.name} moved from the tent into their new home.`);
  }
}

// Things that happen when a new month begins.
function newMonth(game, map, c) {
  familyEvents(game, c);
  for (const b of finished(game, 'field')) {
    if (b.crop.stage === 'sown' && CROPS[b.crop.type].ripeMonth === c.monthIndex) b.crop.stage = 'ripe';
  }
  for (const [type, def] of Object.entries(CROPS)) {
    if (def.ripeMonth === c.monthIndex && finished(game, 'field').some((b) => b.crop.stage === 'ripe' && b.crop.type === type)) {
      addLog(game, `The ${type} is ripe. Time to reap!`);
    }
  }
  if (c.monthIndex === 2) addLog(game, 'It is sowing time. Plow and sow your fields.');
  if (c.monthIndex === SHEAR_MONTHS[0] && game.flock.sheep > 0) addLog(game, 'It is time to shear the sheep.');

  if (c.monthIndex === BIRTH_MONTH) {
    const st = flockStatus(game, map);
    const room = Math.max(0, st.space - animals(game));
    if (!st.water) addLog(game, 'No lambs this year: the flock needs water nearby (the river or a well).');
    else if (!st.pastureOk) addLog(game, 'No lambs this year: there is not enough pasture for the flock.');
    else if (room === 0) addLog(game, 'No lambs this year: there is no room. Build a sheep and goat pen.');
    else {
      // a shepherd keeping the flock brings more lambs through
      const keeper = game.jobs.some((j) => j.kind === 'keep' && j.worker);
      const half = keeper ? Math.ceil : Math.floor;
      let lambs = half(game.flock.sheep / 2), kids = half(game.flock.goats / 2);
      lambs = Math.min(lambs, room);
      kids = Math.min(kids, room - lambs);
      game.flock.sheep += lambs;
      game.flock.goats += kids;
      if (lambs + kids > 0) addLog(game, `New life in the flock: ${lambs} lamb${lambs === 1 ? '' : 's'} and ${kids} kid${kids === 1 ? '' : 's'} were born.`);
    }
  }
}

// ---------- the clock ----------

function advance(game, map, now = Date.now()) {
  const elapsed = Math.max(0, Math.min(now - (game.lastTick || now), MAX_STEP_MS));
  game.lastTick = now;
  if (!game.speed) return false;
  let days = (elapsed / DAY_MS) * game.speed;
  let mapChanged = false;
  const st = flockStatus(game, map);
  const kept = game.jobs.some((j) => j.kind === 'keep' && j.worker);
  const milkRate = (game.flock.goats * MILK.goats + game.flock.sheep * MILK.sheep) * (kept ? 1.5 : 1) *
    (st.water ? 1 : 0.5) * (st.pastureOk ? 1 : Math.max(0.2, st.pastureFeeds / Math.max(1, animals(game))));

  // Step through in small pieces so jobs finish on the right day.
  while (days > 0) {
    const step = Math.min(days, 0.25);
    days -= step;
    const before = calendar(game.day, game.climate);
    game.day += step;
    const after = calendar(game.day, game.climate);
    if (after.monthIndex !== before.monthIndex) newMonth(game, map, after);
    game.resources.milk = Math.min(MILK_CAP, (game.resources.milk || 0) + milkRate * step);
    campChores(game, map, step);
    game.resources.milk = Math.max(0, (game.resources.milk || 0) * (1 - MILK_SPOIL * step)); // fresh milk spoils
    feed(game, step);
    wildAnimals(game, step);
    game.workers = adults(game);
    if (game.climate === 'rain' && after.season !== before.season) {
      addLog(game, after.season === 'rainy' ? 'The early rains have come.' : 'The rains have ended. The dry season begins.');
    }

    // Each job moves on only with someone working it (one job per card).
    // hungry people work slowly; eating raw, unprepared food slows them a little
    const pace = game.hungry ? 0.5 : game.unprepared ? UNPREPARED_PACE : 1;
    const team = crew(game);
    // In the family's way, a woman or girl idle at the camp keeps it (unless the player stopped her).
    for (const w of team) {
      if (w.kind === 'person' && w.obj.sex === 'f' && w.rate > 0 && w.obj.place === 'camp' && w.obj.autoCamp !== false && !jobOf(game, w.id)) {
        game.jobs.push({ id: game.nextId++, kind: 'camp', x: map.start.x, y: map.start.y, days: 1, progress: 0, worker: w.id });
      }
    }
    // Working away from the camp: every few days, walk back for a meal.
    for (const w of team) {
      const o = w.obj, j = jobOf(game, w.id);
      if (o.eating > 0) {
        o.eating = Math.max(0, o.eating - step);
        if (!o.eating) {
          // No going back out without a meal. If none is ready, wait at the camp until it is.
          const portion = MEAL_PORTION * Math.max(1, w.rate);
          const r = game.resources;
          const rawLeft = (r.milk || 0) * MILK_FOOD + (r.barley || 0) + (r.wheat || 0);
          if ((game.meals || 0) >= portion) {
            game.meals -= portion;
            o.away = 0; o.waitingMeal = false; o.waited = 0;
          } else if (rawLeft < 0.05 && (o.waited || 0) >= 1) {
            // nothing at all to cook: after a day they go back and gather what they can find
            o.away = 0; o.waitingMeal = false; o.waited = 0;
            addLog(game, `${w.name} found nothing to eat at the camp and went back out hungry.`);
          } else {
            if (!o.waitingMeal) addLog(game, `${w.name} is waiting at the camp: no food is ready.`);
            o.waitingMeal = true;
            o.waited = (o.waited || 0) + 0.25;
            o.eating = 0.25; // check again in a quarter day
          }
        }
        continue;
      }
      if (!j || o.place === 'camp') { o.away = 0; continue; }
      o.away = (o.away || 0) + step;
      if (o.away >= AWAY_DAYS) o.eating = MEAL_BREAK;
    }
    const done = [];
    for (const job of game.jobs) {
      if (!job.worker || job.kind === 'keep' || job.kind === 'camp') continue;
      const w = team.find((x) => x.id === job.worker);
      if (!w || w.rate <= 0) { job.worker = null; continue; }
      if (w.obj.eating > 0) continue; // gone back to the camp to eat
      job.progress = Math.min(1, job.progress + (step * pace * Math.min(w.rate, 3)) / job.days);
      if (job.progress >= 1) done.push(job);
    }
    for (const job of done) {
      game.jobs = game.jobs.filter((j) => j.id !== job.id);
      if (job.kind === 'build') {
        const b = game.buildings.find((x) => x.id === job.buildingId);
        if (b) {
          b.done = true;
          if (b.type === 'field') b.crop = { stage: 'unplowed' };
          if (b.type === 'shelter') moveIn(game, b);
          addLog(game, `The ${BUILDINGS[b.type].name.toLowerCase()} is finished.`);
        }
      } else if (job.kind === 'plow' || job.kind === 'sow' || job.kind === 'reap') {
        finishFieldJob(game, job);
      } else if (job.kind === 'shear') {
        const wool = game.flock.sheep;
        game.resources.wool += wool;
        game.shearedYear = calendar(game.day, game.climate).year;
        addLog(game, `The sheep are sheared: +${wool} wool.`);
      } else if (job.kind === 'chore') {
        doChore(game, job.chore, 1);
      } else if (job.kind === 'make') {
        const t = TOOLS[job.tool];
        const holder = job.worker && !toolOf(game, job.worker) ? job.worker : null;
        game.tools.push({ id: game.nextId++, kind: job.tool, holder });
        const w = team.find((x) => x.id === job.worker);
        addLog(game, `${w ? w.name : 'Someone'} made ${an(t.name.toLowerCase())} ${t.icon}.`);
      } else if (job.kind === 'gather') {
        const g = GATHER[job.type];
        for (const [k, v] of Object.entries(g.gives)) {
          game.resources[k] = (game.resources[k] || 0) + v;
          game.stats[k] = (game.stats[k] || 0) + v;
        }
        setFeature(map, job.x, job.y, '.');
        mapChanged = true;
        addLog(game, `${g.action} done: +${costText(g.gives)}.`);
        // keep at it: go on to the next tree, bush or rock
        if (job.repeat && job.worker) {
          const next = nearestFeature(game, map, job.type);
          const w = team.find((x) => x.id === job.worker), tool = w && toolOf(game, w.id);
          if (next && w && (job.type !== 'T' || (tool && tool.kind === 'axe'))) {
            game.jobs.push({ id: game.nextId++, kind: 'gather', type: job.type, x: next.x, y: next.y, days: g.days, progress: 0, worker: job.worker, repeat: true });
          }
        }
      }
      // Work done: the person walks back to the camp, ready for the next job.
      // (Someone still gathering, tree after tree, stays out until there is nothing left.)
      const w = job.worker && team.find((x) => x.id === job.worker);
      if (w && !game.jobs.some((j) => j.worker === w.id) && w.obj.place !== 'camp') {
        w.obj.place = 'camp';
        addLog(game, `${w.name} ${w.kind === 'team' ? 'come' : 'comes'} back to the camp.`);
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
  if (job && job.kind !== 'build' && job.kind !== 'gather') {
    // stop field work or shearing; seed is returned if sowing hadn't finished
    if (job.kind === 'sow') game.resources[job.crop] += CROPS[job.crop].seed;
    game.jobs = game.jobs.filter((j) => j.id !== job.id);
    return null;
  }
  if (b) {
    const living = game.households.find((h) => h.home === b.id);
    if (living) return `The ${living.name} lives here. You can't take down a home that people live in.`;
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

function finishFieldJob(game, job) {
  const b = game.buildings.find((k) => k.id === job.buildingId);
  if (!b) return;
  if (job.kind === 'plow') {
    b.crop = { stage: 'plowed' };
    addLog(game, 'A field is plowed and ready for seed.');
  } else if (job.kind === 'sow') {
    b.crop = { stage: 'sown', type: job.crop, late: job.late };
    game.stats.sown += 1;
    addLog(game, `A field is sown with ${job.crop}.`);
  } else if (job.kind === 'reap') {
    const crop = b.crop.type;
    const amount = Math.round(CROPS[crop].yield * job.ground * (b.crop.late ? 0.8 : 1));
    const { kept, lost } = addGrain(game, crop, amount);
    b.crop = { stage: 'unplowed' };
    game.stats.reaped += 1;
    addLog(game, `Reaped and threshed: +${kept} ${crop}.` + (lost ? ` ${lost} was lost: no room to store it. Build a storehouse.` : ''));
  }
}

function fieldWork(game, map, x, y, work, crop) {
  const b = game.buildings.find((k) => k.x === x && k.y === y && k.type === 'field');
  if (!b || !b.done) return 'There is no finished field there.';
  if (game.jobs.some((j) => j.buildingId === b.id)) return 'Someone is already working this field.';
  const c = calendar(game.day, game.climate);
  if (work === 'plow') {
    if (b.crop.stage !== 'unplowed') return 'This field is already plowed.';
    game.jobs.push({ id: game.nextId++, kind: 'plow', x, y, days: FIELD_JOBS.plow.days, progress: 0, buildingId: b.id });
    return null;
  }
  if (work === 'sow') {
    const def = CROPS[crop];
    if (!def) return 'Choose barley or wheat.';
    if (b.crop.stage !== 'plowed') return 'Plow the field before sowing.';
    if (!SOW_MONTHS.includes(c.monthIndex)) return 'It is not sowing time. Sow in the Sowing or Late sowing months.';
    if ((game.resources[crop] || 0) < def.seed) return `You need ${def.seed} ${crop} for seed.`;
    game.resources[crop] -= def.seed;
    game.jobs.push({
      id: game.nextId++, kind: 'sow', x, y, crop, late: LATE_SOW_MONTHS.includes(c.monthIndex),
      days: FIELD_JOBS.sow.days, progress: 0, buildingId: b.id,
    });
    return null;
  }
  if (work === 'reap') {
    if (b.crop.stage !== 'ripe') return 'Nothing is ripe here yet.';
    const ground = map.terrain[tileIndex(map, x, y)] === 'F' ? 1 : 0.6;
    game.jobs.push({ id: game.nextId++, kind: 'reap', x, y, ground, days: FIELD_JOBS.reap.days, progress: 0, buildingId: b.id });
    return null;
  }
  return 'Unknown work.';
}

function shear(game, x, y) {
  const b = game.buildings.find((k) => k.x === x && k.y === y && k.type === 'pen' && k.done);
  if (!b) return 'Shear the sheep at a finished pen.';
  const c = calendar(game.day, game.climate);
  if (!SHEAR_MONTHS.includes(c.monthIndex)) return 'Sheep are sheared at harvest time, in the Barley or Wheat harvest months.';
  if (game.shearedYear === c.year) return 'The sheep were already sheared this year.';
  if (game.flock.sheep === 0) return 'You have no sheep to shear.';
  if (game.jobs.some((j) => j.kind === 'shear')) return 'The sheep are already being sheared.';
  game.jobs.push({ id: game.nextId++, kind: 'shear', x, y, days: 1, progress: 0, buildingId: b.id });
  return null;
}

// ---------- people cards: moving, tools, and choosing work ----------

// The work a card can do where it is, with the tool it carries.
// Each: { work, crop?, tool?, label, days, ok, why? }
function workOptions(game, map, w) {
  if (w.rate <= 0) return [];
  const place = w.obj.place || 'camp';
  const tool = toolOf(game, w.id);
  const has = (kind) => tool && tool.kind === kind;
  const need = (kind) => `Needs ${an(TOOLS[kind].name.toLowerCase())} ${TOOLS[kind].icon}. Drag one onto this card.`;
  const c = calendar(game.day, game.climate);
  const opts = [];
  const waiting = game.jobs.filter((j) => !j.worker && placeOfJob(j) === place);
  for (const j of waiting) {
    const what = j.kind === 'build' ? `Build the ${BUILDINGS[j.type].name.toLowerCase()}` : j.kind === 'make' ? `Make the ${TOOLS[j.tool].name.toLowerCase()}`
      : { plow: 'Plow', sow: `Sow ${j.crop}`, reap: 'Reap', shear: 'Shear the sheep' }[j.kind] || 'Work';
    const toolNeed = { plow: 'digger', reap: 'sickle', shear: 'sickle' }[j.kind];
    opts.push({ work: 'resume', job: j.id, label: `${what} (${Math.floor(j.progress * 100)}% done)`, days: j.days * (1 - j.progress),
      ok: !toolNeed || has(toolNeed), why: toolNeed && !has(toolNeed) ? need(toolNeed) : null });
  }
  if (place === 'camp') {
    opts.push({ work: 'camp', label: 'Keep the camp: water, firewood, grinding, cooking, the little ones', days: 0, ok: true });
    for (const [kind, c] of Object.entries(CHORES)) {
      const [res] = Object.keys(c.gives);
      const full = (game.resources[res] || 0) >= CAMP_CAP[res];
      const none = (kind === 'grind' && (game.resources.barley + game.resources.wheat) - seedReserve(game) < c.uses)
        || (kind === 'churn' && (game.resources.milk || 0) < c.uses);
      opts.push({ work: 'chore', chore: kind, label: `${c.name} ${c.icon}`, days: choreDays(game, map, kind), ok: !full && !none,
        why: full ? `The ${res} store is full (${CAMP_CAP[res]}).` : none ? (kind === 'grind' ? 'No spare grain (seed is kept back).' : `Needs ${c.uses} milk.`) : null });
    }
    for (const [kind, t] of Object.entries(TOOLS)) {
      const ok = canAfford(game, t.cost);
      opts.push({ work: 'make', tool: kind, label: `Make ${an(t.name.toLowerCase())} ${t.icon} · ${costText(t.cost)}`, days: t.days, ok, why: ok ? null : `Needs ${costText(t.cost)}.` });
    }
    // with no pen yet, the flock grazes by the camp and can be kept from here
    if (!finished(game, 'pen').length && animals(game) > 0 && !game.jobs.some((j) => j.kind === 'keep')) {
      opts.push({ work: 'keep', label: 'Keep the flock (watch for wild animals)', days: 0, ok: has('staff'), why: has('staff') ? null : need('staff') });
    }
  } else if (place === 'woods') {
    const tree = nearestFeature(game, map, 'T'), brush = nearestFeature(game, map, 'U');
    opts.push({ work: 'wood', label: `Cut wood (+${GATHER.T.gives.wood})`, days: GATHER.T.days, ok: !!tree && has('axe'), why: !tree ? 'No trees left to cut.' : has('axe') ? null : need('axe') });
    opts.push({ work: 'brush', label: `Clear brush (+${GATHER.U.gives.wood})`, days: GATHER.U.days, ok: !!brush, why: brush ? null : 'No brush left nearby.' });
  } else if (place === 'stones') {
    const rock = nearestFeature(game, map, 'R');
    opts.push({ work: 'stone', label: `Quarry stone (+${GATHER.R.gives.stone})`, days: GATHER.R.days, ok: !!rock, why: rock ? null : 'No rocks left to quarry.' });
  } else {
    const b = game.buildings.find((k) => `b${k.id}` === place);
    if (b && b.done && b.type === 'field' && !game.jobs.some((j) => j.buildingId === b.id)) {
      const stage = b.crop.stage;
      if (stage === 'unplowed') opts.push({ work: 'plow', label: 'Plow the field', days: FIELD_JOBS.plow.days, ok: has('digger'), why: has('digger') ? null : need('digger') });
      if (stage === 'plowed') {
        for (const [crop, def] of Object.entries(CROPS)) {
          const time = SOW_MONTHS.includes(c.monthIndex), seed = (game.resources[crop] || 0) >= def.seed;
          opts.push({ work: 'sow', crop, label: `Sow ${crop} · ${def.seed} seed`, days: FIELD_JOBS.sow.days, ok: time && seed,
            why: !time ? 'It is not sowing time (the Sowing and Late sowing months).' : seed ? null : `Needs ${def.seed} ${crop} for seed.` });
        }
      }
      if (stage === 'ripe') opts.push({ work: 'reap', label: 'Reap and thresh', days: FIELD_JOBS.reap.days, ok: has('sickle'), why: has('sickle') ? null : need('sickle') });
    }
    if (b && b.done && b.type === 'pen') {
      if (game.flock.sheep > 0 && game.shearedYear !== c.year && !game.jobs.some((j) => j.kind === 'shear')) {
        const time = SHEAR_MONTHS.includes(c.monthIndex);
        opts.push({ work: 'shear', label: 'Shear the sheep', days: 1, ok: time && has('sickle'), why: !time ? 'Sheep are sheared in the Barley and Wheat harvest months.' : has('sickle') ? null : need('sickle') });
      }
      if (!game.jobs.some((j) => j.kind === 'keep' && j.buildingId === b.id)) {
        opts.push({ work: 'keep', label: 'Keep the flock (more milk and lambs, safe from wild animals)', days: 0, ok: has('staff'), why: has('staff') ? null : need('staff') });
      }
    }
  }
  return opts;
}

// What the field or pen needs, for the column heading.
function placeNote(game, place) {
  if (place === 'camp') return 'Make tools here';
  if (place === 'woods') return 'Wood and brush';
  if (place === 'stones') return 'Stone for building';
  const b = game.buildings.find((k) => `b${k.id}` === place);
  if (!b) return '';
  if (!b.done) return 'Waiting to be built';
  if (b.type === 'field') return { unplowed: 'Needs plowing', plowed: 'Plowed, ready to sow', sown: `${b.crop.type} growing`, ripe: `${b.crop.type} is ripe!` }[b.crop.stage] || '';
  if (b.type === 'pen') {
    const w = watchStatus(game);
    const watch = w.kept ? 'kept' : w.danger ? '⚠ wild animals!' : w.warning ? `⚠ unwatched, ${w.daysLeft} days left` : 'no one keeping it';
    return `${game.flock.sheep} sheep · ${game.flock.goats} goats · ${watch}`;
  }
  return '';
}

// Where people can be sent: the camp, woods, stony ground, fields, pens and building sites.
function placesList(game) {
  const list = ['camp', 'woods', 'stones'];
  for (const b of game.buildings) if (!b.done || b.type === 'field' || b.type === 'pen') list.push(`b${b.id}`);
  return list.map((p) => ({ id: p, name: placeName(game, p), note: placeNote(game, p),
    type: PLACES[p] ? p : (game.buildings.find((k) => `b${k.id}` === p) || {}).type,
    done: PLACES[p] ? true : !!(game.buildings.find((k) => `b${k.id}` === p) || {}).done }));
}

// Stop what a card is doing. Building and field work wait for someone else, with
// their progress kept; gathering and keeping the flock just stop.
function stopJob(game, id) {
  const job = jobOf(game, id);
  if (!job) return;
  if (job.kind === 'gather' || job.kind === 'keep' || job.kind === 'camp') game.jobs = game.jobs.filter((j) => j !== job);
  else job.worker = null;
}

function moveWorker(game, id, place) {
  const w = worker(game, id);
  if (!w) return 'That person is not here.';
  const valid = placesList(game).some((p) => p.id === place);
  if (!valid) return 'That place is not there any more.';
  if (w.obj.place === place) return null;
  stopJob(game, id);
  w.obj.place = place;
  // (moving someone does not skip a meal they are waiting for)
  if (place === 'camp') w.obj.autoCamp = true;
  return null;
}

// Hand a tool to a card (or put it back at the camp with who = null).
// If the card already carries a tool, the two swap places.
const toolNeeded = (job) => ({ plow: 'digger', reap: 'sickle', shear: 'sickle', keep: 'staff' }[job.kind] || (job.kind === 'gather' && job.type === 'T' ? 'axe' : null));
function giveTool(game, toolId, who) {
  const t = game.tools.find((k) => k.id === toolId);
  if (!t) return 'That tool is not here.';
  if (who) {
    const w = worker(game, who);
    if (!w) return 'That person is not here.';
    if (w.rate <= 0) return `${w.name} is too young to use tools.`;
  }
  const prev = t.holder || null;
  if (prev === (who || null)) return null;
  const old = who ? toolOf(game, who) : null;
  t.holder = who || null;
  if (old) old.holder = prev;
  // anyone left without the tool their work needs stops working
  for (const id of [prev, who].filter(Boolean)) {
    const j = jobOf(game, id), need = j && toolNeeded(j), has = toolOf(game, id);
    if (need && (!has || has.kind !== need)) stopJob(game, id);
  }
  return null;
}

// Start work from a card. opt = { work, crop?, tool?, job? }
function startWork(game, map, id, opt) {
  const w = worker(game, id);
  if (!w) return 'That person is not here.';
  if (w.rate <= 0) return `${w.name} is too young to work.`;
  const choice = workOptions(game, map, w).find((o) => o.work === opt.work &&
    (opt.crop ? o.crop === opt.crop : true) && (opt.tool ? o.tool === opt.tool : true) && (opt.job ? o.job === Number(opt.job) : true)
    && (opt.chore ? o.chore === opt.chore : true));
  if (!choice) return 'That work cannot be done here.';
  if (!choice.ok) return choice.why || 'That work cannot be done now.';
  stopJob(game, id);
  const place = w.obj.place;
  const b = game.buildings.find((k) => `b${k.id}` === place);
  const base = { id: game.nextId++, progress: 0, worker: id };
  if (opt.work === 'resume') {
    const j = game.jobs.find((k) => k.id === Number(opt.job));
    j.worker = id;
    return null;
  }
  if (opt.work === 'make') {
    const t = TOOLS[opt.tool];
    for (const [k, v] of Object.entries(t.cost)) game.resources[k] -= v;
    game.jobs.push({ ...base, kind: 'make', tool: opt.tool, x: map.start.x, y: map.start.y, days: t.days });
    return null;
  }
  if (opt.work === 'wood' || opt.work === 'brush' || opt.work === 'stone') {
    const code = { wood: 'T', brush: 'U', stone: 'R' }[opt.work];
    const spot = nearestFeature(game, map, code);
    game.jobs.push({ ...base, kind: 'gather', type: code, x: spot.x, y: spot.y, days: GATHER[code].days, repeat: true });
    return null;
  }
  if (opt.work === 'plow') { game.jobs.push({ ...base, kind: 'plow', x: b.x, y: b.y, days: FIELD_JOBS.plow.days, buildingId: b.id }); return null; }
  if (opt.work === 'sow') {
    const def = CROPS[opt.crop], c = calendar(game.day, game.climate);
    game.resources[opt.crop] -= def.seed;
    game.jobs.push({ ...base, kind: 'sow', crop: opt.crop, late: LATE_SOW_MONTHS.includes(c.monthIndex), x: b.x, y: b.y, days: FIELD_JOBS.sow.days, buildingId: b.id });
    return null;
  }
  if (opt.work === 'reap') {
    const ground = map.terrain[tileIndex(map, b.x, b.y)] === 'F' ? 1 : 0.6;
    game.jobs.push({ ...base, kind: 'reap', ground, x: b.x, y: b.y, days: FIELD_JOBS.reap.days, buildingId: b.id });
    return null;
  }
  if (opt.work === 'shear') { game.jobs.push({ ...base, kind: 'shear', x: b.x, y: b.y, days: 1, buildingId: b.id }); return null; }
  if (opt.work === 'chore') {
    game.jobs.push({ ...base, kind: 'chore', chore: opt.chore, x: map.start.x, y: map.start.y, days: choreDays(game, map, opt.chore) });
    return null;
  }
  if (opt.work === 'camp') {
    w.obj.autoCamp = true;
    game.jobs.push({ ...base, kind: 'camp', x: map.start.x, y: map.start.y, days: 1 });
    return null;
  }
  if (opt.work === 'keep') {
    const at = b || map.start;
    game.jobs.push({ ...base, kind: 'keep', x: at.x, y: at.y, days: 1, buildingId: b ? b.id : undefined });
    return null;
  }
  return 'Unknown work.';
}

function stopWork(game, id) {
  const job = jobOf(game, id);
  if (!job) return 'Nothing to stop.';
  if (job.kind === 'camp') { const w = worker(game, id); if (w) w.obj.autoCamp = false; }
  stopJob(game, id);
  return null;
}

// The cards as the page shows them.
function crewView(game, map) {
  return crew(game).map((w) => {
    const job = jobOf(game, w.id), tool = toolOf(game, w.id);
    const m = w.kind === 'person' ? w.obj : null;
    return {
      id: w.id, kind: w.kind, name: w.name, rate: w.rate,
      age: m ? m.age : undefined, sex: m ? m.sex : undefined, created: m ? !!m.created : undefined,
      label: m ? m.label : 'reconstruction', role: m ? m.role : undefined,
      members: w.kind === 'team' ? w.obj.members.map((x) => ({ name: x.name, age: x.age })) : undefined,
      place: w.obj.place, placeName: placeName(game, w.obj.place),
      eating: (w.obj.eating || 0) > 0, away: Math.floor(w.obj.away || 0),
      waitingMeal: !!w.obj.waitingMeal,
      women: w.kind === 'team' ? w.obj.members.filter((x) => x.sex === 'f').length : undefined,
      tool: tool ? { id: tool.id, kind: tool.kind } : null,
      job: job ? { id: job.id, kind: job.kind, progress: job.progress, crop: job.crop, tool: job.tool, type: job.type, chore: job.chore } : null,
      options: workOptions(game, map, w),
    };
  });
}

// ---------- the Genesis story ----------

// Tools the story chapters use to change the game.
const storyApi = {
  log: addLog,
  // a new tool, carried by this person (if they have none yet)
  newTool(game, kind, m) {
    if (!game.tools) return;
    const id = `p${m.id}`;
    game.tools.push({ id: game.nextId++, kind, holder: game.tools.some((t) => t.holder === id) ? null : id });
  },
  person: (game, name) => people(game).find((m) => m.name === name),
  addPerson(game, p) {
    const h = game.households.find((x) => x.biblical) || game.households[0];
    h.members.push({ id: game.nextPerson++, ...p });
  },
  removePerson(game, name, note) {
    for (const h of game.households) {
      const m = h.members.find((x) => x.name === name);
      if (m) {
        stopJob(game, `p${m.id}`);
        for (const t of game.tools) if (t.holder === `p${m.id}`) t.holder = null;
        h.members = h.members.filter((x) => x !== m);
        game.remembered.push({ name: m.name, note, ref: m.ref });
      }
    }
  },
  // Many years go by at once, so the story can follow the Bible's timeline.
  passYears(game, years) {
    if (years <= 0) return;
    game.day += years * story.YEAR_DAYS;
    for (const m of people(game)) m.age += years;
    const total = animals(game), space = animalSpace(game);
    const grown = Math.min(space, Math.max(total, total * 2));
    if (total > 0 && grown > total) {
      const sheep = Math.round((game.flock.sheep / total) * grown);
      game.flock = { sheep, goats: grown - sheep };
    }
    for (const b of finished(game, 'field')) if (b.crop.stage !== 'plowed') b.crop = { stage: 'unplowed' };
    game.shearedYear = 0;
  },
  addTavor(game) {
    const h = startingHousehold();
    h.id = Math.max(...game.households.map((x) => x.id)) + 1;
    h.note = 'A family of Adam’s descendants. Scripture does not name them; the names are the game’s own.';
    for (const m of h.members) { m.id = game.nextPerson++; m.label = 'reconstruction'; }
    const home = freeShelter(game);
    h.home = home ? home.id : 'camp';
    game.households.push(h);
    addLog(game, 'The House of Tavor, a family of Adam’s descendants, has moved into the new shelter.');
  },
};

function storyTasks(game, map) {
  const stage = story.byId[game.story && game.story.stage];
  if (!stage) return null;
  const st = flockStatus(game, map);
  const f = (g, type) => finished(g, type).length;
  return stage.tasks.map((t) => ({
    label: t.label,
    done: !!t.check(game, f, st),
    have: t.have ? Math.floor(t.have(game, f, st)) : undefined,
    need: t.need,
  }));
}

// Moves the story on when the current chapter's tasks are all done.
function checkStory(game, map) {
  for (let guard = 0; guard < 3; guard++) {
    const stage = story.byId[game.story && game.story.stage];
    if (!stage || !stage.tasks.length) return;
    if (!storyTasks(game, map).every((t) => t.done)) return;
    if (stage.done) stage.done(game, storyApi);
    if (stage.after) game.story.cards.push(`after:${stage.id}`);
    const next = story.STAGES[stage.index + 1];
    game.story.stage = next ? next.id : null;
    if (next) {
      if (next.start) next.start(game, storyApi);
      game.story.cards.push(next.id);
    }
    game.workers = adults(game);
  }
}

// The player has read the story card on top.
function storySeen(game) {
  game.story.cards.shift();
  return null;
}

// Genesis 4:3-4: Cain brings grain, Abel a lamb from the flock.
function offer(game, map, x, y) {
  if (!game.story || game.story.stage !== 'offerings') return 'Offerings are part of the story later on.';
  const altar = game.buildings.find((b) => b.x === x && b.y === y && b.type === 'altar' && b.done);
  if (!altar) return 'Bring offerings at a finished altar.';
  const grain = game.resources.barley + game.resources.wheat;
  if (grain < 5) return 'You need 5 grain for the offering of the fruit of the ground.';
  if (game.flock.sheep < 1) return 'You need a sheep for the offering of the firstlings of the flock.';
  let need = 5;
  for (const crop of ['barley', 'wheat']) {
    const take = Math.min(need, game.resources[crop]);
    game.resources[crop] -= take;
    need -= take;
  }
  game.flock.sheep -= 1;
  game.stats.offerings += 1;
  addLog(game, 'Cain brought of the fruit of the ground, and Abel brought of the firstlings of his flock. (Genesis 4:3–4)');
  return null;
}

// Rules the page needs to show buttons and highlight good spots.
function rules() {
  return {
    dayMs: DAY_MS,
    climates: CLIMATES,
    birthMonth: BIRTH_MONTH,
    daysPerMonth: DAYS_PER_MONTH,
    months: MONTHS,
    speeds: SPEEDS,
    buildings: BUILDINGS,
    gather: GATHER,
    crops: CROPS,
    fieldJobs: FIELD_JOBS,
    sowMonths: SOW_MONTHS,
    lateSowMonths: LATE_SOW_MONTHS,
    shearMonths: SHEAR_MONTHS,
    grownAge: GROWN_AGE,
    story: story.publicStages(),
    milkFood: MILK_FOOD,
    birthFeastMonth: BIRTH_FEAST_MONTH,
    marryMonth: MARRY_MONTH,
    tools: TOOLS,
    workAge: WORK_AGE,
    watchGrace: WATCH_GRACE,
    awayDays: AWAY_DAYS,
    chores: CHORES,
    campCap: CAMP_CAP,
    mealDays: MEAL_DAYS,
    lossEvery: LOSS_EVERY,
  };
}

module.exports = { newGame, migrate, advance, setSpeed, build, gather, remove, fieldWork, shear, offer, storySeen, checkStory, storyTasks, flockStatus, rules, calendar,
  crewView, placesList, moveWorker, giveTool, startWork, stopWork };
