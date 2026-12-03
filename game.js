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
const lib = require('./data/library');
const { generate } = require('./mapgen');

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
  tent: {
    name: 'Goat-hair tent', cost: { wool: 6, leather: 2, wood: 2 }, days: 2, skill: 'jabal',
    ground: ['G', 'F', 'H'],
    note: 'A home for one family, like Jabal’s tents (Genesis 4:20). Quicker than a shelter.',
  },
  forge: {
    name: 'Forge', cost: { stone: 8, wood: 4 }, days: 3, skill: 'tubalcain',
    ground: ['G', 'H', 'S'],
    note: 'A clay furnace and anvil stone for smelting bronze and making tools (Genesis 4:22).',
  },
  orchard: {
    name: 'Fruit trees and vines', cost: { wood: 4 }, days: 3,
    ground: ['F', 'G', 'H'],
    note: 'Fig trees and vines. They bear fruit from their third year, every Summer fruit month (Genesis 1:11–12, 29).',
  },
  altar: {
    name: 'Altar', cost: { stone: 6 }, days: 2,
    ground: ['G', 'F', 'H', 'S'],
    note: 'A place of worship and offering, as Abel and Noah built (Genesis 4:4; 8:20).',
  },
  ark: {
    name: 'Ark', cost: { wood: 80, pitch: 24 }, days: 0, after: 'ark',
    ground: ['G', 'F', 'H'],
    note: 'Of gopher wood, three hundred cubits long, with three stories, a door and a window, pitched within and without (Genesis 6:14–16).',
    // built in parts, so several workers can each take one (Genesis 6:14–16)
    parts: [
      { name: 'keel and frame', days: 40 },
      { name: 'lower story', days: 30 },
      { name: 'second story', days: 30 },
      { name: 'third story and roof', days: 35 },
      { name: 'door and window', days: 15 },
      { name: 'pitch within and without', days: 25 },
    ],
  },
  pillar: {
    name: 'Memorial stone', cost: { stone: 4 }, days: 1,
    ground: ['G', 'F', 'H', 'S'],
    note: 'A standing stone to remember someone who has died, as Jacob set a pillar on Rachel’s grave (Genesis 35:20).',
  },
};

// What a worker can gather from things on the map.
const GATHER = {
  T: { action: 'Cut wood', days: 2, gives: { wood: 5 } },
  U: { action: 'Clear brush', days: 1, gives: { wood: 1 } },
  R: { action: 'Quarry stone', days: 3, gives: { stone: 4 } },
};

const RESOURCE_NAMES = { wood: 'wood', stone: 'stone', barley: 'barley', wheat: 'wheat', milk: 'milk', wool: 'wool', water: 'water', firewood: 'firewood', flour: 'flour', curds: 'curds', barleySheaves: 'barley sheaves', wheatSheaves: 'wheat sheaves', skins: 'skins', leather: 'leather', waterskins: 'waterskins', fruit: 'fruit', harps: 'harps', pipes: 'pipes', ore: 'copper ore', metal: 'bronze' };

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
  // Stage C: bronze tools, made at the forge. Each does the work of its kind, half again as fast.
  bronzeAxe: { name: 'Bronze axe', icon: '🪓', cost: { metal: 2, wood: 1 }, days: 1, use: 'cutting wood, faster', family: 'axe', speed: 1.5, forge: true },
  bronzeSickle: { name: 'Bronze sickle', icon: '🌙', cost: { metal: 2, wood: 1 }, days: 1, use: 'reaping and shearing, faster', family: 'sickle', speed: 1.5, forge: true },
  plowPoint: { name: 'Bronze-tipped plow', icon: '⛏', cost: { metal: 1, wood: 2 }, days: 1, use: 'plowing, faster', family: 'digger', speed: 1.5, forge: true },
};
const family = (kind) => (TOOLS[kind] && TOOLS[kind].family) || kind;
// Stage C: music and metal
const CRAFTS = {
  harp: { name: 'Harp', icon: '🎵', cost: { wood: 3, leather: 1 }, days: 2, skill: 'jubal' },
  pipe: { name: 'Pipe', icon: '🎶', cost: { wood: 1 }, days: 0.5, skill: 'jubal' },
};
const MUSIC_BONUS = 0.05;          // each kind of instrument: work goes 5% faster
const ORE_DIG = { days: 1, gives: 2 };
const SMELT = { days: 1, ore: 2, firewood: 4, metal: 1 };
const OXEN_PLOW = 2;               // a yoke of oxen plows twice as fast
const CATTLE_SPACE = 2;            // one head of cattle takes the room of two sheep
const PLACES = {
  camp: { name: 'Camp', icon: '🏕' },
  woods: { name: 'Woods', icon: '🌲' },
  stones: { name: 'Stony ground', icon: '🧱' },
  auto: { name: 'On their own (Auto)', icon: '🏡' },
  // inside the ark (Genesis 6:16): "with lower, second, and third stories"
  deck1: { name: 'Lower story', icon: '🐄' },
  deck2: { name: 'Second story', icon: '🐑' },
  deck3: { name: 'Third story', icon: '🕊' },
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
  thresh: { name: 'Thresh and winnow', icon: '🌾', days: 1, manual: true, note: 'Beat the sheaves on the threshing floor and toss the grain in the wind' },
  tan: { name: 'Work skins into leather', icon: '🟫', days: 1, manual: true, from: 'skins', uses: 2, gives: { leather: 1 }, note: 'Scrape, soak and dry the skins' },
  hay: { name: 'Cut hay for the ark', icon: '🌿', days: 0.5, manual: true, gives: { hay: 4 }, after: 'animals', note: 'Fodder for the animals in the ark (Genesis 6:21)' },
  pitch: { name: 'Boil pitch', icon: '🛢', days: 0.5, manual: true, from: 'wood', uses: 3, gives: { pitch: 1 }, after: 'arkcommand', note: 'Resin from the wood, boiled down to seal the ark (Genesis 6:14)' },
  waterskin: { name: 'Sew a waterskin', icon: '🎒', days: 0.5, manual: true, from: 'leather', uses: 1, gives: { waterskins: 1 }, note: 'Each waterskin brings 1 more jar of water on every trip' },
};
const CAMP_CAP = { water: 30, firewood: 40, flour: 40, curds: 30, leather: 20, waterskins: 4, skins: 30, fruit: 40, pitch: 60, hay: 240 };
const COOK_USES = { water: 0.5, firewood: 0.25 };  // per unit of food made ready
const CURDS_FOOD = 0.5;                            // food in one unit of curds (two milk)
const MILK_SPOIL = 0.1;                            // a tenth of the milk spoils each day
const NEAR_WATER = 4;                              // a river this close (or a well) makes water trips short

// ---------- Stage B: fields and flock ----------
// The flock is kept in herds by place (the camp, each pen). Each place has its own grazing,
// which the herd eats down and the ground grows back, faster in the rainy months.
const GRAZE_REGROW = { rainy: 0.08, dry: 0.04 }; // per day, slower as it nears full
const GRAZE_EAT = 0.17;                          // per animal per day, spread over the place's pasture
const GRAZE_THIN = 0.5, GRAZE_BARE = 0.25;       // below these: less milk and fewer lambs; none
const PEN_WEAR = 1 / 90;                         // a pen wears out over about a year and a half
const PEN_WORN = 0.5, PEN_BROKEN = 0.2;          // worn: wild animals get in; broken: half the room
const MEND_COST = { wood: 2, stone: 1 };
const OLD_AGE = 8;                               // about one animal in 8 dies of old age each year (herds of 6 or more): its skin is kept
const ORCHARD = { bearsAfter: 3, yield: 8, fruitMonth: 11, untendedShare: 0.5 };
const THRESH = { days: 1, sheaves: 10 };         // threshing and winnowing on the threshing floor at the camp

// ---------- Challenge: difficulty, lifelines, troubles (v0.16) ----------
const DIFFICULTY = {
  easy:   { name: 'Easy',   lives: Infinity, maxSpeed: 4, eventChance: 0.10, gates: false, note: 'For children: no lifelines lost, no Bible questions needed to move on.' },
  normal: { name: 'Normal', lives: 3,        maxSpeed: 4, eventChance: 0.17, gates: true,  note: 'Three lifelines; lose them all and the chapter starts over. Each chapter needs its Bible question.' },
  hard:   { name: 'Hard',   lives: 3,        maxSpeed: 2, eventChance: 0.25, gates: true,  note: 'Three lifelines; lose them all and the game starts over from Genesis 1. Top speed 2×.' },
};
const HUNGER_DAYS = 20;        // this many days hungry in a row costs a lifeline
const FLOCK_LOW = 2;           // the flock driven down to its last pair by wild animals costs a lifeline
// The Bible question each chapter needs (Normal and Hard). Brothers needs the Ethiopian Bible (Jubilees 4:1).
const Sources = require('./public/sources');
const GATES_PLAIN = { brothers: 'c22' };
const GATES = { eden: 'c2', cain: 'c9', abel: 'c10', brothers: 'c21', offerings: 'c12', seth: 'c16',
  enosh: 'c23', generations: 'c25', enoch: 'c26', adam: 'c28', noah: 'c30',
  wickedness: 'c34', arkcommand: 'c36', ark: 'c38', animals: 'c42', inark: 'c49', covenant: 'c44' };

// Wild animals and an unwatched flock (a game rule).
// After WATCH_GRACE days with no one keeping the flock, wild animals take one
// animal every few days: slower if there is a pen, faster if not.
// At least one sheep and one goat are always left, so the flock can grow back.
const WATCH_GRACE = 15;          // days (three months) before the danger starts
const LOSS_EVERY = { pen: 6, open: 3 };
const WATCH_WARN = 5;            // warn this many days before the danger starts
const DAY_ONLY_EVERY = 12;       // kept by day but not at night, at the camp or a worn pen: one taken every 12 days   // children help from 8 (at half pace); grown at GROWN_AGE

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
  reap: { action: 'Reap', days: 2 },
};
const GRAIN_BASE = 40;        // grain the family can keep without a storehouse
const GRAIN_PER_STORE = 100;  // each storehouse adds this

// ---------- flock ----------
const CAMP_SPACE = 6;         // animals the camp can hold without a pen
const PEN_SPACE = 10;         // each finished pen adds this
const PASTURE_RADIUS = 5;
const MILK = { goats: 0.5, sheep: 0.2, cattle: 1 }; // per animal per day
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
    version: 6,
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
    resources: { wood: 12, stone: 6, barley: 6, wheat: 6, milk: 0, wool: 0, water: 8, firewood: 6, flour: 2, curds: 0, barleySheaves: 0, wheatSheaves: 0, skins: 0, leather: 0, waterskins: 0, fruit: 0, harps: 0, pipes: 0, ore: 0, metal: 0 },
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
// v0.19: birth years (since creation) and family ties for the people of Phase 1.
function lineTies(game) {
  const ps = people(game), by = (n) => ps.find((m) => m.name === n && (m.label === 'scripture' || m.label === 'tradition' || m.created));
  const adam = by('Adam');
  if (!adam) return;
  const born = { Adam: 0, Eve: 0, Cain: 64, Abel: 71, Awan: 78, Seth: 130, Azura: 134 };
  for (const [n, y] of Object.entries(born)) { const m = by(n); if (m && m.born === undefined) m.born = y; }
  for (const n of ['Cain', 'Abel', 'Awan', 'Seth', 'Azura']) { const m = by(n); if (m && !m.father) { m.father = adam.id; } }
  const eve = by('Eve'); if (eve && !eve.wifeOf) eve.wifeOf = adam.id;
}

function migrate(game) {
  if (game.households) lineTies(game);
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
  for (const k of ['barleySheaves', 'wheatSheaves', 'skins', 'leather', 'waterskins', 'fruit']) if (game.resources[k] === undefined) game.resources[k] = 0;
  ensureHerds(game);
  if (!game.difficulty) game.difficulty = 'normal';
  if (game.lives === undefined) game.lives = DIFFICULTY[game.difficulty].lives === Infinity ? null : DIFFICULTY[game.difficulty].lives;
  if (!game.troubles) game.troubles = [];
  game.workers = adults(game);
  game.version = 6;
  return game;
}

// Everyone who can be given work: Adam's family one by one, other households as one card each.
function workRate(m) {
  const base = m.created || m.age >= GROWN_AGE ? 1 : m.age >= WORK_AGE ? 0.5 : 0;
  return base * speedOf(m);
}
// v0.20 (a game rule): after 150 years in the game, people slow down by a tenth each century,
// down to 30%. (Years in the game are their age, since everyone is born in the game or
// joins it near the start.)
const OLD_START = 150;
function speedOf(m) {
  if (!m || m.age <= OLD_START) return 1;
  return Math.max(0.3, Math.round((1 - 0.1 * (m.age - OLD_START) / 100) * 100) / 100);
}
// A card on Auto: a household (team card) or one person of your family.
const onAuto = (h, m) => !!(h.auto || (m && m.auto));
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
const placeOfJob = (job) => (job.kind === 'arkcare' ? job.place : job.kind === 'gather' ? (job.type === 'R' ? 'stones' : 'woods')
  : job.kind === 'ore' ? 'stones'
  : (job.kind === 'make' && !job.buildingId) || ['camp', 'chore', 'craft'].includes(job.kind) ? 'camp' : job.buildingId ? `b${job.buildingId}` : 'camp');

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
const homes = (game) => [...finished(game, 'shelter'), ...finished(game, 'tent')]; // a tent is a home too
const grainCap = (game) => GRAIN_BASE + GRAIN_PER_STORE * finished(game, 'storehouse').length;
const animalSpace = (game) => CAMP_SPACE + PEN_SPACE * finished(game, 'pen').length;
const animals = (game) => game.flock.sheep + game.flock.goats + (game.flock.cattle || 0);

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
    freeShelters: Math.max(0, homes(game).length - game.households.filter((h) => h.home !== 'camp').length),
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

// ---------- herds by place ----------

const herdPlaceIds = (game) => game.inArk ? ['deck1', 'deck2'] : ['camp', ...finished(game, 'pen').map((b) => `b${b.id}`), ...finished(game, 'ark').map((b) => `b${b.id}`)];
const penOf = (game, place) => game.buildings.find((b) => `b${b.id}` === place && b.type === 'pen');
const arkOf = (game, place) => game.buildings.find((b) => `b${b.id}` === place && b.type === 'ark' && b.done);
const ARK_SPACE = 200;

