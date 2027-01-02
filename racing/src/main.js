import * as THREE from "three";
import { CARS, CAR } from "./data/cars.js";
import { CAR_LEVEL, EVENTS, MODES, MODS, levelOf } from "./data/career.js";
import { TRACK } from "./data/tracks/index.js";
import { Audio } from "./audio/audio.js";
import { Session } from "./game/session.js";
import { CarView, loadCar } from "./gfx/cars3d.js";
import { Engine } from "./gfx/engine.js";
import { pending } from "./gfx/materials.js";
import { World } from "./gfx/world.js";
import { Track } from "./sim/track.js";
import { Input } from "./ui/input.js";
import { Menu } from "./ui/menu.js";
import { lookOf, save, store } from "./ui/save.js";

const $ = (id) => document.getElementById(id);
const TIPS = [
  "Два одинаковых бонуса в слотах сливаются в усиленный.", "Держи занос: он заряжает Контур.", "Стену можно проехать насквозь, если попасть в проём. Ещё и Контур подзарядится.", "Нажми газ в последние полсекунды отсчёта: старт будет быстрее.",
  "Капкан назад спасает от того, кто висит на хвосте.", "Купол гасит один удар. Не держи его до финиша.", "Волна сбивает летящую в тебя Комету.", "Тяжёлые машины выигрывают в столкновениях.",
];
const params = new URLSearchParams(location.search);

class App {
  constructor() {
    this.engine = new Engine($("view"));
    this.input = new Input();
    this.audio = new Audio();
    this.menu = new Menu($("menu"), this);
    this.keyboard = !matchMedia("(pointer: coarse)").matches;
    this.time = 0;
    this.avg = 1 / 60;
    this.slow = 0;
    this.applySettings();
    this.#touch();
    document.addEventListener("visibilitychange", () => document.hidden && this.session && !this.session.told && this.pause());
  }

