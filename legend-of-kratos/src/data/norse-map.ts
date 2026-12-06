import type { L } from "@/lib/i18n";

/**
 * Data for the fan-made schematic maps of the Nine Realms.
 *
 * IMPORTANT accuracy notes (shown on the site as well):
 * - x/y are positions on our own schematic, chosen for readability. They are
 *   NOT in-game coordinates and do not reproduce the official maps.
 * - Collectible numbers are per-region COUNTS taken from the regional
 *   completion lists of community guides (PowerPyx) and cross-checked so that
 *   the per-region numbers add up to the game totals. No collectible is placed
 *   at a position on the map.
 * - Where per-region numbers did not add up to the game total, only the total
 *   is shown (see `totalsOnly`).
 */

export type MapGame = "gow2018" | "ragnarok";

export type Access = "explorable" | "optional" | "story" | "unreachable";

export type CollectibleKey = "nornir" | "legendary" | "ravens" | "artifacts" | "lore" | "realmTears" | "valkyries";

export const collectibleKeys: CollectibleKey[] = ["nornir", "legendary", "ravens", "artifacts", "lore", "realmTears", "valkyries"];

export interface CollectibleMeta {
  key: CollectibleKey;
  name: Record<MapGame, L>;
  /** Game totals. `null` = collectible type does not exist in that game. */
  total: Record<MapGame, number | null>;
  /** Per-region counts verified for that game? Otherwise only the total is shown. */
  perRegion: Record<MapGame, boolean>;
  note?: Partial<Record<MapGame, L>>;
}

export const collectibles: CollectibleMeta[] = [
  {
    key: "nornir",
    name: {
      gow2018: { ru: "Сундуки норн", en: "Nornir Chests" },
      ragnarok: { ru: "Сундуки норн", en: "Nornir Chests" },
    },
    total: { gow2018: 21, ragnarok: 35 },
    perRegion: { gow2018: true, ragnarok: true },
  },
  {
    key: "legendary",
    name: {
      gow2018: { ru: "Легендарные сундуки", en: "Legendary Chests" },
      ragnarok: { ru: "Легендарные сундуки", en: "Legendary Chests" },
    },
    total: { gow2018: 34, ragnarok: 53 },
    perRegion: { gow2018: true, ragnarok: false },
  },
  {
    key: "ravens",
    name: {
      gow2018: { ru: "Вороны Одина", en: "Odin's Ravens" },
      ragnarok: { ru: "Вороны Одина", en: "Odin's Ravens" },
    },
    total: { gow2018: 51, ragnarok: 48 },
    perRegion: { gow2018: true, ragnarok: true },
  },
  {
    key: "artifacts",
    name: {
      gow2018: { ru: "Артефакты", en: "Artefacts" },
      ragnarok: { ru: "Артефакты", en: "Artifacts" },
    },
    total: { gow2018: 45, ragnarok: 38 },
    perRegion: { gow2018: true, ragnarok: false },
  },
  {
    key: "lore",
    name: {
      gow2018: { ru: "Знаки истории", en: "Lore Markers" },
      ragnarok: { ru: "Записи истории", en: "Lore" },
    },
    total: { gow2018: 39, ragnarok: 80 },
    perRegion: { gow2018: true, ragnarok: false },
  },
  {
    key: "realmTears",
    name: {
      gow2018: { ru: "Разрывы миров", en: "Realm Tear Encounters" },
      ragnarok: { ru: "Разломы Иггдрасиля", en: "Yggdrasil Rifts" },
    },
    total: { gow2018: 18, ragnarok: 15 },
    perRegion: { gow2018: false, ragnarok: false },
    note: {
      gow2018: {
        ru: "Из 18 разрывов в зачёт 100% идут только 11.",
        en: "Only 11 of the 18 Realm Tear encounters count towards 100%.",
      },
      ragnarok: {
        ru: "В Ragnarök разрывы миров называются разломами Иггдрасиля.",
        en: "In Ragnarök the equivalent encounters are called Yggdrasil Rifts.",
      },
    },
  },
  {
    key: "valkyries",
    name: {
      gow2018: { ru: "Валькирии", en: "Valkyries" },
      ragnarok: { ru: "Валькирии", en: "Valkyries" },
    },
    total: { gow2018: 9, ragnarok: null },
    perRegion: { gow2018: true, ragnarok: false },
    note: {
      gow2018: {
        ru: "8 валькирий и королева Сигрун, которая появляется в Совете валькирий после победы над остальными.",
        en: "8 Valkyries plus Queen Sigrun, who appears at the Council of Valkyries once the others are defeated.",
      },
      ragnarok: {
        ru: "В Ragnarök валькирии не являются отдельным типом коллекционных предметов. Христ и Мист — сюжетные противницы, Гна — необязательный босс после сюжета.",
        en: "In Ragnarök the Valkyries are not a collectible type. Hrist and Mist are story bosses; Gná is an optional post-story boss.",
      },
    },
  },
];

export const collectibleByKey = Object.fromEntries(collectibles.map((c) => [c.key, c])) as Record<CollectibleKey, CollectibleMeta>;

export type Counts = Partial<Record<CollectibleKey, number>>;

export interface Realm {
  id: string;
  name: L;
  /** Old Norse spelling */
  norse: string;
  kind: L;
  myth: L;
  description: Partial<Record<MapGame, L>>;
  access: Record<MapGame, Access>;
  limits: Record<MapGame, L>;
  /** Palette for the schematic. */
  tone: { base: string; accent: string; glow: string };
  /** Realm-level counts where the tracker treats the whole realm as one region. */
  realmCounts?: Partial<Record<MapGame, Counts>>;
  /** History event ids that take place in this realm. */
  events: string[];
  /** Media ids (public-domain artwork) related to the myth of this realm. */
  artwork?: string[];
}

export interface MapLocation {
  id: string;
  realm: string;
  name: L;
  /** Name as written in the English version of the games. */
  official: string;
  games: MapGame[];
  /** Schematic position in a 1000×640 frame. Not in-game coordinates. */
  x: number;
  y: number;
  kind: "hub" | "region" | "landmark";
  description: L;
  /** Per-game details. */
  detail?: Partial<Record<MapGame, L>>;
  events?: string[];
  characters?: string[];
  enemies?: L[];
  facts?: L[];
  connections: string[];
  counts?: Partial<Record<MapGame, Counts>>;
  valkyrie?: { game: MapGame; name: string };
}

const accessText: Record<Access, L> = {
  explorable: { ru: "Свободное исследование", en: "Free exploration" },
  optional: { ru: "Необязательный мир", en: "Optional realm" },
  story: { ru: "Только по сюжету", en: "Story only" },
  unreachable: { ru: "Недоступен", en: "Not accessible" },
};
export function accessLabel(a: Access): L {
  return accessText[a];
}