// Make sure every place has a herd record and none is left at a pen that is gone.
function ensureHerds(game) {
  if (!game.herds) {
    // first time (older saved games): fill the pens first, the rest graze at the camp
    game.herds = { camp: { sheep: 0, goats: 0 } };
    let sheep = game.flock.sheep, goats = game.flock.goats;
    for (const pen of finished(game, 'pen')) {
      const s1 = Math.min(sheep, Math.ceil(PEN_SPACE / 2)), g1 = Math.min(goats, PEN_SPACE - s1);
      game.herds[`b${pen.id}`] = { sheep: s1, goats: g1 }; sheep -= s1; goats -= g1;
      if (pen.repair === undefined) pen.repair = 1;
    }
    game.herds.camp.sheep += sheep; game.herds.camp.goats += goats;
  }
  const ids = herdPlaceIds(game);
  for (const p of Object.keys(game.herds)) {
    if (!ids.includes(p)) {
      game.herds.camp = game.herds.camp || { sheep: 0, goats: 0, cattle: 0 };
      game.herds.camp.sheep += game.herds[p].sheep; game.herds.camp.goats += game.herds[p].goats;
      game.herds.camp.cattle = (game.herds.camp.cattle || 0) + (game.herds[p].cattle || 0);
      delete game.herds[p];
    }
  }
  for (const p of ids) if (!game.herds[p]) game.herds[p] = { sheep: 0, goats: 0, cattle: 0 };
  for (const h of Object.values(game.herds)) if (h.cattle === undefined) h.cattle = 0;
  if (!game.graze) game.graze = {};
  for (const p of ids) if (game.graze[p] === undefined) game.graze[p] = 1;
  if (!game.watchAt) game.watchAt = {};
  syncFlock(game);
}
function syncFlock(game) {
  let sheep = 0, goats = 0, cattle = 0;
  for (const h of Object.values(game.herds || {})) { sheep += h.sheep; goats += h.goats; cattle += h.cattle || 0; }
  game.flock = { sheep, goats, cattle };
}
const herdCount = (h) => h.sheep + h.goats + (h.cattle || 0) * CATTLE_SPACE; // room used
function placeSpace(game, place) {
  if (game.inArk) return ARK_SPACE;
  if (place === 'camp') return CAMP_SPACE;
  if (arkOf(game, place)) return ARK_SPACE;
  const pen = penOf(game, place);
  return pen && (pen.repair ?? 1) < PEN_BROKEN ? Math.floor(PEN_SPACE / 2) : PEN_SPACE;
}
function placeCenter(game, map, place) {
  if (place === 'camp') return map.start;
  const b = penOf(game, place);
  return b ? { x: b.x, y: b.y } : map.start;
}
function placeTiles(game, map, place) {
  const c = placeCenter(game, map, place);
  const built = new Set(game.buildings.map((b) => tileIndex(map, b.x, b.y)));
  let n = 0;
  for (let y = c.y - PASTURE_RADIUS; y <= c.y + PASTURE_RADIUS; y++) {
    for (let x = c.x - PASTURE_RADIUS; x <= c.x + PASTURE_RADIUS; x++) {
      if (!inside(map, x, y)) continue;
      const i = tileIndex(map, x, y), t = map.terrain[i], f = map.features[i];
      if ((t === 'G' || t === 'H' || t === 'B') && f !== 'T' && f !== 'R' && !built.has(i)) n++;
    }
  }
  return Math.max(1, n);
}
function placeWater(game, map, place) {
  if (finished(game, 'well').length) return true;
  const c = placeCenter(game, map, place);
  for (let y = c.y - WATER_RADIUS; y <= c.y + WATER_RADIUS; y++) {
    for (let x = c.x - WATER_RADIUS; x <= c.x + WATER_RADIUS; x++) {
      if (inside(map, x, y) && map.terrain[tileIndex(map, x, y)] === 'W') return true;
    }
  }
  return false;
}
const keptBy = (game, place, kind) => game.jobs.some((j) => j.kind === kind && j.worker && placeOfJob(j) === place);
const grazeLabel = (g) => (g >= GRAZE_THIN ? 'good' : g >= GRAZE_BARE ? 'thin' : 'bare');
const grazeFactor = (g) => (g >= GRAZE_THIN ? 1 : g >= GRAZE_BARE ? 0.6 : 0.3);

// How safe a place is: 'safe', 'day' (kept by day only, not safe at night), or 'open'.
function safety(game, place) {
  if (arkOf(game, place) || game.inArk) return 'safe'; // shut in (Genesis 7:16)
  const night = keptBy(game, place, 'night');
  const day = keptBy(game, place, 'keep');
  const pen = penOf(game, place);
  const sound = pen && (pen.repair ?? 1) >= PEN_WORN;
  if (night || (day && sound)) return 'safe';
  if (day) return 'day';
  return 'open';
}

// Add or take animals. Without a place: added where there is most room, taken from the biggest herd.
function addAnimals(game, kind, n, place) {
  ensureHerds(game);
  for (let i = 0; i < n; i++) {
    const p = place || herdPlaceIds(game).sort((a, b) => (placeSpace(game, b) - herdCount(game.herds[b])) - (placeSpace(game, a) - herdCount(game.herds[a])))[0];
    game.herds[p][kind] += 1;
  }
  syncFlock(game);
}
function takeAnimals(game, kind, n, place) {
  ensureHerds(game);
  let took = 0;
  for (let i = 0; i < n; i++) {
    const p = place || herdPlaceIds(game).sort((a, b) => game.herds[b][kind] - game.herds[a][kind])[0];
    if (!p || game.herds[p][kind] <= 0) break;
    game.herds[p][kind] -= 1; took++;
  }
  syncFlock(game);
  return took;
}
// Move sheep or goats from one place to another (the 🐑 Flock board).
function moveHerd(game, kind, n, from, to) {
  ensureHerds(game);
  if (!['sheep', 'goats', 'cattle'].includes(kind)) return 'Choose sheep, goats or cattle.';
  const ids = herdPlaceIds(game);
  if (!ids.includes(from) || !ids.includes(to)) return 'That place is not there any more.';
  if (from === to) return null;
  const have = game.herds[from][kind];
  n = Math.min(have, Math.max(1, Math.floor(n || have)));
  if (!have) return `There are no ${kind} there.`;
  const room = placeSpace(game, to) - herdCount(game.herds[to]);
  if (room <= 0) return `There is no room there (${placeSpace(game, to)} animals).`;
  const moved = Math.min(n, kind === 'cattle' ? Math.floor(room / CATTLE_SPACE) : room);
  if (!moved) return 'There is no room there for cattle (each takes the room of two sheep).';
  game.herds[from][kind] -= moved; game.herds[to][kind] += moved;
  syncFlock(game);
  return null;
}

// Each place, for the page.
function herdView(game, map) {
  ensureHerds(game);
  return herdPlaceIds(game).map((p) => {
    const h = game.herds[p], pen = penOf(game, p), w = game.watchAt[p] || {};
    return {
      id: p, name: placeName(game, p), sheep: h.sheep, goats: h.goats, cattle: h.cattle || 0, used: herdCount(h), space: placeSpace(game, p),
      graze: Math.round((game.graze[p] ?? 1) * 100), grazeLabel: grazeLabel(game.graze[p] ?? 1),
      water: placeWater(game, map, p), repair: pen ? Math.round((pen.repair ?? 1) * 100) : null,
      safety: safety(game, p), daysLeft: Math.max(0, Math.ceil(WATCH_GRACE - (w.alone || 0))),
      danger: herdCount(h) > 0 && safety(game, p) !== 'safe' && (w.alone || 0) >= WATCH_GRACE,
      keepers: game.jobs.filter((j) => (j.kind === 'keep' || j.kind === 'night') && j.worker && placeOfJob(j) === p).map((j) => ({ who: j.worker, kind: j.kind })),
    };
  });
}

// The flock's watch, summed up for the page.
function watchStatus(game) {
  ensureHerds(game);
  const places = herdPlaceIds(game).filter((p) => herdCount(game.herds[p]) > 0);
  const states = places.map((p) => ({ p, safe: safety(game, p), alone: (game.watchAt[p] || {}).alone || 0 }));
  const unsafe = states.filter((x) => x.safe !== 'safe');
  const left = unsafe.length ? Math.max(0, WATCH_GRACE - Math.max(...unsafe.map((x) => x.alone))) : WATCH_GRACE;
  return {
    kept: unsafe.length === 0 && places.length > 0, alone: Math.floor(Math.max(0, ...unsafe.map((x) => x.alone))),
    daysLeft: Math.ceil(left), danger: unsafe.length > 0 && left <= 0,
    warning: unsafe.length > 0 && left > 0 && left <= WATCH_WARN, lost: game.flockLost || 0,
    every: LOSS_EVERY.open, unsafePlaces: unsafe.length,
  };
}

// Wild animals: each place with animals and no one keeping it safe runs its own clock.
function wildAnimals(game, step) {
  ensureHerds(game);
  for (const p of herdPlaceIds(game)) {
    const h = game.herds[p], w = (game.watchAt[p] = game.watchAt[p] || { alone: 0, predator: 0, warned: false });
    const safe = safety(game, p);
    if (!herdCount(h) || safe === 'safe') { w.alone = 0; w.predator = 0; w.warned = false; continue; }
    w.alone += safe === 'day' ? step / 2 : step;
    if (!w.warned && w.alone >= WATCH_GRACE - WATCH_WARN) {
      w.warned = true;
      addLog(game, `No one is keeping the herd at the ${placeName(game, p).toLowerCase()} safe${safe === 'day' ? ' at night' : ''}. Wild animals are near.`);
    }
    if (w.alone < WATCH_GRACE) continue;
    w.predator += step;
    const pen = penOf(game, p);
    const every = safe === 'day' ? DAY_ONLY_EVERY : pen && (pen.repair ?? 1) >= PEN_WORN ? LOSS_EVERY.pen : LOSS_EVERY.open;
    while (w.predator >= every) {
      w.predator -= every;
      // take from the bigger group here, but always leave one sheep and one goat in the whole flock
      const order = h.sheep >= h.goats ? ['sheep', 'goats'] : ['goats', 'sheep'];
      const pick = order.find((k) => h[k] > 0 && game.flock[k] > 1);
      if (!pick) break;
      h[pick] -= 1;
      syncFlock(game);
      game.flockLost = (game.flockLost || 0) + 1;
      addLog(game, `A wild animal took one of your ${pick} at the ${placeName(game, p).toLowerCase()} in the night. Keep the herd!`);
    }
  }
}

// Grazing, milk, and pens wearing out, place by place.
function herdDay(game, map, step) {
  ensureHerds(game);
  const season = calendar(game.day, game.climate).season;
  const regrow = GRAZE_REGROW[season === 'dry' ? 'dry' : 'rainy'] * (game.leanUntil && game.day < game.leanUntil ? 0.5 : 1);
  let milk = 0;
  for (const p of herdPlaceIds(game)) {
    const h = game.herds[p], g = game.graze[p] ?? 1;
    const eat = (GRAZE_EAT * herdCount(h)) / placeTiles(game, map, p); // more animals on less pasture eat it down faster
    game.graze[p] = Math.max(0, Math.min(1, g + (regrow * (1 - g) - eat) * step));
    const kept = keptBy(game, p, 'keep');
    milk += (h.goats * MILK.goats + h.sheep * MILK.sheep + (h.cattle || 0) * MILK.cattle) * grazeFactor(game.graze[p]) * (placeWater(game, map, p) ? 1 : 0.5) * (kept ? 1.5 : 1);
  }
  for (const pen of finished(game, 'pen')) pen.repair = Math.max(0, (pen.repair ?? 1) - PEN_WEAR * step);
  return milk;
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

// Families on Auto feed themselves, so they don't eat from the camp.
const dailyNeed = (game) => game.households.reduce((n, h) => n + (h.auto ? 0
  : h.members.filter((m) => !m.auto).reduce((k, m) => k + (isGrown(m) ? EAT.adult : EAT.child), 0)), 0);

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
  if (kind === 'thresh') {
    // sheaves become grain, barley first; grain that has no room stays in the sheaves
    let left = THRESH.sheaves * fraction, got = 0;
    for (const crop of ['barley', 'wheat']) {
      const key = `${crop}Sheaves`;
      const n = Math.min(left, r[key] || 0);
      if (n <= 0) continue;
      const { kept } = addGrain(game, crop, n, true);
      r[key] -= kept; left -= kept; got += kept;
    }
    return got > 0;
  }
  const [res, base] = Object.entries(c.gives)[0];
  const amount = kind === 'water' ? base + Math.min(CAMP_CAP.waterskins, r.waterskins || 0) : base;
  if ((r[res] || 0) >= CAMP_CAP[res]) return false;
  let k = fraction;
  if (c.from) {
    if ((r[c.from] || 0) < c.uses * 0.999) return false;
    r[c.from] -= c.uses * k;
  }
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
  // a game rule: the year in the ark is six times longer than a game year, so the family eats sparingly there
  let need = dailyNeed(game) * step * (game.inArk ? ARK_EAT : 1);
  const fromMeals = Math.min(need, game.meals || 0);
  game.meals = (game.meals || 0) - fromMeals;
  need -= fromMeals;
  const fromFruit = Math.min(need, game.resources.fruit || 0);   // dried figs and raisins need no cooking
  game.resources.fruit = (game.resources.fruit || 0) - fromFruit;
  need -= fromFruit;
  const raw = need > 0.0001;
  const short = raw ? takeRaw(game, need) : 0;
  const unprepared = raw && !game.inArk; // in the ark they eat from the stores they carried, with no slowdown
  const hungry = short > 0.0001;
  if (hungry && !game.hungry) addLog(game, 'Your people are hungry! Work goes slowly. Milk the goats, reap grain, and build up your stores.');
  if (!hungry && game.hungry) addLog(game, 'Your people have enough to eat again.');
  if (unprepared && !hungry && !game.unprepared) addLog(game, 'No food is ready, so people eat raw grain and milk as they work. Have someone keep the camp and cook.');
  game.hungry = hungry;
  game.unprepared = unprepared && !hungry;
}

