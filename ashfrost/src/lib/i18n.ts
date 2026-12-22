import type { AiErrorCode } from "./ai/errors";
import type { Difficulty, Lang, Question, QuestionKind, Theme } from "./types";

const ruRules = new Intl.PluralRules("ru");
/** Russian needs three forms: 1 вопрос, 2 вопроса, 5 вопросов. */
export const pluralRu = (n: number, one: string, few: string, many: string) => ({ one, few, many }[ruRules.select(n) as "one" | "few" | "many"] ?? few);
const questionsRu = (n: number) => `${n} ${pluralRu(n, "вопрос", "вопроса", "вопросов")}`;
const questionsEn = (n: number) => `${n} ${n === 1 ? "question" : "questions"}`;

const themes: Record<Lang, Record<Theme, string>> = {
  en: { characters: "Characters", lore: "Story and lore", weapons: "Weapons and abilities", mythology: "Mythology", bosses: "Boss battles" },
  ru: { characters: "Персонажи", lore: "Сюжет и лор", weapons: "Оружие и способности", mythology: "Мифология", bosses: "Битвы с боссами" },
};

const en = {
  title: "Ashfrost: the unofficial God of War quiz",
  loading: "Opening the gate…",
  skip: "Skip to content", homeLabel: "Ashfrost home", mainNav: "Main", language: "Language",
  nav: { forge: "AI forge", quiz: "Quiz", characters: "Characters", realms: "Realms" },
  music: (on: boolean) => `Music ${on ? "on" : "off"}`,
  settings: {
    title: "Settings", close: "Close", provider: "AI provider", auto: "Automatic", checking: "Checking which keys are set…",
    unreachable: "Couldn't reach the server to check the keys.", ready: (list: string) => `Ready: ${list}.`,
    noKey: "No key is set on the server yet. Add GROQ_API_KEY or GEMINI_API_KEY to its environment.",
    musicVolume: "Music volume", sfxVolume: "Effects volume", mute: "Mute all sound",
    all: {
      title: "Add all your files at once", hint: "Music goes to the player, and images go to their pages by file name, such as thor-1.jpg. Everything stays in this browser.",
      choose: "Choose a zip or files", busy: "Adding…", broken: "That zip couldn't be read. Unzip it and choose the files instead.", done: (p: number, m: number) => `Added: images ${p}, tracks ${m}.`, skipped: (n: number) => `Skipped ${n}.`,
      notSaved: "The browser didn't save everything, so some files will be gone after a reload.",
    },
    own: {
      title: "Your own music", hint: "Plays when the site opens. The files stay in this browser and are never uploaded.",
      choose: "Choose files", busy: "Checking files…", remove: "Use the built-in music",
      skipped: (n: number) => `Skipped ${n}: this browser can't play it, it is over 80 MB, or there are more than 12 files.`,
      notSaved: "The browser didn't save the files, so choose them again after a reload.",
    },
    graphics: "Graphics", high: "High", low: "Low", graphicsHint: "Automatic lowers the detail if the frame rate drops.",
  },
  picture: {
    missing: (n: string) => `No image yet: ${n}`, need: (id: string) => `Add one here, or use a file named ${id}-1.jpg in Settings. Only you will see it.`,
    add: "Add your own images", remove: "Remove this one", prev: "Previous", next: "Next", full: "Full screen", close: "Close",
    count: (i: number, n: number) => `${i} of ${n}`,
    bad: (n: number) => `Skipped ${n}. Use up to 12 JPG, PNG, WebP or AVIF files, 40 MB each.`, notSaved: "The browser didn't save the images, so they will be gone after a reload.",
  },
  home: {
    tagline: "The ultimate God of War quiz, made by fans", intro: "Test your knowledge. Discover the mythology. Become a legend.",
    start: "Start quiz", ai: "AI question generator", explore: "Explore the universe", ownPhotos: "Use my photos and music instead", scene: "A snowbound northern valley with a timber hall, pine forest and torches along the road",
    statsLabel: "Statistics",
    stats: (q: number, g: number, c: number, d: number) => [
      { n: q, label: "hand-written questions", note: "and as many more as the AI can forge" },
      { n: g, label: "games covered", note: "from 2005 to Valhalla" },
      { n: c, label: "categories", note: "characters, story, weapons, myth, bosses" },
      { n: d, label: "difficulty levels", note: "easy to legendary" },
    ],
    trialTitle: "Every question is written, then put on trial.",
    trialText: "The forge gives the AI a handful of checked facts and asks for new questions. A second pass answers them without seeing the key. If the two disagree, or a detail isn’t in the facts, the question is thrown out.",
    forge: "Forge a quiz",
    legal: "Ashfrost is an unofficial fan project. It isn’t made, sponsored or approved by Sony Interactive Entertainment or Santa Monica Studio, who own God of War and its characters. The 3D art, sound and writing here are original.",
  },
  forge: {
    title: "Forge a quiz", intro: "Choose the ground and the AI writes new questions for it, in English. Ones you’ve already seen in this browser are avoided.",
    game: "Game", allGames: "All games", difficulty: "Difficulty", kind: "Question type", count: "Number of questions", timer: "Time per question",
    seconds: (n: number) => (n ? `${n} seconds` : "No limit"),
    generate: (n: number) => `Generate ${questionsEn(n)}`, archive: "Use the archive instead",
    archiveHint: (n: number) => (n ? `The archive has ${n} hand-written ${n === 1 ? "question" : "questions"} for this game and type. It needs no AI.` : "The archive has no questions for this game and type."),
    progress: (d: number, n: number) => `${d} of ${n} questions ready`, writing: "Writing questions and checking the answers…",
    waiting: (s: number) => `The AI provider asked for a pause. Continuing in ${s}s.`,
    startWith: (n: number) => `Start with ${n}`, startWritten: (n: number) => `Start with the ${n} already written`, cancel: "Cancel", scene: "The road to the hall",
  },
  quiz: {
    of: (n: number) => `of ${n}`, score: (n: number) => `Score ${n}`, progress: "Quiz progress", secondsLeft: "seconds left", trueFalse: "True or false?",
    correct: "Correct", yours: "Your answer", wrong: "Not this time", timeout: "Out of time", next: "Next question", finish: "See your result",
    empty: "There are no questions for these settings.", change: "Change the settings", scene: (s: number, n: number) => `The road to the hall. ${s} of ${n} torches burn gold.`,
  },
  results: {
    summary: (s: number, n: number) => `${s} of ${n} correct.`, anotherAi: "Generate another quiz", another: "New questions", restart: "Restart this quiz", tryAi: "Generate a quiz with AI",
    answers: "Your answers", gotIt: "You got it: ", answer: "Answer: ", ranOut: "You ran out of time.", chose: (o: string) => `You chose: ${o}`,
    ranks: [
      ["Shorebound", "Everyone starts at the water's edge. Go again."], ["Wanderer", "You know the roads, though not where all of them go."],
      ["Shield-bearer", "You held the line. A few gaps let the wind in."], ["Champion", "The smiths know your name, and they answer the door."],
      ["Fate-breaker", "Not one wrong answer. The prophecy didn't mention you."],
    ] as [string, string][],
  },
  characters: { biography: "Biography", personality: "Personality", abilities: "Abilities", weapons: "Weapons", relations: "Relationships", story: "Story", facts: "Worth knowing" },
  realms: { prev: "Previous", next: "Next realm", seen: (s: string) => `Visited in ${s}`, greek: "Greek world", norse: "Norse realms", scene: (n: string) => `An original landscape inspired by ${n}` },
  notFound: { title: "This path is closed.", text: "There is no page at this address.", back: "Back to the gate" },
  error: { title: "Something broke on this page.", text: "Try loading it again. Your settings are saved.", retry: "Try again" },
  difficulty: { easy: "Easy", medium: "Medium", hard: "Hard", expert: "Expert", legendary: "Legendary" } as Record<Difficulty, string>,
  difficultyNote: { easy: "You finished one of the games.", medium: "You remember who said what.", hard: "You did the side quests.", expert: "You read the codex entries.", legendary: "You argue about the timeline." } as Record<Difficulty, string>,
  kind: { mixed: "Mixed", multiple: "Multiple choice", truefalse: "True or false", ...themes.en } as Record<QuestionKind, string>,
  trueFalse: ["True", "False"],
  errors: {
    not_configured: "The AI isn't connected. The site owner needs to add a Groq or Gemini key to the server.",
    bad_key: "The AI provider rejected the server's key. The site owner needs to check it.",
    timeout: "The AI took too long to answer. Try again, or ask for fewer questions.",
    no_valid_questions: "The AI has no new questions that pass the checks for these settings. Try again, or choose a different mix.",
    rate_limited: "The AI provider's limit has been reached for now. Try again in a few minutes.",
    network: "Couldn't reach the server. Check your connection and try again.",
    other: "The AI couldn't answer this time. Try again in a moment.",
  } as Partial<Record<AiErrorCode | "network", string>> & { other: string },
};

