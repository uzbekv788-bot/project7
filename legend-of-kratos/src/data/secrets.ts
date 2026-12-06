import type { L } from "@/lib/i18n";
import type { GameId } from "./types";

/**
 * confirmed — shown or stated in the games themselves
 * developer — stated by the developers or the publisher (with source)
 * myth      — a reference to real mythology that the games draw on
 * theory    — fan speculation, NOT confirmed
 */
export type SecretLabel = "confirmed" | "developer" | "myth" | "theory";

export interface Secret {
  id: string;
  label: SecretLabel;
  title: L;
  body: L;
  games: GameId[];
  source?: { name: string; url?: string };
  characters?: string[];
}

export const secrets: Secret[] = [
  {
    id: "laufey",
    label: "confirmed",
    title: { ru: "Имя, которое всё объясняло", en: "The name that explained everything" },
    body: {
      ru: "Фэй — сокращение от Лаувейи. В скандинавском мифе Лаувейя — мать Локи, и в финале 2018 года великаны называют Атрея Локи. Ответ был спрятан в имени матери с самого начала.",
      en: "Faye is short for Laufey. In Norse myth Laufey is Loki's mother, and at the end of the 2018 game the giants call Atreus Loki. The answer was hidden in his mother's name all along.",
    },
    games: ["gow2018"],
    characters: ["faye", "atreus"],
  },
  {
    id: "one-shot",
    label: "developer",
    title: { ru: "Игра без единой склейки", en: "A game without a single cut" },
    body: {
      ru: "God of War (2018) показана одним непрерывным кадром: ни склеек камеры, ни экранов загрузки, ни затемнений между игрой и роликами. Кори Барлог рассказывал, что около 40% команды поначалу были против из-за объёма работы.",
      en: "God of War (2018) is presented as one continuous shot: no camera cuts, no loading screens, no fades between gameplay and cutscenes. Cory Barlog said about 40% of the team initially disagreed because of the extra work.",
    },
    games: ["gow2018"],
    source: { name: "Cory Barlog, interviews (Polygon, Eurogamer)" },
  },
  {
    id: "other-pantheons",
    label: "developer",
    title: { ru: "Другие пантеоны существуют", en: "Other pantheons exist" },
    body: {
      ru: "Кори Барлог говорил Game Informer, что игра намекает на сосуществование других мифологий, в том числе кельтской и японской. Мимир сам пришёл в скандинавский мир из кельтского, где его звали Пак.",
      en: "Cory Barlog told Game Informer that the game alludes to other mythologies existing alongside it, including Celtic and Japanese. Mímir himself came to the Norse world from the Celtic one, where he was called Puck.",
    },
    games: ["gow2018", "ragnarok"],
    source: { name: "Game Informer #298, February 2018" },
    characters: ["mimir"],
  },
  {
    id: "stolen-treasures",
    label: "confirmed",
    title: { ru: "«Украденные сокровища»", en: "The 'Stolen Treasures'" },
    body: {
      ru: "В Мидгарде Ragnarök есть набор артефактов «Украденные сокровища»: Fert, Ankh, Lyre, Janbiya, Kila и Maya. Названия отсылают к предметам разных культур — египетскому анху, греческой лире, арабскому кинжалу джамбия, тибетскому ритуальному кинжалу кила.",
      en: "Ragnarök's Midgard holds an artifact set called 'Stolen Treasures': Fert, Ankh, Lyre, Janbiya, Kila and Maya. The names point to objects from different cultures: the Egyptian ankh, the Greek lyre, the Arabian janbiya dagger, the Tibetan kila ritual dagger.",
    },
    games: ["ragnarok"],
  },
  {
    id: "stolen-treasures-theory",
    label: "theory",
    title: { ru: "Намёк на следующие мифологии?", en: "A hint at future mythologies?" },
    body: {
      ru: "Фанаты считают «Украденные сокровища» и рассказы о путешествиях Тюра намёком на будущие игры в египетской или других мифологиях. Студия этого не подтверждала.",
      en: "Fans read the 'Stolen Treasures' and the stories of Týr's travels as hints at future games set in Egyptian or other mythologies. The studio has not confirmed this.",
    },
    games: ["ragnarok"],
    characters: ["tyr"],
  },
  {
    id: "greek-runics",
    label: "confirmed",
    title: { ru: "Греческое эхо в рунах", en: "Greek echoes in the runes" },
    body: {
      ru: "Часть рунических атак Ragnarök носит имена из греческого прошлого Кратоса: «Возмездие Аида», «Вспышка Гелиоса», «Буйство Фурий», «Немейский сокрушитель», «Ярость Тартара», «Извержение Атласа», «Циклон Хаоса».",
      en: "Some of Ragnarök's runic attacks are named after Kratos's Greek past: Hades Retribution, Helios Flare, Rampage of the Furies, Nemean Crush, Tartarus Rage, Atlas Eruption and Cyclone of Chaos.",
    },
    games: ["ragnarok"],
  },
  {
    id: "serpent-loop",
    label: "confirmed",
    title: { ru: "Змей, который старше себя", en: "The serpent older than itself" },
    body: {
      ru: "В 2018 году Мимир говорит, что Ёрмунганд уже пережил свою битву с Тором и был отброшен в прошлое. В Ragnarök Атрей помещает душу великана в змею, а в Рагнарёк Тор отбрасывает выросшего Змея назад во времени — петля замыкается.",
      en: "In 2018 Mímir says Jörmungandr has already lived through his battle with Thor and been flung into the past. In Ragnarök Atreus places a giant's soul into a snake, and at Ragnarök Thor hurls the grown Serpent back in time, closing the loop.",
    },
    games: ["gow2018", "ragnarok"],
    characters: ["jormungandr", "atreus", "thor"],
  },
  {
    id: "mimir-eye",
    label: "confirmed",
    title: { ru: "Глаз в статуе", en: "The eye in the statue" },
    body: {
      ru: "Недостающий глаз Мимира оказался в статуе Тора, которую проглотил ненавидящий Тора Ёрмунганд. Чтобы достать его, Кратос и Атрей забираются в чрево Змея.",
      en: "Mímir's missing eye was inside a statue of Thor that Jörmungandr, who hates Thor, had swallowed. To retrieve it, Kratos and Atreus climb into the Serpent's belly.",
    },
    games: ["gow2018"],
    characters: ["mimir", "jormungandr"],
  },
  {
    id: "dragons",
    label: "confirmed",
    title: { ru: "Драконы были гномами", en: "The dragons were dwarves" },
    body: {
      ru: "Три дракона Мидгарда — Фафнир, Отр и Регин — гномы, превращённые в драконов. Их можно освободить в побочных заданиях. В «Саге о Вёльсунгах» это братья, сыновья Хрейдмара.",
      en: "Midgard's three dragons, Fáfnir, Ótr and Reginn, are dwarves turned into dragons who can be freed in side quests. In the Völsunga saga they are brothers, the sons of Hreiðmarr.",
    },
    games: ["gow2018"],
  },
  {
    id: "secret-ending",
    label: "confirmed",
    title: { ru: "Секретная концовка 2018 года", en: "The 2018 secret ending" },
    body: {
      ru: "Если после титров вернуться домой и лечь спать, Атрею снится, как к их дому приходит Тор. Эта сцена готовит начало Ragnarök.",
      en: "If you return home after the credits and rest, Atreus dreams of Thor arriving at their house. The scene sets up the opening of Ragnarök.",
    },
    games: ["gow2018"],
    characters: ["thor", "atreus"],
  },
  {
    id: "mural",
    label: "confirmed",
    title: { ru: "Фреска, которая солгала", en: "The mural that lied" },
    body: {
      ru: "В Йотунхейме фреска, казалось, предсказывала смерть Кратоса на руках сына. В конце Ragnarök Ангрбода показывает другую фреску, которую разрушила Фэй, а Кратос находит изображение себя как почитаемого бога надежды. Пророчества в этой саге не неизбежны.",
      en: "In Jötunheim a mural seemed to foretell Kratos dying in his son's arms. At the end of Ragnarök Angrboda shows a mural Faye had destroyed, and Kratos finds himself depicted as a revered god of hope. Prophecy in this saga is not destiny.",
    },
    games: ["gow2018", "ragnarok"],
    characters: ["kratos", "faye", "angrboda"],
  },
  {
    id: "voices",
    label: "developer",
    title: { ru: "Два голоса Кратоса", en: "Two voices of Kratos" },
    body: {
      ru: "В греческих играх Кратоса озвучивал Терренс Карсон, в скандинавских — Кристофер Джадж. Карсон вернулся в 2026 году в Sons of Sparta и перезаписывает реплики для ремейка греческой трилогии.",
      en: "Terrence C. Carson voiced Kratos in the Greek games and Christopher Judge in the Norse ones. Carson returned in 2026 for Sons of Sparta and is re-recording his lines for the Greek trilogy remake.",
    },
    games: ["sons", "gow2018", "ragnarok"],
    source: { name: "PlayStation Blog, 12 February 2026", url: "https://blog.playstation.com/2026/02/12/god-of-war-greek-trilogy-remake-in-development-god-of-war-sons-of-sparta-out-now/" },
    characters: ["kratos"],
  },
  {
    id: "remake",
    label: "developer",
    title: { ru: "Ремейк греческой трилогии", en: "A Greek trilogy remake" },
    body: {
      ru: "12 февраля 2026 года Sony объявила, что ремейк греческой трилогии находится в разработке, и в тот же день выпустила Sons of Sparta, созданную Mega Cat Studios вместе с Santa Monica Studio.",
      en: "On 12 February 2026 Sony announced that a remake of the Greek trilogy is in development, and released Sons of Sparta, made by Mega Cat Studios with Santa Monica Studio, the same day.",
    },
    games: ["sons"],
    source: { name: "PlayStation Blog, 12 February 2026", url: "https://blog.playstation.com/2026/02/12/god-of-war-greek-trilogy-remake-in-development-god-of-war-sons-of-sparta-out-now/" },
  },
  {
    id: "tv-series",
    label: "developer",
    title: { ru: "Сериал Prime Video", en: "The Prime Video series" },
    body: {
      ru: "В январе 2026 года стало известно, что в сериале Prime Video по God of War Кратоса сыграет Райан Херст — актёр, озвучивший Тора в Ragnarök. Атрея играет Каллум Винсон.",
      en: "In January 2026 it was announced that Ryan Hurst, who voiced Thor in Ragnarök, will play Kratos in Prime Video's God of War series. Callum Vinson plays Atreus.",
    },
    games: [],
    source: { name: "Deadline, January–February 2026" },
    characters: ["kratos", "thor"],
  },
  {
    id: "atreus-name",
    label: "myth",
    title: { ru: "Греческое имя скандинавского бога", en: "A Greek name for a Norse god" },
    body: {
      ru: "Атрей — имя из греческого мифа: так звали царя Микен, отца Агамемнона и Менелая. Кратос называет сына в честь спартанского товарища, а скандинавские великаны знают его как Локи.",
      en: "Atreus is a name from Greek myth: the king of Mycenae, father of Agamemnon and Menelaus. Kratos names his son after a Spartan comrade, while the Norse giants know him as Loki.",
    },
    games: ["gow2018"],
    characters: ["atreus"],
  },
  {
    id: "mistletoe",
    label: "myth",
    title: { ru: "Омела", en: "Mistletoe" },
    body: {
      ru: "В мифе Фригг взяла клятву со всего мира не вредить Бальдру, забыв лишь об омеле, — и Локи использовал её. В игре стрела с наконечником из омелы оказывается у Атрея, будущего Локи.",
      en: "In myth Frigg made the whole world swear not to harm Baldr, forgetting only mistletoe, and Loki used it. In the game the mistletoe arrowhead is carried by Atreus, the future Loki.",
    },
    games: ["gow2018"],
    characters: ["baldur", "atreus", "freya"],
  },
  {
    id: "mimir-head",
    label: "myth",
    title: { ru: "Говорящая голова", en: "The talking head" },
    body: {
      ru: "Обезглавленный Мимир, чья голова продолжает давать советы, — прямо из «Саги об Инглингах», где Один хранит голову мудреца, сохранённую травами и чарами.",
      en: "A beheaded Mímir whose head keeps giving counsel comes straight from the Ynglinga saga, in which Odin keeps the sage's head, preserved with herbs and charms.",
    },
    games: ["gow2018", "ragnarok"],
    characters: ["mimir"],
  },
  {
    id: "brok-loki",
    label: "myth",
    title: { ru: "Брок и голова Локи", en: "Brokkr and Loki's head" },
    body: {
      ru: "В «Младшей Эдде» гном Брокк выиграл у Локи спор на его голову. Локи увильнул — «голову обещал, а шею нет», — и Брокк зашил ему губы. В игре грубоватый Брок — верный друг Атрея, того самого Локи.",
      en: "In the Prose Edda the dwarf Brokkr won a wager for Loki's head. Loki wriggled out ('the head, but not the neck'), so Brokkr sewed his lips shut. In the game the rough-spoken Brok is a loyal friend to Atreus, who is Loki himself.",
    },
    games: ["gow2018", "ragnarok"],
    characters: ["brok", "atreus"],
  },
  {
    id: "freyr-sword",
    label: "myth",
    title: { ru: "Меч, который сражается сам", en: "A sword that fights by itself" },
    body: {
      ru: "В мифе Фрейр отдал свой меч, сражавшийся сам, ради любви к Герд — и в Рагнарёк бился с Суртом оленьим рогом. В Ragnarök парящий меч Фрейра по имени Ингрид ненадолго достаётся Атрею.",
      en: "In myth Freyr gave away his self-fighting sword for love of Gerðr, and at Ragnarök fought Surtr with an antler. In Ragnarök Freyr's floating sword, named Ingrid, is briefly wielded by Atreus.",
    },
    games: ["ragnarok"],
    characters: ["freyr", "atreus"],
  },
  {
    id: "colossus-real",
    label: "myth",
    title: { ru: "Настоящий Колосс", en: "The real Colossus" },
    body: {
      ru: "Колосс Родосский существовал на самом деле: бронзовая статуя Гелиоса, около 33 метров, работа Хареса Линдского (около 280 г. до н. э.). Землетрясение обрушило её примерно через 50 лет. Ожил он только в God of War II.",
      en: "The Colossus of Rhodes really existed: a bronze statue of Helios about 33 metres tall, by Chares of Lindos (around 280 BC). An earthquake toppled it some 50 years later. It only came to life in God of War II.",
    },
    games: ["gow2"],
    characters: ["colossus", "helios"],
  },
  {
    id: "olympia-merge",
    label: "myth",
    title: { ru: "Олимп и Олимпия", en: "Olympus and Olympia" },
    body: {
      ru: "В God of War III город Олимпия стоит на склонах Олимпа. В реальности это разные места: гора Олимп — на севере Греции, а святилище Олимпия, родина Олимпийских игр, — на Пелопоннесе.",
      en: "In God of War III the city of Olympia sits on the slopes of Olympus. In reality they are different places: Mount Olympus is in northern Greece, while the sanctuary of Olympia, birthplace of the Olympic Games, is in the Peloponnese.",
    },
    games: ["gow3"],
  },
  {
    id: "freya-frigg",
    label: "myth",
    title: { ru: "Фрейя или Фригг?", en: "Freyja or Frigg?" },
    body: {
      ru: "В мифе мать Бальдра — Фригг, жена Одина, а Фрейя — отдельная богиня ванов. Игра объединяет их: Один дал Фрейе прозвище Фригг. Учёные давно спорят, не восходят ли обе богини к одному образу.",
      en: "In myth Baldr's mother is Frigg, Odin's wife, while Freyja is a separate Vanir goddess. The game merges them: Odin gave Freya the nickname Frigg. Scholars have long debated whether the two goddesses share a common origin.",
    },
    games: ["gow2018", "ragnarok"],
    characters: ["freya", "baldur", "odin"],
  },
  {
    id: "kratos-death-theory",
    label: "theory",
    title: { ru: "Что на самом деле показывала фреска?", en: "What did the mural really show?" },
    body: {
      ru: "До выхода Ragnarök фанаты были уверены, что Кратос погибнет в финале. Игра опровергла это. Споры о том, что именно показывала первая фреска, — фанатские толкования, а не канон.",
      en: "Before Ragnarök came out, fans were sure Kratos would die at the end. The game proved otherwise. Debates about what exactly the first mural showed are fan interpretations, not canon.",
    },
    games: ["gow2018", "ragnarok"],
    characters: ["kratos"],
  },
  {
    id: "deimos-father-theory",
    label: "theory",
    title: { ru: "Отец Деймоса", en: "Deimos's father" },
    body: {
      ru: "Игры прямо называют отцом Кратоса Зевса, но не уточняют отца Деймоса. Распространённое мнение, что братья — родные по отцу, остаётся фанатским предположением.",
      en: "The games name Zeus as Kratos's father but do not spell out Deimos's father. The common view that the brothers share a father remains fan assumption.",
    },
    games: ["ghost"],
    characters: ["deimos", "zeus", "callisto"],
  },
];
