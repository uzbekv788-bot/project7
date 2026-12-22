import type { Lang } from "../types";
import { REALMS_RU } from "./realms.ru";

export type Prop = "temple" | "columns" | "pines" | "crystals" | "spires" | "stones" | "wall" | "islands" | "tree" | "arches" | "huts";

export interface Realm {
  id: string; name: string; myth: "greek" | "norse"; line: string; text: string; seen: string; facts: string[];
  scene: {
    seed: number; height: number; scale: number; ridge: number; low: string; high: string; cap?: string;
    sky: string; horizon: string; light: string; fog: number; cracks?: string; water?: string;
    particles: "ember" | "snow" | "mote" | "ash"; props: Prop[]; propColor: string; foliage?: string;
  };
}

export const REALMS: Realm[] = [
  { id: "olympus", name: "Mount Olympus", myth: "greek", line: "Home of the gods, until it wasn't.",
    text: "The seat of Zeus and his court. Kratos reaches it first as a servant, then as a god, and finally with an army of Titans climbing its walls.",
    seen: "Most Greek games, above all God of War III", facts: ["The Flame of Olympus guards Pandora's Box.", "Each god Kratos kills here releases a new disaster on the world."],
    scene: { seed: 3, height: 9, scale: 0.075, ridge: 0.9, low: "#4b4740", high: "#8a8172", cap: "#e8dcc0", sky: "#1c2233", horizon: "#c9965a", light: "#ffd79a", fog: 0.018, particles: "mote", props: ["temple", "columns"], propColor: "#d8cbb0" } },
  { id: "underworld", name: "The Underworld", myth: "greek", line: "Kratos keeps climbing out of it.",
    text: "The realm of Hades, crossed by the River Styx. Few souls leave it, and Kratos has done so several times.",
    seen: "God of War, II, III and Chains of Olympus", facts: ["Hades rules it with his claws until Kratos takes them.", "The Fields of Elysium lie within it, where Calliope rests."],
    scene: { seed: 11, height: 6, scale: 0.13, ridge: 1, low: "#120d0e", high: "#3a2420", sky: "#0a0405", horizon: "#5a1710", light: "#ff6a3a", fog: 0.035, cracks: "#ff3d12", water: "#14301f", particles: "ember", props: ["spires", "arches"], propColor: "#2a1c1a" } },
  { id: "sparta", name: "Sparta", myth: "greek", line: "The city that made him.",
    text: "Kratos trained here as a boy, led its armies as a man, and was worshipped here as a god. Zeus destroyed it to punish him.",
    seen: "Ghost of Sparta and God of War II", facts: ["Kratos recovers his old spear and shield here.", "The Spartans pull down the statue of Ares and raise one of Kratos."],
    scene: { seed: 21, height: 3.5, scale: 0.06, ridge: 0.4, low: "#4a3422", high: "#8c6539", sky: "#2a1a18", horizon: "#d1713a", light: "#ffb071", fog: 0.022, particles: "ash", props: ["wall", "columns", "huts"], propColor: "#a98458" } },
  { id: "athens", name: "Athens", myth: "greek", line: "A city under siege by a god.",
    text: "Athena's city, attacked by the army of Ares in the first game. Kratos fights through its streets to reach the Oracle.",
    seen: "God of War (2005)", facts: ["A gravedigger waits outside the Oracle's temple.", "The last fight with Ares takes place nearby."],
    scene: { seed: 34, height: 3, scale: 0.05, ridge: 0.3, low: "#38332c", high: "#75694f", sky: "#151722", horizon: "#e0612a", light: "#ffc083", fog: 0.024, water: "#1a2b3a", particles: "ember", props: ["temple", "huts", "wall"], propColor: "#c9b892" } },
  { id: "pandora", name: "Temple of Pandora", myth: "greek", line: "Built to be survived by no one.",
    text: "A temple of traps on the back of a chained Titan, built to keep Pandora's Box away from mortals. Its corridors are full of those who tried.",
    seen: "God of War (2005)", facts: ["Cronos carries it through the Desert of Lost Souls.", "Its architect, Pathos Verdes III, lost his mind building it."],
    scene: { seed: 45, height: 5, scale: 0.045, ridge: 0.15, low: "#6b4a24", high: "#c08a45", sky: "#2b1c12", horizon: "#e0a557", light: "#ffcf85", fog: 0.034, particles: "ash", props: ["temple", "arches", "spires"], propColor: "#a87c45" } },
  { id: "midgard", name: "Midgard", myth: "norse", line: "The realm of mortals, wolves and one very large snake.",
    text: "Where Kratos made a second life. The Lake of Nine sits at its center, with Tyr's temple and the bridge to every other realm.",
    seen: "God of War (2018) and Ragnarök", facts: ["The World Serpent is long enough to circle it.", "Fimbulwinter freezes the lake solid."],
    scene: { seed: 52, height: 7, scale: 0.08, ridge: 0.7, low: "#2f3a36", high: "#6d7b7c", cap: "#eef6fb", sky: "#1a2632", horizon: "#8fb0c4", light: "#dcefff", fog: 0.026, water: "#20404f", particles: "snow", props: ["pines", "stones"], propColor: "#26382f", foliage: "#2f4a3c" } },
  { id: "asgard", name: "Asgard", myth: "norse", line: "Plainer than the songs say, and better guarded.",
    text: "The home of the Aesir, behind a great wall. Odin's lodge is modest, which is part of how he sells himself.",
    seen: "Ragnarök", facts: ["Atreus climbs the wall to get in.", "It is destroyed when Surtr becomes Ragnarök."],
    scene: { seed: 63, height: 5, scale: 0.06, ridge: 0.5, low: "#3d4a34", high: "#8b8a5e", cap: "#f2ead2", sky: "#24304a", horizon: "#e6b873", light: "#ffe2a8", fog: 0.018, particles: "mote", props: ["wall", "huts", "pines"], propColor: "#9c8a5c", foliage: "#8a6a26" } },
  { id: "vanaheim", name: "Vanaheim", myth: "norse", line: "Green, wet and trying to eat you.",
    text: "The overgrown homeland of Freya and Freyr. Odin's forces occupy it, and the Vanir fight back from hidden camps.",
    seen: "Ragnarök", facts: ["Day and night can be changed in parts of it.", "The Crater is one of the game's largest optional areas."],
    scene: { seed: 74, height: 4.5, scale: 0.09, ridge: 0.35, low: "#17301d", high: "#48703a", sky: "#122420", horizon: "#7fb07a", light: "#d6ffb0", fog: 0.032, water: "#1c4a40", particles: "mote", props: ["tree", "pines", "arches"], propColor: "#2b5a30", foliage: "#3f7a34" } },
  { id: "alfheim", name: "Alfheim", myth: "norse", line: "Two peoples, one light, no agreement.",
    text: "The realm of the elves. Light and Dark Elves have fought for control of its Light for longer than either can explain.",
    seen: "God of War (2018) and Ragnarök", facts: ["Kratos steps into the Light and loses track of time.", "In Ragnarök its desert is buried in storms."],
    scene: { seed: 85, height: 3.5, scale: 0.07, ridge: 0.2, low: "#4b3352", high: "#b58aa6", sky: "#2a1f45", horizon: "#f0b6c8", light: "#ffe4f4", fog: 0.024, water: "#5a4f8f", particles: "mote", props: ["crystals", "arches"], propColor: "#c7a8ff" } },
  { id: "svartalfheim", name: "Svartalfheim", myth: "norse", line: "Where everything worth stealing was made.",
    text: "The dwarven realm of mines, waterwheels and geysers. The city of Nidavellir is polite to strangers, and careful about Odin.",
    seen: "Ragnarök", facts: ["The Draupnir Spear is made here.", "Statues of Odin stand over the mines he controls."],
    scene: { seed: 96, height: 6, scale: 0.09, ridge: 0.6, low: "#33402f", high: "#8a7c58", sky: "#1f2c30", horizon: "#d3b878", light: "#ffe6b3", fog: 0.024, water: "#2b6158", particles: "mote", props: ["huts", "spires", "pines"], propColor: "#6e5d40", foliage: "#3e5230" } },
  { id: "helheim", name: "Helheim", myth: "norse", line: "Too cold for fire to be a comfort.",
    text: "The land of the dishonored dead. No ordinary flame burns here, so Kratos has to dig up a pair of weapons he had buried.",
    seen: "God of War (2018) and Ragnarök", facts: ["Illusions show visitors what they regret.", "The hound Garm was chained here."],
    scene: { seed: 107, height: 7, scale: 0.11, ridge: 1, low: "#0f2426", high: "#3f6b69", cap: "#a9d9d2", sky: "#04100f", horizon: "#2f7f78", light: "#8ff5e2", fog: 0.038, particles: "snow", props: ["spires", "arches"], propColor: "#24413f" } },
  { id: "muspelheim", name: "Muspelheim", myth: "norse", line: "A realm of fire that keeps score.",
    text: "The home of Surtr, and of a set of combat trials that have ended many good evenings.",
    seen: "God of War (2018) and Ragnarök", facts: ["Surtr waits here for the end he is fated to bring.", "A Valkyrie holds the final trial in the 2018 game."],
    scene: { seed: 118, height: 8, scale: 0.1, ridge: 1, low: "#160a07", high: "#4a221a", sky: "#1a0503", horizon: "#ff5a1c", light: "#ff8a4a", fog: 0.03, cracks: "#ff5a0a", particles: "ember", props: ["spires", "stones"], propColor: "#2a1512" } },
  { id: "niflheim", name: "Niflheim", myth: "norse", line: "Mist, treasure and a short time to leave.",
    text: "In the 2018 game it is a cursed maze that a dwarf named Ivaldi built, filled with poison fog. In Ragnarök it is home to the Raven Tree.",
    seen: "God of War (2018) and Ragnarök", facts: ["The maze changes on each visit.", "Odin's ravens can be freed for rewards here."],
    scene: { seed: 129, height: 5, scale: 0.08, ridge: 0.6, low: "#2b3b44", high: "#7f98a3", cap: "#e6f4fa", sky: "#1d2a33", horizon: "#a7bcc4", light: "#d9eef8", fog: 0.055, particles: "snow", props: ["stones", "tree", "wall"], propColor: "#51636c", foliage: "#5d7078" } },
  { id: "jotunheim", name: "Jötunheim", myth: "norse", line: "The highest peak, and the end of a promise.",
    text: "The hidden realm of the Giants. Faye's ashes are scattered here, and its murals show that the journey was foretold.",
    seen: "God of War (2018) and Ragnarök", facts: ["The Giants closed the ways in to escape Odin.", "Angrboda lives in its Ironwood."],
    scene: { seed: 140, height: 11, scale: 0.07, ridge: 1, low: "#4a4252", high: "#94899c", cap: "#fff3ea", sky: "#2c3557", horizon: "#f2b48c", light: "#ffdcbc", fog: 0.017, particles: "mote", props: ["stones", "pines"], propColor: "#5d566b", foliage: "#6d3f2c" } },
];

export const localRealm = (r: Realm, lang: Lang): Realm => (lang === "ru" ? { ...r, ...REALMS_RU[r.id] } : r);
