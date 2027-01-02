import { CARS, CAR } from "../data/cars.js";
import { CAR_LEVEL, EVENTS, LIVERIES, MODES, MODS, NIGHTS, repFor } from "../data/career.js";
import { ITEMS, ITEM_IDS } from "../data/items.js";
import { TRACKS, TRACK } from "../data/tracks/index.js";
import { icon, time } from "./hud.js";
import { level, lookOf, save, store, totalStars, wipe } from "./save.js";

const star = (on) => `<svg class="star ${on ? "on" : ""}" viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 1 4 14h6l-1.5 9L19 9h-6.5Z"/></svg>`;
const stars = (n) => `<span class="stars" aria-label="Разрядов: ${n} из 3">${[1, 2, 3].map((i) => star(n >= i)).join("")}</span>`;
const LEVELS = [["Спокойно", 0.35], ["Бодро", 0.6], ["Жёстко", 0.82], ["Без пощады", 1]];
const KEYS = [["Газ, тормоз, руль", "W S A D или стрелки"], ["Занос", "Пробел"], ["Контур (рывок)", "Shift"], ["Бонус вперёд", "E или Enter"], ["Бонус назад", "Q"], ["Сменить бонус", "F или Tab"], ["Взгляд назад", "V"], ["Камера", "C"], ["Вернуть на дорогу", "R"], ["Пауза", "Esc"]];
const PAD = [["Газ и тормоз", "RT и LT"], ["Руль", "Левый стик"], ["Контур", "A"], ["Занос", "B"], ["Бонус вперёд", "X или RB"], ["Бонус назад", "Y или LB"], ["Сменить бонус", "Крестовина вверх, вниз"]];

