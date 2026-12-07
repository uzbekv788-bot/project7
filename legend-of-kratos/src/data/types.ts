import type { L } from "@/lib/i18n";

export type Era = "greek" | "norse" | "transition";

export type GameId =
  | "sons"
  | "ascension"
  | "chains"
  | "gow2005"
  | "ghost"
  | "betrayal"
  | "gow2"
  | "gow3"
  | "gow2018"
  | "ragnarok"
  | "valhalla";

export interface Game {
  id: GameId;
  title: string;
  short: string;
  year: number;
  platforms: string;
  era: Era;
  /** Chronological order of the story (not release order). */
  chrono: number;
  summary: L;
  official?: string;
}

export type Outcome =
  | "killed"
  | "defeated"
  | "fought"
  | "encountered"
  | "ally"
  | "family"
  | "killedByOther"
  | "survived";

export type Category =
  | "olympian"
  | "god"
  | "titan"
  | "primordial"
  | "mortal"
  | "demigod"
  | "monster"
  | "aesir"
  | "vanir"
  | "jotunn"
  | "dwarf"
  | "valkyrie"
  | "spirit"
  | "creature";

export type BattleGroup =
  | "greekGods"
  | "titans"
  | "greekMonsters"
  | "norseGods"
  | "norseCreatures"
  | "warriors";

export interface Encounter {
  group: BattleGroup;
  outcome: Outcome;
  game: GameId;
  why: L;
  what: L;
  consequences: L;
}

export interface Character {
  id: string;
  name: L;
  /** Spelling used in the games (English release). */
  official: string;
  era: "greek" | "norse";
  category: Category;
  /** Short title, e.g. "Goddess of Wisdom". */
  title: L;
  games: GameId[];
  /** Symbol key for the original sigil artwork. */
  sigil: SigilKey;
  /** Major characters get a full profile; minor ones a compact one. */
  major: boolean;
  /** Kratos's outcomes with this character (can be several). */
  outcomes: Outcome[];
  intro: L;
  bio?: L;
  myth?: L;
  mythFamily?: L;
  powers?: L[];
  role?: L;
  relationship?: L;
  events?: L[];
  facts?: L[];
  encounter?: Encounter;
}

export type SigilKey =
  | "omega"
  | "spartan"
  | "lightning"
  | "trident"
  | "owl"
  | "spear"
  | "skull"
  | "dove"
  | "peacock"
  | "lion"
  | "wings"
  | "sun"
  | "anvil"
  | "pomegranate"
  | "box"
  | "earth"
  | "sickle"
  | "globe"
  | "scythe"
  | "flame"
  | "chain"
  | "child"
  | "rose"
  | "bow"
  | "raven"
  | "hammer"
  | "mistletoe"
  | "rune"
  | "eye"
  | "hammer-small"
  | "wolf"
  | "serpent"
  | "horn"
  | "fire-giant"
  | "feather"
  | "falcon"
  | "sword"
  | "mask"
  | "hydra"
  | "gorgon"
  | "colossus"
  | "tree"
  | "boar"
  | "valkyrie"
  | "dragon"
  | "troll"
  | "thread"
  | "beast";

export interface HistoryEvent {
  id: string;
  era: Era;
  game: GameId;
  /** Ordering within the whole timeline. */
  order: number;
  title: L;
  what: L;
  why: L;
  who: string[]; // character ids
  consequences: L;
  /** Optional free-text names for participants without a profile. */
  whoExtra?: L;
}

export interface HistoryChapter {
  id: string;
  era: Era;
  title: L;
  subtitle: L;
  games: GameId[];
  intro: L;
  events: string[]; // event ids
}

/** screenshot: in-game capture; art: official key art or wallpaper; render: official character/model render; concept: labelled concept art. */
export type MediaKind = "screenshot" | "art" | "render" | "concept";

export interface MediaItem {
  id: string;
  kind: MediaKind;
  title: L;
  caption: L;
  /** Local path under /public. */
  src: string;
  width: number;
  height: number;
  credit: string;
  /** Where the image was published (store page, fan kit, blog post). */
  sourceName?: string;
  sourceUrl?: string;
  /** Supplied by the site owner (no public source page). */
  supplied?: boolean;
  characters?: string[];
  games?: GameId[];
  era?: "greek" | "norse";
  locations?: string[];
  weapons?: string[];
  /** CSS object-position for cropped displays. */
  focus?: string;
  /** Set on the portrait crop of a character. */
  portrait?: string;
  /** A 1920 px variant ("-md.webp") exists next to the file. */
  md?: boolean;
}