  async start() {
    this.#progress();
    $("view").addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.manual = true;
      $("load").className = "on";
      $("load").innerHTML = "<b>Видеокарта сбросилась</b><p>Прогресс сохранён. Обнови страницу, чтобы продолжить.</p>";
    });
    try {
      await this.#world("city", false);
      await this.showCar(save.car);
      await document.fonts?.ready;
      this.#loading(false);
      this.menu.show("main");
      this.last = performance.now();
      requestAnimationFrame((t) => this.#loop(t));
    } catch (e) {
      console.error(e);
      $("load").innerHTML = `<b>Не получилось запустить</b><p>${e.message?.includes("WebGL") ? "Браузер не дал доступ к WebGL2. Обнови браузер или включи аппаратное ускорение." : "Обнови страницу. Если не поможет, открой игру в другом браузере."}</p>`;
    }
  }

  #loading(on, title = "", sub = "") {
    const l = $("load");
    l.className = on ? "on" : "";
    if (!on) return;
    l.innerHTML = `<b>${title}</b><p>${sub}</p><i><u></u></i>`;
    this.#progress();
  }

  /** The bar follows files that have really arrived. */
  #progress() {
    const bar = $("load").querySelector("u");
    const seen = new Set();
    let done = 0;
    const tick = () => {
      if (!bar?.isConnected || !$("load").classList.contains("on")) return;
      for (const p of pending) if (!seen.has(p)) {
        seen.add(p);
        p.then(() => done++);
      }
      bar.style.width = `${Math.round((100 * done) / Math.max(seen.size, 6))}%`;
      setTimeout(tick, 90);
    };
    tick();
  }

  async #world(id, reverse) {
    const key = id + (reverse ? "-r" : "");
    if (this.worldKey === key) return;
    this.#clearCar();
    this.world?.dispose();
    const track = new Track({ ...TRACK[id], reverse });
    this.world = new World(track, TRACK[id].theme);
    this.worldKey = key;
    this.engine.setWorld(this.world, TRACK[id].theme);
    await Promise.all(pending);
  }

  /* ---------------- the car behind the menu ---------------- */
  #clearCar() {
    if (!this.view) return;
    this.engine.cars.remove(this.view.group);
    this.engine.glass.remove(this.view.glass);
    this.engine.under.remove(this.view.shadow);
    this.view.dispose();
    this.view = null;
  }

  async showCar(id) {
    const job = (this.job = {});
    const model = await loadCar(id);
    if (job !== this.job || this.session) return;
    this.#clearCar();
    const look = lookOf(id);
    const v = (this.view = new CarView(model, { paint: CAR[id].colors[look.color], paint2: look.color === 0 ? "#efece4" : "#17191d", livery: look.livery, rim: look.rim, metal: id === "luna" ? 0.12 : 0.38 }));
    const t = this.world.t;
    const s = 64;
    const p = t.point(s, 0.5);
    const f = t.at(s);
    this.spot = new THREE.Vector3(p.x, p.y, p.z);
    this.spotYaw = p.heading;
    const up = { x: f.ux, y: f.uy, z: f.uz };
    v.pose({ ...p, yaw: p.heading, up, steer: 0.32 });
    v.poseShadow(p.y, p.x, p.z, p.heading, up, 0);
    v.u.uLamp.value.set(1, 1, 0, 0);
    v.u.uDirt.value = 0.05;
    v.u.uMask.value = 0;
    this.engine.cars.add(v.group);
    this.engine.glass.add(v.glass);
    this.engine.under.add(v.shadow);
    this.cam ??= new THREE.PerspectiveCamera(32, 1.7, 0.1, 3000);
    const focus = new THREE.Vector3(p.x, p.y + 1, p.z);
    if (!this.ready) {
      await this.engine.prepare(focus);
      this.ready = this.worldKey;
    } else if (this.ready !== this.worldKey) {
      await this.engine.prepare(focus);
      this.ready = this.worldKey;
    }
  }

  #menuFrame(dt) {
    if (!this.view) return;
    this.time += dt;
    const g = this.menu.name === "garage";
    this.zoom = THREE.MathUtils.lerp(this.zoom ?? 1, g ? 1 : 0, 1 - Math.exp(-dt * 3));
    const el = this.engine.r.domElement;
    const wide = el.clientWidth / el.clientHeight;
    const far = wide < 1 ? 1.9 : 1;
    const a = this.spotYaw + 0.62 + Math.sin(this.time * 0.11) * 0.42 + this.zoom * Math.sin(this.time * 0.16) * 0.9;
    const d = (9.4 - this.zoom * 0.9) * far;
    const c = this.cam;
    c.position.set(this.spot.x + Math.sin(a) * d, this.spot.y + 1.15 + this.zoom * 0.35, this.spot.z + Math.cos(a) * d);
    c.lookAt(this.spot.x, this.spot.y + 0.72, this.spot.z);
    // Leave room for the text: shift the picture, not the car
    const sh = wide < 1 ? [0, 0.20] : g ? [this.menu.root.clientWidth > 900 ? 0.10 : 0, 0.02] : this.menu.name === "main" ? [-0.19, 0.03] : [-0.1, 0];
    c.setViewOffset(1000, 1000, sh[0] * 1000, sh[1] * 1000, 1000, 1000);
    const w = this.spotYaw;
    const f = [Math.sin(w), Math.cos(w)];
    this.engine.setLights([], [{ x: this.spot.x + f[0] * 2, y: this.spot.y + 0.65, z: this.spot.z + f[1] * 2, dx: f[0], dy: -0.05, dz: f[1], power: 8 }]);
    Object.assign(this.engine.look, { uFade: Math.max(0, this.engine.look.uFade - dt * 2), uHit: 0, blur: 0, uCA: 0.003 });
    this.engine.render([{ camera: c, focus: new THREE.Vector3(this.spot.x, this.spot.y + 1, this.spot.z) }], dt);
    this.audio.menuTick(dt);
  }

  /* ---------------- races ---------------- */
  player(extra = {}) {
    const look = lookOf(save.car);
    return { car: save.car, name: "Вы", color: CAR[save.car].colors[look.color], look: { ...look, paint2: look.color === 0 ? "#efece4" : "#17191d" }, mods: save.mods, assist: save.set.assist, ...extra };
  }

  startEvent(id) {
    const e = EVENTS[id];
    this.event = e;
    return this.launch(e.track, e.reverse, {
      mode: e.mode === "duel" ? "duel" : e.mode, laps: e.laps, rivals: e.mode === "trial" ? 0 : e.rivals, skill: e.skill, rivalCars: e.pool, seconds: e.seconds, elimEvery: e.elimEvery, tight: e.tight,
      players: [this.player()], seed: (Date.now() % 9973) + 1, boss: e.boss,
    }, `${e.name}. ${MODES[e.mode].rule}`);
  }

  startQuick(q) {
    this.event = null;
    const players = [this.player()];
    if (q.two) {
      const other = CARS.filter((c) => this.menu.open(c.id) && c.id !== save.car);
      const c = other.sort((a, b) => Math.abs(a.top - CAR[save.car].top) - Math.abs(b.top - CAR[save.car].top))[0] ?? CAR[save.car];
      players[0].name = "Игрок 1";
      players.push({ car: c.id, name: "Игрок 2", color: c.colors[1], look: { livery: 1, rim: 1, paint2: "#15171a" }, mods: [], assist: save.set.assist });
    }
    const mode = q.two && q.mode === "trial" ? "race" : q.mode;
    const cls = CAR[save.car].top;
    return this.launch(q.track, q.reverse, {
      mode, laps: q.laps, rivals: mode === "trial" ? 0 : mode === "duel" ? (q.two ? 0 : 1) : q.rivals, skill: Menu.skill(q.level), players, seed: (Date.now() % 9973) + 1, seconds: 120, elimEvery: 24,
      rivalCars: CARS.filter((c) => Math.abs(c.top - cls) < 14).map((c) => c.id),
    }, MODES[mode].rule);
  }

  async launch(track, reverse, setup, sub) {
    this.again_ = [track, reverse, setup, sub];
    this.audio.unlock();
    this.menu.hide();
    this.#loading(true, TRACK[track].name, `${sub}<br><span>${TIPS[Math.floor(Math.random() * TIPS.length)]}</span>`);
    await new Promise((r) => setTimeout(r, 60));
    this.session?.dispose();
    this.session = null;
    this.#clearCar();
    $("hud").classList.remove("off");
    try {
      await this.#world(track, !!reverse);
      const s = new Session({ engine: this.engine, world: this.world, input: this.input, audio: this.audio, hudRoot: $("hud"), setup, settings: save.set, onEnd: (r) => this.#end(r) });
      if (setup.boss) s.race.cars.find((c) => !c.player).name = setup.boss;
      await s.load();
      this.ready = this.worldKey;
      this.session = s;
      this.paused = false;
      this.input.grab = true;
      this.audio.startRace(s.race, TRACK[track].theme);
      this.#hints();
      $("touch").classList.toggle("on", this.input.touch.on);
    } catch (e) {
      console.error(e);
      await this.quit("main");
    }
    this.#loading(false);
    this.last = performance.now();
  }

  /** Controls, shown over the first two races. */
  #hints() {
    $("hints")?.remove();
    save.seen.races = (save.seen.races ?? 0) + 1;
    store();
    if (save.seen.races > 2) return;
    const t = this.input.touch.on;
    const pad = this.input.pads?.length;
    const list = t ? [["Слева", "руль"], ["Занос", "копит Контур"], ["Контур", "рывок"], ["Бонус", "удар вперёд"]] : pad ? [["RT", "газ"], ["B", "занос, копит Контур"], ["A", "Контур, рывок"], ["X", "бонус вперёд"], ["Y", "бонус назад"]] : [["W A S D", "газ и руль"], ["Пробел", "занос, копит Контур"], ["Shift", "Контур, рывок"], ["E", "бонус вперёд"], ["Q", "бонус назад"]];
    const d = document.createElement("div");
    d.id = "hints";
    d.innerHTML = list.map(([a, b]) => `<div><b>${a}</b>${b}</div>`).join("");
    $("hud").append(d);
    setTimeout(() => d.classList.add("bye"), 13000);
    setTimeout(() => d.remove(), 14000);
  }

  #end(race) {
    $("hints")?.remove();
    const me = race.players[0];
    const e = this.event;
    const parts = [];
    const n = race.cars.length;
    const put = (t, v) => v > 0 && parts.push([t, Math.round(v)]);
    if (race.mode === "trial") put("Ворота", race.passed * 14);
    else if (race.players.length < 2) put("Место", Math.round((260 * (n - me.place + 1)) / n) + (me.place === 1 ? 90 : 0));
    put("Попадания", me.hits * 12);
    put("Разбитые соперники", me.wrecks * 30);
    if (!me.deaths && race.mode !== "trial") put("Ни одной аварии", 40);
    let got = 0;
    const was = e ? save.stars[e.id] ?? 0 : 0;
    const out = { race, me, event: e, parts, was };
    const before = levelOf(save.rep);
    if (e && !e.boss) {
      const v = e.mode === "trial" ? race.passed : e.mode === "hunt" ? me.score : me.place;
      got = e.mode === "trial" || e.mode === "hunt" ? e.stars.filter((x) => v >= x).length : e.stars.filter((x) => v <= x).length;
      if (got > was) put("Новые разряды", (got - was) * 120);
      save.stars[e.id] = Math.max(was, got);
    }
    if (e?.boss && me.place === 1) {
      save.stars[e.id] = 1;
      if (!save.won.includes(e.prize)) {
        save.won.push(e.prize);
        out.prize = e.prize;
        put("Победа в дуэли", 400);
      }
    }
    out.got = got;
    out.gain = parts.reduce((s, p) => s + p[1], 0);
    save.rep += out.gain;
    const after = levelOf(save.rep);
    out.opened = [...CARS.filter((c) => CAR_LEVEL[c.id] > before && CAR_LEVEL[c.id] <= after && !save.won.includes(c.id)).map((c) => c.name), ...Object.values(MODS).filter((m) => m.level > before && m.level <= after).map((m) => `мод «${m.name}»`)];
    store();
    this.input.grab = false;
    $("touch").classList.remove("on");
    $("hud").classList.add("off");
    this.menu.show("results", out);
  }

  pause() {
    if (!this.session || this.session.told || this.paused) return;
    this.paused = true;
    this.input.grab = false;
    this.audio.hush(true);
    this.menu.show("pause");
  }
  resume() {
    this.paused = false;
    this.input.grab = true;
    this.input.hits.clear();
    this.menu.hide();
    this.audio.hush(false);
    this.last = performance.now();
  }
  again() {
    $("hud").classList.remove("off");
    this.audio.hush(false);
    return this.launch(...this.again_);
  }
  async quit(screen = "main") {
    $("hints")?.remove();
    this.session?.dispose();
    this.session = null;
    this.paused = false;
    this.input.grab = false;
    $("hud").classList.remove("off");
    $("touch").classList.remove("on");
    this.audio.hush(false);
    this.menu.view = null;
    this.ready = null;
    await this.showCar(save.car);
    this.menu.stack = screen === "main" ? [] : [["main"]];
    this.menu.show(screen);
  }

  /* ---------------- settings and frame loop ---------------- */
  applySettings() {
    const s = save.set;
    const coarse = matchMedia("(pointer: coarse)").matches;
    const q = params.get("q") ?? (s.quality === "auto" ? this.auto ?? (coarse ? "low" : "high") : s.quality);
    if (q !== this.engine.qName) this.engine.setQuality(q);
    this.engine.post.opts.blur = s.blur && this.engine.q.blur;
    if (!s.dyn) this.engine.dyn = 1;
    this.audio?.volume(s.music, s.sfx);
    for (const c of this.session?.cams ?? []) c.shakeGain = s.shake;
    for (const p of this.session?.race.players ?? []) p.assist = s.assist && !p.driver;
  }

  /** Trade sharpness for smoothness, then whole quality steps if that is not enough. */
  #tune(dt) {
    if (dt > 0.25 || this.warm > 0) {
      this.warm = Math.max(0, (this.warm ?? 0) - dt);
      return;
    }
    this.avg += (dt - this.avg) * 0.04;
    this.tuneT = (this.tuneT ?? 0) + dt;
    if (!save.set.dyn || this.tuneT < 0.6) return;
    this.tuneT = 0;
    const e = this.engine;
    if (this.avg > 1 / 50) e.dyn = Math.max(0.6, e.dyn - 0.06);
    else if (this.avg < 1 / 57 && e.dyn < 1) e.dyn = Math.min(1, e.dyn + 0.02);
    this.slow = this.avg > 1 / 42 && e.dyn <= 0.61 ? this.slow + 1 : 0;
    if (this.slow > 4 && save.set.quality === "auto" && !params.get("q")) {
      const down = { ultra: "high", high: "medium", medium: "low" }[e.qName];
      this.slow = 0;
      if (down) {
        this.auto = down;
        e.dyn = 0.85;
        this.warm = 1;
        this.applySettings();
      }
    }
  }

  #loop(t) {
    requestAnimationFrame((n) => this.#loop(n));
    const dt = Math.min((t - this.last) / 1000, 0.5);
    this.last = t;
    if (dt <= 0) return;
    if (this.manual) return;
    this.step(dt);
    this.#tune(dt);
  }

  step(dt) {
    if (this.session) {
      if (this.paused) {
        this.#padMenu();
        return;
      }
      this.session.frame(dt);
      if (this.session?.wantPause) {
        this.session.wantPause = false;
        this.pause();
      }
      if (this.session?.told) this.#padMenu();
    } else {
      this.#menuFrame(dt);
      this.#padMenu();
      this.input.flush();
    }
  }

  /** Menus by gamepad. */
  #padMenu() {
    if (!this.menu.name) return;
    this.input.poll();
    const h = this.input.padHits[0];
    const y = this.input.pads?.[0]?.axes[1] ?? 0;
    if (h.has(12) || (y < -0.6 && !this.padY)) this.menu.move(0, -1);
    if (h.has(13) || (y > 0.6 && !this.padY)) this.menu.move(0, 1);
    this.padY = Math.abs(y) > 0.5;
    if (h.has(14)) this.menu.move(-1, 0);
    if (h.has(15)) this.menu.move(1, 0);
    if (h.has(0)) document.activeElement?.click?.();
    if (h.has(1)) this.menu.name === "pause" ? this.resume() : this.menu.stack.length && this.menu.back();
    if (h.has(9) && this.menu.name === "pause") this.resume();
    this.input.padHits.forEach((x) => x.clear());
  }

  fullscreen() {
    const d = document;
    (d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen?.())?.catch?.(() => {});
  }

  #touch() {
    const t = this.input.touch;
    const box = $("touch");
    t.on = matchMedia("(pointer: coarse)").matches;
    addEventListener("touchstart", () => {
      if (!t.on) {
        t.on = true;
        if (this.session) box.classList.add("on");
      }
    }, { passive: true, once: true });
    const pad = box.querySelector(".steer");
    const knob = pad.firstElementChild;
    let id = null;
    let x0 = 0;
    const move = (e) => {
      if (e.pointerId !== id) return;
      const d = THREE.MathUtils.clamp((e.clientX - x0) / 62, -1, 1);
      t.steer = -Math.sign(d) * Math.abs(d) ** 1.3;
      knob.style.transform = `translate(${d * 46}px)`;
    };
    pad.addEventListener("pointerdown", (e) => {
      id = e.pointerId;
      x0 = e.clientX;
      pad.setPointerCapture(id);
      const r = pad.getBoundingClientRect();
      knob.style.left = e.clientX - r.left + "px";
      knob.style.top = e.clientY - r.top + "px";
    });
    pad.addEventListener("pointermove", move);
    for (const k of ["pointerup", "pointercancel"]) pad.addEventListener(k, (e) => {
      if (e.pointerId !== id) return;
      id = null;
      t.steer = 0;
      knob.style.transform = "";
    });
    for (const b of box.querySelectorAll("button")) {
      const k = b.dataset.t;
      b.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        if (k in t) t[k] = true;
        else this.input.taps.add(k);
      });
      for (const u of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(u, () => k in t && (t[k] = false));
    }
  }
}

const app = (window.app = new App());
app.start();
