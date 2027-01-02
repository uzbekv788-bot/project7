import * as THREE from "three";
import { CarView, loadCar } from "../gfx/cars3d.js";
import { Effects } from "../gfx/effects.js";
import { clamp, ease, lerp } from "../sim/math.js";
import { Race } from "../sim/race.js";
import { Hud } from "../ui/hud.js";
import { ChaseCamera } from "./camera.js";

/** One event from grid to results: joins the simulation, the picture, the sound and the controls. */
export class Session {
  constructor({ engine, world, input, audio, hudRoot, setup, settings, onEnd }) {
    Object.assign(this, { engine, world, input, audio, settings, onEnd });
    this.race = new Race({ ...setup, track: world.t });
    this.split = this.race.players.length > 1;
    this.fx = new Effects(engine, this.race, { density: engine.q.particles });
    this.cams = this.race.players.map(() => {
      const c = new ChaseCamera();
      c.mode = settings.camera ?? 0;
      c.shakeGain = settings.shake;
      return c;
    });
    this.huds = hudRoot ? this.race.players.map((c, i) => new Hud(hudRoot, this.race, c, { split: this.split ? (i ? "right" : "left") : null, touch: input.touch.on })) : [];
    this.hit = this.race.players.map(() => 0);
    this.ended = 0;
    this.slowmo = 1;
  }

  async load() {
    const ids = [...new Set(this.race.cars.map((c) => c.spec.id))];
    const models = Object.fromEntries((await Promise.all(ids.map(loadCar))).map((m) => [m.name, m]));
    this.race.cars.forEach((c, i) => {
      const look = c.player?.look;
      c.view = new CarView(models[c.spec.id], { paint: c.color, paint2: look?.paint2 ?? (i % 2 ? "#e9e7e0" : "#15171a"), livery: look ? look.livery : i % 5, rim: look ? look.rim : i % 3 === 0 ? 1 : 0, metal: c.spec.id === "luna" ? 0.12 : 0.38 });
      c.halfL = (models[c.spec.id].box[1] - models[c.spec.id].box[0]) / 2;
      c.halfW = models[c.spec.id].box[2];
      this.engine.cars.add(c.view.group);
      this.engine.glass.add(c.view.glass);
      this.engine.under.add(c.view.shadow);
    });
    const p = this.race.players[0] ?? this.race.cars[0];
    await this.engine.prepare(new THREE.Vector3(p.x, p.y + 1.2, p.z));
    this.frame(0.016, true);
    if (this.cams[0]) this.fx.warm(this.cams[0].cam);
  }

  dispose() {
    for (const c of this.race.cars) {
      if (!c.view) continue;
      this.engine.cars.remove(c.view.group);
      this.engine.glass.remove(c.view.glass);
      this.engine.under.remove(c.view.shadow);
      c.view.dispose();
    }
    this.fx.dispose();
    this.huds.forEach((h) => h.dispose());
    this.audio?.stopRace();
    Object.assign(this.engine.look, { uFade: 0, uHit: 0, blur: 1 });
    this.engine.look.uFlash.set(0, 0, 0);
  }