function freeShelter(game) {
  const taken = new Set(game.households.map((h) => h.home));
  return homes(game).find((b) => !taken.has(b.id));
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
      if (h.biblical || h.line) continue; // biblical births follow the story, not chance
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
      if (h.biblical || h.line) continue;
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
  if (c.monthIndex === 0) autoYear(game);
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
    // Lambs and kids are born herd by herd: each needs water, grazing that is not bare, and room.
    ensureHerds(game);
    let lambs = 0, kids = 0, calves = 0;
    const why = [];
    for (const p of herdPlaceIds(game)) {
      const h = game.herds[p];
      if (!herdCount(h)) continue;
      const name = placeName(game, p).toLowerCase();
      const room = Math.max(0, placeSpace(game, p) - herdCount(h));
      const g = game.graze[p] ?? 1;
      if (!placeWater(game, map, p)) { why.push(`no water near the ${name}`); continue; }
      if (g < GRAZE_BARE) { why.push(`the grazing at the ${name} is bare`); continue; }
      if (!room) { why.push(`no room at the ${name}`); continue; }
      const kept = keptBy(game, p, 'keep');           // a shepherd brings more lambs through
      const half = kept ? Math.ceil : Math.floor;
      const share = g < GRAZE_THIN ? 0.5 : 1;          // thin grazing: half as many
      let l = Math.floor(half(h.sheep / 2) * share), k = Math.floor(half(h.goats / 2) * share);
      l = Math.min(l, room); k = Math.min(k, room - l);
      let cv = Math.floor(half((h.cattle || 0) / 2) * share);
      cv = Math.min(cv, Math.floor((room - l - k) / CATTLE_SPACE));
      h.sheep += l; h.goats += k; h.cattle = (h.cattle || 0) + cv; lambs += l; kids += k; calves += cv;
    }
    syncFlock(game);
    if (lambs + kids + calves > 0) addLog(game, `New life in the flock: ${lambs} lamb${lambs === 1 ? '' : 's'} and ${kids} kid${kids === 1 ? '' : 's'}${calves ? ` and ${calves} calf${calves === 1 ? '' : 'ves'}` : ''} were born.`);
    if (why.length) addLog(game, `Fewer lambs this year: ${why.join('; ')}.`);
  }

  // A new year: a few old animals die. Their skins are kept for leather.
  if (c.monthIndex === 0) {
    ensureHerds(game);
    let died = 0;
    for (const p of herdPlaceIds(game)) {
      for (const kind of ['sheep', 'goats', 'cattle']) {
        const n = Math.floor(((game.herds[p][kind] || 0) + 2) / OLD_AGE);
        for (let i = 0; i < n; i++) if (game.flock[kind] > (kind === 'cattle' ? 2 : 1)) { game.herds[p][kind] -= 1; died++; syncFlock(game); }
      }
    }
    if (died) {
      game.resources.skins = Math.min(CAMP_CAP.skins, (game.resources.skins || 0) + died);
      addLog(game, `${died} old animal${died === 1 ? '' : 's'} died this year. The skin${died === 1 ? ' was' : 's were'} kept for leather.`);
    }
  }

  // Fruit trees and vines bear from their third year, in the Summer fruit month.
  if (c.monthIndex === ORCHARD.fruitMonth) {
    for (const b of finished(game, 'orchard')) {
      const age = (game.day - (b.planted || game.day)) / DAYS_PER_YEAR;
      if (age >= ORCHARD.bearsAfter) { b.ripe = true; addLog(game, 'The figs and grapes are ripe. Pick the fruit!'); }
    }
  }
  if (c.monthIndex === 0) for (const b of finished(game, 'orchard')) b.ripe = false; // unpicked fruit falls
  checkSkills(game, c);
  rollTrouble(game, map, c);
}

// Stage C: the skills of Lamech's sons (Genesis 4:20-22) come to the family one at a time,
// once the story has reached the families of Adam's sons and daughters.
function checkSkills(game, c) {
  const reached = story.byId.families.index <= ((story.byId[game.story && game.story.stage] || {}).index ?? -1);
  if (!reached) return;
  const sk = (game.skills = game.skills || {});
  const yearsSince = (id) => (sk[id] ? c.year - sk[id] : -1);
  let unlock = null;
  if (!sk.jabal && animals(game) >= 12) unlock = 'jabal';
  else if (sk.jabal && !sk.jubal && yearsSince('jabal') >= 1 && game.households.length >= 2) unlock = 'jubal';
  else if (sk.jubal && !sk.tubalcain && yearsSince('jubal') >= 1 && finished(game, 'storehouse').length) unlock = 'tubalcain';
  if (!unlock) return;
  sk[unlock] = c.year;
  const def = story.SKILLS.find((k) => k.id === unlock);
  if (unlock === 'jabal') { addAnimals(game, 'cattle', 2); }
  game.story.cards.push(`skill:${unlock}`);
  addLog(game, `New skill: ${def.title} (${def.refs}).`);
}

// ---------- checkpoints and lifelines ----------

// A copy of the game and map at the start of each chapter, to go back to.
function saveCheckpoint(game, map) {
  const copy = { ...game };
  delete copy.checkpoint;
  game.checkpoint = JSON.stringify({ game: copy, map });
}

// Lose a lifeline. With none left: Normal starts the chapter over, Hard starts the whole game over.
// Knowledge (Library points and answers) and badges are always kept.
function loseLife(game, map, why) {
  const d = DIFFICULTY[game.difficulty || 'normal'];
  game.chapterLivesLost = (game.chapterLivesLost || 0) + 1;   // counts on Easy too, for stars
  if (d.lives === Infinity) { addLog(game, `${why} (On Easy no lifeline is lost.)`); return false; }
  game.lives = (game.lives ?? d.lives) - 1;
  game.livesLost = (game.livesLost || 0) + 1;
  if (game.lives > 0) {
    addLog(game, `${why} A lifeline is lost: ${game.lives} left.`);
    game.story.cards.push(`life:${game.lives}`);
    return false;
  }
  const keep = { learning: game.learning, badges: game.badges, difficulty: game.difficulty, best: game.best, restarts: (game.restarts || 0) + 1, helpedTravelers: game.helpedTravelers };
  let fresh, freshMap;
  if (game.difficulty === 'hard' || !game.checkpoint) {
    fresh = newGame(); fresh.seenCreation = true; freshMap = generate(1 + Math.floor(Math.random() * 2147483646));
    migrate(fresh);
    fresh.story.cards = ['restart:hard', ...fresh.story.cards];
  } else {
    const saved = JSON.parse(game.checkpoint);
    fresh = saved.game; freshMap = saved.map;
    fresh.checkpoint = game.checkpoint;
    fresh.story.cards = ['restart:chapter', ...(fresh.story.cards || [])];
  }
  for (const k of Object.keys(game)) delete game[k];
  Object.assign(game, fresh, keep, { lives: d.lives, chapterLivesLost: 0, lastTick: Date.now(), resetStamp: Date.now() });
  for (const k of Object.keys(map)) delete map[k];
  Object.assign(map, freshMap);
  if (!game.checkpoint) saveCheckpoint(game, map);
  addLog(game, game.difficulty === 'hard' ? 'All lifelines are lost. The game begins again at Genesis 1.' : 'All lifelines are lost. The chapter begins again.');
  return true;
}

// Lifelines are lost to a long hunger, or to the flock being driven down to its last pair.
function checkHardship(game, map, step) {
  if (game.hungry) game.hungerDays = (game.hungerDays || 0) + step; else game.hungerDays = 0;
  if (game.hungerDays >= HUNGER_DAYS) { game.hungerDays = 0; return loseLife(game, map, `Your people went hungry for ${HUNGER_DAYS} days.`); }
  const flock = game.flock.sheep + game.flock.goats;
  if (flock >= 6) game.flockRecovered = true;
  if (game.flockRecovered && flock <= FLOCK_LOW && (game.flockLost || 0) > (game.flockLostAtLife || 0)) {
    game.flockRecovered = false; game.flockLostAtLife = game.flockLost;
    return loseLife(game, map, 'Wild animals have taken almost all of your flock.');
  }
  return false;
}

// ---------- troubles: random events (v0.16) ----------
// About one month in six (Normal) something happens. Some need an answer before a deadline.
const TROUBLES = {
  sickFlock: { title: 'A sick herd', icon: '🤒' },
  pests: { title: 'Pests in a field', icon: '🐛' },
  fire: { title: 'Fire at the camp', icon: '🔥' },
  leanMist: { title: 'A lean season of mist', icon: '🌫' },
  traveler: { title: 'A traveler needs help', icon: '🧳' },
  bees: { title: 'Wild bees', icon: '🍯' },
  raiders: { title: 'Men of violence', icon: '⚔' },
  autoAsk: { title: 'A family asks for help', icon: '🏡' },
  autoGift: { title: 'A surprise gift', icon: '🎁' },
};

function rollTrouble(game, map, c) {
  if (game.inArk) return arkTrouble(game);
  if (c.year < 1 && c.monthIndex < 6) return;                  // a quiet first half-year
  const d = DIFFICULTY[game.difficulty || 'normal'];
  if (Math.random() > d.eventChance) return;
  ensureHerds(game);
  const choices = [];
  const herds = herdPlaceIds(game).filter((p) => herdCount(game.herds[p]) >= 3);
  if (herds.length) choices.push('sickFlock');
  const sown = finished(game, 'field').filter((b) => b.crop && b.crop.stage === 'sown');
  if (sown.length) choices.push('pests');
  if ((game.resources.firewood || 0) + (game.resources.wood || 0) > 10) choices.push('fire');
  choices.push('leanMist', 'traveler', 'bees');
  if (autoUnits(game).length) choices.push('autoAsk', 'autoAsk', 'autoGift');
  // "the earth was filled with violence" (Genesis 6:11)
  if (storyAt(game, 'wickedness') && !storyAt(game, 'covenant')) choices.push('raiders', 'raiders');
  const kind = choices[Math.floor(Math.random() * choices.length)];
  const t = { id: game.nextId++, kind, day: game.day, arkDay: Math.floor(game.ark.day) };
  if (kind === 'sickFlock') {
    t.place = herds[Math.floor(Math.random() * herds.length)];
    t.deadline = game.day + 5;
    t.text = `The herd at the ${placeName(game, t.place).toLowerCase()} is sick. Send a shepherd with a staff to keep that herd within 5 days, or 2 animals will die.`;
  } else if (kind === 'pests') {
    const b = sown[Math.floor(Math.random() * sown.length)];
    t.place = `b${b.id}`; t.deadline = game.day + 3;
    t.text = `Pests are in the ${placeName(game, t.place).toLowerCase()}. Send anyone to that field within 3 days to drive them off, or half the crop is lost.`;
  } else if (kind === 'fire') {
    const kept = game.jobs.some((j) => j.kind === 'camp' && j.worker);
    const share = kept ? 0.1 : 0.3;
    const lostFw = Math.floor((game.resources.firewood || 0) * share), lostW = Math.floor((game.resources.wood || 0) * share);
    game.resources.firewood -= lostFw; game.resources.wood -= lostW;
    t.text = `A cooking fire got away. ${lostFw} firewood and ${lostW} wood burned.${kept ? ' Someone was keeping the camp, so it was put out quickly.' : ' With no one keeping the camp, it burned longer.'}`;
    t.done = true;
  } else if (kind === 'leanMist') {
    game.leanUntil = game.day + 2 * DAYS_PER_MONTH;
    t.text = 'The mist is thin this season (a game event). For two months the grazing grows back at half speed: move herds where the grass is good.';
    t.done = true;
  } else if (kind === 'traveler') {
    t.deadline = game.day + 5;
    t.text = 'A traveler from the land of Nod is hungry and asks for food. Give 5 grain (or curds or fruit), or send them on their way.';
    t.choices = [{ id: 'help', label: 'Give 5 food' }, { id: 'away', label: 'Send them away' }];
  } else if (kind === 'raiders') {
    t.done = true;
    const watched = game.jobs.some((j) => j.kind === 'night' && j.worker);
    if (watched) {
      t.text = 'Men of violence came by night to steal, but the night watch raised the alarm and they ran off.';
    } else {
      const r = game.resources, k = (r.wheat || 0) >= (r.barley || 0) ? 'wheat' : 'barley';
      const took = Math.min(Math.floor((r[k] || 0) / 3), 12);
      r[k] -= took;
      const kind2 = game.flock.sheep > 2 ? 'sheep' : game.flock.goats > 2 ? 'goats' : null;
      if (kind2) takeAnimals(game, kind2, 1);
      t.text = `Men of violence came by night and stole ${took} ${k}${kind2 ? ` and a ${kind2 === 'sheep' ? 'sheep' : 'goat'}` : ''}. Keep a night watch over the camp (Genesis 6:11).`;
    }
  } else if (kind === 'autoAsk') {
    const u = pick(autoUnits(game));
    const need = pick(AUTO_NEEDS);
    t.who = u.id; t.need = need.id; t.deadline = game.day + 6;
    t.text = `${the(u.name)} ${need.ask} ${need.cost}.`;
    t.choices = [{ id: 'help', label: need.label }, { id: 'away', label: 'Not this time' }];
  } else if (kind === 'autoGift') {
    const u = pick(autoUnits(game));
    const got = pick(AUTO_GIFTS)(game);
    t.who = u.id; t.done = true;
    t.text = `${the(u.name)} came by with a surprise: ${got}.`;
    journal(game, u, `Brought the family a gift: ${got}.`);
  } else if (kind === 'bees') {
    game.resources.fruit = Math.min(CAMP_CAP.fruit, (game.resources.fruit || 0) + 5);
    t.text = 'Wild bees were found in an old tree: +5 honey and wild fruit for the family.';
    t.done = true;
  }
  game.troubles = [t, ...(game.troubles || [])].slice(0, 12);
  addLog(game, `${TROUBLES[kind].icon} ${TROUBLES[kind].title}: ${t.text}`);
}

// Each step: troubles that were answered in time, or that ran out of time.
function checkTroubles(game, map) {
  if (game.inArk) return;
  for (const t of game.troubles || []) {
    if (t.done) continue;
    if (t.kind === 'sickFlock') {
      if (keptBy(game, t.place, 'keep') || keptBy(game, t.place, 'night')) { t.done = true; t.result = 'A shepherd came and nursed the herd back to health.'; addLog(game, `🤒 ${t.result}`); continue; }
      if (game.day >= t.deadline) {
        const h = (game.herds || {})[t.place];
        let died = 0;
        for (let i = 0; i < 2 && h; i++) { const k = h.sheep >= h.goats ? 'sheep' : 'goats'; if (h[k] > 0 && game.flock[k] > 1) { h[k] -= 1; died++; syncFlock(game); } }
        t.done = true; t.result = `No shepherd came in time: ${died} animal${died === 1 ? '' : 's'} died.`; addLog(game, `🤒 ${t.result}`);
      }
    } else if (t.kind === 'pests') {
      const b = game.buildings.find((x) => `b${x.id}` === t.place);
      if (!b || !b.crop || b.crop.stage !== 'sown') { t.done = true; continue; }
      if (crew(game).some((w) => w.obj.place === t.place && w.rate > 0)) { t.done = true; t.result = 'Someone came to the field and drove the pests away.'; addLog(game, `🐛 ${t.result}`); continue; }
      if (game.day >= t.deadline) { b.crop.pests = true; t.done = true; t.result = 'No one came in time: half of that crop is lost.'; addLog(game, `🐛 ${t.result}`); }
    } else if (t.kind === 'traveler' && game.day >= t.deadline) {
      t.done = true; t.result = 'The traveler went on their way.';
    } else if (t.kind === 'autoAsk' && game.day >= t.deadline) {
      t.done = true; t.result = 'No help came, so they managed on their own.';
      const u = autoUnits(game).find((x) => x.id === t.who);
      if (u) { u.obj.goodwill = (u.obj.goodwill || 0) - 1; journal(game, u, 'Asked the family for help, but none came. They managed on their own.'); }
    }
  }
}

