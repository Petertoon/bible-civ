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

// Phase 2 helpers
const since = (g, k) => (g.stats[k] || 0) - ((g.story.base || {})[k] || 0);       // counted from the chapter's start
const answeredSince = (g) => Object.keys((g.learning && g.learning.answered) || {}).length - ((g.story.base || {}).answered || 0);
const homeCount = (g, f) => f(g, 'shelter') + f(g, 'tent');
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
      api.dies(g, 'Adam', 'Formed from the dust of the ground. “And all the days that Adam lived were nine hundred and thirty years: and he died” (Genesis 5:5). The Book of Jubilees says all his sons buried him in the land of his creation (Jubilees 4:29).');
      api.dies(g, 'Eve', '“The mother of all living” (Genesis 3:20). Scripture does not say when Eve died; the game remembers her with Adam.');
      api.log(g, 'Adam has died, 930 years old. (Genesis 5:5)');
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
      api.dies(g, 'Enoch', '“And Enoch walked with God: and he was not; for God took him” (Genesis 5:24). He did not die: “By faith Enoch was translated that he should not see death” (Hebrews 11:5).');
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
      api.dies(g, 'Seth', '“And all the days of Seth were nine hundred and twelve years: and he died” (Genesis 5:8).');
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
        'Phase 2 continues in the next update: the earth grows wicked, and Noah builds the ark (Genesis 6–9).',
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

module.exports = { STAGES, byId, publicStages, YEAR_DAYS, SKILLS };
