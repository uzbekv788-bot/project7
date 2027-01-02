import * as THREE from "three";

/** Collects many small shapes into a few big meshes, split by place so the camera can skip what it cannot see. */
export class Batch {
  constructor(cell = 160) {
    this.cell = cell;
    this.sets = new Map();
  }

  set(mat, x, z) {
    const key = `${mat.uuid}|${Math.floor(x / this.cell)}|${Math.floor(z / this.cell)}`;
    let s = this.sets.get(key);
    if (!s) this.sets.set(key, (s = { mat, p: [], n: [], uv: [], t: [], a: [], i: [] }));
    return s;
  }

  /** One flat quad a-b-c-d (counter-clockwise from outside). uv: [u0, v0, u1, v1]. */
  quad(mat, a, b, c, d, uv = [0, 0, 1, 1], tint = W, aux = Z) {
    const s = this.set(mat, a[0], a[2]);
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = norm(cross(e, f));
    const k = s.p.length / 3;
    s.p.push(...a, ...b, ...c, ...d);
    for (let i = 0; i < 4; i++) {
      s.n.push(...n);
      s.t.push(...tint);
      s.a.push(...aux);
    }
    s.uv.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
    s.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }

  /** Box with texture coordinates in metres. size along local x, y, z; heading turns it; y is its bottom. */
  box(mat, x, y, z, sx, sy, sz, heading = 0, tint = W, { top = true, aux = Z, topMat, scale = 1, tilt = 0 } = {}) {
    const ch = Math.cos(heading);
    const sh = Math.sin(heading);
    const P = (a, b, c) => [x + ((a * ch) / 2) * sx + ((c * sh) / 2) * sz, y + b * sy + a * tilt, z - ((a * sh) / 2) * sx + ((c * ch) / 2) * sz];
    const u = sx * scale;
    const w = sz * scale;
    const v = sy * scale;
    this.quad(mat, P(-1, 0, 1), P(1, 0, 1), P(1, 1, 1), P(-1, 1, 1), [0, 0, u, v], tint, aux);
    this.quad(mat, P(1, 0, -1), P(-1, 0, -1), P(-1, 1, -1), P(1, 1, -1), [u, 0, 0, v], tint, aux);
    this.quad(mat, P(1, 0, 1), P(1, 0, -1), P(1, 1, -1), P(1, 1, 1), [0, 0, w, v], tint, aux);
    this.quad(mat, P(-1, 0, -1), P(-1, 0, 1), P(-1, 1, 1), P(-1, 1, -1), [w, 0, 0, v], tint, aux);
    if (top) this.quad(topMat ?? mat, P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), [0, 0, u, w], tint, aux);
  }

  /** Cylinder or cone between two points. */
  tube(mat, a, b, r0, r1 = r0, seg = 8, tint = W, cap = false) {
    const ax = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const u = norm(cross(ax, Math.abs(ax[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const v = cross(ax, u);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const s = this.set(mat, a[0], a[2]);
    const k = s.p.length / 3;
    for (let i = 0; i <= seg; i++) {
      const t = (i / seg) * Math.PI * 2;
      const n = [0, 1, 2].map((q) => u[q] * Math.cos(t) + v[q] * Math.sin(t));
      for (const [p, r, h] of [[a, r0, 0], [b, r1, len]]) {
        s.p.push(p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r);
        s.n.push(...n);
        s.uv.push((i / seg) * 6.28 * r0, h);
        s.t.push(...tint);
        s.a.push(0, 0, 0, 0);
      }
      if (i < seg) s.i.push(k + i * 2, k + i * 2 + 1, k + i * 2 + 2, k + i * 2 + 2, k + i * 2 + 1, k + i * 2 + 3);
    }
    if (cap) {
      const c = s.p.length / 3;
      s.p.push(...b);
      s.n.push(...ax);
      s.uv.push(0, 0);
      s.t.push(...tint);
      s.a.push(0, 0, 0, 0);
      for (let i = 0; i < seg; i++) s.i.push(k + i * 2 + 1, c, k + i * 2 + 3);
    }
  }

  /** Any indexed mesh, already in world space. */
  mesh(mat, p, n, uv, idx, tint = W, aux = Z, at = null) {
    const s = this.set(mat, at ? at[0] : p[0], at ? at[1] : p[2]);
    const k = s.p.length / 3;
    const m = p.length / 3;
    for (let i = 0; i < p.length; i++) s.p.push(p[i]);
    for (let i = 0; i < n.length; i++) s.n.push(n[i]);
    for (let i = 0; i < uv.length; i++) s.uv.push(uv[i]);
    const many = tint.length > 4;
    for (let i = 0; i < m; i++) {
      if (many) s.t.push(tint[i * 4], tint[i * 4 + 1], tint[i * 4 + 2], tint[i * 4 + 3]);
      else s.t.push(...tint);
      s.a.push(...aux);
    }
    for (let i = 0; i < idx.length; i++) s.i.push(idx[i] + k);
  }

  /** Land tiles: tint and aux per vertex. */
  land(mat, p, n, uv, t, a, idx) {
    const s = { mat, p, n, uv, t, a, i: idx };
    this.sets.set(`land${this.sets.size}`, s);
  }

  /** Road strips carry their own aux values per vertex. */
  strip(mat, p, n, uv, aux, idx) {
    const s = this.set(mat, p[0], p[2]);
    const k = s.p.length / 3;
    for (const [to, from] of [[s.p, p], [s.n, n], [s.uv, uv], [s.a, aux]]) for (let i = 0; i < from.length; i++) to.push(from[i]);
    for (let i = 0; i < p.length / 3; i++) s.t.push(...W);
    for (let i = 0; i < idx.length; i++) s.i.push(idx[i] + k);
  }

  build(scene) {
    let tris = 0;
    const out = [];
    for (const s of this.sets.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(s.p, 3));
      g.setAttribute("normal", new THREE.BufferAttribute(Int8Array.from(s.n, (v) => Math.round(Math.max(-1, Math.min(1, v)) * 127)), 3, true));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(s.uv, 2));
      g.setAttribute("tint", new THREE.Float32BufferAttribute(s.t, 4));
      g.setAttribute("aux", new THREE.Float32BufferAttribute(s.a, 4));
      g.setIndex(s.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(s.i, 1) : new THREE.Uint16BufferAttribute(s.i, 1));
      const m = new THREE.Mesh(g, s.mat);
      m.matrixAutoUpdate = false;
      m.userData.noShadow = s.mat.userData.noShadow;
      scene.add(m);
      out.push(m);
      tris += s.i.length / 3;
    }
    this.sets.clear();
    return { meshes: out, tris };
  }
}

const W = [1, 1, 1, 0];
const Z = [0, 0, 0, 0];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
