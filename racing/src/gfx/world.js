import * as THREE from "three";
import { clamp, lerp, rng, smooth } from "../sim/math.js";
import { makeAtlas } from "./atlas.js";
import { Batch } from "./batch.js";
import { LightGrid } from "./lightgrid.js";
import { facade, plants, road, sign, surface, terrain, water } from "./materials.js";
import { at, buildRoad, RoadMap, sweep } from "./track3d.js";

const hex = (h, k = 1) => {
  const c = new THREE.Color(h);
  return [c.r * k, c.g * k, c.b * k];
};
const glow = (h, k) => [...hex(h), k];
const flat = (h, k = 1) => [...hex(h, k), 0];

/** Value noise on the CPU, for shaping the land. */
function noise2(seed) {
  const r = (x, y) => {
    const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const n = (x, y) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [x - i, y - j].map((t) => t * t * (3 - 2 * t));
    return lerp(lerp(r(i, j), r(i + 1, j), u), lerp(r(i, j + 1), r(i + 1, j + 1), u), v);
  };
  n.fbm = (x, y, o = 4) => {
    let [a, s, w] = [0.5, 0, 0];
    for (let k = 0; k < o; k++, a *= 0.5, x = x * 2.03 + 11, y = y * 2.03 + 7) {
      s += a * n(x, y);
      w += a;
    }
    return s / w;
  };
  return n;
}

/** Everything that stands still: road, walls, lights, buildings, land. */
export class World {
  constructor(track, theme) {
    this.t = track;
    this.theme = theme;
    this.scene = new THREE.Scene();
    this.roadScene = new THREE.Scene();
    this.map = new RoadMap(track);
    this.b = new Batch(150);
    this.r = rng(track.length | 0);
    this.noise = noise2(7);
    this.lamps = [];
    this.grid = new LightGrid(track);
    this.atlas = makeAtlas();
    this.m = {
      metal: surface("iron", { scale: 0.4, gray: 1, lift: 1.7, bump: 0.6, rough: 0.7, metal: 0.3 }),
      paint: surface("plaster", { scale: 0.3, gray: 1, lift: 2.1, bump: 0.15, rough: 0.5 }),
      concrete: surface("concrete", { scale: 0.28, gray: 0.5, lift: 1, bump: 0.8 }),
      slab: surface("slab", { scale: 0.2, bump: 0.7 }),
      sign: sign(this.atlas.tex),
    };
    const spec = {
      port: { name: "road", tint: [0.95, 0.97, 1], lanes: 4, curbs: 0, lines: [0.9, 0.78, 0.35] },
      city: { name: "road", tint: [0.9, 0.92, 1], lanes: 4, curbs: 0 },
      canyon: { name: "road", tint: [1.5, 1.4, 1.28], lanes: 2, curbs: 1, dust: 0.75, lines: [0.95, 0.72, 0.2] },
      coast: { name: "road", tint: [1.35, 1.35, 1.35], lanes: 2, curbs: 1, dust: 0.12 },
    }[theme];
    this.roadMat = road(spec.name, { ...spec, length: track.length });
    const rb = new Batch(1e9);
    rb.cell = 200;
    buildRoad(rb, this.roadMat, track);
    this.roadStats = rb.build(this.roadScene);
    this.#start();
    this[theme]();
    this.#corners();
    this.stats = this.b.build(this.scene);
    this.gridTex = this.grid.texture();
    this.occTex = this.grid.occlusion();
  }

  dispose() {
    for (const q of [this.scene, this.roadScene]) q.traverse((m) => {
      m.geometry?.dispose();
      m.material?.dispose();
    });
    this.atlas.tex.dispose();
    this.gridTex.dispose();
    this.occTex.dispose();
  }

  head(i) {
    return Math.atan2(this.t.tx[i], this.t.tz[i]);
  }
  /** Samples of a zone. */
  zone(type) {
    return (i) => this.t.zone[i] === type;
  }
  rect(key) {
    return this.atlas.rects[key];
  }

  /** A flat sign facing heading `h` (the way its front looks), centred at x, z with its bottom at y. */
  board(key, x, y, z, w, h, bright = 1, { flicker = 0, back = true, tint = [1, 1, 1] } = {}) {
    const q = this.rect(key);
    const H = w / q.ratio;
    const c = Math.cos(h);
    const s = Math.sin(h);
    const P = (a, v, o = 0) => [x + (c * a * w) / 2 + s * o, y + v * H, z - (s * a * w) / 2 + c * o];
    this.b.quad(this.m.sign, P(-1, 0), P(1, 0), P(1, 1), P(-1, 1), q.uv, [...tint, bright], [flicker, 0, 0, 0]);
    if (back) this.b.box(this.m.paint, x - s * 0.12, y, z - c * 0.12, w, H, 0.2, h, flat("#14161a"));
    return H;
  }

  /** Street lamp beside the road, leaning over it. */
  lamp(i, side, { h = 9, color = "#ffd9a0", power = 2.6, reach = 21, off = 0.9, arm = 3.4, twin = false, glowK = 26, tint = flat("#2a2d31") } = {}) {
    const { t, b, m } = this;
    const w = side > 0 ? t.wl[i] : t.wr[i];
    const a = at(t, i, side * (w + off));
    const top = [a[0], a[1] + h, a[2]];
    b.tube(m.paint, [a[0], a[1] - 0.3, a[2]], top, 0.11, 0.07, 7, tint);
    b.tube(m.paint, [a[0], a[1] - 0.1, a[2]], [a[0], a[1] + 0.9, a[2]], 0.17, 0.15, 7, tint);
    for (const s of twin ? [side, -side] : [side]) {
      const e = [a[0] - t.lx[i] * s * arm, top[1] + 0.55, a[2] - t.lz[i] * s * arm];
      b.tube(m.paint, [top[0], top[1] - 0.05, top[2]], e, 0.055, 0.045, 5, tint);
      const hd = this.head(i);
      b.box(m.paint, e[0], e[1] - 0.06, e[2], 0.95, 0.12, 0.30, hd, tint);
      b.box(m.paint, e[0], e[1] - 0.10, e[2], 0.8, 0.045, 0.22, hd, glow(color, glowK));
      const c = hex(color, power);
      this.grid.add(e[0] - t.lx[i] * s * 1.2, e[2] - t.lz[i] * s * 1.2, reach, c, [t.tx[i], t.tz[i]]);
      this.lamps.push({ x: e[0], y: e[1], z: e[2], color, size: 1 });
    }
  }

  spot(x, z, r, color, k) {
    this.grid.add(x, z, r, hex(color, k));
  }

