"""Writes the ru_ru and en_us language files. Every line of speech has as many variants as Speech.java declares."""
import json, pathlib

OUT = pathlib.Path(__file__).resolve().parent.parent / "common/src/main/resources/assets/naparnik/lang"
SAY = {  # key: (russian variants, english variants)
    "hello": (["Здорово! Я с тобой, куда идём?", "Привет, братан! Чем помочь?", "О, привет! Я готов к приключениям!"],
              ["Hey! I'm with you, where to?", "Hi, buddy! What do you need?", "Hello! Ready for adventure!"]),
    "follow": (["Иду за тобой!", "Погнали!", "Я рядом, прикрываю."], ["Right behind you!", "Let's go!", "I've got your back."]),
    "stay": (["Стою тут, охраняю.", "Хорошо, жду здесь."], ["Standing guard here.", "Okay, I'll wait here."]),
    "mine": (["Пошёл копать!", "Кирка в руках, начинаю.", "Сейчас нароем ресурсов!"],
             ["Off to dig!", "Pickaxe ready, starting.", "Let's get some resources!"]),
    "chop": (["Пошёл рубить деревья.", "Сейчас будут дрова!"], ["Going to cut some trees.", "Wood coming up!"]),
    "farm": (["Займусь урожаем.", "Присмотрю за грядками."], ["I'll take care of the crops.", "Watching over the field."]),
    "hunt": (["Пойду добуду мяса.", "Ужин за мной!"], ["I'll get us some meat.", "Dinner's on me!"]),
    "build": (["Начинаю строить: %s.", "Берусь за дело: %s. Блоки беру из своей сумки."],
              ["Starting to build: %s.", "On it: %s. Using blocks from my bag."]),
    "build_done": (["Готово! Принимай работу.", "Построил! Как тебе?"], ["Done! Have a look.", "Finished! What do you think?"]),
    "need_blocks": (["Мне не хватает блоков, нужно ещё примерно %s. Положи мне в сумку доски, камень или брёвна."],
                    ["I'm out of blocks and need about %s more. Put planks, stone or logs into my bag."]),
    "gather_wood": (["Блоки кончились (осталось поставить %s), схожу за деревом."], ["Out of blocks (%s left to place), going to get wood."]),
    "fine": (["Отлично, пока ты рядом!", "Нормально, братан, работаем!", "Хорошо! Только есть немного хочется."],
             ["Great, as long as you're around!", "All good, buddy!", "Fine! A bit hungry, though."]),
    "thanks": (["Обращайся!", "Для тебя — всегда!", "Мы же напарники!"], ["Any time!", "Always, for you!", "That's what partners do!"]),
    "diamond": (["АЛМАЗЫ! Глянь, что я нашёл!", "Есть! Самое ценное — у меня в сумке!", "Вот это удача, редкая руда!"],
                ["DIAMONDS! Look what I found!", "Yes! The good stuff is in my bag!", "What luck, rare ore!"]),
    "low_health": (["Мне плохо, дай еды!", "Меня сильно потрепали, нечем лечиться..."], ["I'm hurt, I need food!", "I'm badly hurt and have nothing to heal with..."]),
    "downed": (["Меня вырубили... Подними меня (правый клик)!", "Я упал! Помоги, нажми на меня правой кнопкой!"],
               ["I'm down... Help me up (right click)!", "I fell! Right click me to help!"]),
    "revived": (["Спасибо, я снова в строю!", "Живой! Продолжаем."], ["Thanks, I'm back!", "Alive! Let's go on."]),
    "full": (["Сумка полная!", "Больше не влезает, надо разгрузиться."], ["My bag is full!", "No more room, I need to unload."]),
    "creeper": (["Сзади крипер, осторожно!", "Крипер рядом! Отойди!"], ["Creeper behind you, watch out!", "Creeper nearby! Step back!"]),
    "called": (["Я тут!", "Уже бегу!", "Звал? Я здесь."], ["Here I am!", "Coming!", "You called? I'm here."]),
    "level_up": (["Я стал опытнее! Уровень %s.", "Новый уровень: %s. Здоровья и силы прибавилось!"],
                 ["I got better! Level %s.", "New level: %s. More health and strength!"]),
    "no_ammo": (["Патроны кончились! Положи мне в сумку ещё."], ["Out of ammo! Put some more into my bag."]),
    "tool_broken": (["Инструмент сломался!"], ["My tool broke!"]),
    "no_pickaxe": (["У меня нет подходящей кирки. Дай кирку или камень с палками."],
                   ["I don't have the right pickaxe. Give me one, or cobblestone and sticks."]),
    "lava": (["Тут лава! Обхожу стороной."], ["Lava here! Going around it."]),
    "mine_blocked": (["Дальше копать нельзя, со всех сторон преграды. Возвращаюсь."], ["I can't dig any further, everything is blocked. Coming back."]),
    "no_trees": (["Деревьев рядом больше нет."], ["No more trees around."]),
    "home_set": (["Запомнил: наша база здесь. Сюда буду носить ресурсы в сундуки."], ["Got it: our base is here. I'll bring resources to these chests."]),
    "no_home": (["Я не знаю, где база. Встань у сундуков и нажми «Дом здесь»."], ["I don't know where home is. Stand by your chests and press \"Home here\"."]),
    "deposited": (["Всё разложил по сундукам."], ["Everything is in the chests."]),
    "chests_full": (["Складывать нечего или сундуки полные."], ["Nothing to store, or the chests are full."]),
    "take_it": (["Держи!"], ["Here you go!"]),
    "nothing": (["Такого у меня нет."], ["I don't have that."]),
    "restock": (["Держи ещё блоки!"], ["Here, more blocks!"]),
    "status": (["Сейчас: %1$s. Здоровье %2$s/%3$s, уровень %4$s, место: %5$s."], ["Now: %1$s. Health %2$s/%3$s, level %4$s, at %5$s."]),
    "stance_aggressive": (["Буду бить всех монстров, кого увижу."], ["I'll attack every monster I see."]),
    "stance_defensive": (["Буду только защищать нас."], ["I'll only defend us."]),
    "stance_passive": (["Хорошо, в драки не лезу."], ["Okay, no fighting."]),
}
UI = {
    "entity.naparnik.companion": ("Напарник", "Companion"),
    "item.naparnik.contract": ("Контракт напарника", "Companion Contract"),
    "item.naparnik.whistle": ("Свисток", "Whistle"),
    "itemGroup.naparnik": ("Напарник", "Companion"),
    "key.categories.naparnik": ("Напарник", "Companion"),
    "key.naparnik.menu": ("Меню напарника", "Companion menu"),
    "key.naparnik.call": ("Позвать напарника", "Call companion"),
    "naparnik.not_yours": ("Это чужой напарник", "This companion belongs to someone else"),
    "naparnik.too_many": ("У тебя уже %s напарника, больше нельзя", "You already have %s companions, that is the limit"),
    "naparnik.nobody": ("У тебя пока нет напарника. Возьми в руку контракт и нажми правую кнопку мыши.",
                        "You have no companion yet. Hold a contract and right click."),
    "naparnik.far_away": ("Напарник далеко. Позови его: клавиша N или свисток.", "Your companion is far away. Call him with N or the whistle."),
    "naparnik.welcome": ("§a[Напарник]§r Возьми контракт в руку и нажми правую кнопку мыши — появится твой напарник. Клавиша §eK§r — меню, §eN§r — позвать. Можно просто писать ему в чат: «копай», «руби», «построй дом», «за мной». Подсказка: /naparnik",
                         "§a[Companion]§r Hold the contract and right click to meet your companion. Press §eK§r for the menu, §eN§r to call him. You can also just chat: \"mine\", \"chop\", \"build house\", \"follow\". Help: /naparnik"),
    "naparnik.help": ("§aКоманды напарнику (пиши прямо в чат):§r\n«за мной», «стой», «ко мне» — движение\n«копай», «копай алмазы», «копай железо» — шахта\n«руби» — лес, «ферма» — урожай, «охоться» — мясо\n«построй дом / башню / мост / стену» — стройка\n«дом здесь» — запомнить базу, «разгрузись» — отнести в сундуки\n«дай еду / дерево / камень / всё» — отдать вещи\n«что делаешь» — статус. Имя: /naparnik name Лёха\n§eK§r — меню, §eN§r — позвать, Shift+ПКМ по нему — стой/за мной",
                      "§aThings to tell your companion (just chat):§r\n\"follow\", \"stay\", \"come here\" - moving\n\"mine\", \"mine diamond\", \"mine iron\" - mining\n\"chop\", \"farm\", \"hunt\" - resources\n\"build house\", \"tower\", \"bridge\", \"build wall\" - building\n\"home here\" - remember the base, \"unload\" - fill the chests\n\"give food / wood / stone / all\" - hand things over\n\"status\" - what he is doing. Name: /naparnik name Bob\n§eK§r - menu, §eN§r - call, sneak + right click him - stay/follow"),
    "naparnik.gui.info": ("Ур. %s   ❤ %s/%s", "Lv. %s   ❤ %s/%s"),
    "naparnik.button.build": ("Стройка ▶", "Build ▶"),
    "naparnik.button.back": ("◀ Назад", "◀ Back"),
    "naparnik.blueprint.house": ("дом", "house"),
    "naparnik.blueprint.tower": ("башня", "tower"),
    "naparnik.blueprint.bridge": ("мост", "bridge"),
    "naparnik.blueprint.wall": ("стена", "wall"),
    "naparnik.stance.aggressive": ("Атака", "Attack"),
    "naparnik.stance.defensive": ("Защита", "Defend"),
    "naparnik.stance.passive": ("Мирный", "Peaceful"),
}
for name, ru, en in [("follow", "иду за тобой", "following"), ("stay", "охраняю место", "guarding"), ("mine", "копаю", "mining"),
                     ("chop", "рублю лес", "chopping"), ("farm", "на ферме", "farming"), ("hunt", "охочусь", "hunting"),
                     ("build", "строю", "building"), ("deposit", "несу ресурсы домой", "unloading")]:
    UI["naparnik.order." + name] = (ru, en)