export const realms: Realm[] = [
  {
    id: "midgard",
    name: { ru: "Мидгард", en: "Midgard" },
    norse: "Miðgarðr",
    kind: { ru: "Мир людей", en: "Realm of humans" },
    myth: {
      ru: "«Срединная ограда» — мир людей, созданный богами из тела великана Имира и окружённый морем, в котором лежит Мировой Змей.",
      en: "The 'middle enclosure': the world of humans, made by the gods from the giant Ymir's body and ringed by the sea where the World Serpent lies.",
    },
    description: {
      gow2018: {
        ru: "Главный мир игры. От дома Кратоса в лесу путь ведёт через Речной перевал к Озеру Девяти, в центре которого стоит храм Тюра с проходом в другие миры. Уровень озера дважды падает, когда Ёрмунганд меняет положение, открывая новые берега.",
        en: "The game's main realm. From Kratos's home in the woods, the path leads through the River Pass to the Lake of Nine, with Týr's Temple and its gateway to the other realms at the centre. The water level drops twice as Jörmungandr shifts, revealing new shores.",
      },
      ragnarok: {
        ru: "Мидгард скован Фимбулвинтером: Озеро Девяти замёрзло, и по нему ездят на санях. Здесь хозяйничают разбойники, а у источника Урд живут норны.",
        en: "Midgard lies frozen in Fimbulwinter: the Lake of Nine is iced over and crossed by sled. Raiders roam the land, and the Norns dwell by the Well of Urd.",
      },
    },
    access: { gow2018: "explorable", ragnarok: "explorable" },
    limits: {
      gow2018: {
        ru: "Открыт полностью. Часть мест у озера становится доступна только после понижения воды по сюжету.",
        en: "Fully open. Some lakeside areas only become reachable after the story lowers the water.",
      },
      ragnarok: {
        ru: "Открыт. Озеро покрыто льдом, поэтому путь лежит по льду, а не на лодке.",
        en: "Open. The lake is frozen, so travel is across the ice rather than by boat.",
      },
    },
    tone: { base: "#1d2328", accent: "#9cc3d5", glow: "#dcecf2" },
    events: ["faye", "faye-death", "stranger", "witch-and-serpent", "mimir", "magni-modi", "baldur-ambush", "fimbulwinter", "draupnir"],
    artwork: ["fuseli-thor-serpent"],
  },
  {
    id: "alfheim",
    name: { ru: "Альвхейм", en: "Alfheim" },
    norse: "Álfheimr",
    kind: { ru: "Мир эльфов", en: "Realm of the elves" },
    myth: {
      ru: "Мир светлых альвов, который боги подарили Фрейру «на зубок», когда у того прорезался первый зуб.",
      en: "The world of the light elves, which the gods gave to Freyr as a 'tooth-gift' when he cut his first tooth.",
    },
    description: {
      gow2018: {
        ru: "Светлые и тёмные эльфы веками воюют за Свет Альвхейма. Кратос и Атрей забирают Свет из храма, чтобы рассеять чёрный туман, закрывший путь у Озера Девяти.",
        en: "Light and dark elves have warred for ages over the Light of Alfheim. Kratos and Atreus take the Light from its temple to dispel the black mist blocking the way at the Lake of Nine.",
      },
      ragnarok: {
        ru: "Пустыни и каньоны вокруг храма Света. Здесь герои узнают, что Рагнарёк обрекает лишь Асгард.",
        en: "Deserts and canyons around the Temple of Light. Here the heroes learn that Ragnarök dooms only Asgard.",
      },
    },
    access: { gow2018: "explorable", ragnarok: "explorable" },
    limits: {
      gow2018: {
        ru: "Посещается по сюжету, после этого в него можно вернуться через храм Тюра.",
        en: "Visited in the story; afterwards you can return through Týr's Temple.",
      },
      ragnarok: { ru: "Открыт для свободного исследования.", en: "Open for free exploration." },
    },
    tone: { base: "#26261c", accent: "#e6c67e", glow: "#fff3c4" },
    realmCounts: {
      gow2018: { ravens: 2, nornir: 4, legendary: 5, lore: 2, artifacts: 6, valkyries: 1 },
    },
    events: ["alfheim", "tyr-rescue"],
  },
  {
    id: "helheim",
    name: { ru: "Хельхейм", en: "Helheim" },
    norse: "Helheimr",
    kind: { ru: "Мир мёртвых", en: "Realm of the dead" },
    myth: {
      ru: "Холодная обитель Хель, куда уходят умершие не в бою. Путь к ней лежит через реку Гьёлль и мост Гьяллабру.",
      en: "Hel's cold abode, where those who did not die in battle go. The way leads over the river Gjöll and the bridge Gjallarbrú.",
    },
    description: {
      gow2018: {
        ru: "Ледяной мир, где бесполезен Топор Левиафана. Ради сердца тролля Кратос возвращает Клинки Хаоса; позже герои падают сюда, сражаясь с Бальдром.",
        en: "A frozen realm where the Leviathan Axe is useless. For a troll's heart Kratos takes up the Blades of Chaos again; later the heroes fall here while fighting Baldur.",
      },
      ragnarok: {
        ru: "Здесь Атрей выпускает пса Гарма, а Хрэсвельг соглашается послать армии Хельхейма на Рагнарёк.",
        en: "Here Atreus unleashes the hound Garm, and Hræsvelgr agrees to send Helheim's armies to Ragnarök.",
      },
    },
    access: { gow2018: "explorable", ragnarok: "explorable" },
    limits: {
      gow2018: {
        ru: "Посещается по сюжету, позже открыт для возвращения через храм Тюра.",
        en: "Visited in the story and later open to return through Týr's Temple.",
      },
      ragnarok: { ru: "Открыт для возвращения.", en: "Open to revisit." },
    },
    tone: { base: "#161b21", accent: "#8fb4c7", glow: "#d6edf7" },
    realmCounts: {
      gow2018: { ravens: 6, legendary: 3, artifacts: 5, valkyries: 1 },
    },
    events: ["blades-return", "baldur-ambush", "garm"],
  },
  {
    id: "jotunheim",
    name: { ru: "Йотунхейм", en: "Jötunheim" },
    norse: "Jǫtunheimr",
    kind: { ru: "Мир великанов", en: "Realm of the giants" },
    myth: {
      ru: "Дикий край великанов-ётунов к востоку от Мидгарда. Его крепость — Утгард.",
      en: "The wild land of the jötnar, east of Midgard. Its stronghold is Útgarðr.",
    },
    description: {
      gow2018: {
        ru: "Последняя цель путешествия. Фрески великанов показывают весь путь героев, а с вершины Кратос и Атрей развеивают прах Фэй.",
        en: "The journey's final destination. The giants' murals depict the heroes' whole journey, and from the peak Kratos and Atreus scatter Faye's ashes.",
      },
      ragnarok: {
        ru: "Атрей попадает в Железный лес, где живёт Ангрбода.",
        en: "Atreus is drawn to the Ironwood, home of Angrboda.",
      },
    },
    access: { gow2018: "story", ragnarok: "story" },
    limits: {
      gow2018: {
        ru: "Доступен только в финале сюжета. Коллекционных предметов нет.",
        en: "Reached only at the end of the story. It holds no collectibles.",
      },
      ragnarok: {
        ru: "Посещается по сюжету. В списках полноты отмечен один регион — домик Ангрбоды на дереве.",
        en: "Visited in the story. Completion lists record a single region: Angrboda's Treehouse.",
      },
    },
    tone: { base: "#1c2220", accent: "#7fb2a5", glow: "#c9efe4" },
    events: ["jotunheim", "angrboda"],
  },
  {
    id: "muspelheim",
    name: { ru: "Муспельхейм", en: "Muspelheim" },
    norse: "Múspellsheimr",
    kind: { ru: "Мир огня", en: "Realm of fire" },
    myth: {
      ru: "Пылающий юг мира. Там правит Сурт; искры Муспельхейма боги сделали солнцем и звёздами.",
      en: "The burning south of the world, ruled by Surtr; the gods made the sun and stars from its sparks.",
    },
    description: {
      gow2018: {
        ru: "Необязательный мир испытаний: шесть испытаний Муспельхейма ведут к вершине вулкана, где ждёт валькирия Гёндуль.",
        en: "An optional realm of trials: the six Trials of Muspelheim lead to the top of the volcano, where the Valkyrie Göndul waits.",
      },
      ragnarok: {
        ru: "Кузница Сурта и испытания Горнила. Здесь Сурт принимает облик, предназначенный уничтожить Асгард.",
        en: "Surtr's Forge and the trials of the Crucible. Here Surtr takes on the form destined to destroy Asgard.",
      },
    },
    access: { gow2018: "optional", ragnarok: "explorable" },
    limits: {
      gow2018: {
        ru: "Необязательный: нужен шифр языка из сундуков с фиолетовой печатью. Свободного мира нет — только арены испытаний.",
        en: "Optional: requires the language cipher from purple-sealed chests. There is no open world, only trial arenas.",
      },
      ragnarok: {
        ru: "Открыт: Горящие утёсы, Кузница Сурта и Горнило.",
        en: "Open: the Burning Cliffs, Surtr's Forge and the Crucible.",
      },
    },
    tone: { base: "#2a120c", accent: "#e0702a", glow: "#ffc27a" },
    realmCounts: {
      gow2018: { valkyries: 1 },
    },
    events: ["surtr"],
    artwork: ["dollman-surtr"],
  },
  {
    id: "niflheim",
    name: { ru: "Нифльхейм", en: "Niflheim" },
    norse: "Niflheimr",
    kind: { ru: "Мир тумана", en: "Realm of mist" },
    myth: {
      ru: "Мир льда и тумана на севере. Из его источника Хвергельмир текут первые реки мира.",
      en: "The realm of ice and mist in the north. The first rivers of the world flow from its spring, Hvergelmir.",
    },
    description: {
      gow2018: {
        ru: "Необязательный лабиринт ядовитого тумана, который постоянно меняется. Здесь ждёт валькирия Хильд.",
        en: "An optional labyrinth of poison mist that keeps changing. The Valkyrie Hildr waits here.",
      },
      ragnarok: {
        ru: "Туманные поля, Древо воронов и обломки асгардской тюрьмы, где находят настоящего Тюра.",
        en: "The Mist Fields, the Raven Tree and the wreckage of an Asgardian prison where the real Týr is found.",
      },
    },
    access: { gow2018: "optional", ragnarok: "explorable" },
    limits: {
      gow2018: {
        ru: "Необязательный: нужен шифр языка из сундуков с фиолетовой печатью.",
        en: "Optional: requires the language cipher from purple-sealed chests.",
      },
      ragnarok: { ru: "Открыт.", en: "Open." },
    },
    tone: { base: "#182024", accent: "#aab9bf", glow: "#e9f2f5" },
    realmCounts: {
      gow2018: { valkyries: 1 },
    },
    events: ["aftermath"],
  },
  {
    id: "svartalfheim",
    name: { ru: "Свартальвхейм", en: "Svartalfheim" },
    norse: "Svartálfaheimr",
    kind: { ru: "Мир гномов", en: "Realm of the dwarves" },
    myth: {
      ru: "Подземный мир «чёрных альвов», которых источники часто отождествляют с гномами-мастерами.",
      en: "The underground world of the 'black elves', whom the sources often equate with the master-smith dwarves.",
    },
    description: {
      ragnarok: {
        ru: "Промышленный мир гномов: болота, бухта с буровыми вышками и кузница, где перековывают Драупнир. Здесь освобождают «Тюра».",
        en: "The dwarves' industrial realm: marshes, a bay of drilling rigs and the forge where Draupnir is reforged. Here 'Týr' is freed.",
      },
    },
    access: { gow2018: "unreachable", ragnarok: "explorable" },
    limits: {
      gow2018: {
        ru: "Недоступен: путь в этот мир закрыт.",
        en: "Not accessible: travel to this realm is closed off.",
      },
      ragnarok: { ru: "Открыт для свободного исследования.", en: "Open for free exploration." },
    },
    tone: { base: "#1f1a14", accent: "#c9a45c", glow: "#f0d9a6" },
    events: ["tyr-rescue", "draupnir"],
  },
  {
    id: "vanaheim",
    name: { ru: "Ванахейм", en: "Vanaheim" },
    norse: "Vanaheimr",
    kind: { ru: "Мир ванов", en: "Realm of the Vanir" },
    myth: {
      ru: "Родина ванов — богов плодородия, к которым принадлежат Ньёрд, Фрейр и Фрейя.",
      en: "Home of the Vanir, the fertility gods to whom Njörðr, Freyr and Freyja belong.",
    },
    description: {
      ragnarok: {
        ru: "Пышные джунгли и кратер, где ваны Фрейра сопротивляются асам. Здесь Кратос сражается с Хеймдаллем.",
        en: "Lush jungle and a crater where Freyr's Vanir resist the Aesir. Here Kratos fights Heimdall.",
      },
    },
    access: { gow2018: "unreachable", ragnarok: "explorable" },
    limits: {
      gow2018: {
        ru: "Недоступен: путь в этот мир закрыт.",
        en: "Not accessible: travel to this realm is closed off.",
      },
      ragnarok: { ru: "Открыт для свободного исследования.", en: "Open for free exploration." },
    },
    tone: { base: "#16211a", accent: "#8fbf7f", glow: "#d9f2c8" },
    events: ["freya-pact", "heimdall"],
  },
  {
    id: "asgard",
    name: { ru: "Асгард", en: "Asgard" },
    norse: "Ásgarðr",
    kind: { ru: "Мир асов", en: "Realm of the Aesir" },
    myth: {
      ru: "Крепость асов, соединённая с Мидгардом радужным мостом Биврёст. В ней — Вальхалла, чертог Одина.",
      en: "The fortress of the Aesir, linked to Midgard by the rainbow bridge Bifröst. Inside stands Valhalla, Odin's hall.",
    },
    description: {
      ragnarok: {
        ru: "Скромный дом асов за огромной стеной. Атрей живёт здесь у Одина; в Рагнарёк Асгард гибнет.",
        en: "The humble home of the Aesir behind a huge wall. Atreus lives here with Odin; at Ragnarök Asgard is destroyed.",
      },
    },
    access: { gow2018: "unreachable", ragnarok: "story" },
    limits: {
      gow2018: {
        ru: "Недоступен: Один закрыл путь в Асгард.",
        en: "Not accessible: Odin sealed the way to Asgard.",
      },
      ragnarok: {
        ru: "Только по сюжету. После Рагнарёка вернуться нельзя; коллекционных предметов нет.",
        en: "Story only. It cannot be revisited after Ragnarök and holds no collectibles.",
      },
    },
    tone: { base: "#211b12", accent: "#e6c67e", glow: "#fff0c4" },
    events: ["atreus-asgard", "brok-death", "ragnarok"],
    artwork: ["rosen-odin"],
  },
];