export type Dictionary = typeof en;

const ru: Dictionary = {
  title: "Ashfrost: неофициальная викторина по God of War",
  loading: "Врата открываются…",
  skip: "Перейти к содержимому", homeLabel: "Ashfrost, на главную", mainNav: "Главное меню", language: "Язык",
  nav: { forge: "ИИ-кузница", quiz: "Викторина", characters: "Персонажи", realms: "Миры" },
  music: (on) => `Музыка ${on ? "вкл." : "выкл."}`,
  settings: {
    title: "Настройки", close: "Закрыть", provider: "Провайдер ИИ", auto: "Автоматически", checking: "Проверяем, какие ключи заданы…",
    unreachable: "Не удалось связаться с сервером и проверить ключи.", ready: (list) => `Готово к работе: ${list}.`,
    noKey: "На сервере пока нет ключа. Добавьте GROQ_API_KEY или GEMINI_API_KEY в переменные окружения.",
    musicVolume: "Громкость музыки", sfxVolume: "Громкость эффектов", mute: "Выключить весь звук",
    all: {
      title: "Добавить все файлы сразу", hint: "Музыка попадёт в плеер, а картинки на свои страницы по имени файла, например thor-1.jpg. Всё хранится в этом браузере.",
      choose: "Выбрать архив или файлы", busy: "Добавляем…", broken: "Не удалось прочитать архив. Распакуйте его и выберите сами файлы.", done: (p, m) => `Добавлено: картинок ${p}, треков ${m}.`, skipped: (n) => `Пропущено: ${n}.`,
      notSaved: "Браузер сохранил не всё: часть файлов пропадёт после перезагрузки.",
    },
    own: {
      title: "Своя музыка", hint: "Играет при открытии сайта. Файлы хранятся в этом браузере и никуда не отправляются.",
      choose: "Выбрать файлы", busy: "Проверяем файлы…", remove: "Вернуть встроенную музыку",
      skipped: (n) => `Пропущено файлов: ${n}. Браузер их не воспроизводит, они больше 80 МБ или файлов больше 12.`,
      notSaved: "Браузер не сохранил файлы: после перезагрузки выберите их снова.",
    },
    graphics: "Графика", high: "Высокая", low: "Низкая", graphicsHint: "В автоматическом режиме детализация снижается, если падает частота кадров.",
  },
  picture: {
    missing: (n) => `Нет изображения: ${n}`, need: (id) => `Добавьте его здесь или файлом ${id}-1.jpg в настройках. Увидите его только вы.`,
    add: "Добавить свои изображения", remove: "Убрать это", prev: "Назад", next: "Вперёд", full: "На весь экран", close: "Закрыть",
    count: (i, n) => `${i} из ${n}`,
    bad: (n) => `Пропущено файлов: ${n}. Подойдёт до 12 файлов JPG, PNG, WebP или AVIF, каждый до 40 МБ.`, notSaved: "Браузер не сохранил изображения: после перезагрузки они пропадут.",
  },
  home: {
    tagline: "Главная викторина по God of War от фанатов", intro: "Проверьте свои знания. Откройте мифологию. Станьте легендой.",
    start: "Начать викторину", ai: "Генератор вопросов с ИИ", explore: "Исследовать вселенную", ownPhotos: "Поставить мои фото и музыку", scene: "Заснеженная северная долина: деревянный зал, сосновый лес и факелы вдоль дороги",
    statsLabel: "Статистика",
    stats: (q, g, c, d) => [
      { n: q, label: `${pluralRu(q, "авторский вопрос", "авторских вопроса", "авторских вопросов")}`, note: "и сколько угодно новых от ИИ" },
      { n: g, label: pluralRu(g, "игра", "игры", "игр"), note: "от 2005 года до Valhalla" },
      { n: c, label: pluralRu(c, "категория", "категории", "категорий"), note: "персонажи, сюжет, оружие, мифы, боссы" },
      { n: d, label: pluralRu(d, "уровень сложности", "уровня сложности", "уровней сложности"), note: "от лёгкого до легендарного" },
    ],
    trialTitle: "Каждый вопрос сначала пишут, а потом испытывают.",
    trialText: "Кузница даёт ИИ несколько проверенных фактов и просит написать новые вопросы. Затем второй проход отвечает на них, не видя ключа. Если ответы не совпали или какой-то детали нет в фактах, вопрос отбрасывается.",
    forge: "Выковать викторину",
    legal: "Ashfrost — неофициальный фанатский проект. Его не создавали, не спонсировали и не одобряли Sony Interactive Entertainment и Santa Monica Studio, которым принадлежат God of War и её персонажи. 3D-графика, звук и тексты здесь оригинальные.",
  },
  forge: {
    title: "Выковать викторину", intro: "Выберите тему, и ИИ напишет по ней новые вопросы на русском. Те, что вы уже видели в этом браузере, он постарается не повторять.",
    game: "Игра", allGames: "Все игры", difficulty: "Сложность", kind: "Тип вопросов", count: "Количество вопросов", timer: "Время на вопрос",
    seconds: (n) => (n ? `${n} ${pluralRu(n, "секунда", "секунды", "секунд")}` : "Без ограничений"),
    generate: (n) => `Создать ${questionsRu(n)}`, archive: "Взять из архива",
    archiveHint: (n) => (n ? `В архиве ${questionsRu(n)} для этой игры и этого типа. ИИ для них не нужен.` : "Для этой игры и этого типа в архиве нет вопросов."),
    progress: (d, n) => `Готово вопросов: ${d} из ${n}`, writing: "Пишем вопросы и проверяем ответы…",
    waiting: (s) => `Провайдер ИИ попросил паузу. Продолжим через ${s} с.`,
    startWith: (n) => `Начать с ${n}`, startWritten: (n) => `Начать с тем, что готово (${n})`, cancel: "Отмена", scene: "Дорога к залу",
  },
  quiz: {
    of: (n) => `из ${n}`, score: (n) => `Счёт ${n}`, progress: "Ход викторины", secondsLeft: "секунд осталось", trueFalse: "Правда или ложь?",
    correct: "Верно", yours: "Ваш ответ", wrong: "Не в этот раз", timeout: "Время вышло", next: "Следующий вопрос", finish: "Посмотреть результат",
    empty: "Для этих настроек нет вопросов.", change: "Изменить настройки", scene: (s, n) => `Дорога к залу. Горит факелов: ${s} из ${n}.`,
  },
  results: {
    summary: (s, n) => `Верных ответов: ${s} из ${n}.`, anotherAi: "Создать ещё одну викторину", another: "Новые вопросы", restart: "Пройти заново", tryAi: "Создать викторину с ИИ",
    answers: "Ваши ответы", gotIt: "Верно: ", answer: "Ответ: ", ranOut: "Время вышло.", chose: (o) => `Вы выбрали: ${o}`,
    ranks: [
      ["Новичок на берегу", "Все начинают у кромки воды. Попробуйте ещё раз."], ["Странник", "Вы знаете дороги, хотя и не все места, куда они ведут."],
      ["Щитоносец", "Вы удержали строй, хотя кое-где и дуло."], ["Чемпион", "Кузнецы знают ваше имя и открывают вам дверь."],
      ["Сокрушитель судьбы", "Ни одной ошибки. О вас в пророчестве не было ни слова."],
    ],
  },
  characters: { biography: "Биография", personality: "Характер", abilities: "Способности", weapons: "Оружие", relations: "Отношения", story: "История", facts: "Стоит знать" },
  realms: { prev: "Назад", next: "Следующий мир", seen: (s) => `Где встречается: ${s}`, greek: "Мир Греции", norse: "Миры Севера", scene: (n) => `Оригинальный пейзаж: ${n}` },
  notFound: { title: "Этот путь закрыт.", text: "По этому адресу страницы нет.", back: "Вернуться к вратам" },
  error: { title: "На этой странице что-то сломалось.", text: "Попробуйте загрузить её ещё раз. Настройки сохранены.", retry: "Попробовать снова" },
  difficulty: { easy: "Лёгкая", medium: "Средняя", hard: "Сложная", expert: "Экспертная", legendary: "Легендарная" },
  difficultyNote: { easy: "Вы прошли одну из игр.", medium: "Вы помните, кто что сказал.", hard: "Вы проходили побочные задания.", expert: "Вы читали записи в кодексе.", legendary: "Вы спорите о хронологии." },
  kind: { mixed: "Всё вместе", multiple: "Выбор ответа", truefalse: "Правда или ложь", ...themes.ru },
  trueFalse: ["Правда", "Ложь"],
  errors: {
    not_configured: "ИИ не подключён. Владельцу сайта нужно добавить на сервер ключ Groq или Gemini.",
    bad_key: "Провайдер ИИ отклонил ключ сервера. Владельцу сайта нужно его проверить.",
    timeout: "ИИ отвечал слишком долго. Попробуйте ещё раз или выберите меньше вопросов.",
    no_valid_questions: "Для этих настроек у ИИ нет новых вопросов, которые прошли проверку. Попробуйте ещё раз или смените настройки.",
    rate_limited: "Лимит провайдера ИИ пока исчерпан. Попробуйте через несколько минут.",
    network: "Не удалось связаться с сервером. Проверьте соединение и попробуйте ещё раз.",
    other: "ИИ не смог ответить. Попробуйте ещё раз чуть позже.",
  },
};

export const DICT: Record<Lang, Dictionary> = { en, ru };

/** Text to show for a question. Archive questions follow the site language; AI ones keep theirs. */
export function questionText(q: Question, lang: Lang) {
  const shown: Lang = q.source === "archive" ? lang : q.lang ?? "en";
  const text = shown === "ru" && q.ru ? q.ru : q;
  return { lang: shown, question: text.question, explanation: text.explanation, options: q.format === "truefalse" ? DICT[shown].trueFalse : text.options };
}