/** All screens outside the race. Plain HTML; `app` starts races and moves the car in the background. */
export class Menu {
  constructor(root, app) {
    this.root = root;
    this.app = app;
    this.quick = { mode: "race", track: "city", reverse: false, laps: 3, rivals: 11, level: 1, two: false };
    this.stack = [];
    root.addEventListener("click", (e) => this.#click(e));
    root.addEventListener("input", (e) => this.#input(e));
    root.addEventListener("pointerover", (e) => e.target.closest("button") && app.audio?.ui("tick"));
    addEventListener("keydown", (e) => this.#keys(e));
  }

  show(name, arg) {
    this.name = name;
    this.arg = arg;
    this.root.className = "menu on " + name;
    this.root.innerHTML = this[name](arg);
    this.root.scrollTop = 0;
    this.app.onScreen?.(name);
    if (this.app.keyboard) this.root.querySelector("[data-first], .go, button")?.focus({ preventScroll: true });
  }
  go(name, arg) {
    this.stack.push([this.name, this.arg]);
    this.show(name, arg);
  }
  back() {
    const p = this.stack.pop();
    if (p) this.show(...p);
  }
  hide() {
    this.name = null;
    this.stack = [];
    this.root.className = "menu";
    this.root.innerHTML = "";
  }

  #keys(e) {
    this.app.keyboard = true;
    if (!this.name) return;
    if (e.code === "Escape") {
      if (this.name === "pause") this.app.resume();
      else if (this.stack.length) this.back();
      return;
    }
    const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.code];
    if (!dir || e.target.matches?.('input[type="range"]')) return;
    e.preventDefault();
    this.move(...dir);
  }
  /** Move focus to the nearest control in a direction. */
  move(dx, dy) {
    const all = [...this.root.querySelectorAll("button:not([disabled]), input")].filter((b) => b.offsetParent);
    const cur = all.includes(document.activeElement) ? document.activeElement : null;
    if (!cur) return all[0]?.focus();
    const a = cur.getBoundingClientRect();
    const mid = (r) => [r.left + r.width / 2, r.top + r.height / 2];
    const [x, y] = mid(a);
    let best = null;
    let bs = 1e9;
    for (const b of all) {
      if (b === cur) continue;
      const [u, v] = mid(b.getBoundingClientRect());
      const along = (u - x) * dx + (v - y) * dy;
      if (along < 4) continue;
      const across = Math.abs((u - x) * dy) + Math.abs((v - y) * dx);
      const s = along + across * 2.4;
      if (s < bs) {
        bs = s;
        best = b;
      }
    }
    best?.focus();
    best?.scrollIntoView({ block: "nearest" });
    this.app.audio?.ui("tick");
  }

  #click(e) {
    const b = e.target.closest("[data-do]");
    if (!b || b.disabled) return;
    const [act, ...args] = b.dataset.do.split(":");
    this.app.audio?.unlock();
    this.app.audio?.ui(act === "start" || act === "event" || act === "quickgo" ? "go" : "click");
    const redraw = () => {
      const top = this.root.querySelector(".scroll")?.scrollTop;
      this.show(this.name, this.arg);
      const s = this.root.querySelector(".scroll");
      if (s) s.scrollTop = top;
      this.root.querySelector(`[data-do="${b.dataset.do}"]`)?.focus({ preventScroll: true });
    };
    const acts = {
      go: () => this.go(args[0], args[1]),
      back: () => this.back(),
      night: () => this.show("career", +args[0]),
      event: () => this.app.startEvent(args[0]),
      car: () => {
        const list = CARS.map((c) => c.id);
        const i = (list.indexOf(this.view ?? save.car) + +args[0] + list.length) % list.length;
        this.view = list[i];
        if (this.open(this.view)) save.car = this.view;
        store();
        this.app.showCar(this.view);
        this.show(this.name, this.arg);
      },
      pick: () => {
        this.view = args[0];
        if (this.open(this.view)) save.car = this.view;
        store();
        this.app.showCar(this.view);
        redraw();
      },
      look: () => {
        const id = this.view ?? save.car;
        save.looks[id] = { ...lookOf(id), [args[0]]: +args[1] };
        store();
        this.app.showCar(id);
        redraw();
      },
      mod: () => {
        const m = args[0];
        save.mods = save.mods.includes(m) ? save.mods.filter((x) => x !== m) : [...save.mods, m].slice(-2);
        store();
        redraw();
      },
      quick: () => {
        const v = args[1];
        this.quick[args[0]] = v === "true" ? true : v === "false" ? false : Number.isNaN(+v) ? v : +v;
        redraw();
      },
      quickgo: () => this.app.startQuick(this.quick),
      set: () => {
        const v = args[1];
        save.set[args[0]] = v === "true" ? true : v === "false" ? false : Number.isNaN(+v) ? v : +v;
        store();
        this.app.applySettings();
        redraw();
      },
      wipe: () => {
        if (this.sure) {
          wipe();
          this.sure = false;
          this.view = null;
          this.app.showCar(save.car);
        } else this.sure = true;
        redraw();
      },
      resume: () => this.app.resume(),
      again: () => this.app.again(),
      quit: () => this.app.quit(args[0]),
      full: () => this.app.fullscreen(),
    };
    acts[act]?.();
  }

