// data/library.js - the Biblical Library for Phase 1 (Genesis 1-5).
//
// Every entry has a label so players always know where it comes from:
//   scripture  - what the Bible says
//   tradition  - a book in the Ethiopian Bible but not the KJV/WEB (here: the Book of Jubilees,
//                R.H. Charles translation, public domain)
//   history    - archaeology and historical records
//   game       - the game's own reconstruction where nothing is known
//
// "unlock" is the story chapter that discovers the entry (see story.js).
// Scripture quotes are KJV (public domain).

const ENTRIES = [
  // ---------- People ----------
  {
    id: 'adam', cat: 'people', title: 'Adam', label: 'scripture', refs: 'Genesis 2:7, 19–20; 3:17–23; 5:1–5', unlock: 'eden',
    explore: 'The first man. God “formed man of the dust of the ground, and breathed into his nostrils the breath of life” (Genesis 2:7). Adam named the animals, and after leaving Eden he worked the ground.',
    deeper: 'The Hebrew word adam means “man” or “mankind,” and it sounds like adamah, “ground” — fitting for one made from the dust and sent “to till the ground from whence he was taken” (3:23). Adam lived 930 years (Genesis 5:5).',
  },
  {
    id: 'eve', cat: 'people', title: 'Eve', label: 'scripture', refs: 'Genesis 2:21–23; 3:20; 4:1, 25', unlock: 'eden',
    explore: 'The first woman, made from Adam’s rib. “Adam called his wife’s name Eve; because she was the mother of all living” (Genesis 3:20).',
    deeper: 'The name Eve (Hebrew Chavah) is close to the word for “living.” Genesis records her words at the births of Cain (4:1) and Seth (4:25).',
  },
  {
    id: 'cain', cat: 'people', title: 'Cain', label: 'scripture', refs: 'Genesis 4:1–17; 1 John 3:12; Jude 1:11', unlock: 'cain',
    explore: 'The first son of Adam and Eve, “a tiller of the ground” (Genesis 4:2). After killing his brother Abel, he was sent away and lived in the land of Nod.',
    deeper: 'Genesis 4:17 says Cain built a city and named it after his son Enoch (not the same Enoch who “walked with God” in Genesis 5). Scripture does not name Cain’s wife; the Book of Jubilees (4:9), which is in the Ethiopian Bible, says she was his sister Awan.',
  },
  {
    id: 'abel', cat: 'people', title: 'Abel', label: 'scripture', refs: 'Genesis 4:2–10; Hebrews 11:4; Matthew 23:35', unlock: 'abel',
    explore: 'The second son of Adam and Eve, “a keeper of sheep” (Genesis 4:2). He brought the firstlings of his flock as an offering to the LORD.',
    deeper: '“By faith Abel offered unto God a more excellent sacrifice than Cain” (Hebrews 11:4). Jesus called him “righteous Abel” (Matthew 23:35).',
  },
  {
    id: 'awan', cat: 'people', title: 'Awan', label: 'tradition', refs: 'Genesis 5:4; Jubilees 4:1, 9', unlock: 'brothers',
    explore: 'A daughter of Adam and Eve. Genesis says Adam had “sons and daughters” (5:4) but does not name them. The name Awan comes from the Book of Jubilees 4:1, which is in the Ethiopian Bible but not in the KJV or WEB.',
    deeper: 'Jubilees 4:1 places Awan’s birth in years 78–84 after creation, and 4:9 says she later became Cain’s wife. The Book of Jubilees is part of the Bible of the Ethiopian Orthodox Church, but not of Protestant or Catholic Bibles.',
  },
  {
    id: 'seth', cat: 'people', title: 'Seth', label: 'scripture', refs: 'Genesis 4:25–26; 5:3–8; Luke 3:38', unlock: 'seth',
    explore: 'Born when Adam was 130 years old. Eve said God “hath appointed me another seed instead of Abel” (Genesis 4:25).',
    deeper: 'Seth lived 912 years (Genesis 5:8). His son was Enos, and “then began men to call upon the name of the LORD” (4:26). Luke traces Jesus’ family line back through Seth to Adam (Luke 3:38).',
  },
  {
    id: 'azura', cat: 'people', title: 'Azura', label: 'tradition', refs: 'Genesis 5:4; Jubilees 4:8, 11', unlock: 'families',
    explore: 'A daughter of Adam and Eve, born after Seth. Her name comes from the Book of Jubilees, not from Scripture.',
    deeper: 'Jubilees 4:8 places her birth in years 134–140 after creation, and 4:11 says she later became Seth’s wife and the mother of Enos.',
  },

  // ---------- Places ----------
  {
    id: 'eden', cat: 'places', title: 'The garden of Eden', label: 'scripture', refs: 'Genesis 2:8–15; 3:23–24', unlock: 'eden',
    explore: '“The LORD God planted a garden eastward in Eden” (Genesis 2:8). A river went out of Eden and parted into four: Pison, Gihon, Hiddekel and Euphrates.',
    deeper: 'Two of the four rivers are known today: Hiddekel is the Tigris, and the Euphrates keeps its name — both flow through modern Iraq. No one knows where Eden was; ideas range from Mesopotamia to Armenia, and some think the Flood changed the land. After the Fall, cherubims and a flaming sword kept the way to the tree of life (3:24).',
  },
  {
    id: 'nod', cat: 'places', title: 'The land of Nod', label: 'scripture', refs: 'Genesis 4:16', unlock: 'offerings',
    explore: 'Where Cain went to live, “on the east of Eden” (Genesis 4:16).',
    deeper: 'Nod sounds like the Hebrew word for “wandering,” which fits the LORD’s words that Cain would be “a fugitive and a vagabond” (4:12). Its location is unknown.',
  },
  {
    id: 'valley', cat: 'places', title: 'Your river valley', label: 'game', refs: 'Genesis 3:23', unlock: 'eden',
    explore: 'The valley in this game is the game’s own picture of a place east of Eden, with forest to the north, farmland to the south, hills to the west and a river on the east.',
    deeper: 'Scripture does not describe where Adam and Eve lived after Eden. Each player’s valley is made up, so no two are the same.',
  },

  // ---------- Daily life ----------
  {
    id: 'mist', cat: 'life', title: 'The mist', label: 'scripture', refs: 'Genesis 2:5–6; 7:11–12', unlock: 'eden',
    explore: '“The LORD God had not caused it to rain upon the earth… But there went up a mist from the earth, and watered the whole face of the ground” (Genesis 2:5–6).',
    deeper: 'Readers differ on whether this describes all the time before the Flood or only the days before plants and people were made. This game follows the first view: no rain until the Flood (Genesis 7:11–12).',
  },
  {
    id: 'farming', cat: 'life', title: 'Working the ground', label: 'scripture', refs: 'Genesis 2:15; 3:17–19, 23', unlock: 'eden',
    explore: 'In Eden, Adam was put in the garden “to dress it and to keep it” (2:15). Outside the garden the work became hard: “Thorns also and thistles shall it bring forth to thee… In the sweat of thy face shalt thou eat bread” (3:18–19).',
    deeper: 'Archaeology finds that barley and wheat were among the very first crops people farmed in the Near East — the grains you grow in this game. (History label: this part is from archaeology, not Scripture.)',
  },
  {
    id: 'camp-chores', cat: 'life', title: 'Daily work at the camp', label: 'scripture', refs: 'Genesis 18:6–8; 24:11–20; 22:3', unlock: 'eden',
    explore: 'Genesis shows the daily work of a family camp: Sarah made cakes from “fine meal” while Abraham brought “butter, and milk” (18:6–8); women went out “at the time of the evening… to draw water” at the well (24:11); Abraham “clave the wood” for a fire (22:3).',
    deeper: 'These passages come from later in Genesis, so the game uses them as a picture of how a camp worked, not as a record of Adam’s day. Grinding grain on a hand mill (a saddle quern) and churning milk in a skin bag are known from archaeology all over the ancient Near East. (History label for this part.)',
  },
  {
    id: 'adam-work', cat: 'life', title: 'Adam’s work in Jubilees', label: 'tradition', refs: 'Jubilees 3:15–16, 35', unlock: 'eden',
    explore: 'The Book of Jubilees (in the Ethiopian Bible) says Adam and Eve spent seven years in the garden “tilling and keeping it,” that Adam “protected the garden from the birds and beasts,” “gathered its fruit,” and “put aside the residue” for himself and his wife (3:15–16).',
    deeper: 'After leaving Eden, Jubilees says, “he tilled the land as he had been instructed in the Garden of Eden” (3:35). Genesis 2:15 says the same work in fewer words: “to dress it and to keep it.” Jubilees is Scripture in the Ethiopian Orthodox Church but is not in the KJV or WEB.',
  },
  {
    id: 'threshing', cat: 'life', title: 'Threshing and winnowing', label: 'scripture', refs: 'Ruth 3:2; Genesis 50:10; Isaiah 28:27–28', unlock: 'eden',
    explore: 'After reaping, grain was beaten or trodden out on a threshing floor, then tossed in the wind so the chaff blew away. Boaz “winnoweth barley to night in the threshingfloor” (Ruth 3:2).',
    deeper: 'Genesis mentions “the threshingfloor of Atad” (50:10). Isaiah describes beating small seeds out with a staff and rod (28:27). In the game, reaping gives sheaves; threshing and winnowing at the camp turns them into grain.',
  },
  {
    id: 'watch', cat: 'life', title: 'Pens and the night watch', label: 'scripture', refs: 'Genesis 31:38–40; Numbers 32:16; Luke 2:8; Jubilees 3:16', unlock: 'abel',
    explore: 'Jacob told Laban: “That which was torn of beasts I brought not unto thee… in the day the drought consumed me, and the frost by night” (Genesis 31:39–40). Shepherds near Bethlehem were “keeping watch over their flock by night” (Luke 2:8).',
    deeper: 'Folds or pens of stone kept flocks safe at night (Numbers 32:16). The Book of Jubilees, in the Ethiopian Bible, says Adam “protected the garden from the birds and beasts” (3:16). The game’s wild animals are a game rule: Genesis 1:30 says the animals were first given plants to eat, and the Bible does not say when they began to hunt.',
  },
  {
    id: 'orchard', cat: 'life', title: 'Fruit trees and vines', label: 'scripture', refs: 'Genesis 1:11–12, 29; 2:9; 9:20; Jubilees 7:1', unlock: 'eden',
    explore: 'God gave “every tree, in the which is the fruit of a tree yielding seed; to you it shall be for meat” (Genesis 1:29). After the Flood, “Noah began to be an husbandman, and he planted a vineyard” (9:20).',
    deeper: 'The Book of Jubilees (Ethiopian Bible) adds that Noah planted vines on the mountain where the ark rested, and they bore fruit in the fourth year (7:1). Fig trees and vines take a few years to bear, which is how they work in the game. Dried figs and raisins keep well and need no cooking.',
  },
  {
    id: 'skins', cat: 'life', title: 'Skins and leather', label: 'scripture', refs: 'Genesis 3:21; 21:14; Jubilees 3:26', unlock: 'eden',
    explore: '“Unto Adam also and to his wife did the LORD God make coats of skins, and clothed them” (Genesis 3:21). Jubilees 3:26 in the Ethiopian Bible says the same. Later, Abraham gave Hagar “a bottle of water,” a waterskin (21:14).',
    deeper: 'The Bible does not give meat for food until after the Flood (Genesis 9:3), so in the game skins come from old animals that die, not from hunting. Leather becomes waterskins, so each trip for water brings more.',
  },
  {
    id: 'jabal', cat: 'people', title: 'Jabal, Jubal and Tubal-cain', label: 'scripture', refs: 'Genesis 4:17–22', unlock: 'families',
    explore: 'Cain’s family line: Cain, Enoch (Cain built a city named for him, 4:17), Irad, Mehujael, Methusael and Lamech. Lamech’s sons were Jabal, “the father of such as dwell in tents, and of such as have cattle”; Jubal, “the father of all such as handle the harp and organ”; and Tubal-cain, “an instructer of every artificer in brass and iron” (4:20–22).',
    deeper: 'Genesis gives no years for Cain’s line. Counting generations, Lamech’s sons would have lived around the time of Methuselah in Seth’s line, long after the game’s current chapter; the game brings their skills to your family earlier so you can use them (a game choice). In the KJV, “brass” means bronze and “organ” means a pipe.',
  },
  {
    id: 'azazel', cat: 'life', title: 'Metalworking in 1 Enoch', label: 'tradition', refs: '1 Enoch 8:1; Genesis 4:22', unlock: 'families',
    explore: 'The First Book of Enoch, in the Ethiopian Bible, says a fallen angel named Azazel taught people to make weapons and “made known to them the metals of the earth and the art of working them” (8:1).',
    deeper: 'Genesis 4:22 names Tubal-cain as the first worker of bronze and iron and says nothing of angels. 1 Enoch is Scripture in the Ethiopian Orthodox Church but not in the KJV or WEB. The game shows both accounts and uses metal only for tools.',
  },
  {
    id: 'flocks', cat: 'life', title: 'Sheep and goats', label: 'scripture', refs: 'Genesis 3:21; 4:2, 4', unlock: 'abel',
    explore: 'Abel was “a keeper of sheep” (4:2). God made “coats of skins” to clothe Adam and Eve (3:21).',
    deeper: 'In the ancient Near East, goats gave most of the milk and sheep gave wool for cloth — which is how the flock works in this game. (History label for this part.)',
  },
  {
    id: 'calendar', cat: 'life', title: 'The farming calendar', label: 'history', refs: 'Gezer Calendar (about 10th century BC); Genesis 1:14; 8:22', unlock: 'eden',
    explore: 'The game’s months come from the Gezer Calendar, a small limestone tablet found at Gezer in Israel in 1908. It lists a farming year: olive harvest, sowing, late sowing, hoeing flax, barley harvest, wheat harvest and feasting, vine tending and summer fruit.',
    deeper: 'The Gezer Calendar is from much later — Israel in about the 10th century BC — so the game borrows its months as a picture of farm life, not as Adam’s own calendar. Genesis 1:14 says the lights in the sky were for “seasons, and for days, and years.”',
  },
  {
    id: 'offerings', cat: 'life', title: 'Offerings', label: 'scripture', refs: 'Genesis 4:3–7; Hebrews 11:4; 1 John 3:12', unlock: 'offerings',
    explore: 'Cain brought “of the fruit of the ground,” and Abel brought “of the firstlings of his flock and of the fat thereof.” The LORD had respect to Abel’s offering but not to Cain’s (Genesis 4:3–5).',
    deeper: 'Genesis does not say exactly why. Hebrews 11:4 says Abel offered “by faith,” and 1 John 3:12 says Cain’s “own works were evil.” Some readers point to Abel bringing the firstlings and the fat — the best of his flock. Christians and Jews have discussed this question for centuries.',
  },
  {
    id: 'timeline-adam', cat: 'timeline', title: 'From Adam to Noah', label: 'scripture', refs: 'Genesis 4–5; Jubilees 4', unlock: 'eden',
    explore: 'Genesis gives Adam’s age when Seth was born and how long Adam lived. For the years in between, the game follows the Book of Jubilees, which is in the Ethiopian Bible but not in the KJV or WEB.',
    deeper: 'Years are counted from creation (A.M., “year of the world”). Jubilees counts in “jubilees” of 49 years and “weeks” of 7 years.',
  },
  // ---- Phase 2: the generations of Adam (Genesis 5) ----
  {
    id: 'enosh', cat: 'people', title: 'Enosh: calling on the LORD', label: 'scripture', refs: 'Genesis 4:26; 5:6–11; Jubilees 4:11–13', unlock: 'enosh',
    explore: 'Enosh (the KJV spells it Enos) was Seth’s son, born when Seth was 105. Genesis 4:26 says that in his days “began men to call upon the name of the LORD.” He lived 905 years (Genesis 5:11).',
    deeper: 'His name means “man” or “mortal.” The Book of Jubilees, in the Ethiopian Bible, says Enosh himself began to call on the name of the Lord, and that he married his sister Noam (Jubilees 4:12–13).',
  },
  {
    id: 'long-lives', cat: 'life', title: 'How long they lived', label: 'scripture', refs: 'Genesis 5', unlock: 'generations',
    explore: 'Genesis 5 lists each father, his age when his son was born, and his whole life: Adam 930 years, Seth 912, Enos 905, Cainan 910, Mahalaleel 895, Jared 962, Enoch 365, Methuselah 969, Lamech 777.',
    deeper: 'Adding up the ages gives the years since creation that the game uses. After the Flood, lives grow shorter: God said man’s days “shall be an hundred and twenty years” (Genesis 6:3), and by Moses’ time a long life was seventy or eighty years (Psalm 90:10).',
  },
  {
    id: 'wives-of-the-line', cat: 'people', title: 'The wives of Seth’s line', label: 'tradition', refs: 'Jubilees 4:11–33', unlock: 'generations',
    explore: 'Genesis 5 names the fathers and sons but not the wives. The Book of Jubilees names them: Azura (Seth), Noam (Enosh), Mualeleth (Kenan), Dinah (Mahalalel), Baraka (Jared), Edna (Enoch), another Edna (Methuselah), Betenos (Lamech) and Emzara (Noah).',
    deeper: 'Jubilees counts years in “jubilees” of 49 years, and some of its years differ from Genesis: it puts Enoch’s birth in year 522 and Methuselah’s in 587, where Genesis 5 gives 622 and 687. The game follows Genesis for years and Jubilees for names.',
  },
  {
    id: 'enoch', cat: 'people', title: 'Enoch walked with God', label: 'scripture', refs: 'Genesis 5:18–24; Hebrews 11:5; Jude 14–15', unlock: 'enoch',
    explore: 'Enoch, the seventh from Adam, “walked with God” for 300 years, “and he was not; for God took him” (Genesis 5:24). He never died: “By faith Enoch was translated that he should not see death” (Hebrews 11:5).',
    deeper: 'Jude 14–15 quotes a prophecy of Enoch: “Behold, the Lord cometh with ten thousands of his saints.” The same words are in the First Book of Enoch (1 Enoch 1:9). Jubilees says Enoch was the first to learn writing and to write down the order of the seasons (Jubilees 4:17–18).',
  },
  {
    id: 'book-of-enoch', cat: 'life', title: 'The First Book of Enoch', label: 'tradition', refs: '1 Enoch 1:9; Jude 14–15', unlock: 'enoch',
    explore: 'The First Book of Enoch is Scripture in the Ethiopian Orthodox Tewahedo Church. Its chapters tell of Enoch’s visions, the Watchers, the order of the sun and moon, and the coming Flood.',
    deeper: 'It was kept whole in Ge’ez, the old language of Ethiopia; pieces in Aramaic were also found among the Dead Sea Scrolls. The KJV and WEB do not include it, but the Letter of Jude quotes from it (Jude 14–15).',
  },
  {
    id: 'adam-death', cat: 'life', title: 'The death of Adam', label: 'scripture', refs: 'Genesis 3:19; 5:5; Jubilees 4:29–30', unlock: 'adam',
    explore: 'Adam lived 930 years (Genesis 5:5), long enough to see Lamech, Noah’s father, born. God had told him, “for dust thou art, and unto dust shalt thou return” (Genesis 3:19).',
    deeper: 'Jubilees says Adam was buried in the land of his creation, the first to be buried in the earth, and that he fell 70 years short of 1000 because “one thousand years are as one day” to God, so he died in the “day” he ate from the tree (Jubilees 4:29–30; compare Psalm 90:4).',
  },
  {
    id: 'two-lamechs', cat: 'people', title: 'Two men named Lamech', label: 'scripture', refs: 'Genesis 4:18–24; 5:25–31', unlock: 'noah',
    explore: 'Genesis has two Lamechs. Lamech of Cain’s line was the father of Jabal, Jubal and Tubal-cain, and boasted of revenge (Genesis 4:19–24). Lamech of Seth’s line was Methuselah’s son and Noah’s father (Genesis 5:25–29).',
    deeper: 'Seth’s line also has an Enoch, as Cain’s does: Cain’s son Enoch had a city named for him (Genesis 4:17), while Jared’s son Enoch walked with God (Genesis 5:24).',
  },
  {
    id: 'noah-name', cat: 'people', title: 'Noah: comfort', label: 'scripture', refs: 'Genesis 5:28–32; Jubilees 4:28', unlock: 'noah',
    explore: 'Lamech named his son Noah, which sounds like the Hebrew word for rest or comfort: “This same shall comfort us concerning our work and toil of our hands, because of the ground which the LORD hath cursed” (Genesis 5:29).',
    deeper: 'Jubilees gives Lamech’s words almost the same way (Jubilees 4:28). The First Book of Enoch tells of Noah’s unusual birth and how Methuselah went to ask Enoch about him (1 Enoch 106–107).',
  },
  // ---- Phase 2, part B: the ark (Genesis 6) ----
  {
    id: 'hundred-twenty', cat: 'life', title: 'A hundred and twenty years', label: 'scripture', refs: 'Genesis 6:3; 1 Peter 3:20', unlock: 'wickedness',
    explore: 'God said, “My spirit shall not always strive with man, for that he also is flesh: yet his days shall be an hundred and twenty years” (Genesis 6:3).',
    deeper: 'Many read this as 120 years of patience before the Flood, while Noah built the ark: Peter writes that “the longsuffering of God waited in the days of Noah, while the ark was a preparing” (1 Peter 3:20). Others read it as a shorter human lifespan after the Flood. The game uses the first reading for its years.',
  },
  {
    id: 'giants', cat: 'people', title: 'Giants in the earth', label: 'scripture', refs: 'Genesis 6:1–4; Numbers 13:33', unlock: 'wickedness',
    explore: 'Genesis says “there were giants in the earth in those days” (Genesis 6:4). The Hebrew word is Nephilim, and the WEB keeps it. They are called “mighty men which were of old, men of renown.”',
    deeper: 'Bible readers have long disagreed about who “the sons of God” in Genesis 6:2 were: some say angels, others say the men of Seth’s line marrying the daughters of Cain’s line. The Book of Jubilees and the First Book of Enoch, in the Ethiopian Bible, take them to be angels called the Watchers (Jubilees 5:1; 1 Enoch 6:1–2).',
  },
  {
    id: 'watchers', cat: 'life', title: 'The Watchers', label: 'tradition', refs: 'Jubilees 4:15, 22; 5:1–10; 1 Enoch 6–10', unlock: 'wickedness',
    explore: 'Jubilees says angels called the Watchers first came down in the days of Jared to teach people to do what is right (Jubilees 4:15), but later they sinned by taking wives from among people. Their children were the giants, and violence filled the earth (Jubilees 5:1–2).',
    deeper: 'Enoch testified against the Watchers (Jubilees 4:22), and God had them bound in the depths of the earth until the day of judgment (Jubilees 5:6; 1 Enoch 10:4–12). The First Book of Enoch tells the story at length in chapters 6–16. The New Testament may point to it as well (2 Peter 2:4; Jude 6).',
  },
  {
    id: 'noah-just', cat: 'people', title: 'Noah, a just man', label: 'scripture', refs: 'Genesis 6:8–10; Hebrews 11:7; 2 Peter 2:5', unlock: 'wickedness',
    explore: '“Noah was a just man and perfect in his generations, and Noah walked with God” (Genesis 6:9), like his great-grandfather Enoch. He “found grace in the eyes of the LORD” (Genesis 6:8).',
    deeper: 'Peter calls Noah “a preacher of righteousness” (2 Peter 2:5), and Hebrews says that by faith he “prepared an ark to the saving of his house” (Hebrews 11:7). Jubilees names his wife Emzara (Jubilees 4:33).',
  },
  {
    id: 'the-ark', cat: 'tools', title: 'The ark', label: 'scripture', refs: 'Genesis 6:14–16', unlock: 'arkcommand',
    explore: 'The ark was 300 cubits long, 50 wide and 30 high (Genesis 6:15): about 450 by 75 by 45 feet, longer than a football field. It had three stories, rooms, a door in the side and a window a cubit from the top (Genesis 6:16).',
    deeper: 'A cubit was the length from the elbow to the fingertips, about 18 inches. The ark was built to float, not to sail: it had no oars, mast or rudder. Its length is six times its width, a shape that rides steadily on rough water.',
  },
  {
    id: 'gopher-pitch', cat: 'tools', title: 'Gopher wood and pitch', label: 'scripture', refs: 'Genesis 6:14; 11:3; 14:10', unlock: 'arkcommand',
    explore: 'No one knows for sure what “gopher wood” was: the word appears only once in the Bible. Many think of cypress, or of a resinous wood like pine. The ark was sealed with pitch “within and without” (Genesis 6:14).',
    deeper: 'Pitch could be boiled from tree resin, or taken from bitumen (tar) pits, which Genesis mentions in the land of Shinar and the vale of Siddim (Genesis 11:3; 14:10). The Hebrew word for pitch, kopher, comes from a root meaning “to cover.”',
  },
  {
    id: 'sons-of-noah', cat: 'people', title: 'Shem, Ham and Japheth', label: 'scripture', refs: 'Genesis 5:32; 6:10, 18; 7:13; Jubilees 7:14–16', unlock: 'ark',
    explore: 'Noah’s three sons were Shem, Ham and Japheth (Genesis 5:32). They, their wives, Noah and his wife, eight people in all, went into the ark (Genesis 7:13; 1 Peter 3:20).',
    deeper: 'Genesis does not name the sons’ wives. The Book of Jubilees names them Sedeqetelebab (Shem), Ne’elatama’uk (Ham) and Adataneses (Japheth), and says each later named a city after his wife (Jubilees 7:14–16).',
  },
  // ---- Phase 2, part C: the Flood (Genesis 7–9) ----
  {
    id: 'life-in-ark', cat: 'life', title: 'A year in the ark', label: 'scripture', refs: 'Genesis 6:16, 21; 7:11; 8:13–14', unlock: 'inark',
    explore: 'Noah’s family went into the ark on the 17th day of the 2nd month of Noah’s 600th year, and came out when the earth was dry, on the 27th day of the 2nd month of the next year (Genesis 7:11; 8:14): about 370 days.',
    deeper: 'Genesis does not describe the daily work, but it tells of rooms, three stories, a window and a door, and food gathered “for thee, and for them” (Genesis 6:14–21). Caring for every kind of animal for a year was a great labor. The game’s chores (feeding, watering, mucking out, tending) are a picture of that work, not a record of it.',
  },
  {
    id: 'clean-unclean', cat: 'life', title: 'By sevens and by twos', label: 'scripture', refs: 'Genesis 7:2–3, 8–9; 8:20', unlock: 'animals',
    explore: 'God told Noah to take clean beasts and birds “by sevens” and other beasts by two, the male and his female (Genesis 7:2–3). The extra clean animals were later used for Noah’s offering (Genesis 8:20).',
    deeper: 'Readers differ on whether “by sevens” means seven animals or seven pairs. Genesis does not list which animals were clean; the list comes later, in the Law of Moses (Leviticus 11). Sheep, goats and cattle are clean.',
  },
  {
    id: 'methuselah', cat: 'people', title: 'Methuselah', label: 'scripture', refs: 'Genesis 5:21–27', unlock: 'animals',
    explore: 'Methuselah, Enoch’s son, lived 969 years, longer than anyone else in the Bible (Genesis 5:27).',
    deeper: 'Adding up the years in Genesis 5, he died in the year of the Flood: born in year 687, he lived 969 years, to 1656, when Noah was 600 (Genesis 7:6). His son Lamech died five years earlier.',
  },
  {
    id: 'the-flood', cat: 'life', title: 'The Flood', label: 'scripture', refs: 'Genesis 7:11–24; 8:13–14', unlock: 'covenant',
    explore: 'In Noah’s 600th year, on the 17th day of the second month, “were all the fountains of the great deep broken up, and the windows of heaven were opened” (Genesis 7:11). Rain fell for forty days and forty nights, and the waters prevailed 150 days.',
    deeper: 'The waters rose fifteen cubits above the mountains (Genesis 7:20). The earth was dry on the 27th day of the second month of the next year (Genesis 8:14), so Noah’s family was in the ark a little over a year.',
  },
  {
    id: 'raven-dove', cat: 'life', title: 'The raven and the dove', label: 'scripture', refs: 'Genesis 8:6–12', unlock: 'covenant',
    explore: 'Noah sent out a raven, which went to and fro until the waters dried. Then he sent a dove three times: the first time she came back, the second time she brought an olive leaf, and the third time she did not return (Genesis 8:7–12).',
    deeper: 'The olive leaf showed that trees were growing again on lower ground. The dove with an olive branch is still a picture of peace today.',
  },
  {
    id: 'ararat', cat: 'places', title: 'The mountains of Ararat', label: 'scripture', refs: 'Genesis 8:4; Jubilees 5:28', unlock: 'covenant',
    explore: 'The ark rested “upon the mountains of Ararat” in the seventh month (Genesis 8:4). Ararat is a land, not only one peak: the old kingdom of Urartu, in the high country of today’s eastern Turkey and Armenia.',
    deeper: 'The Book of Jubilees names the mountain Lubar, “one of the mountains of Ararat,” and says Noah later planted vines there and was buried there (Jubilees 5:28; 7:1; 10:15).',
  },
  {
    id: 'rainbow-covenant', cat: 'life', title: 'The rainbow covenant', label: 'scripture', refs: 'Genesis 8:20–9:17', unlock: 'covenant',
    explore: 'God promised never again to destroy every living thing with a flood, and set his bow in the cloud as the token of the covenant “between me and you and every living creature” (Genesis 9:12–13).',
    deeper: 'God also blessed Noah’s family as he had blessed Adam: “Be fruitful, and multiply, and replenish the earth” (Genesis 9:1). Now the animals would fear people, and people could eat meat as well as plants (Genesis 9:2–3).',
  },
  {
    id: 'feast-of-weeks', cat: 'life', title: 'The covenant renewed each year', label: 'tradition', refs: 'Jubilees 6:1, 15–21', unlock: 'covenant',
    explore: 'The Book of Jubilees says Noah came out of the ark at the new moon of the third month and built an altar on the mountain (Jubilees 6:1).',
    deeper: 'Jubilees says the feast of weeks was ordained in that month, to be kept once a year to renew the covenant (Jubilees 6:17). In the Law of Moses the feast of weeks comes in the third month too (Exodus 19:1; Leviticus 23:15–16).',
  },
  {
    id: 'enoch-vision', cat: 'life', title: 'Enoch’s vision of the ark', label: 'tradition', refs: '1 Enoch 89:1–9', unlock: 'covenant',
    explore: 'In the First Book of Enoch, Enoch sees the history of the world in a dream, with people shown as animals. Noah is a white bull who is taught a secret and builds “a great vessel,” and three bulls go in with him (1 Enoch 89:1).',
    deeper: 'Enoch sees seven water torrents pouring from a high roof, the vessel floating on the water, and then the waters going down (1 Enoch 89:2–8).',
  },
];

