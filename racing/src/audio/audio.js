import { clamp, lerp, sat } from "../sim/math.js";
import { bed, engineLoop, hit } from "./synth.js";

const SR = 32000;
const STEPS = [0.2, 0.42, 0.68, 0.95]; // shares of the red line that are rendered
const ONE = ["crash", "boom", "kometa", "zalp", "volna", "kapkan", "forsazh", "kupol", "stena", "remont", "blocked", "pickup", "merge", "count", "go", "tick", "click", "empty", "lap", "win", "shift", "pop", "land"];
/** Exact length of each loop in seconds: bars * 4 beats * 60 / tempo. */
const LOOP = { menu: (32 * 240) / 88, city: (56 * 240) / 118, port: (80 * 240) / 172, canyon: (60 * 240) / 126, coast: (80 * 240) / 174 };
export const MUSIC = { menu: "menu", port: "port", city: "city", canyon: "canyon", coast: "coast" };

/** Mixes engines, tyres, blasts and music. Silent until the first click, as browsers demand. */
export class Audio {
  constructor() {
    this.buf = {};
    this.vol = [0.55, 0.8];
    this.cars = new Map();
  }

  /** Call from a click or key press. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC());
    this.out = c.createDynamicsCompressor();
    this.out.threshold.value = -12;
    this.out.ratio.value = 5;
    this.out.connect(c.destination);
    const bus = (v) => {
      const g = c.createGain();
      g.gain.value = v;
      g.connect(this.out);
      return g;
    };
    this.sfx = bus(this.vol[1]);
    this.music = bus(this.vol[0]);
    this.world = c.createGain();
    this.world.connect(this.sfx);
    // Short room echo for tunnels and streets
    this.echo = c.createGain();
    this.echo.gain.value = 0;
    const d = c.createDelay(0.3);
    d.delayTime.value = 0.085;
    const fb = c.createGain();
    fb.gain.value = 0.45;
    const lp = c.createBiquadFilter();
    lp.frequency.value = 2600;
    this.world.connect(this.echo);
    this.echo.connect(d);
    d.connect(lp);
    lp.connect(fb);
    fb.connect(d);
    lp.connect(this.sfx);
    for (const k of ONE) this.buf[k] = this.#buffer(hit(k, SR));
    this.buf.crash2 = this.#buffer(hit("crash", SR, 5));
    for (const k of ["squeal", "wind", "road", "wet", "rain", "scrape", "burn"]) this.buf[k] = this.#buffer(bed(k, SR));
    if (this.want) this.play(this.want);
  }

  #buffer(x) {
    const b = this.ctx.createBuffer(1, x.length, SR);
    b.copyToChannel(x, 0);
    return b;
  }

  volume(music, sfx) {
    this.vol = [music, sfx];
    if (!this.ctx) return;
    this.music.gain.setTargetAtTime(music * music, this.ctx.currentTime, 0.05);
    this.sfx.gain.setTargetAtTime(sfx * sfx, this.ctx.currentTime, 0.05);
  }

  hush(on) {
    if (!this.ctx) return;
    this.world.gain.setTargetAtTime(on ? 0 : 1, this.ctx.currentTime, 0.06);
  }

  shot(k, { gain = 1, rate = 1, pan = 0, ui = false } = {}) {
    if (!this.ctx || !this.buf[k] || gain < 0.01) return;
    const s = this.ctx.createBufferSource();
    s.buffer = this.buf[k];
    s.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    const p = this.ctx.createStereoPanner?.() ?? this.ctx.createGain();
    if (p.pan) p.pan.value = clamp(pan, -1, 1);
    s.connect(g).connect(p).connect(ui ? this.sfx : this.world);
    s.start();
  }
  ui(k) {
    this.shot(k, { ui: true, gain: 0.8 });
  }

  #loop(buffer, to, gain = 0) {
    const s = this.ctx.createBufferSource();
    s.buffer = buffer;
    s.loop = true;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    s.connect(g).connect(to);
    s.start(0, Math.random() * buffer.duration);
    return { s, g: g.gain, r: s.playbackRate };
  }

  #engine(spec) {
    const k = `e${spec.cyl}`;
    if (!this.buf[k]) this.buf[k] = [0, 1].map((load) => STEPS.map((q) => this.#buffer(engineLoop(spec.cyl, q * 8000, load, SR))));
    const c = this.ctx;
    const g = c.createGain();
    const pan = c.createStereoPanner?.() ?? c.createGain();
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 9000;
    g.gain.value = 0;
    g.connect(lp).connect(pan).connect(this.world);
    return { g, pan, lp, loops: this.buf[k].map((row) => row.map((b) => this.#loop(b, g))), squeal: this.#loop(this.buf.squeal, pan) };
  }

  startRace(race, theme) {
    this.play(MUSIC[theme]);
    this.theme = theme;
    if (!this.ctx) return;
    this.stopRace();
    this.beds = Object.fromEntries(["wind", "road", "wet", "scrape", "burn", ...(theme === "port" ? ["rain"] : [])].map((k) => [k, this.#loop(this.buf[k], this.world)]));
    this.world.gain.value = 1;
  }

  stopRace() {
    for (const v of this.cars.values()) this.#drop(v);
    this.cars.clear();
    for (const b of Object.values(this.beds ?? {})) b.s.stop();
    this.beds = null;
  }
  #drop(v) {
    for (const row of v.loops) for (const l of row) l.s.stop();
    v.squeal.s.stop();
    v.pan.disconnect();
  }

  /** Each frame: the nearest few cars get a voice. */
  race(race, cam, dt, me) {
    if (!this.ctx || !this.beds) return;
    const t = this.ctx.currentTime;
    const to = (p, v, k = 0.04) => p.setTargetAtTime(v, t, k);
    const e = cam.matrixWorld.elements;
    const rel = (c) => {
      const dx = c.x - cam.position.x;
      const dz = c.z - cam.position.z;
      const d = Math.hypot(dx, dz) || 1;
      return { d, pan: (dx * e[0] + dz * e[2]) / d, toward: -((c.vx - me.vx) * dx + (c.vz - me.vz) * dz) / d };
    };
    const near = race.cars.filter((c) => !c.out).map((c) => [c === me ? -1 : rel(c).d, c]).sort((a, b) => a[0] - b[0]).slice(0, 5).filter(([d]) => d < 90).map((q) => q[1]);
    for (const [c, v] of this.cars) if (!near.includes(c)) {
      this.#drop(v);
      this.cars.delete(c);
    }
    for (const c of near) {
      let v = this.cars.get(c);
      if (!v) this.cars.set(c, (v = this.#engine(c.spec)));
      const mine = c === me;
      const q = mine ? { d: 3, pan: 0, toward: 0 } : rel(c);
      const dop = clamp(343 / (343 - q.toward), 0.75, 1.35);
      const rpm = clamp(c.rpm, 0.14, 1.04);
      const load = c.wreck > 0 ? 0 : sat(c.input.throttle * (c.shiftT > 0 ? 0.2 : 1) + (c.boosting ? 0.4 : 0));
      v.load = lerp(v.load ?? 0, load, 1 - Math.exp(-dt * 14));
      const red = c.spec.rpm / 8000;
      STEPS.forEach((st, i) => {
        // Triangular crossfade between rendered speeds
        const lo = STEPS[i - 1] ?? 0;
        const hi = STEPS[i + 1] ?? 2;
        const w = rpm < st ? (i ? sat((rpm - lo) / (st - lo)) : 1) : i < 3 ? sat((hi - rpm) / (hi - st)) : 1;
        [0, 1].forEach((k) => {
          const l = v.loops[k][i];
          to(l.g, Math.sqrt(w) * (k ? v.load : (1 - v.load) * 0.62));
          to(l.r, (rpm / st) * red * dop, 0.02);
        });
      });
      to(v.g.gain, c.wreck > 0 ? 0 : (mine ? 0.50 : 0.62 / (1 + (q.d / 9) ** 1.5)) * (0.55 + 0.45 * rpm));
      to(v.lp.frequency, mine ? 9000 : clamp(9000 / (1 + q.d / 22), 900, 9000));
      if (v.pan.pan) to(v.pan.pan, q.pan * 0.8);
      const slide = c.grounded ? sat((Math.abs(c.slip) - 0.09) * 3.5) * sat(c.speed / 14) + (c.input.brake > 0.7 && c.speed > 16 ? 0.25 : 0) : 0;
      const wet = this.theme === "port" || this.theme === "city" ? 0.35 : 1;
      to(v.squeal.g, slide * wet * (mine ? 0.34 : 0.3 / (1 + q.d / 10)), 0.06);
      to(v.squeal.r, 0.82 + 0.3 * sat(c.speed / 60) + slide * 0.08);
      if (c.gear !== v.gear) {
        if (v.gear && mine && c.gear > v.gear) this.shot("shift", { gain: 0.35 });
        if (v.gear && mine && c.gear < v.gear && c.rpm > 0.5) this.shot("pop", { gain: 0.35, rate: 0.9 + Math.random() * 0.3 });
        v.gear = c.gear;
      }
    }
    const sp = sat(me.speed / 85);
    const b = this.beds;
    to(b.wind.g, sp * sp * 0.30);
    to(b.wind.r, 0.6 + sp * 0.9);
    to(b.road.g, me.grounded ? sp * 0.28 * (me.offroad ? 2.4 : 1) : 0);
    to(b.road.r, 0.5 + sp);
    to(b.wet.g, me.grounded && (this.theme === "port" || this.theme === "city") ? sp * 0.16 : 0);
    to(b.scrape.g, me.scrape * sat(me.speed / 20) * 0.4, 0.02);
    to(b.burn.g, me.boosting ? 0.5 : 0, 0.05);
    const tunnel = me.loc.zone === "tunnel";
    if (b.rain) to(b.rain.g, tunnel ? 0.02 : 0.13, 0.15);
    to(this.echo.gain, tunnel ? 0.55 : this.theme === "city" ? 0.10 : 0, 0.15);
    this.where = (c) => rel(c);
  }

  event(e, race) {
    if (!this.ctx) return;
    const c = e.car;
    const mine = (x) => !!x?.player;
    const q = c && this.where && !mine(c) ? this.where(c) : { d: 2, pan: 0 };
    const g = mine(c) || !c ? 1 : 1 / (1 + (q.d / 14) ** 1.4);
    const far = (k, gain = 1, rate = 1) => this.shot(k, { gain: gain * g, rate: rate * (0.95 + Math.random() * 0.1), pan: q.pan });
    switch (e.type) {
      case "count": return this.ui("count");
      case "go": return this.ui("go");
      case "pickup": return mine(c) && !e.full && this.ui("pickup");
      case "merge": return mine(c) && this.ui("merge");
      case "fire": return far(e.item, 0.9);
      case "launch": return far("forsazh", 0.8);
      case "boom": return far(e.kind === "kometa" ? "boom" : "zalp", e.kind === "kometa" ? 1 : 0.7, e.kind === "kometa" ? 1.1 : 0.7);
      case "wreck": return far("boom", 1.2, 0.8);
      case "trap": return far("boom", 0.7, 1.4);
      case "wallhit": return far("blocked", 0.9, 0.6);
      case "blocked": return far("blocked", 0.9);
      case "spark": return;
      case "crash": {
        const m = mine(c) || mine(e.other);
        const k = Math.random() < 0.5 ? "crash" : "crash2";
        return this.shot(k, { gain: sat(e.force / 16) * (m ? 0.95 : g * 0.6), rate: 0.85 + Math.random() * 0.4, pan: m ? 0 : q.pan });
      }
      case "land": return mine(c) && this.shot("land", { gain: sat(e.force / 9) });
      case "lap": return mine(c) && this.ui("lap");
      case "gate": return mine(c) && this.ui("lap");
      case "graze":
      case "thread": return mine(c) && this.ui("merge");
      case "out": return this.ui(mine(c) ? "empty" : "count");
      case "finish": return mine(c) && this.ui(e.place === 1 ? "win" : "lap");
    }
  }

  /** Crossfade to a piece of music. */
  play(name) {
    this.want = name;
    if (!this.ctx || this.playing === name) return;
    this.playing = name;
    const old = this.track;
    const t = this.ctx.currentTime;
    if (old) {
      old.g.gain.setTargetAtTime(0, t, 0.5);
      old.s.stop(t + 3);
      this.track = null;
    }
    this.#song(name).then((b) => {
      if (!b || this.playing !== name) return;
      const s = this.ctx.createBufferSource();
      s.buffer = b;
      s.loop = true;
      s.loopStart = 0.12;
      s.loopEnd = 0.12 + LOOP[name];
      const g = this.ctx.createGain();
      g.gain.value = 0;
      g.gain.setTargetAtTime(1, this.ctx.currentTime, 0.6);
      s.connect(g).connect(this.music);
      s.start();
      this.track = { s, g };
    });
  }

  /** Decoded music is large, so only the last two pieces stay in memory. */
  async #song(name) {
    this.songs ??= new Map();
    if (!this.songs.has(name)) {
      this.songs.set(name, fetch(`assets/music/${name}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status)))).then((b) => this.ctx.decodeAudioData(b)).catch((e) => (console.warn("music", name, e.message), null)));
      if (this.songs.size > 2) this.songs.delete(this.songs.keys().next().value);
    }
    return this.songs.get(name);
  }

  menuTick() {
    if (this.want !== "menu") this.play("menu");
  }
}
