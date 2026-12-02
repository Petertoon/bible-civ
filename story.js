// story.js - the Genesis story chapters that open the game (Genesis 3-5).
//
// Each chapter has a story card (shown when it begins), tasks for the player,
// and what happens when the tasks are done. Scripture quotes are from the
// King James Version (public domain).
//
// Labels used on people and notes:
//   scripture       - named or described in the Bible
//   tradition       - from a book in the Ethiopian Bible but not the KJV/WEB (here, Jubilees)
//
// Timing: Genesis gives Adam's age at Seth's birth (130) and at his death (930).
// For the years between, the story follows the Book of Jubilees chapter 4
// (R.H. Charles translation): Cain 64-70, Abel 71-77, Awan 78-84, Abel's death 99,
// Seth 130, Azura 134-140 (years after creation).
//   reconstruction  - the game's own best guess where Scripture is silent

const YEAR_DAYS = 60;

// Jump ahead until Adam is the given age.
function toAdamAge(g, api, age) {
  const adam = api.person(g, 'Adam');
  const years = Math.max(0, age - (adam ? adam.age : age));
  api.passYears(g, years);
  return years;
}

const STAGES = [
  {
    id: 'eden',
    title: 'East of Eden',
    refs: 'Genesis 3:17–24',
    text: [
      '“Therefore the LORD God sent him forth from the garden of Eden, to till the ground from whence he was taken.” (Genesis 3:23)',
      'Adam and Eve begin a new life outside the garden. The ground must be worked “in the sweat of thy face” (Genesis 3:19). Build a home, gather wood, and plant the first field.',
    ],
    tasks: [
      { label: 'Build a family shelter', check: (g, f) => f(g, 'shelter') >= 1 },
      { label: 'Gather 10 wood', check: (g) => g.stats.wood >= 10, have: (g) => g.stats.wood, need: 10 },
      { label: 'Sow a field', check: (g) => g.stats.sown >= 1 },
    ],
  },
  {
    id: 'cain',
    title: 'The first son',
    refs: 'Genesis 4:1',
    text: [
      '“And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD.” (Genesis 4:1)',
      'Bring in your first harvest. Then the years pass: Genesis does not say when Cain was born, but the Book of Jubilees (in the Ethiopian Bible) puts it in years 64–70 after creation.',
    ],
    // shown instead when the player's Bible sources leave out the Ethiopian Bible (v0.18)
    textPlain: { 1: 'Bring in your first harvest. Then the years pass: Genesis does not say how many years went by before Cain was born.' },
    tasks: [
      { label: 'Reap your first harvest', check: (g) => g.stats.reaped >= 1 },
    ],
    done: (g, api) => {
      const years = toAdamAge(g, api, 64);
      if (years) api.log(g, `${years} years pass (timing from Jubilees 4:1).`);
      api.addPerson(g, { name: 'Cain', sex: 'm', age: 0, label: 'scripture', ref: 'Genesis 4:1', note: 'The first son of Adam and Eve.' });
      api.log(g, 'Cain, the first son, was born. Eve said, “I have gotten a man from the LORD.” (Genesis 4:1)');
    },
  },
  {
    id: 'abel',
    title: 'His brother Abel',
    refs: 'Genesis 4:2',
    text: [
      '“And she again bare his brother Abel.” (Genesis 4:2)',
      'Cain has been born. The family grows, and so must the farm and the flock. Bring in another year’s harvest, fill the storehouse, and build a fold for the sheep and goats.',
    ],
    tasks: [
      { label: 'Bring in a second harvest', check: (g) => g.stats.reaped >= 2, have: (g) => g.stats.reaped, need: 2 },
      { label: 'Store 20 grain', check: (g, f, st) => st.grain >= 20, have: (g, f, st) => st.grain, need: 20 },
      { label: 'Build a sheep and goat pen', check: (g, f) => f(g, 'pen') >= 1 },
      { label: 'Grow the flock to 6 animals', check: (g) => g.flock.sheep + g.flock.goats >= 6, have: (g) => g.flock.sheep + g.flock.goats, need: 6 },
    ],
    done: (g, api) => {
      const years = toAdamAge(g, api, 71);
      if (years) api.log(g, `${years} years pass (timing from Jubilees 4:1).`);
      api.addPerson(g, { name: 'Abel', sex: 'm', age: 0, label: 'scripture', ref: 'Genesis 4:2', note: 'The second son of Adam and Eve.' });
      api.log(g, 'Abel was born, a brother for Cain. (Genesis 4:2)');
    },
  },
  {
    id: 'brothers',
    title: 'A keeper of sheep and a tiller of the ground',
    refs: 'Genesis 4:2; 5:4',
    // When this chapter begins, years pass until Adam is 96 (Cain about 32, Abel about 25).
    start: (g, api) => {
      const years = toAdamAge(g, api, 96);
      const adam = api.person(g, 'Adam');
      api.addPerson(g, {
        name: 'Awan', sex: 'f', age: Math.max(0, (adam ? adam.age : 96) - 78), label: 'tradition', ref: 'Genesis 5:4; Jubilees 4:1',
        note: 'Genesis 5:4 says Adam “begat sons and daughters” but does not name them. The name Awan, and her birth in years 78–84, come from the Book of Jubilees (4:1). Jubilees is in the Ethiopian Bible but not in the KJV or WEB.',
      });
      const cain = api.person(g, 'Cain');
      const abel = api.person(g, 'Abel');
      if (cain) cain.role = 'Tiller of the ground';
      if (abel) abel.role = 'Keeper of sheep';
      // Abel gets a shepherd's staff and Cain a digging stick, to fit Genesis 4:2.
      if (api.newTool) { if (abel) api.newTool(g, 'staff', abel); if (cain) api.newTool(g, 'digger', cain); }
      api.log(g, `${years} years pass. Cain and Abel are grown, and a daughter, Awan, has joined the family.`);
    },
    text: [
      '“And Abel was a keeper of sheep, but Cain was a tiller of the ground.” (Genesis 4:2)',
      'Years have passed. Cain works the fields and Abel watches the flock. Adam and Eve also have a daughter: Scripture says Adam “begat sons and daughters” (Genesis 5:4), and the Book of Jubilees (in the Ethiopian Bible) names her Awan. Grow the farm, grow the flock, and build an altar.',
    ],
    textPlain: { 1: 'Years have passed. Cain works the fields and Abel watches the flock. Adam and Eve also have a daughter: Scripture says Adam “begat sons and daughters” (Genesis 5:4) but does not name them. The game calls her Awan, a name from an old tradition. Grow the farm, grow the flock, and build an altar.' },
    tasks: [
      { label: 'Have 3 fields', check: (g, f) => f(g, 'field') >= 3, have: (g, f) => f(g, 'field'), need: 3 },
      { label: 'Grow the flock to 12 animals', check: (g) => g.flock.sheep + g.flock.goats >= 12, have: (g) => g.flock.sheep + g.flock.goats, need: 12 },
      { label: 'Build an altar', check: (g, f) => f(g, 'altar') >= 1 },
    ],
  },
  {
    id: 'offerings',
    title: 'The offerings',
    refs: 'Genesis 4:3–16',
    text: [
      '“And in process of time it came to pass, that Cain brought of the fruit of the ground an offering unto the LORD. And Abel, he also brought of the firstlings of his flock and of the fat thereof.” (Genesis 4:3–4)',
      'Tap the altar and bring the offerings: grain from Cain and a lamb from Abel.',
    ],
    tasks: [
      { label: 'Bring the offerings at the altar (5 grain and 1 sheep)', check: (g) => g.stats.offerings >= 1 },
    ],
    done: (g, api) => {
      toAdamAge(g, api, 99); // Jubilees 4:2: the first year of the third jubilee
      api.removePerson(g, 'Abel', 'Abel was killed by his brother Cain. “The voice of thy brother’s blood crieth unto me from the ground.” (Genesis 4:8–10). “By faith Abel offered unto God a more excellent sacrifice than Cain” (Hebrews 11:4).');
      api.removePerson(g, 'Cain', 'Cain “went out from the presence of the LORD, and dwelt in the land of Nod, on the east of Eden.” (Genesis 4:16)');
      api.log(g, 'Abel is gone, and Cain has gone away to the land of Nod. (Genesis 4:8–16; the year 99 is from Jubilees 4:2)');
    },
    // A second story card shown after the offerings, in Scripture's own words.
    after: {
      title: 'Cain and Abel',
      refs: 'Genesis 4:4–16',
      text: [
        '“And the LORD had respect unto Abel and to his offering: but unto Cain and to his offering he had not respect. And Cain was very wroth.” (Genesis 4:4–5)',
        'The LORD warned Cain: “If thou doest well, shalt thou not be accepted? and if thou doest not well, sin lieth at the door.” (Genesis 4:7)',
        '“And it came to pass, when they were in the field, that Cain rose up against Abel his brother, and slew him.” (Genesis 4:8)',
        'When the LORD asked where Abel was, Cain answered, “Am I my brother’s keeper?” (Genesis 4:9). Cain was sent away to wander, yet the LORD set a mark upon him so that no one would kill him (Genesis 4:15). He went to live in the land of Nod, on the east of Eden (Genesis 4:16).',
        'Adam and Eve have lost both of their sons.',
      ],
    },
  },
  {
    id: 'seth',
    title: 'Another seed',
    refs: 'Genesis 4:25; 5:3',
    start: (g, api) => {
      const adam = api.person(g, 'Adam');
      const years = Math.max(0, 130 - (adam ? adam.age : 0));
      api.passYears(g, years);
      api.addPerson(g, { name: 'Seth', sex: 'm', age: 0, label: 'scripture', ref: 'Genesis 4:25; 5:3', note: 'Born when Adam was 130 years old.' });
      api.log(g, `${years} years pass. When Adam was 130 years old, Seth was born. (Genesis 5:3)`);
    },
    text: [
      '“And Adam knew his wife again; and she bare a son, and called his name Seth: For God, said she, hath appointed me another seed instead of Abel, whom Cain slew.” (Genesis 4:25)',
      '“And Adam lived an hundred and thirty years, and begat a son in his own likeness, after his image; and called his name Seth.” (Genesis 5:3)',
      'Many years have passed. Get ready for the families that will come: build another home.',
    ],
    tasks: [
      { label: 'Have 2 family shelters', check: (g, f) => f(g, 'shelter') >= 2, have: (g, f) => f(g, 'shelter'), need: 2 },
    ],
    done: (g, api) => {
      toAdamAge(g, api, 134);
      api.addPerson(g, {
        name: 'Azura', sex: 'f', age: 0, label: 'tradition', ref: 'Genesis 5:4; Jubilees 4:8',
        note: 'Genesis 5:4 says Adam “begat sons and daughters” but does not name them. The name Azura, and her birth in years 134–140, come from the Book of Jubilees (4:8). Jubilees is in the Ethiopian Bible but not in the KJV or WEB.',
      });
      api.log(g, 'A daughter, Azura, was born to Adam and Eve.');
    },
  },
  {
    id: 'families',
    title: 'Sons and daughters',
    refs: 'Genesis 5:4',
    start: (g, api) => api.addTavor(g),
    text: [
      '“And the days of Adam after he had begotten Seth were eight hundred years: and he begat sons and daughters.” (Genesis 5:4)',
      'The family of Adam is growing. Scripture does not name most of these sons and daughters, so the game gives their families its own names. The House of Tavor, a family of Adam’s descendants, has moved into the new shelter.',
      'From here, keep your people fed and housed. Grown children marry and start their own households when an empty shelter is waiting.',
    ],
    tasks: [],
  },
];