// The player answers a trouble that asks for a choice (the traveler).
function answerTrouble(game, id, choice) {
  const t = (game.troubles || []).find((x) => x.id === id);
  if (!t || t.done) return 'That is already over.';
  if (t.kind === 'autoAsk') return answerAutoAsk(game, t, choice);
  if (t.kind !== 'traveler') return 'There is nothing to choose here.';
  if (choice === 'away') { t.done = true; t.result = 'You sent the traveler on their way.'; addLog(game, `🧳 ${t.result}`); return null; }
  const r = game.resources;
  let need = 5;
  for (const k of ['fruit', 'curds', 'barley', 'wheat']) {
    const keepSeed = k === 'barley' || k === 'wheat' ? Math.max(0, seedReserve(game) / 2) : 0;
    const take = Math.min(need, Math.max(0, (r[k] || 0) - keepSeed));
    r[k] -= take; need -= take;
  }
  if (need > 0.01) return 'You do not have 5 food to spare (seed grain is kept back).';
  // a gift in return: a tool, two animals, or wisdom
  const gifts = [
    () => { game.tools.push({ id: game.nextId++, kind: 'staff', holder: null }); return 'a shepherd’s staff'; },
    () => { addAnimals(game, 'goats', 2); return 'two goats'; },
    () => { const L = game.learning || (game.learning = { points: 0, answered: {}, tries: {} }); L.points += 10; return '10 knowledge points from the stories he told'; },
    () => { game.resources.stone += 6; return '6 stone he had carried'; },
  ];
  const got = gifts[Math.floor(Math.random() * gifts.length)]();
  t.done = true; t.result = `You fed the traveler. In thanks, he left ${got}.`;
  game.helpedTravelers = (game.helpedTravelers || 0) + 1;
  addLog(game, `🧳 ${t.result} (“Be not forgetful to entertain strangers.” Hebrews 13:2)`);
  return null;
}

// ---------- Auto: families on their own (v0.20) ----------
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const the = (n) => (/^House /.test(n) ? `The ${n}` : n); // "The House of Kenan sent…"
const autoUnits = (game) => crew(game).filter((w) => w.obj.place === 'auto');
const householdOf = (game, w) => (w.kind === 'team' ? w.obj : game.households.find((h) => h.members.includes(w.obj)));

// A line in a family's journal, read on their card.
function journal(game, w, text) {
  const h = w && (w.members ? w : householdOf(game, w));
  if (!h) return;
  h.journal = [{ year: yearAM(game), text }, ...(h.journal || [])].slice(0, 40);
}

// What a family on Auto works at, and the share they send to the camp.
const AUTO_WORK = [
  { text: (n) => `${n} plowed and sowed their own barley field`, res: 'barley' },
  { text: (n) => `${n} brought in a good wheat harvest`, res: 'wheat' },
  { text: (n) => `${n} kept their sheep and goats on the hills`, res: 'milk' },
  { text: (n) => `${n} sheared their sheep and spun the wool`, res: 'wool' },
  { text: (n) => `${n} cut wood and mended their home`, res: 'wood' },
  { text: (n) => `${n} gathered stones and built a sheepfold wall`, res: 'stone' },
  { text: (n) => `${n} picked fruit and dried it for the winter`, res: 'fruit' },
];
const AUTO_QUIET = [
  (n) => `${n} taught the children the names of their fathers, back to Adam`,
  (n) => `${n} gathered at their altar to call on the name of the LORD`,
  (n) => `${n} told the old stories of the garden in the evenings`,
  (n) => `${n} rested from the year’s work`,
];

function autoYear(game) {
  for (const u of autoUnits(game)) {
    const speed = Math.max(0.3, u.rate || 0.3);
    if (Math.random() < 0.25) { journal(game, u, `${pick(AUTO_QUIET)(the(u.name))}.`); continue; }
    const work = pick(AUTO_WORK);
    const share = Math.max(2, Math.round((2 + Math.random() * 3) * Math.min(2, speed) * (1 + 0.15 * Math.max(-2, Math.min(3, u.obj.goodwill || 0)))));
    const r = game.resources;
    if (work.res === 'fruit') r.fruit = Math.min(CAMP_CAP.fruit, (r.fruit || 0) + share);
    else r[work.res] = (r[work.res] || 0) + share;
    journal(game, u, `${work.text(the(u.name))}, and sent ${share} ${work.res} to the camp.`);
  }
}

// Now and then a family on Auto asks for something.
const AUTO_NEEDS = [
  { id: 'meal', ask: 'asks for a meal: someone in the house is sick and no one could cook. Send them', cost: '4 food from the camp', label: 'Send a meal (4 food)' },
  { id: 'animal', ask: 'lost a sheep to a wild animal and asks for one to keep their flock going. Send them', cost: 'a sheep or goat', label: 'Send a sheep or goat' },
  { id: 'firewood', ask: 'are short of firewood in the cold of the year. Send them', cost: '5 firewood', label: 'Send 5 firewood' },
  { id: 'tool', ask: 'broke their digging stick at planting time. Send them', cost: 'a digging stick from the camp', label: 'Send a digging stick' },
];
// …and now and then they bring a surprise.
const AUTO_GIFTS = [
  (g) => { addAnimals(g, 'sheep', 2); return 'two lambs from their flock'; },
  (g) => { g.resources.fruit = Math.min(CAMP_CAP.fruit, (g.resources.fruit || 0) + 6); return 'a basket of dried figs and fruit'; },
  (g) => { g.resources.curds = (g.resources.curds || 0) + 4; return 'curds and butter from their goats'; },
  (g) => { g.resources.wool = (g.resources.wool || 0) + 5; return 'a bundle of spun wool'; },
  (g) => { g.tools.push({ id: g.nextId++, kind: 'staff', holder: null }); return 'a new shepherd’s staff they carved'; },
  (g) => { g.resources.leather = (g.resources.leather || 0) + 2; return 'two tanned hides'; },
];

function answerAutoAsk(game, t, choice) {
  const u = autoUnits(game).find((x) => x.id === t.who);
  if (choice === 'away' || !u) {
    t.done = true; t.result = 'You could not help this time; they managed on their own.';
    if (u) { u.obj.goodwill = (u.obj.goodwill || 0) - 1; journal(game, u, 'Asked the family for help, but none could be spared.'); }
    return null;
  }
  const r = game.resources;
  if (t.need === 'meal') {
    let need = 4;
    const fromMeals = Math.min(need, game.meals || 0); game.meals -= fromMeals; need -= fromMeals;
    for (const k of ['fruit', 'curds', 'barley', 'wheat']) {
      const keepSeed = k === 'barley' || k === 'wheat' ? Math.max(0, seedReserve(game) / 2) : 0;
      const take = Math.min(need, Math.max(0, (r[k] || 0) - keepSeed)); r[k] -= take; need -= take;
    }
    if (need > 0.01) return 'There are not 4 food to spare (seed grain is kept back).';
  } else if (t.need === 'animal') {
    const k = game.flock.sheep > 2 ? 'sheep' : game.flock.goats > 2 ? 'goats' : null;
    if (!k) return 'Your flock is too small to spare an animal (keep at least a pair).';
    takeAnimals(game, k, 1);
  } else if (t.need === 'firewood') {
    if ((r.firewood || 0) < 5) return 'You need 5 firewood at the camp.';
    r.firewood -= 5;
  } else if (t.need === 'tool') {
    const tool = game.tools.find((x) => x.kind === 'digger' && !x.holder);
    if (!tool) return 'There is no free digging stick at the camp.';
    game.tools = game.tools.filter((x) => x !== tool);
  }
  u.obj.goodwill = (u.obj.goodwill || 0) + 1;
  t.done = true; t.result = `You helped ${u.name.replace(/^House/, 'the House')}. They were thankful, and will remember it.`;
  journal(game, u, 'The family sent help when it was needed. They were thankful.');
  addLog(game, `🏡 ${t.result}`);
  return null;
}

// Genesis 5 death years, kept during play as well as at chapter jumps.
function lineYears(game, quiet = false) {
  const am = yearAM(game);
  for (const [name, d] of Object.entries(story.LINE_YEARS)) {
    if (am < d.year) continue;
    const m = people(game).find((x) => x.name === name && x.label === 'scripture' || (x.name === name && x.created));
    if (!m) continue;
    const h = game.households.find((x) => x.members.includes(m));
    storyApi.dies(game, name, d.note, d.taken ? 'taken' : 'died');
    if (h) h.journal = [{ year: am, text: d.taken ? `${name} walked with God, and he was not; for God took him (${d.ref}).` : `${name} died, ${m.age} years old (${d.ref}).` }, ...(h.journal || [])].slice(0, 40);
    if (!quiet) game.story.cards.push(`passed:${name}`);
    addLog(game, d.taken ? `✨ God took ${name}. (${d.ref})` : `🕯 ${name} has died, ${m.age} years old. (${d.ref})`);
  }
}

// ---------- In the ark (v0.23): a year on three stories (Genesis 7:11–8:14) ----------
// Day 0 is the 17th day of the 2nd month of Noah's 600th year. Months are counted as 30 days
// (the waters prevailed 150 days, from the 2nd month to the 7th: Genesis 7:11, 24; 8:3–4).
// The earth was dry on the 27th day of the 2nd month of the 601st year: day 370 (Genesis 8:14).
// A game rule: one game day is one day of the Flood year. Care in the ark earns stars only;
// no animal is lost, so the story stays as Genesis tells it.
const ARK_DRY = 370;
const ARK_TASKS = {
  care: { name: 'Do all the chores on this story', icon: '🧺', decks: ['deck1', 'deck2', 'deck3'], all: { fed: 11, water: 12, clean: 8 }, cost: { hay: 0.5 } },
  feed: { name: 'Feed the animals', icon: '🌾', decks: ['deck1', 'deck2'], meter: 'fed', gain: 30, cost: { hay: 0.5 } },
  water: { name: 'Water the animals', icon: '💧', decks: ['deck1', 'deck2', 'deck3'], meter: 'water', gain: 35 },
  muck: { name: 'Muck out the stalls', icon: '🧹', decks: ['deck1', 'deck2', 'deck3'], meter: 'clean', gain: 25 },
  tend: { name: 'Tend the sick and the young', icon: '🩹', decks: ['deck1', 'deck2', 'deck3'], meter: 'health', gain: 12 },
  birds: { name: 'Feed the birds', icon: '🐦', decks: ['deck3'], meter: 'fed', gain: 35, cost: { grain: 0.15 } },
  leak: { name: 'Mend the leak with pitch', icon: '🛢', decks: ['deck1', 'deck2', 'deck3'], cost: { pitch: 0.5 }, onlyLeak: true },
};
const ARK_DECAY = { fed: 9, water: 10, clean: 6 };
const ARK_PACE = { easy: 0.7, normal: 1, hard: 1.2 }; // how fast care runs down
const ARK_ROLL_DAYS = 6;                                  // a chance of trouble every few days
const ARK_EAT = 0.3;                                      // the family eats sparingly in the ark
const ARK_MILESTONES = [
  { id: 'rain40', day: 40, title: 'The rain stops', refs: 'Genesis 7:12, 17', text: ['“And the rain was upon the earth forty days and forty nights.” (Genesis 7:12)', 'The rain has stopped, but the waters still rise and bear up the ark. Keep caring for every story.'] },
  { id: 'rest150', day: 150, title: 'The ark rests', refs: 'Genesis 8:1–4', text: ['“And God remembered Noah, and every living thing… and God made a wind to pass over the earth, and the waters asswaged.” (Genesis 8:1)', '“And the ark rested in the seventh month, on the seventeenth day of the month, upon the mountains of Ararat.” (Genesis 8:4)'] },
  { id: 'tops224', day: 224, title: 'The tops of the mountains', refs: 'Genesis 8:5', text: ['“And the waters decreased continually until the tenth month: in the tenth month, on the first day of the month, were the tops of the mountains seen.” (Genesis 8:5)'] },
  { id: 'window264', day: 264, title: 'Noah opens the window', refs: 'Genesis 8:6–7', text: ['“And it came to pass at the end of forty days, that Noah opened the window of the ark which he had made.” (Genesis 8:6)', 'Send out the raven from the window (the ark panel on the Home page). Then, a week apart, send out the dove.'] },
  { id: 'year601', day: 314, title: 'The first day of the year', refs: 'Genesis 8:13', text: ['“And it came to pass in the six hundredth and first year, in the first month, the first day of the month, the waters were dried up from off the earth.” (Genesis 8:13)', 'Remove the covering of the ark and look out (the ark panel).'] },
  { id: 'dry370', day: ARK_DRY, title: 'Go forth of the ark', refs: 'Genesis 8:14–16', text: ['“And in the second month, on the seven and twentieth day of the month, was the earth dried. And God spake unto Noah, saying, Go forth of the ark.” (Genesis 8:14–16)'] },
];
const ARK_TROUBLES = {
  leak: { title: 'A leak in the hull', icon: '🌊', days: 4 },
  sickBeast: { title: 'A sick animal', icon: '🤒', days: 4 },
  lambing: { title: 'Lambs and kids are born', icon: '🐑', days: 5 },
  spoiled: { title: 'Damp in the hay', icon: '🍂' },
};
const DECK_NAMES = { deck1: 'the lower story', deck2: 'the second story', deck3: 'the third story' };

// Genesis date of an ark day: [year of Noah, month, day]
function arkDate(d) {
  const total = 30 + 17 + Math.floor(d) - 1; // days since the start of the 600th year (0-based)
  const year = 600 + Math.floor(total / 360);
  const rest = total % 360;
  return [year, Math.floor(rest / 30) + 1, (rest % 30) + 1];
}

function enterArk(game, map) {
  const ark = game.buildings.find((b) => b.type === 'ark' && b.done);
  ensureHerds(game);
  const aboard = ark ? { ...game.herds[`b${ark.id}`] } : { sheep: 2, goats: 2, cattle: 0 };
  // "every living substance was destroyed… and Noah only remained alive" (Genesis 7:23)
  const main = game.households.find((h) => h.biblical);
  const lost = game.households.filter((h) => h !== main).reduce((n, h) => n + h.members.length, 0);
  if (lost) game.remembered.push({ name: 'The families of the valley', how: 'died', ref: 'Genesis 7:21–23',
    note: `${lost} people of the other households. “And every living substance was destroyed which was upon the face of the ground… and Noah only remained alive, and they that were with him in the ark” (Genesis 7:23).` });
  game.households = [main];
  for (const m of main.members) { m.place = 'deck3'; m.auto = false; m.eating = 0; m.waitingMeal = false; m.away = 0; }
  game.jobs = []; game.troubles = [];
  game.herds = { deck1: { sheep: 0, goats: 0, cattle: aboard.cattle || 0 }, deck2: { sheep: aboard.sheep || 0, goats: aboard.goats || 0, cattle: 0 } };
  game.graze = {}; game.watchAt = {};
  syncFlock(game);
  const fresh = () => ({ fed: 100, water: 100, clean: 100, health: 100 });
  game.inArk = true;
  game.ark = { day: 0, decks: { deck1: fresh(), deck2: fresh(), deck3: fresh() }, neglect: 0, raven: false, doves: 0, lastDove: null, covering: false, seen: {}, out: {} };
  game.climate = 'rain';
  // the waters cover the valley (the map shows the sea, with the ark on it)
  map.flooded = true;
}

