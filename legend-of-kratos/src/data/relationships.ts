import type { L } from "@/lib/i18n";

export type RelType = "parent" | "spouse" | "sibling" | "ally" | "enemy" | "killed";

export const relTypes: { id: RelType; name: L }[] = [
  { id: "parent", name: { ru: "Родитель → ребёнок", en: "Parent → child" } },
  { id: "spouse", name: { ru: "Брак", en: "Marriage" } },
  { id: "sibling", name: { ru: "Брат / сестра", en: "Siblings" } },
  { id: "ally", name: { ru: "Союз", en: "Alliance" } },
  { id: "enemy", name: { ru: "Вражда", en: "Enmity" } },
  { id: "killed", name: { ru: "Убийство", en: "Killed" } },
];

export interface RelEdge {
  a: string;
  b: string;
  type: RelType;
  note?: L;
}

export interface RelGraph {
  id: "greek" | "norse";
  title: L;
  width: number;
  height: number;
  nodes: { id: string; x: number; y: number }[];
  edges: RelEdge[];
}

export const relationshipGraphs: RelGraph[] = [
  {
    id: "greek",
    title: { ru: "Греческая эпоха", en: "The Greek era" },
    width: 1000,
    height: 760,
    nodes: [
      { id: "gaia", x: 110, y: 70 },
      { id: "cronos", x: 300, y: 70 },
      { id: "zeus", x: 500, y: 90 },
      { id: "hera", x: 700, y: 70 },
      { id: "poseidon", x: 890, y: 100 },
      { id: "hades", x: 890, y: 260 },
      { id: "persephone", x: 890, y: 420 },
      { id: "callisto", x: 300, y: 230 },
      { id: "athena", x: 660, y: 230 },
      { id: "ares", x: 760, y: 370 },
      { id: "kratos", x: 500, y: 390 },
      { id: "deimos", x: 230, y: 390 },
      { id: "thanatos", x: 90, y: 520 },
      { id: "lysandra", x: 300, y: 570 },
      { id: "calliope", x: 480, y: 660 },
      { id: "pandora", x: 660, y: 660 },
      { id: "hermes", x: 700, y: 520 },
      { id: "hercules", x: 870, y: 580 },
      { id: "hephaestus", x: 870, y: 710 },
    ],
    edges: [
      { a: "gaia", b: "cronos", type: "parent" },
      { a: "cronos", b: "zeus", type: "parent" },
      { a: "cronos", b: "poseidon", type: "parent" },
      { a: "cronos", b: "hades", type: "parent" },
      { a: "zeus", b: "poseidon", type: "sibling" },
      { a: "zeus", b: "hades", type: "sibling" },
      { a: "zeus", b: "hera", type: "spouse" },
      { a: "hades", b: "persephone", type: "spouse" },
      { a: "zeus", b: "kratos", type: "parent" },
      { a: "callisto", b: "kratos", type: "parent" },
      { a: "callisto", b: "deimos", type: "parent" },
      { a: "kratos", b: "deimos", type: "sibling" },
      { a: "zeus", b: "athena", type: "parent" },
      { a: "zeus", b: "ares", type: "parent" },
      { a: "zeus", b: "hermes", type: "parent" },
      { a: "zeus", b: "hercules", type: "parent" },
      { a: "kratos", b: "lysandra", type: "spouse" },
      { a: "kratos", b: "calliope", type: "parent" },
      { a: "lysandra", b: "calliope", type: "parent" },
      { a: "hephaestus", b: "pandora", type: "parent", note: { ru: "Гефест создал Пандору и называет её дочерью.", en: "Hephaestus created Pandora and calls her his daughter." } },
      { a: "athena", b: "kratos", type: "ally", note: { ru: "Покровительница, позже — манипулятор.", en: "Patron, later manipulator." } },
      { a: "pandora", b: "kratos", type: "ally" },
      { a: "ares", b: "kratos", type: "enemy", note: { ru: "Хозяин, обманом заставивший убить семью.", en: "The master who tricked him into killing his family." } },
      { a: "kratos", b: "ares", type: "killed" },
      { a: "kratos", b: "lysandra", type: "killed", note: { ru: "Обманут Аресом.", en: "Deceived by Ares." } },
      { a: "kratos", b: "calliope", type: "killed", note: { ru: "Обманут Аресом.", en: "Deceived by Ares." } },
      { a: "kratos", b: "athena", type: "killed", note: { ru: "Случайно: Афина закрыла собой Зевса.", en: "By accident: Athena shielded Zeus." } },
      { a: "kratos", b: "zeus", type: "killed" },
      { a: "kratos", b: "poseidon", type: "killed" },
      { a: "kratos", b: "hades", type: "killed" },
      { a: "kratos", b: "hera", type: "killed" },
      { a: "kratos", b: "hermes", type: "killed" },
      { a: "kratos", b: "hercules", type: "killed" },
      { a: "kratos", b: "hephaestus", type: "killed" },
      { a: "kratos", b: "cronos", type: "killed" },
      { a: "kratos", b: "gaia", type: "killed" },
      { a: "kratos", b: "persephone", type: "killed" },
      { a: "kratos", b: "thanatos", type: "killed" },
      { a: "zeus", b: "kratos", type: "killed", note: { ru: "На Родосе; Гея возвращает Кратоса.", en: "At Rhodes; Gaia brings Kratos back." } },
      { a: "thanatos", b: "deimos", type: "killed" },
    ],
  },
  {
    id: "norse",
    title: { ru: "Скандинавская эпоха", en: "The Norse era" },
    width: 1000,
    height: 760,
    nodes: [
      { id: "odin", x: 470, y: 70 },
      { id: "freya", x: 700, y: 90 },
      { id: "freyr", x: 900, y: 70 },
      { id: "hildisvini", x: 900, y: 220 },
      { id: "sif", x: 110, y: 120 },
      { id: "thor", x: 290, y: 170 },
      { id: "heimdall", x: 460, y: 250 },
      { id: "baldur", x: 650, y: 260 },
      { id: "thrud", x: 160, y: 300 },
      { id: "magni-modi", x: 320, y: 330 },
      { id: "kratos", x: 500, y: 450 },
      { id: "faye", x: 290, y: 520 },
      { id: "mimir", x: 720, y: 420 },
      { id: "tyr", x: 880, y: 380 },
      { id: "atreus", x: 500, y: 640 },
      { id: "angrboda", x: 290, y: 700 },
      { id: "jormungandr", x: 100, y: 610 },
      { id: "fenrir", x: 120, y: 470 },
      { id: "brok", x: 730, y: 640 },
      { id: "sindri", x: 900, y: 600 },
    ],
    edges: [
      { a: "odin", b: "freya", type: "spouse", note: { ru: "Бывшие супруги; Один проклял Фрейю.", en: "Former spouses; Odin cursed Freya." } },
      { a: "odin", b: "baldur", type: "parent" },
      { a: "freya", b: "baldur", type: "parent" },
      { a: "odin", b: "thor", type: "parent" },
      { a: "odin", b: "heimdall", type: "parent" },
      { a: "thor", b: "sif", type: "spouse" },
      { a: "thor", b: "thrud", type: "parent" },
      { a: "sif", b: "thrud", type: "parent" },
      { a: "thor", b: "magni-modi", type: "parent" },
      { a: "freya", b: "freyr", type: "sibling" },
      { a: "brok", b: "sindri", type: "sibling" },
      { a: "kratos", b: "faye", type: "spouse" },
      { a: "kratos", b: "atreus", type: "parent" },
      { a: "faye", b: "atreus", type: "parent" },
      { a: "freya", b: "hildisvini", type: "ally" },
      { a: "kratos", b: "mimir", type: "ally" },
      { a: "kratos", b: "freya", type: "ally", note: { ru: "После вражды — дружба.", en: "Friendship after enmity." } },
      { a: "kratos", b: "brok", type: "ally" },
      { a: "kratos", b: "sindri", type: "ally" },
      { a: "kratos", b: "tyr", type: "ally" },
      { a: "atreus", b: "angrboda", type: "ally" },
      { a: "atreus", b: "fenrir", type: "ally" },
      { a: "atreus", b: "jormungandr", type: "ally", note: { ru: "Атрей поместил душу великана в змею, ставшую Ёрмунгандом.", en: "Atreus placed a giant's soul in the snake that became Jörmungandr." } },
      { a: "odin", b: "mimir", type: "enemy", note: { ru: "Один держал Мимира в заточении.", en: "Odin kept Mímir imprisoned." } },
      { a: "odin", b: "kratos", type: "enemy" },
      { a: "thor", b: "kratos", type: "enemy" },
      { a: "kratos", b: "baldur", type: "killed" },
      { a: "kratos", b: "heimdall", type: "killed" },
      { a: "kratos", b: "magni-modi", type: "killed", note: { ru: "Кратос убил Магни.", en: "Kratos killed Magni." } },
      { a: "atreus", b: "magni-modi", type: "killed", note: { ru: "Атрей убил Моди.", en: "Atreus killed Modi." } },
      { a: "odin", b: "thor", type: "killed" },
      { a: "odin", b: "brok", type: "killed" },
    ],
  },
];

