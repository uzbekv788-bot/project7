import type { Game, GameId } from "./types";

/**
 * Games in story-chronological order. Release years and platforms are the
 * original releases. Summaries are original text written for this site.
 */
export const games: Game[] = [
  {
    id: "sons",
    title: "God of War Sons of Sparta",
    short: "Sons of Sparta",
    year: 2026,
    platforms: "PS5 · PS4",
    era: "greek",
    chrono: 0,
    summary: {
      ru: "2D-метроидвания и самый ранний эпизод хронологии: юные Кратос и Деймос проходят спартанскую агогэ и ищут пропавшего товарища по Лаконии. Историю рассказывает взрослый Кратос своей дочери Каллиопе.",
      en: "A 2D Metroidvania and the earliest chapter of the chronology: young Kratos and Deimos train in the Spartan agoge and search Laconia for a missing comrade. The adult Kratos tells the story to his daughter Calliope.",
    },
  },
  {
    id: "ascension",
    title: "God of War: Ascension",
    short: "Ascension",
    year: 2013,
    platforms: "PS3",
    era: "greek",
    chrono: 1,
    summary: {
      ru: "Приквел о том, как Кратос разорвал кровную клятву Аресу. Фурии заточают его, а Оркос, хранитель клятв, помогает освободиться ценой собственной жизни.",
      en: "The prequel about Kratos breaking his blood oath to Ares. The Furies imprison him, and Orkos, the oath keeper, helps him break free at the cost of his own life.",
    },
  },
  {
    id: "chains",
    title: "God of War: Chains of Olympus",
    short: "Chains of Olympus",
    year: 2008,
    platforms: "PSP",
    era: "greek",
    chrono: 2,
    summary: {
      ru: "Примерно в середине десяти лет службы богам солнце падает с неба. Кратос спускается в Подземный мир, встречает дочь в Элизиуме и отказывается от неё, чтобы спасти мир от Персефоны и Атласа.",
      en: "About halfway through his ten years of service, the sun falls from the sky. Kratos descends into the Underworld, finds his daughter in Elysium and gives her up to save the world from Persephone and Atlas.",
    },
  },
  {
    id: "gow2005",
    title: "God of War",
    short: "God of War (2005)",
    year: 2005,
    platforms: "PS2",
    era: "greek",
    chrono: 3,
    summary: {
      ru: "Последнее поручение богов: убить Ареса, осадившего Афины. Кратос добывает ящик Пандоры с храма на спине титана Кроноса, убивает Ареса и становится новым богом войны.",
      en: "The gods' final task: kill Ares, who is besieging Athens. Kratos retrieves Pandora's Box from the temple on the back of the Titan Cronos, kills Ares and becomes the new God of War.",
    },
  },
  {
    id: "ghost",
    title: "God of War: Ghost of Sparta",
    short: "Ghost of Sparta",
    year: 2010,
    platforms: "PSP",
    era: "greek",
    chrono: 4,
    summary: {
      ru: "Уже бог войны, Кратос ищет мать и брата. Он находит Каллисто в Атлантиде, освобождает Деймоса из Владений Смерти и вместе с ним сражается с Танатосом.",
      en: "Already the God of War, Kratos searches for his mother and brother. He finds Callisto in Atlantis, frees Deimos from the Domain of Death and fights Thanatos at his side.",
    },
  },
  {
    id: "betrayal",
    title: "God of War: Betrayal",
    short: "Betrayal",
    year: 2007,
    platforms: "Mobile (J2ME)",
    era: "greek",
    chrono: 5,
    summary: {
      ru: "Мобильная 2D-игра: неизвестный убийца подставляет Кратоса в гибели Аргоса, питомца Геры. В погоне Кратос убивает Керикса, сына Гермеса.",
      en: "A 2D mobile game: an unknown assassin frames Kratos for the death of Argos, Hera's pet. During the chase Kratos kills Ceryx, son of Hermes.",
    },
  },
  {
    id: "gow2",
    title: "God of War II",
    short: "God of War II",
    year: 2007,
    platforms: "PS2",
    era: "greek",
    chrono: 6,
    summary: {
      ru: "Зевс лишает Кратоса божественной силы и убивает его на Родосе. Гея возвращает Спартанца, он побеждает Сестёр Судьбы, возвращается в прошлое и ведёт титанов на Олимп.",
      en: "Zeus strips Kratos of his godhood and kills him at Rhodes. Gaia brings the Spartan back; he defeats the Sisters of Fate, returns to the past and leads the Titans against Olympus.",
    },
  },
  {
    id: "gow3",
    title: "God of War III",
    short: "God of War III",
    year: 2010,
    platforms: "PS3",
    era: "greek",
    chrono: 7,
    summary: {
      ru: "Война против Олимпа. Кратос убивает Посейдона, Аида, Гелиоса, Гермеса, Геракла, Геру и, наконец, Зевса. Греция гибнет, а Кратос отдаёт силу надежды человечеству.",
      en: "The war on Olympus. Kratos kills Poseidon, Hades, Helios, Hermes, Hercules, Hera and finally Zeus. Greece falls into ruin, and Kratos releases the power of hope to mankind.",
    },
  },
  {
    id: "gow2018",
    title: "God of War",
    short: "God of War (2018)",
    year: 2018,
    platforms: "PS4 · PC",
    era: "norse",
    chrono: 8,
    summary: {
      ru: "Спустя много лет Кратос живёт в Мидгарде. После смерти жены Фэй он и сын Атрей несут её прах к высочайшей вершине девяти миров, по пути сталкиваясь с Бальдром.",
      en: "Many years later Kratos lives in Midgard. After the death of his wife Faye, he and his son Atreus carry her ashes to the highest peak in the nine realms, clashing with Baldur on the way.",
    },
    official: "https://www.playstation.com/en-us/games/god-of-war/",
  },
  {
    id: "ragnarok",
    title: "God of War Ragnarök",
    short: "Ragnarök",
    year: 2022,
    platforms: "PS5 · PS4 · PC",
    era: "norse",
    chrono: 9,
    summary: {
      ru: "Конец Фимбулвинтера. Атрей ищет своё предназначение как Локи, Один плетёт интриги, а Кратос ведёт объединённые миры на Асгард. Рагнарёк уничтожает Асгард, но не мир.",
      en: "The end of Fimbulwinter. Atreus seeks his destiny as Loki, Odin schemes, and Kratos leads the united realms against Asgard. Ragnarök destroys Asgard, not the world.",
    },
    official: "https://www.playstation.com/en-us/games/god-of-war-ragnarok/",
  },
  {
    id: "valhalla",
    title: "God of War Ragnarök: Valhalla",
    short: "Valhalla",
    year: 2023,
    platforms: "PS5 · PS4 · PC",
    era: "norse",
    chrono: 10,
    summary: {
      ru: "Бесплатное дополнение в жанре roguelite. Тюр приглашает Кратоса в Вальхаллу, где тот встречается со своим прошлым и принимает роль бога войны в совете Фрейи.",
      en: "A free roguelite expansion. Týr invites Kratos to Valhalla, where he confronts his past and accepts the role of God of War on Freya's council.",
    },
  },
];

export const gameById: Record<GameId, Game> = Object.fromEntries(games.map((g) => [g.id, g])) as Record<GameId, Game>;

export const gamesByRelease = [...games].sort((a, b) => a.year - b.year || a.chrono - b.chrono);
