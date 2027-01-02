import { clamp, lerp, rng, sat } from "./math.js";
import { ITEMS, ITEM_IDS } from "../data/items.js";

const SLOTS = 3;

/** Pickups on the road, what drivers carry, and everything they launch. */
export class Items {
  constructor(race, { density = 1, allowed = ITEM_IDS, seed = 5 } = {}) {
    this.race = race;
    this.r = rng(seed);
    this.allowed = allowed;
    this.pickups = [];
    this.shots = [];
    this.traps = [];
    this.walls = [];
    this.hold = new Map(race.cars.map((c) => [c, { list: [], sel: 0 }]));
    if (density > 0) this.#scatter(density);
  }

  of(car) {
    return this.hold.get(car)?.list ?? [];
  }
  selected(car) {
    return this.hold.get(car)?.sel ?? 0;
  }

  #scatter(density) {
    const { track } = this.race;
    const rows = Math.round((track.length / 230) * density);
    for (let i = 0; i < rows; i++) {
      const s = track.wrap(((i + 0.6) / rows) * track.length);
      const f = track.at(s);
      if (Math.abs(f.k) > 0.014) continue;
      const n = 3 + (i % 3);
      const span = Math.min(f.hw * 2 - 4, n * 3.4);
      const slant = this.r.range(-9, 9);
      for (let j = 0; j < n; j++) {
        const u = n > 1 ? j / (n - 1) - 0.5 : 0;
        this.pickups.push({ s: track.wrap(s + u * slant), d: u * span, type: this.#roll(), off: 0, id: this.pickups.length });
      }
    }
  }

  #roll() {
    let sum = 0;
    for (const k of this.allowed) sum += ITEMS[k].weight;
    let t = this.r() * sum;
    for (const k of this.allowed) if ((t -= ITEMS[k].weight) <= 0) return k;
    return this.allowed[0];
  }

  give(car, type, level = 1) {
    const h = this.hold.get(car);
    const same = h.list.find((x) => x.type === type && x.level === 1);
    if (same) {
      same.level = 2;
      if (type === "zalp") same.charges += 3;
      this.race.emit("merge", { car, item: type });
      return true;
    }
    if (h.list.length >= SLOTS) {
      car.energy = Math.min(100, car.energy + 15);
      return false;
    }
    h.list.push({ type, level, charges: type === "zalp" ? 3 * level : 1 });
    return true;
  }

  next(car, dir = 1) {
    const h = this.hold.get(car);
    if (h?.list.length) h.sel = (h.sel + dir + h.list.length) % h.list.length;
  }
  select(car, i) {
    this.hold.get(car).sel = i;
  }
  drop(car) {
    const h = this.hold.get(car);
    h.list.splice(h.sel, 1);
    h.sel = clamp(h.sel, 0, Math.max(0, h.list.length - 1));
  }

  /** Is something about to hit this car? */
  threat(car) {
    const { track } = this.race;
    return this.shots.some((p) => p.owner !== car && Math.abs(p.d - car.d) < 3 && Math.abs(track.gap(p.s, car.s)) < 45);
  }