  #start() {
    const { t, b, m } = this;
    for (const [i, dark] of [[1, 0]]) {
      const h = this.head(i);
      const w = t.wl[i] + 0.9;
      const H = 7.2;
      for (const s of [1, -1]) {
        const p = at(t, i, s * w);
        for (const o of [-0.5, 0.5]) b.tube(m.metal, [p[0] + t.tx[i] * o, p[1], p[2] + t.tz[i] * o], [p[0] + t.tx[i] * o, p[1] + H + 1.4, p[2] + t.tz[i] * o], 0.13, 0.13, 8, flat("#5a6068"));
        for (let k = 0; k < 6; k++) b.tube(m.metal, [p[0] + t.tx[i] * (k % 2 ? 0.5 : -0.5), p[1] + k * 1.4, p[2] + t.tz[i] * (k % 2 ? 0.5 : -0.5)], [p[0] + t.tx[i] * (k % 2 ? -0.5 : 0.5), p[1] + (k + 1) * 1.4, p[2] + t.tz[i] * (k % 2 ? -0.5 : 0.5)], 0.05, 0.05, 5, flat("#5a6068"));
      }
      const c = at(t, i, 0);
      b.box(m.metal, c[0], c[1] + H, c[2], w * 2 + 0.6, 1.5, 1.1, h, flat("#22262c"));
      for (const f of [0, Math.PI]) {
        const q = this.rect("start");
        const W = Math.min(w * 2 - 1, 1.4 * q.ratio);
        this.board("start", c[0] + Math.sin(h + f) * 0.72, c[1] + H + 0.06, c[2] + Math.cos(h + f) * 0.72, W, h + f, 2.2, { back: false });
      }
      // The underside is a row of lamps
      for (let k = -5; k <= 5; k++) {
        const p = at(t, i, (k / 5) * (w - 1.5), H - 0.06);
        b.box(m.paint, p[0], p[1], p[2], 1.1, 0.05, 0.35, h, glow(dark ? "#fff" : "#dfe9ff", 14));
      }
      this.grid.add(c[0], c[2], 20, hex("#dfe9ff", 2.2));
    }
  }

  /** Arrow boards on the outside of tight bends. */
  #corners() {
    const { t, b, m } = this;
    let last = -99;
    for (let i = 0; i < t.n; i++) {
      if (Math.abs(t.k[i]) < 0.0088 || i - last < 7 || t.zone[i] === "tunnel") continue;
      last = i;
      const s = t.k[i] > 0 ? -1 : 1;
      const w = s > 0 ? t.wl[i] : t.wr[i];
      const p = at(t, i, s * (w + 0.85));
      const h = Math.atan2(-t.tx[i] - t.lx[i] * s * 0.5, -t.tz[i] - t.lz[i] * s * 0.5);
      for (const o of [-0.8, 0.8]) b.tube(m.paint, [p[0] + Math.cos(h) * o, p[1] - 0.2, p[2] - Math.sin(h) * o], [p[0] + Math.cos(h) * o, p[1] + 1.1, p[2] - Math.sin(h) * o], 0.05, 0.05, 5, flat("#3a3d42"));
      this.board(t.k[i] > 0 ? "arrowR" : "arrowL", p[0], p[1] + 1.0, p[2], 2.5, h, this.theme === "canyon" || this.theme === "coast" ? 0.02 : 0.9);
    }
  }

  jersey(side, use = () => true, tint = flat("#b9b6ae")) {
    sweep(this.b, this.m.concrete, this.t, side, [[0, -0.1], [0.02, 0.09], [0.2, 0.34], [0.27, 0.92], [0.45, 0.92], [0.52, 0.34], [0.7, 0.09], [0.72, -0.4]], { use, tint });
  }

  guardrail(side, use = () => true, tint = flat("#aab0b4")) {
    const { t, b, m } = this;
    for (const [lo, hi] of [[0.42, 0.74]]) {
      const w = (hi - lo) / 6;
      sweep(b, m.metal, t, side, [[0.10, lo], [0.03, lo + w], [0.0, lo + w * 2], [0.07, lo + w * 3], [0.0, lo + w * 4], [0.03, lo + w * 5], [0.10, hi]], { use, tint });
      sweep(b, m.metal, t, side, [[0.14, hi], [0.14, lo]], { use, tint: flat("#5a5f63") });
    }
    for (let i = 0; i < t.n; i += 2) {
      if (!use(i)) continue;
      const p = at(t, i, side * ((side > 0 ? t.wl[i] : t.wr[i]) + 0.2));
      b.box(m.metal, p[0], p[1] - 0.5, p[2], 0.12, 1.22, 0.1, this.head(i), flat("#70767b"));
      if (i % 8 === 0) b.box(m.paint, p[0], p[1] + 0.74, p[2], 0.1, 0.1, 0.05, this.head(i), glow(side > 0 ? "#ff5a30" : "#f4f6ff", 0.9));
    }
  }

  /** Concrete sides and supports where the road leaves the ground. */
  deck({ pillars = true, ground = 0, tint = flat("#a5a29a") } = {}) {
    const { t, b, m } = this;
    const up = (i) => t.py[i] > ground + 0.35;
    const high = (i) => t.py[i] > ground + 4.6;
    for (const s of [1, -1]) {
      sweep(b, m.concrete, t, s, [[0.72, 0.0], [0.72, -1.5], [-1.2, -1.9]], { use: (i) => high(i), tint });
      for (let i = 0; i < t.n; i++) {
        const j = (i + 1) % t.n;
        if (!up(i) || !up(j) || (high(i) && high(j) && pillars)) continue;
        const o = (k) => (s > 0 ? t.wl[k] : t.wr[k]) + 0.72;
        const [A, B] = [at(t, i, s * o(i)), at(t, j, s * o(j))];
        const [C, D] = [[B[0], ground - 0.3, B[2]], [A[0], ground - 0.3, A[2]]];
        const uv = [i * t.ds, 0, (i + 1) * t.ds, A[1] - ground];
        if (s > 0) b.quad(m.concrete, C, D, A, B, [uv[2], 0, uv[0], uv[3]], tint);
        else b.quad(m.concrete, D, C, B, A, uv, tint);
      }
    }
    if (!pillars) return;
    for (let i = 0; i < t.n; i++) {
      const j = (i + 1) % t.n;
      if (!high(i) || !high(j)) continue;
      const q = (k, s) => at(t, k, s > 0 ? t.wl[k] - 0.5 : -t.wr[k] + 0.5, -1.9);
      b.quad(m.concrete, q(i, 1), q(j, 1), q(j, -1), q(i, -1), [0, 0, 2, 18], flat("#77756f"));
      const c = at(t, i, 0);
      this.grid.shade(c[0], c[2], t.wl[i] + 1, 0.35);
      if (i % 13 !== 6) continue;
      const clear = this.map.near(c[0], c[2], 60, {}, (k) => t.py[k] < t.py[i] - 5);
      if (clear.i >= 0 && clear.dist < t.hw[clear.i] + 6) continue;
      const h = this.head(i);
      b.box(m.concrete, c[0], ground - 0.2, c[2], 3.4, c[1] - ground - 2.6, 1.9, h, tint);
      b.box(m.concrete, c[0], c[1] - 2.9, c[2], t.hw[i] * 1.5, 1.05, 2.3, h, tint);
      for (const s of [1, -1]) {
        b.box(m.paint, c[0] + Math.sin(h) * s * 1.0, ground + 4.4, c[2] + Math.cos(h) * s * 1.0, 1.4, 0.16, 0.1, h, glow("#ffb060", 9));
        this.grid.add(c[0] + Math.sin(h) * s * 3, c[2] + Math.cos(h) * s * 3, 11, hex("#ffb060", 1.2));
      }
    }
  }

  /** Walls, roof and light strips of a tunnel. */
  tunnel(use, { color = "#ffcf8a", tint = flat("#8f8c84"), h = 6.4, portal = true, power = 1.5 } = {}) {
    const { t, b, m } = this;
    const prof = [[0.72, -0.3], [0.72, 3.4], [0.2, 4.9], [-1.6, 6.0], [-4.2, h]];
    for (const s of [1, -1]) {
      sweep(b, m.concrete, t, s, prof, { use, tint });
      sweep(b, m.paint, t, s, [[0.70, 1.15], [0.70, 2.5]], { use, tint: flat("#c9c6ba", 0.8) });
      sweep(b, m.paint, t, s, [[0.69, 2.5], [0.69, 2.62]], { use, tint: glow("#2f7bff", 3.5) });
    }
    for (let i = 0; i < t.n; i++) {
      const j = (i + 1) % t.n;
      if (!use(i) || !use(j)) continue;
      const q = (k, s) => at(t, k, s > 0 ? t.wl[k] - 4.2 : -t.wr[k] + 4.2, h);
      b.quad(m.concrete, q(i, 1), q(j, 1), q(j, -1), q(i, -1), [0, 0, 2, 9], flat("#6a6861"));
      const c = at(t, i, 0);
      this.grid.shade(c[0], c[2], t.wl[i] + 1.5, 0.04);
      if (i % 4 === 0) {
        for (const s of [1, -1]) {
          const p = at(t, i, s * (t.hw[i] - 2.9), h - 0.42);
          b.box(m.paint, p[0], p[1], p[2], 0.34, 0.1, 2.5, this.head(i), glow(color, 20));
          this.grid.add(p[0], p[2], 11, hex(color, power), [t.tx[i], t.tz[i]]);
        }
      }
    }
    if (!portal) return;
    for (let i = 0; i < t.n; i++) {
      const j = (i + 1) % t.n;
      if (use(i) === use(j)) continue;
      const k = use(i) ? i : j;
      const f = use(i) ? 1 : -1;
      const h0 = this.head(k) + (f > 0 ? 0 : Math.PI);
      const c = at(t, k, 0);
      const W = t.wl[k] + 0.7;
      const o = [Math.sin(h0) * 0.6, Math.cos(h0) * 0.6];
      for (const s of [1, -1]) {
        const p = at(t, k, s * (W + 3.5));
        b.box(m.concrete, p[0] + o[0], p[1] - 3, p[2] + o[1], 7.0, h + 6, 1.4, h0, tint);
      }
      b.box(m.concrete, c[0] + o[0], c[1] + h - 0.1, c[2] + o[1], W * 2 + 14, 3.2, 1.6, h0, tint);
      const q = this.rect("stripe");
      for (let a = -3; a <= 3; a++) {
        const p = at(t, k, a * 2.9);
        this.b.quad(m.sign, ...this.#face(p[0] + Math.sin(h0) * 1.45, p[1] + h + 0.05, p[2] + Math.cos(h0) * 1.45, 2.9, 0.6, h0), q.uv, [1, 1, 1, 0.8]);
      }
    }
  }

  #face(x, y, z, w, H, h) {
    const P = (a, v) => [x + (Math.cos(h) * a * w) / 2, y + v * H, z - (Math.sin(h) * a * w) / 2];
    return [P(-1, 0), P(1, 0), P(1, 1), P(-1, 1)];
  }

  plane(mat, y, pad, cell = 60, tint = [1, 1, 1, 0], skip = () => false) {
    const g = this.grid;
    const [x0, z0] = [g.x0 - pad, g.z0 - pad];
    const [W, H] = [g.w * g.res + pad * 2, g.h * g.res + pad * 2];
    for (let x = 0; x < W; x += cell) for (let z = 0; z < H; z += cell) {
      const [a, b] = [x0 + x, z0 + z];
      if (skip(a + cell / 2, b + cell / 2)) continue;
      this.b.quad(mat, [a, y, b + cell], [a + cell, y, b + cell], [a + cell, y, b], [a, y, b], [a, -b - cell, a + cell, -b], tint);
    }
  }

  building(mat, x, z, h, sx, sz, H, { floor = 3.4, win = 2.6, style = 1, tint = flat("#9a9690"), base = 0, seed = this.r.int(900), crown = null, roof = true } = {}) {
    const { b, m, r } = this;
    b.box(mat, x, base, z, sx, H, sz, h, tint, { aux: [seed, floor, win, style] });
    if (roof) {
      for (let k = 0; k < 3; k++) {
        const [a, c] = [r.range(-0.3, 0.3) * sx, r.range(-0.3, 0.3) * sz];
        b.box(m.slab, x + Math.cos(h) * a + Math.sin(h) * c, base + H, z - Math.sin(h) * a + Math.cos(h) * c, r.range(2, 6), r.range(1.5, 4), r.range(2, 6), h, flat("#54565a"));
      }
      // Parapet
      for (const [a, c, w, d] of [[0, sz / 2, sx + 0.5, 0.4], [0, -sz / 2, sx + 0.5, 0.4], [sx / 2, 0, 0.4, sz], [-sx / 2, 0, 0.4, sz]]) b.box(m.slab, x + Math.cos(h) * a + Math.sin(h) * c, base + H - 0.2, z - Math.sin(h) * a + Math.cos(h) * c, w, 1.0, d, h, flat("#6a6b6d"));
    }
    if (crown) for (const [a, c, w, d] of [[0, sz / 2 + 0.25, sx + 0.7, 0.16], [0, -sz / 2 - 0.25, sx + 0.7, 0.16], [sx / 2 + 0.25, 0, 0.16, sz + 0.7], [-sx / 2 - 0.25, 0, 0.16, sz + 0.7]]) b.box(m.paint, x + Math.cos(h) * a + Math.sin(h) * c, base + H - 1.1, z - Math.sin(h) * a + Math.cos(h) * c, w, 0.35, d, h, glow(crown, 7));
  }

  /** Is a rotated rectangle clear of every road? */
  free(x, z, h, sx, sz, gap) {
    const c = Math.cos(h);
    const s = Math.sin(h);
    for (const a of [-0.5, 0, 0.5]) for (const b of [-0.5, 0, 0.5]) if (this.map.clear(x + c * a * sx + s * b * sz, z - s * a * sx + c * b * sz) < gap) return false;
    return true;
  }

  /* ------------------------------------------------ Кобальт-Сити ------------------------------------------------ */
  city() {
    const { t, b, m, r } = this;
    const wall = [facade({ wall: "plaster", litShare: 0.34 }), facade({ wall: "brick", litShare: 0.38 }), facade({ wall: "concrete", litShare: 0.3, glow: 1.1 })];
    const paving = surface("paving", { scale: 0.3, gray: 0.7, lift: 0.9 });
    const ground = surface("road2", { scale: 0.12 });
    this.plane(ground, -0.08, 380, 60, flat("#a8acb4", 0.6));
    const low = (i) => t.py[i] < 0.6;
    const tun = this.zone("tunnel");
    for (const s of [1, -1]) {
      this.jersey(s);
      sweep(b, paving, t, s, [[0.7, 0.16], [7.5, 0.16], [7.5, -0.1]], { use: low, tint: flat("#b9bcc4") });
      // Light line along the barrier
      sweep(b, m.paint, t, s, [[0.262, 0.80], [0.266, 0.86]], { use: (i) => i % 6 < 5, tint: glow(s > 0 ? "#18c8ff" : "#ff2f86", 3.4) });
    }
    this.deck();
    this.tunnel(tun, { color: "#dfe8ff" });
    for (let i = 4, k = 0; i < t.n; i += 14, k++) if (!tun(i)) this.lamp(i, k % 2 ? 1 : -1, { color: k % 3 ? "#e4ecff" : "#ffe2b8", power: 2.1, h: 9.5 });

    // Street walls of buildings
    const tints = ["#8d8a86", "#6e7480", "#a79c8d", "#565b66", "#8a7468", "#7e8a94"];
    for (const s of [1, -1]) {
      let i = 0;
      while (i < t.n) {
        const sx = r.range(20, 44);
        const step = Math.ceil((sx + r.range(0.6, 3)) / t.ds);
        const k = (i + (step >> 1)) % t.n;
        i += step;
        const sz = r.range(18, 32);
        const el = t.py[k] > 3;
        const d = (s > 0 ? t.wl[k] : t.wr[k]) + 8.2 + sz / 2 + (el ? r.range(4, 14) : 0);
        const p = at(t, k, s * d);
        const h = this.head(k) + (s > 0 ? -Math.PI / 2 : Math.PI / 2);
        if (!this.free(p[0], p[2], h, sx, sz, 5.5)) continue;
        const H = r() < 0.3 ? r.range(60, 130) : r.range(18, 58);
        const style = H > 62 ? r.pick([0, 0, 2]) : r.pick([1, 1, 2, 3]);
        const mat = style === 0 ? wall[2] : r.pick(wall);
        const neon = r.pick(["#18c8ff", "#ff2f86", "#ffb020", "#8a6bff", "#39f5a0"]);
        this.building(mat, p[0], p[2], h, sx, sz, H, { style, floor: style === 0 ? 3.9 : r.range(3.2, 3.7), win: style === 0 ? r.range(1.5, 2.4) : r.range(2.2, 3.4), tint: flat(r.pick(tints), style === 0 ? 0.5 : 1), crown: r() < 0.45 ? neon : null });
        if (el) continue;
        // Shopfronts: bright ground floor, awning, sign
        const f = [Math.sin(h), Math.cos(h)];
        const c = [Math.cos(h), -Math.sin(h)];
        const n = Math.floor(sx / 7);
        for (let q = 0; q < n; q++) {
          const a = (q + 0.5 - n / 2) * (sx / n);
          const X = p[0] + f[0] * (sz / 2 + 0.06) + c[0] * a;
          const Z = p[2] + f[1] * (sz / 2 + 0.06) + c[1] * a;
          const col = r.pick(["#ffd9a8", "#fff1dc", "#cfe4ff", "#ffc27a"]);
          if (r() < 0.78) {
            const br = r.range(0.9, 2.6);
            b.box(m.paint, X, 0.5, Z, sx / n - 1.2, 2.5, 0.1, h, glow(col, br));
            for (const e of [-0.5, -0.17, 0.17, 0.5]) b.box(m.paint, X + c[0] * e * (sx / n - 1.2) + f[0] * 0.08, 0.16, Z + c[1] * e * (sx / n - 1.2) + f[1] * 0.08, 0.14, 2.95, 0.14, h, flat("#121418"));
            this.grid.add(X + f[0] * 2.5, Z + f[1] * 2.5, 9, hex(col, br * 0.42));
          }
          if (r() < 0.55) {
            const key = "neon" + r.int(16);
            this.board(key, X + f[0] * 0.28, 3.35, Z + f[1] * 0.28, Math.min(sx / n - 1, 5), h, 3.2, { flicker: r() < 0.2 ? r.range(1, 9) : 0 });
            this.grid.add(X + f[0] * 4, Z + f[1] * 4, 10, hex(neon, 0.55));
          }
        }
        if (r() < 0.5) this.board("tall" + r.int(6), p[0] + f[0] * (sz / 2 + 0.9) + c[0] * (sx / 2 - 0.6), 6, p[2] + f[1] * (sz / 2 + 0.9) + c[1] * (sx / 2 - 0.6), 1.7, h + Math.PI / 2, 3, { flicker: r() < 0.3 ? 3 : 0 });
        if (H > 30 && r() < 0.35) this.board("ad" + r.int(6), p[0] + f[0] * (sz / 2 + 0.3), r.range(10, 16), p[2] + f[1] * (sz / 2 + 0.3), Math.min(sx * 0.7, 20), h, 2.0);
      }
    }
    // Street trees under the lamps
    const P = plants();
    for (const s of [1, -1]) for (let i = 5; i < t.n; i += 9) {
      if (!low(i) || tun(i) || r() < 0.25) continue;
      const p = at(t, i, s * ((s > 0 ? t.wl[i] : t.wr[i]) + 3.4));
      if (this.map.clear(p[0], p[2]) < 2.4) continue;
      const q = r.range(5.5, 8.5);
      this.card(P, [2, 3], p[0], 0.1, p[2], q, { sway: 0.5, tint: [0.8, 0.95, 0.75, 0] });
      b.box(m.concrete, p[0], 0.1, p[2], 1.3, 0.35, 1.3, this.head(i), flat("#8a8d94"));
    }
    // Blocks behind, out to the horizon
    for (let n = 0; n < 420; n++) {
      const a = r() * Math.PI * 2;
      const R = 120 + Math.sqrt(r()) * 900;
      const x = 240 + Math.cos(a) * R;
      const z = -40 + Math.sin(a) * R;
      const [sx, sz] = [r.range(24, 48), r.range(24, 48)];
      const c = this.map.clear(x, z, 120);
      if (c < 46 || !this.free(x, z, 0, sx, sz, 34)) continue;
      const H = r() < 0.25 ? r.range(90, 210) : r.range(25, 90);
      const style = H > 80 ? 0 : r.pick([1, 2, 3]);
      this.building(r.pick(wall), x, z, r.pick([0, 0.3, -0.2]), sx, sz, H, { style, win: r.range(2, 3.2), tint: flat(r.pick(tints), style === 0 ? 0.5 : 1), crown: r() < 0.3 ? r.pick(["#18c8ff", "#ff2f86", "#ffb020"]) : null, roof: false });
    }
    // Gantries with road signs
    for (const f of [0.09, 0.33, 0.47, 0.84]) this.#gantry(Math.floor(f * t.n), f < 0.5 ? "road2" : "road3", "ad" + Math.floor(f * 11) % 6);
  }

  #gantry(i, signKey, adKey) {
    const { t, b, m } = this;
    const h = this.head(i);
    const w = t.wl[i] + 1.1;
    for (const s of [1, -1]) {
      const p = at(t, i, s * w);
      b.tube(m.metal, [p[0], p[1] - 0.2, p[2]], [p[0], p[1] + 8.3, p[2]], 0.17, 0.14, 8, flat("#3c4147"));
    }
    const c = at(t, i, 0);
    for (const y of [6.6, 7.8]) b.box(m.metal, c[0], c[1] + y, c[2], w * 2, 0.18, 0.18, h, flat("#3c4147"));
    const p = at(t, i, t.hw[i] * 0.45, 6.0);
    const q = at(t, i, -t.hw[i] * 0.5, 6.1);
    this.board(signKey, p[0] - Math.sin(h) * 0.3, p[1], p[2] - Math.cos(h) * 0.3, 7.2, h + Math.PI, 0.9);
    this.board(adKey, q[0] - Math.sin(h) * 0.3, q[1], q[2] - Math.cos(h) * 0.3, 7.4, h + Math.PI, 1.8);
  }

  /* ------------------------------------------------ Порт Вермель ------------------------------------------------ */
  container(x, y, z, h, color, L = 12.19) {
    this.b.box(this.mc, x, y, z, 2.44, 2.59, L, h, color, { scale: 1 });
    // Doors and corner posts
    const { b, m } = this;
    for (const s of [1, -1]) b.box(m.metal, x + Math.sin(h) * s * (L / 2 + 0.02), y + 0.1, z + Math.cos(h) * s * (L / 2 + 0.02), 2.2, 2.35, 0.05, h, [color[0] * 0.7, color[1] * 0.7, color[2] * 0.7, 0], { top: false });
  }

  port() {
    const { t, b, m, r } = this;
    this.mc = surface("container", { scale: 0.38, gray: 1, lift: 2.1, bump: 1.6, rough: 0.75, metal: 0.1 });
    const shed = surface("metal", { scale: 0.3, gray: 1, lift: 3.2, bump: 1.2, rough: 1 });
    const ground = surface("slab", { scale: 0.14, bump: 0.8 });
    const QX = -46; // the quay
    this.plane(ground, -0.08, 300, 60, flat("#c8c6c0", 0.62), (x) => x < QX - 30);
    const g = this.grid;
    const [z0, z1] = [g.z0 - 300, g.z0 + g.h * g.res + 300];
    b.quad(ground, [QX - 30, -0.08, z1], [-60 + 14, -0.08, z1], [-46, -0.08, z0], [QX - 30, -0.08, z0], [0, z0, 30, z1], flat("#c8c6c0", 0.62));
    b.quad(m.concrete, [QX - 30, -5, z0], [QX - 30, -5, z1], [QX - 30, 0.5, z1], [QX - 30, 0.5, z0], [0, 0, z1 - z0, 5], flat("#8a8880"));
    b.box(m.concrete, QX - 29.6, -0.1, (z0 + z1) / 2, 0.8, 0.5, z1 - z0, 0, flat("#c2a13a"));
    const sea = water({ color: [0.008, 0.016, 0.02], size: 0.5 });
    for (let z = z0 - 300; z < z1 + 300; z += 200) for (let x = QX - 30 - 1400; x < QX - 30; x += 200) b.quad(sea, [x, -3.4, z + 200], [x + 200, -3.4, z + 200], [x + 200, -3.4, z], [x, -3.4, z]);

    const tun = this.zone("tunnel");
    for (const s of [1, -1]) {
      this.jersey(s, (i) => !tun(i), (i) => (Math.floor(i / 3) % 2 && Math.abs(t.k[i]) > 0.007 ? flat("#b3261c") : flat("#a9a69e")));
    }
    this.deck({ pillars: true });
    this.tunnel(tun, { color: "#ffb45e" });
    for (let i = 6, k = 0; i < t.n; i += 13, k++) if (!tun(i)) this.lamp(i, k % 2 ? 1 : -1, { color: "#ffae52", power: 2.5, h: 10.5, reach: 23 });

    const cols = ["#a33a24", "#1f4f86", "#2d6b4a", "#c9821f", "#8d9196", "#6b2233", "#31383f", "#b8b2a2", "#0f6d78"].map((c) => flat(c, 0.75));
    for (const s of [1, -1]) {
      for (let i = 20; i < t.n - 12; i += 7) {
        if (tun(i) || r() < 0.16) continue;
        for (let row = 0; row < 2; row++) {
          const d = (s > 0 ? t.wl[i] : t.wr[i]) + 4.2 + row * 2.9;
          const p = at(t, i, s * d);
          const h = this.head(i);
          if (p[0] < QX - 14 || !this.free(p[0], p[2], h, 2.6, 12.4, 2.3)) continue;
          const n = 1 + r.int(3) + row;
          for (let k = 0; k < n && (k === 0 || r() < 0.9); k++) this.container(p[0] + r.range(-0.1, 0.1), k * 2.6, p[2], h, r.pick(cols));
        }
      }
    }
    // Yard blocks between the roads
    for (let x = 30; x < 680; x += 46) for (let z = -520; z < 420; z += 52) {
      if (r() < 0.42 || !this.free(x, z, 0, 30, 40, 11)) continue;
      const n = 2 + r.int(3);
      for (let a = 0; a < 7; a++) for (let c = 0; c < 3; c++) for (let k = 0; k < n + r.int(2); k++) this.container(x + (a - 3) * 2.75, k * 2.6, z + (c - 1) * 12.7, 0, r.pick(cols));
    }
    // Sheds
    for (const [x, z, h, sx, sz] of [[-26, 330, 0, 30, 70], [120, 560, 0.2, 90, 36], [820, 40, 0.1, 44, 110], [560, -300, 0.15, 70, 44], [110, 90, 0, 60, 90], [110, -40, 0, 50, 60], [500, 40, -0.2, 70, 50], [430, -330, 0, 50, 70], [-24, -420, 0, 26, 90], [620, 260, -0.1, 80, 50]]) {
      if (!this.free(x, z, h, sx, sz, 7)) continue;
      const H = r.range(9, 14);
      b.box(shed, x, -0.1, z, sx, H, sz, h, flat(r.pick(["#5d7486", "#7d8a83", "#8a5340", "#9a9c96"])), { topMat: m.metal });
      for (let q = -1; q <= 1; q++) for (const s of [1, -1]) {
        const X = x + Math.cos(h) * s * (sx / 2 + 0.05) + Math.sin(h) * q * sz * 0.3;
        const Z = z - Math.sin(h) * s * (sx / 2 + 0.05) + Math.cos(h) * q * sz * 0.3;
        b.box(m.metal, X, 0, Z, 0.12, 5, 5.5, h, flat("#4b5157"));
        b.box(m.paint, X + Math.cos(h) * s * 0.3, 6.1, Z - Math.sin(h) * s * 0.3, 0.3, 0.14, 1.0, h, glow("#fff0d0", 16));
        this.grid.add(X + Math.cos(h) * s * 4, Z - Math.sin(h) * s * 4, 15, hex("#fff0d0", 1.3));
      }
    }
    // Floodlight masts
    for (const [x, z] of [[-30, -150], [-30, 60], [-30, 230], [100, 330], [300, 330], [330, 20], [560, -40], [560, -290], [200, -420], [110, -260], [780, -190], [500, 250]]) {
      if (this.map.clear(x, z) < 3) continue;
      b.tube(m.metal, [x, -0.1, z], [x, 27, z], 0.42, 0.2, 8, flat("#6a7076"));
      b.tube(m.metal, [x, 26.6, z], [x, 27.4, z], 1.7, 1.7, 12, flat("#3a3e43"), true);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        b.box(m.paint, x + Math.sin(a) * 1.9, 26.5, z + Math.cos(a) * 1.9, 0.8, 0.5, 0.25, a, glow("#e6efff", 32));
      }
      this.grid.add(x, z, 62, hex("#cfe0ff", 0.85));
      this.lamps.push({ x, y: 27, z, color: "#dfeaff", size: 3 });
    }
    for (const z of [-330, -170, 10, 190, 350]) this.#crane(QX - 20, z);
    this.#ship(QX - 30 - 24, -90, 210);
    this.#ship(QX - 30 - 24, 220, 150);
    this.#gantry(Math.floor(0.11 * t.n), "road0", "ad0");
    this.#gantry(Math.floor(0.45 * t.n), "road1", "ad4");
    // City lights across the water
    const far = facade({ wall: "concrete", litShare: 0.42, glow: 1.6 });
    for (let k = 0; k < 90; k++) this.building(far, -1150 - r() * 260, r.range(-1100, 1100), 0, r.range(26, 60), r.range(26, 60), r.range(20, 150), { base: -6, style: r.pick([0, 1, 2]), roof: false, tint: flat("#555a66") });
    for (let k = 0; k < 70; k++) {
      const a = r.range(-1.3, 1.3);
      const R = r.range(950, 1300);
      this.building(far, 300 + Math.cos(a) * R, -60 + Math.sin(a) * R, a, r.range(26, 60), r.range(26, 60), r.range(18, 110), { style: r.pick([0, 1, 2]), roof: false, tint: flat("#555a66") });
    }
  }

  #crane(x, z) {
    const { b, m } = this;
    const c = flat("#b33a1e", 0.8);
    const leg = (a, d, y0, a2, d2, y1, w = 0.75) => b.tube(m.metal, [x + a, y0, z + d], [x + a2, y1, z + d2], w, w, 6, c);
    for (const d of [-9, 9]) {
      leg(-8, d, 0, -8, d, 46);
      leg(14, d, 0, 12, d, 46);
      leg(-8, d, 15, 13, d, 15, 0.6);
      leg(-8, d, 15, 12, d, 44, 0.35);
      b.box(m.metal, x - 8, -0.1, z + d, 2.4, 1.8, 4, 0, flat("#2b2e33"));
      b.box(m.metal, x + 14, -0.1, z + d, 2.4, 1.8, 4, 0, flat("#2b2e33"));
    }
    for (const a of [-8, 12]) leg(a, -9, 45, a, 9, 45, 0.6);
    for (const d of [-2.4, 2.4]) b.box(m.metal, x - 20, 41, z + d, 92, 2.0, 0.9, 0, c);
    for (let k = -60; k <= 22; k += 7) b.box(m.metal, x + k, 41.4, z, 0.4, 0.5, 5, 0, c);
    leg(0, 0, 43, 0, 0, 64, 0.5);
    b.tube(m.metal, [x, 63, z], [x - 55, 43, z], 0.16, 0.16, 5, c);
    b.tube(m.metal, [x, 63, z], [x + 20, 43, z], 0.16, 0.16, 5, c);
    b.box(m.paint, x - 15, 37, z, 4, 3, 3, 0, flat("#d8dadd"));
    for (const [a, y] of [[-65, 43], [0, 64.5], [25, 43]]) b.box(m.paint, x + a, y, z, 0.7, 0.7, 0.7, 0, glow("#ff2418", 30));
    for (const a of [-40, -22, 4]) {
      b.box(m.paint, x + a, 40.6, z, 1.4, 0.2, 1.0, 0, glow("#f4f0ff", 34));
      this.grid.add(x + a, z, 30, hex("#f0ecff", 0.9));
    }
  }

  #ship(x, z, L) {
    const { b, m, r } = this;
    const hull = flat("#3a1512", 1);
    b.box(m.metal, x, -4, z, 30, 13, L, 0, hull);
    b.box(m.metal, x, 8.6, z, 30.4, 0.9, L, 0, flat("#c9ccd0", 0.6));
    for (let q = -L / 2 + 14; q < L / 2 - 34; q += 13) for (let a = -4; a <= 4; a++) for (let k = 0; k < 2 + r.int(4); k++) this.b.box(this.mc, x + a * 2.6, 9.4 + k * 2.6, z + q, 2.44, 2.59, 12.2, 0, flat(r.pick(["#a33a24", "#1f4f86", "#2d6b4a", "#c9821f", "#8d9196"]), 0.7));
    b.box(m.paint, x, 9, z + L / 2 - 16, 26, 24, 12, 0, flat("#d0d2d4", 0.7));
    for (let k = 0; k < 6; k++) b.box(m.paint, x, 12 + k * 3.3, z + L / 2 - 22.1, 22, 1.0, 0.1, 0, glow("#ffe6bc", 2.6));
    b.box(m.paint, x, 34, z + L / 2 - 16, 0.6, 6, 0.6, 0, glow("#ff3020", 8));
  }

  /* ------------------------------------------------ land ------------------------------------------------ */
  /** Height field that meets the road everywhere. shape(x, z, n, q) returns the natural height at distance q from the road. */
  land(mat, shape, { cell = 6, pad = 380, force = () => [0, 0, 0, 0], tint = () => [1, 1, 1, 0] } = {}) {
    const { t } = this;
    const g = this.grid;
    const [x0, z0] = [g.x0 - pad, g.z0 - pad];
    const nx = Math.ceil((g.w * g.res + pad * 2) / cell);
    const nz = Math.ceil((g.h * g.res + pad * 2) / cell);
    const H = new Float32Array((nx + 1) * (nz + 1));
    const Q = new Float32Array(H.length);
    const n = {};
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const [x, z] = [x0 + i * cell, z0 + j * cell];
      this.map.near(x, z, 260, n);
      const k = j * (nx + 1) + i;
      const q = n.i < 0 ? 260 : n.dist - (n.d > 0 ? t.wl[n.i] : t.wr[n.i]);
      Q[k] = q;
      const edge = n.i < 0 ? 0 : t.py[n.i] + t.ly[n.i] * clamp(n.d, -14, 14) - 0.45;
      const natural = shape(x, z, n, q);
      H[k] = n.i < 0 ? natural : lerp(edge, natural, smooth(cell * 1.3, cell * 1.3 + 9, q));
    }
    this.heightAt = (x, z) => {
      const [u, v] = [clamp((x - x0) / cell, 0, nx - 0.01), clamp((z - z0) / cell, 0, nz - 0.01)];
      const [i, j] = [Math.floor(u), Math.floor(v)];
      const k = j * (nx + 1) + i;
      return lerp(lerp(H[k], H[k + 1], u - i), lerp(H[k + nx + 1], H[k + nx + 2], u - i), v - j);
    };
    const CH = 24;
    for (let a = 0; a < nx; a += CH) for (let c = 0; c < nz; c += CH) {
      const [p, nn, uv, tn, idx] = [[], [], [], [], []];
      const [w, h] = [Math.min(CH, nx - a), Math.min(CH, nz - c)];
      const ax = [];
      for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) {
        const [I, J] = [a + i, c + j];
        const k = J * (nx + 1) + I;
        const [x, z] = [x0 + I * cell, z0 + J * cell];
        const dx = H[J * (nx + 1) + Math.min(nx, I + 1)] - H[J * (nx + 1) + Math.max(0, I - 1)];
        const dz = H[Math.min(nz, J + 1) * (nx + 1) + I] - H[Math.max(0, J - 1) * (nx + 1) + I];
        const l = Math.hypot(dx, 2 * cell, dz);
        p.push(x, H[k], z);
        nn.push(-dx / l, (2 * cell) / l, -dz / l);
        uv.push(x, z);
        tn.push(...tint(x, z, H[k], Q[k]));
        ax.push(...force(x, z, H[k], Q[k]));
      }
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const k = j * (w + 1) + i;
        // Split along the shorter diagonal: ridges look less like stairs.
        if (Math.abs(p[k * 3 + 1] - p[(k + w + 2) * 3 + 1]) < Math.abs(p[(k + 1) * 3 + 1] - p[(k + w + 1) * 3 + 1])) idx.push(k, k + w + 1, k + w + 2, k, k + w + 2, k + 1);
        else idx.push(k, k + w + 1, k + 1, k + 1, k + w + 1, k + w + 2);
      }
      this.b.land(mat, p, nn, uv, tn, ax, idx);
    }
    // Verge: a finer strip right behind the barrier
    for (const s of [1, -1]) sweep(this.b, mat, t, s, [[0.05, -0.02], [2.6, -0.10], [7.2, -0.42], [8.4, -1.2]], { tint: [1, 1, 1, 0] });
  }

  card(mat, cell, x, y, z, size, { tint = [1, 1, 1, 0], sway = 1, turn = this.r() * 3.14, cells = 2 } = {}) {
    const cards = typeof cell === "number" ? [cell, cell] : cell;
    for (let k = 0; k < cells; k++) {
      const c = cards[k % 2];
      const u = (c % 4) / 4;
      const v = 0.5 - Math.floor(c / 4) / 2;
      const a = turn + (k * Math.PI) / cells;
      const [dx, dz] = [(Math.cos(a) * size) / 2, (-Math.sin(a) * size) / 2];
      const s = this.b.set(mat, x, z);
      const n = [Math.sin(a), 0, Math.cos(a)];
      const q = s.p.length / 3;
      s.p.push(x - dx, y, z - dz, x + dx, y, z + dz, x + dx, y + size, z + dz, x - dx, y + size, z - dz);
      for (let i = 0; i < 4; i++) {
        s.n.push(...n);
        s.t.push(...tint);
        s.a.push(i > 1 ? sway : 0, i > 1 ? 1 : 0.35, 0, 0);
      }
      const e = 0.002;
      s.uv.push(u + e, v + e, u + 0.25 - e, v + e, u + 0.25 - e, v + 0.5 - e, u + e, v + 0.5 - e);
      s.i.push(q, q + 1, q + 2, q, q + 2, q + 3);
    }
  }

  boulder(mat, x, y, z, s, seed) {
    const key = seed % 5;
    this.rocks ??= {};
    const g = (this.rocks[key] ??= makeRock(key));
    const a = this.r() * 6.28;
    const [c, q] = [Math.cos(a), Math.sin(a)];
    const sy = s * this.r.range(0.55, 1.0);
    const p = [];
    const n = [];
    for (let i = 0; i < g.p.length; i += 3) {
      p.push(x + (g.p[i] * c + g.p[i + 2] * q) * s, y + g.p[i + 1] * sy, z + (-g.p[i] * q + g.p[i + 2] * c) * s);
      n.push(g.n[i] * c + g.n[i + 2] * q, g.n[i + 1], -g.n[i] * q + g.n[i + 2] * c);
    }
    const k = this.r.range(0.8, 1.1);
    this.b.mesh(mat, p, n, g.uv, g.i, [k, k, k, 0], [1, 0, 0, 0], [x, z]);
  }

  /* ------------------------------------------------ Рудник Солто ------------------------------------------------ */
  canyon() {
    const { t, b, m, r, noise } = this;
    const mat = terrain({ flat: "sand", second: "soil", rock: "redrock", tint: [1.15, 1.0, 0.86], rockTint: [1.25, 0.95, 0.78], rockScale: 0.085, scale: 0.22, mix: 0.54, strata: 0.9 });
    const tun = this.zone("tunnel");
    const side = (i, s) => {
      const u = (i / t.n) * 9;
      return lerp(noise(u + (s > 0 ? 0 : 31.7), 3.3), noise((i / t.n - 1) * 9 + (s > 0 ? 0 : 31.7), 3.3), smooth(0.93, 1, i / t.n));
    };
    const mesa = (x, z) => {
      const a = noise.fbm(x * 0.0042, z * 0.0042, 3);
      const k = smooth(0.50, 0.56, a) * 34 + smooth(0.60, 0.64, a) * 30;
      return k + noise.fbm(x * 0.02, z * 0.02, 4) * 9 - 4;
    };
    this.land(mat, (x, z, n, q) => {
      const far = mesa(x, z) + 8;
      if (n.i < 0) return far + 14;
      const y = t.py[n.i];
      const w = side(n.i, n.d > 0 ? 1 : -1);
      const tunnelTop = tun(n.i) ? 30 : 0;
      const jag = (noise.fbm(x * 0.05, z * 0.05, 4) - 0.5) * 16;
      const cliff = smooth(0.40, 0.56, w);
      const rise = cliff * (22 + 26 * noise(x * 0.012, z * 0.012)) * smooth(9, 30 + jag, q) + cliff * smooth(40, 75, q + jag) * 20;
      const drop = (1 - cliff) * -13 * smooth(10, 60, q);
      const near = y + rise + drop + jag * smooth(10, 34, q) * 0.5 + tunnelTop * smooth(9, 20, q);
      return lerp(near, Math.max(far, near * 0.35), smooth(70, 200, q));
    }, { cell: 5.5, pad: 420 });
    for (const s of [1, -1]) this.guardrail(s, (i) => !tun(i) && side(i, s) < 0.58);
    for (const s of [1, -1]) this.jersey(s, (i) => !tun(i) && side(i, s) >= 0.58, flat("#b08a68"));
    this.tunnel(tun, { color: "#ffdcb4", tint: flat("#a89078"), power: 9 });
    this.#mountainOver(mat, tun, 30);
    const P = plants();
    for (let k = 0; k < 2600; k++) {
      const i = r.int(t.n);
      const s = r() < 0.5 ? 1 : -1;
      const d = (s > 0 ? t.wl[i] : t.wr[i]) + 2.2 + r() ** 2 * 120;
      const p = at(t, i, s * d);
      if (tun(i) || this.map.clear(p[0], p[2]) < 1.8) continue;
      const y = this.heightAt(p[0], p[2]);
      const slope = Math.hypot(this.heightAt(p[0] + 3, p[2]) - y, this.heightAt(p[0], p[2] + 3) - y) / 3;
      const q = r();
      if (q < 0.10 && slope < 0.5) this.card(P, 4, p[0], y - 0.2, p[2], r.range(5, 8.5), { sway: 0.2, tint: [1.1, 1.0, 0.85, 0] });
      else if (q < 0.55 && slope < 0.7) this.card(P, q < 0.3 ? 5 : 7, p[0], y - 0.15, p[2], r.range(1.0, 2.5), { tint: [1.25, 1.02, 0.62, 0] });
      else if (slope < 0.55) this.boulder(mat, p[0], y - 0.3, p[2], r() < 0.08 ? r.range(2.2, 5) : r.range(0.3, 1.3), r.int(5));
    }
    // Mine headframe and sheds by the start
    const shed = surface("iron", { scale: 0.35, bump: 1.4, rough: 1, gray: 0.3, lift: 1.3 });
    for (const [f, s, d, sx, sz, H] of [[0.985, 1, 30, 16, 26, 8], [0.03, -1, 34, 22, 14, 7], [0.055, 1, 32, 12, 18, 9], [0.99, -1, 30, 14, 24, 8], [0.01, -1, 62, 20, 12, 7], [0.045, -1, 30, 12, 20, 6], [0.35, 1, 36, 14, 18, 7], [0.36, -1, 34, 12, 16, 6], [0.58, 1, 40, 16, 12, 7], [0.80, -1, 36, 12, 20, 8]]) {
      const i = Math.floor(f * t.n);
      const p = at(t, i, s * (t.wl[i] + d));
      const y = this.heightAt(p[0], p[2]);
      const h = this.head(i);
      if ([-1, 1].some((a) => Math.abs(this.heightAt(p[0] + a * 11, p[2] + a * 9) - y) > 4 || Math.abs(this.heightAt(p[0] + a * 11, p[2] - a * 9) - y) > 4)) continue;
      b.box(shed, p[0], y - 3, p[2], sx, H + 3, sz, h, flat("#b98a62"));
      b.box(shed, p[0], y + H, p[2], sx + 1.4, 0.3, sz + 1.4, h, flat("#8a5a3c"));
    }
    const i0 = Math.floor(0.965 * t.n);
    const q = at(t, i0, -(t.wr[i0] + 44));
    const y0 = this.heightAt(q[0], q[2]);
    for (const [a, c] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) b.tube(m.metal, [q[0] + a, y0 - 4, q[2] + c], [q[0] + a * 0.3, y0 + 30, q[2] + c * 0.3], 0.4, 0.3, 6, flat("#7a4630"));
    for (let k = 0; k < 6; k++) {
      const w = lerp(6, 1.8, k / 6);
      for (const [a, c, e, f] of [[-w, -w, w, -w], [w, -w, w, w], [w, w, -w, w], [-w, w, -w, -w]]) b.tube(m.metal, [q[0] + a, y0 + k * 5, q[2] + c], [q[0] + e * 0.9, y0 + k * 5 + 4, q[2] + f * 0.9], 0.14, 0.14, 5, flat("#7a4630"));
    }
    b.tube(m.metal, [q[0], y0 + 31, q[2] - 0.3], [q[0], y0 + 31, q[2] + 0.3], 3, 3, 20, flat("#4a2c20"), true);
    for (const f of [0.02, 0.30, 0.62, 0.86]) this.#hoarding(Math.floor(f * t.n), f < 0.5 ? -1 : 1, "ad" + (Math.floor(f * 20) % 6));
    this.#gantry(Math.floor(0.075 * t.n), "road4", "ad5");
    this.#poles();
    for (let i = 8; i < t.n; i += 60) if (!tun(i)) this.lamp(i, 1, { color: "#ffcf96", power: 0.5, h: 8 });
  }

  /** Cap of rock above a tunnel so that it reads as a mountain. */
  #mountainOver(mat, use, H) {
    const { t, noise } = this;
    for (let i = 0; i < t.n; i++) {
      const j = (i + 1) % t.n;
      if (!use(i) || !use(j)) continue;
      const P = (k, d) => {
        const e = 1 - Math.abs(d) / 30;
        const p = at(t, k, d);
        p[1] = t.py[k] + 7.4 + e * H * 0.55 + (noise.fbm(p[0] * 0.05, p[2] * 0.05) - 0.5) * 9 * e;
        return p;
      };
      for (let c = -4; c < 4; c++) {
        const [a, d] = [c * 7.5, (c + 1) * 7.5];
        this.b.quad(mat, P(i, a), P(j, a), P(j, d), P(i, d), [0, 0, 1, 1], [1, 1, 1, 0]);
      }
    }
  }

  #hoarding(i, s, key) {
    const { t, b, m } = this;
    const p = at(t, i, s * ((s > 0 ? t.wl[i] : t.wr[i]) + 9));
    const y = this.heightAt ? this.heightAt(p[0], p[2]) : p[1];
    const h = Math.atan2(-t.tx[i] - t.lx[i] * s * 0.35, -t.tz[i] - t.lz[i] * s * 0.35);
    for (const o of [-4, 0, 4]) b.tube(m.metal, [p[0] + Math.cos(h) * o - Math.sin(h) * 0.4, y - 2, p[2] - Math.sin(h) * o - Math.cos(h) * 0.4], [p[0] + Math.cos(h) * o - Math.sin(h) * 0.4, y + 9, p[2] - Math.sin(h) * o - Math.cos(h) * 0.4], 0.14, 0.12, 6, flat("#5b4a3c"));
    this.board(key, p[0], y + 3.6, p[2], 11, h, 0.12);
  }

  #poles() {
    const { t, b, m } = this;
    let last = null;
    for (let i = 30; i < t.n; i += 26) {
      const p = at(t, i, t.wl[i] + 13);
      if (this.map.clear(p[0], p[2]) < 8 || t.zone[i] === "tunnel") {
        last = null;
        continue;
      }
      const y = this.heightAt(p[0], p[2]);
      const top = [p[0], y + 9.5, p[2]];
      b.tube(m.paint, [p[0], y - 1, p[2]], top, 0.16, 0.11, 6, flat("#4a3526"));
      b.box(m.paint, p[0], y + 8.7, p[2], 2.4, 0.16, 0.14, this.head(i), flat("#4a3526"));
      if (last) for (const o of [-1, 1]) {
        const [A, B] = [[last[0] + t.lx[i] * o, last[1] - 0.7, last[2] + t.lz[i] * o], [top[0] + t.lx[i] * o, top[1] - 0.7, top[2] + t.lz[i] * o]];
        let pr = A;
        for (let k = 1; k <= 5; k++) {
          const u = k / 5;
          const c = [lerp(A[0], B[0], u), lerp(A[1], B[1], u) - Math.sin(u * Math.PI) * 1.1, lerp(A[2], B[2], u)];
          b.tube(m.paint, pr, c, 0.02, 0.02, 3, flat("#1a1a1a"));
          pr = c;
        }
      }
      last = top;
    }
  }

  /* ------------------------------------------------ Залив Эльм ------------------------------------------------ */
  coast() {
    const { t, b, m, r, noise } = this;
    const mat = terrain({ flat: "forest", second: "grass", rock: "greyrock", tint: [0.78, 0.86, 0.62], rockTint: [0.46, 0.45, 0.43], rockScale: 0.075, scale: 0.2, mix: 0.46, strata: 0.15 });
    const tun = this.zone("tunnel");
    const shore = (x, z) => -62 + (noise.fbm(z * 0.008, 2.2, 3) - 0.5) * 60;
    const natural = (x, z) => {
      const e = x - shore(x, z);
      const up = smooth(-20, 90, e) * 20 + smooth(60, 760, e) * 62 + smooth(700, 1250, x) * 130;
      const ridge = (noise.fbm(x * 0.006, z * 0.006, 4) - 0.42) * 70 * smooth(20, 260, e);
      return -14 + up + ridge + (noise.fbm(x * 0.03, z * 0.03, 3) - 0.5) * 9 * smooth(0, 60, e);
    };
    this.land(mat, (x, z, n, q) => {
      const far = natural(x, z);
      if (n.i < 0) return far;
      const y = t.py[n.i];
      const jag = (noise.fbm(x * 0.06, z * 0.06, 4) - 0.5) * 12;
      const g = far - y;
      const bank = y + clamp(g, -60, 60) * smooth(8, g > 0 ? 34 : 46, q + jag) + jag * 0.5 * smooth(10, 26, q) + (tun(n.i) ? 26 * smooth(9, 18, q) : 0);
      return lerp(bank, far, smooth(50, 130, q));
    }, { cell: 5.5, pad: 460 });
    const sea = water({ color: [0.012, 0.055, 0.065], size: 1 });
    for (let x = -2600; x < 200; x += 280) for (let z = -2000; z < 2000; z += 280) b.quad(sea, [x, -4.5, z + 280], [x + 280, -4.5, z + 280], [x + 280, -4.5, z], [x, -4.5, z]);
    const stone = surface("greyrock", { scale: 0.5, bump: 1.3 });
    const sharp = (i, s) => Math.abs(t.k[i]) > 0.006 && Math.sign(t.k[i]) !== s;
    for (const s of [1, -1]) {
      this.guardrail(s, (i) => !tun(i) && !sharp(i, s));
      sweep(b, stone, t, s, [[0, -0.1], [0.04, 0.85], [0.5, 0.85], [0.56, -0.8]], { use: (i) => !tun(i) && sharp(i, s), tint: flat("#cfc8bb") });
    }
    this.tunnel(tun, { color: "#ffd79a", tint: flat("#a8a59c"), power: 13 });
    this.#mountainOver(mat, tun, 34);
    const P = plants();
    const greens = [[0.85, 0.95, 0.8, 0], [0.7, 0.85, 0.72, 0], [1, 1, 0.85, 0]];
    for (let k = 0; k < 5200; k++) {
      const i = r.int(t.n);
      const s = r() < 0.5 ? 1 : -1;
      const d = (s > 0 ? t.wl[i] : t.wr[i]) + 2.4 + r() ** 1.7 * 190;
      const p = at(t, i, s * d);
      const c = this.map.clear(p[0], p[2]);
      if (c < 2 || tun(i)) continue;
      const y = this.heightAt(p[0], p[2]);
      if (y < -2.5) continue;
      const slope = Math.hypot(this.heightAt(p[0] + 3, p[2]) - y, this.heightAt(p[0], p[2] + 3) - y) / 3;
      const view = p[0] < -6 && p[2] > -260 && p[2] < 340; // keep the sea in sight along the straight
      const grove = noise.fbm(p[0] * 0.012, p[2] * 0.012, 2);
      const q = r();
      if (view && q < 0.72) continue;
      if (c > 5 && slope < 1.1 && grove > 0.42 && q < 0.62) this.card(P, [0, 1], p[0], y - 0.4, p[2], r.range(9, 19), { tint: r.pick(greens), sway: 0.8 });
      else if (c > 5 && slope < 0.7 && q < 0.72) this.card(P, [2, 3], p[0], y - 0.3, p[2], r.range(6, 10), { tint: r.pick(greens), sway: 0.5 });
      else if (slope < 0.9 && q < 0.93) this.card(P, r() < 0.7 ? 5 : 7, p[0], y - 0.15, p[2], r.range(1, 2.6), { tint: r.pick(greens) });
      else if (slope < 0.6) this.boulder(mat, p[0], y - 0.4, p[2], r() < 0.12 ? r.range(1.6, 3.6) : r.range(0.3, 1.1), r.int(5));
    }
    // Village by the start and a lighthouse
    const house = facade({ wall: "plaster", litShare: 0.22, glow: 0.9 });
    const roofM = surface("brick", { scale: 0.5, gray: 0.2 });
    for (let k = 0; k < 46; k++) {
      const i = Math.floor(((r.range(-0.07, 0.115) + 1) % 1) * t.n);
      const s = r() < 0.62 ? -1 : 1;
      const d = (s > 0 ? t.wl[i] : t.wr[i]) + r.range(12, 62);
      const p = at(t, i, s * d);
      const h = this.head(i) + Math.round(r() * 3) * 1.571;
      const [sx, sz, H] = [r.range(8, 13), r.range(8, 12), r.range(5.5, 10)];
      if (!this.free(p[0], p[2], h, sx + 2, sz + 2, 7)) continue;
      const y = this.heightAt(p[0], p[2]);
      if (y < 0) continue;
      b.box(house, p[0], y - 4, p[2], sx, H + 4, sz, h, flat(r.pick(["#efe6d6", "#e9d2b4", "#f4f1ea", "#d9b79a", "#cfd8dc"])), { aux: [r.int(900), 3.1, r.range(2.4, 3.2), 1], top: false });
      const [c, q] = [Math.cos(h), Math.sin(h)];
      const V = (a, v, e) => [p[0] + c * a + q * e, y + v, p[2] - q * a + c * e];
      const [A, E] = [sx / 2 + 0.6, sz / 2 + 0.6];
      const tl = flat(r.pick(["#c2603c", "#a84c34", "#b5734e"]));
      b.quad(roofM, V(-A, H, E), V(A, H, E), V(A, H + 2.6, 0), V(-A, H + 2.6, 0), [0, 0, sx, 5], tl);
      b.quad(roofM, V(A, H, -E), V(-A, H, -E), V(-A, H + 2.6, 0), V(A, H + 2.6, 0), [0, 0, sx, 5], tl);
      for (const e of [1, -1]) b.quad(house, V(e * (A - 0.6), H, e * (E - 0.6)), V(e * (A - 0.6), H, -e * (E - 0.6)), V(e * (A - 0.6), H + 2.4, 0), V(e * (A - 0.6), H + 2.4, 0), [0, 0, 1, 1], flat("#efe6d6"), [0, 99, 99, 1]);
    }
    const lx = shore(0, 210) - 26;
    const ly = Math.max(this.heightAt(lx, 210), -2);
    for (let k = 0; k < 6; k++) b.tube(m.paint, [lx, ly + k * 4.2, 210], [lx, ly + (k + 1) * 4.2, 210], 3.2 - k * 0.22, 3.0 - k * 0.22, 18, flat(k % 2 ? "#b8281e" : "#f0eee8"));
    b.tube(m.paint, [lx, ly + 25.2, 210], [lx, ly + 28, 210], 1.5, 1.5, 14, glow("#fff2c8", 9), true);
    b.tube(m.paint, [lx, ly + 28, 210], [lx, ly + 30, 210], 2, 0.1, 14, flat("#b8281e"));
    for (const [sx, sz] of [[lx - 9, 206], [lx + 6, 216], [lx - 4, 220]]) this.boulder(mat, sx, -5, sz, 7, 2);
    for (let i = 10; i < t.n; i += 26) if (!tun(i)) this.lamp(i, 1, { color: "#ffe2b0", power: 0.5, h: 7.5, glowK: 8 });
    for (const f of [0.06, 0.55, 0.8]) this.#hoarding(Math.floor(f * t.n), 1, "ad" + (Math.floor(f * 23) % 6));
    this.#gantry(Math.floor(0.97 * t.n), "road5", "ad3");
  }
}

