import { CarSim, collideCars } from "./car.js";
import { Driver } from "./ai.js";
import { Items } from "./items.js";
import { clamp, lerp, rng, sat } from "./math.js";
import { CAR, CARS } from "../data/cars.js";

const DT = 1 / 120;
const NAMES = ["Вега", "Грач", "Сова", "Лис", "Зима", "Метеор", "Тень", "Искра", "Барс", "Клык", "Рысь", "Шторм", "Мак", "Юта", "Крот", "Нора"];

/** A whole event: the grid, laps, damage, items and the rules of each mode. Knows nothing of graphics. */
export class Race {
  /**
   * @param {object} o track, mode (race | elim | trial | hunt | duel), laps, players [{car, color, mods}], rivals, skill, seed
   */
  constructor(o) {
    this.o = o;
    this.track = o.track;
    this.mode = o.mode ?? "race";
    this.laps = this.mode === "trial" || this.mode === "hunt" ? 99 : o.laps ?? 3;
    this.r = rng(o.seed ?? 1);
    this.time = 0;
    this.state = "count";
    this.count = o.count ?? 3.6;
    this.events = [];
    this.acc = 0;
    this.ticks = 0;
    this.cars = [];
    this.players = [];
    this.#grid(o);
    this.items = new Items(this, { density: o.items ?? ({ hunt: 1.7, trial: 0.5 }[this.mode] ?? 1), allowed: this.mode === "trial" ? ["forsazh"] : undefined, seed: (o.seed ?? 1) + 9 });
    this.order = [...this.cars];
    this.#mode();
    this.#rank();
  }