export const realmById = Object.fromEntries(realms.map((r) => [r.id, r])) as Record<string, Realm>;

const n = (ru: string, en: string): L => ({ ru, en });

/* ------------------------------------------------------------------ */
/* Locations                                                            */
/* ------------------------------------------------------------------ */

/* Connections inside Svartalfheim and Vanaheim (schematic adjacency, not in-game paths). */
const svartConnections: Record<string, string[]> = {
  aurvangar: ["nidavellir", "the-applecore"],
  nidavellir: ["aurvangar", "the-forge", "sverd-sands", "alberich-hollow"],
  "sverd-sands": ["nidavellir", "alberich-hollow"],
  "alberich-hollow": ["nidavellir", "sverd-sands", "modvitnirs-rig", "radsvinns-rig", "alberich-island"],
  "modvitnirs-rig": ["alberich-hollow", "dragon-beach"],
  "the-watchtower": ["alberich-island", "myrkr-tunnels"],
  "radsvinns-rig": ["alberich-hollow", "althjofs-rig", "alberich-island"],
  "althjofs-rig": ["radsvinns-rig", "lyngbakr-island", "dragon-beach"],
  "alberich-island": ["alberich-hollow", "radsvinns-rig", "the-watchtower", "lyngbakr-island"],
  "lyngbakr-island": ["alberich-island", "althjofs-rig"],
  "dragon-beach": ["althjofs-rig", "modvitnirs-rig"],
  "myrkr-tunnels": ["the-forge", "the-watchtower"],
  "the-forge": ["nidavellir", "myrkr-tunnels", "jarnsmida"],
  "the-applecore": ["aurvangar", "jarnsmida"],
  jarnsmida: ["the-applecore", "the-forge"],
};

const vanaConnections: Record<string, string[]> = {
  "southern-wilds": ["freyrs-camp", "pilgrims-landing"],
  "freyrs-camp": ["southern-wilds", "abandoned-village", "eastern-barri"],
  "eastern-barri": ["freyrs-camp", "river-delta", "veiled-passage"],
  "abandoned-village": ["freyrs-camp", "noatuns-garden", "western-barri", "pilgrims-landing"],
  "pilgrims-landing": ["southern-wilds", "abandoned-village"],
  "noatuns-garden": ["abandoned-village", "vanir-shrine", "cliffside-ruins"],
  "cliffside-ruins": ["noatuns-garden", "goddess-falls"],
  "veiled-passage": ["eastern-barri", "the-jungle"],
  "goddess-falls": ["cliffside-ruins", "the-jungle"],
  "vanir-shrine": ["noatuns-garden", "western-barri"],
  "river-delta": ["eastern-barri", "the-plains"],
  "western-barri": ["abandoned-village", "vanir-shrine"],
  "the-jungle": ["veiled-passage", "goddess-falls", "the-sinkholes"],
  "the-sinkholes": ["the-jungle", "the-plains"],
  "the-plains": ["the-sinkholes", "river-delta"],
};

