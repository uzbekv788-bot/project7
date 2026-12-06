import type { L } from "@/lib/i18n";
import type { GameId } from "./types";

/**
 * Greek location encyclopedia. Not a map: the Greek games never present a
 * consistent geography, so places are described, not plotted.
 *
 * `nature` says what the place is outside the games:
 *  - "real"   — a real place (city, region, sea, mountain)
 *  - "myth"   — a place from Greek myth or ancient literature
 *  - "game"   — created for the series (may borrow a mythic name)
 */
export type PlaceNature = "real" | "myth" | "game";
export type PlaceGroup = "hellas" | "seas" | "olympus" | "underworld" | "beyond";

export interface GreekPlace {
  id: string;
  name: L;
  nature: PlaceNature;
  group: PlaceGroup;
  games: GameId[];
  inGame: L;
  outside: L;
  events?: string[];
  characters?: string[];
  /** Media id of a public-domain photo or artwork. */
  image?: string;
}

export const placeGroups: { id: PlaceGroup; name: L }[] = [
  { id: "hellas", name: { ru: "Эллада", en: "Hellas" } },
  { id: "seas", name: { ru: "Моря и острова", en: "Seas and islands" } },
  { id: "olympus", name: { ru: "Олимп", en: "Olympus" } },
  { id: "underworld", name: { ru: "Подземный мир", en: "The Underworld" } },
  { id: "beyond", name: { ru: "Края мира", en: "The edges of the world" } },
];

