import assert from "node:assert/strict";
import { test } from "node:test";
import { TRACK } from "../src/data/tracks/index.js";
import { Race } from "../src/sim/race.js";
import { Track } from "../src/sim/track.js";

const run = (race, seconds, each) => {
  const all = [];
  for (let t = 0; t < seconds * 60; t++) {
    all.push(...race.advance(1 / 60));
    each(race);
  }
  return all;
};

/** Twelve cars race three laps without graphics. One file per track, so that they run side by side. */
export function fullRace(id) {
  const d = TRACK[id];
  test(`${d.id}: twelve rivals finish three laps and fight`, () => {
    const r = new Race({ track: new Track(d), rivals: 12, skill: 0.8, laps: 3, seed: 4 });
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