  fire(car, back = false) {
    const { race } = this;
    const { track } = race;
    const h = this.hold.get(car);
    const it = h?.list[h.sel];
    if (!it || car.wreck > 0) return false;
    const lvl = it.level;
    const fwd = back ? -1 : 1;
    switch (it.type) {
      case "kometa": {
        const ahead = race.cars.filter((o) => o !== car && !o.out && o.wreck <= 0).map((o) => [track.gap(car.s, o.s) * fwd, o]).filter(([g]) => g > 2 && g < 420).sort((a, b) => a[0] - b[0]);
        for (let i = 0; i < lvl; i++) {
          this.shots.push({ kind: "kometa", owner: car, target: ahead[i]?.[1] ?? null, s: track.wrap(car.s + 3 * fwd), d: car.d + (lvl > 1 ? (i ? -1.4 : 1.4) : 0), dir: fwd, v: Math.max(car.vF * fwd + 38, 92), life: 5.5, h: 0.9, power: 30 });
        }
        break;
      }
      case "zalp": {
        const rel = car.yaw - car.loc.heading;
        this.shots.push({ kind: "zalp", owner: car, s: track.wrap(car.s + 2.6 * fwd), d: car.d, dir: fwd, v: Math.max(car.vF * fwd, 0) + 120, drift: Math.tan(clamp(rel, -0.6, 0.6)), life: 1.1, h: 0.7, power: 10 });
        race.emit("fire", { car, item: "zalp", back });
        if (--it.charges > 0) return true;
        this.drop(car);
        return true;
      }
      case "volna": {
        const R = lvl > 1 ? 18 : 12;
        for (const o of race.cars) {
          if (o === car || o.wreck > 0 || o.out) continue;
          const dx = o.x - car.x;
          const dz = o.z - car.z;
          const q = Math.hypot(dx, dz);
          if (q > R || Math.abs(o.y - car.y) > 4) continue;
          const k = 1 - (q / R) * 0.6;
          if (race.hurt(o, (lvl > 1 ? 26 : 18) * k, car, "volna")) o.knock((dx / q) * 11 * k, (dz / q) * 11 * k, lvl > 1 ? 5.5 * k : 2.2 * k, (this.r() - 0.5) * 3 * k);
        }
        this.shots = this.shots.filter((p) => p.owner === car || Math.hypot(track.gap(car.s, p.s), p.d - car.d) > R);
        this.traps = this.traps.filter((p) => Math.hypot(track.gap(car.s, p.s), p.d - car.d) > R);
        race.emit("wave", { car, radius: R });
        break;
      }
      case "kapkan": {
        const s = track.wrap(car.s + (back ? -5.5 : 48));
        const f = track.at(s);
        for (let i = 0; i < (lvl > 1 ? 3 : 1); i++) {
          const d = clamp(car.d + (lvl > 1 ? (i - 1) * 4 : 0), -f.wr + 1.2, f.wl - 1.2);
          this.traps.push({ s, d, owner: car, arm: 0.45, life: 45, r: 1.9 });
        }
        break;
      }
      case "forsazh":
        car.boostT = lvl > 1 ? 4.2 : 2.6;
        car.boostPower = lvl - 1;
        break;
      case "kupol":
        car.shield = lvl > 1 ? 11 : 7;
        car.mirror = lvl > 1;
        break;
      case "stena": {
        const leader = race.order.find((o) => o !== car && !o.out && o.wreck <= 0 && !o.finished);
        const base = back || !leader || car.place === 1 ? car.s - 14 : leader.s + 95 + leader.vF * 1.0;
        for (let i = 0; i < lvl; i++) {
          const s = track.wrap(base + i * 42 * (back ? -1 : 1));
          const f = track.at(s);
          this.walls.push({ s, gap: this.r.range(-f.hw + 3.5, f.hw - 3.5), width: 6.4, owner: car, t: 0, life: 9, hit: new Set() });
        }
        race.emit("wall", { car });
        break;
      }
      case "remont":
        car.hull = lvl > 1 ? car.maxHull : Math.min(car.maxHull, car.hull + car.maxHull * 0.45);
        if (lvl > 1) car.shield = Math.max(car.shield, 4);
        break;
    }
    race.emit("fire", { car, item: it.type, level: lvl, back });
    this.drop(car);
    return true;
  }

