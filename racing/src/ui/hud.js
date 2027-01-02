import { ICONS } from "../data/icons.js";
import { ITEMS, ITEM_IDS } from "../data/items.js";
import { clamp } from "../sim/math.js";

export const icon = (k, cls = "") => `<svg class="ico ${cls}" viewBox="0 0 64 64" aria-hidden="true"><path fill-rule="evenodd" d="${ICONS[k]}"/></svg>`;
export const time = (t) => (t > 0 ? `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, "0")}` : "–:––.––");
const el = (tag, cls, html = "") => {
  const e = document.createElement(tag);
  e.className = cls;
  e.innerHTML = html;
  return e;
};
const ARC = 251;

/** What one driver sees over the road. Only touches the page when a value changes. */
export class Hud {
  constructor(root, race, car, { split = null, touch = false } = {}) {
    this.race = race;
    this.car = car;
    this.was = {};
    const h = (this.root = el("div", `hud ${split ? "split " + split : ""} ${touch ? "touchy" : ""}`));
    h.innerHTML = `
      <div class="h-place"><b data-k="place">1</b><span data-k="of"></span></div>
      <div class="h-lap"><span data-k="lapname">Круг</span><b data-k="lap">1/3</b><em data-k="clock"></em></div>
      <ol class="h-list"></ol>
      <canvas class="h-map" width="360" height="360"></canvas>
      <div class="h-speed">
        <svg viewBox="0 0 200 200"><path class="trk" d="M36 152A80 80 0 1 1 164 152"/><path class="rpm" d="M36 152A80 80 0 1 1 164 152"/><path class="trk in" d="M54 139A60 60 0 1 1 146 139"/><path class="nrg" d="M54 139A60 60 0 1 1 146 139"/></svg>
        <b data-k="speed">0</b><span>км/ч</span><i data-k="gear">1</i>
      </div>
      <div class="h-hull"><div class="bar"><i></i></div><span>Броня</span></div>
      <div class="h-slots">${[0, 1, 2].map(() => `<div class="slot"><div class="in"></div></div>`).join("")}</div>
      <div class="h-feed"></div>
      <div class="h-big"></div>
      <div class="h-warn">Сзади!</div>
      <div class="h-wrong">Разворот</div>`;
    root.append(h);
    this.k = Object.fromEntries([...h.querySelectorAll("[data-k]")].map((e) => [e.dataset.k, e]));
    this.slots = [...h.querySelectorAll(".slot")];
    this.rpm = h.querySelector(".rpm");
    this.nrg = h.querySelector(".nrg");
    for (const [p, len] of [[this.rpm, 347], [this.nrg, 261]]) p.style.strokeDasharray = `0 ${len}`;
    this.hull = h.querySelector(".h-hull i");
    this.feed = h.querySelector(".h-feed");
    this.big = h.querySelector(".h-big");
    this.list = h.querySelector(".h-list");
    this.warn = h.querySelector(".h-warn");
    this.wrong = h.querySelector(".h-wrong");
    this.map = h.querySelector(".h-map");
    this.#track();
    this.timer = 0;
  }
  dispose() {
    this.root.remove();
  }

  set(k, v) {
    if (this.was[k] === v) return false;
    this.was[k] = v;
    if (this.k[k]) this.k[k].textContent = v;
    return true;
  }