  #grid({ players = [], rivals = 11, skill = 0.75, rivalCars }) {
    const total = players.length + rivals;
    const pool = rivalCars ?? CARS.map((c) => c.id);
    const names = [...NAMES].sort(() => this.r() - 0.5);
    let p = 0;
    let a = 0;
    for (let i = 0; i < total; i++) {
      const isPlayer = i >= total - players.length;
      const s = this.track.wrap(-9 - i * 6.4);
      const d = (i % 2 ? -1 : 1) * Math.min(this.track.at(s).hw * 0.45, 4);
      const who = isPlayer ? players[p++] : null;
      const spec = { ...CAR[who ? who.car : pool[a % pool.length]] };
      const car = new CarSim(this.track, spec, { s, d, id: i });
      car.lap = 0;
      car.hits = 0;
      car.wrecks = 0;
      car.deaths = 0;
      car.best = 0;
      car.score = 0;
      car.lapStart = 0;
      car.driftScore = 0;
      if (who) {
        car.player = who;
        car.name = who.name ?? "Вы";
        car.color = who.color ?? spec.colors[0];
        car.assist = who.assist ?? true;
        applyMods(car, who.mods ?? []);
        this.players.push(car);
      } else {
        car.name = names[a % names.length];
        car.color = spec.colors[(a * 3 + 1) % spec.colors.length];
        // Rivals in slower classes are brought up to the pace of the event.
        const pace = players[0] ? CAR[players[0].car].top : spec.top;
        car.pace = clamp(lerp(1, pace / spec.top, 0.8), 0.85, 1.25);
        const own = clamp(skill + this.r.range(-0.12, 0.10), 0.2, 1);
        car.pace *= lerp(0.875, 1.0, own);
        car.tune = car.pace;
        car.driver = new Driver(car, this, { skill: own, seed: i + (this.o.seed ?? 1) * 31, aggression: clamp(skill * 0.8 + this.r.range(-0.2, 0.2), 0.05, 1) });
        a++;
      }
      this.cars.push(car);
    }
  }

  #mode() {
    const L = this.track.length;
    if (this.mode === "elim") this.elimT = this.o.elimEvery ?? 28;
    if (this.mode === "hunt") this.left = this.o.seconds ?? 120;
    if (this.mode === "trial") {
      // Each stretch is worth the time a perfect lap needs for it, plus a margin that shrinks gate by gate
      const sp = this.players[0].spec;
      const v = this.track.speedProfile(sp.grip * 9.81 * 0.99, 16, sp.top);
      const N = 8;
      this.par = new Array(N).fill(0);
      for (let i = 0; i < v.length; i++) this.par[Math.min(N - 1, Math.floor((i / v.length) * N))] += this.track.ds / v[i];
      this.gates = Array.from({ length: N }, (_, i) => this.track.wrap(((i + 1) / N) * L));
      this.gate = 0;
      this.left = this.par[0] * 1.3 + 7;
      this.passed = 0;
    }
  }

  emit(type, data = {}) {
    this.events.push({ type, ...data });
  }

  /** Advance by real time in fixed steps. Returns the events since the last call. */
  advance(time) {
    this.acc = Math.min(this.acc + time, 0.12);
    while (this.acc >= DT) {
      this.acc -= DT;
      for (const c of this.cars) {
        c.ox = c.x;
        c.oy = c.y;
        c.oz = c.z;
        c.oyaw = c.yaw;
      }
      this.#tick(DT);
    }
    const e = this.events;
    this.events = [];
    return e;
  }

  /** Smooth pose between two fixed steps, for drawing at any frame rate. */
  pose(c, out = {}) {
    const t = this.acc / DT;
    const far = c.ox == null || Math.hypot(c.x - c.ox, c.z - c.oz) > 4;
    out.x = far ? c.x : lerp(c.ox, c.x, t);
    out.y = far ? c.y : lerp(c.oy, c.y, t);
    out.z = far ? c.z : lerp(c.oz, c.z, t);
    out.yaw = far ? c.yaw : c.oyaw + Math.atan2(Math.sin(c.yaw - c.oyaw), Math.cos(c.yaw - c.oyaw)) * t;
    return out;
  }

  #tick(dt) {
    if (this.state === "count") {
      const a = Math.ceil(this.count);
      this.count -= dt;
      if (Math.ceil(this.count) < a && this.count > 0) this.emit("count", { n: Math.ceil(this.count) });
      if (this.count <= 0) {
        this.state = "race";
        this.emit("go");
        for (const c of this.players) {
          // A well-timed launch: throttle pressed in the last moments of the countdown.
          if (c.launch > 0 && c.launch < 0.55) {
            c.boostT = 1.1;
            c.boostPower = 0;
            this.emit("launch", { car: c });
          }
        }
      }
      for (const c of this.players) c.launch = c.input.throttle > 0.5 ? (c.launch ?? 0) + dt : 0;
    } else this.time += dt;

    this.ticks++;
    const live = this.cars.filter((c) => !c.out);
    for (const c of live) {
      if (c.driver && (this.ticks + c.id) % 2 === 0) c.driver.think(dt * 2);
      if (this.state === "count") {
        c.input.throttle = Math.min(c.input.throttle, 1);
        const keep = c.input.throttle;
        c.input.throttle = 0;
        c.step(dt);
        c.input.throttle = keep;
        c.rpm = lerp(c.rpm, 0.2 + 0.7 * keep, 0.06);
        c.vx = c.vz = c.vF = 0;
        c.yawRate = 0;
        continue;
      }
      if (c.wreck > 0) {
        c.wreck -= dt;
        if (c.wreck <= 0) this.respawn(c, true);
      }
      c.step(dt);
      if (c.impact > 4) {
        this.emit("crash", { car: c, force: c.impact, wall: true });
        if (c.impact > 9) this.hurt(c, (c.impact - 8) * 1.3, null, "wall");
      }
      if (c.landed > 3) this.emit("land", { car: c, force: c.landed });
    }
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) this.#touch(live[i], live[j]);
    if (this.ticks % 6 === 0) for (const c of live) this.#air(c, live, dt * 6);
    if (this.state === "count") return;
    this.items.step(dt);
    for (const c of live) this.#lap(c);
    this.#rank();
    this.#catchUp();
    this.#rules(dt);
  }

  /** Slipstream behind a car, and a reward for passing within a hand's breadth. */
  #air(c, live, dt) {
    let d = 0;
    c.close ??= new Map();
    for (const o of live) {
      if (o === c || o.wreck > 0 || c.wreck > 0) continue;
      const g = this.track.gap(c.s, o.s);
      const side = Math.abs(o.d - c.d);
      if (g > 4.5 && g < 26 && side < 1.5 && c.vF > 30) d = Math.max(d, (1 - side / 1.5) * (1 - (g - 4.5) / 24));
      // Remember how close the cars came while side by side
      if (Math.abs(g) < 4 && c.vF - o.vF > 5 && c.vF > 28) c.close.set(o, Math.min(c.close.get(o) ?? 9, side));
      else if (c.close.has(o)) {
        const m = c.close.get(o);
        c.close.delete(o);
        if (g < -3 && m < 2.75 && !(c.bumped > this.time - 1)) {
          c.energy = Math.min(100, c.energy + 9);
          c.score += 15;
          this.emit("graze", { car: c, other: o });
        }
      }
    }
    c.draft = lerp(c.draft, sat(d * 1.6), 1 - Math.exp(-dt * 3));
  }

  #touch(a, b) {
    const v = collideCars(a, b);
    if (v < 1.5) return;
    a.bumped = b.bumped = this.time;
    this.emit("crash", { car: a, other: b, force: v, at: a.hitPoint });
    if (v < 7) return;
    // The heavier and the faster one comes out better.
    const pa = a.spec.mass * (1 + 0.02 * Math.max(0, a.speed - b.speed));
    const pb = b.spec.mass * (1 + 0.02 * Math.max(0, b.speed - a.speed));
    const k = (v - 6) * 1.5;
    this.hurt(a, k * (pb / (pa + pb)), b, "ram");
    this.hurt(b, k * (pa / (pa + pb)), a, "ram");
  }

  /** Damage a car. Returns false when a shield took it. */
  hurt(car, amount, by, cause) {
    if (car.wreck > 0 || car.ghost > 0 || car.out) return false;
    if (car.shield > 0 && cause !== "wall" && cause !== "ram") {
      car.shield = Math.min(car.shield, 0.25);
      car.energy = Math.min(100, car.energy + 20);
      this.emit("blocked", { car, by, cause });
      return false;
    }
    if (cause === "ram" || cause === "wall") amount *= car.tough ?? 1;
    if (this.state === "done" && car.player) return true;
    car.hull -= amount;
    this.emit("hurt", { car, by, cause, amount });
    if (by && by !== car && cause !== "ram") {
      by.hits++;
      by.score += cause === "zalp" ? 40 : 100;
      by.energy = Math.min(100, by.energy + 12);
    }
    if (car.hull <= 0) {
      car.hull = 0;
      car.wreck = 2.1;
      car.deaths++;
      car.drifting = false;
      car.knock(0, 0, 6.5, this.r.range(-5, 5));
      if (by && by !== car) {
        by.wrecks++;
        by.score += 250;
      }
      this.emit("wreck", { car, by, cause });
    }
    return true;
  }

  respawn(car, fresh = false) {
    const d = clamp(car.loc.line, -5, 5);
    car.putOn(car.s, d, 20);
    car.reset();
    car.ghost = 1.6;
    if (fresh) car.hull = car.maxHull * 0.7;
    this.emit("respawn", { car });
  }

  #lap(c) {
    const L = this.track.length;
    const prev = c.prevS ?? c.s;
    c.prevS = c.s;
    if (prev > L * 0.75 && c.s < L * 0.25) {
      c.lap++;
      if (c.lap > 1) {
        const t = this.time - c.lapStart;
        if (!c.best || t < c.best) c.best = t;
        c.lastLap = t;
      }
      c.lapStart = this.time;
      if (c.lap > this.laps && !c.finished) this.#finish(c);
      else if (c.lap > 1) this.emit("lap", { car: c, lap: c.lap, time: c.lastLap });
    } else if (prev < L * 0.25 && c.s > L * 0.75) c.lap--;
    c.progress = (c.lap - 1) * L + c.s;
  }

  #finish(c) {
    c.finished = true;
    c.time = this.time;
    c.finalPlace = this.cars.filter((o) => o.finished).length;
    this.emit("finish", { car: c, place: c.finalPlace });
    if (c.player) this.#retire(c);
  }

  /** The player's part is over: the car drives itself while results are shown. */
  #retire(c) {
    c.driver ??= new Driver(c, this, { skill: 0.7, seed: 3 });
    c.assist = false;
    if (this.players.every((p) => p.finished || p.out)) {
      this.state = "done";
      this.#rank();
      this.emit("done");
    }
  }

  #rank() {
    for (const c of this.cars) c.progress ??= -this.track.length + c.s;
    const key = (c) => (c.out ? -1e9 + (c.outAt ?? 0) : c.finished ? 1e9 - c.finalPlace : this.mode === "hunt" ? c.score * 1e4 + c.progress * 0.001 : c.progress);
    this.order.sort((a, b) => key(b) - key(a));
    this.order.forEach((c, i) => {
      if (c.player && c.place && i + 1 !== c.place && this.state === "race") this.emit("place", { car: c, place: i + 1, up: i + 1 < c.place });
      c.place = i + 1;
    });
  }

  /** Keep the pack together without making it obvious. */
  #catchUp() {
    const lead = this.players.reduce((m, p) => Math.max(m, p.progress), -1e9);
    for (const c of this.cars) {
      if (!c.driver || c.player) continue;
      const g = c.progress - lead;
      const k = g > 40 ? 1 - 0.10 * sat((g - 40) / 240) : g < -40 ? 1 + 0.06 * c.driver.skill * sat((-g - 40) / 260) : 1;
      c.tune = lerp(c.tune, c.pace * k, 0.004);
    }
  }

  #rules(dt) {
    if (this.state === "done") return;
    if (this.mode === "elim") {
      this.elimT -= dt;
      if (this.elimT <= 0) {
        this.elimT = this.o.elimEvery ?? 28;
        const last = [...this.order].reverse().find((c) => !c.out && !c.finished);
        if (last) {
          last.out = true;
          last.outAt = this.time;
          last.finalPlace = this.cars.filter((c) => !c.out).length + 1;
          this.emit("out", { car: last });
          if (last.player) this.#retire(last);
        }
        const rest = this.cars.filter((c) => !c.out);
        if (rest.length === 1 && !rest[0].finished) this.#finish(rest[0]);
      }
    }
    if (this.mode === "hunt") {
      this.left -= dt;
      if (this.left <= 0) for (const c of [...this.order]) if (!c.finished) this.#finish(c);
    }
    if (this.mode === "trial") {
      const c = this.players[0];
      this.left -= dt;
      const g = this.track.gap(c.s, this.gates[this.gate]);
      if (g < 0 && g > -40) {
        this.gate = (this.gate + 1) % this.gates.length;
        this.passed++;
        this.left += this.par[this.gate] * (this.o.tight ?? 1) * Math.max(0.5, 1.22 - this.passed * 0.02);
        this.emit("gate", { car: c, left: this.left });
      }
      if (this.left <= 0 && !c.finished) {
        this.left = 0;
        this.#finish(c);
      }
    }
  }

  /** Traps and barriers that a driver should steer around. */
  hazardAhead(car, dist) {
    let best = null;
    let bg = dist;
    for (const t of this.items.traps) {
      const g = this.track.gap(car.s, t.s);
      if (g > 3 && g < bg && Math.abs(t.d - car.d) < t.r + 1.6) {
        bg = g;
        best = t;
      }
    }
    for (const w of this.items.walls) {
      const g = this.track.gap(car.s, w.s);
      if (w.owner !== car && g > 3 && g < bg) {
        bg = g;
        best = w;
      }
    }
    return best;
  }
}

/** Mods are small passive perks bought in the garage. */
export function applyMods(car, mods) {
  const s = car.spec;
  for (const m of mods) {
    if (m === "armor") {
      car.maxHull = Math.round(s.hull * 1.25);
      car.hull = car.maxHull;
    }
    if (m === "circuit") car.energy = 100;
    if (m === "drift") s.drift = Math.min(1, s.drift + 0.25);
    if (m === "grip") s.grip *= 1.06;
    if (m === "engine") s.power *= 1.07;
    if (m === "bumper") car.tough = 0.45;
  }
}