ACTIONS = [  # key, ru, en, ru tip, en tip
    ("follow", "За мной", "Follow", "Идёт за тобой, дерётся и помогает с тем, что ты делаешь", "Follows you, fights and helps with whatever you do"),
    ("stay", "Стой", "Stay", "Остаётся на месте и охраняет его", "Stays and guards the place"),
    ("mine", "Шахта", "Mine", "Копает туннель туда, куда ты смотришь, и собирает руду", "Digs a tunnel where you look and collects ores"),
    ("diamonds", "Алмазы", "Diamonds", "Копает лестницу до глубины алмазов (Y −54) и ищет их там. Нужна железная кирка", "Digs stairs down to diamond level (Y -54). Needs an iron pickaxe"),
    ("chop", "Лес", "Chop", "Рубит деревья и сажает новые", "Cuts trees and replants them"),
    ("farm", "Ферма", "Farm", "Собирает урожай и сажает заново", "Harvests and replants crops"),
    ("hunt", "Охота", "Hunt", "Добывает мясо. Зверей с именем не трогает", "Gets meat. Leaves named animals alone"),
    ("build_house", "Дом", "House", "Дом 7×7 перед тобой, нужно около 60 брёвен", "A 7x7 house in front of you, takes about 60 logs"),
    ("build_tower", "Башня", "Tower", "Башня 5×5 высотой 10 с лестницей", "A 5x5 tower, 10 high, with a ladder"),
    ("build_bridge", "Мост", "Bridge", "Мост вперёд на 24 блока, шириной 3", "A bridge 24 blocks ahead, 3 wide"),
    ("build_wall", "Стена", "Wall", "Стена с зубцами длиной 13", "A battlement wall, 13 long"),
    ("set_home", "Дом здесь", "Home here", "Запомнить базу. Встань рядом с сундуками", "Remember the base. Stand near your chests"),
    ("deposit", "Разгрузка", "Unload", "Отнести добычу в сундуки на базе", "Take the loot to the chests at home"),
    ("give_all", "Отдай всё", "Give all", "Отдаёт тебе всю добычу, кроме своих вещей", "Hands you all loot except his own gear"),
    ("call", "Ко мне", "Come", "Позвать к себе", "Call him to you"),
    ("stance", "Бой", "Fighting", "Атака: бьёт всех монстров. Защита: только если напали. Мирный: не дерётся", "Attack: fights all monsters. Defend: only when attacked. Peaceful: never fights"),
    ("pickup", "Лут", "Loot", "Подбирать предметы с земли", "Pick up items from the ground"),
    ("torches", "Факел", "Torch", "Ставить факелы в темноте", "Place torches in the dark"),
    ("skin", "Скин", "Skin", "Сменить внешность", "Change his looks"),
    ("status", "Статус", "Status", "Спросить, как дела", "Ask how he is doing"),
    ("iron", "Железо", "Iron", "Копать до глубины железа", "Dig to iron level"),
    ("gold", "Золото", "Gold", "Копать до глубины золота", "Dig to gold level"),
    ("coal", "Уголь", "Coal", "Копать до глубины угля", "Dig to coal level"),
]
for key, ru, en, ru_tip, en_tip in ACTIONS:
    UI[f"naparnik.action.{key}"] = (ru, en)
    UI[f"naparnik.action.{key}.tip"] = (ru_tip, en_tip)

OUT.mkdir(parents=True, exist_ok=True)
for index, lang in enumerate(("ru_ru", "en_us")):
    data = {key: value[index] for key, value in UI.items()}
    for key, variants in SAY.items():
        assert len(variants[0]) == len(variants[1]), key
        for number, line in enumerate(variants[index]):
            data[f"naparnik.say.{key}.{number}"] = line
    (OUT / f"{lang}.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
