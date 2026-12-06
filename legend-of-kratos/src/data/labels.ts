import type { L } from "@/lib/i18n";
import type { BattleGroup, Category } from "./types";

export const categoryLabel: Record<Category, L> = {
  olympian: { ru: "Олимпиец", en: "Olympian" },
  god: { ru: "Бог", en: "God" },
  titan: { ru: "Титан", en: "Titan" },
  primordial: { ru: "Первородное божество", en: "Primordial" },
  mortal: { ru: "Смертный", en: "Mortal" },
  demigod: { ru: "Полубог", en: "Demigod" },
  monster: { ru: "Чудовище", en: "Monster" },
  aesir: { ru: "Ас", en: "Æsir" },
  vanir: { ru: "Ван", en: "Vanir" },
  jotunn: { ru: "Великан (ётун)", en: "Giant (jötunn)" },
  dwarf: { ru: "Гном", en: "Dwarf" },
  valkyrie: { ru: "Валькирия", en: "Valkyrie" },
  spirit: { ru: "Дух", en: "Spirit" },
  creature: { ru: "Существо", en: "Creature" },
};

export const battleGroupLabel: Record<BattleGroup, { name: L; blurb: L }> = {
  greekGods: {
    name: { ru: "Боги Греции", en: "Greek gods" },
    blurb: { ru: "Олимпийцы и другие боги, вставшие на пути Кратоса.", en: "Olympians and other gods who stood in Kratos's way." },
  },
  titans: {
    name: { ru: "Титаны", en: "Titans" },
    blurb: { ru: "Древние враги и союзники Олимпа.", en: "Ancient enemies and allies of Olympus." },
  },
  greekMonsters: {
    name: { ru: "Чудовища Греции", en: "Greek monsters" },
    blurb: { ru: "Гидры, горгоны, Фурии и другие порождения мифа.", en: "Hydras, gorgons, Furies and other creatures of myth." },
  },
  norseGods: {
    name: { ru: "Боги Севера", en: "Norse gods" },
    blurb: { ru: "Асы и ваны, с которыми Кратос сражался или встречался.", en: "Æsir and Vanir whom Kratos fought or met." },
  },
  norseCreatures: {
    name: { ru: "Существа Севера", en: "Norse creatures" },
    blurb: { ru: "Тролли, драконы, валькирии и звери Девяти миров.", en: "Trolls, dragons, Valkyries and beasts of the Nine Realms." },
  },
  warriors: {
    name: { ru: "Воины и боссы", en: "Warriors and bosses" },
    blurb: {
      ru: "Цари, герои, полубоги и воительницы-валькирии — противники, которые не входят в пантеон.",
      en: "Kings, heroes, demigods and Valkyrie warriors: opponents outside the pantheons.",
    },
  },
};