  #track() {
    const t = this.race.track;
    let [x0, x1, z0, z1] = [1e9, -1e9, 1e9, -1e9];
    for (let i = 0; i < t.n; i++) {
      x0 = Math.min(x0, t.px[i]);
      x1 = Math.max(x1, t.px[i]);
      z0 = Math.min(z0, t.pz[i]);
      z1 = Math.max(z1, t.pz[i]);
    }
    const s = 300 / Math.max(x1 - x0, z1 - z0);
    const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    // Seen from above with x to the left, the same way the road bends on screen
    this.toMap = (x, z) => [180 - (x - cx) * s, 180 - (z - cz) * s];
    const c = document.createElement("canvas");
    c.width = c.height = 360;
    const g = c.getContext("2d");
    g.lineJoin = "round";
    for (const [w, col] of [[15, "rgba(10,12,16,.75)"], [8, "#f3f1ea"]]) {
      g.beginPath();
      for (let i = 0; i <= t.n; i += 4) g.lineTo(...this.toMap(t.px[i % t.n], t.pz[i % t.n]));
      g.closePath();
      g.lineWidth = w;
      g.strokeStyle = col;
      g.stroke();
    }
    const [a, b] = [this.toMap(t.px[0] + t.lx[0] * 32, t.pz[0] + t.lz[0] * 32), this.toMap(t.px[0] - t.lx[0] * 32, t.pz[0] - t.lz[0] * 32)];
    g.beginPath();
    g.moveTo(...a);
    g.lineTo(...b);
    g.lineWidth = 7;
    g.strokeStyle = "#ff5a1f";
    g.stroke();
    this.base = c;
  }

  #drawMap() {
    const g = this.map.getContext("2d");
    g.clearRect(0, 0, 360, 360);
    g.drawImage(this.base, 0, 0);
    for (const c of [...this.race.order].reverse()) {
      if (c.out || c === this.car) continue;
      const [x, y] = this.toMap(c.x, c.z);
      g.beginPath();
      g.arc(x, y, c.place === 1 ? 10 : 7.5, 0, 7);
      g.fillStyle = c.player ? "#7fe3ff" : c.place === 1 ? "#ffd23e" : "#2b3138";
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = "#f3f1ea";
      g.stroke();
    }
    const [x, y] = this.toMap(this.car.x, this.car.z);
    g.save();
    g.translate(x, y);
    g.rotate(Math.PI - -this.car.yaw + Math.PI);
    g.scale(-1, 1);
    g.beginPath();
    g.moveTo(0, -17);
    g.lineTo(12, 13);
    g.lineTo(0, 6);
    g.lineTo(-12, 13);
    g.closePath();
    g.fillStyle = "#ff5a1f";
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = "#fff";
    g.stroke();
    g.restore();
  }

  say(text, kind = "") {
    const e = el("div", "msg " + kind, text);
    this.feed.prepend(e);
    while (this.feed.children.length > 4) this.feed.lastChild.remove();
    setTimeout(() => e.classList.add("bye"), 2000);
    setTimeout(() => e.remove(), 2400);
  }
  shout(text, kind = "", ms = 1100) {
    this.big.innerHTML = `<div class="${kind}">${text}</div>`;
    clearTimeout(this.bigT);
    this.bigT = setTimeout(() => (this.big.innerHTML = ""), ms);
  }

  event(e) {
    const me = this.car;
    const nm = (c) => `<b>${c.player && c !== me ? c.name : c.name}</b>`;
    const it = (k) => `<span style="color:${ITEMS[k]?.color ?? "#fff"}">${ITEMS[k]?.name ?? ""}</span>`;
    switch (e.type) {
      case "count":
        return this.shout(e.n, "n" + e.n, 900);
      case "go":
        return this.shout("Газ!", "go", 900);
      case "launch":
        return e.car === me && this.say("Идеальный старт", "good");
      case "pickup":
        return e.car === me && e.full && this.say("Слоты заняты: +15 в Контур");
      case "merge":
        return e.car === me && this.say(`Перезаряд: ${it(e.item)} +`, "good");
      case "hurt":
        if (e.by === me && e.car !== me && ITEMS[e.cause]) this.say(`${it(e.cause)} → ${nm(e.car)}`, "hit");
        if (e.car === me && e.by && ITEMS[e.cause]) this.say(`${nm(e.by)} → ${it(e.cause)}`, "bad");
        return;
      case "blocked":
        if (e.car === me) this.say("Купол выдержал", "good");
        return e.by === me && this.say(`${nm(e.car)} под Куполом`);
      case "wreck":
        if (e.by === me && e.car !== me) this.say(`${nm(e.car)} разбит, +250`, "hit");
        return e.car === me && this.shout("Авария", "bad", 1500);
      case "graze":
        return e.car === me && this.say("Впритирку: +9 в Контур", "good");
      case "thread":
        return e.car === me && this.say("Точно в проём!", "good");
      case "lap":
        if (e.car !== me) return;
        if (e.lap === this.race.laps) this.shout("Последний круг", "", 1600);
        return this.say(`Круг ${time(e.time)}${e.time <= me.best ? " · лучший" : ""}`);
      case "gate":
        return e.car === me && this.say("Ворота пройдены", "good");
      case "out":
        if (e.car === me) return this.shout("Ты выбыл", "bad", 2000);
        return this.say(`${nm(e.car)} выбывает`);
      case "finish":
        return e.car === me && this.shout(this.race.mode === "trial" ? "Время вышло" : this.race.mode === "hunt" ? "Охота окончена" : e.place === 1 ? "Победа!" : `Финиш: ${e.place}-е место`, e.place === 1 ? "go" : "", 2600);
    }
  }

  update(dt) {
    const { race, car, k } = this;
    const live = race.cars.filter((c) => !c.out).length;
    this.set("place", car.place);
    this.set("of", `из ${race.mode === "elim" ? live : race.cars.length}`);
    const clock = race.mode === "elim" ? race.elimT : race.left;
    const names = { race: "Круг", duel: "Круг", elim: "До вылета", hunt: "Осталось", trial: "Осталось" };
    this.set("lapname", names[race.mode]);
    if (race.mode === "race" || race.mode === "duel") {
      this.set("lap", `${clamp(car.lap, 1, race.laps)}/${race.laps}`);
      this.set("clock", time(race.time));
    } else {
      this.set("lap", Math.max(0, clock).toFixed(1));
      k.lap.classList.toggle("hot", clock < 6);
      this.set("clock", race.mode === "hunt" ? `${car.score} очков` : race.mode === "trial" ? `Ворота: ${race.passed}` : car.place === live ? "Ты последний!" : "");
    }
    const kmh = Math.round(Math.abs(car.vF) * 3.6);
    this.set("speed", kmh);
    this.set("gear", car.vF < -1 ? "R" : car.gear);
    this.rpm.style.strokeDasharray = `${(347 * clamp(car.rpm, 0, 1)).toFixed(0)} 400`;
    this.rpm.classList.toggle("red", car.rpm > 0.93);
    this.nrg.style.strokeDasharray = `${((261 * car.energy) / 100).toFixed(0)} 400`;
    this.nrg.classList.toggle("on", car.boosting);
    const hp = Math.round((car.hull / car.maxHull) * 100);
    if (this.set("hp", hp)) {
      this.hull.style.transform = `scaleX(${hp / 100})`;
      this.hull.className = hp < 30 ? "low" : hp < 60 ? "mid" : "";
    }
    const items = race.items.of(car);
    const sel = race.items.selected(car);
    const key = items.map((i) => i.type + i.level + i.charges).join() + sel;
    if (this.was.items !== key) {
      this.was.items = key;
      this.slots.forEach((s, i) => {
        const it = items[i];
        s.className = `slot${it ? " full" : ""}${i === sel && it ? " sel" : ""}${it?.level > 1 ? " plus" : ""}`;
        s.style.setProperty("--c", it ? ITEMS[it.type].color : "transparent");
        s.firstElementChild.innerHTML = it ? icon(it.type) + (it.type === "zalp" ? `<u>${it.charges}</u>` : it.level > 1 ? "<u>+</u>" : "") + (i === sel ? `<small>${ITEMS[it.type].name}</small>` : "") : "";
      });
    }
    this.warn.classList.toggle("show", race.items.threat(car) && car.wreck <= 0);
    const bad = car.vF > 4 && Math.cos(car.yaw - car.loc.heading) < -0.3 && race.state === "race";
    this.wrongT = bad ? (this.wrongT ?? 0) + dt : 0;
    this.wrong.classList.toggle("show", this.wrongT > 1);
    this.timer -= dt;
    if (this.timer < 0) {
      this.timer = 0.12;
      this.#drawMap();
      // Neighbours in the order, not the whole field
      const at = race.order.indexOf(car);
      const from = clamp(at - 3, 0, Math.max(0, race.order.length - 7));
      const html = race.order.slice(from, from + 7).map((c) => `<li class="${c === car ? "me" : ""}${c.out ? " out" : ""}${c.wreck > 0 ? " wr" : ""}"><i>${c.place}</i>${c.name}${race.mode === "hunt" ? `<em>${c.score}</em>` : c === car || c.out ? "" : `<em>${gap(race, c, car)}</em>`}</li>`).join("");
      if (this.was.list !== html) {
        this.was.list = html;
        this.list.innerHTML = html;
      }
    }
  }
}

function gap(race, o, me) {
  const d = o.progress - me.progress;
  const v = Math.max(me.speed, o.speed, 15);
  return (d > 0 ? "−" : "+") + (Math.abs(d) / v).toFixed(1);
}