// Skills from Cain's family line (Genesis 4:20–22). Genesis gives no years for them; they
// unlock as your settlement grows (see game.js checkSkills), each with its own card.
const SKILLS = [
  {
    id: 'jabal', title: 'Tents and cattle', refs: 'Genesis 4:20',
    how: 'Grow the flock to 12 animals',
    text: [
      '“And Adah bare Jabal: he was the father of such as dwell in tents, and of such as have cattle.” (Genesis 4:20)',
      'Jabal was born in Cain’s family line, generations after Adam, and Genesis gives no year. The game brings his skills to your family now so you can use them.',
      'Two cattle have joined your herd at the camp. Cattle give milk, and a yoke of two oxen plows twice as fast. Goat-hair tents are now a home for a new family: build one from wool, leather and wood.',
    ],
  },
  {
    id: 'jubal', title: 'The harp and the pipe', refs: 'Genesis 4:21',
    how: 'A year after tents and cattle, with two households',
    text: [
      '“And his brother’s name was Jubal: he was the father of all such as handle the harp and organ.” (Genesis 4:21) The “organ” here is a pipe or flute.',
      'Make a harp and a pipe at the camp. Music lifts everyone’s spirits: each kind of instrument makes all work go a little faster.',
    ],
  },
  {
    id: 'tubalcain', title: 'Bronze and iron', refs: 'Genesis 4:22; 1 Enoch 8:1',
    how: 'A year after the harp and pipe, with a storehouse',
    text: [
      '“And Zillah, she also bare Tubal-cain, an instructer of every artificer in brass and iron.” (Genesis 4:22) The KJV’s “brass” means bronze.',
      'The First Book of Enoch, in the Ethiopian Bible, tells it another way: a fallen angel, Azazel, “made known to them the metals of the earth and the art of working them,” along with weapons (1 Enoch 8:1). The game uses metal only for tools.',
      'Build a forge, dig copper ore at the stony ground, smelt it into bronze with firewood, and make bronze tools. They work half again as fast as stone and wood.',
    ],
  },
];

const byId = Object.fromEntries(STAGES.map((s, i) => [s.id, { ...s, index: i }]));

// What the page needs: titles, text and task labels (no rule code).
function publicStages() {
  return STAGES.map((s) => ({
    id: s.id, title: s.title, refs: s.refs, text: s.text, textPlain: s.textPlain || null,
    tasks: s.tasks.map((t) => ({ label: t.label })),
    after: s.after || null,
  }));
}

module.exports = { STAGES, byId, publicStages, YEAR_DAYS, SKILLS };
