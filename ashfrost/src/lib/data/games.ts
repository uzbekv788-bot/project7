import type { GameId } from "../types";

export interface Game { id: GameId; title: string; short: string; year: number; era: "greek" | "norse" }

export const GAMES: Game[] = [
  { id: "gow1", title: "God of War (2005)", short: "2005", year: 2005, era: "greek" },
  { id: "gow2", title: "God of War II", short: "II", year: 2007, era: "greek" },
  { id: "gow3", title: "God of War III", short: "III", year: 2010, era: "greek" },
  { id: "ascension", title: "God of War: Ascension", short: "Ascension", year: 2013, era: "greek" },
  { id: "chains", title: "God of War: Chains of Olympus", short: "Chains of Olympus", year: 2008, era: "greek" },
  { id: "ghost", title: "God of War: Ghost of Sparta", short: "Ghost of Sparta", year: 2010, era: "greek" },
  { id: "gow2018", title: "God of War (2018)", short: "2018", year: 2018, era: "norse" },
  { id: "ragnarok", title: "God of War Ragnarök", short: "Ragnarök", year: 2022, era: "norse" },
  { id: "valhalla", title: "Ragnarök: Valhalla", short: "Valhalla", year: 2023, era: "norse" },
];

export const gameTitle = (id: GameId) => GAMES.find((g) => g.id === id)!.title;
