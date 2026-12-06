import type { L } from "@/lib/i18n";
import type { GameId } from "./types";

/** Which procedural (original, stylised) model the 3D viewer builds. */
export type WeaponModel = "chainBlades" | "axe" | "spear" | "greatsword" | "shield" | "rage";

export interface Weapon {
  id: string;
  name: L;
  official: string;
  era: "greek" | "norse" | "both";
  model: WeaponModel;
  /** Colours for the stylised model: metal, edge glow, accent. */
  palette: { metal: string; glow: string; accent: string };
  tagline: L;
  history: L;
  origin: L;
  owners: L;
  appearance: L;
  abilities: L[];
  battles: L[];
  games: GameId[];
  relation: L;
  /** Related character ids. */
  characters: string[];
}

export const weapons: Weapon[] = [
  {
    id: "blades-of-chaos",
    name: { ru: "Клинки Хаоса", en: "Blades of Chaos" },
    official: "Blades of Chaos",
    era: "both",
    model: "chainBlades",
    palette: { metal: "#6b6259", glow: "#e0702a", accent: "#8e1b1b" },
    tagline: { ru: "Цепи, вплавленные в плоть", en: "Chains seared into flesh" },
    history: {
      ru: "Арес даровал клинки Кратосу на поле боя с варварами в обмен на его служение. Цепи прожгли плоть и навсегда сковали клинки с руками Спартанца. С ними он совершил худшее в жизни — убил собственную семью. В Ascension, Chains of Olympus и первой God of War это его главное оружие. Спустя годы в Мидгарде Кратос прячет клинки под полом дома, обмотав их тканью, и достаёт их, только чтобы спасти сына.",
      en: "Ares gave the blades to Kratos on the battlefield against the barbarians in exchange for his servitude. The chains burned into his flesh, binding the blades to the Spartan's arms. With them he committed the worst act of his life: killing his own family. In Ascension, Chains of Olympus and the first God of War they are his main weapon. Years later in Midgard, Kratos keeps the blades wrapped in cloth beneath the floor of his house and takes them up again only to save his son.",
    },
    origin: {
      ru: "По играм, клинки выкованы в глубинах Тартара и переданы Кратосу Аресом.",
      en: "According to the games, the blades were forged in the depths of Tartarus and given to Kratos by Ares.",
    },
    owners: { ru: "Арес → Кратос", en: "Ares → Kratos" },
    appearance: {
      ru: "Два коротких изогнутых клинка на длинных цепях, намотанных на предплечья. В скандинавскую эпоху раскаляются огнём.",
      en: "Two short curved blades on long chains wrapped around the forearms. In the Norse era they blaze with fire.",
    },
    abilities: [
      { ru: "Удары на всю длину цепей по широкой дуге", en: "Strikes across the full reach of the chains" },
      { ru: "Огонь, против которого бессильна стужа Хельхейма", en: "Fire that overcomes Helheim's cold" },
      { ru: "Рывок к противнику и захват на цепи", en: "Pulling to or grabbing enemies with the chains" },
    ],
    battles: [
      { ru: "Царь варваров", en: "The Barbarian King" },
      { ru: "Фурии (Ascension)", en: "The Furies (Ascension)" },
      { ru: "Страж моста в Хельхейме (2018)", en: "The Bridge Keeper in Helheim (2018)" },
    ],
    games: ["ascension", "chains", "gow2005", "gow2018", "ragnarok", "valhalla"],
    relation: {
      ru: "Символ рабства и вины. В скандинавских играх Кратос учится владеть ими, не теряя себя.",
      en: "A symbol of servitude and guilt. In the Norse games Kratos learns to wield them without losing himself.",
    },
    characters: ["kratos", "ares", "barbarian-king", "atreus"],
  },
  {
    id: "blades-of-athena",
    name: { ru: "Клинки Афины", en: "Blades of Athena" },
    official: "Blades of Athena",
    era: "greek",
    model: "chainBlades",
    palette: { metal: "#a89f8c", glow: "#e6c67e", accent: "#9cc3d5" },
    tagline: { ru: "Оружие бога войны", en: "The weapons of a god of war" },
    history: {
      ru: "Клинки, которыми Кратос сражается, будучи богом войны: в Ghost of Sparta и в начале God of War II. На Родосе Зевс забирает у Кратоса силу, и мощь клинков ослабевает. В начале God of War III, при штурме Олимпа, Кратос ещё держит их, пока их не сменяют Клинки Изгнания.",
      en: "The blades Kratos wields as the God of War: in Ghost of Sparta and at the start of God of War II. At Rhodes Zeus drains Kratos's power and the blades weaken. In the opening of God of War III, during the assault on Olympus, Kratos still carries them until the Blades of Exile replace them.",
    },
    origin: {
      ru: "Носят имя Афины, покровительницы Кратоса. Игры не показывают подробно, как он их получил.",
      en: "Named after Athena, Kratos's patron. The games do not show in detail how he obtained them.",
    },
    owners: { ru: "Кратос", en: "Kratos" },
    appearance: {
      ru: "Цепные клинки в том же стиле, что и Клинки Хаоса, но с иной отделкой.",
      en: "Chained blades in the style of the Blades of Chaos, with a different finish.",
    },
    abilities: [{ ru: "Тот же стиль боя на цепях", en: "The same chained fighting style" }],
    battles: [
      { ru: "Колосс Родосский (God of War II)", en: "The Colossus of Rhodes (God of War II)" },
      { ru: "Сцилла и Эриния (Ghost of Sparta)", en: "Scylla and Erinys (Ghost of Sparta)" },
    ],
    games: ["ghost", "gow2", "gow3"],
    relation: {
      ru: "Клинки периода, когда Кратос сам был богом — и всё равно оставался чужим на Олимпе.",
      en: "The blades of the period when Kratos was a god himself, yet remained an outsider on Olympus.",
    },
    characters: ["kratos", "athena", "zeus"],
  },
  {
    id: "blades-of-exile",
    name: { ru: "Клинки Изгнания", en: "Blades of Exile" },
    official: "Blades of Exile",
    era: "greek",
    model: "chainBlades",
    palette: { metal: "#8c8478", glow: "#c7e3ff", accent: "#c9a45c" },
    tagline: { ru: "Последний дар Афины", en: "Athena's last gift" },
    history: {
      ru: "В God of War III, когда Кратос оказывается в Подземном мире, дух Афины, вознёсшийся на высший план, даёт ему Клинки Изгнания. С ними он идёт против Олимпа.",
      en: "In God of War III, when Kratos lands in the Underworld, Athena's spirit, ascended to a higher plane, gives him the Blades of Exile. With them he marches against Olympus.",
    },
    origin: { ru: "Дар духа Афины.", en: "A gift from Athena's spirit." },
    owners: { ru: "Кратос", en: "Kratos" },
    appearance: {
      ru: "Цепные клинки, намотанные на запястья и предплечья.",
      en: "Chained blades wrapped around the wrists and forearms.",
    },
    abilities: [
      { ru: "Главное оружие God of War III", en: "The main weapon of God of War III" },
      { ru: "Захват на расстоянии (боевой захват)", en: "The ranged combat grapple" },
    ],
    battles: [
      { ru: "Аид, Гелиос, Гермес, Геракл", en: "Hades, Helios, Hermes, Hercules" },
      { ru: "Зевс", en: "Zeus" },
    ],
    games: ["gow3"],
    relation: {
      ru: "Оружие мести. Афина вручает его, преследуя собственные цели.",
      en: "A weapon of vengeance, handed over by Athena with her own aims in mind.",
    },
    characters: ["kratos", "athena", "zeus"],
  },
  {
    id: "blade-of-olympus",
    name: { ru: "Клинок Олимпа", en: "Blade of Olympus" },
    official: "Blade of Olympus",
    era: "greek",
    model: "greatsword",
    palette: { metal: "#d8cfbd", glow: "#ffe9a8", accent: "#c9a45c" },
    tagline: { ru: "Меч, убивающий богов", en: "A sword that kills gods" },
    history: {
      ru: "На Родосе Зевс предлагает Кратосу Клинок Олимпа, и тот вливает в меч остатки своей божественности — после чего Зевс убивает его этим же клинком. В God of War III Кратос находит меч и убивает им Кроноса; во время последней битвы пронзает им Зевса сквозь сердце Геи. Затем Кратос вонзает Клинок в себя, выпуская силу надежды к людям.",
      en: "At Rhodes Zeus offers Kratos the Blade of Olympus, and Kratos pours the rest of his godhood into it, after which Zeus kills him with the same sword. In God of War III Kratos recovers the blade and kills Cronos with it; in the final battle he impales Zeus through Gaia's heart. Then Kratos drives the Blade into himself, releasing the power of hope to mankind.",
    },
    origin: {
      ru: "Божественное оружие Зевса.",
      en: "Zeus's divine weapon.",
    },
    owners: { ru: "Зевс → Кратос", en: "Zeus → Kratos" },
    appearance: {
      ru: "Огромный прямой меч, сияющий золотым светом.",
      en: "A huge straight sword glowing with golden light.",
    },
    abilities: [
      { ru: "Вбирает божественную силу", en: "Absorbs divine power" },
      { ru: "Ярость Спарты: неуязвимость и усиленный урон (God of War III)", en: "Rage of Sparta: invulnerability and boosted damage (God of War III)" },
    ],
    battles: [
      { ru: "Колосс Родосский", en: "The Colossus of Rhodes" },
      { ru: "Кронос", en: "Cronos" },
      { ru: "Зевс и Гея", en: "Zeus and Gaia" },
    ],
    games: ["gow2", "gow3"],
    relation: {
      ru: "Им Зевс убил Кратоса — и им же Кратос освободил надежду.",
      en: "Zeus killed Kratos with it, and with it Kratos set hope free.",
    },
    characters: ["kratos", "zeus", "cronos", "gaia"],
  },
  {
    id: "leviathan-axe",
    name: { ru: "Топор Левиафана", en: "Leviathan Axe" },
    official: "Leviathan Axe",
    era: "norse",
    model: "axe",
    palette: { metal: "#9aa6ad", glow: "#9cc3d5", accent: "#7fb2a5" },
    tagline: { ru: "Топор, который возвращается", en: "The axe that comes back" },
    history: {
      ru: "Топор выковали братья Хульдра — Брок и Синдри — для Фэй. После её смерти им владеет Кратос. Он метает топор и возвращает его в руку; на протяжении двух игр он получает новые рунические атаки.",
      en: "The axe was forged by the Huldra brothers, Brok and Sindri, for Faye. After her death Kratos wields it. He throws it and recalls it to his hand; across the two games it gains new runic attacks.",
    },
    origin: { ru: "Кузница братьев Хульдра.", en: "The Huldra brothers' forge." },
    owners: { ru: "Фэй → Кратос", en: "Faye → Kratos" },
    appearance: {
      ru: "Тяжёлый одноручный топор с рунами, покрытый инеем.",
      en: "A heavy one-handed axe engraved with runes and rimed with frost.",
    },
    abilities: [
      { ru: "Бросок и возвращение в руку", en: "Thrown and recalled to the hand" },
      { ru: "Ледяной урон и замораживание", en: "Frost damage and freezing" },
      { ru: "Рунические атаки (лёгкая и тяжёлая)", en: "Runic attacks (light and heavy)" },
    ],
    battles: [
      { ru: "Бальдр", en: "Baldur" },
      { ru: "Тор", en: "Thor" },
      { ru: "Один", en: "Odin" },
    ],
    games: ["gow2018", "ragnarok", "valhalla"],
    relation: {
      ru: "Оружие, которое Кратос держит не как память о вине, а как наследство любимой жены.",
      en: "A weapon Kratos carries not as a reminder of guilt but as his beloved wife's legacy.",
    },
    characters: ["kratos", "faye", "brok", "sindri"],
  },
  {
    id: "draupnir-spear",
    name: { ru: "Копьё Драупнира", en: "Draupnir Spear" },
    official: "Draupnir Spear",
    era: "norse",
    model: "spear",
    palette: { metal: "#b9a37a", glow: "#e6c67e", accent: "#7fb2a5" },
    tagline: { ru: "Кольцо, ставшее копьём", en: "A ring reforged as a spear" },
    history: {
      ru: "Норны предсказывают, что Хеймдалль убьёт Атрея. Чтобы обойти предвидение Хеймдалля, Кратос и Брок отправляются в Свартальвхейм и перековывают кольцо Драупнир в копьё. С ним Кратос побеждает Хеймдалля.",
      en: "The Norns foretell that Heimdall will kill Atreus. To get past Heimdall's foresight, Kratos and Brok travel to Svartalfheim and reforge the ring Draupnir into a spear. With it Kratos defeats Heimdall.",
    },
    origin: { ru: "Кольцо Драупнир, перекованное в Кузнице Свартальвхейма.", en: "The ring Draupnir, reforged at Svartalfheim's Forge." },
    owners: { ru: "Кратос", en: "Kratos" },
    appearance: {
      ru: "Длинное копьё с золотым наконечником.",
      en: "A long spear with a golden head.",
    },
    abilities: [
      { ru: "Метание нескольких копий подряд", en: "Throwing several spears in succession" },
      { ru: "Подрыв брошенных копий", en: "Detonating thrown spears" },
      { ru: "Удар, который не читает предвидение Хеймдалля", en: "Strikes Heimdall's foresight cannot read" },
    ],
    battles: [{ ru: "Хеймдалль", en: "Heimdall" }, { ru: "Битва за Асгард", en: "The battle for Asgard" }],
    games: ["ragnarok", "valhalla"],
    relation: {
      ru: "Первое оружие, которое Кратос создаёт сам, вместе с другом, ради защиты сына.",
      en: "The first weapon Kratos makes himself, with a friend, to protect his son.",
    },
    characters: ["kratos", "brok", "heimdall", "norns"],
  },
  {
    id: "guardian-shield",
    name: { ru: "Щит Стража", en: "Guardian Shield" },
    official: "Guardian Shield",
    era: "norse",
    model: "shield",
    palette: { metal: "#8a7556", glow: "#c9a45c", accent: "#9a6a3a" },
    tagline: { ru: "Подарок Фэй", en: "Faye's gift" },
    history: {
      ru: "Складной щит, который Фэй подарила Кратосу. Когда он не нужен, щит складывается в наруч на руке Спартанца. Им можно и защищаться, и атаковать. В Ragnarök Кратос может выбирать между несколькими щитами с разными боевыми свойствами.",
      en: "A collapsible shield Faye gave to Kratos. When not in use it folds into a vambrace on the Spartan's arm. It can be used both to defend and to attack. In Ragnarök Kratos can choose between several shields with different combat properties.",
    },
    origin: { ru: "Подарок Фэй.", en: "A gift from Faye." },
    owners: { ru: "Фэй → Кратос", en: "Faye → Kratos" },
    appearance: { ru: "Круглый щит, раскрывающийся из наруча.", en: "A round shield that unfolds from a vambrace." },
    abilities: [
      { ru: "Блок и парирование", en: "Blocking and parrying" },
      { ru: "Удар щитом", en: "Shield bash" },
    ],
    battles: [{ ru: "Все битвы скандинавской эпохи", en: "Every battle of the Norse era" }],
    games: ["gow2018", "ragnarok"],
    relation: {
      ru: "Не оружие для убийства, а защита: вещь, которую выбрала для Кратоса любимая жена.",
      en: "Not a weapon for killing but protection: something his beloved wife chose for him.",
    },
    characters: ["kratos", "faye"],
  },
  {
    id: "spartan-rage",
    name: { ru: "Спартанская ярость", en: "Spartan Rage" },
    official: "Spartan Rage",
    era: "both",
    model: "rage",
    palette: { metal: "#3b2a22", glow: "#e0702a", accent: "#b3261e" },
    tagline: { ru: "Ярость, которая всегда рядом", en: "The fury that never leaves" },
    history: {
      ru: "Каждая игра серии даёт Кратосу режим ярости: «Ярость богов» (2005), «Ярость титанов» (God of War II), «Ярость Спарты» с Клинком Олимпа (God of War III). В 2018 году это Спартанская ярость: Кратос сражается голыми руками. В Ragnarök у неё три варианта: Неистовство (Fury) — прежний бой кулаками, Доблесть (Valor) — лечение и парирование, Гнев (Wrath) — мощный удар выбранным оружием.",
      en: "Every game in the series gives Kratos a rage mode: Rage of the Gods (2005), Rage of the Titans (God of War II), and Rage of Sparta with the Blade of Olympus (God of War III). In 2018 it is Spartan Rage, with Kratos fighting barehanded. Ragnarök has three variants: Fury, the classic barehanded mode; Valor, which heals and can parry; and Wrath, a powerful strike with the equipped weapon.",
    },
    origin: { ru: "Внутренняя ярость Спартанца.", en: "The Spartan's inner fury." },
    owners: { ru: "Кратос", en: "Kratos" },
    appearance: {
      ru: "Тело Кратоса окутывает огненно-красное свечение.",
      en: "A fiery red glow envelops Kratos's body.",
    },
    abilities: [
      { ru: "Временный рост урона", en: "A temporary boost to damage" },
      { ru: "Доблесть (Valor): восстановление здоровья и парирование", en: "Valor: restores health and can parry" },
      { ru: "Гнев (Wrath): мощная атака оружием", en: "Wrath: a powerful weapon attack" },
    ],
    battles: [{ ru: "Почти все битвы серии", en: "Nearly every battle in the series" }],
    games: ["gow2005", "gow2", "gow3", "gow2018", "ragnarok"],
    relation: {
      ru: "Сила и проклятие одновременно. Скандинавская сага — о том, как Кратос учится держать ярость под контролем.",
      en: "Both a strength and a curse. The Norse saga is about Kratos learning to keep his rage under control.",
    },
    characters: ["kratos"],
  },
];

