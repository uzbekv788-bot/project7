import { greekCharacters } from "./characters-greek";
import { norseCharacters } from "./characters-norse";
import { minorCharacters } from "./characters-minor";
import type { BattleGroup, Character } from "./types";

export const characters: Character[] = [...greekCharacters, ...norseCharacters, ...minorCharacters];

export const characterById: Record<string, Character> = Object.fromEntries(characters.map((c) => [c.id, c]));

export function getCharacter(id: string): Character | undefined {
  return characterById[id];
}

export const battleGroups: BattleGroup[] = ["greekGods", "titans", "greekMonsters", "norseGods", "norseCreatures", "warriors"];

/** Characters with a recorded encounter, in story order of the game it happened in. */
export const battles = characters.filter((c) => c.encounter);