function arkOptions(game, w) {
  const place = w.obj.place;
  const opts = [];
  for (const [id, t] of Object.entries(ARK_TASKS)) {
    if (!t.decks.includes(place)) continue;
    if (t.onlyLeak && !game.troubles.some((x) => x.kind === 'leak' && !x.done && x.deck === place)) continue;
    const short = t.cost && Object.entries(t.cost).find(([k, v]) => (k === 'grain' ? game.resources.barley + game.resources.wheat : game.resources[k] || 0) < v);
    opts.push({ work: 'ark', task: id, label: `${t.name} ${t.icon}`, ok: !short,
      why: short ? (short[0] === 'hay' ? 'The hay is gone. Feed them grain? No: keep the grain for the people. Ration what is left.' : `There is no ${short[0]} left.`) : undefined });
  }
  return opts;
}

function arkDay(game, step) {
  const a = game.ark;
  if (!a) return;
  a.day += step;
  const r = game.resources;
  const pace = ARK_PACE[game.difficulty || 'normal'] || 1;
  for (const [deck, m] of Object.entries(a.decks)) {
    for (const [k, v] of Object.entries(ARK_DECAY)) m[k] = Math.max(0, m[k] - v * pace * step * (deck === 'deck3' && k === 'clean' ? 0.6 : 1));
  }
  if (a.day >= (a.nextRoll ?? ARK_ROLL_DAYS)) { a.nextRoll = a.day + ARK_ROLL_DAYS; arkTrouble(game); }
  // the goats on the second story give milk when they are well fed
  const d2 = a.decks.deck2, goats = (game.herds.deck2 && game.herds.deck2.goats) || 0;
  if (d2.fed > 50) r.milk = Math.min(MILK_CAP, (r.milk || 0) + goats * MILK.goats * 0.25 * step);
  // the work of the family
  const team = crew(game);
  for (const job of game.jobs.filter((j) => j.kind === 'arkcare' && j.worker)) {
    const w = team.find((x) => x.id === job.worker);
    if (!w || w.rate <= 0) { job.worker = null; continue; }
    const t = ARK_TASKS[job.task], m = a.decks[job.place];
    let k = step * Math.min(w.rate, 2);
    const gains = t.all ? t.all : t.meter ? { [t.meter]: t.gain } : {};
    // only what the animals eat is used up: feeding animals that are already full costs nothing
    const fedRoom = gains.fed ? Math.min(1, (100 - m.fed) / (gains.fed * k || 1)) : 1;
    for (const [res, per] of Object.entries(t.cost || {})) {
      const need = per * k * (res === 'hay' || res === 'grain' ? fedRoom * (t.all ? 0.4 : 1) : 1);
      if (need <= 0) continue;
      if (res === 'hay' && (r.hay || 0) < need) {
        // the hay is gone: feed them grain instead (the family's food)
        if (!a.out.hay) { a.out.hay = true; addLog(game, '🌿 The hay is gone. The animals are fed grain now, from the family’s stores.'); }
        const grain = r.barley + r.wheat;
        if (grain < need) { if (gains.fed) gains.fed = 0; continue; }
        let left = need; for (const c of ['barley', 'wheat']) { const x = Math.min(left, r[c]); r[c] -= x; left -= x; }
      } else if (res === 'grain') {
        const have = r.barley + r.wheat; if (have < need) { k = 0; break; }
        let left = need; for (const c of ['barley', 'wheat']) { const x = Math.min(left, r[c]); r[c] -= x; left -= x; }
      } else if (res !== 'hay') {
        if ((r[res] || 0) < need) { k = (r[res] || 0) / per; r[res] = 0; }
        else r[res] -= need;
      } else r.hay -= need;
    }
    for (const [mk, g] of Object.entries(gains)) m[mk] = Math.min(100, m[mk] + g * k);
    // work on an open trouble on this story
    for (const tr of game.troubles.filter((x) => !x.done && x.deck === job.place)) {
      if ((tr.kind === 'leak' && job.task === 'leak') || ((tr.kind === 'sickBeast' || tr.kind === 'lambing') && job.task === 'tend')) {
        tr.fix = (tr.fix || 0) + k;
        if (tr.fix >= 0.5) resolveArkTrouble(game, tr, true);
      }
    }
  }
  // health follows the care each story gets; a leak or a sick animal brings it down
  for (const [deck, m] of Object.entries(a.decks)) {
    const low = Math.min(m.fed, m.water, m.clean);
    const trouble = game.troubles.some((x) => !x.done && x.deck === deck && (x.kind === 'leak' || x.kind === 'sickBeast'));
    m.health = Math.max(0, Math.min(100, m.health + (low < 30 ? -6 : 2) * step - (trouble ? 3 * step : 0)));
  }
  if (Object.values(a.decks).some((m) => m.health < 50)) a.neglect += step;
  // troubles that ran out of time
  for (const tr of game.troubles.filter((x) => !x.done && x.deadline && a.day >= x.deadline)) resolveArkTrouble(game, tr, false);
  // the days Genesis gives
  for (const ms of ARK_MILESTONES) {
    if (a.seen[ms.id] || a.day < ms.day) continue;
    a.seen[ms.id] = true;
    game.story.cards.push(`ark:${ms.id}`);
    addLog(game, `📖 Day ${ms.day} in the ark: ${ms.title}. (${ms.refs})`);
  }
}

function arkTrouble(game) {
  const chance = Math.min(0.6, DIFFICULTY[game.difficulty || 'normal'].eventChance * 1.6);
  if (Math.random() > chance) return;
  const kinds = ['leak', 'sickBeast', 'sickBeast', 'lambing', 'spoiled'];
  if (game.ark.day < 40) kinds.push('leak', 'leak'); // while the rain beats on the roof
  const kind = kinds[Math.floor(Math.random() * kinds.length)];
  if (game.troubles.some((x) => !x.done && x.kind === kind)) return;
  const t = { id: game.nextId++, kind, day: game.day, arkDay: Math.floor(game.ark.day) };
  if (kind === 'spoiled') {
    t.done = true;
    const dry = game.ark.decks.deck2.clean >= 60;
    const lost = dry ? 0 : Math.floor((game.resources.hay || 0) * 0.15);
    game.resources.hay = Math.max(0, (game.resources.hay || 0) - lost);
    t.text = dry ? 'Damp got into the hay store, but the second story was kept clean and dry, so none spoiled.' : `Damp got into the hay store, and ${lost} hay spoiled. A clean, dry second story keeps the hay.`;
  } else {
    t.deck = kind === 'lambing' ? 'deck2' : ['deck1', 'deck2', 'deck3'][Math.floor(Math.random() * 3)];
    t.deadline = game.ark.day + ARK_TROUBLES[kind].days; // in days of the Flood year
    t.arkDays = true;
    t.text = {
      leak: `A seam has opened in ${DECK_NAMES[t.deck]}, and water is coming in. Send someone there to mend it with pitch.`,
      sickBeast: `An animal on ${DECK_NAMES[t.deck]} is sick. Send someone there to tend it.`,
      lambing: 'Ewes and she-goats on the second story are giving birth. Send someone to tend the young.',
    }[kind];
  }
  game.troubles.unshift(t);
  game.troubles = game.troubles.slice(0, 12);
  addLog(game, `${ARK_TROUBLES[kind].icon} ${t.text}`);
}

function resolveArkTrouble(game, t, helped) {
  t.done = true;
  if (t.kind === 'leak') {
    t.result = helped ? 'The seam was pitched, and the story is dry again.' : 'No one mended the leak in time; the animals there suffered until it was pitched.';
    if (!helped) { game.ark.neglect += 3; game.ark.decks[t.deck].health = Math.max(0, game.ark.decks[t.deck].health - 15); }
  } else if (t.kind === 'sickBeast') {
    t.result = helped ? 'The animal was tended and is well again.' : 'No one came to tend the sick animal; it recovered slowly, and the others were unsettled.';
    if (!helped) { game.ark.neglect += 3; game.ark.decks[t.deck].health = Math.max(0, game.ark.decks[t.deck].health - 20); }
  } else if (t.kind === 'lambing') {
    t.result = helped ? 'Two lambs were born and are doing well.' : 'The ewes managed on their own this time.';
    if (helped) { game.herds.deck2.sheep += 2; syncFlock(game); }
  }
  addLog(game, `${ARK_TROUBLES[t.kind].icon} ${t.result}`);
}

// The raven, the dove and the covering: done by the player on their days (Genesis 8:6–13).
function arkAction(game, act) {
  const a = game.ark;
  if (!game.inArk || !a) return 'That is done in the ark.';
  if (act === 'raven') {
    if (a.day < 264) return 'The window opens at the end of forty days after the mountaintops were seen (Genesis 8:6).';
    if (a.raven) return 'The raven has gone out already.';
    a.raven = true;
    addLog(game, '“And he sent forth a raven, which went forth to and fro, until the waters were dried up from off the earth.” (Genesis 8:7)');
    return null;
  }
  if (act === 'dove') {
    if (!a.raven) return 'First the raven (Genesis 8:7).';
    if (a.doves >= 3) return 'The dove did not come back again (Genesis 8:12).';
    if (a.lastDove !== null && a.day - a.lastDove < 7) return `Noah “stayed yet other seven days” (Genesis 8:10). Wait ${Math.ceil(7 - (a.day - a.lastDove))} more day(s).`;
    a.doves += 1; a.lastDove = a.day;
    addLog(game, [
      '“But the dove found no rest for the sole of her foot, and she returned unto him into the ark.” (Genesis 8:9)',
      '“And the dove came in to him in the evening; and, lo, in her mouth was an olive leaf pluckt off.” (Genesis 8:11)',
      '“And he stayed yet other seven days; and sent forth the dove; which returned not again unto him any more.” (Genesis 8:12)',
    ][a.doves - 1]);
    game.story.cards.push(`ark:dove${a.doves}`);
    return null;
  }
  if (act === 'covering') {
    if (a.day < 314) return 'Noah removed the covering on the first day of the first month of the 601st year (Genesis 8:13).';
    if (a.doves < 3) return 'Send out the dove until she does not return (Genesis 8:12).';
    if (a.covering) return 'The covering is off already.';
    a.covering = true;
    addLog(game, '“And Noah removed the covering of the ark, and looked, and, behold, the face of the ground was dry.” (Genesis 8:13)');
    return null;
  }
  return 'Unknown.';
}

// What the page shows about the ark.
function arkView(game) {
  const a = game.ark;
  if (!game.inArk || !a) return null;
  const [y, mo, d] = arkDate(a.day);
  return { day: Math.floor(a.day), dry: ARK_DRY, date: { year: y, month: mo, day: d }, decks: a.decks, neglect: Math.round(a.neglect),
    raven: a.raven, doves: a.doves, covering: a.covering,
    canRaven: !a.raven && a.day >= 264, canDove: a.raven && a.doves < 3 && (a.lastDove === null || a.day - a.lastDove >= 7),
    doveWait: a.lastDove === null ? 0 : Math.max(0, Math.ceil(7 - (a.day - a.lastDove))), canCover: !a.covering && a.day >= 314 && a.doves >= 3,
    hay: Math.floor(game.resources.hay || 0), pitch: Math.floor(game.resources.pitch || 0) };
}

// ---------- the clock ----------

