/** Combat and support items. Two equal ones in the slots merge into the charged version. */
export const ITEMS = {
  kometa: { name: "Комета", color: "#ff5a36", weight: 1.0, desc: "Летит по дороге и наводится на соперника впереди.", plus: "Две кометы по двум целям." },
  zalp: { name: "Залп", color: "#ffd23e", weight: 1.1, desc: "Три быстрых заряда по прямой.", plus: "Шесть зарядов." },
  volna: { name: "Волна", color: "#9a7bff", weight: 0.9, desc: "Расталкивает всех вокруг и сбивает снаряды.", plus: "Шире и подбрасывает." },
  kapkan: { name: "Капкан", color: "#ff3ea5", weight: 1.0, desc: "Ловушка на дороге: глушит мотор и раскручивает.", plus: "Три ловушки поперёк." },
  forsazh: { name: "Форсаж", color: "#35e07a", weight: 1.3, desc: "Мощное ускорение.", plus: "Дольше и сильнее." },
  kupol: { name: "Купол", color: "#36a9ff", weight: 0.8, desc: "Гасит один удар и отдаёт энергию в Контур.", plus: "Отражает удар обратно." },
  stena: { name: "Стена", color: "#19e0d0", weight: 0.6, desc: "Световой барьер перед лидером. Проехать можно только в проём.", plus: "Два барьера подряд." },
  remont: { name: "Ремонт", color: "#eef3fa", weight: 0.8, desc: "Возвращает часть брони.", plus: "Полная броня и щит." },
};
export const ITEM_IDS = Object.keys(ITEMS);
