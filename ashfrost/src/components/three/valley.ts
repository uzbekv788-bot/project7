import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { fbm, rng } from "./noise";

/** Geometry for the northern valley. An original place, not copied from any game. */
const paint = (g: THREE.BufferGeometry, pick: (x: number, y: number, z: number, up: number) => THREE.Color) => {
  const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) pick(p.getX(i), p.getY(i), p.getZ(i), n.getY(i)).toArray(c, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return g;
};
const SNOW = new THREE.Color("#dfe9f2"), ROCK = new THREE.Color("#3b444d");

/** A far wall of peaks with light and haze baked in: ledges hold snow, steep faces stay bare rock. */
export function ridgeGeometry(seed: number, width: number, tall: number, haze: string, far: number) {
  const g = new THREE.PlaneGeometry(width, 90, 300, 90).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), across = Math.max(0, 1 - Math.abs(z) / 45);
    const mass = 0.3 + 0.9 * fbm(x * 0.016 + 30, z * 0.01 + 4, seed + 9, 2);
    const crest = fbm(x * 0.03 + 60, z * 0.034 + 60, seed, 7, 0.8);
    p.setY(i, tall * mass * across ** 1.15 * (0.25 + 1.15 * crest));
  }
  g.computeVertexNormals();
  const c = new THREE.Color(), air = new THREE.Color(haze), sun = new THREE.Vector3(-0.72, 0.5, 0.5).normalize(), warm = new THREE.Color("#ffe3c2"), cool = new THREE.Color("#5f7890");
  const n = g.attributes.normal, light = new THREE.Color();
  let k = 0;
  return paint(g, (x, y, z, up) => {
    const lit = Math.max(0, n.getX(k) * sun.x + n.getY(k) * sun.y + n.getZ(k++) * sun.z);
    const snow = THREE.MathUtils.smoothstep(up + (fbm(x * 0.35 + 70, z * 0.35 + 70, 8, 4) - 0.5) * 0.55, 0.5, 0.74);
    light.copy(cool).multiplyScalar(0.75).lerp(warm, lit * 0.95);
    c.copy(ROCK).multiplyScalar(0.8 + 0.7 * fbm(x * 0.5 + 90, y * 0.5 + 90, 5, 3)).lerp(SNOW, snow).multiply(light);
    return c.lerp(air, THREE.MathUtils.clamp(far + (1 - y / tall) * 0.35, 0, 0.94)).clone();
  });
}

/** Conifer with drooping boughs and snow lying on them. */
export function snowPineGeometry(seed: number, fine: boolean, needles = "#182620", cover = SNOW) {
  const r = rng(seed), parts: THREE.BufferGeometry[] = [], tall = 6, bark = new THREE.Color("#2b231d"), needle = new THREE.Color(needles), c = new THREE.Color();
  const trunk = new THREE.CylinderGeometry(0.03, 0.17, tall, 7).toNonIndexed().translate(0, tall / 2, 0);
  parts.push(paint(trunk, () => bark.clone()));
  const tiers = fine ? 24 : 15;
  for (let tier = 0; tier < tiers; tier++) {
    const t = tier / (tiers - 1), reach = (1 - t) ** 0.85 * 1.45 + 0.12, y = 0.8 + t * (tall - 0.85), boughs = Math.round((fine ? 13 : 8) - t * (fine ? 6 : 3));
    for (let k = 0; k < boughs; k++) {
      const len = reach * (0.75 + r() * 0.4), g = new THREE.PlaneGeometry(len, len * 0.5, fine ? 6 : 3, 2).toNonIndexed(), p = g.attributes.position;
      const id: number[] = [];
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) / len + 0.5, v = p.getY(i) / (len * 0.5);
        const spread = v * len * 0.5 * Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.15)) * (fine ? 0.62 + 0.4 * Math.sin(u * 21 + k) : 0.8);
        p.setXYZ(i, u * len, -u * u * len * 0.42 - Math.abs(v) * 0.14 * len + 0.03 * Math.sin(u * 17 + v * 9), spread);
        id.push(1 - Math.abs(v) * 1.5 + u * 0.25);
      }
      g.rotateY((k / boughs) * Math.PI * 2 + tier * 1.9 + r() * 0.4).translate(0, y, 0).computeVertexNormals();
      const col = new Float32Array(p.count * 3), amount = 0.12 + r() * 0.62;
      for (let i = 0; i < p.count; i++) c.copy(needle).lerp(cover, THREE.MathUtils.clamp(id[i] * amount, 0, 0.9)).toArray(col, i * 3);
      g.setAttribute("color", new THREE.BufferAttribute(col, 3));
      parts.push(g);
    }
  }
  return mergeGeometries(parts.map((g) => { g.deleteAttribute("uv"); return g; }));
}

