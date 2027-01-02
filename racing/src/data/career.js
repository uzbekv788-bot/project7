/** The story mode: five nights, each closed by a rival. Places for stars: [three, two, one]. */
const ev = (id, name, mode, track, o = {}) => ({ id, name, mode, track, laps: 3, rivals: 11, skill: 0.5, stars: [1, 3, 6], ...o });

export const NIGHTS = [
  {
    name: "Первый ток", text: "Тебя здесь не знают. Самое время это исправить.", need: 0,
    events: [
      ev("n1a", "Причал", "race", "port", { laps: 2, skill: 0.3, rivals: 9, pool: ["osa", "luna"] }),
      ev("n1b", "Против стрелки", "trial", "city", { tight: 1.12, stars: [16, 10, 5] }),
      ev("n1c", "Тихая охота", "hunt", "port", { seconds: 120, skill: 0.3, rivals: 9, stars: [1200, 750, 350], pool: ["osa", "luna"] }),
      ev("n1d", "Последний вылетает", "elim", "canyon", { skill: 0.34, rivals: 7, elimEvery: 26, pool: ["osa", "luna", "ryu"] }),
    ],
    boss: ev("n1x", "Дуэль: Лис", "duel", "city", { laps: 2, rivals: 1, skill: 0.62, stars: [1, 1, 1], pool: ["ryu"], boss: "Лис", prize: "ryu" }),
  },
  {
    name: "Мокрый асфальт", text: "Порт не спит, и дождь не кончается.", need: 7,
    events: [
      ev("n2a", "Ночная смена", "race", "port", { skill: 0.5, reverse: true, pool: ["ryu", "osa", "vepr"] }),
      ev("n2b", "Тяжёлый груз", "hunt", "canyon", { seconds: 130, skill: 0.5, stars: [1700, 1100, 500], pool: ["vepr", "ryu"] }),
      ev("n2c", "Береговая линия", "race", "coast", { skill: 0.5, pool: ["ryu", "osa", "luna", "vepr"] }),
      ev("n2d", "Пыль и песок", "trial", "canyon", { tight: 1.06, stars: [20, 13, 7] }),
    ],
    boss: ev("n2x", "Дуэль: Барс", "duel", "canyon", { laps: 2, rivals: 1, skill: 0.72, stars: [1, 1, 1], pool: ["vepr"], boss: "Барс", prize: "vepr" }),
  },
  {
    name: "Высокое напряжение", text: "Ставки растут, машины быстрее, удары тяжелее.", need: 16,
    events: [
      ev("n3a", "Неоновая миля", "race", "city", { skill: 0.62, pool: ["gromoboy", "ryu", "korsar"] }),
      ev("n3b", "Выжить у моря", "elim", "coast", { skill: 0.62, rivals: 9, elimEvery: 24, pool: ["gromoboy", "ryu", "vepr"] }),
      ev("n3c", "Охота в тумане", "hunt", "port", { seconds: 130, skill: 0.62, reverse: true, stars: [2200, 1500, 800], pool: ["gromoboy", "vepr", "korsar"] }),
      ev("n3d", "Обратный ход", "race", "canyon", { skill: 0.64, reverse: true, pool: ["gromoboy", "korsar"] }),
    ],
    boss: ev("n3x", "Дуэль: Шторм", "duel", "coast", { laps: 2, rivals: 1, skill: 0.82, stars: [1, 1, 1], pool: ["gromoboy"], boss: "Шторм", prize: "gromoboy" }),
  },
  {
    name: "Короткое замыкание", text: "Здесь ездят только те, кто не отпускает газ.", need: 26,
    events: [
      ev("n4a", "Серпантин", "race", "coast", { skill: 0.76, reverse: true, pool: ["korsar", "gromoboy", "stilet"] }),
      ev("n4b", "Час пик", "elim", "city", { skill: 0.76, rivals: 11, elimEvery: 20, pool: ["korsar", "stilet", "gromoboy"] }),
      ev("n4c", "Без тормозов", "trial", "coast", { tight: 0.98, stars: [26, 17, 9] }),
      ev("n4d", "Пять кругов порта", "race", "port", { laps: 5, skill: 0.78, pool: ["korsar", "stilet"] }),
    ],
    boss: ev("n4x", "Дуэль: Зима", "duel", "port", { laps: 3, rivals: 1, skill: 0.92, stars: [1, 1, 1], pool: ["korsar"], boss: "Зима", prize: "korsar" }),
  },
  {
    name: "Разряд", text: "Последняя ночь. Все, кто чего-то стоит, на старте.", need: 36,
    events: [
      ev("n5a", "Столица света", "race", "city", { skill: 0.88, reverse: true, pool: ["stilet", "korsar", "noctis"] }),
      ev("n5b", "Большая охота", "hunt", "coast", { seconds: 150, skill: 0.88, stars: [3200, 2200, 1200], pool: ["stilet", "korsar"] }),
      ev("n5c", "Рудник не прощает", "elim", "canyon", { skill: 0.9, rivals: 11, elimEvery: 18, pool: ["stilet", "noctis"] }),
      ev("n5d", "Финальная серия", "race", "coast", { laps: 4, skill: 0.92, pool: ["stilet", "noctis", "korsar"] }),
    ],
    boss: ev("n5x", "Дуэль: Ноль", "duel", "city", { laps: 3, rivals: 1, skill: 1, stars: [1, 1, 1], pool: ["noctis"], boss: "Ноль", prize: "noctis" }),
  },
];
export const EVENTS = Object.fromEntries(NIGHTS.flatMap((n, i) => [...n.events, n.boss].map((e) => [e.id, { ...e, night: i }])));

export const MODES = {
  race: { name: "Гонка", rule: "Приди первым." },
  elim: { name: "Выбывание", rule: "Последний вылетает по таймеру. Останься один." },
  hunt: { name: "Охота", rule: "Набирай очки попаданиями, пока идёт время." },
  trial: { name: "Против времени", rule: "Каждые ворота добавляют секунды. Проедь как можно больше." },
  duel: { name: "Дуэль", rule: "Один соперник, одна машина в награду." },
};

/** Reputation needed for each level; levels open cars, paint jobs and mods. */
export const levelOf = (rep) => Math.floor(Math.sqrt(rep / 260)) + 1;
export const repFor = (level) => (level - 1) ** 2 * 260;
export const CAR_LEVEL = { osa: 1, luna: 1, ryu: 5, vepr: 7, gromoboy: 10, korsar: 13, stilet: 16, noctis: 20 };
export const MODS = {
  armor: { name: "Плита", desc: "Броня крепче на четверть", level: 2 },
  drift: { name: "Занос", desc: "Машина охотнее скользит, Контур копится быстрее", level: 3 },
  circuit: { name: "Накопитель", desc: "Полный Контур на старте", level: 4 },
  bumper: { name: "Таран", desc: "Меньше урона от столкновений", level: 6 },
  grip: { name: "Липкая резина", desc: "Сцепление выше на 6%", level: 8 },
  engine: { name: "Прошивка", desc: "Разгон быстрее на 7%", level: 11 },
};
export const LIVERIES = ["Без рисунка", "Две полосы", "Диагональ", "Молнии", "Широкая полоса"];
