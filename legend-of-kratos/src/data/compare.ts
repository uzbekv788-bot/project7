import type { L } from "@/lib/i18n";

export interface CompareRow {
  id: string;
  topic: L;
  greek: L;
  norse: L;
}

export const compareRows: CompareRow[] = [
  {
    id: "kratos",
    topic: { ru: "Кратос", en: "Kratos" },
    greek: {
      ru: "Молодой Спартанец, движимый местью. Бритая голова, пепельная кожа, красная татуировка. Говорит криком и действует без колебаний.",
      en: "A young Spartan driven by revenge. Shaved head, ash-white skin, red tattoo. He speaks in shouts and acts without hesitation.",
    },
    norse: {
      ru: "Немолодой отец с бородой, сдерживающий ярость. Говорит мало и тихо, учится объяснять, а не приказывать.",
      en: "An older, bearded father holding his rage in check. He speaks little and quietly, learning to explain rather than command.",
    },
  },
  {
    id: "theme",
    topic: { ru: "Главная тема", en: "Core theme" },
    greek: { ru: "Месть, вина и цена гнева.", en: "Revenge, guilt and the price of wrath." },
    norse: { ru: "Отцовство, искупление и свобода от судьбы.", en: "Fatherhood, redemption and freedom from fate." },
  },
  {
    id: "weapon",
    topic: { ru: "Главное оружие", en: "Signature weapon" },
    greek: { ru: "Клинки Хаоса, вплавленные в руки Аресом.", en: "The Blades of Chaos, seared into his arms by Ares." },
    norse: { ru: "Топор Левиафана — наследство Фэй.", en: "The Leviathan Axe, Faye's legacy." },
  },
  {
    id: "family",
    topic: { ru: "Семья", en: "Family" },
    greek: {
      ru: "Жена Лисандра и дочь Каллиопа погибают от его руки по вине Ареса. Брат Деймос и мать Каллисто тоже гибнут.",
      en: "His wife Lysandra and daughter Calliope die by his hand through Ares's deceit. His brother Deimos and mother Callisto die as well.",
    },
    norse: {
      ru: "Вторая жена Фэй и сын Атрей. Кратос впервые растит ребёнка и в конце отпускает его.",
      en: "His second wife Faye and their son Atreus. For the first time Kratos raises a child, and in the end lets him go.",
    },
  },
  {
    id: "father",
    topic: { ru: "Отец и сын", en: "Father and son" },
    greek: {
      ru: "Зевс — отец Кратоса, который предаёт и убивает сына, боясь пророчества.",
      en: "Zeus, Kratos's father, betrays and kills his son out of fear of a prophecy.",
    },
    norse: {
      ru: "Кратос сам становится отцом — и отказывается повторить путь Зевса.",
      en: "Kratos becomes a father himself, and refuses to repeat Zeus's path.",
    },
  },
  {
    id: "antagonist",
    topic: { ru: "Главный враг", en: "Main antagonist" },
    greek: { ru: "Арес, затем Зевс.", en: "Ares, then Zeus." },
    norse: { ru: "Бальдр, затем Один.", en: "Baldur, then Odin." },
  },
  {
    id: "companions",
    topic: { ru: "Спутники", en: "Companions" },
    greek: { ru: "Кратос почти всегда один; Афина направляет его на расстоянии.", en: "Kratos is almost always alone; Athena guides him from afar." },
    norse: { ru: "Атрей, голова Мимира, позже Фрейя.", en: "Atreus, Mímir's head and later Freya." },
  },
  {
    id: "fate",
    topic: { ru: "Судьба", en: "Fate" },
    greek: {
      ru: "Сёстры Судьбы и их Ткацкий станок. Кратос ломает судьбу силой.",
      en: "The Sisters of Fate and their Loom. Kratos breaks fate by force.",
    },
    norse: {
      ru: "Норны и фрески великанов. Выясняется, что пророчество — лишь предсказание выбора.",
      en: "The Norns and the giants' murals. Prophecy turns out to be only a prediction of choices.",
    },
  },
  {
    id: "ending",
    topic: { ru: "Финал пантеона", en: "The pantheon's end" },
    greek: {
      ru: "Олимп пал, Греция погружена в хаос. Кратос освобождает надежду.",
      en: "Olympus falls and Greece is plunged into chaos. Kratos releases hope.",
    },
    norse: {
      ru: "Рагнарёк уничтожает только Асгард. Миры уцелели, и Кратос помогает их восстановить.",
      en: "Ragnarök destroys only Asgard. The realms survive, and Kratos helps rebuild them.",
    },
  },
  {
    id: "rage",
    topic: { ru: "Ярость", en: "Rage" },
    greek: { ru: "«Ярость богов», «Ярость титанов», «Ярость Спарты».", en: "Rage of the Gods, Rage of the Titans, Rage of Sparta." },
    norse: { ru: "Спартанская ярость; в Ragnarök — Неистовство, Доблесть и Гнев.", en: "Spartan Rage; in Ragnarök, Fury, Valor and Wrath." },
  },
  {
    id: "camera",
    topic: { ru: "Камера и бой", en: "Camera and combat" },
    greek: {
      ru: "Фиксированная кинематографичная камера, широкие удары цепями, добивания в QTE.",
      en: "A fixed cinematic camera, sweeping chain attacks, QTE finishers.",
    },
    norse: {
      ru: "Камера за плечом, один непрерывный кадр, бросок и возврат топора, рунические атаки.",
      en: "An over-the-shoulder camera in one continuous shot, axe throws and recalls, runic attacks.",
    },
  },
  {
    id: "voice",
    topic: { ru: "Голос Кратоса", en: "Voice of Kratos" },
    greek: { ru: "Терренс Карсон.", en: "Terrence C. Carson." },
    norse: { ru: "Кристофер Джадж.", en: "Christopher Judge." },
  },
  {
    id: "directors",
    topic: { ru: "Режиссёры", en: "Directors" },
    greek: {
      ru: "Дэвид Джаффе (2005), Кори Барлог (God of War II), Стиг Асмуссен (God of War III).",
      en: "David Jaffe (2005), Cory Barlog (God of War II), Stig Asmussen (God of War III).",
    },
    norse: { ru: "Кори Барлог (2018), Эрик Уильямс (Ragnarök).", en: "Cory Barlog (2018), Eric Williams (Ragnarök)." },
  },
  {
    id: "platforms",
    topic: { ru: "Платформы", en: "Platforms" },
    greek: { ru: "PS2, PS3, PSP, мобильные; Sons of Sparta — PS5 и PS4.", en: "PS2, PS3, PSP, mobile; Sons of Sparta on PS5 and PS4." },
    norse: { ru: "PS4, PS5, PC.", en: "PS4, PS5, PC." },
  },
];