/* ------------------------------------------------------------------ */
/* Family tree                                                          */
/* ------------------------------------------------------------------ */

export type FamilyLink = "blood" | "marriage" | "sibling";

export interface FamilyNode {
  id: string; // character id when available
  label?: L; // used when there is no character profile
  x: number;
  y: number;
  era: "greek" | "norse" | "both";
}

export interface FamilyEdge {
  from: string;
  to: string;
  link: FamilyLink;
  note?: L;
}

export const familyTree = {
  width: 1240,
  height: 900,
  nodes: [
    { id: "gaia", x: 230, y: 40, era: "greek" },
    { id: "cronos", x: 330, y: 150, era: "greek" },
    { id: "rhea", label: { ru: "Рея", en: "Rhea" }, x: 530, y: 150, era: "greek" },
    { id: "poseidon", x: 130, y: 280, era: "greek" },
    { id: "hades", x: 300, y: 280, era: "greek" },
    { id: "zeus", x: 470, y: 280, era: "greek" },
    { id: "hera", x: 640, y: 280, era: "greek" },
    { id: "callisto", x: 300, y: 420, era: "greek" },
    { id: "deimos", x: 130, y: 560, era: "greek" },
    { id: "kratos", x: 470, y: 560, era: "both" },
    { id: "athena", x: 640, y: 420, era: "greek" },
    { id: "ares", x: 790, y: 420, era: "greek" },
    { id: "hermes", x: 940, y: 420, era: "greek" },
    { id: "hercules", x: 1090, y: 420, era: "greek" },
    { id: "lysandra", x: 250, y: 710, era: "greek" },
    { id: "calliope", x: 250, y: 850, era: "greek" },
    { id: "faye", x: 650, y: 710, era: "norse" },
    { id: "atreus", x: 650, y: 850, era: "norse" },
    { id: "odin", x: 800, y: 560, era: "norse" },
    { id: "freya", x: 970, y: 560, era: "norse" },
    { id: "baldur", x: 1010, y: 710, era: "norse" },
    { id: "thor", x: 830, y: 710, era: "norse" },
    { id: "thrud", x: 830, y: 850, era: "norse" },
    { id: "freyr", x: 1140, y: 560, era: "norse" },
  ] as FamilyNode[],
  edges: [
    { from: "gaia", to: "cronos", link: "blood" },
    { from: "cronos", to: "rhea", link: "marriage", note: { ru: "Рея появляется во флешбэках God of War II; брак — по мифу.", en: "Rhea appears in God of War II flashbacks; the marriage is from myth." } },
    { from: "cronos", to: "zeus", link: "blood" },
    { from: "cronos", to: "poseidon", link: "blood" },
    { from: "cronos", to: "hades", link: "blood" },
    { from: "zeus", to: "hera", link: "marriage" },
    { from: "zeus", to: "kratos", link: "blood" },
    { from: "callisto", to: "kratos", link: "blood" },
    { from: "callisto", to: "deimos", link: "blood" },
    { from: "zeus", to: "athena", link: "blood" },
    { from: "zeus", to: "ares", link: "blood" },
    { from: "zeus", to: "hermes", link: "blood" },
    { from: "zeus", to: "hercules", link: "blood" },
    { from: "kratos", to: "lysandra", link: "marriage" },
    { from: "kratos", to: "calliope", link: "blood" },
    { from: "lysandra", to: "calliope", link: "blood" },
    { from: "kratos", to: "faye", link: "marriage" },
    { from: "kratos", to: "atreus", link: "blood" },
    { from: "faye", to: "atreus", link: "blood" },
    { from: "odin", to: "freya", link: "marriage", note: { ru: "Брак распался.", en: "The marriage ended." } },
    { from: "odin", to: "baldur", link: "blood" },
    { from: "freya", to: "baldur", link: "blood" },
    { from: "odin", to: "thor", link: "blood" },
    { from: "thor", to: "thrud", link: "blood" },
    { from: "freya", to: "freyr", link: "sibling", note: { ru: "Брат и сестра (близнецы).", en: "Brother and sister (twins)." } },
  ] as FamilyEdge[],
};