function advance(game, map, now = Date.now()) {
  if (!game.checkpoint && game.story && game.story.stage) saveCheckpoint(game, map);
  const elapsed = Math.max(0, Math.min(now - (game.lastTick || now), MAX_STEP_MS));
  game.lastTick = now;
  if (!game.speed) return false;
  let days = (elapsed / DAY_MS) * game.speed;
  let mapChanged = false;
  ensureHerds(game);

  // Step through in small pieces so jobs finish on the right day.
  while (days > 0) {
    const step = Math.min(days, 0.25);
    days -= step;
    const before = calendar(game.day, game.climate);
    if (!game.inArk) game.day += step; // in the ark only the Flood days count (the year passes when they come out)
    const after = calendar(game.day, game.climate);
    if (after.monthIndex !== before.monthIndex) newMonth(game, map, after);
    const milkRate = game.inArk ? 0 : herdDay(game, map, step);
    if (game.inArk) arkDay(game, step);
    game.resources.milk = Math.min(MILK_CAP, (game.resources.milk || 0) + milkRate * step);
    campChores(game, map, step);
    game.resources.milk = Math.max(0, (game.resources.milk || 0) * (1 - MILK_SPOIL * step)); // fresh milk spoils
    feed(game, step);
    if (!game.inArk) wildAnimals(game, step);
    checkTroubles(game, map);
    lineYears(game);
    if (!game.inArk && checkHardship(game, map, step)) return true; // a lifeline ran out (never in the ark: stars only)
    game.workers = adults(game);
    if (game.climate === 'rain' && after.season !== before.season) {
      addLog(game, after.season === 'rainy' ? 'The early rains have come.' : 'The rains have ended. The dry season begins.');
    }

    // Each job moves on only with someone working it (one job per card).
    // hungry people work slowly; eating raw, unprepared food slows them a little
    const pace = game.hungry ? 0.5 : game.unprepared ? UNPREPARED_PACE : 1;
    // Jubal's harp and pipe: music lifts everyone's spirits
    const music = 1 + MUSIC_BONUS * (((game.resources.harps || 0) > 0 ? 1 : 0) + ((game.resources.pipes || 0) > 0 ? 1 : 0));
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
      if (!j || o.place === 'camp' || game.inArk) { o.away = 0; continue; } // in the ark, meals are close at hand
      o.away = (o.away || 0) + step;
      if (o.away >= AWAY_DAYS) o.eating = MEAL_BREAK;
    }
    const done = [];
    for (const job of game.jobs) {
      if (!job.worker || ['keep', 'night', 'camp', 'arkcare'].includes(job.kind)) continue;
      const w = team.find((x) => x.id === job.worker);
      if (!w || w.rate <= 0) { job.worker = null; continue; }
      if (w.obj.eating > 0) continue; // gone back to the camp to eat
      job.progress = Math.min(1, job.progress + (step * pace * music * (job.speed || 1) * Math.min(w.rate, 3)) / job.days);
      if (job.progress >= 1) done.push(job);
    }
    for (const job of done) {
      game.jobs = game.jobs.filter((j) => j.id !== job.id);
      if (job.kind === 'build') {
        const b = game.buildings.find((x) => x.id === job.buildingId);
        if (b && job.part && game.jobs.some((j) => j.buildingId === b.id)) {
          addLog(game, `The ${BUILDINGS[b.type].name.toLowerCase()}'s ${job.part} ${/s$/.test(job.part) ? 'are' : 'is'} finished.`);
        } else if (b) {
          b.done = true;
          if (b.type === 'field') b.crop = { stage: 'unplowed' };
          if (b.type === 'orchard') b.planted = game.day;
          if (b.type === 'pen') { b.repair = 1; ensureHerds(game); }
          if (b.type === 'shelter' || b.type === 'tent') moveIn(game, b);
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
        const before = game.resources.barley + game.resources.wheat;
        doChore(game, job.chore, 1);
        if (job.chore === 'thresh') {
          const got = Math.round(game.resources.barley + game.resources.wheat - before);
          addLog(game, got ? `Threshed and winnowed: +${got} grain.` : 'No grain could be threshed: the store is full. Build a storehouse.');
        }
      } else if (job.kind === 'craft') {
        const c2 = CRAFTS[job.craft];
        game.resources[`${job.craft}s`] = (game.resources[`${job.craft}s`] || 0) + 1;
        addLog(game, `A ${c2.name.toLowerCase()} is made ${c2.icon}. Music lifts everyone’s spirits.`);
      } else if (job.kind === 'ore') {
        game.resources.ore = (game.resources.ore || 0) + ORE_DIG.gives;
        addLog(game, `Dug copper ore: +${ORE_DIG.gives}.`);
      } else if (job.kind === 'smelt') {
        game.resources.metal = (game.resources.metal || 0) + SMELT.metal;
        addLog(game, `Smelted bronze: +${SMELT.metal}.`);
      } else if (job.kind === 'mend') {
        const b = game.buildings.find((x) => x.id === job.buildingId);
        if (b) { b.repair = 1; addLog(game, 'The pen walls are mended.'); }
      } else if (job.kind === 'tend') {
        const b = game.buildings.find((x) => x.id === job.buildingId);
        if (b) { b.tendedYear = calendar(game.day, game.climate).year; addLog(game, 'The fruit trees and vines are pruned and tended.'); }
      } else if (job.kind === 'pick') {
        const b = game.buildings.find((x) => x.id === job.buildingId);
        if (b && b.ripe) {
          const y = calendar(game.day, game.climate).year;
          const n = b.tendedYear === y || b.tendedYear === y - 1 ? ORCHARD.yield : ORCHARD.yield * ORCHARD.untendedShare;
          game.resources.fruit = Math.min(CAMP_CAP.fruit, (game.resources.fruit || 0) + n);
          b.ripe = false;
          addLog(game, `Picked the fruit: +${n} figs and grapes, dried to keep.`);
        }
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
          if (next && w && (job.type !== 'T' || (tool && family(tool.kind) === 'axe'))) {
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
  const cap = DIFFICULTY[game.difficulty || 'normal'].maxSpeed;
  if (speed > cap) return `On ${DIFFICULTY[game.difficulty].name} the top speed is ${cap}×.`;
  game.speed = speed;
  return null;
}

function build(game, map, type, x, y) {
  const def = BUILDINGS[type];
  if (!def) return 'Unknown building.';
  if (def.skill && !(game.skills || {})[def.skill]) return `${An(def.name.toLowerCase())} unlocks later, with ${story.SKILLS.find((k) => k.id === def.skill).title.toLowerCase()}.`;
  if (def.after && !storyAt(game, def.after)) return type === 'ark' ? 'The ark is built when God commands it (Genesis 6:14). It comes later in the story.' : `${An(def.name.toLowerCase())} comes later in the story.`;
  if (type === 'ark' && game.buildings.some((b) => b.type === 'ark')) return 'There is only one ark.';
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
  if (def.parts) for (const part of def.parts) game.jobs.push({ id: game.nextId++, kind: 'build', type, x, y, days: part.days, progress: 0, buildingId: id, part: part.name });
  else game.jobs.push({ id: game.nextId++, kind: 'build', type, x, y, days: def.days, progress: 0, buildingId: id });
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
    const got = b.crop.pests ? Math.floor(amount / 2) : amount;
    game.resources[`${crop}Sheaves`] = (game.resources[`${crop}Sheaves`] || 0) + got;
    b.crop = { stage: 'unplowed' };
    game.stats.reaped += 1;
    addLog(game, `Reaped: ${got} sheaves of ${crop}${got < amount ? ' (pests took half)' : ''}. Thresh and winnow them at the camp to get the grain.`);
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
  if (game.inArk) return arkOptions(game, w);
  const place = w.obj.place || 'camp';
  const tool = toolOf(game, w.id);
  const has = (kind) => tool && family(tool.kind) === kind;
  const need = (kind) => `Needs ${an(TOOLS[kind].name.toLowerCase())} ${TOOLS[kind].icon}. Drag one onto this card.`;
  const c = calendar(game.day, game.climate);
  const opts = [];
  const waiting = game.jobs.filter((j) => !j.worker && placeOfJob(j) === place);
  for (const j of waiting) {
    const what = j.kind === 'build' ? `Build the ${BUILDINGS[j.type].name.toLowerCase()}${j.part ? `: ${j.part}` : ''}` : j.kind === 'make' ? `Make the ${TOOLS[j.tool].name.toLowerCase()}`
      : { plow: 'Plow', sow: `Sow ${j.crop}`, reap: 'Reap', shear: 'Shear the sheep', mend: 'Mend the pen', tend: 'Tend the trees and vines', pick: 'Pick the fruit' }[j.kind]
        || (j.kind === 'chore' ? CHORES[j.chore].name : 'Work');
    const toolNeed = { plow: 'digger', reap: 'sickle', shear: 'sickle' }[j.kind];
    opts.push({ work: 'resume', job: j.id, label: `${what} (${Math.floor(j.progress * 100)}% done)`, days: j.days * (1 - j.progress),
      ok: !toolNeed || has(toolNeed), why: toolNeed && !has(toolNeed) ? need(toolNeed) : null });
  }
  if (place === 'camp') {
    opts.push({ work: 'camp', label: 'Keep the camp: water, firewood, grinding, cooking, the little ones', days: 0, ok: true });
    const r = game.resources;
    for (const [kind, c] of Object.entries(CHORES)) {
      if (kind === 'thresh') {
        const sheaves = (r.barleySheaves || 0) + (r.wheatSheaves || 0);
        if (sheaves < 1) continue;
        const room = grainCap(game) - (r.barley + r.wheat) >= 1;
        opts.push({ work: 'chore', chore: kind, label: `${c.name} · ${Math.floor(sheaves)} sheaves waiting`, days: c.days, ok: room, why: room ? null : 'The grain store is full. Build a storehouse.' });
        continue;
      }
      if (c.after && !storyAt(game, c.after)) continue;      // comes later in the story
      if (c.manual && (r[c.from] || 0) < c.uses) continue;   // leatherwork shows when there is something to work
      const [res] = Object.keys(c.gives);
      const full = (r[res] || 0) >= CAMP_CAP[res];
      const none = (kind === 'grind' && (r.barley + r.wheat) - seedReserve(game) < c.uses)
        || (kind === 'churn' && (r.milk || 0) < c.uses);
      opts.push({ work: 'chore', chore: kind, label: `${c.name} ${c.icon}`, days: choreDays(game, map, kind), ok: !full && !none,
        why: full ? `The ${res} store is full (${CAMP_CAP[res]}).` : none ? (kind === 'grind' ? 'No spare grain (seed is kept back).' : `Needs ${c.uses} milk.`) : null });
    }
    for (const [kind, c2] of Object.entries(CRAFTS)) {
      if (!(game.skills || {})[c2.skill]) continue;
      const ok = canAfford(game, c2.cost);
      opts.push({ work: 'craft', craft: kind, label: `Make a ${c2.name.toLowerCase()} ${c2.icon} · ${costText(c2.cost)}`, days: c2.days, ok, why: ok ? null : `Needs ${costText(c2.cost)}.` });
    }
    for (const [kind, t] of Object.entries(TOOLS)) {
      if (t.forge) continue;
      const ok = canAfford(game, t.cost);
      opts.push({ work: 'make', tool: kind, label: `Make ${an(t.name.toLowerCase())} ${t.icon} · ${costText(t.cost)}`, days: t.days, ok, why: ok ? null : `Needs ${costText(t.cost)}.` });
    }
    shepherdOptions(game, 'camp', opts, has, need);
  } else if (place === 'woods') {
    const tree = nearestFeature(game, map, 'T'), brush = nearestFeature(game, map, 'U');
    opts.push({ work: 'wood', label: `Cut wood (+${GATHER.T.gives.wood})`, days: GATHER.T.days, ok: !!tree && has('axe'), why: !tree ? 'No trees left to cut.' : has('axe') ? null : need('axe') });
    opts.push({ work: 'brush', label: `Clear brush (+${GATHER.U.gives.wood})`, days: GATHER.U.days, ok: !!brush, why: brush ? null : 'No brush left nearby.' });
  } else if (place === 'stones') {
    const rock = nearestFeature(game, map, 'R');
    opts.push({ work: 'stone', label: `Quarry stone (+${GATHER.R.gives.stone})`, days: GATHER.R.days, ok: !!rock, why: rock ? null : 'No rocks left to quarry.' });
    if ((game.skills || {}).tubalcain) {
      const forge = finished(game, 'forge').length > 0;
      opts.push({ work: 'ore', label: `Dig copper ore (+${ORE_DIG.gives})`, days: ORE_DIG.days, ok: forge, why: forge ? null : 'Build a forge first.' });
    }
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
      shepherdOptions(game, place, opts, has, need);
      if ((b.repair ?? 1) < 0.9 && !game.jobs.some((j) => j.kind === 'mend' && j.buildingId === b.id)) {
        const ok = canAfford(game, MEND_COST);
        opts.push({ work: 'mend', label: `Mend the walls · ${costText(MEND_COST)} (now ${Math.round((b.repair ?? 1) * 100)}%)`, days: 1, ok, why: ok ? null : `Needs ${costText(MEND_COST)}.` });
      }
    }
    if (b && b.done && b.type === 'forge') {
      const r = game.resources;
      const can = (r.ore || 0) >= SMELT.ore && (r.firewood || 0) >= SMELT.firewood;
      opts.push({ work: 'smelt', label: `Smelt bronze · ${SMELT.ore} ore and ${SMELT.firewood} firewood`, days: SMELT.days, ok: can,
        why: can ? null : 'Dig copper ore at the stony ground, and bring firewood.' });
      for (const [kind, t] of Object.entries(TOOLS)) {
        if (!t.forge) continue;
        const ok = canAfford(game, t.cost);
        opts.push({ work: 'make', tool: kind, label: `Make ${an(t.name.toLowerCase())} ${t.icon} · ${costText(t.cost)}`, days: t.days, ok, why: ok ? null : `Needs ${costText(t.cost)}.` });
      }
    }
    if (b && b.done && b.type === 'orchard' && !game.jobs.some((j) => j.buildingId === b.id)) {
      const age = (game.day - (b.planted || game.day)) / DAYS_PER_YEAR;
      if (b.tendedYear !== c.year) opts.push({ work: 'tend', label: 'Tend the trees and vines (prune, hoe, water)', days: 1, ok: true });
      if (b.ripe) opts.push({ work: 'pick', label: `Pick the fruit (+${b.tendedYear === c.year || b.tendedYear === c.year - 1 ? ORCHARD.yield : ORCHARD.yield * ORCHARD.untendedShare} fruit)`, days: 1, ok: true });
      else if (age < ORCHARD.bearsAfter) opts.push({ work: 'none', label: `Young trees: fruit from year ${Math.ceil(ORCHARD.bearsAfter - age)} on`, days: 0, ok: false, why: 'Tend them once a year so they bear well.' });
    }
  }
  return opts;
}

// Keeping a herd by day, or keeping watch by night (Genesis 31:39–40; Luke 2:8).
function shepherdOptions(game, place, opts, has, need) {
  ensureHerds(game);
  if (!herdCount(game.herds[place] || { sheep: 0, goats: 0 })) return;
  if (!keptBy(game, place, 'keep')) {
    opts.push({ work: 'keep', label: 'Keep the herd by day (more milk and lambs)', days: 0, ok: has('staff'), why: has('staff') ? null : need('staff') });
  }
  if (!keptBy(game, place, 'night')) {
    opts.push({ work: 'night', label: storyAt(game, 'wickedness') && !storyAt(game, 'covenant') ? 'Keep watch by night (safe from wild animals and thieves)' : 'Keep watch by night (safe from wild animals)', days: 0, ok: has('staff'), why: has('staff') ? null : need('staff') });
  }
}

// What the field or pen needs, for the column heading.
function placeNote(game, place) {
  if (place === 'camp') return 'Camp work, tools, threshing floor';
  if (place === 'woods') return 'Wood and brush';
  if (place === 'stones') return 'Stone for building';
  if (place === 'auto') return 'Families on their own: no chores to plan, they send a share each year';
  if (place === 'deck1') return 'Cattle and the great beasts';
  if (place === 'deck2') return 'Sheep, goats, the small beasts, and the stores';
  if (place === 'deck3') return 'The birds, and the family’s rooms';
  const b = game.buildings.find((k) => `b${k.id}` === place);
  if (!b) return '';
  if (!b.done) return 'Waiting to be built';
  if (b.type === 'field') return { unplowed: 'Needs plowing', plowed: 'Plowed, ready to sow', sown: `${b.crop.type} growing`, ripe: `${b.crop.type} is ripe!` }[b.crop.stage] || '';
  if (b.type === 'pen') {
    ensureHerds(game);
    const h = game.herds[place] || { sheep: 0, goats: 0 };
    const safe = { safe: 'safe', day: 'kept by day only', open: 'no one keeping it' }[safety(game, place)];
    return `${h.sheep} sheep · ${h.goats} goats · walls ${Math.round((b.repair ?? 1) * 100)}% · ${safe}`;
  }
  if (b.type === 'forge') return `${Math.floor(game.resources.ore || 0)} ore · ${Math.floor(game.resources.metal || 0)} bronze`;
  if (b.type === 'orchard') {
    const age = (game.day - (b.planted || game.day)) / DAYS_PER_YEAR;
    return b.ripe ? 'Fruit is ripe!' : age < ORCHARD.bearsAfter ? `Young trees · fruit in about ${Math.ceil(ORCHARD.bearsAfter - age)} years` : 'Bears in the Summer fruit month';
  }
  return '';
}

// Where people can be sent: the camp, woods, stony ground, fields, pens and building sites.
function placesList(game) {
  let list = ['camp', 'woods', 'stones'];
  for (const b of game.buildings) if (!b.done || ['field', 'pen', 'orchard', 'forge', 'ark'].includes(b.type)) list.push(`b${b.id}`);
  list.push('auto'); // families on their own, last on the board
  if (game.inArk) list = ['deck1', 'deck2', 'deck3']; // the three stories of the ark
  return list.map((p) => ({ id: p, name: placeName(game, p), note: placeNote(game, p),
    type: PLACES[p] ? p : (game.buildings.find((k) => `b${k.id}` === p) || {}).type,
    done: PLACES[p] ? true : !!(game.buildings.find((k) => `b${k.id}` === p) || {}).done }));
}

// Stop what a card is doing. Building and field work wait for someone else, with
// their progress kept; gathering and keeping the flock just stop.
function stopJob(game, id) {
  const job = jobOf(game, id);
  if (!job) return;
  if (['gather', 'keep', 'night', 'camp', 'arkcare'].includes(job.kind)) game.jobs = game.jobs.filter((j) => j !== job);
  else job.worker = null;
}

function moveWorker(game, id, place) {
  const w = worker(game, id);
  if (!w) return 'That person is not here.';
  const valid = placesList(game).some((p) => p.id === place);
  if (!valid) return 'That place is not there any more.';
  if (w.obj.place === place) return null;
  stopJob(game, id);
  const wasAuto = w.obj.place === 'auto';
  w.obj.place = place;
  if (place === 'auto') {
    // On their own: they feed themselves and go about their own work. Their tool goes back to the camp.
    for (const t of game.tools) if (t.holder === id) t.holder = null;
    w.obj.auto = true; w.obj.autoSince = yearAM(game);
    w.obj.eating = 0; w.obj.waitingMeal = false; w.obj.away = 0;
    journal(game, w, `${the(w.name)} went to live and work on their own.`);
    addLog(game, `🏡 ${the(w.name)} ${w.kind === 'team' ? 'are' : 'is'} on Auto now, living and working on their own.`);
  } else if (wasAuto) {
    w.obj.auto = false;
    journal(game, w, `${the(w.name)} came back to work with the family.`);
  }
  // (moving someone does not skip a meal they are waiting for)
  if (place === 'camp') w.obj.autoCamp = true;
  return null;
}

// Hand a tool to a card (or put it back at the camp with who = null).
// If the card already carries a tool, the two swap places.
const toolNeeded = (job) => ({ plow: 'digger', reap: 'sickle', shear: 'sickle', keep: 'staff', night: 'staff' }[job.kind] || (job.kind === 'gather' && job.type === 'T' ? 'axe' : null));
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
    if (need && (!has || family(has.kind) !== need)) stopJob(game, id);
  }
  return null;
}

// Start work from a card. opt = { work, crop?, tool?, job? }
function startWork(game, map, id, opt) {
  const w = worker(game, id);
  if (!w) return 'That person is not here.';
  if (w.rate <= 0) return `${w.name} is too young to work.`;
  if (w.obj.place === 'auto') return `${w.name} ${w.kind === 'team' ? 'are' : 'is'} on Auto. Move them to the camp first to give them work.`;
  const choice = workOptions(game, map, w).find((o) => o.work === opt.work &&
    (opt.crop ? o.crop === opt.crop : true) && (opt.tool ? o.tool === opt.tool : true) && (opt.job ? o.job === Number(opt.job) : true)
    && (opt.chore ? o.chore === opt.chore : true) && (opt.craft ? o.craft === opt.craft : true) && (opt.task ? o.task === opt.task : true));
  if (!choice) return 'That work cannot be done here.';
  if (!choice.ok) return choice.why || 'That work cannot be done now.';
  stopJob(game, id);
  const place = w.obj.place;
  const b = game.buildings.find((k) => `b${k.id}` === place);
  // a better tool works faster; a yoke of oxen plows twice as fast
  const tool = toolOf(game, id);
  const fast = tool && TOOLS[tool.kind].speed && ['wood', 'plow', 'reap', 'shear'].includes(opt.work)
    && family(tool.kind) === { wood: 'axe', plow: 'digger', reap: 'sickle', shear: 'sickle' }[opt.work] ? TOOLS[tool.kind].speed : 1;
  const oxen = opt.work === 'plow' && (game.flock.cattle || 0) >= 2 ? OXEN_PLOW : 1;
  const base = { id: game.nextId++, progress: 0, worker: id, speed: fast * oxen };
  if (opt.work === 'ark') {
    game.jobs.push({ ...base, kind: 'arkcare', task: opt.task, place, x: map.start.x, y: map.start.y, days: 1 });
    return null;
  }
  if (opt.work === 'resume') {
    const j = game.jobs.find((k) => k.id === Number(opt.job));
    j.worker = id;
    return null;
  }
  if (opt.work === 'make') {
    const t = TOOLS[opt.tool];
    for (const [k, v] of Object.entries(t.cost)) game.resources[k] -= v;
    game.jobs.push({ ...base, kind: 'make', tool: opt.tool, x: b && t.forge ? b.x : map.start.x, y: b && t.forge ? b.y : map.start.y, days: t.days, buildingId: t.forge && b ? b.id : undefined });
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
  if (opt.work === 'craft') {
    const c2 = CRAFTS[opt.craft];
    for (const [k, v] of Object.entries(c2.cost)) game.resources[k] -= v;
    game.jobs.push({ ...base, kind: 'craft', craft: opt.craft, x: map.start.x, y: map.start.y, days: c2.days });
    return null;
  }
  if (opt.work === 'ore') {
    const spot = nearestFeature(game, map, 'R') || map.start;
    game.jobs.push({ ...base, kind: 'ore', x: spot.x, y: spot.y, days: ORE_DIG.days, place: 'stones' });
    return null;
  }
  if (opt.work === 'smelt') {
    game.resources.ore -= SMELT.ore; game.resources.firewood -= SMELT.firewood;
    game.jobs.push({ ...base, kind: 'smelt', x: b.x, y: b.y, days: SMELT.days, buildingId: b.id });
    return null;
  }
  if (opt.work === 'chore') {
    game.jobs.push({ ...base, kind: 'chore', chore: opt.chore, x: map.start.x, y: map.start.y, days: choreDays(game, map, opt.chore) });
    return null;
  }
  if (opt.work === 'camp') {
    w.obj.autoCamp = true;
    game.jobs.push({ ...base, kind: 'camp', x: map.start.x, y: map.start.y, days: 1 });
    return null;
  }
  if (opt.work === 'keep' || opt.work === 'night') {
    const at = b || map.start;
    game.jobs.push({ ...base, kind: opt.work, x: at.x, y: at.y, days: 1, buildingId: b ? b.id : undefined });
    return null;
  }
  if (opt.work === 'mend') {
    for (const [k, v] of Object.entries(MEND_COST)) game.resources[k] -= v;
    game.jobs.push({ ...base, kind: 'mend', x: b.x, y: b.y, days: 1, buildingId: b.id });
    return null;
  }
  if (opt.work === 'tend' || opt.work === 'pick') {
    game.jobs.push({ ...base, kind: opt.work, x: b.x, y: b.y, days: 1, buildingId: b.id });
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
      label: m ? m.label : w.obj.line ? 'scripture' : 'reconstruction', role: m ? m.role : undefined,
      members: w.kind === 'team' ? w.obj.members.map((x) => ({ name: x.name, age: x.age })) : undefined,
      place: w.obj.place, placeName: placeName(game, w.obj.place),
      eating: (w.obj.eating || 0) > 0, away: Math.floor(w.obj.away || 0),
      waitingMeal: !!w.obj.waitingMeal,
      women: w.kind === 'team' ? w.obj.members.filter((x) => x.sex === 'f').length : undefined,
      tool: tool ? { id: tool.id, kind: tool.kind } : null,
      // v0.20: how fast they work now, and life on Auto
      speed: m ? speedOf(m) : (() => { const men = w.obj.members.filter((x) => x.sex !== 'f' && workRate(x) > 0); return men.length ? Math.min(...men.map(speedOf)) : 1; })(),
      auto: w.obj.place === 'auto', autoSince: w.obj.autoSince,
      journal: w.obj.place === 'auto' || w.kind === 'team' ? ((householdOf(game, w) || {}).journal || []).slice(0, 12) : undefined,
      job: job ? { id: job.id, kind: job.kind, progress: job.progress, crop: job.crop, tool: job.tool, type: job.type, chore: job.chore, part: job.part } : null,
      options: w.obj.place === 'auto' ? [] : workOptions(game, map, w),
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
  // ---- Phase 2: the generations of Adam (Genesis 5) ----
  // The year since creation (A.M.), counted from anyone whose birth year is known.
  am(game) { return yearAM(game); },
  enterArk(game, map) { enterArk(game, map); },
  // Deaths that Genesis 5 dates, up to the current year (quiet: the chapter card tells it).
  lineYears(game) { lineYears(game, true); },
  // Jump ahead to a year since creation.
  toYear(game, year) { const n = Math.max(0, year - yearAM(game)); storyApi.passYears(game, n); return n; },
  // A child born in Seth's line, into the player's own family (the one with person cards).
  bornLine(game, p) {
    const h = game.households.find((x) => x.biblical) || game.households[0];
    const m = { id: game.nextPerson++, age: Math.max(0, yearAM(game) - p.born), ...p };
    h.members.push(m);
    return m;
  },
  // A wife for a man of the line. If she comes from outside the family, she joins his household.
  marry(game, husband, p) {
    const hm = people(game).find((m) => m.name === husband && m.label === 'scripture');
    if (!hm) return null;
    const h = game.households.find((x) => x.members.includes(hm));
    const w = { id: game.nextPerson++, sex: 'f', age: Math.max(16, hm.age - 3), parent: true, wifeOf: hm.id, ...p };
    hm.parent = true;
    h.members.push(w);
    return w;
  },
  // Someone of the line dies (or, for Enoch, is taken). A widow stays in her household.
  dies(game, name, note, how = 'died') {
    for (const h of [...game.households]) {
      const m = h.members.find((x) => x.name === name && (x.label === 'scripture' || x.created));
      if (!m) continue;
      const out = (x) => {
        stopJob(game, `p${x.id}`);
        for (const t of game.tools) if (t.holder === `p${x.id}`) t.holder = null;
        h.members = h.members.filter((y) => y !== x);
      };
      out(m);
      game.remembered.push({ name: m.name, note, ref: m.ref, how });
      // His wife: Scripture rarely says when the wives died, so she is remembered with him.
      // (When God takes Enoch, Edna goes to live with her son.)
      const wife = h.members.find((x) => x.wifeOf === m.id);
      if (wife) {
        out(wife);
        const son = how === 'taken' && people(game).find((x) => x.father === m.id);
        const sonHome = son && game.households.find((x) => x.members.includes(son));
        if (sonHome) { sonHome.members.push(wife); wife.wifeOf = null; wife.withSon = son.id; addLog(game, `${wife.name} went to live with her son ${son.name}.`); }
        else game.remembered.push({ name: wife.name, note: wife.created ? '“The mother of all living” (Genesis 3:20). Scripture does not say when Eve died; the game remembers her with Adam.' : `${m.name}’s wife. Scripture does not say when she died; the game remembers her with ${m.name}.`, ref: wife.ref, how: 'died' });
      }
      // a widowed mother living with him is remembered with him too
      for (const mom of h.members.filter((x) => x.withSon === m.id)) {
        out(mom);
        game.remembered.push({ name: mom.name, note: `${m.name}’s mother. Scripture does not say when she died; the game remembers her with her son.`, ref: mom.ref, how: 'died' });
      }
      if (!h.members.length) dropHousehold(game, h);
      return m;
    }
    return null;
  },
  // The family with person cards becomes the given man's household: him, his wife and his children.
  // Everyone else in it moves out by couple into households of their own (House of Seth and so on).
  newGeneration(game, headName) {
    lineTies(game);
    const main = game.households.find((x) => x.biblical);
    const head = main && main.members.find((m) => m.name === headName);
    if (!head) return;
    const sonIds = new Set(main.members.filter((m) => m.father === head.id).map((m) => m.id));
    const keep = (m) => m === head || m.wifeOf === head.id || m.father === head.id || sonIds.has(m.wifeOf);
    const leaving = main.members.filter((m) => !keep(m));
    const groups = new Map();
    for (const m of leaving) {
      const key = m.sex === 'm' ? m.id : m.wifeOf && leaving.some((x) => x.id === m.wifeOf) ? m.wifeOf
        : m.withSon && leaving.some((x) => x.id === m.withSon) ? m.withSon
        : m.father && leaving.some((x) => x.id === m.father) ? m.father : m.id;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(m);
    }
    for (const [key, members] of groups) {
      const man = members.find((m) => m.id === key) || members[0];
      const home = freeShelter(game);
      const h = { id: Math.max(...game.households.map((x) => x.id)) + 1, name: `House of ${man.name}`, home: home ? home.id : 'camp', line: true,
        note: 'A household of Seth’s line, named in Genesis 5.', members };
      for (const m of members) {
        stopJob(game, `p${m.id}`);
        for (const t of game.tools) if (t.holder === `p${m.id}`) t.holder = game.tools.some((x) => x.holder === `h${h.id}`) ? null : `h${h.id}`;
      }
      game.households.push(h);
    }
    main.members = main.members.filter(keep);
    const wife = main.members.find((m) => m.wifeOf === head.id);
    main.name = wife ? `${head.name} and ${wife.name}` : head.name;
    if (groups.size) addLog(game, `${[...groups.values()].map((g) => `${g.find((m) => m.sex === 'm') ? 'House of ' + g.find((m) => m.sex === 'm').name : g[0].name}`).join(', ')} now live${groups.size === 1 ? 's' : ''} in a household of their own. ${head.name}’s family is the one you lead.`);
  },
  // After the Flood (Genesis 8:15–19): Noah's family and what was in the ark come out into a new land.
  newLand(game, map) {
    if (!game.inArk) enterArk(game, map); // older saves: through the Flood at once
    const saved = { sheep: 0, goats: 0, cattle: 0 };
    for (const h of Object.values(game.herds || {})) { saved.sheep += h.sheep || 0; saved.goats += h.goats || 0; saved.cattle += h.cattle || 0; }
    const main = game.households.find((h) => h.biblical);
    game.arkDone = { neglect: Math.round((game.ark && game.ark.neglect) || 0) };
    game.inArk = false; delete game.ark;
    main.home = 'camp';
    for (const m of main.members) { m.place = 'camp'; m.auto = false; m.eating = 0; m.waitingMeal = false; m.away = 0; }
    main.auto = false;
    game.buildings = []; game.jobs = []; game.troubles = [];
    for (const t of game.tools) if (t.holder && !main.members.some((m) => t.holder === `p${m.id}`)) t.holder = null;
    for (const t of game.tools) t.holder = null;
    // the animals that went into the ark come out with them; the wild ones go their own way (Genesis 8:17–19)
    game.herds = { camp: { sheep: saved.sheep || 0, goats: saved.goats || 0, cattle: saved.cattle || 0 } };
    if (!game.herds.camp.sheep && !game.herds.camp.goats) game.herds.camp.sheep = 2;
    game.graze = {}; game.watchAt = {};
    syncFlock(game);
    // they carried their stores in the ark (Genesis 6:21); wood and stone are found again in the new land
    const r = game.resources;
    r.wood = 20; r.stone = 0; r.pitch = 0; r.water = Math.min(r.water || 0, 10);
    r.barleySheaves = 0; r.wheatSheaves = 0;
    game.climate = 'rain'; // "seedtime and harvest, and cold and heat" (Genesis 8:22)
    for (const k of Object.keys(map)) delete map[k];
    Object.assign(map, generate(1 + Math.floor(Math.random() * 2147483646)));
    game.resetStamp = Date.now();
  },
  // Many years go by at once, so the story can follow the Bible's timeline.
  passYears(game, years) {
    if (years <= 0) return;
    game.day += years * story.YEAR_DAYS;
    for (const m of people(game)) m.age += years;
    if (years >= 40) for (const h of game.households) if (!h.biblical && !h.line) renewFamily(game, h, years);
    ensureHerds(game);
    for (const p of herdPlaceIds(game)) {
      const h = game.herds[p], total = herdCount(h), grown = Math.min(placeSpace(game, p), total * 2);
      if (total > 0 && grown > total) {
        const small = h.sheep + h.goats, room = grown - (h.cattle || 0) * CATTLE_SPACE;
        if (small > 0 && room > small) { const sheep = Math.round((h.sheep / small) * room); h.sheep = sheep; h.goats = room - sheep; }
      }
      game.graze[p] = 1;
    }
    syncFlock(game);
    for (const pen of finished(game, 'pen')) pen.repair = 1;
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

// Has the story reached this chapter (or gone past it)?
function storyAt(game, id) {
  const at = story.STAGES.findIndex((s) => s.id === (game.story && game.story.stage));
  const want = story.STAGES.findIndex((s) => s.id === id);
  return at >= 0 && want >= 0 && at >= want;
}

// The year since creation, from anyone in the line whose birth year is known (a game rule:
// years follow Genesis 5 in the KJV and WEB).
function yearAM(game) {
  for (const m of people(game)) if (m.born !== undefined) return m.born + m.age;
  const adam = people(game).find((m) => m.name === 'Adam');
  return adam ? adam.age : Math.floor(game.day / story.YEAR_DAYS);
}

function dropHousehold(game, h) {
  stopJob(game, `h${h.id}`);
  for (const t of game.tools) if (t.holder === `h${h.id}`) t.holder = null;
  game.households = game.households.filter((x) => x !== h);
}

// After a long jump, a made-up family (not named in Scripture) is led by its grandchildren.
function renewFamily(game, h, years) {
  const dadAge = 26 + Math.floor(Math.random() * 16);
  h.members = []; // names are picked one by one, so no two in the family share a name
  const dad = { id: game.nextPerson++, name: pickName(game, 'm'), sex: 'm', age: dadAge, parent: true };
  h.members.push(dad);
  const mom = { id: game.nextPerson++, name: pickName(game, 'f'), sex: 'f', age: dadAge - 2 - Math.floor(Math.random() * 4), parent: true };
  h.members.push(mom);
  for (let i = 0, n = 1 + Math.floor(Math.random() * 3); i < n; i++) {
    const sex = Math.random() < 0.5 ? 'm' : 'f';
    h.members.push({ id: game.nextPerson++, name: pickName(game, sex), sex, age: 2 + Math.floor(Math.random() * 14) });
  }
  addLog(game, `${years} years passed in the ${h.name}. ${dad.name} and ${mom.name}, of a later generation, lead the family now.`);
}

function storyTasks(game, map) {
  const stage = story.byId[game.story && game.story.stage];
  if (!stage) return null;
  const st = flockStatus(game, map);
  const f = (g, type) => finished(g, type).length;
  const list = stage.tasks.map((t) => ({
    label: t.label,
    done: !!t.check(game, f, st),
    have: t.have ? Math.floor(t.have(game, f, st)) : undefined,
    need: typeof t.need === 'function' ? t.need(game, f, st) : t.need,
  }));
  // Normal and Hard: the chapter also needs its Bible question, found in the Library.
  // Brothers asks a Jubilees question; with the Ethiopian Bible off it asks Genesis 5:4 instead.
  const gate = !Sources.eth(game.sources) && GATES_PLAIN[stage.id] ? GATES_PLAIN[stage.id] : GATES[stage.id];
  if (gate && DIFFICULTY[game.difficulty || 'normal'].gates) {
    const c = lib.CHALLENGES.find((x) => x.id === gate);
    list.push({ label: `Bible question: “${c.q}” (look in ${c.ref})`, done: !!(game.learning && game.learning.answered[gate]), challenge: gate });
  }
  return list;
}

// Moves the story on when the current chapter's tasks are all done.
function checkStory(game, map) {
  moveStory(game, map);
  upgradeStars(game);
  checkBadges(game, map);
}

function moveStory(game, map) {
  for (let guard = 0; guard < 3; guard++) {
    const stage = story.byId[game.story && game.story.stage];
    if (!stage || !stage.tasks.length) return;
    if (!storyTasks(game, map).every((t) => t.done)) return;
    if (stage.done) stage.done(game, storyApi);
    if (stage.after) game.story.cards.push(`after:${stage.id}`);
    awardStars(game, stage.id);
    const next = story.STAGES[stage.index + 1];
    game.story.stage = next ? next.id : null;
    if (next) {
      game.story.base = { ...game.stats, answered: Object.keys((game.learning && game.learning.answered) || {}).length };
      if (next.start) next.start(game, storyApi, map);
      game.story.cards.push(next.id);
      game.chapterLivesLost = 0;
      saveCheckpoint(game, map);
    }
    game.workers = adults(game);
  }
}

// ---------- stars, score and badges (v0.17) ----------
// Stars for a finished chapter (a game rule):
//   ★ finish the chapter
//   ★ no hard times in the chapter (no lifeline lost; on Easy, no hunger or lost flock either)
//   ★ every Bible question from that chapter answered in the Library (this one can be earned later)
const chapterQuestions = (id, game) => (game ? learning().visibleQs(game) : lib.CHALLENGES).filter((c) => c.unlock === id);
const allAnswered = (game, id) => chapterQuestions(id, game).every((c) => game.learning && game.learning.answered[c.id]);
const learning = () => require('./learning'); // loaded late: learning.js also loads story.js

function awardStars(game, id) {
  game.stars = game.stars || {};
  const why = { done: true, safe: id === 'inark' ? ((game.ark && game.ark.neglect) || 0) <= 15 : !(game.chapterLivesLost > 0), learned: allAnswered(game, id) };
  const n = 1 + (why.safe ? 1 : 0) + (why.learned ? 1 : 0);
  const old = game.stars[id];
  game.stars[id] = { n: Math.max(n, old ? old.n : 0), safe: why.safe || !!(old && old.safe), learned: why.learned || !!(old && old.learned) };
  game.story.cards.push(`stars:${id}`);
  addLog(game, `Chapter finished: ${'★'.repeat(game.stars[id].n)}${'☆'.repeat(3 - game.stars[id].n)}`);
  keepBest(game);
}

// The third star can come later, when the last of a chapter's Bible questions is answered.
function upgradeStars(game) {
  for (const [id, s] of Object.entries(game.stars || {})) {
    if (s.learned || !allAnswered(game, id)) continue;
    s.learned = true; s.n = Math.min(3, s.n + 1);
    addLog(game, `⭐ A star for ${story.byId[id].title}: all of its Bible questions are answered.`);
    keepBest(game);
  }
}

const SCORE_RATE = { easy: 0.75, normal: 1, hard: 1.5 };
function scoreOf(game) {
  const stars = Object.values(game.stars || {}).reduce((n, s) => n + s.n, 0);
  const people = (game.households || []).reduce((n, h) => n + (h.members ? h.members.length : 0), 0);
  const flock = game.flock ? (game.flock.sheep || 0) + (game.flock.goats || 0) + 2 * ((game.herds && Object.values(game.herds).reduce((n, h) => n + (h.cattle || 0), 0)) || 0) : 0;
  const buildings = (game.buildings || []).filter((b) => b.done).length;
  const badges = Object.keys(game.badges || {}).length;
  const knowledge = (game.learning && game.learning.points) || 0;
  const parts = { stars: stars * 100, people: people * 20, flock: flock * 2, buildings: buildings * 15, badges: badges * 25, knowledge };
  const rate = SCORE_RATE[game.difficulty || 'normal'];
  const total = Math.round(Object.values(parts).reduce((a, b) => a + b, 0) * rate);
  return { total, rate, parts, stars, maxStars: story.STAGES.filter((s) => s.tasks.length).length * 3 };
}

function keepBest(game) {
  game.best = game.best || {};
  const sc = scoreOf(game);
  if (!game.best.score || sc.total > game.best.score) game.best.score = sc.total;
  game.best.stars = game.best.stars || {};
  for (const [id, s] of Object.entries(game.stars || {})) game.best.stars[id] = Math.max(game.best.stars[id] || 0, s.n);
}

// Badges are kept for good, even when the game starts over.
const BADGES = [
  { id: 'home', icon: '🏠', title: 'A roof overhead', how: 'Build the first shelter.', test: (g) => finished(g, 'shelter').length >= 1 },
  { id: 'student', icon: '📜', title: 'Student of the Word', how: 'Answer 10 Bible questions in the Library.', test: (g) => Object.keys(g.learning.answered).length >= 10 },
  { id: 'scribe', icon: '📚', title: 'Scribe', how: 'Answer every Bible question in the Library.', test: (g) => learning().visibleQs(g).every((c) => g.learning.answered[c.id]) },
  { id: 'ethiopian', icon: '📖', title: 'Reader of Jubilees and Enoch', how: 'Answer a question from the Ethiopian Bible.', test: (g) => lib.CHALLENGES.some((c) => /Jubilees|Enoch/.test(c.ref) && g.learning.answered[c.id]) },
  { id: 'shepherd', icon: '🐑', title: 'Good shepherd', how: 'Grow the flock and herd to 20 animals.', test: (g) => g.flock.sheep + g.flock.goats >= 20 },
  { id: 'harvest', icon: '🌾', title: 'Harvest home', how: 'Reap 25 fields of grain.', test: (g) => g.stats.reaped >= 25 },
  { id: 'stranger', icon: '🧳', title: 'Kind to strangers', how: 'Feed a traveler who asks for help (Hebrews 13:2).', test: (g) => (g.helpedTravelers || 0) >= 1 },
  { id: 'music', icon: '🎵', title: 'Harp and pipe', how: 'Make a harp or a pipe (Genesis 4:21).', test: (g) => (g.resources.harps || 0) + (g.resources.pipes || 0) >= 1 },
  { id: 'smith', icon: '⚒', title: 'Bronze worker', how: 'Make a bronze tool (Genesis 4:22).', test: (g) => (g.tools || []).some((t) => /bronze|plowPoint/.test(t.kind)) },
  { id: 'star3', icon: '⭐', title: 'Three stars', how: 'Earn all 3 stars in a chapter.', test: (g) => Object.values(g.stars || {}).some((s) => s.n >= 3) },
  { id: 'allstars', icon: '🌟', title: 'Every star', how: 'Earn all 3 stars in every chapter.', test: (g) => story.STAGES.filter((s) => s.tasks.length).every((s) => g.stars && g.stars[s.id] && g.stars[s.id].n >= 3) },
  { id: 'steady', icon: '❤', title: 'Never went hungry', how: 'Finish Phase 1 on Normal or Hard without losing a lifeline.', test: (g) => g.difficulty !== 'easy' && !!(g.stars || {}).families && !g.livesLost && !g.restarts },
  { id: 'hard', icon: '🔥', title: 'Through the fire', how: 'Finish Phase 1 on Hard.', test: (g) => g.difficulty === 'hard' && !!(g.stars || {}).families },
  { id: 'hunter', icon: '🔎', title: 'Scripture hunter', how: 'Finish a weekly Scripture hunt.', test: (g) => (g.learning.huntsDone || 0) >= 1 },
  { id: 'hunter4', icon: '🏅', title: 'Faithful hunter', how: 'Finish 4 weekly Scripture hunts.', test: (g) => (g.learning.huntsDone || 0) >= 4 },
  { id: 'phase2', icon: '📜', title: 'The book of the generations', how: 'Reach Noah’s birth in Phase 2 (Genesis 5:29).', test: (g) => ['noah'].includes(g.story.stage) || !!(g.stars || {}).noah },
  { id: 'verses', icon: '💎', title: 'Verse collector', how: 'Collect 10 verses in Scripture hunts.', test: (g) => (g.learning.verses || []).length >= 10 },
];

function checkBadges(game) {
  if (!game.learning) game.learning = { points: 0, answered: {}, tries: {} };
  game.badges = game.badges || {};
  for (const b of BADGES) {
    if (game.badges[b.id]) continue;
    let ok = false;
    try { ok = !!b.test(game); } catch (e) { ok = false; }
    if (!ok) continue;
    game.badges[b.id] = { at: Date.now(), year: Math.floor(game.day / story.YEAR_DAYS) + 1 };
    game.story.cards.push(`badge:${b.id}`);
    addLog(game, `${b.icon} New badge: ${b.title}.`);
    keepBest(game);
  }
}

// The player has read the story card on top.
function storySeen(game) {
  game.story.cards.shift();
  return null;
}

// Genesis 4:3-4: Cain brings grain, Abel a lamb from the flock.
function offer(game, map, x, y) {
  const stage = game.story && story.byId[game.story.stage];
  if (!stage || !(stage.id === 'offerings' || stage.offering)) return 'Offerings are part of the story later on.';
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
  takeAnimals(game, 'sheep', 1);
  game.stats.offerings += 1;
  addLog(game, stage.id === 'offerings'
    ? 'Cain brought of the fruit of the ground, and Abel brought of the firstlings of his flock. (Genesis 4:3–4)'
    : 'The family gathered at the altar and called upon the name of the LORD, bringing grain and a lamb. (Genesis 4:26)');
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
    crafts: CRAFTS,
    skills: story.SKILLS.map((k) => ({ id: k.id, title: k.title, refs: k.refs, text: k.text, how: k.how })),
    musicBonus: MUSIC_BONUS,
    graze: { thin: GRAZE_THIN, bare: GRAZE_BARE },
    orchard: ORCHARD,
    mendCost: MEND_COST,
    difficulty: Object.fromEntries(Object.entries(DIFFICULTY).map(([k, v]) => [k, { ...v, lives: v.lives === Infinity ? null : v.lives }])),
    troubles: { ...TROUBLES, ...ARK_TROUBLES },
    arkTasks: ARK_TASKS,
    arkMilestones: ARK_MILESTONES,
    badges: BADGES.map(({ test, ...b }) => b),
    stages: story.STAGES.map((st) => ({ id: st.id, title: st.title, refs: st.refs, tasks: st.tasks.length, phase: st.phase || 1, offering: st.id === 'offerings' || !!st.offering })),
    scoreRate: SCORE_RATE,
    chapterQs: Object.fromEntries(story.STAGES.map((st) => [st.id, chapterQuestions(st.id).map((c) => ({ id: c.id, eth: learning().isEth(c) }))])),
    campCap: CAMP_CAP,
    mealDays: MEAL_DAYS,
    lossEvery: LOSS_EVERY,
  };
}

module.exports = { newGame, migrate, advance, setSpeed, build, gather, remove, fieldWork, shear, offer, storySeen, checkStory, storyTasks, flockStatus, rules, calendar,
  crewView, placesList, moveWorker, giveTool, startWork, stopWork, herdView, moveHerd, answerTrouble, saveCheckpoint, DIFFICULTY,
  scoreOf, checkBadges, keepBest, BADGES, storyApi, yearAM, speedOf, storyAt, arkAction, arkView, ARK_MILESTONES };
