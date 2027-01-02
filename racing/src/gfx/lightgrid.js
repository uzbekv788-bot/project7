import * as THREE from "three";

/** Light from hundreds of street lamps, added up once into a map of the whole circuit. */
export class LightGrid {
  constructor(track, pad = 60, res = 1.25) {
    let [x0, z0, x1, z1] = [1e9, 1e9, -1e9, -1e9];
    for (let i = 0; i < track.n; i++) {
      x0 = Math.min(x0, track.px[i]);
      x1 = Math.max(x1, track.px[i]);
      z0 = Math.min(z0, track.pz[i]);
      z1 = Math.max(z1, track.pz[i]);
    }
    this.x0 = x0 - pad;
    this.z0 = z0 - pad;
    this.w = Math.ceil((x1 - x0 + pad * 2) / res);
    this.h = Math.ceil((z1 - z0 + pad * 2) / res);
    this.res = res;
    this.d = new Float32Array(this.w * this.h * 4);
    this.amb = new Uint8Array(this.w * this.h).fill(255);
    this.#heights(track);
  }

  /** Alpha keeps the road height, so that light fades above it. */
  #heights(track) {
    const { d, w, h, res } = this;
    const seen = new Float32Array(w * h).fill(1e9);
    const R = Math.ceil(34 / res);
    for (let i = 0; i < track.n; i += 4) {
      const cx = Math.round((track.px[i] - this.x0) / res);
      const cz = Math.round((track.pz[i] - this.z0) / res);
      for (let a = -R; a <= R; a += 1) {
        for (let b = -R; b <= R; b += 1) {
          const X = cx + b;
          const Z = cz + a;
          if (X < 0 || Z < 0 || X >= w || Z >= h) continue;
          const k = Z * w + X;
          // Where roads cross, the lower one wins.
          const q = a * a + b * b + (track.py[i] > 6 ? 300 : 0);
          if (q < seen[k]) {
            seen[k] = q;
            d[k * 4 + 3] = track.py[i];
          }
        }
      }
    }
  }

  /** A lamp: colour already scaled by brightness, r is its reach on the ground. */
  add(x, z, r, c, along = null) {
    const { d, w, h, res } = this;
    const R = Math.ceil((r * (along ? 1.7 : 1)) / res);
    const cx = (x - this.x0) / res;
    const cz = (z - this.z0) / res;
    for (let Z = Math.max(0, Math.floor(cz - R)); Z <= Math.min(h - 1, cz + R); Z++) {
      for (let X = Math.max(0, Math.floor(cx - R)); X <= Math.min(w - 1, cx + R); X++) {
        let a = (X - cx) * res;
        let b = (Z - cz) * res;
        if (along) {
          const u = a * along[0] + b * along[1];
          const v = a * along[1] - b * along[0];
          a = u / 1.6;
          b = v;
        }
        const q = (a * a + b * b) / (r * r);
        if (q >= 1) continue;
        const f = (1 - q) ** 2 / (1 + q * 3.5);
        const k = (Z * w + X) * 4;
        d[k] += c[0] * f;
        d[k + 1] += c[1] * f;
        d[k + 2] += c[2] * f;
      }
    }
  }

  /** Darken the sky light inside tunnels and under bridges. */
  shade(x, z, r, v) {
    const { w, h, res, amb } = this;
    const cx = (x - this.x0) / res;
    const cz = (z - this.z0) / res;
    const R = Math.ceil(r / res);
    for (let Z = Math.max(0, Math.floor(cz - R)); Z <= Math.min(h - 1, cz + R); Z++) for (let X = Math.max(0, Math.floor(cx - R)); X <= Math.min(w - 1, cx + R); X++) if (Math.hypot(X - cx, Z - cz) <= R) amb[Z * w + X] = Math.min(amb[Z * w + X], v * 255);
  }

  occlusion() {
    const t = new THREE.DataTexture(this.amb, this.w, this.h, THREE.RedFormat, THREE.UnsignedByteType);
    t.unpackAlignment = 1;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }

  texture() {
    const half = new Uint16Array(this.d.length);
    for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(Math.min(this.d[i], 60000));
    const t = new THREE.DataTexture(half, this.w, this.h, THREE.RGBAFormat, THREE.HalfFloatType);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    this.box = new THREE.Vector4(this.x0 - this.res / 2, this.z0 - this.res / 2, 1 / (this.w * this.res), 1 / (this.h * this.res));
    return t;
  }
}
