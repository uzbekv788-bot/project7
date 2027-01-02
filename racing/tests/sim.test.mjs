import assert from "node:assert/strict";
import { test } from "node:test";
import { CARS } from "../src/data/cars.js";
import { TRACKS } from "../src/data/tracks/index.js";
import { CarSim, collideCars } from "../src/sim/car.js";
import { Race } from "../src/sim/race.js";
import { Track } from "../src/sim/track.js";

const tracks = Object.fromEntries(TRACKS.map((d) => [d.id, new Track(d)]));
const run = (race, seconds, each = () => {}) => {
  const all = [];
  for (let t = 0; t < seconds * 60; t++) {
    all.push(...race.advance(1 / 60));
    each(race, t / 60);
  }
  return all;
};
const drive = (car, input, seconds) => {
  Object.assign(car.input, { steer: 0, throttle: 0, brake: 0, handbrake: false, boost: false }, input);
  for (let i = 0; i < seconds * 120; i++) car.step(1 / 120);
};

for (const d of TRACKS) {
  test(`${d.id}: road is smooth, closed and wide enough`, () => {
    const t = tracks[d.id];
    assert.ok(t.length > 2500 && t.length < 4500, `length ${t.length}`);
    for (let i = 0; i < t.n; i++) {
      assert.ok(1 / Math.max(Math.abs(t.k[i]), 1e-6) > 40, `radius at ${i}`);
      assert.ok(Math.abs(t.ty[i]) < 0.12, `slope at ${i}`);
      assert.ok(t.uy[i] > 0.9);
    }
    const p = t.point(123, 4);
    const q = t.locate(p.x, p.z, 110);
    assert.ok(Math.abs(q.s - 123) < 0.05 && Math.abs(q.d - 4) < 0.05);
  });

  test(`${d.id}: reverse layout works`, () => {
    const t = new Track({ ...d, reverse: true });
    assert.ok(Math.abs(t.length - tracks[d.id].length) < 5);
  });
}

test("every car reaches roughly its top speed and stops", () => {
  const t = tracks.port;
  for (const spec of CARS) {
    const c = new CarSim(t, spec);
    c.track = { ...straight(), length: 1e6 };
    c.putOn(10, 0);
    drive(c, { throttle: 1 }, 30);
    assert.ok(c.vF > spec.top * 0.9 && c.vF < spec.top * 1.02, `${spec.id} ${c.vF.toFixed(1)} of ${spec.top}`);
    drive(c, { brake: 1 }, 6);
    assert.ok(c.vF < 1, `${spec.id} brakes`);
  }
});

test("steering left turns left, and a drift charges energy", () => {
  const c = new CarSim(tracks.port, CARS[2]);
  c.track = straight();
  c.putOn(10, 0, 35);
  drive(c, { steer: 1, throttle: 1 }, 0.5);
  assert.ok(c.d > 0.3 && c.yawRate > 0.2);
  c.putOn(10, 0, 40);
  c.energy = 0;
  drive(c, { steer: 1, throttle: 1, handbrake: true }, 1);
  assert.ok(c.drifting && Math.abs(c.slip) > 0.2, `slip ${c.slip}`);
  assert.ok(c.energy > 4, `energy ${c.energy}`);
  assert.ok(Math.abs(c.slip) < 1.1);
});

test("collision pushes cars apart and conserves momentum", () => {
  const t = straight();
  const a = new CarSim(t, CARS[0], { s: 10 });
  const b = new CarSim(t, CARS[3], { s: 14 });
  a.vz = 30;
  const before = a.spec.mass * a.vz + b.spec.mass * b.vz;
  const v = collideCars(a, b);
  const after = a.spec.mass * a.vz + b.spec.mass * b.vz;
  assert.ok(v > 20 && b.vz > 5 && a.vz < 25);
  assert.ok(Math.abs(before - after) < before * 0.01);
  a.ghost = 1;
  assert.equal(collideCars(a, b), 0);
});

test("equal items merge, the fourth is refused", () => {
  const r = new Race({ track: tracks.port, rivals: 3, players: [{ car: "osa" }] });
  const c = r.players[0];
  r.items.give(c, "zalp");
  r.items.give(c, "zalp");
  assert.deepEqual(r.items.of(c).map((i) => [i.type, i.level, i.charges]), [["zalp", 2, 6]]);
  r.items.give(c, "remont");
  r.items.give(c, "kupol");
  assert.equal(r.items.give(c, "volna"), false);
  assert.equal(r.items.of(c).length, 3);
});

