// game.js - the settlement's rules: clock, seasons, buildings, gathering,
// crops (barley and wheat) and the flock (sheep and goats).
//
// Climate: before the Flood there is no rain; a mist goes up from the earth and
// waters the ground (Genesis 2:5-6). Rain and the rainy/dry seasons begin with
// the Flood (Phase 3). The rain rules are kept here, switched off by climate 'mist'.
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

const RESOURCE_NAMES = { wood: 'wood', stone: 'stone', barley: 'barley', wheat: 'wheat', milk: 'milk', wool: 'wool' };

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
    version: 2,
    climate: 'mist',         // no rain before the Flood
    day: 2 * DAYS_PER_MONTH, // start at sowing time
    speed: 1,
    lastTick: Date.now(),
    workers: START_WORKERS,
    resources: { wood: 20, stone: 10, barley: 6, wheat: 6, milk: 0, wool: 0 },
    flock: { sheep: 4, goats: 3 },
    shearedYear: 0,
    buildings: [],  // { id, type, x, y, done }
    jobs: [],       // { id, kind: 'build'|'gather', x, y, type, days, progress, buildingId? }
    nextId: 1,
    log: [{ day: 10, text: 'Year 1, Sowing: Your family has arrived. A mist goes up from the earth and waters the ground (Genesis 2:6).' }],
  };
}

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
  game.version = 2;
  return game;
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
    grain: (game.resources.barley || 0) + (game.resources.wheat || 0),
    grainCap: grainCap(game),
  };
}

function addGrain(game, crop, amount) {
  const room = Math.max(0, grainCap(game) - (game.resources.barley + game.resources.wheat));
  const kept = Math.min(room, amount);
  game.resources[crop] += kept;
  return { kept, lost: amount - kept };
}

// Things that happen when a new month begins.
function newMonth(game, map, c) {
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
      let lambs = Math.floor(game.flock.sheep / 2), kids = Math.floor(game.flock.goats / 2);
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
  const milkRate = (game.flock.goats * MILK.goats + game.flock.sheep * MILK.sheep) *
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
    if (game.climate === 'rain' && after.season !== before.season) {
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
          if (b.type === 'field') b.crop = { stage: 'unplowed' };
          addLog(game, `The ${BUILDINGS[b.type].name.toLowerCase()} is finished.`);
        }
      } else if (job.kind === 'plow' || job.kind === 'sow' || job.kind === 'reap') {
        finishFieldJob(game, job);
      } else if (job.kind === 'shear') {
        const wool = game.flock.sheep;
        game.resources.wool += wool;
        game.shearedYear = calendar(game.day, game.climate).year;
        addLog(game, `The sheep are sheared: +${wool} wool.`);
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
  if (job && job.kind !== 'build' && job.kind !== 'gather') {
    // stop field work or shearing; seed is returned if sowing hadn't finished
    if (job.kind === 'sow') game.resources[job.crop] += CROPS[job.crop].seed;
    game.jobs = game.jobs.filter((j) => j.id !== job.id);
    return null;
  }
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

function finishFieldJob(game, job) {
  const b = game.buildings.find((k) => k.id === job.buildingId);
  if (!b) return;
  if (job.kind === 'plow') {
    b.crop = { stage: 'plowed' };
    addLog(game, 'A field is plowed and ready for seed.');
  } else if (job.kind === 'sow') {
    b.crop = { stage: 'sown', type: job.crop, late: job.late };
    addLog(game, `A field is sown with ${job.crop}.`);
  } else if (job.kind === 'reap') {
    const crop = b.crop.type;
    const amount = Math.round(CROPS[crop].yield * job.ground * (b.crop.late ? 0.8 : 1));
    const { kept, lost } = addGrain(game, crop, amount);
    b.crop = { stage: 'unplowed' };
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
  };
}

module.exports = { newGame, migrate, advance, setSpeed, build, gather, remove, fieldWork, shear, flockStatus, rules, calendar };
