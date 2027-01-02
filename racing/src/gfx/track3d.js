import { clamp, lerp, smooth } from "../sim/math.js";

/** Nearest-road lookup on a coarse grid, for placing scenery and shaping the land. */
export class RoadMap {
  constructor(track, cell = 24) {
    this.t = track;
    this.cell = cell;
    this.map = new Map();
    for (let i = 0; i < track.n; i++) {
      const k = this.#key(Math.floor(track.px[i] / cell), Math.floor(track.pz[i] / cell));
      if (!this.map.has(k)) this.map.set(k, []);
      this.map.get(k).push(i);
    }
  }
  #key(a, b) {
    return (a + 500) * 1000 + b + 500;
  }
  /** Closest sample within `reach` metres: { i, dist, d } where d is the signed side offset. */
  near(x, z, reach = 120, out = {}, only = null) {
    const { t, cell } = this;
    const R = Math.ceil(reach / cell);
    const cx = Math.floor(x / cell);
    const cz = Math.floor(z / cell);
    let best = reach * reach;
    let bi = -1;
    for (let r = 0; r <= R; r++) {
      if (bi >= 0 && (r - 1) * cell > Math.sqrt(best)) break;
      for (let a = -r; a <= r; a++) {
        for (let b = -r; b <= r; b++) {
          if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
          const list = this.map.get(this.#key(cx + a, cz + b));
          if (!list) continue;
          for (const i of list) {
            if (only && !only(i)) continue;
            const q = (t.px[i] - x) ** 2 + (t.pz[i] - z) ** 2;
            if (q < best) {
              best = q;
              bi = i;
            }
          }
        }
      }
    }
    out.i = bi;
    out.dist = Math.sqrt(best);
    if (bi >= 0) out.d = (x - t.px[bi]) * t.lx[bi] + (z - t.pz[bi]) * t.lz[bi];
    return out;
  }
  /** Free space between a point and the nearest road edge. */
  clear(x, z, reach = 90) {
    const n = this.near(x, z, reach, NEAR);
    return n.i < 0 ? reach : n.dist - Math.max(this.t.wl[n.i], this.t.wr[n.i]);
  }
}
const NEAR = {};

/** World point of sample i at side offset d and height h (straight up). */
export const at = (t, i, d, h = 0) => {
  i = ((i % t.n) + t.n) % t.n;
  return [t.px[i] + t.lx[i] * d, t.py[i] + t.ly[i] * d + h, t.pz[i] + t.lz[i] * d];
};

/** Lay the road surface in strips. */
export function buildRoad(batch, mat, t) {
  const CH = 40;
  for (let c = 0; c < t.n; c += CH) {
    const end = Math.min(c + CH, t.n);
    const p = [];
    const n = [];
    const uv = [];
    const aux = [];
    const idx = [];
    let rows = 0;
    for (let i = c; i <= end; i++, rows++) {
      const j = i % t.n;
      const hw = t.hw[j];
      const cols = [-t.wr[j] - 0.5, -hw - 1.1, -hw, -hw * 0.5, 0, hw * 0.5, hw, hw + 1.1, t.wl[j] + 0.5];
      for (const d of cols) {
        p.push(...at(t, j, d, Math.abs(d) > hw + 0.05 && Math.abs(d) < hw + 1.2 ? 0.0 : 0));
        n.push(t.ux[j], t.uy[j], t.uz[j]);
        uv.push(i * t.ds, d);
        aux.push(hw, t.line[j], t.k[j], 0);
      }
    }
    const W = 9;
    for (let r = 0; r < rows - 1; r++) {
      for (let k = 0; k < W - 1; k++) {
        const a = r * W + k;
        idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1);
      }
    }
    batch.strip(mat, p, n, uv, aux, idx);
  }
}

/**
 * Sweep a profile along the road edge. profile: [[out, up], ...] where out grows away from the road.
 * side: 1 left, -1 right. Only samples where use(i) is true are built.
 */
export function sweep(batch, mat, t, side, profile, { use = () => true, tint = [1, 1, 1, 0], base = null, step = 1, vscale = 1, closed = false, flip = false } = {}) {
  const off = base ?? ((i) => (side > 0 ? t.wl[i] : t.wr[i]));
  const P = closed ? [...profile, profile[0]] : profile;
  let v = 0;
  const vs = P.map((q, k) => (k ? (v += Math.hypot(q[0] - P[k - 1][0], q[1] - P[k - 1][1])) : 0));
  for (let i = 0; i < t.n; i += step) {
    const a = i % t.n;
    const b = (i + step) % t.n;
    if (!use(a) || !use(b)) continue;
    const u0 = i * t.ds;
    const u1 = (i + step) * t.ds;
    const col = typeof tint === "function" ? tint(a) : tint;
    for (let k = 0; k < P.length - 1; k++) {
      const q = (j, m) => at(t, j, side * (off(j) + P[m][0]), P[m][1]);
      const [A, B, C, D] = [q(a, k), q(b, k), q(b, k + 1), q(a, k + 1)];
      const uv = [u0, vs[k] * vscale, u1, vs[k + 1] * vscale];
      if (side > 0 !== flip) batch.quad(mat, A, B, C, D, uv, col);
      else batch.quad(mat, B, A, D, C, [uv[2], uv[1], uv[0], uv[3]], col);
    }
  }
}

export const clampLerp = (a, b, t) => lerp(a, b, clamp(t, 0, 1));
export { smooth };