  step(dt) {
    const { race } = this;
    const { track } = race;
    for (const p of this.pickups) {
      if (p.off > 0) {
        p.off -= dt;
        if (p.off <= 0) p.type = this.#roll();
        continue;
      }
      for (const c of race.cars) {
        if (c.wreck > 0 || c.out || Math.abs(c.d - p.d) > 1.75 || Math.abs(track.gap(p.s, c.s)) > 2.6 || c.y - c.ground > 1.6) continue;
        const ok = this.give(c, p.type);
        p.off = 6;
        race.emit("pickup", { car: c, item: p.type, full: !ok, s: p.s, d: p.d });
        break;
      }
    }

    for (const p of this.shots) {
      p.life -= dt;
      const f = track.at(p.s, FR);
      if (p.kind === "kometa") {
        const t = p.target;
        if (t && !t.out && t.wreck <= 0) {
          const g = track.gap(p.s, t.s) * p.dir;
          if (g < -6) p.target = null;
          const e = clamp(1 - g / 170, 0.05, 1);
          p.d += clamp(t.d - p.d, -1, 1) * Math.min(1, Math.abs(t.d - p.d)) * lerp(3, 22, e) * dt;
          p.v = Math.max(p.v, t.vF * p.dir + 24);
        } else p.d = lerp(p.d, f.line, dt);
      } else {
        p.d += p.drift * p.v * p.dir * dt * (1 - sat(1 - p.life));
      }
      p.s = track.wrap(p.s + p.v * p.dir * dt * (1 / Math.max(0.5, 1 - f.k * p.d)));
      if (p.d > f.wl || p.d < -f.wr) {
        p.life = 0;
        race.emit("spark", { s: p.s, d: p.d, color: p.kind });
      }
      for (const o of race.cars) {
        if (p.life <= 0) break;
        if (o === p.owner || o.wreck > 0 || o.out || o.ghost > 0) continue;
        if (Math.abs(track.gap(p.s, o.s)) < 2.9 && Math.abs(o.d - p.d) < 1.55 && o.y - o.ground < 2.5) this.#strike(p, o);
      }
    }
    this.shots = this.shots.filter((p) => p.life > 0);

    for (const t of this.traps) {
      t.arm -= dt;
      t.life -= dt;
      if (t.arm > 0) continue;
      for (const o of race.cars) {
        if (o.wreck > 0 || o.out || o.ghost > 0 || Math.abs(track.gap(t.s, o.s)) > 2.8 || Math.abs(o.d - t.d) > t.r + 0.5 || o.y - o.ground > 1) continue;
        t.life = 0;
        race.emit("trap", { car: o, s: t.s, d: t.d });
        if (race.hurt(o, 15, t.owner, "kapkan")) {
          o.stun = 1.5;
          o.slow = 1.1;
          o.knock(-o.vx * 0.18, -o.vz * 0.18, 1.6, (this.r() < 0.5 ? -1 : 1) * 2.6);
        }
        break;
      }
    }
    this.traps = this.traps.filter((t) => t.life > 0);

    for (const w of this.walls) {
      w.t += dt;
      w.life -= dt;
      if (w.t < 0.5) continue;
      for (const o of race.cars) {
        if (o === w.owner || w.hit.has(o) || o.wreck > 0 || o.out || o.ghost > 0) continue;
        const g = track.gap(w.s, o.s);
        if (g < -2.4 || g > 2.4 + o.vF * dt) continue;
        w.hit.add(o);
        if (Math.abs(o.d - w.gap) < w.width / 2 - 0.5) {
          o.energy = Math.min(100, o.energy + 18);
          race.emit("thread", { car: o });
          continue;
        }
        race.emit("wallhit", { car: o, s: w.s, d: o.d });
        if (race.hurt(o, 20, w.owner, "stena")) {
          o.slow = 0.9;
          o.stun = 0.6;
          o.knock(-o.vx * 0.42, -o.vz * 0.42, 1.2, (this.r() - 0.5) * 2);
        }
      }
    }
    this.walls = this.walls.filter((w) => w.life > 0);
  }

  #strike(p, o) {
    const { race } = this;
    p.life = 0;
    if (o.shield > 0 && o.mirror && p.kind === "kometa") {
      this.shots.push({ ...p, owner: o, target: p.owner, dir: -p.dir, life: 4, v: 95 });
    }
    race.emit("boom", { s: p.s, d: p.d, car: o, kind: p.kind });
    if (!race.hurt(o, p.power, p.owner, p.kind)) return;
    const f = race.track.at(p.s, FR);
    if (p.kind === "kometa") o.knock(f.tx * 5 * p.dir, f.tz * 5 * p.dir, 5.2, (this.r() < 0.5 ? -1 : 1) * 3.4);
    else o.knock(f.tx * 2 * p.dir, f.tz * 2 * p.dir, 0, (o.d > p.d ? 1 : -1) * 1.1);
    if (p.kind === "kometa") o.stun = 0.8;
  }
}

const FR = {};