/** A lumpy stone: a sphere pushed about by noise. */
function makeRock(seed) {
  const g = new THREE.IcosahedronGeometry(1, 2);
  const q = g.attributes.position;
  const n = noise2(seed * 13 + 3);
  const uniq = new Map();
  const p = [];
  const idx = [];
  for (let i = 0; i < q.count; i++) {
    const v = [q.getX(i), q.getY(i), q.getZ(i)];
    const k = v.map((a) => a.toFixed(3)).join();
    if (!uniq.has(k)) {
      const d = 0.72 + 0.55 * n.fbm(v[0] * 1.3 + v[1] * 0.9 + 5, v[2] * 1.3 - v[1] * 0.7 + 9, 3) + 0.10 * Math.round(3 * n(v[0] * 3, v[2] * 3 + v[1] * 2));
      uniq.set(k, p.length / 3);
      p.push(v[0] * d * 1.15, Math.max(v[1] * d * 0.85, -0.35), v[2] * d);
    }
    idx.push(uniq.get(k));
  }
  const nn = new Array(p.length).fill(0);
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
    const e = [0, 1, 2].map((k) => p[b + k] - p[a + k]);
    const f = [0, 1, 2].map((k) => p[c + k] - p[a + k]);
    const x = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    for (const v of [a, b, c]) for (let k = 0; k < 3; k++) nn[v + k] += x[k];
  }
  for (let i = 0; i < nn.length; i += 3) {
    const l = Math.hypot(nn[i], nn[i + 1], nn[i + 2]) || 1;
    for (let k = 0; k < 3; k++) nn[i + k] /= l;
  }
  return { p, n: nn, uv: new Array((p.length / 3) * 2).fill(0), i: idx };
}