// Year-by-year: what Scripture says, and what Jubilees adds.
const TIMELINE = [
  { year: '1', event: 'Adam and Eve leave the garden', scripture: 'Genesis 3:23 (no year given)', tradition: '—', unlock: 'eden' },
  { year: '64–70', event: 'Cain is born', scripture: 'Genesis 4:1 (no year given)', tradition: 'Jubilees 4:1', unlock: 'cain' },
  { year: '71–77', event: 'Abel is born', scripture: 'Genesis 4:2 (no year given)', tradition: 'Jubilees 4:1', unlock: 'abel' },
  { year: '78–84', event: 'Awan is born', scripture: 'Genesis 5:4 (“daughters,” no names)', tradition: 'Jubilees 4:1', unlock: 'brothers' },
  { year: '99', event: 'Cain kills Abel', scripture: 'Genesis 4:8 (no year given)', tradition: 'Jubilees 4:2', unlock: 'offerings' },
  { year: '130', event: 'Seth is born', scripture: 'Genesis 5:3', tradition: 'Jubilees 4:7 (agrees)', unlock: 'seth' },
  { year: '134–140', event: 'Azura is born', scripture: 'Genesis 5:4 (“daughters,” no names)', tradition: 'Jubilees 4:8', unlock: 'families' },
  { year: '235', event: 'Enos is born to Seth', scripture: 'Genesis 5:6 (Seth was 105)', tradition: 'Jubilees 4:11', unlock: 'enosh' },
  { year: '325', event: 'Kenan (Cainan) is born to Enosh', scripture: 'Genesis 5:9 (Enos was 90)', tradition: 'Jubilees 4:13', unlock: 'generations' },
  { year: '395', event: 'Mahalalel is born to Kenan', scripture: 'Genesis 5:12 (Cainan was 70)', tradition: 'Jubilees 4:14 (also 395)', unlock: 'generations' },
  { year: '460', event: 'Jared is born to Mahalalel', scripture: 'Genesis 5:15 (Mahalaleel was 65)', tradition: 'Jubilees 4:15 (461)', unlock: 'generations' },
  { year: '622', event: 'Enoch is born to Jared', scripture: 'Genesis 5:18 (Jared was 162)', tradition: 'Jubilees 4:16 (522)', unlock: 'enoch' },
  { year: '687', event: 'Methuselah is born to Enoch', scripture: 'Genesis 5:21 (Enoch was 65)', tradition: 'Jubilees 4:20 (587)', unlock: 'enoch' },
  { year: '874', event: 'Lamech is born to Methuselah', scripture: 'Genesis 5:25 (Methuselah was 187)', tradition: 'Jubilees 4:27 (701–707)', unlock: 'adam' },
  { year: '930', event: 'Adam dies', scripture: 'Genesis 5:5', tradition: 'Jubilees 4:29–30', unlock: 'adam' },
  { year: '987', event: 'God takes Enoch', scripture: 'Genesis 5:23–24', tradition: 'Jubilees 4:23', unlock: 'adam' },
  { year: '1042', event: 'Seth dies', scripture: 'Genesis 5:8', tradition: '—', unlock: 'noah' },
  { year: '1056', event: 'Noah is born to Lamech', scripture: 'Genesis 5:28–29 (Lamech was 182)', tradition: 'Jubilees 4:28', unlock: 'noah' },
  { year: '1140', event: 'Enos dies', scripture: 'Genesis 5:11', tradition: '—', unlock: 'wickedness' },
  { year: '1235', event: 'Cainan (Kenan) dies', scripture: 'Genesis 5:14', tradition: '—', unlock: 'wickedness' },
  { year: '1290', event: 'Mahalaleel dies', scripture: 'Genesis 5:17', tradition: '—', unlock: 'wickedness' },
  { year: '1422', event: 'Jared dies', scripture: 'Genesis 5:20', tradition: '—', unlock: 'wickedness' },
  { year: '1536', event: 'God gives the 120 years (as many count it)', scripture: 'Genesis 6:3', tradition: 'Jubilees 5:8', unlock: 'wickedness' },
  { year: '1556', event: 'Shem, Ham and Japheth are born', scripture: 'Genesis 5:32 (Noah was 500)', tradition: 'Jubilees 4:33 (1207–1212)', unlock: 'arkcommand' },
  { year: '1651', event: 'Lamech dies', scripture: 'Genesis 5:31', tradition: '—', unlock: 'animals' },
  { year: '1656', event: 'Methuselah dies; the Flood begins', scripture: 'Genesis 5:27; 7:6, 11', tradition: 'Jubilees 5:23 (1308)', unlock: 'animals' },
  { year: '1657', event: 'Noah comes out of the ark', scripture: 'Genesis 8:13–19', tradition: 'Jubilees 5:31–6:1 (1309)', unlock: 'covenant' },
  { year: '2006', event: 'Noah dies, 950 years old', scripture: 'Genesis 9:28–29', tradition: 'Jubilees 10:15–16', unlock: 'covenant' },
];

