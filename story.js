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

// Genesis 5: when each man of Seth's line died (years since creation, KJV/WEB).
// Enoch did not die: God took him (Genesis 5:24).
const LINE_YEARS = {
  Adam: { year: 930, ref: 'Genesis 5:5', note: 'Formed from the dust of the ground. “And all the days that Adam lived were nine hundred and thirty years: and he died” (Genesis 5:5). The Book of Jubilees says all his sons buried him in the land of his creation (Jubilees 4:29).' },
  Enoch: { year: 987, ref: 'Genesis 5:24', taken: true, note: '“And Enoch walked with God: and he was not; for God took him” (Genesis 5:24). He did not die: “By faith Enoch was translated that he should not see death” (Hebrews 11:5).' },
  Seth: { year: 1042, ref: 'Genesis 5:8', note: '“And all the days of Seth were nine hundred and twelve years: and he died” (Genesis 5:8).' },
  Enosh: { year: 1140, ref: 'Genesis 5:11', note: '“And all the days of Enos were nine hundred and five years: and he died” (Genesis 5:11).' },
  Kenan: { year: 1235, ref: 'Genesis 5:14', note: '“And all the days of Cainan were nine hundred and ten years: and he died” (Genesis 5:14).' },
  Mahalalel: { year: 1290, ref: 'Genesis 5:17', note: '“And all the days of Mahalaleel were eight hundred ninety and five years: and he died” (Genesis 5:17).' },
  Jared: { year: 1422, ref: 'Genesis 5:20', note: '“And all the days of Jared were nine hundred sixty and two years: and he died” (Genesis 5:20).' },
  Lamech: { year: 1651, ref: 'Genesis 5:31', note: '“And all the days of Lamech were seven hundred seventy and seven years: and he died” (Genesis 5:31).' },
  Noah: { year: 2006, ref: 'Genesis 9:29', note: '“And all the days of Noah were nine hundred and fifty years: and he died” (Genesis 9:29).' },
  Methuselah: { year: 1656, ref: 'Genesis 5:27', note: '“And all the days of Methuselah were nine hundred sixty and nine years: and he died” (Genesis 5:27). He lived longer than anyone in the Bible.' },
};

