import * as THREE from "three";
import { fbm } from "./noise";

let cache: { normal: THREE.DataTexture; rough: THREE.DataTexture } | null = null;

/** Tileable-enough chiselled stone, computed once on the client. No image downloads. */
export function stoneMaps() {
  if (cache) return cache;
  const N = 256;
  const h = new Float32Array(N * N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      // Blend with an offset copy near the edges so the texture wraps.
      const u = x / N, v = y / N, s = 9;
      const at = (a: number, b: number) => fbm(a * s, b * s, 5, 5, 0.45);
      const wx = Math.max(0, (u - 0.8) / 0.2), wy = Math.max(0, (v - 0.8) / 0.2);
      const top = at(u, v) * (1 - wx) + at(u - 1, v) * wx;
      const bot = at(u, v - 1) * (1 - wx) + at(u - 1, v - 1) * wx;
      h[y * N + x] = top * (1 - wy) + bot * wy;
    }
  const nd = new Uint8Array(N * N * 4), rd = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      const dx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)];
      const dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
      const n = new THREE.Vector3(-dx * 9, -dy * 9, 1).normalize();
      nd.set([(n.x * 0.5 + 0.5) * 255, (n.y * 0.5 + 0.5) * 255, (n.z * 0.5 + 0.5) * 255, 255], i);
      const r = 150 + h[y * N + x] * 105;
      rd.set([r, r, r, 255], i);
    }
  const make = (d: Uint8Array) => {
    const t = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  };
  cache = { normal: make(nd), rough: make(rd) };
  return cache;
}
