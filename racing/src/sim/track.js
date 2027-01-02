import { clamp, lerp, smooth } from "./math.js";

/**
 * A closed road. Everything on it lives in road coordinates: `s` metres along the centre line and
 * `d` metres to the left of it. Heading is measured so that forward = (sin h, cos h) in (x, z);
 * positive curvature bends left.
 */
export class Track {
  constructor(def) {
    this.def = def;
    this.name = def.name;
    const pts = def.points.map((p) => ({ x: p[0], z: p[1], y: p[2] ?? 0, w: p[3] ?? def.width ?? 16 }));
    this.#sample(pts, def.reverse);
    this.#frames();
    this.#walls();
    this.#racingLine();
  }

  #sample(pts, reverse) {
    if (reverse) pts = [...pts].reverse();
    const n = pts.length;
    const sub = 48;
    const raw = [];
    // Uniform cubic B-spline: curvature is continuous, so steering never jerks.
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [0, 1, 2, 3].map((k) => pts[(i + k) % n]);
      for (let j = 0; j < sub; j++) {
        const t = j / sub;
        const B = [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6];
        const mix = (k) => a[k] * B[0] + b[k] * B[1] + c[k] * B[2] + d[k] * B[3];
        raw.push([mix("x"), mix("y"), mix("z"), mix("w")]);
      }
    }
    const m = raw.length;
    const cum = [0];
    for (let i = 0; i < m; i++) {
      const p = raw[i];
      const q = raw[(i + 1) % m];
      cum.push(cum[i] + Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]));
    }
    this.length = cum[m];
    this.n = Math.round(this.length / 2);
    this.ds = this.length / this.n;
    const make = () => new Float32Array(this.n);
    this.px = make();
    this.py = make();
    this.pz = make();
    this.hw = make();
    let j = 0;
    const shift = this.def.start ? (reverse ? 1 - this.def.start : this.def.start) * this.length : 0;
    for (let i = 0; i < this.n; i++) {
      const s = (i * this.ds + shift) % this.length;
      if (s < cum[j]) j = 0;
      while (cum[j + 1] < s) j++;
      const t = (s - cum[j]) / (cum[j + 1] - cum[j]);
      const p = raw[j];
      const q = raw[(j + 1) % m];
      this.px[i] = lerp(p[0], q[0], t);
      this.py[i] = lerp(p[1], q[1], t);
      this.pz[i] = lerp(p[2], q[2], t);
      this.hw[i] = lerp(p[3], q[3], t) / 2;
    }
  }

  #frames() {
    const { n, ds, px, py, pz } = this;
    const make = () => new Float32Array(n);
    for (const k of ["tx", "ty", "tz", "lx", "ly", "lz", "ux", "uy", "uz", "heading", "k", "bank", "vcurve"]) this[k] = make();
    for (let i = 0; i < n; i++) {
      const a = (i + n - 1) % n;
      const b = (i + 1) % n;
      const x = px[b] - px[a];
      const y = py[b] - py[a];
      const z = pz[b] - pz[a];
      const l = Math.hypot(x, y, z);
      this.tx[i] = x / l;
      this.ty[i] = y / l;
      this.tz[i] = z / l;
      this.heading[i] = Math.atan2(x, z);
      this.vcurve[i] = (py[b] + py[a] - 2 * py[i]) / (ds * ds);
    }
    for (let i = 0; i < n; i++) {
      const d = this.heading[(i + 2) % n] - this.heading[(i + n - 2) % n];
      this.k[i] = Math.atan2(Math.sin(d), Math.cos(d)) / (4 * ds);
    }
    this.k = blur(this.k, 4);
    // Turns lean inwards a little, as real roads do.
    const lean = this.def.lean ?? 5;
    for (let i = 0; i < n; i++) this.bank[i] = clamp(this.k[i] * lean, -0.1, 0.1);
    this.bank = blur(this.bank, 12);
    for (let i = 0; i < n; i++) {
      const h = Math.hypot(this.tx[i], this.tz[i]);
      const cb = Math.cos(this.bank[i]);
      this.lx[i] = (this.tz[i] / h) * cb;
      this.lz[i] = (-this.tx[i] / h) * cb;
      this.ly[i] = -Math.sin(this.bank[i]);
      this.ux[i] = this.ty[i] * this.lz[i] - this.tz[i] * this.ly[i];
      this.uy[i] = this.tz[i] * this.lx[i] - this.tx[i] * this.lz[i];
      this.uz[i] = this.tx[i] * this.ly[i] - this.ty[i] * this.lx[i];
      if (this.uy[i] < 0) {
        this.ux[i] *= -1;
        this.uy[i] *= -1;
        this.uz[i] *= -1;
      }
    }
  }

  #walls() {
    const { n } = this;
    this.wl = new Float32Array(n);
    this.wr = new Float32Array(n);
    this.zone = new Array(n).fill("");
    const margin = this.def.shoulder ?? 1.4;
    for (let i = 0; i < n; i++) this.wl[i] = this.wr[i] = this.hw[i] + margin;
    for (const z of this.def.zones ?? []) {
      let [a, b] = z.range;
      if (this.def.reverse) [a, b] = [1 - b, 1 - a];
      for (let i = Math.floor(a * n); i <= Math.ceil(b * n); i++) {
        const j = ((i % n) + n) % n;
        if (z.type) this.zone[j] = z.type;
        if (z.margin != null) this.wl[j] = this.wr[j] = this.hw[j] + z.margin;
        if (z.left != null) this.wl[j] = this.hw[j] + z.left;
        if (z.right != null) this.wr[j] = this.hw[j] + z.right;
      }
    }
    this.wl = blur(this.wl, 3);
    this.wr = blur(this.wr, 3);
  }

  /** Smooth the line a fast driver would take, then the speed that line allows. */
  #racingLine() {
    const { n, ds } = this;
    const step = 4;
    const m = Math.floor(n / step);
    const off = new Float32Array(m);
    const at = (i) => (((i % m) + m) % m) * step;
    for (let it = 0; it < 400; it++) {
      for (let i = 0; i < m; i++) {
        const [a, b, c] = [at(i - 1), at(i), at(i + 1)];
        const [oa, oc] = [off[(i + m - 1) % m], off[(i + 1) % m]];
        const mx = (this.px[a] + this.lx[a] * oa + this.px[c] + this.lx[c] * oc) / 2;
        const mz = (this.pz[a] + this.lz[a] * oa + this.pz[c] + this.lz[c] * oc) / 2;
        const want = (mx - this.px[b]) * this.lx[b] + (mz - this.pz[b]) * this.lz[b];
        const lim = this.hw[b] - 2.2;
        off[i] = clamp(lerp(off[i], want, 0.85), -lim, lim);
      }
    }
    this.line = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const f = i / step;
      const a = Math.floor(f) % m;
      this.line[i] = lerp(off[a], off[(a + 1) % m], f - Math.floor(f));
    }
    this.line = blur(this.line, 3);
    this.lineK = new Float32Array(n);
    const X = (i) => this.px[i] + this.lx[i] * this.line[i];
    const Z = (i) => this.pz[i] + this.lz[i] * this.line[i];
    for (let i = 0; i < n; i++) {
      const a = (i + n - 5) % n;
      const c = (i + 5) % n;
      const h1 = Math.atan2(X(i) - X(a), Z(i) - Z(a));
      const h2 = Math.atan2(X(c) - X(i), Z(c) - Z(i));
      this.lineK[i] = Math.atan2(Math.sin(h2 - h1), Math.cos(h2 - h1)) / (5 * ds);
    }
    this.lineK = blur(this.lineK, 3);
  }

  /** Top speed along the racing line for a car with given grip, braking and top speed. */
  speedProfile(lat, brake, top) {
    const { n, ds } = this;
    const v = new Float32Array(n);
    for (let i = 0; i < n; i++) v[i] = Math.min(top, Math.sqrt(lat / Math.max(Math.abs(this.lineK[i]), 1e-4)));
    for (let r = 0; r < 2; r++) for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[(i + 1) % n] ** 2 + 2 * brake * ds));
    return v;
  }

  wrap(s) {
    const L = this.length;
    return ((s % L) + L) % L;
  }

  /** Signed distance from a to b along the road, the short way round. */
  gap(a, b) {
    const L = this.length;
    let d = (b - a) % L;
    if (d > L / 2) d -= L;
    if (d < -L / 2) d += L;
    return d;
  }

  /** Interpolated road frame at s. Reuses `out`. */
  at(s, out = {}) {
    const f = this.wrap(s) / this.ds;
    const i = Math.floor(f) % this.n;
    const j = (i + 1) % this.n;
    const t = f - Math.floor(f);
    for (const k of FRAME) out[k] = this[k][i] + (this[k][j] - this[k][i]) * t;
    let h = this.heading[j] - this.heading[i];
    h = Math.atan2(Math.sin(h), Math.cos(h));
    out.heading = this.heading[i] + h * t;
    out.zone = this.zone[i];
    out.i = i;
    return out;
  }

  /** World position of (s, d), raised by h along the road normal. */
  point(s, d = 0, h = 0, out = {}) {
    const f = this.at(s, F);
    out.x = f.px + f.lx * d + f.ux * h;
    out.y = f.py + f.ly * d + f.uy * h;
    out.z = f.pz + f.lz * d + f.uz * h;
    out.heading = f.heading;
    return out;
  }

  /** Road coordinates of a world point, searched from a nearby s. */
  locate(x, z, s, out = {}) {
    let f;
    let dx;
    let dz;
    for (let it = 0; it < 4; it++) {
      f = this.at(s, out);
      dx = x - f.px;
      dz = z - f.pz;
      const d = dx * f.lx + dz * f.lz;
      const along = dx * f.tx + dz * f.tz;
      s += clamp(along / Math.max(1 - f.k * d, 0.35), -12, 12);
      if (Math.abs(along) < 0.01) break;
    }
    out = this.at(s, out);
    out.s = this.wrap(s);
    out.d = (x - out.px) * out.lx + (z - out.pz) * out.lz;
    out.ground = out.py + out.ly * out.d;
    return out;
  }

  /** Slow global search, for spawning and tests. */
  locateGlobal(x, z) {
    let best = 1e18;
    let bi = 0;
    for (let i = 0; i < this.n; i += 3) {
      const q = (x - this.px[i]) ** 2 + (z - this.pz[i]) ** 2;
      if (q < best) {
        best = q;
        bi = i;
      }
    }
    return this.locate(x, z, bi * this.ds);
  }
}

const FRAME = ["px", "py", "pz", "tx", "ty", "tz", "lx", "ly", "lz", "ux", "uy", "uz", "hw", "wl", "wr", "k", "bank", "line", "lineK", "vcurve"];
const F = {};

function blur(a, r) {
  const n = a.length;
  let src = a;
  for (let pass = 0; pass < 2; pass++) {
    const out = new Float32Array(n);
    let sum = 0;
    for (let i = -r; i <= r; i++) sum += src[(i + n) % n];
    for (let i = 0; i < n; i++) {
      out[i] = sum / (2 * r + 1);
      sum += src[(i + r + 1) % n] - src[(i - r + n) % n];
    }
    src = out;
  }
  return src;
}

export { smooth };
