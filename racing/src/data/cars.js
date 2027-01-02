/**
 * The garage. All marques and models are fictional.
 * top: m/s, accel: 0-100 km/h feel, grip: lateral g, drift: how willingly the tail steps out,
 * hull: armour points, mass: kg, rough: grip kept off the tarmac.
 */
export const CARS = [
  { id: "osa", brand: "Orsetto", name: "Оса", cls: "D", top: 64, power: 10.4, grip: 1.72, drift: 0.55, hull: 90, mass: 1180, rough: 0.72, rpm: 7600, cyl: 4, colors: ["#e8b400", "#d62828", "#f2f2f0", "#1668c7"], desc: "Лёгкий горячий хэтч. Цепкий и юркий, но боится тяжёлых соперников." },
  { id: "luna", brand: "Lucerna", name: "Луна 71", cls: "D", top: 62, power: 10.0, grip: 1.55, drift: 0.9, hull: 85, mass: 980, rough: 0.66, rpm: 7000, cyl: 6, colors: ["#7fb2a6", "#c0392b", "#f0e6d0", "#22344d"], desc: "Ретро-купе с гоночным прошлым. Обожает заносы и быстро копит «Контур»." },
  { id: "ryu", brand: "Kazehi", name: "Рю 24", cls: "C", top: 70, power: 11.6, grip: 1.78, drift: 0.85, hull: 95, mass: 1340, rough: 0.68, rpm: 8200, cyl: 6, colors: ["#1f5fd0", "#f4f4f4", "#ff6a13", "#5d2a8c"], desc: "Турбокупе для ночного города. Точный руль, послушный занос." },
  { id: "vepr", brand: "Taiga", name: "Вепрь", cls: "C", top: 66, power: 10.8, grip: 1.50, drift: 0.5, hull: 150, mass: 2250, rough: 0.98, rpm: 5200, cyl: 8, colors: ["#4f6b3a", "#c96f1e", "#2b2f33", "#d9d2c0"], desc: "Две с лишним тонны упрямства. Толкает всех, и обочина ему не мешает." },
  { id: "gromoboy", brand: "Holt", name: "Громобой", cls: "B", top: 75, power: 12.9, grip: 1.62, drift: 0.95, hull: 120, mass: 1760, rough: 0.66, rpm: 6400, cyl: 8, colors: ["#b3161b", "#14161a", "#e0641a", "#28508f"], desc: "Маслкар с огромной тягой. На прямой уходит от всех, в поворот входит боком." },
  { id: "korsar", brand: "Arden", name: "Корсар", cls: "B", top: 78, power: 12.6, grip: 1.80, drift: 0.7, hull: 110, mass: 1620, rough: 0.64, rpm: 7400, cyl: 12, colors: ["#0e5a4a", "#8d99a6", "#6d1020", "#141b2e"], desc: "Гран-турер. Ровный во всём: скорость, броня, управляемость." },
  { id: "stilet", brand: "Vetra", name: "Стилет", cls: "A", top: 84, power: 14.4, grip: 1.98, drift: 0.6, hull: 95, mass: 1390, rough: 0.58, rpm: 8800, cyl: 10, colors: ["#f05a00", "#ffd000", "#d8dde2", "#3a0d5e"], desc: "Среднемоторный клинок. Держит дорогу как приклеенный, но корпус тонкий." },
  { id: "noctis", brand: "Noctis", name: "Зеро", cls: "S", top: 91, power: 16.2, grip: 2.10, drift: 0.55, hull: 105, mass: 1480, rough: 0.55, rpm: 9200, cyl: 8, colors: ["#101318", "#00b7c7", "#f2f4f7", "#b8002e"], desc: "Гиперкар из аэродинамической трубы. Быстрее него в «Разряде» нет никого." },
];
export const CAR = Object.fromEntries(CARS.map((c) => [c.id, c]));
