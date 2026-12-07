import type { HistoryChapter, HistoryEvent } from "./types";

/**
 * The complete life of Kratos as told by the games.
 * Every event lists the game that shows it. Text is original prose written for
 * this site and cross-checked against the games' plots. Where the games are
 * silent, the text says so instead of filling the gap.
 */
export const events: HistoryEvent[] = [
  // ───────────────────────── GREEK ERA ─────────────────────────
  {
    id: "spartan-youth",
    era: "greek",
    game: "sons",
    order: 1,
    title: { ru: "Сыновья Спарты", en: "Sons of Sparta" },
    what: {
      ru: "Кратос и его младший брат Деймос, сыновья смертной женщины Каллисто, растут в Спарте и проходят агогэ — жёсткую военную школу. В «Sons of Sparta» братья отправляются через Лаконию на поиски пропавшего товарища и сталкиваются с чудовищами и тайным культом.",
      en: "Kratos and his younger brother Deimos, sons of the mortal woman Callisto, grow up in Sparta and go through the agoge, its brutal military school. In Sons of Sparta the brothers cross Laconia to find a missing comrade and run into monsters and a secret cult.",
    },
    why: {
      ru: "Каждый спартанский мальчик проходил агогэ. Отец Кратоса в детстве ему неизвестен — правда о Зевсе откроется лишь много позже.",
      en: "Every Spartan boy went through the agoge. Kratos does not know who his father is; the truth about Zeus comes out much later.",
    },
    who: ["kratos", "deimos", "callisto"],
    consequences: {
      ru: "Связь братьев становится той раной, которая будет вести Кратоса через всю греческую эпоху. Историю юности Кратос позже рассказывает дочери Каллиопе.",
      en: "The bond between the brothers becomes the wound that drives Kratos through the whole Greek era. Kratos later tells this story of his youth to his daughter Calliope.",
    },
  },
  {
    id: "deimos-taken",
    era: "greek",
    game: "ghost",
    order: 2,
    title: { ru: "Похищение Деймоса", en: "Deimos Is Taken" },
    what: {
      ru: "Во время тренировки братьев появляются Арес и Афина. Арес похищает Деймоса. Кратос бросается на бога, получает удар, оставивший шрам над правым глазом, и выживает лишь потому, что Афина останавливает Ареса. В память о брате Кратос наносит на тело красную татуировку, повторяющую родимые пятна Деймоса.",
      en: "Ares and Athena appear during the brothers' training. Ares seizes Deimos. Kratos attacks the god, takes a blow that leaves the scar over his right eye, and survives only because Athena stops Ares. In his brother's memory Kratos tattoos his body in red to match Deimos's birthmarks.",
    },
    why: {
      ru: "Оракул предсказал, что Олимп падёт не от титанов, а от руки «отмеченного воина». Зевс и Арес решили, что это Деймос — из-за его необычных родимых пятен.",
      en: "An oracle foretold that Olympus would fall not to the Titans but to a 'marked warrior'. Zeus and Ares decided it was Deimos because of his unusual birthmarks.",
    },
    who: ["deimos", "kratos", "ares", "athena", "zeus", "thanatos"],
    consequences: {
      ru: "Деймоса годами пытает Танатос во Владениях Смерти. Ирония в том, что красная татуировка сама делает Кратоса тем самым «отмеченным воином».",
      en: "Deimos is tortured for years by Thanatos in the Domain of Death. The irony: the red tattoo itself turns Kratos into the 'marked warrior'.",
    },
  },
  {
    id: "spartan-captain",
    era: "greek",
    game: "gow2005",
    order: 3,
    title: { ru: "Капитан Спарты, муж и отец", en: "Captain, Husband, Father" },
    what: {
      ru: "Кратос становится капитаном спартанской армии и ведёт её от победы к победе. Он женат на Лисандре, у них растёт дочь Каллиопа. Флешбэки God of War (2005) показывают его тогдашним: честолюбивым и жаждущим всё новых побед.",
      en: "Kratos becomes a captain of the Spartan army and leads it from victory to victory. He is married to Lysandra, and they have a daughter, Calliope. The flashbacks in God of War (2005) show the man he was then: ambitious and hungry for ever more victories.",
    },
    why: {
      ru: "Спартанская культура ценила воинскую славу превыше всего; Кратос воплощал её в предельной форме.",
      en: "Spartan culture prized martial glory above all; Kratos embodied it to the extreme.",
    },
    who: ["kratos", "lysandra", "calliope"],
    consequences: {
      ru: "Жажда победы делает его уязвимым для сделки с богом. Комиксы 2010–2011 годов добавляют историю о болезни маленькой Каллиопы — это внеигровой материал, в играх он не показан.",
      en: "His hunger for victory makes him open to a bargain with a god. The 2010–2011 comic series adds a story about infant Calliope's illness; that is tie-in material and is not shown in the games.",
    },
  },
  {
    id: "pact-ares",
    era: "greek",
    game: "gow2005",
    order: 4,
    title: { ru: "Клятва Аресу", en: "The Pact with Ares" },
    what: {
      ru: "Армия варваров теснит спартанцев, и их король почти убивает Кратоса. Умирая, Кратос взывает к Аресу: свою жизнь — в обмен на победу. Арес соглашается и навсегда приковывает к его рукам Клинки Хаоса, выкованные в глубинах Тартара. Кратос обезглавливает варварского короля.",
      en: "A barbarian horde overwhelms the Spartans and its king nearly kills Kratos. Dying, Kratos calls on Ares: his life in exchange for victory. Ares agrees and binds the Blades of Chaos, forged in the depths of Tartarus, to his arms. Kratos beheads the Barbarian King.",
    },
    why: {
      ru: "Перед лицом поражения Кратос выбрал власть, а не смерть. В Ascension выясняется, что Арес искал идеального воина, чтобы однажды свергнуть Зевса.",
      en: "Facing defeat, Kratos chose power over death. Ascension reveals that Ares wanted a perfect warrior to one day overthrow Zeus.",
    },
    who: ["kratos", "ares", "barbarian-king"],
    consequences: {
      ru: "Кратос становится кровавым орудием Ареса и ведёт войны по всей Греции. Варварский король Алрик вернётся из Подземного мира, чтобы отомстить, в God of War II.",
      en: "Kratos becomes Ares's bloody instrument, waging war across Greece. The Barbarian King Alrik will return from the Underworld for revenge in God of War II.",
    },
  },
  {
    id: "family-death",
    era: "greek",
    game: "gow2005",
    order: 5,
    title: { ru: "Пепел семьи", en: "The Ashes of His Family" },
    what: {
      ru: "Ведя набег на деревню почитателей Афины, Кратос в слепой ярости убивает всех в её храме. Среди тел — Лисандра и Каллиопа: Арес тайно перенёс их туда. Деревенский оракул проклинает Кратоса, и пепел сожжённой семьи навсегда въедается в его кожу, делая её пепельно-белой.",
      en: "Raiding a village of Athena's worshippers, Kratos kills everyone in its temple in a blind fury. Among the dead are Lysandra and Calliope: Ares had secretly brought them there. The village oracle curses him, and the ashes of his burned family bind to his skin forever, turning it ash-white.",
    },
    why: {
      ru: "Арес считал, что, лишившись семьи, Кратос станет совершенным воином без привязанностей.",
      en: "Ares believed that without a family Kratos would become the perfect warrior, free of attachments.",
    },
    who: ["kratos", "ares", "lysandra", "calliope"],
    whoExtra: { ru: "деревенский оракул", en: "the village oracle" },
    consequences: {
      ru: "Кратос отрекается от Ареса и клянётся отомстить. Так рождается «Призрак Спарты». Кошмары об этой ночи будут преследовать его всю греческую эпоху.",
      en: "Kratos renounces Ares and swears revenge. This is the birth of the 'Ghost of Sparta'. Nightmares of that night will haunt him for the whole Greek era.",
    },
  },
  {
    id: "furies",
    era: "greek",
    game: "ascension",
    order: 6,
    title: { ru: "Узник Фурий", en: "Prisoner of the Furies" },
    what: {
      ru: "Нарушив кровную клятву Аресу, Кратос попадает во власть Фурий — Алекто, Мегеры и Тисифоны. Он бродит по деревне Кирра, Дельфам и острову Делос в поисках Глаз Истины, проводит недели в Тюрьме Проклятых — окаменевшем теле гекатонхейра Эгеона — и в итоге убивает всех трёх сестёр.",
      en: "Having broken his blood oath to Ares, Kratos falls into the power of the Furies: Alecto, Megaera and Tisiphone. He crosses the village of Kirra, Delphi and the island of Delos in search of the Eyes of Truth, spends weeks in the Prison of the Damned, the petrified body of the Hecatonchires Aegaeon, and finally kills all three sisters.",
    },
    why: {
      ru: "Фурии карают клятвопреступников. Их союз с Аресом и иллюзии, которыми они мучили Кратоса, должны были вернуть его на службу богу войны.",
      en: "The Furies punish oath-breakers. Their alliance with Ares, and the illusions they tormented Kratos with, were meant to force him back into the war god's service.",
    },
    who: ["kratos", "furies", "orkos", "ares", "castor-pollux"],
    whoExtra: { ru: "Алетейя, Оракул Дельф", en: "Aletheia, the Oracle of Delphi" },
    consequences: {
      ru: "Чтобы окончательно разорвать связь с Аресом, Кратос по просьбе Оркоса убивает его. После этого начинаются кошмары, прежде скрытые клятвой. Кратос сжигает свой дом в Спарте и начинает служить Олимпу.",
      en: "To fully break his bond to Ares, Kratos kills Orkos at Orkos's own request. Only then do the nightmares begin, previously masked by the oath. Kratos burns his home in Sparta and begins serving Olympus.",
    },
  },
  {
    id: "chains",
    era: "greek",
    game: "chains",
    order: 7,
    title: { ru: "Цепи Олимпа", en: "Chains of Olympus" },
    what: {
      ru: "Защищая Аттику от персов, Кратос убивает Персидского царя и его василиска — и видит, как солнце падает с неба. Пока Морфей усыпляет богов, Кратос ищет Гелиоса, побеждает Харона и в храме Персефоны получает выбор: отказаться от силы и остаться с Каллиопой в Элизиуме. Он соглашается — но узнаёт, что Атлас по воле Персефоны рушит Столп Мира.",
      en: "Defending Attica from the Persians, Kratos kills the Persian King and his basilisk, then watches the sun fall from the sky. While Morpheus puts the gods to sleep, Kratos searches for Helios, defeats Charon and, in Persephone's temple, is offered a choice: give up his power and stay with Calliope in Elysium. He accepts, then learns that Atlas, on Persephone's orders, is destroying the Pillar of the World.",
    },
    why: {
      ru: "Персефона ненавидела богов, обрёкших её на брак с Аидом, и хотела уничтожить Олимп вместе со всем миром.",
      en: "Persephone hated the gods who had bound her to Hades and wanted to destroy Olympus along with the whole world.",
    },
    who: ["kratos", "calliope", "persephone", "atlas", "helios", "charon", "persian-king", "athena"],
    whoExtra: { ru: "Морфей, Эос", en: "Morpheus, Eos" },
    consequences: {
      ru: "Чтобы спасти душу дочери, Кратос навсегда покидает её, возвращает себе силу, убивает Персефону и приковывает Атласа к столпу, обрекая титана держать мир. Гелиос возвращается на небо.",
      en: "To save his daughter's soul, Kratos leaves her forever, takes his power back, kills Persephone and chains Atlas to the pillar, dooming the Titan to hold up the world. Helios returns to the sky.",
    },
  },
  {
    id: "hydra",
    era: "greek",
    game: "gow2005",
    order: 8,
    title: { ru: "Последнее поручение", en: "The Last Task" },
    what: {
      ru: "Десять лет служа богам, Кратос убивает Гидру в Эгейском море по поручению Посейдона. Он требует у Афины избавления от кошмаров. Та обещает прощение за одну последнюю службу: убить Ареса, который осадил Афины.",
      en: "Ten years into his service, Kratos kills the Hydra in the Aegean Sea for Poseidon. He demands that Athena free him from his nightmares. She promises forgiveness for one final task: kill Ares, who has laid siege to Athens.",
    },
    why: {
      ru: "Зевс запретил богам воевать друг с другом, и Афине был нужен смертный, способный убить бога.",
      en: "Zeus had forbidden the gods to fight one another, so Athena needed a mortal able to kill a god.",
    },
    who: ["kratos", "athena", "poseidon", "hydra"],
    consequences: {
      ru: "Начинается путь к Афинам — и к ящику Пандоры.",
      en: "The road to Athens, and to Pandora's Box, begins.",
    },
  },
  {
    id: "pandora-box",
    era: "greek",
    game: "gow2005",
    order: 9,
    title: { ru: "Храм на спине титана", en: "The Temple on the Titan's Back" },
    what: {
      ru: "Оракул Афин говорит, что убить бога может лишь ящик Пандоры. Кратос пересекает Пустыню потерянных душ, призывает титана Кроноса и три дня взбирается к храму Пандоры на его спине, проходит ловушки архитектора Патоса Вердеса III и добывает ящик. На выходе Арес пронзает его брошенной колонной.",
      en: "The Oracle of Athens tells him that only Pandora's Box can kill a god. Kratos crosses the Desert of Lost Souls, summons the Titan Cronos and climbs for three days to Pandora's Temple on his back, survives the architect Pathos Verdes III's traps and takes the box. On his way out, Ares kills him with a hurled pillar.",
    },
    why: {
      ru: "Зевс приковал храм к Кроносу в наказание за Великую войну; спрятанный там ящик был единственным оружием против бога.",
      en: "Zeus chained the temple to Cronos as punishment for the Great War; the box hidden there was the only weapon that could kill a god.",
    },
    who: ["kratos", "cronos", "ares", "athena", "medusa"],
    whoExtra: { ru: "Оракул Афин, загадочный могильщик", en: "the Oracle of Athens, the mysterious gravedigger" },
    consequences: {
      ru: "Кратос попадает в Подземный мир, выбирается оттуда — ему помогает загадочный могильщик, позже раскрытый как Зевс, — и возвращается в Афины.",
      en: "Kratos falls into the Underworld and climbs back out, helped by the mysterious gravedigger, later revealed to be Zeus, and returns to Athens.",
    },
  },
  {
    id: "kill-ares",
    era: "greek",
    game: "gow2005",
    order: 10,
    title: { ru: "Смерть бога войны", en: "The Death of the God of War" },
    what: {
      ru: "Открыв ящик Пандоры, Кратос вырастает до размеров бога и сражается с Аресом над Афинами. Арес отнимает у него оружие и заставляет снова пережить гибель семьи, но Кратос убивает его Клинком Богов — гигантским мечом, служившим мостом в город.",
      en: "Opening Pandora's Box, Kratos grows to the size of a god and fights Ares above Athens. Ares strips him of his weapons and forces him to relive his family's death, yet Kratos kills him with the Blade of the Gods, a giant sword that served as a bridge into the city.",
    },
    why: {
      ru: "Месть за семью и обещанное Афиной избавление от кошмаров.",
      en: "Revenge for his family, and the release from nightmares that Athena had promised.",
    },
    who: ["kratos", "ares", "athena"],
    consequences: {
      ru: "Боги прощают грехи, но не стирают воспоминаний. Кратос бросается со скалы в море, но Афина спасает его и возводит на трон бога войны. В God of War III выяснится, что открытый ящик выпустил зло, заразившее богов, — и что в самом Кратосе поселилась надежда.",
      en: "The gods forgive his sins but cannot erase his memories. Kratos throws himself from a cliff into the sea, but Athena saves him and seats him on the throne of the God of War. God of War III later reveals that opening the box released evils that infected the gods, and that hope settled within Kratos himself.",
    },
  },
  {
    id: "ghost-of-sparta",
    era: "greek",
    game: "ghost",
    order: 11,
    title: { ru: "Призрак Спарты", en: "Ghost of Sparta" },
    what: {
      ru: "Мучимый видениями, новый бог войны отправляется в Атлантиду, убивает Сциллу и находит умирающую мать, Каллисто. Когда она пытается назвать имя его отца, её превращают в чудовище, и Кратос вынужден её убить. Освобождая титаниду Феру, он вызывает извержение, которое топит Атлантиду. Затем — Эриния, Спарта, Владения Смерти и освобождение Деймоса.",
      en: "Tormented by visions, the new God of War travels to Atlantis, kills Scylla and finds his dying mother, Callisto. When she tries to name his father, she is turned into a beast and Kratos is forced to kill her. Freeing the Titan Thera, he triggers an eruption that sinks Atlantis. Then come Erinys, Sparta, the Domain of Death and the rescue of Deimos.",
    },
    why: {
      ru: "Кратос хотел знать правду о своей семье, вопреки совету Афины.",
      en: "Kratos wanted the truth about his family, against Athena's advice.",
    },
    who: ["kratos", "callisto", "deimos", "thanatos", "athena", "scylla", "erinys", "midas", "poseidon"],
    whoExtra: { ru: "титанида Фера", en: "the Titan Thera" },
    consequences: {
      ru: "Танатос убивает Деймоса, а Кратос в ярости убивает Танатоса и хоронит брата. Атлантида на дне моря, и Посейдон затаил обиду. Афина шепчет вслед: «Прости меня… брат».",
      en: "Thanatos kills Deimos; in fury Kratos kills Thanatos and buries his brother. Atlantis lies at the bottom of the sea and Poseidon bears a grudge. Athena whispers after him: 'Forgive me… brother.'",
    },
  },
  {
    id: "betrayal",
    era: "greek",
    game: "betrayal",
    order: 12,
    title: { ru: "Предательство", en: "Betrayal" },
    what: {
      ru: "Пока Кратос сеет разрушения по Греции, боги посылают против него Аргоса — многоглазого питомца Геры. Неизвестный убийца убивает Аргоса и подставляет Кратоса. Преследуя убийцу, Кратос убивает Керикса, сына Гермеса, пытавшегося его остановить.",
      en: "As Kratos rampages across Greece, the gods send Argos, Hera's many-eyed pet, against him. An unknown assassin kills Argos and frames Kratos. Chasing the assassin, Kratos kills Ceryx, son of Hermes, who tried to stop him.",
    },
    why: {
      ru: "Бог войны всё больше действует как разрушитель, и Олимп ищет способ его обуздать.",
      en: "The God of War is acting more and more like a destroyer, and Olympus seeks a way to rein him in.",
    },
    who: ["kratos", "ceryx", "hera", "hermes"],
    consequences: {
      ru: "Пропасть между Кратосом и Олимпом растёт. Убийца ускользает; его хозяин в игре так и не назван.",
      en: "The rift between Kratos and Olympus widens. The assassin escapes; his master is never named in the game.",
    },
  },
  {
    id: "rhodes",
    era: "greek",
    game: "gow2",
    order: 13,
    title: { ru: "Предательство на Родосе", en: "Betrayal at Rhodes" },
    what: {
      ru: "Вопреки Афине Кратос ведёт спартанцев на Родос. Огромный орёл — на деле Зевс — вытягивает его силу и оживляет Колосса Родосского. Зевс предлагает Клинок Олимпа, и Кратос вливает в него остаток божественной силы. Победив Колосса, ослабленный Кратос отказывается подчиниться, и Зевс убивает его Клинком Олимпа, а заодно — всю спартанскую армию.",
      en: "Against Athena's warnings Kratos leads the Spartans against Rhodes. A giant eagle, really Zeus, drains his power and brings the Colossus of Rhodes to life. Zeus offers the Blade of Olympus, and Kratos pours the rest of his godhood into it. After defeating the Colossus, the weakened Kratos refuses to submit, and Zeus kills him with the Blade of Olympus, along with the entire Spartan army.",
    },
    why: {
      ru: "Зевс боялся повторения собственной истории: сын свергнет отца, как он сам сверг Кроноса.",
      en: "Zeus feared his own story repeating: a son overthrowing his father, as he had overthrown Cronos.",
    },
    who: ["kratos", "zeus", "athena", "colossus"],
    consequences: {
      ru: "Умирая, Кратос клянётся отомстить Зевсу. Пока его нет, Зевс уничтожает и саму Спарту.",
      en: "Dying, Kratos swears revenge on Zeus. While he is gone, Zeus destroys Sparta itself.",
    },
  },
  {
    id: "sisters-of-fate",
    era: "greek",
    game: "gow2",
    order: 14,
    title: { ru: "Остров Творения", en: "The Island of Creation" },
    what: {
      ru: "Титанида Гея спасает Кратоса из Подземного мира и направляет к Сёстрам Судьбы. На пути — Тифон, Прометей, Тесей, воскресший Варварский король, горгона Эвриала, Персей, Икар, Атлас и Кракен. Добравшись до Сестёр, Кратос убивает Лахесис, Атропос и Клото и завладевает Ткацким станком судьбы.",
      en: "The Titan Gaia saves Kratos from the Underworld and sends him to the Sisters of Fate. On the way: Typhon, Prometheus, Theseus, the revived Barbarian King, the Gorgon Euryale, Perseus, Icarus, Atlas and the Kraken. Reaching the Sisters, Kratos kills Lakhesis, Atropos and Clotho and takes the Loom of Fate.",
    },
    why: {
      ru: "Только Сёстры могли повернуть время вспять, отменить его смерть и дать шанс на месть.",
      en: "Only the Sisters could turn back time, undo his death and give him a chance at revenge.",
    },
    who: ["kratos", "gaia", "typhon", "prometheus", "theseus", "barbarian-king", "euryale", "perseus", "icarus", "atlas", "kraken", "sisters-of-fate"],
    consequences: {
      ru: "Последний верный спартанец перед смертью сообщает, что Спарта разрушена. Освобождённый Прометей сгорает в пламени Олимпа, и Кратос впитывает силу титанов.",
      en: "The last loyal Spartan dies telling Kratos that Sparta has been destroyed. The freed Prometheus burns in the Flames of Olympus, and Kratos absorbs the power of the Titans.",
    },
  },
  {
    id: "athena-sacrifice",
    era: "greek",
    game: "gow2",
    order: 15,
    title: { ru: "Жертва Афины", en: "Athena's Sacrifice" },
    what: {
      ru: "Вернувшись в миг предательства, Кратос побеждает Зевса и заносит Клинок Олимпа. Афина бросается между ними и принимает удар. Умирая, она открывает правду: Кратос — сын Зевса. Кратос уходит в прошлое, во времена Великой войны, и переносит титанов в настоящее.",
      en: "Returning to the moment of betrayal, Kratos defeats Zeus and raises the Blade of Olympus. Athena throws herself between them and takes the blow. Dying, she reveals the truth: Kratos is the son of Zeus. Kratos travels back to the Great War and brings the Titans into the present.",
    },
    why: {
      ru: "Афина верила, что гибель Зевса разрушит Олимп и мир, и защищала порядок богов.",
      en: "Athena believed Zeus's death would destroy Olympus and the world, and she defended the order of the gods.",
    },
    who: ["kratos", "zeus", "athena", "gaia"],
    consequences: {
      ru: "Финал God of War II: Кратос стоит на спине Геи, а титаны карабкаются на Олимп.",
      en: "The finale of God of War II: Kratos stands on Gaia's back as the Titans climb Mount Olympus.",
    },
  },
  {
    id: "olympus-assault",
    era: "greek",
    game: "gow3",
    order: 16,
    title: { ru: "Штурм Олимпа", en: "The Assault on Olympus" },
    what: {
      ru: "Титаны штурмуют Олимп. Кратос убивает Посейдона — и океаны затапливают Грецию. Молния Зевса сбрасывает титанов с горы; Гея отказывается спасать Кратоса, называя его лишь пешкой.",
      en: "The Titans storm Olympus. Kratos kills Poseidon, and the oceans flood Greece. Zeus's lightning knocks the Titans off the mountain; Gaia refuses to save Kratos, calling him a mere pawn.",
    },
    why: {
      ru: "Месть Зевсу и всем, кто встал на его сторону.",
      en: "Revenge on Zeus and on everyone who stood with him.",
    },
    who: ["kratos", "poseidon", "zeus", "gaia"],
    consequences: {
      ru: "Кратос падает в реку Стикс и теряет Клинок Олимпа, а души Подземного мира губят Клинки Афины.",
      en: "Kratos falls into the River Styx and loses the Blade of Olympus, while the souls of the Underworld ruin the Blades of Athena.",
    },
  },
  {
    id: "underworld",
    era: "greek",
    game: "gow3",
    order: 17,
    title: { ru: "Царство Аида", en: "The Realm of Hades" },
    what: {
      ru: "Дух Афины, вознёсшейся на высший план, дарит Кратосу Клинки Изгнания и говорит, что Зевса можно убить, лишь погасив Пламя Олимпа. Кратос встречает душу Пандоры, кузнеца Гефеста, возвращает Клинок Олимпа и убивает Аида, забирая его Когти.",
      en: "Athena's spirit, now ascended to a higher plane, gives Kratos the Blades of Exile and tells him Zeus can only die once the Flame of Olympus is quelled. Kratos meets Pandora's spirit and the smith Hephaestus, recovers the Blade of Olympus and kills Hades, taking his Claws.",
    },
    why: {
      ru: "Аид мстил за Персефону, Посейдона и Афину. У Афины же были собственные скрытые цели.",
      en: "Hades sought revenge for Persephone, Poseidon and Athena. Athena, for her part, had hidden aims of her own.",
    },
    who: ["kratos", "athena", "hades", "pandora", "hephaestus", "peirithous"],
    whoExtra: { ru: "Судьи Подземного мира", en: "the Judges of the Underworld" },
    consequences: {
      ru: "Смерть Аида освобождает души Подземного мира. Кратос думает искать душу Каллиопы, но Афина напоминает ему о цели.",
      en: "Hades's death sets the souls of the Underworld loose. Kratos considers searching for Calliope's soul, but Athena reminds him of his goal.",
    },
  },
  {
    id: "olympus-falls",
    era: "greek",
    game: "gow3",
    order: 18,
    title: { ru: "Боги падают один за другим", en: "The Gods Fall One by One" },
    what: {
      ru: "Кратос отсекает Гее руку, ранит титана Перса, отрывает голову Гелиосу — и мир погружается во тьму. Он настигает Гермеса — и землю охватывает мор. В Форуме Гера натравливает на него Геракла, и Кратос убивает сводного брата. Афродита, равнодушная к войне, направляет его к Гефесту.",
      en: "Kratos severs Gaia's arm, wounds the Titan Perses and tears off Helios's head, plunging the world into darkness. He catches Hermes, and plague spreads across the land. In the Forum, Hera sets Hercules on him, and Kratos kills his half-brother. Aphrodite, indifferent to the war, points him toward Hephaestus.",
    },
    why: {
      ru: "Каждый бог стоял между Кратосом и Зевсом или издевался над его прошлым.",
      en: "Each god stood between Kratos and Zeus or mocked his past.",
    },
    who: ["kratos", "gaia", "perses", "helios", "hermes", "hera", "hercules", "aphrodite"],
    consequences: {
      ru: "С каждой смертью гибнет часть мира: солнце, здоровье людей, порядок. Греция стремительно превращается в руины.",
      en: "With each death a part of the world dies: the sun, human health, order. Greece rapidly turns to ruin.",
    },
  },
  {
    id: "cronos-hephaestus-hera",
    era: "greek",
    game: "gow3",
    order: 19,
    title: { ru: "Кронос, Гефест и Гера", en: "Cronos, Hephaestus and Hera" },
    what: {
      ru: "Гефест отправляет Кратоса в Тартар за камнем Омфалом, надеясь, что тот погибнет от руки Кроноса. Кратос убивает титана Клинком Олимпа и возвращается. Гефест куёт ему Плеть Немезиды и нападает — и гибнет. Затем в своём саду Гера оскорбляет Пандору, и Кратос убивает её; вместе с ней умирает вся растительность.",
      en: "Hephaestus sends Kratos to Tartarus for the Omphalos Stone, hoping Cronos will kill him. Kratos kills the Titan with the Blade of Olympus and returns. Hephaestus forges him the Nemesis Whip, then attacks him and dies. Later, in her garden, Hera insults Pandora and Kratos kills her; all plant life dies with her.",
    },
    why: {
      ru: "Гефест защищал Пандору — своё творение и «дочь». Кронос винил Кратоса в собственном заточении в Тартаре.",
      en: "Hephaestus was protecting Pandora, his creation and 'daughter'. Cronos blamed Kratos for his own imprisonment in Tartarus.",
    },
    who: ["kratos", "cronos", "hephaestus", "hera", "pandora", "daedalus"],
    consequences: {
      ru: "Кратос входит в Лабиринт Дедала, где заточена Пандора. Дедал, узнав о смерти Икара, гибнет при соединении Лабиринта.",
      en: "Kratos enters Daedalus's Labyrinth, where Pandora is imprisoned. Daedalus, learning of Icarus's death, dies as the Labyrinth is united.",
    },
  },
  {
    id: "zeus-death",
    era: "greek",
    game: "gow3",
    order: 20,
    title: { ru: "Смерть Зевса", en: "The Death of Zeus" },
    what: {
      ru: "Пандора жертвует собой в Пламени Олимпа, но ящик оказывается пуст. Схватка с Зевсом продолжается внутри раненой Геи: Кратос пронзает Зевса Клинком Олимпа сквозь её сердце, убивая титаниду. Дух Зевса едва не губит Кратоса, но в глубине его души Пандора, Лисандра и Каллиопа помогают ему простить себя. Кратос забивает Зевса насмерть.",
      en: "Pandora sacrifices herself in the Flame of Olympus, but the box turns out to be empty. The fight with Zeus continues inside the wounded Gaia: Kratos impales Zeus on the Blade of Olympus through her heart, killing the Titan. Zeus's spirit nearly destroys Kratos, but deep in his psyche Pandora, Lysandra and Calliope help him forgive himself. Kratos beats Zeus to death.",
    },
    why: {
      ru: "Цель всей греческой эпохи — месть отцу, предавшему его.",
      en: "The goal of the whole Greek era: revenge on the father who betrayed him.",
    },
    who: ["kratos", "zeus", "pandora", "gaia", "lysandra", "calliope"],
    consequences: {
      ru: "Олимп пал. Греция лежит в хаосе: море, тьма, мор и гибель растений.",
      en: "Olympus has fallen. Greece lies in chaos: flood, darkness, plague and dying land.",
    },
  },
  {
    id: "hope",
    era: "greek",
    game: "gow3",
    order: 21,
    title: { ru: "Сила надежды", en: "The Power of Hope" },
    what: {
      ru: "Появляется Афина и требует вернуть то, что было в ящике. Она объясняет: после Великой войны она вложила туда надежду. Когда Кратос впервые открыл ящик, зло заразило богов, а надежда досталась ему. Афина хочет эту силу, чтобы править людьми. Кратос пронзает себя Клинком Олимпа, отдавая надежду всему человечеству.",
      en: "Athena appears and demands what was in the box. She explains that after the Great War she placed hope inside it. When Kratos first opened the box, the evils infected the gods while hope went into him. Athena wants that power to rule mankind. Kratos impales himself on the Blade of Olympus, releasing hope to all of humanity.",
    },
    why: {
      ru: "Впервые Кратос действует не ради мести, а ради людей: он отказывается заменить одного тирана другим.",
      en: "For the first time Kratos acts not for revenge but for people: he refuses to replace one tyrant with another.",
    },
    who: ["kratos", "athena"],
    consequences: {
      ru: "Разочарованная Афина уходит. После титров след крови ведёт прочь от места, где лежал Кратос, — он выжил.",
      en: "A disappointed Athena leaves. After the credits, a trail of blood leads away from where Kratos lay: he survived.",
    },
  },

  // ───────────────────────── TRANSITION ─────────────────────────
  {
    id: "departure",
    era: "transition",
    game: "gow2018",
    order: 22,
    title: { ru: "Уход из Греции", en: "Leaving Greece" },
    what: {
      ru: "Игры не показывают, как именно Кратос покинул Грецию и сколько длился его путь. Мы знаем лишь итог: спустя много лет он живёт в Мидгарде, прячет Клинки Хаоса под полом своего дома и скрывает свою природу.",
      en: "The games do not show how Kratos left Greece or how long his journey took. We only know the result: many years later he lives in Midgard, keeps the Blades of Chaos hidden beneath the floor of his house and hides his own nature.",
    },
    why: {
      ru: "Игры показывают человека, который хочет оставить позади бога-разрушителя: в Мидгарде он прячет свою божественность и оружие даже от сына, а Фрейя и Мимир предупреждают, что прошлое всё равно его настигнет.",
      en: "The games show a man trying to leave the destroyer god behind: in Midgard he hides his godhood and his weapons even from his son, while Freya and Mímir warn him that the past will catch up with him.",
    },
    who: ["kratos"],
    consequences: {
      ru: "Версии о его пути — фанатские теории (см. раздел «Тайны»). Разработчики подчёркивают, что Мидгард — тот же мир, где существовала Греция.",
      en: "Accounts of his journey are fan theories (see Secrets). The developers have said Midgard is the same world in which Greece existed.",
    },
  },
  {
    id: "faye",
    era: "transition",
    game: "gow2018",
    order: 23,
    title: { ru: "Фэй", en: "Faye" },
    what: {
      ru: "В Мидгарде Кратос встречает Лаувейю, которую зовёт Фэй. Она становится его второй женой и матерью Атрея. Фэй дарит ему Щит Стража; Топор Левиафана, выкованный братьями Хульдра, изначально принадлежал ей. Лишь после её смерти Кратос узнает, что она была великаншей.",
      en: "In Midgard Kratos meets Laufey, whom he calls Faye. She becomes his second wife and the mother of Atreus. Faye gives him the Guardian Shield; the Leviathan Axe, forged by the Huldra brothers, was originally hers. Only after her death does Kratos learn she was a giant.",
    },
    why: {
      ru: "Как и все великаны, Фэй обладала даром предвидения. В Ragnarök флешбэки показывают, как она готовила Кратоса к своей смерти.",
      en: "Like all giants, Faye had the gift of prophecy. Flashbacks in Ragnarök show her preparing Kratos for her death.",
    },
    who: ["kratos", "faye", "atreus", "brok", "sindri"],
    consequences: {
      ru: "Рождается Атрей — наполовину великан, на четверть бог, на четверть смертный. Фэй называла его Локи.",
      en: "Atreus is born: half giant, one quarter god, one quarter mortal. Faye called him Loki.",
    },
  },

  // ───────────────────────── NORSE ERA ─────────────────────────
  {
    id: "faye-death",
    era: "norse",
    game: "gow2018",
    order: 24,
    title: { ru: "Погребальный костёр", en: "The Funeral Pyre" },
    what: {
      ru: "Фэй умирает от неизвестной причины. Кратос сжигает её тело на костре у дома. Её последняя воля — развеять прах с высочайшей вершины девяти миров.",
      en: "Faye dies of an unknown cause. Kratos burns her body on a pyre by their home. Her last wish: scatter her ashes from the highest peak in all the realms.",
    },
    why: {
      ru: "Фэй знала, что умрёт, и заранее направила мужа и сына в путь, который предвидела.",
      en: "Faye knew she would die and set her husband and son on a journey she had already foreseen.",
    },
    who: ["kratos", "atreus", "faye"],
    consequences: {
      ru: "Отец и сын, почти чужие друг другу, вынуждены отправиться в путь вместе.",
      en: "Father and son, almost strangers to each other, must set out together.",
    },
  },
  {
    id: "stranger",
    era: "norse",
    game: "gow2018",
    order: 25,
    title: { ru: "Незнакомец", en: "The Stranger" },
    what: {
      ru: "К дому приходит незнакомец с силой бога. Он не чувствует боли, и их бой сотрясает лес. Кратос сворачивает ему шею и считает мёртвым. Это Бальдр, сын Одина.",
      en: "A stranger with the power of a god comes to the house. He feels no pain, and their fight shakes the forest. Kratos breaks his neck and believes him dead. It is Baldur, son of Odin.",
    },
    why: {
      ru: "Один послал Бальдра найти Фэй, не зная, что она уже мертва.",
      en: "Odin sent Baldur to find Faye, not knowing she was already dead.",
    },
    who: ["kratos", "baldur", "odin"],
    consequences: {
      ru: "Бальдр выжил благодаря заклятию матери и продолжит преследование. Кратос и Атрей уходят из дома.",
      en: "Baldur survived thanks to his mother's spell and will keep hunting them. Kratos and Atreus leave home.",
    },
  },
  {
    id: "witch-and-serpent",
    era: "norse",
    game: "gow2018",
    order: 26,
    title: { ru: "Ведьма и Змей", en: "The Witch and the Serpent" },
    what: {
      ru: "В лесу Атрей случайно ранит вепря Хильдисвини. Его хозяйка, добрая Лесная ведьма, помогает исцелить зверя и узнаёт в Кратосе бога. По пути путники встречают гномов-кузнецов Брока и Синдри и Мирового Змея Ёрмунганда, проснувшегося в Озере Девяти.",
      en: "In the woods Atreus accidentally wounds the boar Hildisvíni. Its keeper, the kind Witch of the Woods, helps heal the animal and recognizes Kratos as a god. Along the way the travellers meet the dwarf smiths Brok and Sindri and the World Serpent Jörmungandr, risen in the Lake of Nine.",
    },
    why: {
      ru: "Ведьма — изгнанная Одином Фрейя — скрывает своё имя. Ёрмунганд ненавидит асов и помогает героям.",
      en: "The witch, Freya, exiled by Odin, hides her name. Jörmungandr hates the Aesir and helps the heroes.",
    },
    who: ["atreus", "kratos", "freya", "brok", "sindri", "jormungandr", "hildisvini"],
    consequences: {
      ru: "Путь к горе преграждает чёрный туман, и Ведьма отправляет героев в Альвхейм за светом.",
      en: "Black mist blocks the way to the Mountain, and the Witch sends the heroes to Alfheim for its light.",
    },
  },
  {
    id: "alfheim",
    era: "norse",
    game: "gow2018",
    order: 27,
    title: { ru: "Свет Альвхейма", en: "The Light of Alfheim" },
    what: {
      ru: "Через храм Тюра Кратос и Атрей попадают в Альвхейм, где светлые и тёмные альвы воюют за Свет. Герои добывают его, побеждают тёмных альвов и возвращаются, чтобы рассеять чёрный туман.",
      en: "Through Týr's Temple Kratos and Atreus reach Alfheim, where light and dark elves war over the Light. The heroes claim it, defeat the dark elves and return to dispel the black mist.",
    },
    why: {
      ru: "Только магический свет Альвхейма мог развеять туман на пути к вершине.",
      en: "Only Alfheim's magical light could dispel the mist on the path to the peak.",
    },
    who: ["kratos", "atreus", "svartaljofurr"],
    consequences: {
      ru: "Дорога к высочайшей вершине Мидгарда открыта.",
      en: "The road to Midgard's highest peak is open.",
    },
  },
  {
    id: "mimir",
    era: "norse",
    game: "gow2018",
    order: 28,
    title: { ru: "Голова Мимира", en: "The Head of Mímir" },
    what: {
      ru: "На вершине Горы герои подслушивают Бальдра и его племянников Моди и Магни, а затем находят Мимира, заточённого Одином в дереве. Мимир сообщает, что высочайшая вершина — в Йотунхейме, и просит Кратоса отрубить ему голову, чтобы Ведьма её оживила. Так он открывает, что Ведьма — богиня Фрейя.",
      en: "At the top of the Mountain the heroes overhear Baldur and his nephews Modi and Magni, then find Mímir, trapped in a tree by Odin. Mímir tells them the highest peak is in Jötunheim and asks Kratos to cut off his head so the Witch can revive it. In doing so he reveals the Witch is the goddess Freya.",
    },
    why: {
      ru: "Путь в Йотунхейм закрыт, и только Мимир знал обходную дорогу.",
      en: "The way to Jötunheim was sealed, and only Mímir knew another route.",
    },
    who: ["mimir", "kratos", "atreus", "freya", "baldur", "magni-modi", "odin"],
    consequences: {
      ru: "Мимир становится постоянным спутником и рассказчиком. Кратос, ненавидящий богов, перестаёт доверять Фрейе.",
      en: "Mímir becomes their constant companion and storyteller. Kratos, who hates gods, stops trusting Freya.",
    },
  },
  {
    id: "magni-modi",
    era: "norse",
    game: "gow2018",
    order: 29,
    title: { ru: "Сыновья Тора", en: "The Sons of Thor" },
    what: {
      ru: "Магни и Моди нападают на Кратоса и Атрея. Кратос убивает Магни, Моди бежит, а позже снова устраивает засаду. Кратос отбивается, но Атрей падает без сил: его поразила болезнь.",
      en: "Magni and Modi attack Kratos and Atreus. Kratos kills Magni; Modi flees and later ambushes them again. Kratos fights him off, but Atreus collapses, struck by illness.",
    },
    why: {
      ru: "Атрей болен из-за противоречия: он бог, который считает себя смертным.",
      en: "Atreus is sick because of a contradiction: he is a god who believes himself mortal.",
    },
    who: ["magni-modi", "kratos", "atreus"],
    consequences: {
      ru: "Кратос понимает, что больше не может скрывать от сына правду.",
      en: "Kratos realizes he can no longer hide the truth from his son.",
    },
  },
  {
    id: "blades-return",
    era: "norse",
    game: "gow2018",
    order: 30,
    title: { ru: "Возвращение Клинков Хаоса", en: "The Blades Return" },
    what: {
      ru: "Фрейя говорит, что для исцеления нужно сердце тролля из Хельхейма, но ледяной Топор Левиафана там бесполезен. Кратос возвращается домой и достаёт из-под пола Клинки Хаоса. Ему является призрак Афины и напоминает о прошлом, но Кратос отказывается снова стать тем, кем был. В Хельхейме ему является видение Зевса.",
      en: "Freya says the cure needs the heart of a troll in Helheim, but the frost-bound Leviathan Axe is useless there. Kratos returns home and takes the Blades of Chaos from beneath the floor. Athena's ghost appears and taunts him with his past, but Kratos refuses to become what he once was. In Helheim, a vision of Zeus appears to him.",
    },
    why: {
      ru: "Ради сына Кратос снова берёт в руки оружие своего прошлого.",
      en: "For his son, Kratos picks up the weapons of his past again.",
    },
    who: ["kratos", "athena", "zeus", "freya", "bridge-keeper"],
    consequences: {
      ru: "Фрейя исцеляет Атрея, и Кратос открывает ему: они оба — боги.",
      en: "Freya heals Atreus, and Kratos tells him: they are both gods.",
    },
  },
  {
    id: "modi-death",
    era: "norse",
    game: "gow2018",
    order: 31,
    title: { ru: "Высокомерие бога", en: "A God's Arrogance" },
    what: {
      ru: "Узнав о своей природе, Атрей становится заносчивым. Против воли отца он убивает раненого Моди, которого Тор избил за то, что тот не отомстил за брата.",
      en: "Learning his nature, Atreus grows arrogant. Against his father's orders he kills the wounded Modi, whom Thor had beaten for failing to avenge his brother.",
    },
    why: {
      ru: "Божественность кружит голову юноше, которому никто не объяснил, что сила требует дисциплины.",
      en: "Godhood goes to the head of a boy whom no one has taught that power demands discipline.",
    },
    who: ["atreus", "magni-modi", "kratos", "thor"],
    consequences: {
      ru: "Смерть обоих сыновей Тора сделает его семью врагами Кратоса и Атрея в Ragnarök.",
      en: "The deaths of both of Thor's sons will make his family enemies of Kratos and Atreus in Ragnarök.",
    },
  },
  {
    id: "baldur-ambush",
    era: "norse",
    game: "gow2018",
    order: 32,
    title: { ru: "Засада на вершине", en: "Ambush at the Summit" },
    what: {
      ru: "На вершине Мидгарда Бальдр нападает снова. Портал в Йотунхейм уничтожен, бой обрушивается в храм Тюра, и все падают в Хельхейм. Там Атрей мирится с отцом, а герои узнают, что Фрейя — мать Бальдра и наложила на него заклятие неуязвимости.",
      en: "At Midgard's summit Baldur attacks again. The portal to Jötunheim is destroyed, the fight crashes into Týr's Temple, and everyone falls into Helheim. There Atreus makes peace with his father, and the heroes learn that Freya is Baldur's mother and cast the spell of invulnerability on him.",
    },
    why: {
      ru: "Фрейя хотела уберечь сына от пророчества о его смерти — ценой того, что он перестал что-либо чувствовать.",
      en: "Freya wanted to save her son from a prophecy of his death, at the cost of his ability to feel anything.",
    },
    who: ["baldur", "kratos", "atreus", "freya", "mimir"],
    consequences: {
      ru: "Мимир находит иной путь в Йотунхейм, но для этого нужен его потерянный глаз, проглоченный Ёрмунгандом вместе со статуей Тора.",
      en: "Mímir finds another way to Jötunheim, but it needs his missing eye, swallowed by Jörmungandr along with a statue of Thor.",
    },
  },
  {
    id: "baldur-death",
    era: "norse",
    game: "gow2018",
    order: 33,
    title: { ru: "Смерть Бальдра", en: "The Death of Baldur" },
    what: {
      ru: "Бальдр нападает в последний раз; Фрейя вмешивается, защищая сына. Наконечник стрелы Атрея из омелы ломает её заклятие. Побеждённому Бальдру предлагают уйти, но он пытается задушить мать — и Кратос сворачивает ему шею.",
      en: "Baldur attacks one last time; Freya intervenes to protect her son. Atreus's mistletoe arrowhead breaks her spell. The defeated Baldur is offered a chance to leave, but he tries to strangle his mother, and Kratos breaks his neck.",
    },
    why: {
      ru: "Кратос не дал повториться тому, что сам совершил: сыну — убить родителя.",
      en: "Kratos refused to let his own story repeat: a son killing his parent.",
    },
    who: ["baldur", "kratos", "atreus", "freya", "jormungandr"],
    consequences: {
      ru: "Фрейя клянётся отомстить. Кратос наконец рассказывает Атрею о своём прошлом и о том, что убил собственного отца. Смерть Бальдра запускает Фимбулвинтер почти на век раньше срока.",
      en: "Freya swears revenge. Kratos finally tells Atreus about his past and that he killed his own father. Baldur's death starts Fimbulwinter nearly a century early.",
    },
  },
  {
    id: "jotunheim",
    era: "norse",
    game: "gow2018",
    order: 34,
    title: { ru: "Высочайшая вершина", en: "The Highest Peak" },
    what: {
      ru: "В Йотунхейме фрески великанов изображают весь путь героев. Фэй была великаншей, а Атрея великаны звали Локи. Одна фреска будто показывает Кратоса, умирающего на руках сына; Кратос не говорит о ней. Отец и сын развеивают прах Фэй.",
      en: "In Jötunheim the giants' murals depict the heroes' entire journey. Faye was a giant, and the giants called Atreus Loki. One mural seems to show Kratos dying in his son's arms; Kratos keeps silent about it. Father and son scatter Faye's ashes.",
    },
    why: {
      ru: "Фэй предвидела всё путешествие и оставила на пути подсказки.",
      en: "Faye had foreseen the whole journey and left clues along the way.",
    },
    who: ["kratos", "atreus", "faye"],
    consequences: {
      ru: "Кратос рассказывает, что назвал сына в честь доброго спартанского товарища. Ночью Атрею снится Тор, пришедший к их дому в конце Фимбулвинтера.",
      en: "Kratos reveals that he named his son after a compassionate Spartan comrade. That night Atreus dreams of Thor arriving at their home at the end of Fimbulwinter.",
    },
  },
  {
    id: "fimbulwinter",
    era: "norse",
    game: "ragnarok",
    order: 35,
    title: { ru: "Фимбулвинтер", en: "Fimbulwinter" },
    what: {
      ru: "Три года зимы. Кратос учит сына, а Атрей тайно ищет бога Тюра. После нападения Фрейи они находят дома умирающего волка Фенрира, и горе превращает Атрея в медведя. Приходят Тор и Один: Один предлагает мир, если Атрей прекратит поиски. Кратос отказывается и сходится с Тором вничью.",
      en: "Three years of winter. Kratos trains his son while Atreus secretly searches for the god Týr. After an attack by Freya, they find their wolf Fenrir dying at home, and grief turns Atreus into a bear. Thor and Odin arrive: Odin offers peace if Atreus stops searching. Kratos refuses and fights Thor to a standstill.",
    },
    why: {
      ru: "Один боится Рагнарёка и хочет держать Атрея, будущего Локи, при себе.",
      en: "Odin fears Ragnarök and wants Atreus, the future Loki, close to him.",
    },
    who: ["kratos", "atreus", "freya", "thor", "odin", "fenrir"],
    consequences: {
      ru: "Герои укрываются в доме Синдри на ветви Иггдрасиля.",
      en: "The heroes take refuge in Sindri's house on a branch of Yggdrasil.",
    },
  },
  {
    id: "tyr-rescue",
    era: "norse",
    game: "ragnarok",
    order: 36,
    title: { ru: "Тюр и пророчество", en: "Týr and the Prophecy" },
    what: {
      ru: "В Свартальвхейме герои освобождают миролюбивого «Тюра». В Альвхейме они узнают, что Рагнарёк обречёт лишь Асгард, а остальные миры уцелеют под защитой нового защитника — намёк на Атрея-Локи.",
      en: "In Svartalfheim the heroes free a peaceful 'Týr'. In Alfheim they learn that Ragnarök dooms only Asgard, while the other realms endure under a new champion, hinted to be Atreus as Loki.",
    },
    why: {
      ru: "Атрей надеялся, что Тюр поможет предотвратить Рагнарёк.",
      en: "Atreus hoped Týr could help prevent Ragnarök.",
    },
    who: ["kratos", "atreus", "mimir", "tyr", "odin"],
    consequences: {
      ru: "Отец и сын спорят о предназначении. Позже выяснится: этот «Тюр» — переодетый Один.",
      en: "Father and son argue over destiny. Later it turns out this 'Týr' is Odin in disguise.",
    },
  },
  {
    id: "angrboda",
    era: "norse",
    game: "ragnarok",
    order: 37,
    title: { ru: "Железный лес", en: "The Ironwood" },
    what: {
      ru: "Атрея переносит в Йотунхейм, в Железный лес, где он знакомится с великаншей Ангрбодой. Она показывает фреску, предсказывающую гибель Кратоса и служение Атрея Одину, и доверяет ему камни с душами великанов. Одну душу Атрей помещает в тело змеи.",
      en: "Atreus is transported to Jötunheim, to the Ironwood, where he meets the giant Angrboda. She shows him a mural foretelling Kratos's death and Atreus serving Odin, and entrusts him with stones holding giants' souls. Atreus places one soul into a snake's body.",
    },
    why: {
      ru: "Последние великаны прячутся от асов и ищут способ сохранить свой народ.",
      en: "The last giants hide from the Aesir and seek a way to preserve their people.",
    },
    who: ["atreus", "angrboda", "jormungandr"],
    consequences: {
      ru: "Эта змея вырастет в Ёрмунганда — того самого Змея, который позже будет отброшен в прошлое.",
      en: "That snake will grow into Jörmungandr, the same Serpent that is later knocked back in time.",
    },
  },
  {
    id: "freya-pact",
    era: "norse",
    game: "ragnarok",
    order: 38,
    title: { ru: "Прощение Фрейи", en: "Freya's Forgiveness" },
    what: {
      ru: "Фрейя снова нападает, но отступает: она пощадит Кратоса, если тот снимет проклятие, приковавшее её к Мидгарду. В Ванахейме Кратос рассказывает ей о гибели своей греческой семьи и пустоте мести. Проклятие снято, и бывшие враги примиряются.",
      en: "Freya attacks again but relents: she will spare Kratos if he breaks the curse binding her to Midgard. In Vanaheim Kratos tells her about the death of his Greek family and the emptiness of revenge. The curse is broken and the former enemies make peace.",
    },
    why: {
      ru: "Оба потеряли детей. Кратос впервые выбирает откровенность вместо молчания.",
      en: "Both have lost children. For the first time Kratos chooses openness over silence.",
    },
    who: ["kratos", "freya", "freyr", "mimir"],
    consequences: {
      ru: "Фрейя воссоединяется с братом Фрейром и становится ключевой союзницей против Одина.",
      en: "Freya reunites with her brother Freyr and becomes a key ally against Odin.",
    },
  },
  {
    id: "atreus-asgard",
    era: "norse",
    game: "ragnarok",
    order: 39,
    title: { ru: "Атрей в Асгарде", en: "Atreus in Asgard" },
    what: {
      ru: "После ссоры с отцом Атрей уходит в Асгард. Вместе с Тором и Труд он собирает для Одина древнюю маску, будто бы дающую безграничное знание. Он видит, как Один пренебрегает собственной семьёй.",
      en: "After a fight with his father Atreus goes to Asgard. With Thor and Thrúd he assembles an ancient mask for Odin that supposedly grants limitless knowledge. He sees how Odin neglects his own family.",
    },
    why: {
      ru: "Атрей надеялся предотвратить гибель отца, предсказанную фреской.",
      en: "Atreus hoped to prevent his father's death foretold by the mural.",
    },
    who: ["atreus", "odin", "thor", "thrud", "sif"],
    consequences: {
      ru: "Атрей собирает маску и бежит с ней — и в конце концов разбивает её в битве с Одином.",
      en: "Atreus completes the mask and escapes with it, and in the end shatters it in the battle with Odin.",
    },
  },
  {
    id: "draupnir",
    era: "norse",
    game: "ragnarok",
    order: 40,
    title: { ru: "Норны и Копьё Драупнира", en: "The Norns and the Draupnir Spear" },
    what: {
      ru: "Норны открывают Кратосу, Фрейе и Мимиру, что Хеймдалль убьёт Атрея. Кратос и Брок отправляются в Свартальвхейм и перековывают кольцо Драупнир в копьё, способное обойти предвидение Хеймдалля. Брок узнаёт, что однажды умер и был воскрешён Синдри без части души.",
      en: "The Norns tell Kratos, Freya and Mímir that Heimdall will kill Atreus. Kratos and Brok travel to Svartalfheim and forge the Draupnir ring into a spear that can get past Heimdall's foresight. Brok learns he once died and was revived by Sindri without part of his soul.",
    },
    why: {
      ru: "Чтобы спасти сына, Кратосу нужно оружие, которое Хеймдалль не сможет предвидеть.",
      en: "To save his son, Kratos needs a weapon Heimdall cannot foresee.",
    },
    who: ["kratos", "brok", "sindri", "heimdall", "freya", "mimir", "norns", "odin"],
    consequences: {
      ru: "Перед уходом Один насмехается над Кратосом: ему никто никогда не поклонялся.",
      en: "Before they leave, Odin mocks Kratos: no one has ever worshipped him.",
    },
  },
  {
    id: "garm",
    era: "norse",
    game: "ragnarok",
    order: 41,
    title: { ru: "Гарм и Фенрир", en: "Garm and Fenrir" },
    what: {
      ru: "В Хельхейме Атрей выпускает бездушного волка-великана Гарма, который рвёт границы между мирами. Воссоединившись, отец и сын переносят душу Фенрира в тело Гарма.",
      en: "In Helheim Atreus unleashes Garm, a soulless giant wolf that tears holes between the realms. Reunited, father and son transfer Fenrir's soul into Garm's body.",
    },
    why: {
      ru: "Атрей действовал по наущению Одина; исправить ошибку можно было, только вернув волку душу.",
      en: "Atreus acted under Odin's influence; the only fix was to give the wolf a soul.",
    },
    who: ["atreus", "kratos", "garm", "fenrir", "heimdall", "thrud"],
    consequences: {
      ru: "Фенрир возвращается к жизни, а отец и сын примиряются.",
      en: "Fenrir returns to life, and father and son reconcile.",
    },
  },
  {
    id: "heimdall",
    era: "norse",
    game: "ragnarok",
    order: 42,
    title: { ru: "Смерть Хеймдалля", en: "The Death of Heimdall" },
    what: {
      ru: "В Ванахейме Хеймдалль угрожает Атрею. Кратос с Копьём Драупнира побеждает бога, забивает и душит его, а затем забирает Гьяллархорн.",
      en: "In Vanaheim Heimdall threatens Atreus. With the Draupnir Spear Kratos defeats the god, beats and strangles him, then takes Gjallarhorn.",
    },
    why: {
      ru: "Норны предсказали, что Хеймдалль убьёт Атрея.",
      en: "The Norns had foretold that Heimdall would kill Atreus.",
    },
    who: ["kratos", "heimdall", "atreus", "freyr"],
    consequences: {
      ru: "Гьяллархорн — рог, возвещающий Рагнарёк. Предсказание начинает сбываться.",
      en: "Gjallarhorn is the horn that heralds Ragnarök. The prophecy begins to unfold.",
    },
  },
  {
    id: "brok-death",
    era: "norse",
    game: "ragnarok",
    order: 43,
    title: { ru: "Смерть Брока", en: "The Death of Brok" },
    what: {
      ru: "Атрей приносит маску. «Тюр» просит её, но Брок замечает, что тот называет мальчика Локи, как асы. Тогда «Тюр» смертельно ранит Брока и оказывается переодетым Одином.",
      en: "Atreus brings back the mask. 'Týr' asks for it, but Brok notices he calls the boy Loki, as the Aesir do. 'Týr' then fatally stabs Brok and is revealed as Odin in disguise.",
    },
    why: {
      ru: "Один всё время шпионил за героями.",
      en: "Odin had been spying on the heroes all along.",
    },
    who: ["brok", "odin", "sindri", "atreus", "kratos"],
    consequences: {
      ru: "Синдри винит Атрея и уходит. Герои решают не предотвращать Рагнарёк, а довести его до конца.",
      en: "Sindri blames Atreus and leaves. The heroes decide not to prevent Ragnarök but to see it through.",
    },
  },
  {
    id: "surtr",
    era: "norse",
    game: "ragnarok",
    order: 44,
    title: { ru: "Пламя Сурта", en: "Surtr's Flame" },
    what: {
      ru: "В Муспельхейме Кратос и Атрей помогают огненному великану Сурту принять первозданную форму, которой суждено уничтожить Асгард. Валькирии Христ и Мист пытаются им помешать.",
      en: "In Muspelheim Kratos and Atreus help the fire giant Surtr take on the primordial form destined to destroy Asgard. The Valkyries Hrist and Mist try to stop them.",
    },
    why: {
      ru: "Без Сурта Рагнарёк не может свершиться.",
      en: "Without Surtr, Ragnarök cannot happen.",
    },
    who: ["kratos", "atreus", "surtr", "hrist-mist"],
    consequences: {
      ru: "Всё готово к последней битве.",
      en: "Everything is ready for the final battle.",
    },
  },
  {
    id: "ragnarok",
    era: "norse",
    game: "ragnarok",
    order: 45,
    title: { ru: "Рагнарёк", en: "Ragnarök" },
    what: {
      ru: "Кратос трубит в Гьяллархорн и ведёт объединённые миры на Асгард. Ангрбода приводит Фенрира и выросшего Ёрмунганда; Синдри разрушает стену. Труд и Сиф покидают Одина, увидев, что тот прикрывается беженцами. Тор отбрасывает Змея в прошлое, бьётся с Кратосом и отступает ради детей — и Один убивает сына. Кратос, Атрей и Фрейя побеждают Одина; Атрей разбивает маску и заключает душу Одина в камень, который Синдри раскалывает.",
      en: "Kratos sounds Gjallarhorn and leads the united realms against Asgard. Angrboda brings Fenrir and the grown Jörmungandr; Sindri breaks the wall. Thrúd and Sif abandon Odin when they see him using refugees as shields. Thor knocks the Serpent back in time, fights Kratos and stands down for his children, and Odin kills his son. Kratos, Atreus and Freya defeat Odin; Atreus shatters the mask and traps Odin's soul in a stone, which Sindri smashes.",
    },
    why: {
      ru: "Только гибель Асгарда могла освободить миры от тирании Одина.",
      en: "Only the fall of Asgard could free the realms from Odin's tyranny.",
    },
    who: ["kratos", "atreus", "freya", "odin", "thor", "thrud", "sif", "sindri", "angrboda", "jormungandr", "fenrir", "freyr", "surtr", "mimir"],
    consequences: {
      ru: "Фрейр жертвует собой, давая остальным уйти, пока Сурт сжигает Асгард. Предсказанная смерть Кратоса не наступает.",
      en: "Freyr sacrifices himself so the others can escape as Surtr burns Asgard. Kratos's foretold death never comes.",
    },
  },
  {
    id: "aftermath",
    era: "norse",
    game: "ragnarok",
    order: 46,
    title: { ru: "После бури", en: "The Aftermath" },
    what: {
      ru: "Ангрбода показывает фреску, которую Фэй когда-то разрушила, оставляя им свободу выбора. Атрей уходит искать уцелевших великанов. Кратос находит фреску, где он изображён почитаемым богом надежды, мира и справедливости. Он, Фрейя и Мимир восстанавливают миры; Фрейя побеждает Гну и возвращает титул королевы валькирий; Труд берёт Мьёльнир; настоящего Тюра находят в Нифльхейме.",
      en: "Angrboda shows a mural Faye had once destroyed, leaving them free to choose. Atreus leaves to find the surviving giants. Kratos finds a mural depicting him as a revered god of hope, peace and justice. He, Freya and Mímir restore the realms; Freya defeats Gná and reclaims the title of Valkyrie Queen; Thrúd takes up Mjölnir; the real Týr is found in Niflheim.",
    },
    why: {
      ru: "Судьба не предрешена: это главный вывод Ragnarök.",
      en: "Fate is not fixed: that is the central lesson of Ragnarök.",
    },
    who: ["kratos", "atreus", "angrboda", "freya", "mimir", "thrud", "tyr", "gna", "sindri", "brok"],
    consequences: {
      ru: "В секретной концовке Кратос, Фрейя, Мимир и скорбящий Синдри провожают Брока в Свартальвхейме.",
      en: "In the secret ending Kratos, Freya, Mímir and a grieving Sindri attend Brok's funeral in Svartalfheim.",
    },
  },
  {
    id: "valhalla",
    era: "norse",
    game: "valhalla",
    order: 47,
    title: { ru: "Вальхалла", en: "Valhalla" },
    what: {
      ru: "Кратос получает анонимное приглашение в Вальхаллу. Фрейя, ставшая Королевой Миров, зовёт его в свой совет новым богом войны, но он отказывается. Отправителем оказывается Тюр. Кратос проходит испытания, встречая призраки Моди и Магни и иллюзорную голову Гелиоса, и наконец сталкивается с видением самого себя в юности.",
      en: "Kratos receives an anonymous invitation to Valhalla. Freya, now Queen of the Realms, asks him to join her council as the new God of War, but he refuses. The sender turns out to be Týr. Kratos goes through trials, facing the shades of Modi and Magni and the illusory head of Helios, and finally confronts a vision of his younger self.",
    },
    why: {
      ru: "Кратос не мог принять титул, пока не примирился с тем, кем был в Греции.",
      en: "Kratos could not accept the title until he made peace with who he had been in Greece.",
    },
    who: ["kratos", "tyr", "freya", "mimir", "sigrun", "helios", "magni-modi"],
    consequences: {
      ru: "Кратос понимает: даже его жестокое прошлое «я» однажды пожертвовало собой ради надежды. Он принимает место бога войны в совете Фрейи — бога надежды. Сигрун уходит странствовать, обещая вернуться к Мимиру.",
      en: "Kratos understands that even his cruel former self once sacrificed himself for hope. He accepts the seat of God of War on Freya's council, a god of hope. Sigrun leaves to wander, promising to return to Mímir.",
    },
  },
];