// Phase 2 helpers
const since = (g, k) => (g.stats[k] || 0) - ((g.story.base || {})[k] || 0);       // counted from the chapter's start
const answeredSince = (g) => Object.keys((g.learning && g.learning.answered) || {}).length - ((g.story.base || {}).answered || 0);
const homeCount = (g, f) => f(g, 'shelter') + f(g, 'tent');
// the ark (part C)
const arkPlace = (g) => { const a = g.buildings.find((b) => b.type === 'ark' && b.done); return a ? `b${a.id}` : null; };
const arkHerd = (g) => { const p = arkPlace(g), h = p && g.herds && g.herds[p]; return h ? (h.sheep || 0) + (h.goats || 0) : 0; };
const familySize = (g) => { const h = g.households.find((x) => x.biblical); return h ? h.members.length : 8; };
const inArk = (g) => { const p = arkPlace(g), h = g.households.find((x) => x.biblical); return p && h ? h.members.filter((m) => m.place === p).length : 0; };
const everyHome = { label: 'Every family has a home', check: (g, f) => homeCount(g, f) >= g.households.length, have: (g, f) => homeCount(g, f), need: (g) => g.households.length };
// a wife named only in the Book of Jubilees
const wifeNote = (who, verse, extra = '') => `${who}’s wife. Genesis says he “begat sons and daughters” but does not name his wife. The Book of Jubilees (${verse}), in the Ethiopian Bible, gives her name${extra}.`;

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
    tasks: [
      { label: 'Have 3 households', check: (g) => g.households.length >= 3, have: (g) => g.households.length, need: 3 },
      { label: 'Learn tents and cattle (Genesis 4:20)', check: (g) => !!(g.skills || {}).jabal },
    ],
    after: {
      title: 'The end of Phase 1',
      refs: 'Genesis 5:1',
      text: [
        'You have finished Phase 1: The First Settlement.',
        '“This is the book of the generations of Adam.” (Genesis 5:1)',
        'Phase 2 follows Seth’s line through the generations that Genesis 5 counts, one family after another, toward Noah. Many years pass between chapters, and older families move into households of their own.',
      ],
    },
  },

  // ---------------- Phase 2: the generations of Adam (Genesis 5) ----------------
  // Years follow Genesis 5 in the KJV and WEB. The Book of Jubilees gives some different
  // years; the Library timeline shows both. Wives' names come from Jubilees 4.
  {
    id: 'enosh',
    phase: 2,
    offering: true, // the altar's offering button is open in this chapter
    title: 'Calling on the name of the LORD',
    refs: 'Genesis 4:26; 5:6',
    start: (g, api) => {
      const seth = api.person(g, 'Seth'), azura = api.person(g, 'Azura');
      if (seth && azura) { azura.wifeOf = seth.id; azura.parent = true; seth.parent = true; }
      if (api.person(g, 'Awan')) api.removePerson(g, 'Awan', 'Adam’s daughter. The Book of Jubilees says she became Cain’s wife and bore him Enoch, in the land of Nod (Jubilees 4:9).');
      const n = api.toYear(g, 235);
      api.bornLine(g, { name: 'Enosh', sex: 'm', born: 235, father: seth && seth.id, label: 'scripture', ref: 'Genesis 4:26; 5:6', note: 'Seth’s son, born when Seth was 105 (Genesis 5:6). The KJV spells his name Enos.' });
      api.log(g, `${n} years pass. When Seth was 105 years old, his son Enosh was born. (Genesis 5:6)`);
      api.newGeneration(g, 'Seth');
    },
    text: [
      '“And to Seth, to him also there was born a son; and he called his name Enos: then began men to call upon the name of the LORD.” (Genesis 4:26)',
      'More than a hundred years have passed. Adam and Eve now keep a household of their own, and you lead Seth’s family. Every family needs a home.',
      'The Book of Jubilees, in the Ethiopian Bible, says Seth married his sister Azura, and that Enosh “began to call on the name of the Lord on the earth” (Jubilees 4:11–12).',
    ],
    tasks: [
      everyHome,
      { label: 'Call on the name of the LORD: bring an offering at the altar', check: (g) => since(g, 'offerings') >= 1 },
      { label: 'Have 4 fields', check: (g, f) => f(g, 'field') >= 4, have: (g, f) => f(g, 'field'), need: 4 },
    ],
  },
  {
    id: 'generations',
    phase: 2,
    title: 'The generations of Adam',
    refs: 'Genesis 5:9–17',
    start: (g, api) => {
      const n = api.toYear(g, 460);
      api.marry(g, 'Enosh', { name: 'Noam', label: 'tradition', ref: 'Jubilees 4:13', note: wifeNote('Enosh', 'Jubilees 4:13', ', Noam, and says she was his sister') });
      const kenan = api.bornLine(g, { name: 'Kenan', sex: 'm', born: 325, father: api.person(g, 'Enosh').id, label: 'scripture', ref: 'Genesis 5:9', note: 'Enosh’s son, born when Enosh was 90 (Genesis 5:9). The KJV spells his name Cainan.' });
      api.marry(g, 'Kenan', { name: 'Mualeleth', label: 'tradition', ref: 'Jubilees 4:14', note: wifeNote('Kenan', 'Jubilees 4:14', ', Mualeleth, and says she was his sister') });
      const mah = api.bornLine(g, { name: 'Mahalalel', sex: 'm', born: 395, father: kenan.id, label: 'scripture', ref: 'Genesis 5:12', note: 'Kenan’s son, born when Kenan was 70 (Genesis 5:12). The KJV spells his name Mahalaleel.' });
      api.marry(g, 'Mahalalel', { name: 'Dinah', label: 'tradition', ref: 'Jubilees 4:15', note: wifeNote('Mahalalel', 'Jubilees 4:15', ', Dinah, the daughter of Barakiel') });
      api.bornLine(g, { name: 'Jared', sex: 'm', born: 460, father: mah.id, label: 'scripture', ref: 'Genesis 5:15', note: 'Mahalalel’s son, born when Mahalalel was 65 (Genesis 5:15).' });
      api.log(g, `${n} years pass. Kenan, Mahalalel and Jared are born, one generation after another. (Genesis 5:9–15)`);
      api.newGeneration(g, 'Mahalalel');
    },
    text: [
      '“And Enos lived ninety years, and begat Cainan… And Cainan lived seventy years and begat Mahalaleel… And Mahalaleel lived sixty and five years, and begat Jared.” (Genesis 5:9, 12, 15)',
      'More than two hundred years have passed, and three generations were born. Each older family keeps a household, and you lead Mahalalel’s.',
      'People lived very long lives in these generations: Adam is still living, and he is now 460 years old (Genesis 5:5).',
    ],
    tasks: [
      everyHome,
      { label: 'Grow the flock and herd to 20 animals', check: (g) => g.flock.sheep + g.flock.goats + (g.flock.cattle || 0) >= 20, have: (g) => g.flock.sheep + g.flock.goats + (g.flock.cattle || 0), need: 20 },
      { label: 'Store 40 grain', check: (g, f, st) => st.grain >= 40, have: (g, f, st) => st.grain, need: 40 },
    ],
  },
  {
    id: 'enoch',
    phase: 2,
    title: 'Enoch walked with God',
    refs: 'Genesis 5:18–22',
    start: (g, api) => {
      const n = api.toYear(g, 687);
      api.marry(g, 'Jared', { name: 'Baraka', label: 'tradition', ref: 'Jubilees 4:16', note: wifeNote('Jared', 'Jubilees 4:16', ', Baraka, the daughter of Rasujal') });
      const enoch = api.bornLine(g, { name: 'Enoch', sex: 'm', born: 622, father: api.person(g, 'Jared').id, label: 'scripture', ref: 'Genesis 5:18', note: 'Jared’s son, born when Jared was 162 (Genesis 5:18). The seventh from Adam (Jude 14).' });
      api.marry(g, 'Enoch', { name: 'Edna', label: 'tradition', ref: 'Jubilees 4:20', note: wifeNote('Enoch', 'Jubilees 4:20', ', Edna, the daughter of Danel') });
      api.bornLine(g, { name: 'Methuselah', sex: 'm', born: 687, father: enoch.id, label: 'scripture', ref: 'Genesis 5:21', note: 'Enoch’s son, born when Enoch was 65 (Genesis 5:21).' });
      api.log(g, `${n} years pass. Enoch is born to Jared, and Methuselah to Enoch. (Genesis 5:18–21)`);
      api.newGeneration(g, 'Enoch');
    },
    text: [
      '“And Enoch lived sixty and five years, and begat Methuselah: And Enoch walked with God after he begat Methuselah three hundred years, and begat sons and daughters.” (Genesis 5:21–22)',
      'Enoch is “the seventh from Adam” (Jude 14). You lead his family now. Learn from the Scriptures as he did.',
      'The Book of Jubilees says Enoch was the first who “learnt writing and knowledge and wisdom,” and wrote down the signs of heaven so that people might know the seasons of the years (Jubilees 4:17). The First Book of Enoch, also in the Ethiopian Bible, is named for him.',
    ],
    tasks: [
      everyHome,
      { label: 'Learn from the Scriptures: answer 3 Bible questions in the Library', check: (g) => answeredSince(g) >= 3, have: (g) => Math.max(0, answeredSince(g)), need: 3 },
      { label: 'Reap 4 harvests in this chapter', check: (g) => since(g, 'reaped') >= 4, have: (g) => since(g, 'reaped'), need: 4 },
    ],
  },
  {
    id: 'adam',
    phase: 2,
    offering: true,
    title: 'All the days of Adam',
    refs: 'Genesis 5:5',
    start: (g, api) => {
      const n = api.toYear(g, 930);
      api.marry(g, 'Methuselah', { name: 'Edna', label: 'tradition', ref: 'Jubilees 4:27', note: wifeNote('Methuselah', 'Jubilees 4:27', ', Edna, the daughter of Azrial (not the same Edna who was Enoch’s wife)') });
      api.bornLine(g, { name: 'Lamech', sex: 'm', born: 874, father: api.person(g, 'Methuselah').id, label: 'scripture', ref: 'Genesis 5:25', note: 'Methuselah’s son, born when Methuselah was 187 (Genesis 5:25). Not the Lamech of Cain’s line (Genesis 4:18).' });
      api.log(g, `${n} years pass. Lamech is born to Methuselah. (Genesis 5:25)`);
      api.lineYears(g); // Adam dies at 930, and Eve is remembered with him
      api.newGeneration(g, 'Methuselah');
    },
    text: [
      '“And all the days that Adam lived were nine hundred and thirty years: and he died.” (Genesis 5:5)',
      'Adam has died, as God had said: “for dust thou art, and unto dust shalt thou return” (Genesis 3:19). Scripture does not say when Eve died; the game remembers them together.',
      'The Book of Jubilees says all of Adam’s sons buried him in the land of his creation, and that he was the first to be buried in the earth (Jubilees 4:29).',
      'Set up a memorial stone to remember him. You lead Methuselah’s family now.',
    ],
    tasks: [
      { label: 'Set up a memorial stone', check: (g, f) => f(g, 'pillar') >= 1 },
      everyHome,
      { label: 'Bring an offering at the altar', check: (g) => since(g, 'offerings') >= 1 },
    ],
    done: (g, api) => {
      const n = api.toYear(g, 987);
      api.lineYears(g); // God takes Enoch
      api.log(g, `${n} years pass. Enoch walked with God, and he was not; for God took him. (Genesis 5:24)`);
    },
    after: {
      title: 'God took Enoch',
      refs: 'Genesis 5:23–24; Hebrews 11:5',
      text: [
        '“And all the days of Enoch were three hundred sixty and five years: And Enoch walked with God: and he was not; for God took him.” (Genesis 5:23–24)',
        '“By faith Enoch was translated that he should not see death; and was not found, because God had translated him: for before his translation he had this testimony, that he pleased God.” (Hebrews 11:5)',
        'The Book of Jubilees says Enoch was taken into the Garden of Eden, where he writes down the deeds of the generations (Jubilees 4:23).',
      ],
    },
  },
  {
    id: 'noah',
    phase: 2,
    title: 'Comfort for our toil',
    refs: 'Genesis 5:28–29',
    start: (g, api) => {
      const n = api.toYear(g, 1056);
      api.lineYears(g); // Seth died in 1042
      api.marry(g, 'Lamech', { name: 'Betenos', label: 'tradition', ref: 'Jubilees 4:28', note: wifeNote('Lamech', 'Jubilees 4:28', ', Betenos, the daughter of Barakiil') });
      api.bornLine(g, { name: 'Noah', sex: 'm', born: 1056, father: api.person(g, 'Lamech').id, label: 'scripture', ref: 'Genesis 5:28–29', note: 'Lamech’s son, born when Lamech was 182 (Genesis 5:28). “This same shall comfort us” (Genesis 5:29).' });
      api.log(g, `${n} years pass. Seth has died, 912 years old (Genesis 5:8). Noah is born to Lamech. (Genesis 5:28–29)`);
      api.newGeneration(g, 'Lamech');
    },
    text: [
      '“And Lamech lived an hundred eighty and two years, and begat a son: And he called his name Noah, saying, This same shall comfort us concerning our work and toil of our hands, because of the ground which the LORD hath cursed.” (Genesis 5:28–29)',
      'Seth has died, 912 years old (Genesis 5:8). You lead Lamech’s family now. This Lamech is of Seth’s line, not the Lamech of Cain’s line in Genesis 4.',
      'The ground is still under the curse, and work is hard. Bring in big harvests to feed every family.',
    ],
    tasks: [
      everyHome,
      { label: 'Reap 6 harvests in this chapter', check: (g) => since(g, 'reaped') >= 6, have: (g) => since(g, 'reaped'), need: 6 },
      { label: 'Store 60 grain', check: (g, f, st) => st.grain >= 60, have: (g, f, st) => st.grain, need: 60 },
    ],
    after: {
      title: 'Noah grows up',
      refs: 'Genesis 5:30–32',
      text: [
        '“And Noah was five hundred years old: and Noah begat Shem, Ham, and Japheth.” (Genesis 5:32)',
        'Noah grows up in a world that is turning away from God.',
      ],
    },
  },

  // ---------------- Phase 2, part B: the ark (Genesis 6) ----------------
  {
    id: 'wickedness',
    phase: 2,
    offering: true,
    title: 'The earth filled with violence',
    refs: 'Genesis 6:1–12',
    start: (g, api) => {
      const n = api.toYear(g, 1536);
      api.lineYears(g); // Enosh, Kenan, Mahalalel and Jared die in these years
      api.marry(g, 'Noah', { name: 'Emzara', label: 'tradition', ref: 'Jubilees 4:33', note: 'Noah’s wife. Genesis does not name her (Genesis 7:7). The Book of Jubilees (4:33), in the Ethiopian Bible, gives her name, Emzara, the daughter of Rake’el.' });
      api.log(g, `${n} years pass. Enosh, Kenan, Mahalalel and Jared have died. Noah is 480 years old.`);
      api.newGeneration(g, 'Noah');
    },
    text: [
      '“And GOD saw that the wickedness of man was great in the earth, and that every imagination of the thoughts of his heart was only evil continually.” (Genesis 6:5)',
      '“The earth also was corrupt before God, and the earth was filled with violence… But Noah found grace in the eyes of the LORD.” (Genesis 6:11, 8)',
      'God said, “My spirit shall not always strive with man… yet his days shall be an hundred and twenty years” (Genesis 6:3). Men of violence now steal by night: keep a night watch. You lead Noah’s family.',
      'The Book of Jubilees and the First Book of Enoch, in the Ethiopian Bible, tell that angels called the Watchers left heaven and took wives from among people, and that their children, the giants, filled the earth with violence (Jubilees 5:1–2; 1 Enoch 6–7). God later bound the Watchers until the day of judgment (Jubilees 5:6; 1 Enoch 10).',
    ],
    tasks: [
      { label: 'Keep a night watch (a shepherd with a staff, by night)', check: (g) => g.jobs.some((j) => j.kind === 'night' && j.worker) },
      { label: 'Noah walked with God: bring an offering at the altar', check: (g) => since(g, 'offerings') >= 1 },
      everyHome,
    ],
  },
  {
    id: 'arkcommand',
    phase: 2,
    title: 'Make thee an ark',
    refs: 'Genesis 6:13–22',
    start: (g, api) => {
      const n = api.toYear(g, 1556);
      api.lineYears(g);
      const noah = api.person(g, 'Noah');
      for (const name of ['Shem', 'Ham', 'Japheth']) api.bornLine(g, { name, sex: 'm', born: 1556, father: noah.id, label: 'scripture', ref: 'Genesis 5:32', note: `Noah’s son. “And Noah was five hundred years old: and Noah begat Shem, Ham, and Japheth” (Genesis 5:32).` });
      api.log(g, `${n} years pass. Noah is 500 years old, and Shem, Ham and Japheth are born. (Genesis 5:32)`);
    },
    text: [
      '“And God said unto Noah, The end of all flesh is come before me; for the earth is filled with violence through them… Make thee an ark of gopher wood; rooms shalt thou make in the ark, and shalt pitch it within and without with pitch.” (Genesis 6:13–14)',
      '“The length of the ark shall be three hundred cubits, the breadth of it fifty cubits, and the height of it thirty cubits.” (Genesis 6:15) That is about 450 feet long, 75 wide and 45 high.',
      'Noah is 500 years old, and his sons Shem, Ham and Japheth are born (Genesis 5:32). Begin gathering gopher wood, and boil pitch at the camp.',
      'The First Book of Enoch says the angel Uriel was sent to the son of Lamech to tell him to hide himself, for a flood was coming upon the whole earth (1 Enoch 10:1–2).',
    ],
    tasks: [
      { label: 'Gather gopher wood: store 80 wood', check: (g) => g.resources.wood >= 80, have: (g) => g.resources.wood, need: 80 },
      { label: 'Boil 24 pitch at the camp', check: (g) => (g.resources.pitch || 0) >= 24, have: (g) => g.resources.pitch || 0, need: 24 },
      { label: 'Keep a night watch', check: (g) => g.jobs.some((j) => j.kind === 'night' && j.worker) },
    ],
  },
  {
    id: 'ark',
    phase: 2,
    title: 'Building the ark',
    refs: 'Genesis 6:14–22',
    start: (g, api) => {
      const n = api.toYear(g, 1600);
      api.lineYears(g);
      api.marry(g, 'Shem', { name: 'Sedeqetelebab', label: 'tradition', ref: 'Jubilees 7:16', note: 'Shem’s wife. Genesis does not name the wives of Noah’s sons (Genesis 7:13). The Book of Jubilees (7:16), in the Ethiopian Bible, names her Sedeqetelebab.' });
      api.marry(g, 'Ham', { name: 'Ne’elatama’uk', label: 'tradition', ref: 'Jubilees 7:14', note: 'Ham’s wife. Genesis does not name the wives of Noah’s sons (Genesis 7:13). The Book of Jubilees (7:14), in the Ethiopian Bible, names her Ne’elatama’uk.' });
      api.marry(g, 'Japheth', { name: 'Adataneses', label: 'tradition', ref: 'Jubilees 7:15', note: 'Japheth’s wife. Genesis does not name the wives of Noah’s sons (Genesis 7:13). The Book of Jubilees (7:15), in the Ethiopian Bible, names her Adataneses.' });
      api.log(g, `${n} years pass. Shem, Ham and Japheth have married. (Genesis 6:18)`);
    },
    text: [
      '“A window shalt thou make to the ark… and the door of the ark shalt thou set in the side thereof; with lower, second, and third stories shalt thou make it.” (Genesis 6:16)',
      '“And take thou unto thee of all food that is eaten, and thou shalt gather it to thee; and it shall be for food for thee, and for them.” (Genesis 6:21)',
      'Shem, Ham and Japheth are grown and married. Place the ark (Build → Ark), then put Noah and his sons to work: each can take a part, the keel and frame, the three stories, the door and window, and the pitch.',
      '“Thus did Noah; according to all that God commanded him, so did he.” (Genesis 6:22)',
    ],
    tasks: [
      { label: 'Build the ark (Genesis 6:14–16)', check: (g, f) => f(g, 'ark') >= 1 },
      { label: 'Gather food for the ark: store 100 grain', check: (g, f, st) => st.grain >= 100, have: (g, f, st) => st.grain, need: 100 },
      { label: 'Store 30 fruit and 20 curds', check: (g) => (g.resources.fruit || 0) >= 30 && (g.resources.curds || 0) >= 20 },
    ],
    after: {
      title: 'The ark is finished',
      refs: 'Genesis 6:22; Hebrews 11:7',
      text: [
        '“By faith Noah, being warned of God of things not seen as yet, moved with fear, prepared an ark to the saving of his house.” (Hebrews 11:7)',
      ],
    },
  },

  // ---------------- Phase 2, part C: the Flood (Genesis 7–9) ----------------
  {
    id: 'animals',
    phase: 2,
    title: 'Come thou and all thy house',
    refs: 'Genesis 7:1–10',
    start: (g, api) => {
      const n = api.toYear(g, 1656);
      api.lineYears(g); // Lamech (1651) and Methuselah (1656) die
      api.log(g, `${n} years pass. Lamech and Methuselah have died. Noah is 600 years old. (Genesis 7:6)`);
    },
    text: [
      '“And the LORD said unto Noah, Come thou and all thy house into the ark; for thee have I seen righteous before me in this generation.” (Genesis 7:1)',
      '“Of every clean beast thou shalt take to thee by sevens, the male and his female: and of beasts that are not clean by two.” (Genesis 7:2) The wild beasts and the birds come of themselves, two and two (Genesis 7:9).',
      'Noah is 600 years old. Lamech has died, and Methuselah, who lived 969 years, died in the year of the Flood (Genesis 5:27, 31). Lead your sheep and goats into the ark (on the 🐑 Flock board), then bring Noah’s family into it.',
      'The Book of Jubilees says Noah went into the ark at the new moon of the second month, that the Lord closed it from without, and that seven flood-gates of heaven were opened (Jubilees 5:23–24).',
    ],
    tasks: [
      { label: 'Bring 14 sheep and goats into the ark (by sevens, Genesis 7:2)', check: (g) => arkHerd(g) >= 14, have: (g) => arkHerd(g), need: 14 },
      { label: 'Noah’s family goes into the ark: move all eight to the ark', check: (g) => inArk(g) >= familySize(g), have: (g) => inArk(g), need: (g) => familySize(g) },
      { label: 'Store 100 grain for the ark (Genesis 6:21)', check: (g, f, st) => st.grain >= 100, have: (g, f, st) => st.grain, need: 100 },
      { label: 'Cut 150 hay for the animals (a camp chore)', check: (g) => (g.resources.hay || 0) >= 150, have: (g) => g.resources.hay || 0, need: 150 },
    ],
    done: (g, api) => {
      g.story.cards.push('scene:floodin');
      api.log(g, '“And the LORD shut him in.” (Genesis 7:16)');
    },
  },
  {
    id: 'inark',
    phase: 2,
    title: 'A year in the ark',
    refs: 'Genesis 7:11–8:14',
    start: (g, api, map) => {
      api.enterArk(g, map);
      api.log(g, '“In the six hundredth year of Noah’s life, in the second month, the seventeenth day of the month… were all the fountains of the great deep broken up, and the windows of heaven were opened.” (Genesis 7:11)');
    },
    text: [
      '“And the waters prevailed, and were increased greatly upon the earth; and the ark went upon the face of the waters.” (Genesis 7:18)',
      'Noah’s family will live in the ark for a little over a year, until the earth is dry (Genesis 8:14). Each game day is one day of that year.',
      'Care for the animals on all three stories. One person doing all the chores keeps a story steady; feeding, watering or mucking out alone catches up faster. Tend the sick and the young, and mend any leak with pitch. The birds live on the third story.',
      'Every animal will come out of the ark alive, as Genesis tells it. Good care earns the chapter’s second star.',
    ],
    tasks: [
      { label: 'Send out the raven (Genesis 8:7)', check: (g) => !!(g.ark && g.ark.raven) },
      { label: 'Send out the dove until she does not return (Genesis 8:8–12)', check: (g) => !!(g.ark && g.ark.doves >= 3), have: (g) => (g.ark && g.ark.doves) || 0, need: 3 },
      { label: 'Remove the covering of the ark (Genesis 8:13)', check: (g) => !!(g.ark && g.ark.covering) },
      { label: 'Wait until the earth is dry (day 370)', check: (g) => !!(g.ark && g.ark.day >= 370), have: (g) => (g.ark ? Math.floor(g.ark.day) : 0), need: 370 },
    ],
    done: (g, api) => {
      g.story.cards.push('scene:floodout');
      api.log(g, '“Go forth of the ark, thou, and thy wife, and thy sons, and thy sons’ wives with thee.” (Genesis 8:16)');
    },
  },
  {
    id: 'covenant',
    phase: 2,
    offering: true,
    title: 'The bow in the cloud',
    refs: 'Genesis 8:15–9:17',
    start: (g, api, map) => {
      api.toYear(g, 1657);
      api.newLand(g, map);
      api.log(g, '“And Noah went forth, and his sons, and his wife, and his sons’ wives with him: every beast… went forth out of the ark.” (Genesis 8:18–19)');
    },
    text: [
      '“And Noah builded an altar unto the LORD… While the earth remaineth, seedtime and harvest, and cold and heat, and summer and winter, and day and night shall not cease.” (Genesis 8:20, 22)',
      '“I do set my bow in the cloud, and it shall be for a token of a covenant between me and the earth.” (Genesis 9:13)',
      'A year after the Flood began, Noah’s family comes out of the ark into a new land below the mountains of Ararat. Now there is rain, with wet and dry seasons. Build an altar, homes and fields, and plant a vineyard: “Be fruitful, and multiply, and replenish the earth” (Genesis 9:1).',
      'The Book of Jubilees says the ark rested on the top of Lubar, one of the mountains of Ararat, that Noah came out at the new moon of the third month and built an altar on that mountain, and that the feast of weeks was kept in that month each year to renew the covenant (Jubilees 5:28; 6:1, 17).',
    ],
    tasks: [
      { label: 'Build an altar and bring an offering (Genesis 8:20)', check: (g, f) => f(g, 'altar') >= 1 && since(g, 'offerings') >= 1 },
      everyHome,
      { label: 'Sow 2 fields', check: (g, f) => f(g, 'field') >= 2, have: (g, f) => f(g, 'field'), need: 2 },
      { label: 'Plant a vineyard: an orchard (Genesis 9:20)', check: (g, f) => f(g, 'orchard') >= 1 },
    ],
    after: {
      title: 'The end of Phase 2',
      refs: 'Genesis 9:1; 10:32',
      text: [
        'You have finished Phase 2: The Generations of Adam, from Enosh to the Flood.',
        '“These are the families of the sons of Noah, after their generations, in their nations: and by these were the nations divided in the earth after the flood.” (Genesis 10:32)',
        'The next phase follows Noah’s sons as their families spread out: the nations, and the tower of Babel (Genesis 10–11). Until then, keep building your settlement in the new land.',
      ],
    },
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
    id: s.id, title: s.title, refs: s.refs, text: s.text, textPlain: s.textPlain || null, phase: s.phase || 1,
    tasks: s.tasks.map((t) => ({ label: t.label })),
    after: s.after || null,
  }));
}

module.exports = {
  LINE_YEARS, STAGES, byId, publicStages, YEAR_DAYS, SKILLS };
