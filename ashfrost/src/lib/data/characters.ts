import type { Lang } from "../types";
import { CHARACTERS_RU } from "./characters.ru";

export type RelicForm =
  | "ember" | "crescents" | "bloom" | "well" | "storm" | "orrery" | "crystal" | "bolt" | "thorns" | "lamp" | "prism";

export interface Character {
  id: string; name: string; epithet: string; era: "greek" | "norse"; color: string; accent: string;
  relic: RelicForm; relicName: string; relicNote: string;
  bio: string; personality: string; abilities: string[]; weapons: string[];
  relations: { who: string; how: string }[]; history: { when: string; what: string }[]; facts: string[];
}

export const CHARACTERS: Character[] = [
  {
    id: "kratos", name: "Kratos", epithet: "The Ghost of Sparta", era: "greek", color: "#2a1712", accent: "#ff6a2b",
    relic: "ember", relicName: "The Split Coal", relicNote: "Cold stone outside, and something inside that never went out.",
    bio: "A Spartan captain who traded his life to Ares for a victory, lost his family to that bargain, and brought down Olympus over it. Years later he starts again in Midgard as a father who would rather not explain his past.",
    personality: "Blunt, disciplined and guarded. The rage of the Greek years becomes something he watches for in himself.",
    abilities: ["Godlike strength and healing", "Spartan Rage", "Command of many weapon styles", "Tactical skill from Spartan training"],
    weapons: ["Blades of Chaos", "Blade of Olympus", "Leviathan Axe", "Draupnir Spear"],
    relations: [{ who: "Atreus", how: "Son" }, { who: "Faye", how: "Second wife" }, { who: "Lysandra and Calliope", how: "First wife and daughter" }, { who: "Zeus", how: "Father" }, { who: "Deimos", how: "Brother" }],
    history: [{ when: "God of War", what: "Kills Ares and takes his throne." }, { when: "God of War II and III", what: "Is betrayed by Zeus and destroys the Greek pantheon." }, { when: "2018", what: "Crosses the realms with Atreus to scatter Faye's ashes." }, { when: "Ragnarök", what: "Leads the war on Asgard, then stays to help rebuild." }],
    facts: ["His pale skin is the ash of his first family.", "His red tattoo copies his brother's birthmark."],
  },
  {
    id: "atreus", name: "Atreus", epithet: "The boy the Giants called Loki", era: "norse", color: "#22301f", accent: "#a9d47a",
    relic: "crescents", relicName: "The Two Names", relicNote: "Two arcs around one light, each pulling it a different way.",
    bio: "The son of Kratos and Faye: part god, part Giant, and part mortal. He learns that his mother's people had painted his life on their walls before he lived it.",
    personality: "Curious, quick to care and quick to act. He makes friends easily and asks permission afterwards.",
    abilities: ["Archery", "Speaking and reading many languages", "Shapeshifting into animals", "Giant soul magic"],
    weapons: ["Talon Bow", "Sonic and shock arrows", "Hunting knife made by his father"],
    relations: [{ who: "Kratos", how: "Father" }, { who: "Faye", how: "Mother" }, { who: "Angrboda", how: "Friend and fellow Giant" }, { who: "Thrúd", how: "Friend in Asgard" }],
    history: [{ when: "2018", what: "Learns he is a god, and then that he is also a Giant." }, { when: "Ragnarök", what: "Goes to Asgard to learn Odin's plans." }, { when: "Ending", what: "Leaves to find the surviving Giants." }],
    facts: ["Kratos named him after a Spartan soldier known for his kindness.", "He keeps a journal of the creatures and places he sees."],
  },
  {
    id: "freya", name: "Freya", epithet: "The Witch of the Woods", era: "norse", color: "#33261a", accent: "#f0c987",
    relic: "bloom", relicName: "The Held Bloom", relicNote: "Petals that opened to protect something, and could not close again.",
    bio: "A Vanir goddess, former queen of the Valkyries, and once the wife of Odin, who married her to end a war and then bound her to Midgard. She meets Kratos as a stranger who heals a wounded boar.",
    personality: "Warm, proud and fierce in her love. Her grief turns to revenge before it turns to purpose.",
    abilities: ["Vanir seiðr", "Falcon form", "Healing magic", "Sword and bow combat"],
    weapons: ["Mardöll, her sword", "Bow", "Runic magic"],
    relations: [{ who: "Baldur", how: "Son" }, { who: "Odin", how: "Former husband" }, { who: "Freyr", how: "Brother" }, { who: "Kratos", how: "Friend, enemy, then ally" }],
    history: [{ when: "2018", what: "Saves Atreus, then loses Baldur to Kratos." }, { when: "Ragnarök", what: "Breaks Odin's curse and joins the war against him." }, { when: "Valhalla", what: "Works with the Valkyries on a new order for the realms." }],
    facts: ["Her spell on Baldur was meant to save him from a prophecy.", "Odin had her bound to Midgard and unable to fight."],
  },
  {
    id: "mimir", name: "Mimir", epithet: "The smartest man alive", era: "norse", color: "#152a2c", accent: "#5fe0cf",
    relic: "well", relicName: "The Still Pool", relicNote: "Drop a question in and the rings keep going.",
    bio: "Odin's former adviser, trapped in a tree for more than a century until he asked Kratos to cut off his head. He has traveled at Kratos's side ever since, filling the quiet with stories.",
    personality: "Witty, well-read and honest about his mistakes. He is the best company in the nine realms.",
    abilities: ["Vast knowledge of the realms", "Bifröst light in his eyes", "Knowing when to change the subject"],
    weapons: ["None. He has no arms."],
    relations: [{ who: "Kratos", how: "Friend and brother in all but blood" }, { who: "Odin", how: "Former master" }, { who: "Sigrun", how: "Old love" }],
    history: [{ when: "Before 2018", what: "Imprisoned by Odin in a tree." }, { when: "2018", what: "Beheaded by request and revived by Freya." }, { when: "Ragnarök", what: "Faces the harm he did while serving Odin." }],
    facts: ["He was imprisoned for 109 winters.", "Odin took one of his eyes."],
  },
  {
    id: "thor", name: "Thor", epithet: "The God of Thunder", era: "norse", color: "#1a2233", accent: "#8fc4ff",
    relic: "storm", relicName: "The Penned Storm", relicNote: "A great deal of weather, kept in a very small room.",
    bio: "Odin's strongest son and his weapon of choice. By Ragnarök he is sober, grieving for his sons, and tired of being pointed at things.",
    personality: "Heavy with violence and shame. Under it is a father trying to be better for his daughter.",
    abilities: ["Immense strength", "Lightning", "Flight with his hammer", "Can restart a stopped heart"],
    weapons: ["Mjölnir"],
    relations: [{ who: "Odin", how: "Father" }, { who: "Sif", how: "Wife" }, { who: "Thrúd", how: "Daughter" }, { who: "Magni and Modi", how: "Sons" }],
    history: [{ when: "2018", what: "Appears at Kratos's door in a vision of the future." }, { when: "Ragnarök", what: "Fights Kratos in the snow, and again as Asgard falls." }, { when: "Ending", what: "Refuses to obey, and Odin kills him." }],
    facts: ["He killed most of the Giants on Odin's orders.", "Brok and Sindri made his hammer, and regret it."],
  },
  {
    id: "odin", name: "Odin", epithet: "The Allfather", era: "norse", color: "#221d31", accent: "#b59bff",
    relic: "orrery", relicName: "The Watching Engine", relicNote: "Everything turns around one eye that isn't in the middle.",
    bio: "The ruler of Asgard, who will spend anyone to learn what comes after death. He seldom raises his voice, because he seldom has to.",
    personality: "Friendly, reasonable and false. He offers a deal first and a threat only when the deal fails.",
    abilities: ["Bifröst and seiðr magic", "Disguise", "Ravens that spy for him", "Reading what people want"],
    weapons: ["Gungnir, his spear", "Runic and Bifröst magic"],
    relations: [{ who: "Thor, Baldur and Heimdall", how: "Sons" }, { who: "Freya", how: "Former wife" }, { who: "Mimir", how: "Former adviser and prisoner" }],
    history: [{ when: "Before 2018", what: "Has the Giants hunted across the realms." }, { when: "Ragnarök", what: "Lives among the heroes disguised as Tyr." }, { when: "Ending", what: "Loses Asgard, and his soul is destroyed by Sindri." }],
    facts: ["He gave an eye in his search for knowledge.", "He is obsessed with a mask and a rift that may hold the truth."],
  },
  {
    id: "baldur", name: "Baldur", epithet: "The Stranger", era: "norse", color: "#16262f", accent: "#9fe8ff",
    relic: "crystal", relicName: "The Flawless Thing", relicNote: "No scratch on it anywhere. It has never felt a thing.",
    bio: "The first god to knock on Kratos's door in Midgard. His mother's spell keeps him from all harm, and from every other feeling too.",
    personality: "Mocking, restless and desperate. He picks fights hoping one of them will hurt.",
    abilities: ["Invulnerability", "Rapid healing", "Great speed and strength", "Fire and frost, late in the story"],
    weapons: ["His fists"],
    relations: [{ who: "Freya", how: "Mother" }, { who: "Odin", how: "Father" }, { who: "Thor", how: "Half-brother" }],
    history: [{ when: "Before 2018", what: "Enchanted by Freya to defeat a prophecy." }, { when: "2018", what: "Hunts Kratos and Atreus for Odin." }, { when: "Ending", what: "Mistletoe breaks the spell. Kratos kills him to save Freya." }],
    facts: ["His death brings on Fimbulwinter.", "When the spell breaks, his first reaction is joy."],
  },
  {
    id: "zeus", name: "Zeus", epithet: "King of Olympus", era: "greek", color: "#2c2a1a", accent: "#ffe58a",
    relic: "bolt", relicName: "The Broken Column", relicNote: "It still stands, mostly out of habit.",
    bio: "He overthrew his own father to free his siblings, and then spent his reign afraid that a son would do the same to him. That fear helped to make it true.",
    personality: "Regal and wary. In the later games he is consumed by fear.",
    abilities: ["Lightning", "Shapeshifting", "Growing to giant size", "Striking from outside his own body"],
    weapons: ["Blade of Olympus", "Thunderbolts"],
    relations: [{ who: "Kratos", how: "Son" }, { who: "Athena and Ares", how: "Children" }, { who: "Cronos", how: "Father" }, { who: "Hera", how: "Wife" }],
    history: [{ when: "God of War", what: "Helps Kratos in secret as a gravedigger." }, { when: "God of War II", what: "Kills Kratos with the Blade of Olympus." }, { when: "God of War III", what: "Dies at Kratos's hands." }],
    facts: ["He forged the Blade of Olympus to end the war with the Titans.", "Opening Pandora's Box released the fear that infected him."],
  },
  {
    id: "ares", name: "Ares", epithet: "The first God of War", era: "greek", color: "#2d1010", accent: "#ff4a36",
    relic: "thorns", relicName: "The Iron Burr", relicNote: "There is no safe way to pick it up.",
    bio: "The Olympian who answered when Kratos called for help. He wanted a perfect warrior and tried to make one by cutting away everything the man loved.",
    personality: "Violent, jealous and ambitious. He resents Athena and wants Olympus for himself.",
    abilities: ["Fire magic", "Growing to giant size", "Raising armies of monsters", "Bladed limbs that sprout from his back"],
    weapons: ["Flaming sword and war hammer", "Maker of the Blades of Chaos"],
    relations: [{ who: "Zeus", how: "Father" }, { who: "Athena", how: "Sister and rival" }, { who: "Orkos", how: "Son" }, { who: "Kratos", how: "Former servant" }],
    history: [{ when: "Before the games", what: "Takes Deimos, and later binds Kratos to his service." }, { when: "Ascension", what: "Plots with the Furies against Olympus." }, { when: "God of War", what: "Besieges Athens and is killed by Kratos." }],
    facts: ["He is the first god Kratos kills.", "He tricked Kratos into killing his own family."],
  },
  {
    id: "athena", name: "Athena", epithet: "Goddess of Wisdom", era: "greek", color: "#2a2413", accent: "#ffd166",
    relic: "lamp", relicName: "The Caged Lamp", relicNote: "It lights the way and never says where the way goes.",
    bio: "Kratos's patron for most of the Greek games. She gives him missions, promises forgiveness, and is careful about which truths she leaves out.",
    personality: "Calm, strategic and patient. She believes the end is worth it, as long as she chooses the end.",
    abilities: ["Guidance through visions", "Wisdom and strategy", "A higher form after her death"],
    weapons: ["Gives Kratos the Blades of Athena", "Gives Kratos the Blades of Exile"],
    relations: [{ who: "Zeus", how: "Father" }, { who: "Ares", how: "Brother" }, { who: "Kratos", how: "Half-brother and champion" }],
    history: [{ when: "God of War", what: "Guides Kratos to Pandora's Box." }, { when: "God of War II", what: "Dies protecting Zeus." }, { when: "God of War III", what: "Returns as a spirit and asks for the power of Hope." }],
    facts: ["She put Hope in Pandora's Box.", "Kratos sees her again in Midgard, in the 2018 game."],
  },
  {
    id: "heimdall", name: "Heimdall", epithet: "Watchman of Asgard", era: "norse", color: "#1d2433", accent: "#ff9be0",
    relic: "prism", relicName: "The Unblinking Glass", relicNote: "It already knew you were going to look.",
    bio: "Odin's most loyal son, who guards Asgard and despises almost everyone who enters it. He sees a person's intent before they move, and has never had to learn from losing.",
    personality: "Smug, cruel and devoted to Odin.",
    abilities: ["Reading intentions", "Dodging nearly any attack", "Bifröst energy"],
    weapons: ["Hofuð, his sword", "Bifröst arm"],
    relations: [{ who: "Odin", how: "Father" }, { who: "Thor and Baldur", how: "Half-brothers" }, { who: "Atreus", how: "Distrusts him from the start" }],
    history: [{ when: "Ragnarök", what: "Meets Atreus at the wall of Asgard." }, { when: "Svartalfheim", what: "The Draupnir Spear is made to beat him." }, { when: "Vanaheim", what: "Refuses mercy and is killed by Kratos." }],
    facts: ["He carried Gjallarhorn, the horn that calls Ragnarök.", "He rides a gold-maned beast named Gulltoppr."],
  },
];

export const localCharacter = (c: Character, lang: Lang): Character => (lang === "ru" ? { ...c, ...CHARACTERS_RU[c.id] } : c);