export interface Relic {
  id: string;
  name: L;
  games: GameId[];
  note: L;
}

/** Other weapons, magic and relics mentioned by the games. */
export const relics: Relic[] = [
  { id: "blade-of-the-gods", name: { ru: "Клинок богов", en: "Blade of the Gods" }, games: ["gow2005"], note: { ru: "Гигантский меч-мост у Афин, которым Кратос убил Ареса.", en: "The giant sword-bridge outside Athens with which Kratos killed Ares." } },
  { id: "pandoras-box", name: { ru: "Ящик Пандоры", en: "Pandora's Box" }, games: ["gow2005", "gow3"], note: { ru: "Даёт смертному силу убить бога. Афина спрятала в нём надежду.", en: "Grants a mortal the power to kill a god. Athena hid hope inside it." } },
  { id: "poseidons-trident", name: { ru: "Трезубец Посейдона", en: "Poseidon's Trident" }, games: ["gow2005", "ghost", "gow2"], note: { ru: "Позволяет дышать под водой.", en: "Lets Kratos breathe underwater." } },
  { id: "golden-fleece", name: { ru: "Золотое руно", en: "Golden Fleece" }, games: ["gow2", "gow3"], note: { ru: "Отражает атаки врагов.", en: "Deflects enemy attacks." } },
  { id: "spear-of-destiny", name: { ru: "Копьё судьбы", en: "Spear of Destiny" }, games: ["gow2"], note: { ru: "Второстепенное оружие God of War II.", en: "A secondary weapon in God of War II." } },
  { id: "barbarian-hammer", name: { ru: "Молот варвара", en: "Barbarian Hammer" }, games: ["gow2"], note: { ru: "Второстепенное оружие God of War II.", en: "A secondary weapon in God of War II." } },
  { id: "icarus-wings", name: { ru: "Крылья Икара", en: "Icarus Wings" }, games: ["gow2", "gow3"], note: { ru: "Вырваны у Икара; позволяют парить.", en: "Torn from Icarus; they let Kratos glide." } },
  { id: "typhons-bane", name: { ru: "Погибель Тифона", en: "Typhon's Bane" }, games: ["gow2"], note: { ru: "Лук для дальних целей.", en: "A bow for distant targets." } },
  { id: "sun-shield", name: { ru: "Солнечный щит", en: "Sun Shield" }, games: ["chains"], note: { ru: "Оружие Chains of Olympus.", en: "A weapon of Chains of Olympus." } },
  { id: "gauntlet-of-zeus", name: { ru: "Перчатка Зевса", en: "Gauntlet of Zeus" }, games: ["chains"], note: { ru: "Оружие Chains of Olympus.", en: "A weapon of Chains of Olympus." } },
  { id: "arms-of-sparta", name: { ru: "Оружие Спарты", en: "Arms of Sparta" }, games: ["ghost"], note: { ru: "Копьё и щит спартанского воина.", en: "A Spartan warrior's spear and shield." } },
  { id: "nemean-cestus", name: { ru: "Немейский цестус", en: "Nemean Cestus" }, games: ["gow3"], note: { ru: "Кастеты в виде львиных голов, взятые у Геракла.", en: "Lion-headed gauntlets taken from Hercules." } },
  { id: "claws-of-hades", name: { ru: "Когти Аида", en: "Claws of Hades" }, games: ["gow3"], note: { ru: "Отняты у Аида; призывают души.", en: "Taken from Hades; they summon souls." } },
  { id: "nemesis-whip", name: { ru: "Хлыст Немезиды", en: "Nemesis Whip" }, games: ["gow3"], note: { ru: "Выкован Гефестом для Кратоса.", en: "Forged for Kratos by Hephaestus." } },
  { id: "bow-of-apollo", name: { ru: "Лук Аполлона", en: "Bow of Apollo" }, games: ["gow3"], note: { ru: "Огненный лук.", en: "A fiery bow." } },
  { id: "head-of-helios", name: { ru: "Голова Гелиоса", en: "Head of Helios" }, games: ["gow3"], note: { ru: "Фонарь и ослепляющий свет.", en: "A lantern and a blinding light." } },
  { id: "boots-of-hermes", name: { ru: "Сандалии Гермеса", en: "Boots of Hermes" }, games: ["gow3"], note: { ru: "Позволяют бегать по стенам.", en: "Let Kratos run along walls." } },
  { id: "amulet-of-uroborus", name: { ru: "Амулет Уробороса", en: "Amulet of Uroborus" }, games: ["ascension"], note: { ru: "Старит и восстанавливает предметы.", en: "Ages and restores objects." } },
  { id: "oath-stone", name: { ru: "Камень клятвы Оркоса", en: "Oath Stone of Orkos" }, games: ["ascension"], note: { ru: "Создаёт теневого двойника Кратоса.", en: "Creates a shadow double of Kratos." } },
  { id: "eyes-of-truth", name: { ru: "Глаза истины", en: "Eyes of Truth" }, games: ["ascension"], note: { ru: "Развеивают иллюзии Фурий.", en: "Dispel the Furies' illusions." } },
  { id: "dory-aspis", name: { ru: "Дори и аспис", en: "Dory and Aspis" }, games: ["sons"], note: { ru: "Копьё и щит юного Кратоса в агогэ.", en: "Young Kratos's spear and shield in the agoge." } },
  { id: "mjolnir", name: { ru: "Мьёльнир", en: "Mjölnir" }, games: ["ragnarok"], note: { ru: "Молот Тора, выкованный Броком и Синдри. После смерти Тора переходит к Труд.", en: "Thor's hammer, forged by Brok and Sindri. After Thor's death it passes to Thrúd." } },
  { id: "gjallarhorn", name: { ru: "Гьяллархорн", en: "Gjallarhorn" }, games: ["ragnarok"], note: { ru: "Рог Хеймдалля; Кратос трубит в него, начиная Рагнарёк.", en: "Heimdall's horn; Kratos sounds it to begin Ragnarök." } },
];

export const weaponById = Object.fromEntries(weapons.map((w) => [w.id, w])) as Record<string, Weapon>;