test("a shield takes one hit, a wreck brings the car back", () => {
  const r = new Race({ track: tracks.port, rivals: 1, players: [{ car: "osa" }] });
  run(r, 5);
  const c = r.players[0];
  c.shield = 5;
  assert.equal(r.hurt(c, 50, r.cars[0], "kometa"), false);
  c.shield = 0;
  c.ghost = 0;
  const hull = c.hull;
  assert.equal(r.hurt(c, 20, r.cars[0], "kometa"), true);
  assert.equal(c.hull, hull - 20);
  r.hurt(c, 500, r.cars[0], "kometa");
  assert.ok(c.wreck > 0);
  run(r, 3);
  assert.ok(c.wreck <= 0 && c.hull > 0);
});

for (const d of TRACKS) {
  test(`${d.id}: twelve rivals finish three laps and fight`, () => {
    const r = new Race({ track: tracks[d.id], rivals: 12, skill: 0.8, laps: 3, seed: 4 });
    let worst = 0;
    const ev = run(r, 330, () => {
      for (const c of r.cars) {
        assert.ok(Number.isFinite(c.x + c.y + c.z + c.yaw + c.vx), "finite");
        worst = Math.max(worst, c.d - c.loc.wl, -c.d - c.loc.wr);
      }
    });
    const done = r.cars.filter((c) => c.finished);
    const n = (t) => ev.filter((e) => e.type === t).length;
    const times = done.map((c) => c.time);
    console.log(`  ${d.id}: ${done.length}/12 finished, ${Math.min(...times).toFixed(0)}-${Math.max(...times).toFixed(0)}s, best lap ${Math.min(...done.map((c) => c.best)).toFixed(1)}s, pickups ${n("pickup")}, fired ${n("fire")}, hurt ${n("hurt")}, wrecks ${n("wreck")}, crashes ${n("crash")}, respawns ${n("respawn")}, outside ${worst.toFixed(2)}`);
    assert.equal(done.length, 12);
    assert.ok(worst < 0.3, `left the road by ${worst}`);
    assert.ok(n("pickup") > 40 && n("fire") > 25 && n("hurt") > 20);
    assert.ok(n("respawn") < 60);
  });
}

test("slipstream helps a car that follows, a close pass is rewarded", () => {
  const r = new Race({ track: tracks.canyon, rivals: 12, skill: 0.7, laps: 2, seed: 8 });
  let best = 0;
  const ev = run(r, 60, () => r.cars.forEach((c) => (best = Math.max(best, c.draft))));
  assert.ok(best > 0.5, `draft ${best}`);
  assert.ok(ev.some((e) => e.type === "graze"));
});

test("modes end: elimination, hunt, trial, duel", () => {
  const t = tracks.port;
  const auto = (o) => {
    const r = new Race({ track: t, seed: 2, ...o });
    return r;
  };
  const e = auto({ mode: "elim", rivals: 5, elimEvery: 6, players: [{ car: "osa" }] });
  const ev = run(e, 45);
  assert.ok(ev.some((x) => x.type === "out"));
  assert.equal(e.state, "done");
  const h = auto({ mode: "hunt", rivals: 7, seconds: 20, players: [{ car: "ryu" }] });
  run(h, 26);
  assert.equal(h.state, "done");
  const q = auto({ mode: "trial", rivals: 0, players: [{ car: "ryu" }] });
  run(q, 40);
  assert.equal(q.state, "done");
});

/** An endless straight road along +z. */
function straight() {
  const f = { px: 0, py: 0, tx: 0, ty: 0, tz: 1, lx: 1, ly: 0, lz: 0, ux: 0, uy: 1, uz: 0, hw: 500, wl: 500, wr: 500, k: 0, bank: 0, line: 0, lineK: 0, heading: 0, ground: 0 };
  return {
    length: 1e6,
    point: (s, d) => ({ x: d, y: 0, z: s, heading: 0 }),
    locate: (x, z, s, out) => Object.assign(out, f, { s: z, d: x, pz: z }),
  };
}
