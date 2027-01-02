import { angleDiff, clamp, lerp, rng, sat, smooth } from "./math.js";
import { G } from "./car.js";

/** Drives one car along the racing line, around others, and uses what it picks up. */
export class Driver {
  constructor(car, race, { skill = 0.8, seed = 1, aggression = 0.5 } = {}) {
    this.car = car;
    this.race = race;
    this.skill = skill;
    this.aggression = aggression;
    this.r = rng(seed * 7919 + 13);
    this.lane = this.r.range(-1, 1);
    this.laneT = 0;
    this.side = 0;
    this.fireT = this.r.range(3, 7);
    this.stuck = 0;
    this.noise = 0;
    const spec = car.spec;
    this.profile = race.track.speedProfile(spec.grip * G * lerp(0.78, 0.93, skill), lerp(11, 15.5, skill), spec.top * 1.35);
    this.f = {};
  }

  think(dt) {
    const { car, race } = this;
    const track = race.track;
    const inp = car.input;
    if (car.wreck > 0 || race.state === "count") {
      inp.throttle = race.state === "count" ? 0.4 : 0;
      inp.brake = race.state === "count" ? 1 : 0;
      inp.steer = 0;
      return;
    }
    const v = Math.max(car.vF, 0);
    this.laneT -= dt;
    if (this.laneT < 0) {
      this.laneT = this.r.range(2, 6);
      this.lane = this.r.range(-1, 1);
      this.noise = this.r.range(-1, 1) * (1 - this.skill);
    }

    const look = 7 + v * 0.52;
    const f = track.at(car.s + look, this.f);
    const curvy = smooth(0.002, 0.012, Math.abs(f.lineK));
    let d = f.line + this.lane * lerp(3.2, 0.8, curvy) + this.noise * 2;

    // Head for a pickup, or leave the line of a trap
    const pick = this.#wanted();
    if (pick != null) d = lerp(d, pick, lerp(0.9, 0.5, curvy));
    const danger = race.hazardAhead(car, 12 + v * 1.1);
    if (danger) d = danger.gap != null ? danger.gap : danger.d + (car.d > danger.d ? 1 : -1) * (danger.r + 2.2);

    // Overtake: pick the emptier side of the car ahead
    let brakeFor = 99;
    for (const o of race.cars) {
      if (o === car || o.wreck > 0) continue;
      const g = track.gap(car.s, o.s);
      if (g < 1 || g > 9 + v * 0.45) continue;
      const dl = o.d - car.d;
      const close = v - o.vF;
      if (Math.abs(dl) < 2.5 && close > -2) {
        if (!this.side || Math.abs(dl) > 1.2) this.side = o.d > (f.wl - f.wr) / 2 + 0.3 * Math.sign(car.d - o.d) ? -1 : 1;
        d = o.d + this.side * 2.7;
        if (g < 6 && close > 2) brakeFor = Math.max(4, o.vF + 1.5);
      }
    }
    const room = 1.25;
    d = clamp(d, -f.wr + room, f.wl - room);

    const tx = f.px + f.lx * d;
    const tz = f.pz + f.lz * d;
    const err = angleDiff(car.yaw, Math.atan2(tx - car.x, tz - car.z));
    const grip = car.spec.grip * G;
    const maxYaw = Math.min(Math.max(v, 1) * 0.24, grip / Math.max(v, 1));
    const wantYaw = (2 * v * Math.sin(err)) / look;
    inp.steer = clamp(wantYaw / Math.max(maxYaw, 0.05), -1, 1);

    const i = Math.floor(track.wrap(car.s + v * 0.12) / track.ds) % track.n;
    const limit = Math.min(this.profile[i] * lerp(0.93, 0.995, this.skill), brakeFor);
    const over = v - limit;
    inp.throttle = over < 0 ? 1 : over < 1.5 ? 0.3 : 0;
    inp.brake = over > 2 ? sat((over - 1.5) / 5) : 0;
    inp.handbrake = Math.abs(err) > 0.42 && v > 20 && v < 45 && car.spec.drift > 0.6;
    if (Math.abs(err) > 0.6 && v > 18) inp.brake = Math.max(inp.brake, 0.6);

    // Spend energy on straights
    const calm = Math.abs(f.lineK) < 0.004 && over < -6;
    inp.boost = calm && (car.energy > (this.boosting ? 8 : 65) || (this.boosting && car.energy > 5));
    this.boosting = inp.boost;

    this.#stuckCheck(dt, v);
    this.fireT -= dt;
    if (this.fireT < 0) this.#useItem();
  }

  #wanted() {
    const { car, race } = this;
    const items = race.items.of(car);
    if (items.length >= 3) return null;
    let best = null;
    let bs = 1e9;
    for (const p of race.items.pickups) {
      if (p.off > 0) continue;
      const g = race.track.gap(car.s, p.s);
      if (g < 6 || g > 70) continue;
      const cost = g + Math.abs(p.d - car.d) * 9;
      if (Math.abs(p.d - car.d) < g * 0.22 && cost < bs) {
        bs = cost;
        best = p.d;
      }
    }
    return best;
  }

  #stuckCheck(dt, v) {
    const { car, race } = this;
    const wrong = Math.abs(angleDiff(car.yaw, car.loc.heading)) > 1.7;
    this.stuck = race.state === "race" && (v < 3 || wrong) ? this.stuck + dt : 0;
    if (this.stuck > 2.2) {
      race.respawn(car);
      this.stuck = 0;
    }
  }

  #useItem() {
    const { car, race, r } = this;
    const list = race.items.of(car);
    this.fireT = r.range(0.5, 1.4);
    if (!list.length || race.state !== "race") return;
    const near = (lo, hi, w = 5) => race.cars.some((o) => o !== car && o.wreck <= 0 && Math.abs(o.d - car.d) < w && track(o) > lo && track(o) < hi);
    const track = (o) => race.track.gap(car.s, o.s);
    for (let i = 0; i < list.length; i++) {
      const { type, level } = list[i];
      const eager = r() < 0.35 + this.aggression * 0.6;
      let go = 0;
      if (type === "remont") go = car.hull < car.maxHull * (level > 1 ? 0.35 : 0.6) ? 1 : 0;
      else if (type === "forsazh") go = Math.abs(car.loc.lineK) < 0.005 && car.vF > 15 ? 1 : 0;
      else if (type === "kupol") go = race.items.threat(car) || (list.length === 3 && r() < 0.2) ? 1 : 0;
      else if (type === "volna") go = eager && race.cars.some((o) => o !== car && Math.hypot(o.x - car.x, o.z - car.z) < 9) ? 1 : 0;
      else if (type === "kometa") go = eager && near(12, 130, 99) ? 1 : 0;
      else if (type === "zalp") go = eager && near(6, 60, 1.8) ? 1 : 0;
      else if (type === "kapkan") go = eager && near(-35, -5) ? -1 : 0;
      else if (type === "stena") go = eager && car.place > 1 ? 1 : 0;
      if (go) {
        race.items.select(car, i);
        race.items.fire(car, go < 0);
        this.fireT = r.range(type === "zalp" ? 0.35 : 2.5, type === "zalp" ? 0.7 : 6) / (0.6 + this.aggression);
        return;
      }
    }
  }
}