const beam = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
  const g = new THREE.BoxGeometry(w, h, d);
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
  return g.toNonIndexed();
};

/** Timber hall with three stacked roofs and crossed gable boards. Returns wood and snow separately. */
export function hallGeometry() {
  const wood: THREE.BufferGeometry[] = [], snow: THREE.BufferGeometry[] = [];
  const roof = (half: number, rise: number, len: number, y: number) => {
    const slope = Math.hypot(half, rise), a = Math.atan2(rise, half);
    for (const s of [-1, 1]) {
      wood.push(beam(slope + 0.5, 0.14, len, (s * half) / 2, y + rise / 2, 0, 0, 0, -s * a));
      snow.push(beam(slope + 0.36, 0.15, len - 0.24, (s * half) / 2 + s * 0.09, y + rise / 2 + 0.15, 0, 0, 0, -s * a));
      for (const z of [-1, 1]) wood.push(beam(slope + 1.3, 0.26, 0.14, (s * half) / 2 - s * 0.32, y + rise / 2 + 0.24, (z * len) / 2, 0, 0, -s * a));
      for (let i = 0; i < 9; i++) wood.push(beam(slope + 0.3, 0.1, 0.1, (s * half) / 2, y + rise / 2 - 0.12, -len / 2 + 0.3 + (i * (len - 0.6)) / 8, 0, 0, -s * a));
    }
    wood.push(beam(0.24, 0.24, len + 0.3, 0, y + rise + 0.05, 0));
  };
  // Upright planks, so the walls catch light unevenly.
  const wall = (w: number, h: number, d: number, y: number) => {
    const r = rng(Math.round(w * 90)), step = 0.3;
    for (let x = -w / 2 + step / 2; x < w / 2; x += step) for (const z of [-1, 1]) wood.push(beam(step * 0.94, h, 0.14 + r() * 0.07, x, y + h / 2, (z * d) / 2));
    for (let z = -d / 2 + step / 2; z < d / 2; z += step) for (const x of [-1, 1]) wood.push(beam(0.14 + r() * 0.07, h, step * 0.94, (x * w) / 2, y + h / 2, z));
  };
  // Planks rising to the slope of each roof close the gables.
  const gable = (half: number, rise: number, depth: number, y: number, width: number) => {
    for (let x = -width / 2 + 0.14; x < width / 2; x += 0.28) {
      const h = Math.max(0.05, rise * (1 - Math.abs(x) / half) - 0.12);
      for (const z of [-1, 1]) wood.push(beam(0.265, h, 0.15, x, y + h / 2, (z * depth) / 2));
    }
  };
  gable(4.4, 2.7, 9, 2.35, 6.9); gable(2.5, 1.9, 6.6, 5.25, 3.9); gable(1.25, 1.5, 3, 7.55, 1.9);
  // Carved bands across the front.
  for (const [w, y, z] of [[6.7, 2.75, 4.62], [3.7, 5.45, 3.42]]) wood.push(beam(w, 0.24, 0.16, 0, y, z), beam(w, 0.1, 0.2, 0, y + 0.24, z));
  wall(6.4, 2.3, 9, 0.5); roof(4.4, 2.7, 10.4, 2.3);
  wall(3.4, 1.7, 6.6, 4); roof(2.5, 1.9, 7.6, 5.2);
  wall(1.5, 1.2, 3, 6.6); roof(1.25, 1.5, 3.8, 7.5);
  for (const x of [-3.9, -2, 2, 3.9]) wood.push(beam(0.3, 3, 0.3, x, 1.7, 5.5));
  for (const x of [-1.05, 1.05]) wood.push(beam(0.34, 2.5, 0.34, x, 1.7, 4.72));
  wood.push(beam(2.5, 0.32, 0.4, 0, 3, 4.72), beam(9, 0.5, 11.6, 0, 0.22, 0.3), beam(3.4, 0.22, 1, 0, 0.1, 6.5));
  const join = (g: THREE.BufferGeometry[]) => { const m = mergeGeometries(g); m.computeVertexNormals(); return m; };
  return { wood: join(wood), snow: join(snow) };
}

let grain: THREE.DataTexture | null = null;
/** Weathered timber: long streaks along the plank. */
export function woodMap() {
  if (grain) return grain;
  const N = 256, d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const v = 95 + 120 * fbm(x * 0.16, y * 0.012, 4, 4) + 40 * (fbm(x * 0.5, y * 0.03, 9, 2) - 0.5);
    d.set([v, v * 0.9, v * 0.8, 255], (y * N + x) * 4);
  }
  grain = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.magFilter = THREE.LinearFilter; grain.minFilter = THREE.LinearMipmapLinearFilter;
  grain.generateMipmaps = true; grain.colorSpace = THREE.SRGBColorSpace; grain.anisotropy = 8; grain.needsUpdate = true;
  return grain;
}
