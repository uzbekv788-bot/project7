import type { L } from "@/lib/i18n";
import type { GameId } from "./types";

/**
 * Greek location encyclopedia. The Greek games never present one consistent
 * geography, so places are described rather than plotted.
 */
export type PlaceGroup = "hellas" | "seas" | "olympus" | "underworld" | "beyond";

export interface GreekPlace {
  id: string;
  name: L;
  group: PlaceGroup;
  games: GameId[];
  inGame: L;
  /** How the original myth tells it, where that adds something. */
  myth?: L;
  events?: string[];
  characters?: string[];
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
    group: "hellas",
    games: ["sons", "ghost", "gow2"],
    inGame: {
      ru: "Родина Кратоса и Деймоса. В Ghost of Sparta Кратос возвращается сюда в поисках брата; в God of War II солдат сообщает ему, что Зевс разрушил Спарту.",
      en: "The home of Kratos and Deimos. In Ghost of Sparta Kratos returns here searching for his brother; in God of War II a soldier tells him that Zeus has destroyed Sparta.",
    },
    myth: {
      ru: "В мифах Спартой правил царь Менелай, муж Елены Прекрасной.",
      en: "In myth Sparta was ruled by King Menelaus, husband of Helen.",
    },
    events: ["spartan-youth", "deimos-taken", "ghost-of-sparta"],
    characters: ["kratos", "deimos", "callisto"],
  },
  {
    id: "laconia",
    name: { ru: "Лакония", en: "Laconia" },
    group: "hellas",
    games: ["sons"],
    inGame: {
      ru: "В Sons of Sparta юные Кратос и Деймос обыскивают Лаконию в поисках пропавшего товарища.",
      en: "In Sons of Sparta the young Kratos and Deimos search Laconia for a missing comrade.",
    },
    events: ["spartan-youth"],
    characters: ["kratos", "deimos"],
  },
  {
    id: "athens",
    name: { ru: "Афины", en: "Athens" },
    group: "hellas",
    games: ["gow2005"],
    inGame: {
      ru: "Арес осаждает город Афины. Кратос ищет здесь Оракула и в финале убивает Ареса Клинком богов — гигантским мечом, служившим мостом в город.",
      en: "Ares besieges Athens. Kratos seeks the Oracle here and finally kills Ares with the Blade of the Gods, a giant sword that served as a bridge into the city.",
    },
    myth: {
      ru: "По мифу, Афина и Посейдон спорили за покровительство городу. Афина подарила жителям оливу и победила.",
      en: "In myth Athena and Poseidon competed to be the city's patron. Athena gave its people the olive tree and won.",
    },
    events: ["kill-ares"],
    characters: ["ares", "athena"],
  },
  {
    id: "attica",
    name: { ru: "Аттика", en: "Attica" },
    group: "hellas",
    games: ["chains"],
    inGame: {
      ru: "Chains of Olympus начинается с обороны Аттики от персидского войска.",
      en: "Chains of Olympus opens with the defence of Attica against a Persian army.",
    },
    events: ["chains"],
    characters: ["persian-king"],
  },
  {
    id: "delphi",
    name: { ru: "Дельфы", en: "Delphi" },
    group: "hellas",
    games: ["ascension"],
    inGame: {
      ru: "В храме Дельф Кратос спасает оракула Алетейю от Кастора и Поллукса. Перед смертью она направляет его на Делос.",
      en: "In the Temple of Delphi Kratos rescues the Oracle Aletheia from Castor and Pollux. Dying, she sends him to Delos.",
    },
    myth: {
      ru: "По мифу, Зевс выпустил двух орлов с разных концов света, и они встретились над Дельфами — «пупом земли». Здесь пророчествовал оракул Аполлона.",
      en: "In myth Zeus released two eagles from opposite ends of the world, and they met over Delphi, the 'navel of the earth'. Apollo's oracle prophesied here.",
    },
    events: ["furies"],
    characters: ["castor-pollux"],
  },
  {
    id: "kirra",
    name: { ru: "Кирра", en: "Kirra" },
    group: "hellas",
    games: ["ascension"],
    inGame: {
      ru: "Деревня, где Оркос объясняет Кратосу, что его видения — иллюзии Фурий.",
      en: "The village where Orkos explains that Kratos's visions are the Furies' illusions.",
    },
    events: ["furies"],
    characters: ["orkos"],
  },
  {
    id: "desert-of-lost-souls",
    name: { ru: "Пустыня потерянных душ", en: "Desert of Lost Souls" },
    group: "beyond",
    games: ["gow2005"],
    inGame: {
      ru: "Пустыня, через которую Кратос идёт к титану Кроносу и храму Пандоры.",
      en: "The desert Kratos crosses to reach the Titan Cronos and Pandora's Temple.",
    },
    events: ["pandora-box"],
  },
  {
    id: "pandoras-temple",
    name: { ru: "Храм Пандоры", en: "Pandora's Temple" },
    group: "beyond",
    games: ["gow2005"],
    inGame: {
      ru: "Храм, прикованный к спине титана Кроноса. Кратос три дня взбирается к нему и проходит ловушки архитектора Пафоса Вердеса III.",
      en: "A temple chained to the back of the Titan Cronos. Kratos climbs for three days to reach it and survives the traps of the architect Pathos Verdes III.",
    },
    myth: {
      ru: "В мифе Пандора — первая женщина, а её «ящик» был сосудом (пифосом).",
      en: "In myth Pandora is the first woman, and her 'box' was a jar (a pithos).",
    },
    events: ["pandora-box"],
    characters: ["cronos", "pandora"],
  },
  {
    id: "aegean",
    name: { ru: "Эгейское море", en: "Aegean Sea" },
    group: "seas",
    games: ["gow2005"],
    inGame: {
      ru: "Первая сцена God of War: Кратос сражается с Гидрой на тонущих кораблях.",
      en: "The first scene of God of War: Kratos fights the Hydra on sinking ships.",
    },
    myth: {
      ru: "По преданию, море названо в честь царя Эгея, отца Тесея: он бросился в волны, решив, что сын погиб.",
      en: "Legend says the sea is named after King Aegeus, father of Theseus, who threw himself into the waves believing his son was dead.",
    },
    events: ["hydra"],
    characters: ["hydra", "poseidon"],
  },
  {
    id: "rhodes",
    name: { ru: "Родос", en: "Rhodes" },
    group: "seas",
    games: ["gow2"],
    inGame: {
      ru: "Кратос ведёт спартанцев на Родос; Зевс оживляет Колосса, а затем убивает Кратоса.",
      en: "Kratos leads the Spartans against Rhodes; Zeus animates the Colossus and then kills Kratos.",
    },
    myth: {
      ru: "По мифу, остров Родос поднялся из моря и стал владением бога солнца Гелиоса.",
      en: "In myth the island of Rhodes rose from the sea and became the domain of the sun god Helios.",
    },
    events: ["rhodes"],
    characters: ["colossus", "zeus"],
  },
  {
    id: "atlantis",
    name: { ru: "Атлантида", en: "Atlantis" },
    group: "seas",
    games: ["ghost"],
    inGame: {
      ru: "Город Посейдона, где Кратос находит мать. Освободив титаниду Теру, он вызывает извержение, и Атлантида уходит под воду.",
      en: "Poseidon's city, where Kratos finds his mother. Freeing the Titan Thera, he triggers an eruption that sinks Atlantis.",
    },
    myth: {
      ru: "Атлантиду описал Платон в диалогах «Тимей» и «Критий»: могущественный остров, поглощённый морем.",
      en: "Plato describes Atlantis in the Timaeus and Critias: a mighty island swallowed by the sea.",
    },
    events: ["ghost-of-sparta"],
    characters: ["callisto", "scylla", "poseidon"],
  },
  {
    id: "delos",
    name: { ru: "Делос", en: "Delos" },
    group: "seas",
    games: ["ascension"],
    inGame: {
      ru: "Остров, где Кратос добывает Глаза истины, развеивающие иллюзии Фурий.",
      en: "The island where Kratos recovers the Eyes of Truth, which dispel the Furies' illusions.",
    },
    myth: {
      ru: "По мифу, на Делосе родились Аполлон и Артемида.",
      en: "In myth Delos is the birthplace of Apollo and Artemis.",
    },
    events: ["furies"],
  },
  {
    id: "methana",
    name: { ru: "Вулкан Метана", en: "Methana volcano" },
    group: "seas",
    games: ["ghost"],
    inGame: {
      ru: "Под вулканом заточена титанида Тера.",
      en: "The Titan Thera is imprisoned beneath the volcano.",
    },
    events: ["ghost-of-sparta"],
  },
  {
    id: "island-of-creation",
    name: { ru: "Остров Творения", en: "Island of Creation" },
    group: "beyond",
    games: ["gow2"],
    inGame: {
      ru: "Остров на краю мира, где живут Сёстры Судьбы. На подступах — Кони времени, ловушки и соперники Кратоса: Тесей, Персей, Эвриала, Икар.",
      en: "An island at the edge of the world, home of the Sisters of Fate. Its approaches hold the Steeds of Time, traps and Kratos's rivals: Theseus, Perseus, Euryale and Icarus.",
    },
    myth: {
      ru: "В мифах мойры — Клото, Лахесис и Атропос — прядут, отмеряют и обрезают нить жизни.",
      en: "In myth the Moirai, Clotho, Lachesis and Atropos, spin, measure and cut the thread of life.",
    },
    events: ["sisters-of-fate"],
    characters: ["sisters-of-fate", "theseus", "perseus", "euryale", "icarus"],
  },
  {
    id: "lair-of-typhon",
    name: { ru: "Логово Тифона", en: "Lair of Typhon" },
    group: "beyond",
    games: ["gow2"],
    inGame: {
      ru: "Заснеженная гора — тюрьма титанов Тифона и Прометея.",
      en: "A snow-capped mountain that imprisons the Titans Typhon and Prometheus.",
    },
    myth: {
      ru: "В мифе Прометей прикован к скале Кавказа, а Тифона Зевс погребает под Этной.",
      en: "In myth Prometheus is chained to a rock in the Caucasus, and Zeus buries Typhon beneath Etna.",
    },
    events: ["sisters-of-fate"],
    characters: ["typhon", "prometheus"],
  },
  {
    id: "mount-olympus",
    name: { ru: "Гора Олимп", en: "Mount Olympus" },
    group: "olympus",
    games: ["gow2", "gow3"],
    inGame: {
      ru: "Обитель богов. В God of War III титаны штурмуют гору, а Кратос поднимается к вершине, убивая богов одного за другим.",
      en: "The home of the gods. In God of War III the Titans storm the mountain, and Kratos climbs to the summit, killing the gods one by one.",
    },
    myth: {
      ru: "В мифах — обитель олимпийских богов во главе с Зевсом.",
      en: "In myth, the home of the Olympian gods led by Zeus.",
    },
    events: ["olympus-assault", "olympus-falls", "zeus-death"],
    characters: ["zeus", "poseidon", "helios", "hermes"],
  },
  {
    id: "olympia",
    name: { ru: "Олимпия", en: "Olympia" },
    group: "olympus",
    games: ["gow3"],
    inGame: {
      ru: "В God of War III город Олимпия лежит на склонах горы Олимп.",
      en: "In God of War III the city of Olympia lies on the slopes of Mount Olympus.",
    },
    myth: {
      ru: "По преданию, игры в честь Зевса в Олимпии учредил Геракл.",
      en: "Legend says Heracles founded the games held in Zeus's honour at Olympia.",
    },
  },
  {
    id: "palace-of-the-gods",
    name: { ru: "Дворец богов", en: "Palace of the Gods" },
    group: "olympus",
    games: ["gow3"],
    inGame: {
      ru: "Дом олимпийцев с Форумом, садами Геры и покоями Афродиты и Посейдона. Здесь Кратос убивает Геракла и Геру.",
      en: "The Olympians' home, with the Forum, Hera's Gardens and the chambers of Aphrodite and Poseidon. Kratos kills Hercules and Hera here.",
    },
    myth: {
      ru: "В мифах боги живут в чертогах на Олимпе, построенных Гефестом.",
      en: "In myth the gods live in halls on Olympus built by Hephaestus.",
    },
    events: ["olympus-falls", "cronos-hephaestus-hera"],
    characters: ["hera", "hercules", "aphrodite"],
  },
  {
    id: "labyrinth",
    name: { ru: "Лабиринт", en: "The Labyrinth" },
    group: "olympus",
    games: ["gow3"],
    inGame: {
      ru: "Гигантская воздушная головоломка Дедала, где Зевс спрятал Пандору в пещерах Олимпа.",
      en: "Daedalus's vast aerial puzzle in which Zeus hid Pandora in the Caverns of Olympus.",
    },
    myth: {
      ru: "Мифический Лабиринт стоял на Крите: Дедал построил его для царя Миноса, чтобы заточить Минотавра.",
      en: "The mythic Labyrinth stood on Crete: Daedalus built it for King Minos to imprison the Minotaur.",
    },
    characters: ["daedalus", "pandora"],
  },
  {
    id: "underworld",
    name: { ru: "Подземный мир (Аид)", en: "The Underworld (Hades)" },
    group: "underworld",
    games: ["gow2005", "chains", "gow2", "gow3"],
    inGame: {
      ru: "Царство Аида, разделённое рекой Стикс. Кратос выбирается отсюда после смерти от руки Ареса, а в God of War III убивает здесь Аида.",
      en: "Hades's realm, divided by the river Styx. Kratos climbs out of it after Ares kills him, and in God of War III he kills Hades here.",
    },
    myth: {
      ru: "Реки мира мёртвых — Стикс, Ахерон, Лета, Коцит и Флегетон; души через них переправляет Харон.",
      en: "The rivers of the dead are the Styx, Acheron, Lethe, Cocytus and Phlegethon; Charon ferries souls across.",
    },
    events: ["pandora-box", "underworld"],
    characters: ["hades", "persephone", "charon", "peirithous"],
  },
  {
    id: "tartarus",
    name: { ru: "Тартар", en: "Tartarus" },
    group: "underworld",
    games: ["chains", "gow2", "gow3"],
    inGame: {
      ru: "Тюрьма глубоко под Подземным миром, куда был изгнан Кронос. Сюда Кратос падает вместе с Икаром и сюда же отправляется за камнем Омфал.",
      en: "The prison deep beneath the Underworld where Cronos was banished. Kratos falls here with Icarus and returns for the Omphalos Stone.",
    },
    myth: {
      ru: "Бездна, лежащая под Аидом так же глубоко, как небо над землёй. Зевс заключил туда титанов после Титаномахии.",
      en: "An abyss as far below Hades as the sky is above the earth. Zeus imprisoned the Titans there after the Titanomachy.",
    },
    events: ["cronos-hephaestus-hera"],
    characters: ["cronos", "icarus"],
  },
  {
    id: "elysium",
    name: { ru: "Элизиум", en: "Elysium" },
    group: "underworld",
    games: ["chains"],
    inGame: {
      ru: "Здесь Кратос встречает дочь Каллиопу и отказывается от неё, чтобы спасти мир.",
      en: "Here Kratos finds his daughter Calliope and gives her up to save the world.",
    },
    myth: {
      ru: "Елисейские поля — блаженный край для героев и праведников.",
      en: "The Elysian Fields, a blessed land for heroes and the righteous.",
    },
    events: ["chains"],
    characters: ["calliope", "persephone"],
  },
  {
    id: "temple-of-persephone",
    name: { ru: "Храм Персефоны", en: "Temple of Persephone" },
    group: "underworld",
    games: ["chains"],
    inGame: {
      ru: "Здесь Персефона предлагает Кратосу остаться с дочерью, а затем раскрывает замысел уничтожить Столп мира.",
      en: "Here Persephone offers Kratos the chance to stay with his daughter, then reveals her plan to destroy the Pillar of the World.",
    },
    events: ["chains"],
    characters: ["persephone", "atlas"],
  },
  {
    id: "pillar-of-the-world",
    name: { ru: "Столп мира", en: "Pillar of the World" },
    group: "underworld",
    games: ["chains", "gow2"],
    inGame: {
      ru: "Опора, на которой держится мир. Атлас пытается её разрушить; в наказание Кратос приковывает его держать небесный свод.",
      en: "The support that holds up the world. Atlas tries to destroy it; as punishment Kratos chains him to hold up the heavens.",
    },
    myth: {
      ru: "В мифе Атлас держит небо на плечах по воле Зевса, на западном краю мира.",
      en: "In myth Atlas holds up the sky on his shoulders at Zeus's command, at the western edge of the world.",
    },
    events: ["chains"],
    characters: ["atlas"],
  },
  {
    id: "domain-of-death",
    name: { ru: "Владения Смерти", en: "Domain of Death" },
    group: "underworld",
    games: ["ghost"],
    inGame: {
      ru: "Царство Танатоса, где годами томился Деймос.",
      en: "Thanatos's realm, where Deimos was held for years.",
    },
    myth: {
      ru: "В мифе Танатос — бог смерти, брат-близнец Гипноса.",
      en: "In myth Thanatos is the god of death, twin brother of Hypnos.",
    },
    events: ["ghost-of-sparta"],
    characters: ["thanatos", "deimos"],
  },
  {
    id: "prison-of-the-damned",
    name: { ru: "Тюрьма проклятых", en: "Prison of the Damned" },
    group: "underworld",
    games: ["ascension"],
    inGame: {
      ru: "Окаменевшее тело гекатонхейра Эгеона, превращённое Фуриями в тюрьму. Здесь Кратос проводит недели в плену.",
      en: "The petrified body of the Hecatonchires Aegaeon, made into a prison by the Furies. Kratos spends weeks captive here.",
    },
    myth: {
      ru: "В мифе гекатонхейры — сторукие великаны, сражавшиеся на стороне Зевса против титанов.",
      en: "In myth the Hecatoncheires are hundred-handed giants who fought for Zeus against the Titans.",
    },
    events: ["furies"],
    characters: ["furies"],
  },
];

export const placeById = Object.fromEntries(greekPlaces.map((p) => [p.id, p])) as Record<string, GreekPlace>;