export const locations: MapLocation[] = [
  /* ---------- MIDGARD ---------- */
  {
    id: "wildwoods",
    realm: "midgard",
    name: n("Дикие леса", "Wildwoods"),
    official: "Wildwoods",
    games: ["gow2018"],
    x: 90,
    y: 470,
    kind: "region",
    description: n(
      "Лес вокруг дома Кратоса, где начинается путешествие.",
      "The forest around Kratos's home, where the journey begins.",
    ),
    events: ["faye-death", "stranger"],
    characters: ["kratos", "atreus", "baldur"],
    enemies: [n("Незнакомец (Бальдр)", "The Stranger (Baldur)")],
    connections: ["river-pass"],
    counts: { gow2018: { artifacts: 4, ravens: 1, nornir: 1 } },
  },
  {
    id: "river-pass",
    realm: "midgard",
    name: n("Речной перевал", "The River Pass"),
    official: "The River Pass",
    games: ["gow2018"],
    x: 205,
    y: 395,
    kind: "region",
    description: n(
      "Путь от леса к Озеру Девяти вдоль реки. Здесь герои впервые встречают Брока и Лесную ведьму.",
      "The riverside route from the woods to the Lake of Nine. Here the heroes first meet Brok and the Witch of the Woods.",
    ),
    events: ["witch-and-serpent"],
    characters: ["brok", "freya", "hildisvini"],
    connections: ["wildwoods", "witchs-cave", "lake-of-nine"],
    counts: { gow2018: { artifacts: 9, lore: 6, ravens: 6, legendary: 5, nornir: 5, valkyries: 1 } },
    valkyrie: { game: "gow2018", name: "Kara" },
  },
  {
    id: "witchs-cave",
    realm: "midgard",
    name: n("Пещера ведьмы", "Witch's Cave"),
    official: "Witch's Cave",
    games: ["gow2018"],
    x: 175,
    y: 545,
    kind: "landmark",
    description: n(
      "Убежище Фрейи. Её дом стоит на панцире огромной черепахи.",
      "Freya's hideaway. Her house stands on the shell of a giant turtle.",
    ),
    events: ["witch-and-serpent", "mimir"],
    characters: ["freya", "hildisvini"],
    connections: ["river-pass"],
  },
  {
    id: "lake-of-nine",
    realm: "midgard",
    name: n("Озеро Девяти", "Lake of Nine"),
    official: "Lake of Nine",
    games: ["gow2018", "ragnarok"],
    x: 505,
    y: 330,
    kind: "hub",
    description: n(
      "Огромное озеро в сердце Мидгарда, по которому плавает лодка героев. Из его вод поднимается Ёрмунганд.",
      "The vast lake at the heart of Midgard, crossed by the heroes' boat. Jörmungandr rises from its waters.",
    ),
    detail: {
      gow2018: n(
        "Уровень воды дважды падает, когда Змей поворачивается, открывая новые места на берегах.",
        "The water level drops twice as the Serpent turns, revealing new places along the shores.",
      ),
      ragnarok: n(
        "Скованное льдом Фимбулвинтера, озеро пересекают на санях.",
        "Frozen by Fimbulwinter, the lake is crossed by sled.",
      ),
    },
    events: ["witch-and-serpent"],
    characters: ["jormungandr", "kratos", "atreus", "mimir"],
    facts: [
      n(
        "В 2018 году в Озеро Девяти можно вернуться на лодке из любой его части — это главный узел мира.",
        "In 2018 the Lake of Nine is the hub of the realm: its shores are reached by boat.",
      ),
    ],
    connections: ["river-pass", "tyrs-temple", "foothills", "shores-of-nine", "veithurgard", "stone-falls", "konunsgard", "northri", "landsuther", "fafnirs-storeroom", "volunder", "isle-of-death", "iron-cove", "cliffs-of-the-raven", "lookout-tower", "forgotten-caverns", "buris-storeroom", "council-of-valkyries", "light-elf-outpost", "masons-channel", "thamurs-corpse", "well-of-urd", "the-oarsmen", "raider-hideout", "raider-stronghold", "raider-fort", "raider-keep", "derelict-outpost", "lost-treasury", "sanctuary-grove", "eternal-campfire", "kings-grave"],
    counts: { ragnarok: { ravens: 2 } },
  },
  {
    id: "tyrs-temple",
    realm: "midgard",
    name: n("Храм Тюра", "Týr's Temple"),
    official: "Týr's Temple",
    games: ["gow2018"],
    x: 505,
    y: 258,
    kind: "landmark",
    description: n(
      "Храм в центре озера. В его Комнате путешествий между мирами хранится корень Иггдрасиля.",
      "The temple at the centre of the lake. Its Realm Travel Room holds a root of Yggdrasil for journeys between the realms.",
    ),
    events: ["alfheim", "baldur-ambush"],
    characters: ["tyr"],
    connections: ["lake-of-nine", "tyrs-vault"],
    counts: { gow2018: { lore: 3, legendary: 2, nornir: 1 } },
  },
  {
    id: "tyrs-vault",
    realm: "midgard",
    name: n("Хранилище Тюра", "Týr's Vault"),
    official: "Týr's Vault",
    games: ["gow2018"],
    x: 590,
    y: 232,
    kind: "landmark",
    description: n(
      "Хранилище под храмом, полное ловушек и загадок. В конце героев ждут два тролля.",
      "A vault beneath the temple full of traps and puzzles. Two trolls await the heroes at the end.",
    ),
    enemies: [n("Два тролля", "Two trolls")],
    connections: ["tyrs-temple"],
  },
  {
    id: "foothills",
    realm: "midgard",
    name: n("Предгорья", "Foothills"),
    official: "Foothills",
    games: ["gow2018"],
    x: 650,
    y: 165,
    kind: "region",
    description: n("Подножие Горы — путь к вершине Мидгарда.", "The base of the Mountain, the road to Midgard's summit."),
    connections: ["lake-of-nine", "the-mountain"],
    counts: { gow2018: { ravens: 2, legendary: 2, nornir: 1, valkyries: 1 } },
    valkyrie: { game: "gow2018", name: "Geirdriful" },
  },
  {
    id: "the-mountain",
    realm: "midgard",
    name: n("Гора", "The Mountain"),
    official: "The Mountain",
    games: ["gow2018"],
    x: 745,
    y: 72,
    kind: "region",
    description: n(
      "Высочайшая вершина Мидгарда. Наверху Один держал Мимира в заточении в дереве.",
      "Midgard's highest peak. At the top, Odin kept Mímir imprisoned in a tree.",
    ),
    events: ["mimir", "baldur-ambush"],
    characters: ["mimir", "baldur", "magni-modi"],
    enemies: [n("Дракон Хрэзлир", "The dragon Hræzlyr")],
    connections: ["foothills"],
    counts: { gow2018: { artifacts: 6, lore: 7, ravens: 4, legendary: 3, nornir: 2, valkyries: 1 } },
    valkyrie: { game: "gow2018", name: "Eir" },
  },
  {
    id: "shores-of-nine",
    realm: "midgard",
    name: n("Берега Девяти", "Shores of Nine"),
    official: "Shores of Nine",
    games: ["gow2018", "ragnarok"],
    x: 395,
    y: 330,
    kind: "region",
    description: n(
      "Общий регион берегов и вод Озера Девяти.",
      "The collective region of the Lake of Nine's shores and waters.",
    ),
    connections: ["lake-of-nine"],
    counts: { gow2018: { lore: 7, artifacts: 4, legendary: 1, ravens: 1 } },
  },
  {
    id: "veithurgard",
    realm: "midgard",
    name: n("Вейтургард", "Veithurgard"),
    official: "Veithurgard",
    games: ["gow2018"],
    x: 300,
    y: 175,
    kind: "region",
    description: n("Регион на берегу Озера Девяти. Здесь томится один из трёх драконов.", "A region on the shore of the Lake of Nine, where one of the three dragons is held captive."),
    connections: ["lake-of-nine"],
    counts: { gow2018: { artifacts: 6, lore: 6, ravens: 3, legendary: 1, nornir: 1 } },
  },
  {
    id: "stone-falls",
    realm: "midgard",
    name: n("Каменные водопады", "Stone Falls"),
    official: "Stone Falls",
    games: ["gow2018"],
    x: 220,
    y: 250,
    kind: "region",
    description: n("Регион на берегу Озера Девяти.", "A region on the shore of the Lake of Nine."),
    connections: ["lake-of-nine"],
    counts: { gow2018: { legendary: 2, ravens: 1, artifacts: 1 } },
  },
  {
    id: "konunsgard",
    realm: "midgard",
    name: n("Конунсгард", "Konunsgard"),
    official: "Konunsgard",
    games: ["gow2018"],
    x: 420,
    y: 120,
    kind: "region",
    description: n("Регион на берегу Озера Девяти, где заточён один из трёх драконов.", "A region on the shore of the Lake of Nine, where one of the three dragons is imprisoned."),
    facts: [n("Название происходит от древнескандинавского konungr — «король».", "The name comes from Old Norse konungr, 'king'.")],
    connections: ["lake-of-nine"],
    counts: { gow2018: { ravens: 5, lore: 2, legendary: 1, nornir: 1 } },
  },
  {
    id: "northri",
    realm: "midgard",
    name: n("Крепость Нортри", "Northri Stronghold"),
    official: "Northri Stronghold",
    games: ["gow2018"],
    x: 560,
    y: 120,
    kind: "region",
    description: n("Крепость на берегу Озера Девяти.", "A stronghold on the shore of the Lake of Nine."),
    facts: [n("Northri — от древнескандинавского norðr, «север».", "Northri echoes Old Norse norðr, 'north'.")],
    connections: ["lake-of-nine"],
    counts: { gow2018: { ravens: 2, lore: 2 } },
  },
  {
    id: "landsuther",
    realm: "midgard",
    name: n("Ландсутерские копи", "Landsuther Mines"),
    official: "Landsuther Mines",
    games: ["gow2018"],
    x: 690,
    y: 470,
    kind: "region",
    description: n("Шахты на берегу Озера Девяти.", "Mines on the shore of the Lake of Nine."),
    facts: [n("В названии слышно древнескандинавское suðr — «юг».", "The name echoes Old Norse suðr, 'south'.")],
    connections: ["lake-of-nine"],
    counts: { gow2018: { ravens: 2 } },
  },
  {
    id: "fafnirs-storeroom",
    realm: "midgard",
    name: n("Хранилище Фафнира", "Fafnir's Storeroom"),
    official: "Fafnir's Storeroom",
    games: ["gow2018"],
    x: 800,
    y: 400,
    kind: "region",
    description: n("Сокровищница на берегу Озера Девяти, названная в честь Фафнира.", "A treasure vault on the shore of the Lake of Nine, named after Fáfnir."),
    facts: [n("Фафнир — гном, ставший драконом из-за жадности, в «Саге о Вёльсунгах». Его убил Сигурд.", "Fáfnir is the dwarf turned dragon by greed in the Völsunga saga, slain by Sigurd.")],
    connections: ["lake-of-nine"],
    counts: { gow2018: { ravens: 5, legendary: 1, nornir: 1 } },
  },
  {
    id: "volunder",
    realm: "midgard",
    name: n("Копи Волундра", "Volunder Mines"),
    official: "Volunder Mines",
    games: ["gow2018"],
    x: 760,
    y: 300,
    kind: "region",
    description: n("Шахты на берегу Озера Девяти.", "Mines on the shore of the Lake of Nine."),
    facts: [n("Имя отсылает к Вёлунду — легендарному кузнецу из «Песни о Вёлунде».", "The name recalls Völundr, the legendary smith of the Völundarkviða.")],
    connections: ["lake-of-nine"],
    counts: { gow2018: { lore: 3, ravens: 1, legendary: 1 } },
  },
  {
    id: "isle-of-death",
    realm: "midgard",
    name: n("Остров Смерти", "Isle of Death"),
    official: "Isle of Death",
    games: ["gow2018"],
    x: 610,
    y: 540,
    kind: "region",
    description: n("Остров на Озере Девяти.", "An island on the Lake of Nine."),
    connections: ["lake-of-nine"],
    counts: { gow2018: { legendary: 2, ravens: 1, artifacts: 1 } },
  },
  {
    id: "iron-cove",
    realm: "midgard",
    name: n("Железная бухта", "Iron Cove"),
    official: "Iron Cove",
    games: ["gow2018"],
    x: 465,
    y: 560,
    kind: "region",
    description: n("Бухта на Озере Девяти.", "A cove on the Lake of Nine."),
    connections: ["lake-of-nine"],
    counts: { gow2018: { legendary: 1, ravens: 1 } },
  },
  {
    id: "cliffs-of-the-raven",
    realm: "midgard",
    name: n("Утёсы Ворона", "Cliffs of the Raven"),
    official: "Cliffs of the Raven",
    games: ["gow2018"],
    x: 880,
    y: 250,
    kind: "region",
    description: n("Утёсы у Озера Девяти.", "Cliffs by the Lake of Nine."),
    connections: ["lake-of-nine"],
    counts: { gow2018: { legendary: 1, nornir: 1, ravens: 1, artifacts: 1 } },
  },
  {
    id: "lookout-tower",
    realm: "midgard",
    name: n("Сторожевая башня", "Lookout Tower"),
    official: "Lookout Tower",
    games: ["gow2018"],
    x: 880,
    y: 520,
    kind: "region",
    description: n("Башня у Озера Девяти.", "A tower by the Lake of Nine."),
    connections: ["lake-of-nine"],
    counts: { gow2018: { nornir: 1, artifacts: 1, ravens: 1 } },
  },
  {
    id: "forgotten-caverns",
    realm: "midgard",
    name: n("Забытые пещеры", "Forgotten Caverns"),
    official: "Forgotten Caverns",
    games: ["gow2018"],
    x: 330,
    y: 560,
    kind: "region",
    description: n("Пещеры у Озера Девяти.", "Caverns by the Lake of Nine."),
    connections: ["lake-of-nine"],
    counts: { gow2018: { nornir: 1, artifacts: 1, ravens: 2 } },
  },
  {
    id: "buris-storeroom",
    realm: "midgard",
    name: n("Хранилище Бури", "Buri's Storeroom"),
    official: "Buri's Storeroom",
    games: ["gow2018"],
    x: 320,
    y: 455,
    kind: "region",
    description: n("Хранилище на берегу Озера Девяти.", "A storeroom on the shore of the Lake of Nine."),
    facts: [n("Бури — первый бог в «Младшей Эдде», дед Одина.", "Búri is the first god of the Prose Edda, Odin's grandfather.")],
    connections: ["lake-of-nine"],
    counts: { gow2018: { legendary: 2, ravens: 1 } },
  },
  {
    id: "council-of-valkyries",
    realm: "midgard",
    name: n("Совет валькирий", "Council of Valkyries"),
    official: "Council of Valkyries",
    games: ["gow2018"],
    x: 610,
    y: 410,
    kind: "region",
    description: n(
      "Зал с тронами валькирий. Когда на троны возложены восемь шлемов, появляется королева Сигрун.",
      "A hall of Valkyrie thrones. When eight helms rest on the thrones, Queen Sigrun appears.",
    ),
    characters: ["sigrun", "valkyries"],
    connections: ["lake-of-nine"],
    counts: { gow2018: { lore: 1, ravens: 1, valkyries: 1 } },
    valkyrie: { game: "gow2018", name: "Sigrun" },
  },
  {
    id: "light-elf-outpost",
    realm: "midgard",
    name: n("Застава светлых эльфов", "Light Elf Outpost"),
    official: "Light Elf Outpost",
    games: ["gow2018"],
    x: 770,
    y: 560,
    kind: "region",
    description: n("Застава светлых эльфов в Мидгарде.", "A light elf outpost in Midgard."),
    connections: ["lake-of-nine"],
    counts: { gow2018: { legendary: 1, nornir: 1 } },
  },
  {
    id: "masons-channel",
    realm: "midgard",
    name: n("Канал каменщика", "The Mason's Channel"),
    official: "The Mason's Channel",
    games: ["gow2018"],
    x: 210,
    y: 120,
    kind: "region",
    description: n("Регион на Озере Девяти.", "A region on the Lake of Nine."),
    connections: ["lake-of-nine"],
  },
  {
    id: "thamurs-corpse",
    realm: "midgard",
    name: n("Тело Тамура", "Thamur's Corpse"),
    official: "Thamur's Corpse",
    games: ["gow2018"],
    x: 95,
    y: 65,
    kind: "region",
    description: n(
      "Застывшее тело великана-каменщика Тамура. Здесь герои добывают его волшебное зубило.",
      "The frozen body of the giant stonemason Thamur. Here the heroes recover his magic chisel.",
    ),
    connections: ["lake-of-nine"],
    counts: { gow2018: { ravens: 2, valkyries: 1 } },
    valkyrie: { game: "gow2018", name: "Gunnr" },
  },
  {
    id: "well-of-urd",
    realm: "midgard",
    name: n("Источник Урд", "Well of Urd"),
    official: "Well of Urd",
    games: ["ragnarok"],
    x: 300,
    y: 175,
    kind: "region",
    description: n("Обитель норн в Мидгарде.", "The dwelling of the Norns in Midgard."),
    events: ["draupnir"],
    characters: ["norns"],
    facts: [n("В мифе Урдарбрунн — источник у корня Иггдрасиля, у которого живут норны.", "In myth Urðarbrunnr is the well at the root of Yggdrasil where the Norns live.")],
    connections: ["lake-of-nine"],
    counts: { ragnarok: { ravens: 1, nornir: 1 } },
  },
  {
    id: "the-oarsmen",
    realm: "midgard",
    name: n("Гребцы", "The Oarsmen"),
    official: "The Oarsmen",
    games: ["ragnarok"],
    x: 420,
    y: 120,
    kind: "region",
    description: n("Регион Мидгарда во время Фимбулвинтера.", "A Midgard region during Fimbulwinter."),
    connections: ["lake-of-nine"],
    counts: { ragnarok: { ravens: 1, nornir: 1 } },
  },
  {
    id: "derelict-outpost",
    realm: "midgard",
    name: n("Заброшенная застава", "The Derelict Outpost"),
    official: "The Derelict Outpost",
    games: ["ragnarok"],
    x: 770,
    y: 560,
    kind: "region",
    description: n("Регион Мидгарда во время Фимбулвинтера.", "A Midgard region during Fimbulwinter."),
    connections: ["lake-of-nine"],
    counts: { ragnarok: { ravens: 2 } },
  },
  {
    id: "raider-hideout",
    realm: "midgard",
    name: n("Убежище разбойников", "Raider Hideout"),
    official: "Raider Hideout",
    games: ["ragnarok"],
    x: 560,
    y: 120,
    kind: "region",
    description: n("Одно из логовищ разбойников Мидгарда.", "One of the Midgard raiders' lairs."),
    connections: ["lake-of-nine"],
    counts: { ragnarok: { nornir: 1 } },
  },
  {
    id: "raider-stronghold",
    realm: "midgard",
    name: n("Твердыня разбойников", "Raider Stronghold"),
    official: "Raider Stronghold",
    games: ["ragnarok"],
    x: 690,
    y: 470,
    kind: "region",
    description: n("Одно из логовищ разбойников Мидгарда.", "One of the Midgard raiders' lairs."),
    connections: ["lake-of-nine"],
  },
  {
    id: "raider-fort",
    realm: "midgard",
    name: n("Форт разбойников", "Raider Fort"),
    official: "Raider Fort",
    games: ["ragnarok"],
    x: 800,
    y: 400,
    kind: "region",
    description: n("Одно из логовищ разбойников Мидгарда.", "One of the Midgard raiders' lairs."),
    connections: ["lake-of-nine"],
  },
  {
    id: "raider-keep",
    realm: "midgard",
    name: n("Цитадель разбойников", "Raider Keep"),
    official: "Raider Keep",
    games: ["ragnarok"],
    x: 880,
    y: 250,
    kind: "region",
    description: n("Одно из логовищ разбойников Мидгарда.", "One of the Midgard raiders' lairs."),
    connections: ["lake-of-nine"],
  },
  {
    id: "lost-treasury",
    realm: "midgard",
    name: n("Затерянная сокровищница", "The Lost Treasury"),
    official: "The Lost Treasury",
    games: ["ragnarok"],
    x: 610,
    y: 540,
    kind: "region",
    description: n("Регион Мидгарда во время Фимбулвинтера.", "A Midgard region during Fimbulwinter."),
    connections: ["lake-of-nine"],
    counts: { ragnarok: { nornir: 1 } },
  },
  {
    id: "sanctuary-grove",
    realm: "midgard",
    name: n("Священная роща", "Sanctuary Grove"),
    official: "Sanctuary Grove",
    games: ["ragnarok"],
    x: 220,
    y: 250,
    kind: "region",
    description: n("Регион Мидгарда во время Фимбулвинтера.", "A Midgard region during Fimbulwinter."),
    connections: ["lake-of-nine"],
  },
  {
    id: "eternal-campfire",
    realm: "midgard",
    name: n("Вечный костёр", "The Eternal Campfire"),
    official: "The Eternal Campfire",
    games: ["ragnarok"],
    x: 330,
    y: 560,
    kind: "region",
    description: n("Регион Мидгарда во время Фимбулвинтера.", "A Midgard region during Fimbulwinter."),
    connections: ["lake-of-nine"],
  },
  {
    id: "kings-grave",
    realm: "midgard",
    name: n("Могила короля", "King's Grave"),
    official: "King's Grave",
    games: ["ragnarok"],
    x: 880,
    y: 520,
    kind: "region",
    description: n("Регион Мидгарда во время Фимбулвинтера.", "A Midgard region during Fimbulwinter."),
    connections: ["lake-of-nine"],
  },

  /* ---------- ALFHEIM ---------- */
  {
    id: "alfheim-realm",
    realm: "alfheim",
    name: n("Альвхейм (2018)", "Alfheim (2018)"),
    official: "Alfheim",
    games: ["gow2018"],
    x: 300,
    y: 330,
    kind: "hub",
    description: n(
      "В God of War (2018) весь Альвхейм учитывается как один регион. Кратос и Атрей проходят его до храма Света, где сражаются с королём тёмных эльфов.",
      "In God of War (2018) all of Alfheim counts as a single region. Kratos and Atreus cross it to the Temple of Light, where they fight the dark elf king.",
    ),
    events: ["alfheim"],
    characters: ["svartaljofurr"],
    enemies: [n("Тёмные эльфы", "Dark elves"), n("Свартальёфурр", "Svartáljǫfurr")],
    connections: ["temple-of-light"],
    valkyrie: { game: "gow2018", name: "Olrun" },
  },
  {
    id: "temple-of-light",
    realm: "alfheim",
    name: n("Храм Света", "Temple of Light"),
    official: "Temple of Light",
    games: ["gow2018", "ragnarok"],
    x: 520,
    y: 300,
    kind: "landmark",
    description: n("Храм, в котором заключён Свет Альвхейма.", "The temple that holds the Light of Alfheim."),
    events: ["alfheim", "tyr-rescue"],
    connections: ["alfheim-realm", "the-strond", "the-barrens", "the-canyons"],
    counts: { ragnarok: { ravens: 2, nornir: 1 } },
  },
  {
    id: "the-strond",
    realm: "alfheim",
    name: n("Стронд", "The Strond"),
    official: "The Strond",
    games: ["ragnarok"],
    x: 300,
    y: 470,
    kind: "region",
    description: n("Регион Альвхейма в Ragnarök.", "An Alfheim region in Ragnarök."),
    facts: [n("Strond — древнескандинавское «берег».", "Strǫnd is Old Norse for 'shore'.")],
    connections: ["temple-of-light"],
    counts: { ragnarok: { ravens: 1, nornir: 2 } },
  },
  {
    id: "the-canyons",
    realm: "alfheim",
    name: n("Каньоны", "The Canyons"),
    official: "The Canyons",
    games: ["ragnarok"],
    x: 700,
    y: 180,
    kind: "region",
    description: n("Регион Альвхейма в Ragnarök.", "An Alfheim region in Ragnarök."),
    connections: ["temple-of-light", "the-forbidden-sands"],
    counts: { ragnarok: { ravens: 1 } },
  },
  {
    id: "the-below",
    realm: "alfheim",
    name: n("Подземье", "The Below"),
    official: "The Below",
    games: ["ragnarok"],
    x: 520,
    y: 520,
    kind: "region",
    description: n("Регион Альвхейма в Ragnarök.", "An Alfheim region in Ragnarök."),
    connections: ["the-barrens"],
    counts: { ragnarok: { nornir: 1 } },
  },
  {
    id: "the-barrens",
    realm: "alfheim",
    name: n("Пустоши", "The Barrens"),
    official: "The Barrens",
    games: ["ragnarok"],
    x: 690,
    y: 420,
    kind: "region",
    description: n("Регион Альвхейма в Ragnarök.", "An Alfheim region in Ragnarök."),
    connections: ["temple-of-light", "the-below", "the-burrows", "the-forbidden-sands"],
    counts: { ragnarok: { ravens: 2, nornir: 1 } },
  },
  {
    id: "the-burrows",
    realm: "alfheim",
    name: n("Норы", "The Burrows"),
    official: "The Burrows",
    games: ["ragnarok"],
    x: 860,
    y: 520,
    kind: "region",
    description: n("Регион Альвхейма в Ragnarök.", "An Alfheim region in Ragnarök."),
    connections: ["the-barrens"],
  },
  {
    id: "the-forbidden-sands",
    realm: "alfheim",
    name: n("Запретные пески", "The Forbidden Sands"),
    official: "The Forbidden Sands",
    games: ["ragnarok"],
    x: 870,
    y: 260,
    kind: "region",
    description: n("Пустынный регион Альвхейма в Ragnarök.", "A desert region of Alfheim in Ragnarök."),
    connections: ["the-barrens", "the-canyons"],
    counts: { ragnarok: { ravens: 4, nornir: 2 } },
  },

  /* ---------- HELHEIM ---------- */
  {
    id: "helheim-realm",
    realm: "helheim",
    name: n("Хельхейм (2018)", "Helheim (2018)"),
    official: "Helheim",
    games: ["gow2018"],
    x: 380,
    y: 330,
    kind: "hub",
    description: n(
      "В God of War (2018) весь Хельхейм учитывается как один регион. Здесь Кратос добывает сердце Стража моста, а позже возвращается, упав сюда во время боя с Бальдром.",
      "In God of War (2018) all of Helheim counts as a single region. Here Kratos takes the Bridge Keeper's heart, and later returns after falling here in the fight with Baldur.",
    ),
    events: ["blades-return", "baldur-ambush"],
    characters: ["bridge-keeper", "kratos", "atreus"],
    enemies: [n("Страж моста", "The Bridge Keeper")],
    connections: [],
    valkyrie: { game: "gow2018", name: "Róta" },
  },
  {
    id: "the-gleaming-bale",
    realm: "helheim",
    name: n("Сверкающая беда", "The Gleaming Bale"),
    official: "The Gleaming Bale",
    games: ["ragnarok"],
    x: 280,
    y: 460,
    kind: "region",
    description: n("Регион Хельхейма в Ragnarök.", "A Helheim region in Ragnarök."),
    connections: ["helgrind"],
  },
  {
    id: "helgrind",
    realm: "helheim",
    name: n("Хельгринд", "Helgrind"),
    official: "Helgrind",
    games: ["ragnarok"],
    x: 520,
    y: 300,
    kind: "region",
    description: n("Регион Хельхейма в Ragnarök.", "A Helheim region in Ragnarök."),
    events: ["garm"],
    facts: [n("Хельгринд в мифе — «врата Хель», ворота царства мёртвых.", "In myth Helgrindr is 'Hel's gate', the gate of the realm of the dead.")],
    connections: ["the-gleaming-bale", "hels-perch"],
    counts: { ragnarok: { ravens: 2 } },
  },
  {
    id: "hels-perch",
    realm: "helheim",
    name: n("Насест Хель", "Hel's Perch"),
    official: "Hel's Perch",
    games: ["ragnarok"],
    x: 760,
    y: 170,
    kind: "region",
    description: n("Регион Хельхейма в Ragnarök.", "A Helheim region in Ragnarök."),
    connections: ["helgrind"],
  },

  /* ---------- JOTUNHEIM ---------- */
  {
    id: "jotunheim-peak",
    realm: "jotunheim",
    name: n("Вершина Йотунхейма", "Jötunheim's Peak"),
    official: "Jötunheim",
    games: ["gow2018"],
    x: 680,
    y: 140,
    kind: "landmark",
    description: n(
      "Высочайшая вершина девяти миров, куда герои несут прах Фэй. В храме великанов — фрески с их судьбой.",
      "The highest peak in all the realms, where the heroes carry Faye's ashes. The giants' temple holds murals of their fate.",
    ),
    events: ["jotunheim"],
    characters: ["faye", "kratos", "atreus"],
    connections: [],
  },
  {
    id: "angrbodas-treehouse",
    realm: "jotunheim",
    name: n("Домик Ангрбоды", "Angrboda's Treehouse"),
    official: "Angrboda's Treehouse",
    games: ["ragnarok"],
    x: 330,
    y: 400,
    kind: "region",
    description: n(
      "Дом Ангрбоды в Железном лесу, единственный регион Йотунхейма в списках полноты Ragnarök.",
      "Angrboda's home in the Ironwood, the only Jötunheim region in Ragnarök's completion lists.",
    ),
    events: ["angrboda", "aftermath"],
    characters: ["angrboda", "atreus"],
    facts: [n("Железный лес (Ярнвид) в мифе — родина Ангрбоды и волчьего племени.", "In myth the Iron Wood (Járnviðr) is Angrboða's home and the birthplace of wolves.")],
    connections: [],
  },

  /* ---------- MUSPELHEIM ---------- */
  {
    id: "trials-of-muspelheim",
    realm: "muspelheim",
    name: n("Испытания Муспельхейма", "Trials of Muspelheim"),
    official: "Trials of Muspelheim",
    games: ["gow2018"],
    x: 450,
    y: 380,
    kind: "hub",
    description: n(
      "Шесть испытаний, ведущих к вершине вулкана, где ждёт валькирия Гёндуль.",
      "Six trials leading to the top of the volcano, where the Valkyrie Göndul waits.",
    ),
    connections: [],
    valkyrie: { game: "gow2018", name: "Göndul" },
  },
  {
    id: "burning-cliffs",
    realm: "muspelheim",
    name: n("Горящие утёсы", "Burning Cliffs"),
    official: "Burning Cliffs",
    games: ["ragnarok"],
    x: 280,
    y: 470,
    kind: "region",
    description: n("Регион Муспельхейма в Ragnarök.", "A Muspelheim region in Ragnarök."),
    connections: ["surtrs-forge", "the-crucible"],
    counts: { ragnarok: { ravens: 1, nornir: 1 } },
  },
  {
    id: "surtrs-forge",
    realm: "muspelheim",
    name: n("Кузница Сурта", "Surtr's Forge"),
    official: "Surtr's Forge",
    games: ["ragnarok"],
    x: 640,
    y: 200,
    kind: "region",
    description: n("Дом Сурта и Синмары.", "The home of Surtr and Sinmara."),
    events: ["surtr"],
    characters: ["surtr", "hrist-mist"],
    enemies: [n("Валькирии Христ и Мист", "The Valkyries Hrist and Mist")],
    connections: ["burning-cliffs"],
    counts: { ragnarok: { ravens: 1 } },
  },
  {
    id: "the-crucible",
    realm: "muspelheim",
    name: n("Горнило", "The Crucible"),
    official: "The Crucible",
    games: ["ragnarok"],
    x: 760,
    y: 470,
    kind: "region",
    description: n("Арена боевых испытаний Муспельхейма в Ragnarök.", "Muspelheim's arena of combat trials in Ragnarök."),
    connections: ["burning-cliffs"],
    counts: { ragnarok: { nornir: 1 } },
  },

  /* ---------- NIFLHEIM ---------- */
  {
    id: "mist-maze",
    realm: "niflheim",
    name: n("Лабиринт тумана", "The Mist Maze"),
    official: "Niflheim",
    games: ["gow2018"],
    x: 450,
    y: 340,
    kind: "hub",
    description: n(
      "Меняющийся лабиринт ядовитого тумана — необязательное испытание 2018 года. Здесь сражается валькирия Хильд.",
      "A shifting labyrinth of poison mist, an optional challenge in 2018. The Valkyrie Hildr fights here.",
    ),
    connections: [],
    valkyrie: { game: "gow2018", name: "Hildr" },
  },
  {
    id: "mist-fields",
    realm: "niflheim",
    name: n("Туманные поля", "Mist Fields"),
    official: "Mist Fields",
    games: ["ragnarok"],
    x: 300,
    y: 420,
    kind: "region",
    description: n("Регион Нифльхейма в Ragnarök.", "A Niflheim region in Ragnarök."),
    connections: ["raven-tree", "aesir-prison"],
  },
  {
    id: "raven-tree",
    realm: "niflheim",
    name: n("Древо воронов", "The Raven Tree"),
    official: "The Raven Tree",
    games: ["ragnarok"],
    x: 560,
    y: 180,
    kind: "landmark",
    description: n(
      "Дерево, на котором открываются шесть легендарных сундуков — по мере того как игрок уничтожает воронов Одина (6, 12, 18, 28, 38 и 48).",
      "A tree where six Legendary Chests unlock as the player destroys Odin's Ravens (at 6, 12, 18, 28, 38 and 48).",
    ),
    connections: ["mist-fields"],
  },
  {
    id: "aesir-prison",
    realm: "niflheim",
    name: n("Обломки тюрьмы асов", "Aesir Prison Wreckage"),
    official: "Aesir Prison Wreckage",
    games: ["ragnarok"],
    x: 760,
    y: 440,
    kind: "region",
    description: n(
      "Обломки асгардской тюрьмы, рухнувшей в Нифльхейм. Здесь находят настоящего Тюра.",
      "The wreckage of an Asgardian prison that fell into Niflheim. The real Týr is found here.",
    ),
    events: ["aftermath"],
    characters: ["tyr"],
    connections: ["mist-fields"],
    counts: { ragnarok: { nornir: 1 } },
  },

  /* ---------- SVARTALFHEIM ---------- */
  ...(
    [
      ["aurvangar", "Aurvangar Wetlands", "Болота Аурвангар", 120, 470, { ravens: 1, nornir: 2 }, "Aurvangar — «глинистые поля» из «Прорицания вёльвы», откуда, по преданию, пошёл род гномов.", "Aurvangar, 'mud plains', appear in the Völuspá as the land from which a line of dwarves came."],
      ["nidavellir", "Nidavellir", "Нидавеллир", 280, 330, { ravens: 1 }, "Нидавеллир в «Прорицании вёльвы» — место, где стоит золотой чертог рода Синдри.", "In the Völuspá, Niðavellir is where the golden hall of Sindri's kin stands."],
      ["sverd-sands", "Sverd Sands", "Пески Сверд", 420, 520, {}, "Sverð — «меч» по-древнескандинавски.", "Sverð is Old Norse for 'sword'."],
      ["alberich-hollow", "Alberich Hollow", "Лощина Альбериха", 560, 430, { ravens: 1 }, "Альберих — гном-хранитель сокровищ из «Песни о Нибелунгах».", "Alberich is the treasure-guarding dwarf of the Nibelungenlied."],
      ["modvitnirs-rig", "Modvitnir's Rig", "Вышка Модвитнира", 650, 560, {}, null, null],
      ["the-watchtower", "The Watchtower", "Сторожевая башня", 760, 120, { ravens: 1 }, null, null],
      ["radsvinns-rig", "Radsvinn's Rig", "Вышка Радсвинна", 720, 320, { ravens: 1, nornir: 1 }, "Ráðsviðr — имя гнома в перечне «Прорицания вёльвы».", "Ráðsviðr is a dwarf's name in the Völuspá's list of dwarves."],
      ["althjofs-rig", "Althjof's Rig", "Вышка Альтьофа", 840, 420, { ravens: 1 }, "Alþjófr — имя гнома в перечне «Прорицания вёльвы».", "Alþjófr is a dwarf's name in the Völuspá's list of dwarves."],
      ["alberich-island", "Alberich Island", "Остров Альбериха", 620, 250, { ravens: 2, nornir: 1 }, null, null],
      ["lyngbakr-island", "Lyngbakr Island", "Остров Люнгбакр", 900, 240, { ravens: 1 }, "Люнгбакр — китоподобное чудовище из исландских преданий, которое моряки принимали за остров.", "Lyngbakr is a whale-like monster of Icelandic lore that sailors mistook for an island."],
      ["dragon-beach", "Dragon Beach", "Драконий берег", 900, 560, { nornir: 1 }, null, null],
      ["myrkr-tunnels", "Myrkr Tunnels", "Туннели Мюркр", 470, 140, { nornir: 1 }, "Myrkr — «тьма» по-древнескандинавски.", "Myrkr is Old Norse for 'darkness'."],
      ["the-forge", "The Forge", "Кузница", 300, 150, { ravens: 2, nornir: 1 }, null, null],
      ["the-applecore", "The Applecore", "Яблочная сердцевина", 140, 240, { ravens: 1, nornir: 2 }, null, null],
      ["jarnsmida", "Jarnsmida Pitmines", "Карьеры Ярнсмида", 130, 90, { ravens: 1, nornir: 1 }, "Járnsmíða — «ковка железа».", "Járnsmíða means 'iron-smithing'."],
    ] as const
  ).map(([id, en, ru, x, y, c, fru, fen]): MapLocation => ({
    id,
    realm: "svartalfheim",
    name: n(ru, en),
    official: en,
    games: ["ragnarok"],
    x,
    y,
    kind: id === "the-forge" ? "landmark" : "region",
    description:
      id === "the-forge"
        ? n("Кузница, где Кратос и Брок перековали кольцо Драупнир в копьё.", "The forge where Kratos and Brok reforged the ring Draupnir into a spear.")
        : id === "aurvangar"
          ? n("Болотистый регион Свартальвхейма.", "A marshland region of Svartalfheim.")
          : n("Регион Свартальвхейма в Ragnarök.", "A Svartalfheim region in Ragnarök."),
    events: id === "the-forge" ? ["draupnir"] : undefined,
    characters: id === "the-forge" ? ["brok", "kratos"] : undefined,
    facts: fru && fen ? [n(fru, fen)] : undefined,
    connections: svartConnections[id] ?? [],
    counts: Object.keys(c).length ? { ragnarok: c as Counts } : undefined,
  })),

  /* ---------- VANAHEIM ---------- */
  ...(
    [
      ["southern-wilds", "The Southern Wilds", "Южные дебри", 140, 520, { ravens: 1, nornir: 1 }, null, null],
      ["freyrs-camp", "Freyr's Camp", "Лагерь Фрейра", 300, 420, { ravens: 1 }, null, null],
      ["eastern-barri", "Eastern Barri Woods", "Восточный лес Барри", 470, 470, { ravens: 1, nornir: 1 }, "Барри — роща, где, по «Речам Скирнира», Герд согласилась встретиться с Фрейром.", "Barri is the grove where, in the Skírnismál, Gerðr agrees to meet Freyr."],
      ["abandoned-village", "The Abandoned Village", "Заброшенная деревня", 220, 300, { ravens: 1, nornir: 1 }, null, null],
      ["pilgrims-landing", "Pilgrim's Landing", "Пристань паломников", 90, 380, {}, null, null],
      ["noatuns-garden", "Noatun's Garden", "Сад Ноатуна", 380, 250, {}, "Ноатун — чертог Ньёрда, отца Фрейра и Фрейи.", "Nóatún is the hall of Njörðr, father of Freyr and Freyja."],
      ["cliffside-ruins", "Cliffside Ruins", "Руины на утёсе", 520, 140, { nornir: 1 }, null, null],
      ["veiled-passage", "The Veiled Passage", "Сокрытый проход", 620, 330, { ravens: 1, nornir: 1 }, null, null],
      ["goddess-falls", "Goddess Falls", "Водопад Богини", 700, 160, { ravens: 1, nornir: 1 }, null, null],
      ["vanir-shrine", "Vanir Shrine", "Святилище ванов", 380, 110, {}, null, null],
      ["river-delta", "River Delta", "Дельта реки", 600, 560, { ravens: 2 }, null, null],
      ["western-barri", "Western Barri Woods", "Западный лес Барри", 90, 200, {}, null, null],
      ["the-jungle", "The Jungle (The Crater)", "Джунгли (Кратер)", 800, 290, { ravens: 1, nornir: 1 }, null, null],
      ["the-sinkholes", "The Sinkholes (The Crater)", "Провалы (Кратер)", 900, 430, { ravens: 1, nornir: 2 }, null, null],
      ["the-plains", "The Plains (The Crater)", "Равнины (Кратер)", 800, 540, { ravens: 5, nornir: 2 }, null, null],
    ] as const
  ).map(([id, en, ru, x, y, c, fru, fen]): MapLocation => ({
    id,
    realm: "vanaheim",
    name: n(ru, en),
    official: en,
    games: ["ragnarok"],
    x,
    y,
    kind: "region",
    description:
      id === "freyrs-camp"
        ? n("Лагерь сопротивления ванов во главе с Фрейром.", "The camp of the Vanir resistance led by Freyr.")
        : n("Регион Ванахейма в Ragnarök.", "A Vanaheim region in Ragnarök."),
    characters: id === "freyrs-camp" ? ["freyr"] : undefined,
    facts: fru && fen ? [n(fru, fen)] : undefined,
    connections: vanaConnections[id] ?? [],
    counts: Object.keys(c).length ? { ragnarok: c as Counts } : undefined,
  })),

  /* ---------- ASGARD ---------- */
  {
    id: "asgard-wall",
    realm: "asgard",
    name: n("Стена Асгарда", "The Wall of Asgard"),
    official: "Asgard",
    games: ["ragnarok"],
    x: 520,
    y: 330,
    kind: "hub",
    description: n(
      "Огромная стена, за которой живут асы. В Рагнарёк её разрушает Синдри, и армии миров врываются внутрь.",
      "The vast wall behind which the Aesir live. At Ragnarök Sindri breaks it, and the armies of the realms pour in.",
    ),
    events: ["atreus-asgard", "ragnarok"],
    characters: ["odin", "thor", "thrud", "sif", "heimdall"],
    enemies: [n("Один", "Odin"), n("Тор", "Thor")],
    connections: [],
  },
];

export const locationById = Object.fromEntries(locations.map((l) => [l.id, l])) as Record<string, MapLocation>;

export function locationsFor(realm: string, game: MapGame): MapLocation[] {
  return locations.filter((l) => l.realm === realm && l.games.includes(game));
}

/** Per-realm sum of verified per-region counts for one collectible type. */
export function realmCount(realm: string, game: MapGame, key: CollectibleKey): number | null {
  const meta = collectibleByKey[key];
  if (!meta.perRegion[game] || meta.total[game] === null) return null;
  const r = realmById[realm];
  let sum = r.realmCounts?.[game]?.[key] ?? 0;
  for (const l of locationsFor(realm, game)) sum += l.counts?.[game]?.[key] ?? 0;
  return sum;
}