  #control(dt) {
    const { race, input } = this;
    race.players.forEach((c, i) => {
      const o = input.read(i, race.players.length, dt);
      if (o.pause) this.wantPause = true;
      if (o.cam) this.cams[i].next();
      this.cams[i].back = o.look;
      if (c.driver) return;
      Object.assign(c.input, { steer: o.steer, throttle: o.throttle, brake: o.brake, handbrake: o.handbrake, boost: o.boost });
      if (race.state !== "race" || c.wreck > 0) return;
      if (o.next) {
        race.items.next(c, o.next);
        this.audio?.ui("tick");
      }
      if (o.fire || o.back) if (!race.items.fire(c, o.back)) this.audio?.ui("empty");
      if (o.reset && c.speed < 12) race.respawn(c);
    });
  }

  #events(list) {
    const { race, audio, engine } = this;
    for (const e of list) {
      this.fx.event(e);
      for (const h of this.huds) h.event(e);
      audio?.event(e, race);
      race.players.forEach((p, i) => {
        const cam = this.cams[i];
        const far = (c) => (c ? Math.hypot(c.x - p.x, c.z - p.z) : 999);
        if (e.type === "crash" && (e.car === p || e.other === p)) {
          cam.bump(clamp(e.force / 14, 0.08, 1));
          this.input.rumble(i, clamp(e.force / 14, 0.1, 1), 120);
        }
        if (e.type === "hurt" && e.car === p) {
          cam.bump(0.5 + e.amount / 40);
          this.hit[i] = clamp(e.amount / 22, 0.35, 1);
          this.input.rumble(i, 0.8, 220);
        }
        if (e.type === "land" && e.car === p) cam.bump(e.force / 14);
        if ((e.type === "wreck" || e.type === "boom") && far(e.car) < 30) cam.bump(0.6 * (1 - far(e.car) / 30));
        if (e.type === "wreck" && e.car === p) this.slowmo = 0.3;
        if (e.type === "respawn" && e.car === p) cam.reset();
        if (e.type === "blocked" && e.car === p) engine.look.uFlash.set(0.05, 0.14, 0.25);
      });
    }
  }

  frame(dt, still = false) {
    const { race, engine, input } = this;
    dt = Math.min(dt, 0.1);
    if (!still) {
      input.poll();
      this.#control(dt);
      input.flush();
    }
    this.slowmo = lerp(this.slowmo, 1, ease(1.6, dt));
    const sd = dt * this.slowmo;
    if (!still) this.#events(race.advance(sd));
    else race.events.length = 0;

    const P = {};
    race.cars.forEach((c, i) => {
      const v = c.view;
      if (!v) return;
      v.group.visible = v.glass.visible = v.shadow.visible = !c.out;
      if (c.out) return;
      race.pose(c, P);
      c.pose = { ...P };
      const u = v.u;
      const dying = c.wreck > 0;
      c.tumble = dying ? (c.tumble ?? 0) + sd * 5.5 * Math.min(1, c.wreck) * (i % 2 ? 1 : -1) : 0;
      v.pose({ ...P, up: c.up, roll: c.roll, pitch: c.pitch, heave: c.heave, steer: c.steer * 0.42 * (1 - clamp(c.speed / 110, 0, 0.6)) + (c.drifting ? -c.slip * 0.6 : 0), wheel: c.wheelAngle, tumble: c.tumble });
      v.poseShadow(c.ground, P.x, P.z, P.yaw, c.up, P.y - c.ground);
      const hp = c.hull / c.maxHull;
      u.uDent.value = lerp(u.uDent.value, dying ? 1 : clamp(1 - hp, 0, 1) * 0.85, ease(8, dt));
      u.uDirt.value = Math.min(0.9, 0.25 + race.time * 0.002 + (c.offroad ? 0.2 : 0));
      const brake = c.input.brake > 0.1 && c.vF > 0.5;
      u.uLamp.value.set(dying ? 0 : 1, dying ? 0 : engine.theme.head > 0.5 ? 1 : 0.25, brake && !dying ? 1 : 0, 0);
      if (dying) u.uPaint.value.lerp(CHAR, ease(3, dt));
      else if (u.charred) u.uPaint.value.set(c.color);
      u.charred = dying;
      const e = c.stun > 0 ? [0.5, 0.05, 0.35] : c.boostT > 0 ? [0.02, 0.22, 0.08] : c.boosting ? [0.01, 0.08, 0.16] : [0, 0, 0];
      u.uGlow.value.lerp(V.set(...e), ease(10, dt));
    });

    const views = race.players.map((p, i) => {
      const cam = this.cams[i];
      const intro = race.state === "count" ? clamp((race.count - 0.5) / 3, 0, 1) : 0;
      const orbit = race.state === "done" || p.finished ? { a: race.time * 0.35, d: 7.5, h: 1.9, fov: 50 } : null;
      cam.update(p, p.pose ?? p, sd, { lookBack: cam.back, intro, orbit });
      this.hit[i] = Math.max(0, this.hit[i] - dt * 2.2);
      const sp = clamp(p.speed / 85, 0, 1);
      return { camera: cam.cam, focus: F.set(p.x, p.y + 1.2, p.z), rect: this.split ? [i ? 0.5 : 0, 0, 0.5, 1] : undefined, look: { uHit: this.hit[i], uCA: 0.002 + sp * sp * 0.004 + (p.boosting ? 0.008 : 0) + this.hit[i] * 0.03, blur: 1 + (p.boosting ? 0.5 : 0) }, car: p };
    });
    if (!views.length) return;

    // Level of detail by distance to the nearest view
    const k = engine.q.lod;
    race.cars.forEach((c) => {
      if (!c.view || c.out) return;
      const d = Math.min(...views.map((v) => Math.hypot(v.camera.position.x - c.x, v.camera.position.z - c.z)));
      const l = d < 13 * k ? 0 : d < 42 * k ? 1 : 2;
      if (c.view.lod !== l) c.view.setLod(l);
      c.view.u.uMask.value = views.some((v) => v.car === c) ? 0 : 1;
    });
    const me = race.players[0];
    this.fx.update(sd, views[0].camera, { vel: [me.vx, 0, me.vz] });
    engine.look.uFlash.multiplyScalar(Math.exp(-dt * 7));
    const fx = engine.look.uFade;
    engine.look.uFade = still ? 1 : Math.max(0, fx - dt * 1.8);
    engine.render(views, Math.max(sd, 0.002));
    this.huds.forEach((h) => h.update(dt));
    this.audio?.race(race, views[0].camera, dt, me);

    if (race.state === "done") {
      this.ended += dt;
      if (this.ended > 2.8 && !this.told) {
        this.told = true;
        this.onEnd?.(race);
      }
    }
  }
}

const CHAR = new THREE.Color(0.02, 0.02, 0.02);
const F = new THREE.Vector3();
const V = new THREE.Vector3();