// Search challenges: look up the answer in the Library or your own Bible.
// "answer" is the index of the right choice; it never leaves the server.
const CHALLENGES = [
  { id: 'c1', unlock: 'eden', ref: 'Genesis 1:9–13', q: 'On which day did God gather the waters, make the dry land appear, and make grass and fruit trees?', choices: ['The first day', 'The third day', 'The fifth day', 'The seventh day'], answer: 1, reward: { wood: 3 } },
  { id: 'c2', unlock: 'eden', ref: 'Genesis 2:5–6', q: 'Before there was rain, what watered the ground?', choices: ['A river from the mountains', 'Dew from the stars', 'A mist from the earth', 'Rain from the clouds'], answer: 2, reward: { wood: 3 } },
  { id: 'c3', unlock: 'eden', ref: 'Genesis 2:7', q: 'What did God form the man from?', choices: ['A rock', 'The dust of the ground', 'A tree', 'The waters'], answer: 1, reward: { stone: 2 } },
  { id: 'c4', unlock: 'eden', ref: 'Genesis 2:10–14', q: 'Which of these is one of the four rivers of Eden?', choices: ['Jordan', 'Nile', 'Euphrates', 'Danube'], answer: 2, reward: { stone: 2 } },
  { id: 'c5', unlock: 'eden', ref: 'Genesis 2:19–20', q: 'What did Adam do when God brought the animals to him?', choices: ['He counted them', 'He gave them names', 'He built pens for them', 'He drew pictures of them'], answer: 1, reward: { wood: 3 } },
  { id: 'c6', unlock: 'eden', ref: 'Genesis 3:20', q: 'Why did Adam call his wife Eve?', choices: ['She was the mother of all living', 'She was made from a rib', 'She was the first to speak', 'She lived in the garden'], answer: 0, reward: { barley: 2 } },
  { id: 'c7', unlock: 'eden', ref: 'Genesis 3:18', q: 'What did God say the ground would bring forth outside the garden?', choices: ['Roses and lilies', 'Thorns and thistles', 'Gold and silver', 'Figs and dates'], answer: 1, reward: { wood: 3 } },
  { id: 'c8', unlock: 'eden', ref: 'Genesis 3:21', q: 'What did God make for Adam and Eve to wear?', choices: ['Fig-leaf aprons', 'Coats of skins', 'Linen robes', 'Woolen cloaks'], answer: 1, reward: { stone: 2 } },
  { id: 'c9', unlock: 'cain', ref: 'Genesis 4:1', q: 'What did Eve say when Cain was born?', choices: ['“The LORD hath blessed me”', '“I have gotten a man from the LORD”', '“This is my firstborn”', '“He shall till the ground”'], answer: 1, reward: { barley: 2 } },
  { id: 'c10', unlock: 'abel', ref: 'Genesis 4:2', q: 'What was Abel’s work?', choices: ['A tiller of the ground', 'A builder of cities', 'A keeper of sheep', 'A maker of tools'], answer: 2, reward: { wheat: 2 } },
  { id: 'c11', unlock: 'abel', ref: 'Genesis 4:2', q: 'What was Cain’s work?', choices: ['A tiller of the ground', 'A keeper of sheep', 'A hunter', 'A fisherman'], answer: 0, reward: { barley: 2 } },
  { id: 'c12', unlock: 'offerings', ref: 'Genesis 4:4', q: 'What did Abel bring as his offering?', choices: ['The fruit of the ground', 'The firstlings of his flock and the fat thereof', 'Bread and wine', 'Olive oil'], answer: 1, reward: { stone: 3 } },
  { id: 'c13', unlock: 'offerings', ref: 'Genesis 4:7', q: 'The LORD warned Cain that if he did not do well, what “lieth at the door”?', choices: ['A lion', 'Sin', 'His brother', 'A curse'], answer: 1, reward: { wood: 4 } },
  { id: 'c14', unlock: 'offerings', ref: 'Genesis 4:16', q: 'Where did Cain go to live?', choices: ['The land of Nod, on the east of Eden', 'The land of Egypt', 'The land of Ur', 'The garden of Eden'], answer: 0, reward: { stone: 3 } },
  { id: 'c15', unlock: 'offerings', ref: 'Genesis 4:17', q: 'Cain built a city. What did he name it?', choices: ['Babel', 'Nod', 'Enoch, after his son', 'Eden'], answer: 2, reward: { wood: 4 } },
  { id: 'c16', unlock: 'seth', ref: 'Genesis 5:3', q: 'How old was Adam when Seth was born?', choices: ['100', '130', '500', '930'], answer: 1, reward: { wheat: 3 } },
  { id: 'c17', unlock: 'seth', ref: 'Genesis 4:26', q: 'What began in the days of Seth’s son Enos?', choices: ['Men began to build cities', 'Men began to call upon the name of the LORD', 'Men began to farm', 'The first rain fell'], answer: 1, reward: { barley: 3 } },
  { id: 'c18', unlock: 'families', ref: 'Genesis 5:5', q: 'How many years did Adam live in all?', choices: ['130', '800', '930', '969'], answer: 2, reward: { stone: 4 } },
  { id: 'c19', unlock: 'families', ref: 'Genesis 5:24', q: 'Who “walked with God: and he was not; for God took him”?', choices: ['Seth', 'Enoch', 'Methuselah', 'Noah'], answer: 1, reward: { wood: 5 } },
  { id: 'c20', unlock: 'families', ref: 'Genesis 5:27', q: 'Who lived the longest of anyone in Genesis 5?', choices: ['Adam', 'Jared', 'Methuselah', 'Lamech'], answer: 2, reward: { wheat: 3 } },
  { id: 'c21', unlock: 'brothers', ref: 'Jubilees 4:1 (Ethiopian Bible)', tradition: true, q: 'According to the Book of Jubilees, what was the name of the daughter born after Abel?', choices: ['Azura', 'Awan', 'Naamah', 'Adah'], answer: 1, reward: { wood: 3 } },
  { id: 'c23', unlock: 'enosh', ref: 'Genesis 4:26', q: 'In the days of Enos (Enosh), what did people begin to do?', choices: ['Build cities', 'Call upon the name of the LORD', 'Plant vineyards', 'Make bronze tools'], answer: 1, reward: { stone: 3 } },
  { id: 'c24', unlock: 'enosh', ref: 'Genesis 5:6', q: 'How old was Seth when his son Enos was born?', choices: ['65', '105', '130', '187'], answer: 1, reward: { wood: 3 } },
  { id: 'c25', unlock: 'generations', ref: 'Genesis 5:12–15', q: 'Who was the father of Jared?', choices: ['Cainan', 'Enos', 'Mahalaleel', 'Enoch'], answer: 2, reward: { wheat: 3 } },
  { id: 'c33', unlock: 'generations', ref: 'Jubilees 4:13', tradition: true, q: 'According to the Book of Jubilees, what was the name of Enosh’s wife?', choices: ['Azura', 'Noam', 'Dinah', 'Edna'], answer: 1, reward: { barley: 3 } },
  { id: 'c26', unlock: 'enoch', ref: 'Genesis 5:22', q: 'Genesis says that after Methuselah was born, Enoch…', choices: ['went to the land of Nod', 'walked with God', 'built a city', 'became a shepherd'], answer: 1, reward: { stone: 3 } },
  { id: 'c27', unlock: 'enoch', ref: 'Jubilees 4:17', tradition: true, q: 'According to the Book of Jubilees, Enoch was the first person to learn what?', choices: ['Writing', 'Metalworking', 'Farming', 'Music'], answer: 0, reward: { wood: 3 } },
  { id: 'c28', unlock: 'adam', ref: 'Genesis 5:5', q: 'How many years did Adam live?', choices: ['777', '912', '930', '969'], answer: 2, reward: { stone: 3 } },
  { id: 'c29', unlock: 'adam', ref: 'Genesis 5:24', q: 'What happened to Enoch at the end of his days on earth?', choices: ['He died and was buried', 'God took him', 'He went to the land of Nod', 'He became a king'], answer: 1, reward: { wheat: 3 } },
  { id: 'c32', unlock: 'adam', ref: 'Jubilees 4:29', tradition: true, q: 'According to the Book of Jubilees, where was Adam buried?', choices: ['In the land of his creation', 'In the garden of Eden', 'In the land of Nod', 'By the river Euphrates'], answer: 0, reward: { wood: 3 } },
  { id: 'c30', unlock: 'noah', ref: 'Genesis 5:29', q: 'Why did Lamech name his son Noah?', choices: ['He would build a city', 'He would comfort them in their work and toil', 'He was born in a flood', 'He was the firstborn of Adam'], answer: 1, reward: { barley: 3 } },
  { id: 'c31', unlock: 'noah', ref: 'Genesis 5:27', q: 'Who lived longest of all the people in Genesis 5?', choices: ['Adam', 'Jared', 'Methuselah', 'Noah'], answer: 2, reward: { wheat: 3 } },
  { id: 'c34', unlock: 'wickedness', ref: 'Genesis 6:8', q: 'Who found grace in the eyes of the LORD?', choices: ['Enoch', 'Noah', 'Lamech', 'Methuselah'], answer: 1, reward: { wheat: 3 } },
  { id: 'c35', unlock: 'wickedness', ref: 'Genesis 6:11', q: 'Genesis 6:11 says the earth was filled with what?', choices: ['Water', 'Violence', 'Gold', 'Cities'], answer: 1, reward: { stone: 3 } },
  { id: 'c41', unlock: 'wickedness', ref: 'Jubilees 4:33', tradition: true, q: 'According to the Book of Jubilees, what was the name of Noah’s wife?', choices: ['Emzara', 'Edna', 'Naamah', 'Azura'], answer: 0, reward: { barley: 3 } },
  { id: 'c36', unlock: 'arkcommand', ref: 'Genesis 6:14', q: 'What wood did God tell Noah to make the ark from?', choices: ['Cedar', 'Oak', 'Gopher wood', 'Acacia'], answer: 2, reward: { wood: 4 } },
  { id: 'c37', unlock: 'arkcommand', ref: 'Genesis 6:15', q: 'How long was the ark?', choices: ['50 cubits', '100 cubits', '300 cubits', '1,000 cubits'], answer: 2, reward: { wood: 4 } },
  { id: 'c40', unlock: 'arkcommand', ref: '1 Enoch 10:1', tradition: true, q: 'In the First Book of Enoch, which angel was sent to warn Noah of the flood?', choices: ['Michael', 'Gabriel', 'Uriel', 'Raphael'], answer: 2, reward: { stone: 3 } },
  { id: 'c38', unlock: 'ark', ref: 'Genesis 6:16', q: 'How many stories (decks) did the ark have?', choices: ['One', 'Two', 'Three', 'Seven'], answer: 2, reward: { wood: 4 } },
  { id: 'c39', unlock: 'ark', ref: 'Genesis 5:32', q: 'Who were Noah’s three sons?', choices: ['Cain, Abel and Seth', 'Shem, Ham and Japheth', 'Jabal, Jubal and Tubal-cain', 'Enos, Cainan and Jared'], answer: 1, reward: { wheat: 3 } },
  { id: 'c42', unlock: 'animals', ref: 'Genesis 7:2', q: 'How did the clean beasts go into the ark?', choices: ['By twos', 'By sevens', 'By tens', 'One of each'], answer: 1, reward: { wheat: 3 } },
  { id: 'c43', unlock: 'animals', ref: 'Genesis 7:12', q: 'How long did the rain fall upon the earth?', choices: ['Seven days', 'Forty days and forty nights', 'A hundred and fifty days', 'A whole year'], answer: 1, reward: { barley: 3 } },
  { id: 'c46', unlock: 'animals', ref: 'Genesis 7:16', q: 'Who shut Noah in the ark?', choices: ['Noah himself', 'His sons', 'The LORD', 'Methuselah'], answer: 2, reward: { wood: 3 } },
  { id: 'c44', unlock: 'covenant', ref: 'Genesis 9:13', q: 'What did God set in the cloud as the token of his covenant?', choices: ['A star', 'His bow (the rainbow)', 'A dove', 'An olive branch'], answer: 1, reward: { stone: 3 } },
  { id: 'c45', unlock: 'covenant', ref: 'Genesis 8:11', q: 'What did the dove bring back to Noah in her mouth?', choices: ['A fig', 'An olive leaf', 'A stone', 'A feather'], answer: 1, reward: { wood: 3 } },
  { id: 'c47', unlock: 'covenant', ref: 'Genesis 8:4', q: 'Where did the ark come to rest?', choices: ['Mount Sinai', 'The mountains of Ararat', 'Mount Carmel', 'The Mount of Olives'], answer: 1, reward: { stone: 3 } },
  { id: 'c48', unlock: 'covenant', ref: 'Jubilees 5:28', tradition: true, q: 'According to the Book of Jubilees, on which mountain of Ararat did the ark rest?', choices: ['Lubar', 'Hermon', 'Sinai', 'Zion'], answer: 0, reward: { wheat: 3 } },
  { id: 'c49', unlock: 'inark', ref: 'Genesis 7:24', q: 'How many days did the waters prevail upon the earth?', choices: ['40', '100', '150', '365'], answer: 2, reward: { wheat: 3 } },
  { id: 'c50', unlock: 'inark', ref: 'Genesis 8:6–7', q: 'What was the first bird Noah sent out of the window?', choices: ['A dove', 'A raven', 'An eagle', 'A sparrow'], answer: 1, reward: { barley: 3 } },
  { id: 'c22', unlock: 'brothers', ref: 'Genesis 5:4', q: 'Genesis names three of Adam’s sons: Cain, Abel and Seth. What else does Genesis 5:4 say Adam had?', choices: ['No other children', 'Sons and daughters', 'One daughter only', 'Twelve sons'], answer: 1, reward: { wheat: 3 } },
];

const POINTS = { first: 10, retry: 5 }; // knowledge points: right the first time, or after a wrong try

module.exports = { ENTRIES, TIMELINE, CHALLENGES, POINTS };
