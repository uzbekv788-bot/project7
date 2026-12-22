import type { Difficulty, GameId, Question, Theme } from "../types";
import { ARCHIVE_RU } from "./archive.ru";

type Row = [GameId, Theme, Difficulty, string, string, string[] | null, string];

/** Hand-written questions. A null distractor list marks a true/false statement. */
const ROWS: Row[] = [
  // ── God of War (2005)
  ["gow1", "bosses", "easy", "Which god is Kratos sent to destroy in the first God of War?", "Ares", ["Hades", "Poseidon", "Hermes"], "Athena sends Kratos to stop Ares, whose army is besieging Athens."],
  ["gow1", "bosses", "easy", "Which monster does Kratos fight aboard ships in the opening of the first game?", "The Hydra", ["The Kraken", "Scylla", "Charybdis"], "The game opens on the Aegean Sea, where the Hydra is tearing the fleet apart."],
  ["gow1", "lore", "easy", "Which artifact gives Kratos the power to kill a god in the first game?", "Pandora's Box", ["The Golden Fleece", "The Loom of Fate", "The Blade of Olympus"], "Athena's oracle tells him that only Pandora's Box can give a mortal the strength to defeat a god."],
  ["gow1", "mythology", "medium", "Which Titan carries Pandora's Temple chained to his back?", "Cronos", ["Atlas", "Typhon", "Prometheus"], "As punishment, Zeus condemned Cronos to crawl the Desert of Lost Souls with the temple on his back."],
  ["gow1", "lore", "medium", "Why does Kratos pledge his life to Ares?", "To avoid defeat and death against the barbarians", ["To bring his brother back to life", "To win the throne of Sparta", "To cure his daughter of a plague"], "About to be killed by the Barbarian King, Kratos calls on Ares and offers his life in return for victory."],
  ["gow1", "characters", "medium", "Why is Kratos's skin ash-white?", "The ashes of his wife and daughter are bound to it", ["He was drained of blood in the Underworld", "It is Spartan war paint", "Ares marked him at birth"], "A village oracle cursed him to wear his family's ashes, which is why he is called the Ghost of Sparta."],
  ["gow1", "weapons", "hard", "Which weapon does Kratos use to land the final blow on Ares?", "The Blade of the Gods", ["The Blade of Artemis", "The Blades of Chaos", "The Blade of Olympus"], "Ares strips him of the Blades of Chaos, so Kratos finishes the fight with a giant sword that had served as a bridge in Athens."],
  ["gow1", "characters", "expert", "Who was the architect of Pandora's Temple?", "Pathos Verdes III", ["Daedalus", "Archimedes", "Hephaestus"], "Pathos Verdes III built the temple for the gods, and lost his sons and his sanity to it."],
  ["gow1", "weapons", "medium", "Which goddess gives Kratos a large blade as his second weapon in the first game?", "Artemis", ["Aphrodite", "Hera", "Demeter"], "The Blade of Artemis is a gift from the goddess of the hunt, who says she used it to slay a Titan."],
  ["gow1", "lore", "easy", "At the end of the first game, Kratos takes the throne of the God of War.", "True", null, "After he survives his leap from the cliff, Athena offers him the empty throne left by Ares."],

  // ── God of War II
  ["gow2", "bosses", "easy", "Which giant statue comes to life and fights Kratos at the start of God of War II?", "The Colossus of Rhodes", ["The Statue of Zeus", "Talos", "The Sphinx"], "The Colossus is brought to life while Kratos is helping the Spartans conquer Rhodes."],
  ["gow2", "characters", "easy", "Which Titan saves Kratos from the Underworld in God of War II?", "Gaia", ["Rhea", "Themis", "Atlas"], "Gaia narrates the story, heals Kratos and guides him toward the Sisters of Fate."],
  ["gow2", "lore", "medium", "What does Kratos want from the Sisters of Fate?", "To return to the moment Zeus killed him", ["To erase the gods from history", "To bring Sparta back from ruin", "To become immortal"], "By controlling his thread he can go back to Zeus's betrayal and change the outcome."],
  ["gow2", "characters", "hard", "Which three sisters are the Sisters of Fate?", "Lakhesis, Atropos and Clotho", ["Alecto, Megaera and Tisiphone", "Stheno, Euryale and Medusa", "Aglaea, Thalia and Euphrosyne"], "Lakhesis, Atropos and Clotho control the threads of life. The first wrong trio are the Furies, and the second are the Gorgons."],
  ["gow2", "weapons", "medium", "Which weapon does Zeus trick Kratos into pouring his divine power into?", "The Blade of Olympus", ["The Spear of Destiny", "The Barbarian Hammer", "Typhon's Bane"], "Drained by the Blade of Olympus, Kratos is mortal again when Zeus runs him through with it."],
  ["gow2", "lore", "medium", "Who dies by stepping in front of a blow meant for Zeus?", "Athena", ["Hera", "Hermes", "Gaia"], "Athena sacrifices herself to protect Olympus, and tells Kratos the truth about his father as she dies."],
  ["gow2", "characters", "easy", "God of War II reveals that Zeus is Kratos's father.", "True", null, "Athena reveals it with her dying words at the end of the game."],
  ["gow2", "weapons", "hard", "What does the Golden Fleece let Kratos do?", "Reflect enemy attacks and projectiles", ["Breathe underwater", "Glide long distances", "Turn invisible"], "The Golden Fleece is worn on his arm and turns well-timed blocks into counterattacks."],
  ["gow2", "bosses", "expert", "Which Greek hero does Kratos fight for control of the Horse Keeper's key?", "Theseus", ["Perseus", "Jason", "Odysseus"], "Theseus is the Horse Keeper guarding the Steeds of Time. Perseus is a separate boss in the same game."],

  // ── God of War III
  ["gow3", "bosses", "easy", "Which Olympian is the first major boss of God of War III?", "Poseidon", ["Hades", "Hermes", "Helios"], "Poseidon falls during the assault on Olympus, and his death floods the world."],
  ["gow3", "weapons", "medium", "Which god's head does Kratos use as a lantern?", "Helios", ["Hermes", "Apollo", "Hyperion"], "Helios's head lights dark areas and reveals hidden paths."],
  ["gow3", "weapons", "medium", "What does Kratos take from Hermes after defeating him?", "His boots", ["His helmet", "His staff", "His shield"], "The Boots of Hermes let him dash and run up certain walls."],
  ["gow3", "weapons", "hard", "Which weapon does Kratos take from Hercules?", "The Nemean Cestus", ["The Nemesis Whip", "The Claws of Hades", "The Bow of Apollo"], "The lion-headed gauntlets can shatter onyx, which other weapons cannot."],
  ["gow3", "characters", "medium", "Who created Pandora?", "Hephaestus", ["Zeus", "Athena", "Daedalus"], "In the games Hephaestus made Pandora as the key to the box, and came to love her as a daughter."],
  ["gow3", "lore", "hard", "What power had been hidden in Pandora's Box beneath the evils?", "Hope", ["Fear", "Wrath", "Fate"], "Athena had placed Hope in the box, and it passed into Kratos when he first opened it."],
  ["gow3", "lore", "medium", "What does Kratos do with the power Athena demands at the end of God of War III?", "He releases it to mankind", ["He gives it to her", "He seals it back in the box", "He uses it to revive Zeus"], "He turns the Blade of Olympus on himself and lets Hope out into the world."],
  ["gow3", "bosses", "medium", "Which enormous Titan does Kratos kill in the pits of Tartarus?", "Cronos", ["Atlas", "Oceanus", "Epimetheus"], "Hephaestus sends him for the Omphalos Stone, expecting Cronos to kill him."],
  ["gow3", "weapons", "expert", "Which weapon does Hephaestus forge for Kratos and then use to try to kill him?", "The Nemesis Whip", ["The Blades of Exile", "The Nemean Cestus", "The Blade of Olympus"], "Hephaestus makes it from the Omphalos Stone, then attacks to protect Pandora."],
  ["gow3", "bosses", "easy", "Kratos defeats Hades in God of War III.", "True", null, "He tears away the Claws of Hades and uses them to take the god's soul."],

  // ── Ascension
  ["ascension", "bosses", "medium", "Which group hunts Kratos in God of War: Ascension?", "The Furies", ["The Sisters of Fate", "The Gorgons", "The Valkyries"], "The Furies punish oath-breakers, and Kratos has broken his oath to Ares."],
  ["ascension", "characters", "hard", "Who is Orkos the son of?", "Ares and Alecto", ["Zeus and Megaera", "Hades and Persephone", "Ares and Aphrodite"], "Ares and Alecto wanted a perfect warrior. Disappointed in him, Ares cast him off and he became the oath keeper."],
  ["ascension", "lore", "expert", "What is the prison where the Furies hold Kratos built from?", "The body of Aegaeon", ["The bones of Typhon", "The back of Cronos", "The wreck of the Argo"], "Aegaeon, one of the Hecatonchires, was turned into a living prison for breaking an oath to Zeus."],
  ["ascension", "lore", "hard", "Ascension is set after the events of God of War III.", "False", null, "It is the earliest game in the timeline, set about six months after Kratos lost his family."],
  ["ascension", "weapons", "expert", "What does the Amulet of Uroboros do?", "Decays or restores objects", ["Slows time for everyone", "Reveals illusions", "Summons the dead"], "It can age structures into ruin or rebuild them. Seeing through illusions is the work of the Eyes of Truth."],
  ["ascension", "bosses", "legendary", "Which conjoined brothers does Kratos fight at Delphi?", "Castor and Pollux", ["Otus and Ephialtes", "Romulus and Remus", "Cleobis and Biton"], "In the game the twins share one body, and hold the Amulet of Uroboros until Kratos defeats them."],
  ["ascension", "lore", "medium", "Which feature did Ascension introduce to the series?", "Online multiplayer", ["A female protagonist", "An open world", "Turn-based combat"], "Players created their own champion and fought for one of the Olympian gods."],

  // ── Chains of Olympus
  ["chains", "lore", "medium", "Which god goes missing at the start of Chains of Olympus?", "Helios", ["Hermes", "Apollo", "Hephaestus"], "The sun falls from the sky, and Morpheus begins to spread over the world in the darkness."],
  ["chains", "bosses", "medium", "Who is the final boss of Chains of Olympus?", "Persephone", ["Charon", "Morpheus", "Hades"], "Persephone freed Atlas and planned to end the world, along with her own misery."],
  ["chains", "characters", "easy", "What is the name of Kratos's daughter?", "Calliope", ["Pandora", "Callisto", "Cassandra"], "Kratos is briefly reunited with her in the Fields of Elysium. Callisto is his mother."],
  ["chains", "weapons", "hard", "Which weapon does Kratos find in Tartarus in Chains of Olympus?", "The Gauntlet of Zeus", ["The Arms of Sparta", "The Barbarian Hammer", "The Nemean Cestus"], "The heavy gauntlet was used to bind the Titans."],
  ["chains", "lore", "hard", "What does Kratos give up to stop Persephone?", "His chance to stay with his daughter", ["His sight", "The Blades of Chaos", "The throne of Olympus"], "To regain the power he had surrendered, he must leave Calliope behind in Elysium."],
  ["chains", "lore", "expert", "Which studio developed Chains of Olympus for the PSP?", "Ready at Dawn", ["Bluepoint Games", "Sucker Punch", "Guerrilla Games"], "Ready at Dawn made it, and later co-developed Ghost of Sparta."],
  ["chains", "bosses", "hard", "Which army is attacking Attica at the start of Chains of Olympus?", "The Persians", ["The Trojans", "The Romans", "The Barbarians"], "Kratos is sent to defend Attica, where he faces the Persian King and a basilisk."],

  // ── Ghost of Sparta
  ["ghost", "characters", "easy", "What is the name of Kratos's brother?", "Deimos", ["Phobos", "Orkos", "Hercules"], "Deimos was taken as a child, and Kratos believed he was dead."],
  ["ghost", "bosses", "medium", "Who is the final boss of Ghost of Sparta?", "Thanatos", ["Erinys", "Scylla", "Deimos"], "Kratos and Deimos fight the god of death together."],
  ["ghost", "characters", "hard", "What does Kratos's red tattoo copy?", "His brother's birthmark", ["A Spartan general's armor", "The mark of Ares", "The scar left by Zeus"], "He had it made in honor of Deimos, whose markings ran in the same pattern."],
  ["ghost", "weapons", "medium", "Which weapons does Kratos recover in Sparta?", "The Arms of Sparta", ["The Claws of Hades", "The Blades of Exile", "The Blades of Athena"], "The spear and shield are the ones he carried as a Spartan soldier."],
  ["ghost", "lore", "expert", "Why were children with marks hunted by Olympus?", "A prophecy said a marked warrior would destroy Olympus", ["The marks were stolen from Hades", "They were born with Titan blood", "The marks made them immune to magic"], "Ares took Deimos because of his birthmark. The gods had picked the wrong brother."],
  ["ghost", "characters", "hard", "Where does Kratos find his mother Callisto?", "Atlantis", ["Sparta", "Crete", "Rhodes"], "She is held in Poseidon's city, and is turned into a beast when she tries to name his father."],

  // ── God of War (2018)
  ["gow2018", "lore", "easy", "What journey drives the story of God of War (2018)?", "Scattering Faye's ashes from the highest peak", ["Rescuing Atreus from Odin", "Stopping Ragnarök", "Finding a way back to Greece"], "Kratos and Atreus set out to honor her last wish."],
  ["gow2018", "weapons", "easy", "Which weapon did Kratos inherit from Faye?", "The Leviathan Axe", ["The Draupnir Spear", "The Blades of Chaos", "The Blade of Olympus"], "Brok and Sindri made it, and it belonged to Faye before him."],
  ["gow2018", "characters", "easy", "Who is the talking head on Kratos's belt?", "Mimir", ["Tyr", "Sindri", "Kvasir"], "Mimir asks to be beheaded to escape the tree, and Freya revives him."],
  ["gow2018", "characters", "medium", "Who is the Witch of the Woods?", "Freya", ["Sif", "Angrboda", "Gryla"], "She hides her identity at first. She is a Vanir goddess and Odin's former wife."],
  ["gow2018", "mythology", "medium", "What breaks the spell that protects Baldur?", "Mistletoe", ["Holly", "Iron", "Fire"], "He punches Atreus's quiver strap, which was fixed with a mistletoe arrowhead."],
  ["gow2018", "characters", "medium", "What does Freya's spell cost Baldur?", "The ability to feel anything", ["His memory", "His voice", "His shadow"], "He cannot be harmed, but he has no pain, taste, warmth or touch either."],
  ["gow2018", "bosses", "medium", "Which two sons of Thor fight Kratos and Atreus?", "Magni and Modi", ["Hugin and Munin", "Vidar and Vali", "Skoll and Hati"], "Kratos kills Magni in the fight, and Atreus later kills Modi."],
  ["gow2018", "lore", "hard", "Which name did the Giants know Atreus by?", "Loki", ["Fenrir", "Ymir", "Baldur"], "Kratos learns in Jötunheim that Faye had wanted to call him Loki."],
  ["gow2018", "lore", "hard", "Why does Kratos return home to fetch the Blades of Chaos?", "The Leviathan Axe's frost is useless in Helheim", ["The axe has been stolen", "Freya asks him to destroy them", "Brok needs their metal"], "He needs fire to survive in Helheim and collect a heart that can cure Atreus."],
  ["gow2018", "bosses", "hard", "Who is the queen of the Valkyries and the game's hardest optional boss?", "Sigrun", ["Gná", "Hrist", "Eir"], "She appears after the other eight Valkyries are defeated. Gná takes the title in Ragnarök."],
  ["gow2018", "characters", "medium", "What are Brok and Sindri also known as?", "The Huldra Brothers", ["The Sons of Ivaldi", "The Ironwood Twins", "The Ravens"], "The dwarven smiths made the Leviathan Axe, and also Thor's hammer."],
  ["gow2018", "mythology", "easy", "The World Serpent wraps around Midgard in God of War (2018).", "True", null, "Jörmungandr is so large that he encircles the realm, and he rises from the Lake of Nine."],
  ["gow2018", "lore", "expert", "Whose frozen corpse do Kratos and Atreus climb to find a magic chisel?", "Thamur", ["Hrungnir", "Ymir", "Thrym"], "The giant stonemason fell on his own chisel, and his body froze over a town."],
  ["gow2018", "lore", "legendary", "Which season arrives early at the end of the 2018 game?", "Fimbulwinter", ["The Long Night", "The Wolf Age", "Skaði's Winter"], "Baldur's death starts Fimbulwinter, the winter before Ragnarök, about a hundred years too soon."],

  // ── Ragnarök
  ["ragnarok", "weapons", "easy", "Which new weapon does Kratos gain in God of War Ragnarök?", "The Draupnir Spear", ["The Leviathan Axe", "The Blade of Olympus", "The Arms of Sparta"], "The spear is made to beat Heimdall, who can foresee every normal attack."],
  ["ragnarok", "characters", "medium", "Who had been disguised as Tyr?", "Odin", ["Loki", "Heimdall", "Freyr"], "Odin lives among the heroes in Sindri's house until Brok sees through him."],
  ["ragnarok", "characters", "medium", "Who kills Brok?", "Odin", ["Thor", "Heimdall", "Surtr"], "Still disguised as Tyr, Odin stabs Brok when he starts to question him."],
  ["ragnarok", "characters", "hard", "Who kills Thor?", "Odin", ["Kratos", "Atreus", "Jörmungandr"], "Thor refuses to keep killing for his father, so Odin runs him through."],
  ["ragnarok", "characters", "easy", "Which young giantess does Atreus meet in Jötunheim?", "Angrboda", ["Thrúd", "Sinmara", "Lunda"], "Angrboda lives in Ironwood and looks after the animals and murals there."],
  ["ragnarok", "characters", "medium", "What does Thrúd want to become?", "A Valkyrie", ["A smith", "A queen", "A seer"], "The daughter of Thor and Sif trains hard to join the Valkyries."],
  ["ragnarok", "bosses", "medium", "Which god can read his opponent's intentions?", "Heimdall", ["Baldur", "Thor", "Freyr"], "He sees each move before it happens, so Kratos needs a weapon he cannot anticipate."],
  ["ragnarok", "bosses", "hard", "Which giant hound do Kratos and Atreus fight in Helheim?", "Garm", ["Cerberus", "Skoll", "Hati"], "Atreus frees Garm by mistake, then ends the threat by placing Fenrir's soul in him."],
  ["ragnarok", "mythology", "hard", "What does Surtr become after merging with the power of Sinmara's heart?", "Ragnarök", ["The World Serpent", "Ymir", "The new Allfather"], "In the game Ragnarök is a being as well as an event, and it destroys Asgard."],
  ["ragnarok", "lore", "expert", "Who destroys the marble that holds Odin's soul?", "Sindri", ["Kratos", "Freya", "Atreus"], "The heroes talk about what to do with it, and Sindri breaks it with his hammer to avenge Brok."],
  ["ragnarok", "lore", "medium", "Where does Atreus go at the end of Ragnarök?", "To look for the surviving Giants", ["To rule Asgard", "To return to Greece", "To guard Helheim"], "He says goodbye to Kratos and leaves to find the rest of Faye's people."],
  ["ragnarok", "bosses", "legendary", "Who leads the twelve Berserker souls as their king?", "Hrólf", ["Skjöldr", "Starolfr", "Harald"], "King Hrólf Kraki is one of the toughest optional fights in the game."],
  ["ragnarok", "lore", "easy", "Ragnarök takes place during Fimbulwinter.", "True", null, "About three years have passed since the 2018 game, and the long winter is close to its end."],
  ["ragnarok", "characters", "medium", "Who is Freya's brother?", "Freyr", ["Njörd", "Tyr", "Heimdall"], "Freyr leads the resistance to Odin in Vanaheim."],

  // ── Valhalla
  ["valhalla", "lore", "easy", "Valhalla was released as a free expansion.", "True", null, "It came out in December 2023 at no cost to owners of God of War Ragnarök."],
  ["valhalla", "lore", "medium", "Which genre shapes the structure of Valhalla?", "Roguelite", ["Racing", "Turn-based strategy", "Stealth"], "Each attempt changes the rooms and upgrades, and some progress carries over after defeat."],
  ["valhalla", "characters", "medium", "Which figure from Greece does Kratos speak to as a severed head in Valhalla?", "Helios", ["Hermes", "Medusa", "Zeus"], "Helios appears as a bitter voice from the past and forces Kratos to answer for what he did."],
  ["valhalla", "bosses", "hard", "Which god tests Kratos in repeated duels at the end of each attempt?", "Tyr", ["Thor", "Freyr", "Forseti"], "The real Tyr fights with weapons and styles learned from many lands."],
  ["valhalla", "weapons", "medium", "Which weapon from the Greek games returns in Valhalla?", "The Blade of Olympus", ["The Nemean Cestus", "The Claws of Hades", "The Bow of Apollo"], "It can be used through the Rage option, in rooms shaped by his memories of Greece."],
  ["valhalla", "lore", "hard", "Who does Kratos face on the throne at the end of Valhalla?", "His younger self", ["Zeus", "Ares", "Faye"], "He speaks to the man he used to be, then accepts the role of a god of war on his own terms."],
  ["valhalla", "lore", "expert", "What role is Kratos invited to take in Valhalla?", "God of War, on a council for the realms", ["King of Asgard", "Keeper of the dead", "Leader of the Einherjar"], "Freya and the others want him to sit beside them as a god of war who serves hope."],
];

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 48);

const position: Partial<Record<GameId, number>> = {};
const nextRu = (game: GameId) => {
  const i = position[game] ?? 0;
  position[game] = i + 1;
  return ARCHIVE_RU[game][i];
};

/** Correct answer first. Options are shuffled when a quiz is drawn. */
export const ARCHIVE: Question[] = ROWS.map(([game, theme, difficulty, question, correct, wrong, explanation]) => {
  const [qRu, correctRu, wrongRu, explanationRu] = nextRu(game);
  return {
    id: `${game}-${slug(question)}`,
    game, theme, difficulty, question, explanation,
    format: wrong ? "multiple" : "truefalse",
    options: wrong ? [correct, ...wrong] : ["True", "False"],
    answer: wrong ? 0 : correct === "True" ? 0 : 1,
    source: "archive",
    ru: { question: qRu, options: wrongRu ? [correctRu, ...wrongRu] : ["Правда", "Ложь"], explanation: explanationRu },
  };
});