  #input(e) {
    const k = e.target.dataset.set;
    if (!k) return;
    save.set[k] = +e.target.value;
    store();
    this.app.applySettings();
  }

  open(id) {
    return level() >= CAR_LEVEL[id] || save.won.includes(id);
  }

  /* ---------------- screens ---------------- */
  top(title) {
    return `<header><button class="back" data-do="back" aria-label="Назад"><svg viewBox="0 0 24 24"><path d="M15 4 7 12l8 8"/></svg></button><h1>${title}</h1>${this.rep()}</header>`;
  }
  rep() {
    const l = level();
    const [a, b] = [repFor(l), repFor(l + 1)];
    return `<div class="rep"><b>${l}</b><div><span>${save.rep} репутации</span><i><u style="width:${((save.rep - a) / (b - a)) * 100}%"></u></i></div></div>`;
  }

  main() {
    const night = NIGHTS.findIndex((n, i) => !save.won.includes(NIGHTS[i].boss.prize) || i === NIGHTS.length - 1);
    return `<div class="hero"><svg class="logo" viewBox="0 0 560 150" role="img" aria-label="Разряд"><path class="bolt" d="M92 2 18 84h44L40 148l84-92H78L112 2Z"/><text x="134" y="121">РАЗРЯД</text></svg>
      <nav>
        <button class="go" data-first data-do="go:career"><b>Карьера</b><span>Ночь ${night + 1}. ${NIGHTS[night].name}</span></button>
        <button data-do="go:quickrace"><b>Быстрая гонка</b><span>Любая трасса и правила</span></button>
        <button data-do="go:garage"><b>Гараж</b><span>${CARS.filter((c) => this.open(c.id)).length} из ${CARS.length} машин</span></button>
        <button data-do="go:settings"><b>Настройки</b><span>Графика, звук, управление</span></button>
      </nav></div>${this.rep()}`;
  }

  career(i) {
    const have = totalStars();
    const first = NIGHTS.findIndex((n) => n.events.some((e) => !(save.stars[e.id] > 0)) || !save.won.includes(n.boss.prize));
    i = i ?? Math.max(0, Math.min(first < 0 ? 0 : first, NIGHTS.filter((n) => have >= n.need).length - 1));
    const n = NIGHTS[i];
    const shut = have < n.need;
    const got = n.events.reduce((s, e) => s + (save.stars[e.id] ?? 0), 0);
    const row = (e, boss) => {
      const lock = shut || (boss && got < 6);
      const s = save.stars[e.id] ?? 0;
      const goal = e.mode === "trial" ? `${e.stars[0]} ворот` : e.mode === "hunt" ? `${e.stars[0]} очков` : boss ? "победа" : "1-е место";
      return `<button class="ev ${boss ? "boss" : ""}" data-do="event:${e.id}" ${lock ? "disabled" : ""}>
        <b>${e.name}</b><span>${MODES[e.mode].name} · ${TRACK[e.track].name}${e.reverse ? ", обратно" : ""}</span>
        <em>${lock ? (boss && !shut ? `Нужно 6 разрядов этой ночи, есть ${got}` : "Закрыто") : boss ? (save.won.includes(e.prize) ? "Побеждён" : `Приз: ${CAR[e.prize].name}`) : `Максимум: ${goal}`}</em>${boss ? "" : stars(s)}</button>`;
    };
    return `${this.top("Карьера")}<div class="scroll"><div class="nights" role="tablist">${NIGHTS.map((q, k) => `<button role="tab" aria-selected="${k === i}" class="${k === i ? "on" : ""} ${have < q.need ? "shut" : ""}" data-do="night:${k}"><i>${k + 1}</i>${q.name}</button>`).join("")}</div>
      <div class="night"><button class="mycar" data-do="go:garage"><span>Твоя машина</span><b>${CAR[save.car].name}</b><em>Сменить</em></button><p>${shut ? `Откроется, когда наберёшь ${n.need} разрядов. Сейчас ${have}.` : n.text}</p><div class="evs">${n.events.map((e) => row(e)).join("")}${row(n.boss, true)}</div></div></div>`;
  }

  garage() {
    const id = this.view ?? save.car;
    const c = CAR[id];
    const ok = this.open(id);
    const l = lookOf(id);
    const bar = (t, v) => `<div class="stat"><span>${t}</span><i><u style="width:${Math.round(v * 100)}%"></u></i></div>`;
    const sw = (k, list) => `<div class="opts">${list.map((x, i) => `<button class="${l[k] === i ? "on" : ""}" aria-pressed="${l[k] === i}" data-do="look:${k}:${i}">${x}</button>`).join("")}</div>`;
    return `${this.top("Гараж")}
      <div class="carname"><span>${c.brand} · класс ${c.cls}</span><h2>${c.name}</h2><p>${c.desc}</p>${ok ? "" : `<p class="lock">Откроется на ${CAR_LEVEL[id]} уровне или за победу в дуэли.</p>`}</div>
      <div class="arrows"><button data-do="car:-1" aria-label="Предыдущая машина"><svg viewBox="0 0 24 24"><path d="M15 4 7 12l8 8"/></svg></button><button data-do="car:1" aria-label="Следующая машина"><svg viewBox="0 0 24 24"><path d="m9 4 8 8-8 8"/></svg></button></div>
      <div class="panel scroll">
        ${bar("Скорость", (c.top - 55) / 38)}${bar("Разгон", (c.power - 8.5) / 8)}${bar("Сцепление", (c.grip - 1.35) / 0.8)}${bar("Занос", c.drift)}${bar("Броня", (c.hull - 60) / 95)}
        <h3>Цвет</h3><div class="sw">${c.colors.map((x, i) => `<button class="${l.color === i ? "on" : ""}" style="--c:${x}" data-do="look:color:${i}" aria-label="Цвет ${i + 1}" aria-pressed="${l.color === i}"></button>`).join("")}</div>
        <h3>Рисунок</h3>${sw("livery", LIVERIES)}
        <h3>Диски</h3>${sw("rim", ["Тёмные", "Светлые"])}
        <h3>Моды, до двух</h3><div class="mods">${Object.entries(MODS).map(([k, m]) => `<button ${level() < m.level ? "disabled" : ""} class="${save.mods.includes(k) ? "on" : ""}" aria-pressed="${save.mods.includes(k)}" data-do="mod:${k}"><b>${m.name}</b><span>${level() < m.level ? `С ${m.level} уровня` : m.desc}</span></button>`).join("")}</div>
      </div>`;
  }

  quickrace() {
    const q = this.quick;
    const opt = (k, list) => `<div class="opts">${list.map(([v, t]) => `<button class="${q[k] === v ? "on" : ""}" aria-pressed="${q[k] === v}" data-do="quick:${k}:${v}">${t}</button>`).join("")}</div>`;
    const solo = q.mode === "trial";
    return `${this.top("Быстрая гонка")}<div class="scroll form">
      <h3>Трасса</h3><div class="tracks">${TRACKS.map((t) => `<button class="t-${t.id} ${q.track === t.id ? "on" : ""}" aria-pressed="${q.track === t.id}" data-do="quick:track:${t.id}"><b>${t.name}</b><span>${t.place}</span></button>`).join("")}</div>
      <div class="cols"><div><h3>Правила</h3>${opt("mode", Object.entries(MODES).filter(([k]) => !(q.two && k === "trial")).map(([k, m]) => [k, m.name]))}<p class="hint">${MODES[q.mode].rule}</p></div>
      <div><h3>Направление</h3>${opt("reverse", [[false, "Прямое"], [true, "Обратное"]])}</div>
      <div><h3>Игроки</h3>${opt("two", [[false, "Один"], [true, "Двое на одном экране"]])}</div>
      ${solo || q.mode === "hunt" || q.mode === "elim" ? "" : `<div><h3>Круги</h3>${opt("laps", [2, 3, 5, 8].map((v) => [v, v]))}</div>`}
      ${solo || q.mode === "duel" ? "" : `<div><h3>Соперники</h3>${opt("rivals", [3, 7, 11].map((v) => [v, v]))}</div>`}
      ${solo ? "" : `<div><h3>Сложность</h3>${opt("level", LEVELS.map(([t], i) => [i, t]))}</div>`}</div>
      ${q.two ? `<p class="hint">Первый игрок: W A S D, Shift, E, Q. Второй: стрелки, правый Shift, Enter. Геймпады подхватятся сами.</p>` : ""}
      <button class="go big" data-first data-do="quickgo">На старт</button></div>`;
  }
  static skill = (i) => LEVELS[i][1];

  settings() {
    const s = save.set;
    const opt = (k, list) => `<div class="opts">${list.map(([v, t]) => `<button class="${s[k] === v ? "on" : ""}" aria-pressed="${s[k] === v}" data-do="set:${k}:${v}">${t}</button>`).join("")}</div>`;
    const onoff = [[true, "Да"], [false, "Нет"]];
    const range = (k, t) => `<label class="rng" for="s-${k}"><span>${t}</span><input id="s-${k}" type="range" min="0" max="1" step="0.05" value="${s[k]}" data-set="${k}"></label>`;
    return `${this.top("Настройки")}<div class="scroll form"><div class="cols">
      <div><h3>Качество картинки</h3>${opt("quality", [["auto", "Само подберёт"], ["low", "Низкое"], ["medium", "Среднее"], ["high", "Высокое"], ["ultra", "Ультра"]])}</div>
      <div><h3>Держать плавность</h3>${opt("dyn", onoff)}<p class="hint">Игра сама снижает чёткость, если видеокарта не успевает.</p></div>
      <div><h3>Размытие на скорости</h3>${opt("blur", onoff)}</div>
      <div><h3>Тряска камеры</h3>${opt("shake", [[0, "Нет"], [0.5, "Слабая"], [1, "Полная"]])}</div>
      <div><h3>Помощь рулю</h3>${opt("assist", onoff)}<p class="hint">Машина сама чуть доворачивает вдоль дороги.</p></div>
      <div><h3>Камера</h3>${opt("camera", [[0, "Ближе"], [1, "Дальше"], [2, "С капота"]])}</div>
      <div><h3>Звук</h3>${range("music", "Музыка")}${range("sfx", "Эффекты")}</div>
      <div><h3>Экран</h3><div class="opts"><button data-do="full">На весь экран</button></div></div></div>
      <div class="cols keys"><div><h3>Клавиатура</h3><dl>${KEYS.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl></div><div><h3>Геймпад</h3><dl>${PAD.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl></div>
      <div><h3>Бонусы</h3><ul class="items">${ITEM_IDS.map((k) => `<li style="--c:${ITEMS[k].color}">${icon(k)}<div><b>${ITEMS[k].name}</b> ${ITEMS[k].desc} <em>Перезаряд: ${ITEMS[k].plus}</em></div></li>`).join("")}</ul></div></div>
      <h3>Прогресс</h3><div class="opts"><button data-do="wipe">${this.sure ? "Точно стереть всё?" : "Начать сначала"}</button></div>
      <p class="hint credits">«Разряд» — оригинальная игра. Машины, марки, трассы и музыка придуманы для неё. Текстуры, небо и растения: Poly Haven (CC0). Движок: Three.js (MIT). Шрифты: Sofia Sans (OFL).</p></div>`;
  }

  pause() {
    return `<div class="sheet"><h1>Пауза</h1><nav><button class="go" data-first data-do="resume"><b>Продолжить</b></button><button data-do="again"><b>Заново</b></button><button data-do="go:settings"><b>Настройки</b></button><button data-do="quit:main"><b>В меню</b></button></nav></div>`;
  }

  results(r) {
    const { race, me, event, got, gain, parts, was } = r;
    const unit = race.mode === "hunt" ? (c) => c.score : race.mode === "trial" ? () => race.passed : (c) => (c.finished && race.mode !== "elim" ? time(c.time) : c.out ? "выбыл" : race.mode === "elim" ? "остался" : "едет");
    const title = race.mode === "trial" ? `${race.passed} ворот` : me.place === 1 ? "Победа" : `${me.place}-е место`;
    return `<div class="sheet res"><h1 class="${me.place === 1 ? "win" : ""}">${title}</h1>
      ${event && !event.boss ? `<p class="got">${stars(got)}${got > was ? "<span>Новый результат</span>" : got < 3 ? `<span>До максимума: ${event.mode === "trial" ? event.stars[0] + " ворот" : event.mode === "hunt" ? event.stars[0] + " очков" : "1-е место"}</span>` : ""}</p>` : ""}
      ${r.prize ? `<p class="prize">Твоя новая машина: <b>${CAR[r.prize].name}</b></p>` : ""}
      ${r.opened?.length ? `<p class="prize">Открыто: <b>${r.opened.join(", ")}</b></p>` : ""}
      <div class="two"><div><table><tbody>${race.order.slice(0, 12).map((c) => `<tr class="${c === me ? "me" : ""}"><td>${c.place}</td><td>${c.name}</td><td>${c.spec.name}</td><td>${unit(c)}</td></tr>`).join("")}</tbody></table></div>
      <div><dl><div><dt>Лучший круг</dt><dd>${time(me.best)}</dd></div><div><dt>Попаданий</dt><dd>${me.hits}</dd></div><div><dt>Разбито соперников</dt><dd>${me.wrecks}</dd></div><div><dt>Аварий</dt><dd>${me.deaths}</dd></div></dl>
      <h3>Репутация +${gain}</h3><dl class="small">${parts.map(([a, b]) => `<div><dt>${a}</dt><dd>+${b}</dd></div>`).join("")}</dl>${this.rep()}</div></div>
      <nav class="row"><button class="go" data-first data-do="quit:${event ? "career" : "main"}"><b>Дальше</b></button><button data-do="again"><b>Ещё раз</b></button><button data-do="quit:garage"><b>Гараж</b></button></nav></div>`;
  }
}
export { EVENTS };