export const greekPlaces: GreekPlace[] = [
  {
    id: "sparta",
    name: { ru: "Спарта", en: "Sparta" },
    nature: "real",
    group: "hellas",
    games: ["sons", "ghost", "gow2"],
    inGame: {
      ru: "Родина Кратоса и Деймоса. В Ghost of Sparta Кратос возвращается сюда в поисках брата; в God of War II солдат сообщает ему, что Зевс разрушил Спарту.",
      en: "The home of Kratos and Deimos. In Ghost of Sparta Kratos returns here searching for his brother; in God of War II a soldier tells him that Zeus has destroyed Sparta.",
    },
    outside: {
      ru: "Реальный полис в Лаконии на реке Эврот, знаменитый суровым воспитанием мальчиков — агогэ. В отличие от игры, Спарту не разрушали боги: город существует и сегодня.",
      en: "A real city-state in Laconia on the river Eurotas, famous for its harsh upbringing of boys, the agoge. Unlike in the game, no god destroyed Sparta: the town still exists today.",
    },
    events: ["spartan-youth", "deimos-taken", "ghost-of-sparta"],
    characters: ["kratos", "deimos", "callisto"],
    image: "sparta-map",
  },
  {
    id: "laconia",
    name: { ru: "Лакония", en: "Laconia" },
    nature: "real",
    group: "hellas",
    games: ["sons"],
    inGame: {
      ru: "В Sons of Sparta юные Кратос и Деймос обыскивают Лаконию в поисках пропавшего товарища.",
      en: "In Sons of Sparta the young Kratos and Deimos search Laconia for a missing comrade.",
    },
    outside: {
      ru: "Историческая область на юго-востоке Пелопоннеса со столицей в Спарте. От её названия происходит слово «лаконичный».",
      en: "A historical region in the south-east Peloponnese with Sparta as its capital. It gave English the word 'laconic'.",
    },
    events: ["spartan-youth"],
    characters: ["kratos", "deimos"],
  },
  {
    id: "athens",
    name: { ru: "Афины", en: "Athens" },
    nature: "real",
    group: "hellas",
    games: ["gow2005"],
    inGame: {
      ru: "Арес осаждает город Афины. Кратос ищет здесь Оракула и в финале убивает Ареса Клинком богов — гигантским мечом, служившим мостом в город.",
      en: "Ares besieges Athens. Kratos seeks the Oracle here and finally kills Ares with the Blade of the Gods, a giant sword that served as a bridge into the city.",
    },
    outside: {
      ru: "Город, посвящённый Афине. Её главный храм — Парфенон на Акрополе — построен в V веке до н. э.",
      en: "The city dedicated to Athena. Her chief temple, the Parthenon on the Acropolis, was built in the 5th century BC.",
    },
    events: ["kill-ares"],
    characters: ["ares", "athena"],
    image: "parthenon",
  },
  {
    id: "attica",
    name: { ru: "Аттика", en: "Attica" },
    nature: "real",
    group: "hellas",
    games: ["chains"],
    inGame: {
      ru: "Chains of Olympus начинается с обороны Аттики от персидского войска.",
      en: "Chains of Olympus opens with the defence of Attica against a Persian army.",
    },
    outside: {
      ru: "Полуостров вокруг Афин. Персы действительно вторгались в Аттику в 490 и 480 годах до н. э.",
      en: "The peninsula around Athens. The Persians really did invade Attica in 490 and 480 BC.",
    },
    events: ["chains"],
    characters: ["persian-king"],
  },
  {
    id: "delphi",
    name: { ru: "Дельфы", en: "Delphi" },
    nature: "real",
    group: "hellas",
    games: ["ascension"],
    inGame: {
      ru: "В храме Дельф Кратос спасает оракула Алетейю от Кастора и Поллукса. Перед смертью она направляет его на Делос.",
      en: "In the Temple of Delphi Kratos rescues the Oracle Aletheia from Castor and Pollux. Dying, she sends him to Delos.",
    },
    outside: {
      ru: "Святилище Аполлона на склоне Парнаса, где пророчествовала пифия. Греки считали Дельфы «пупом земли».",
      en: "Apollo's sanctuary on the slopes of Parnassus, where the Pythia prophesied. The Greeks called Delphi the 'navel of the world'.",
    },
    events: ["furies"],
    characters: ["castor-pollux"],
    image: "delphi-photo",
  },
  {
    id: "kirra",
    name: { ru: "Кирра", en: "Kirra" },
    nature: "real",
    group: "hellas",
    games: ["ascension"],
    inGame: {
      ru: "Деревня, где Оркос объясняет Кратосу, что его видения — иллюзии Фурий.",
      en: "The village where Orkos explains that Kratos's visions are the Furies' illusions.",
    },
    outside: {
      ru: "Кирра — древняя гавань у Коринфского залива, служившая портом для паломников в Дельфы.",
      en: "Kirrha was an ancient harbour on the Gulf of Corinth that served pilgrims bound for Delphi.",
    },
    events: ["furies"],
    characters: ["orkos"],
  },
  {
    id: "desert-of-lost-souls",
    name: { ru: "Пустыня потерянных душ", en: "Desert of Lost Souls" },
    nature: "game",
    group: "beyond",
    games: ["gow2005"],
    inGame: {
      ru: "Пустыня, через которую Кратос идёт к титану Кроносу и храму Пандоры.",
      en: "The desert Kratos crosses to reach the Titan Cronos and Pandora's Temple.",
    },
    outside: { ru: "Создана для игры.", en: "Created for the game." },
    events: ["pandora-box"],
  },
  {
    id: "pandoras-temple",
    name: { ru: "Храм Пандоры", en: "Pandora's Temple" },
    nature: "game",
    group: "beyond",
    games: ["gow2005"],
    inGame: {
      ru: "Храм, прикованный к спине титана Кроноса. Кратос три дня взбирается к нему и проходит ловушки архитектора Пафоса Вердеса III.",
      en: "A temple chained to the back of the Titan Cronos. Kratos climbs for three days to reach it and survives the traps of the architect Pathos Verdes III.",
    },
    outside: {
      ru: "Создан для игры. В мифе Пандора — первая женщина, а «ящик» был сосудом (пифосом).",
      en: "Created for the game. In myth Pandora is the first woman, and the 'box' was a jar (pithos).",
    },
    events: ["pandora-box"],
    characters: ["cronos", "pandora"],
  },
  {
    id: "aegean",
    name: { ru: "Эгейское море", en: "Aegean Sea" },
    nature: "real",
    group: "seas",
    games: ["gow2005"],
    inGame: {
      ru: "Первая сцена God of War: Кратос сражается с Гидрой на тонущих кораблях.",
      en: "The first scene of God of War: Kratos fights the Hydra on sinking ships.",
    },
    outside: {
      ru: "Море между Грецией и Малой Азией. По преданию, названо в честь царя Эгея, отца Тесея.",
      en: "The sea between Greece and Asia Minor, said to be named after King Aegeus, father of Theseus.",
    },
    events: ["hydra"],
    characters: ["hydra", "poseidon"],
  },
  {
    id: "rhodes",
    name: { ru: "Родос", en: "Rhodes" },
    nature: "real",
    group: "seas",
    games: ["gow2"],
    inGame: {
      ru: "Кратос ведёт спартанцев на Родос; Зевс оживляет Колосса, а затем убивает Кратоса.",
      en: "Kratos leads the Spartans against Rhodes; Zeus animates the Colossus and then kills Kratos.",
    },
    outside: {
      ru: "Остров в Эгейском море. Его Колосс — статуя Гелиоса работы Хареса Линдского — был одним из семи чудес света и простоял около полувека.",
      en: "An island in the Aegean. Its Colossus, a statue of Helios by Chares of Lindos, was one of the Seven Wonders and stood for about half a century.",
    },
    events: ["rhodes"],
    characters: ["colossus", "zeus"],
    image: "colossus-barclay",
  },
  {
    id: "atlantis",
    name: { ru: "Атлантида", en: "Atlantis" },
    nature: "myth",
    group: "seas",
    games: ["ghost"],
    inGame: {
      ru: "Город Посейдона, где Кратос находит мать. Освободив титаниду Теру, он вызывает извержение, и Атлантида уходит под воду.",
      en: "Poseidon's city, where Kratos finds his mother. Freeing the Titan Thera, he triggers an eruption that sinks Atlantis.",
    },
    outside: {
      ru: "Атлантида — не народный миф, а рассказ Платона из диалогов «Тимей» и «Критий» (IV век до н. э.) о могущественном острове, поглощённом морем.",
      en: "Atlantis is not a folk myth but Plato's tale in the Timaeus and Critias (4th century BC) of a mighty island swallowed by the sea.",
    },
    events: ["ghost-of-sparta"],
    characters: ["callisto", "scylla", "poseidon"],
    image: "atlantis-kircher",
  },
  {
    id: "delos",
    name: { ru: "Делос", en: "Delos" },
    nature: "real",
    group: "seas",
    games: ["ascension"],
    inGame: {
      ru: "Остров, где Кратос добывает Глаза истины, развеивающие иллюзии Фурий.",
      en: "The island where Kratos recovers the Eyes of Truth, which dispel the Furies' illusions.",
    },
    outside: {
      ru: "Остров в Кикладах, по мифу — место рождения Аполлона и Артемиды.",
      en: "An island in the Cyclades, in myth the birthplace of Apollo and Artemis.",
    },
    events: ["furies"],
  },
  {
    id: "methana",
    name: { ru: "Вулкан Метана", en: "Methana volcano" },
    nature: "real",
    group: "seas",
    games: ["ghost"],
    inGame: {
      ru: "Под вулканом заточена титанида Тера.",
      en: "The Titan Thera is imprisoned beneath the volcano.",
    },
    outside: {
      ru: "Метана — вулканический полуостров в Сароническом заливе.",
      en: "Methana is a volcanic peninsula in the Saronic Gulf.",
    },
    events: ["ghost-of-sparta"],
  },
  {
    id: "island-of-creation",
    name: { ru: "Остров Творения", en: "Island of Creation" },
    nature: "game",
    group: "beyond",
    games: ["gow2"],
    inGame: {
      ru: "Остров на краю мира, где живут Сёстры Судьбы. На подступах — Кони времени, ловушки и соперники Кратоса: Тесей, Персей, Эвриала, Икар.",
      en: "An island at the edge of the world, home of the Sisters of Fate. Its approaches hold the Steeds of Time, traps and Kratos's rivals: Theseus, Perseus, Euryale and Icarus.",
    },
    outside: {
      ru: "Создан для игры. В мифах мойры не живут на отдельном острове.",
      en: "Created for the game. In myth the Moirai do not live on an island of their own.",
    },
    events: ["sisters-of-fate"],
    characters: ["sisters-of-fate", "theseus", "perseus", "euryale", "icarus"],
  },
  {
    id: "lair-of-typhon",
    name: { ru: "Логово Тифона", en: "Lair of Typhon" },
    nature: "game",
    group: "beyond",
    games: ["gow2"],
    inGame: {
      ru: "Заснеженная гора — тюрьма титанов Тифона и Прометея.",
      en: "A snow-capped mountain that imprisons the Titans Typhon and Prometheus.",
    },
    outside: {
      ru: "Создано для игры. В мифе Прометей прикован к скале Кавказа, а Тифон погребён под Этной.",
      en: "Created for the game. In myth Prometheus is chained to a crag in the Caucasus, and Typhon is buried under Etna.",
    },
    events: ["sisters-of-fate"],
    characters: ["typhon", "prometheus"],
    image: "prometheus-kylix",
  },
  {
    id: "mount-olympus",
    name: { ru: "Гора Олимп", en: "Mount Olympus" },
    nature: "real",
    group: "olympus",
    games: ["gow2", "gow3"],
    inGame: {
      ru: "Обитель богов. В God of War III титаны штурмуют гору, а Кратос поднимается к вершине, убивая богов одного за другим.",
      en: "The home of the gods. In God of War III the Titans storm the mountain, and Kratos climbs to the summit, killing the gods one by one.",
    },
    outside: {
      ru: "Высочайшая гора Греции (около 2918 м) на границе Фессалии и Македонии. Древние греки считали её обителью богов.",
      en: "Greece's highest mountain (about 2,918 m), on the border of Thessaly and Macedonia. The ancient Greeks held it to be the home of the gods.",
    },
    events: ["olympus-assault", "olympus-falls", "zeus-death"],
    characters: ["zeus", "poseidon", "helios", "hermes"],
    image: "olympus-photo",
  },
  {
    id: "olympia",
    name: { ru: "Олимпия", en: "Olympia" },
    nature: "real",
    group: "olympus",
    games: ["gow3"],
    inGame: {
      ru: "В God of War III город Олимпия лежит на склонах горы Олимп.",
      en: "In God of War III the city of Olympia lies on the slopes of Mount Olympus.",
    },
    outside: {
      ru: "Реальная Олимпия — святилище Зевса в Элиде на Пелопоннесе, родина Олимпийских игр, далеко от горы Олимп. Игра соединяет их.",
      en: "The real Olympia is a sanctuary of Zeus in Elis in the Peloponnese, birthplace of the Olympic Games, far from Mount Olympus. The game merges the two.",
    },
  },
  {
    id: "palace-of-the-gods",
    name: { ru: "Дворец богов", en: "Palace of the Gods" },
    nature: "game",
    group: "olympus",
    games: ["gow3"],
    inGame: {
      ru: "Дом олимпийцев с Форумом, садами Геры и покоями Афродиты и Посейдона. Здесь Кратос убивает Геракла и Геру.",
      en: "The Olympians' home, with the Forum, Hera's Gardens and the chambers of Aphrodite and Poseidon. Kratos kills Hercules and Hera here.",
    },
    outside: {
      ru: "В мифах боги живут в чертогах на Олимпе, построенных Гефестом, но плана дворца мифы не дают.",
      en: "In myth the gods live in halls on Olympus built by Hephaestus, but no plan of a palace is given.",
    },
    events: ["olympus-falls", "cronos-hephaestus-hera"],
    characters: ["hera", "hercules", "aphrodite"],
  },
  {
    id: "labyrinth",
    name: { ru: "Лабиринт", en: "The Labyrinth" },
    nature: "myth",
    group: "olympus",
    games: ["gow3"],
    inGame: {
      ru: "Гигантская воздушная головоломка Дедала, где Зевс спрятал Пандору в пещерах Олимпа.",
      en: "Daedalus's vast aerial puzzle in which Zeus hid Pandora in the Caverns of Olympus.",
    },
    outside: {
      ru: "Мифический Лабиринт стоял на Крите: Дедал построил его для царя Миноса, чтобы заточить Минотавра.",
      en: "The mythic Labyrinth stood on Crete: Daedalus built it for King Minos to imprison the Minotaur.",
    },
    characters: ["daedalus", "pandora"],
  },
  {
    id: "underworld",
    name: { ru: "Подземный мир (Аид)", en: "The Underworld (Hades)" },
    nature: "myth",
    group: "underworld",
    games: ["gow2005", "chains", "gow2", "gow3"],
    inGame: {
      ru: "Царство Аида, разделённое рекой Стикс. Кратос выбирается отсюда после смерти от руки Ареса, а в God of War III убивает здесь Аида.",
      en: "Hades's realm, divided by the river Styx. Kratos climbs out of it after Ares kills him, and in God of War III he kills Hades here.",
    },
    outside: {
      ru: "Мир мёртвых в греческом мифе. Его реки — Стикс, Ахерон, Лета, Коцит и Флегетон; души переправляет Харон.",
      en: "The world of the dead in Greek myth. Its rivers are the Styx, Acheron, Lethe, Cocytus and Phlegethon; Charon ferries the souls.",
    },
    events: ["pandora-box", "underworld"],
    characters: ["hades", "persephone", "charon", "peirithous"],
    image: "charon-lekythos",
  },
  {
    id: "tartarus",
    name: { ru: "Тартар", en: "Tartarus" },
    nature: "myth",
    group: "underworld",
    games: ["chains", "gow2", "gow3"],
    inGame: {
      ru: "Тюрьма глубоко под Подземным миром, куда был изгнан Кронос. Сюда Кратос падает вместе с Икаром и сюда же отправляется за камнем Омфал.",
      en: "The prison deep beneath the Underworld where Cronos was banished. Kratos falls here with Icarus and returns for the Omphalos Stone.",
    },
    outside: {
      ru: "Бездна, лежащая под Аидом так же глубоко, как небо над землёй. Зевс заключил туда титанов после Титаномахии.",
      en: "An abyss as far below Hades as the sky is above the earth. Zeus imprisoned the Titans there after the Titanomachy.",
    },
    events: ["cronos-hephaestus-hera"],
    characters: ["cronos", "icarus"],
  },
  {
    id: "elysium",
    name: { ru: "Элизиум", en: "Elysium" },
    nature: "myth",
    group: "underworld",
    games: ["chains"],
    inGame: {
      ru: "Здесь Кратос встречает дочь Каллиопу и отказывается от неё, чтобы спасти мир.",
      en: "Here Kratos finds his daughter Calliope and gives her up to save the world.",
    },
    outside: {
      ru: "Елисейские поля — блаженный край для героев и праведников.",
      en: "The Elysian Fields, a blessed land for heroes and the righteous.",
    },
    events: ["chains"],
    characters: ["calliope", "persephone"],
  },
  {
    id: "temple-of-persephone",
    name: { ru: "Храм Персефоны", en: "Temple of Persephone" },
    nature: "game",
    group: "underworld",
    games: ["chains"],
    inGame: {
      ru: "Здесь Персефона предлагает Кратосу остаться с дочерью, а затем раскрывает замысел уничтожить Столп мира.",
      en: "Here Persephone offers Kratos the chance to stay with his daughter, then reveals her plan to destroy the Pillar of the World.",
    },
    outside: { ru: "Создан для игры.", en: "Created for the game." },
    events: ["chains"],
    characters: ["persephone", "atlas"],
  },
  {
    id: "pillar-of-the-world",
    name: { ru: "Столп мира", en: "Pillar of the World" },
    nature: "game",
    group: "underworld",
    games: ["chains", "gow2"],
    inGame: {
      ru: "Опора, на которой держится мир. Атлас пытается её разрушить; в наказание Кратос приковывает его держать небесный свод.",
      en: "The support that holds up the world. Atlas tries to destroy it; as punishment Kratos chains him to hold up the heavens.",
    },
    outside: {
      ru: "В мифе Атлас держит небо на плечах по воле Зевса, на западном краю мира.",
      en: "In myth Atlas holds up the sky on his shoulders at Zeus's command, at the western edge of the world.",
    },
    events: ["chains"],
    characters: ["atlas"],
  },
  {
    id: "domain-of-death",
    name: { ru: "Владения Смерти", en: "Domain of Death" },
    nature: "game",
    group: "underworld",
    games: ["ghost"],
    inGame: {
      ru: "Царство Танатоса, где годами томился Деймос.",
      en: "Thanatos's realm, where Deimos was held for years.",
    },
    outside: {
      ru: "Создано для игры. В мифе Танатос — брат Гипноса, своего царства у него нет.",
      en: "Created for the game. In myth Thanatos is the brother of Hypnos and has no realm of his own.",
    },
    events: ["ghost-of-sparta"],
    characters: ["thanatos", "deimos"],
  },
  {
    id: "prison-of-the-damned",
    name: { ru: "Тюрьма проклятых", en: "Prison of the Damned" },
    nature: "game",
    group: "underworld",
    games: ["ascension"],
    inGame: {
      ru: "Окаменевшее тело гекатонхейра Эгеона, превращённое Фуриями в тюрьму. Здесь Кратос проводит недели в плену.",
      en: "The petrified body of the Hecatonchires Aegaeon, made into a prison by the Furies. Kratos spends weeks captive here.",
    },
    outside: {
      ru: "В мифе гекатонхейры — сторукие великаны, сражавшиеся на стороне Зевса против титанов.",
      en: "In myth the Hecatoncheires are hundred-handed giants who fought for Zeus against the Titans.",
    },
    events: ["furies"],
    characters: ["furies"],
  },
];

export const placeById = Object.fromEntries(greekPlaces.map((p) => [p.id, p])) as Record<string, GreekPlace>;