export const eventById: Record<string, HistoryEvent> = Object.fromEntries(events.map((e) => [e.id, e]));

export const chapters: HistoryChapter[] = [
  {
    id: "born-in-sparta",
    era: "greek",
    title: { ru: "Рождённый в Спарте", en: "Born in Sparta" },
    subtitle: { ru: "Детство, брат и шрам", en: "Childhood, a brother and a scar" },
    games: ["sons", "ghost", "gow2005"],
    intro: {
      ru: "Всё начинается с двух мальчиков в спартанской агогэ, пророчества и бога, пришедшего за одним из них.",
      en: "It begins with two boys in the Spartan agoge, a prophecy and a god who came for one of them.",
    },
    events: ["spartan-youth", "deimos-taken", "spartan-captain"],
  },
  {
    id: "servant-of-ares",
    era: "greek",
    title: { ru: "Слуга Ареса", en: "Servant of Ares" },
    subtitle: { ru: "Сделка, клинки и пепел", en: "A bargain, the blades and the ashes" },
    games: ["gow2005"],
    intro: {
      ru: "Ради победы Кратос продаёт свою жизнь богу войны — и платит за неё самым дорогим.",
      en: "For the sake of victory Kratos sells his life to the god of war, and pays for it with everything he loves.",
    },
    events: ["pact-ares", "family-death"],
  },
  {
    id: "oath-breaker",
    era: "greek",
    title: { ru: "Клятвопреступник", en: "The Oath Breaker" },
    subtitle: { ru: "Фурии и цена свободы", en: "The Furies and the price of freedom" },
    games: ["ascension"],
    intro: {
      ru: "Разорвать клятву богу — значит навлечь на себя Фурий. Свобода стоит Кратосу жизни единственного союзника.",
      en: "To break an oath to a god is to summon the Furies. Freedom costs Kratos the life of his only ally.",
    },
    events: ["furies"],
  },
  {
    id: "ten-years",
    era: "greek",
    title: { ru: "Десять лет службы", en: "Ten Years of Service" },
    subtitle: { ru: "От падения солнца до смерти Ареса", en: "From the fallen sun to the death of Ares" },
    games: ["chains", "gow2005"],
    intro: {
      ru: "Десять лет Кратос выполняет поручения Олимпа в надежде избавиться от кошмаров.",
      en: "For ten years Kratos carries out Olympus's tasks in the hope of being freed from his nightmares.",
    },
    events: ["chains", "hydra", "pandora-box", "kill-ares"],
  },
  {
    id: "god-of-war",
    era: "greek",
    title: { ru: "Бог войны", en: "The God of War" },
    subtitle: { ru: "Мать, брат и бог смерти", en: "A mother, a brother and the god of death" },
    games: ["ghost", "betrayal"],
    intro: {
      ru: "Трон бога войны не приносит покоя. Кратос ищет то, что у него отняли ещё в детстве.",
      en: "The throne of the God of War brings no peace. Kratos searches for what was taken from him in childhood.",
    },
    events: ["ghost-of-sparta", "betrayal"],
  },
  {
    id: "betrayed",
    era: "greek",
    title: { ru: "Преданный Олимпом", en: "Betrayed by Olympus" },
    subtitle: { ru: "Родос, Сёстры Судьбы и правда об отце", en: "Rhodes, the Sisters of Fate and the truth about his father" },
    games: ["gow2"],
    intro: {
      ru: "Зевс боится сына, которого не признаёт. Его страх превращает Кратоса в погибель Олимпа.",
      en: "Zeus fears the son he will not acknowledge. His fear turns Kratos into the doom of Olympus.",
    },
    events: ["rhodes", "sisters-of-fate", "athena-sacrifice"],
  },
  {
    id: "fall-of-olympus",
    era: "greek",
    title: { ru: "Падение Олимпа", en: "The Fall of Olympus" },
    subtitle: { ru: "Месть, которая уничтожила мир", en: "A revenge that destroyed the world" },
    games: ["gow3"],
    intro: {
      ru: "Финал греческой эпохи: Кратос убивает богов одного за другим, и с каждым из них умирает часть мира.",
      en: "The end of the Greek era: Kratos kills the gods one by one, and with each of them a part of the world dies.",
    },
    events: ["olympus-assault", "underworld", "olympus-falls", "cronos-hephaestus-hera", "zeus-death", "hope"],
  },
  {
    id: "between-worlds",
    era: "transition",
    title: { ru: "Между мирами", en: "Between Worlds" },
    subtitle: { ru: "Молчание игр и новая семья", en: "The games' silence and a new family" },
    games: ["gow2018"],
    intro: {
      ru: "Между God of War III и God of War (2018) — пропасть лет, о которой игры почти ничего не говорят. Здесь мы честно отделяем известное от неизвестного.",
      en: "Between God of War III and God of War (2018) lies a gulf of years the games say almost nothing about. Here we keep what is known apart from what is not.",
    },
    events: ["departure", "faye"],
  },
  {
    id: "ashes",
    era: "norse",
    title: { ru: "Прах", en: "Ashes" },
    subtitle: { ru: "Последняя воля Фэй", en: "Faye's last wish" },
    games: ["gow2018"],
    intro: {
      ru: "Смерть Фэй отправляет Кратоса и Атрея в путь, который она сама предвидела.",
      en: "Faye's death sends Kratos and Atreus on a journey she had foreseen.",
    },
    events: ["faye-death", "stranger", "witch-and-serpent", "alfheim", "mimir"],
  },
  {
    id: "son-of-a-god",
    era: "norse",
    title: { ru: "Сын бога", en: "The Son of a God" },
    subtitle: { ru: "Болезнь, клинки и правда", en: "Sickness, blades and truth" },
    games: ["gow2018"],
    intro: {
      ru: "Чтобы спасти сына, Кратосу приходится вернуть себе прошлое, от которого он бежал.",
      en: "To save his son, Kratos must take back the past he ran from.",
    },
    events: ["magni-modi", "blades-return", "modi-death", "baldur-ambush"],
  },
  {
    id: "highest-peak",
    era: "norse",
    title: { ru: "Высочайшая вершина", en: "The Highest Peak" },
    subtitle: { ru: "Бальдр, Йотунхейм и имя Локи", en: "Baldur, Jötunheim and the name Loki" },
    games: ["gow2018"],
    intro: {
      ru: "Кратос разрывает цикл, в котором сыновья убивают родителей, — и узнаёт, кем была Фэй.",
      en: "Kratos breaks the cycle of sons killing parents, and learns who Faye really was.",
    },
    events: ["baldur-death", "jotunheim"],
  },
  {
    id: "fimbulwinter-chapter",
    era: "norse",
    title: { ru: "Фимбулвинтер", en: "Fimbulwinter" },
    subtitle: { ru: "Три года зимы и новые союзы", en: "Three years of winter and new alliances" },
    games: ["ragnarok"],
    intro: {
      ru: "Зима, начавшаяся со смертью Бальдра, подходит к концу, и за ней идёт Рагнарёк.",
      en: "The winter that began with Baldur's death is ending, and Ragnarök follows.",
    },
    events: ["fimbulwinter", "tyr-rescue", "angrboda", "freya-pact"],
  },
  {
    id: "fate-and-choice",
    era: "norse",
    title: { ru: "Судьба и выбор", en: "Fate and Choice" },
    subtitle: { ru: "Маска, копьё и предательство", en: "A mask, a spear and a betrayal" },
    games: ["ragnarok"],
    intro: {
      ru: "Пророчества тянут героев в разные стороны, а Один играет со всеми.",
      en: "Prophecies pull the heroes in different directions while Odin plays everyone.",
    },
    events: ["atreus-asgard", "draupnir", "garm", "heimdall", "brok-death"],
  },
  {
    id: "ragnarok-chapter",
    era: "norse",
    title: { ru: "Рагнарёк", en: "Ragnarök" },
    subtitle: { ru: "Конец Асгарда, а не мира", en: "The end of Asgard, not the world" },
    games: ["ragnarok"],
    intro: {
      ru: "Пророчество о гибели богов сбывается, но не так, как его боялся Один.",
      en: "The twilight of the gods arrives, but not the way Odin feared.",
    },
    events: ["surtr", "ragnarok", "aftermath"],
  },
  {
    id: "transformation",
    era: "norse",
    title: { ru: "Преображение", en: "Transformation" },
    subtitle: { ru: "Бог надежды", en: "A god of hope" },
    games: ["valhalla"],
    intro: {
      ru: "От Призрака Спарты, убийцы богов, — к отцу, союзнику и богу надежды. Последняя глава — о том, как Кратос примиряется с самим собой.",
      en: "From the Ghost of Sparta, slayer of gods, to a father, an ally and a god of hope. The last chapter is about Kratos making peace with himself.",
    },
    events: ["valhalla"],
  },
];
