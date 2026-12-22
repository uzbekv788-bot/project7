"use client";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { fbm, rng } from "./noise";
import { stoneMaps } from "./textures";

export const flat = (g: THREE.BufferGeometry) => { const x = g.index ? g.toNonIndexed() : g; x.computeVertexNormals(); return x; };
const move = (g: THREE.BufferGeometry, x: number, y: number, z: number) => g.translate(x, y, z);
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => move(new THREE.BoxGeometry(w, h, d).toNonIndexed(), x, y, z);

/** Fluted column. `broken` leaves a jagged top instead of a capital. */
export function columnGeometry(height = 4, broken = false, seed = 1) {
  const shaft = new THREE.CylinderGeometry(0.36, 0.44, height, 40, 14).toNonIndexed();
  const p = shaft.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z);
    const f = r > 0.1 ? 1 - 0.07 * Math.abs(Math.sin(a * 10)) : 1;
    let ny = y;
    if (broken && y > height / 2 - 0.02) ny = y - 0.9 * fbm(Math.cos(a) * 2 + 4, Math.sin(a) * 2 + 4, seed, 3) * (r > 0.1 ? 1 : 0.7);
    p.setXYZ(i, x * f, ny + height / 2 + 0.4, z * f);
  }
  const parts = [shaft, box(1.15, 0.2, 1.15, 0, 0.1), move(new THREE.CylinderGeometry(0.5, 0.55, 0.22, 32).toNonIndexed(), 0, 0.31, 0)];
  if (!broken) parts.push(move(new THREE.CylinderGeometry(0.58, 0.38, 0.28, 32).toNonIndexed(), 0, height + 0.52, 0), box(1.2, 0.18, 1.2, 0, height + 0.74));
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}

/** Rough standing stone with a noisy surface. */
export function stoneGeometry(seed: number, w = 0.9, h = 3.6, d = 0.45) {
  const g = new THREE.BoxGeometry(w, h, d, 10, 22, 6);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = y / h + 0.5;
    const taper = 1 - 0.38 * t * t;
    const n = fbm(x * 1.8 + z * 2 + 9, y * 1.1 + 9, seed, 4) - 0.5;
    p.setXYZ(i, x * taper + n * 0.24, y + h / 2 + (t > 0.95 ? n * 0.8 + x * 0.35 : 0), z * taper + n * 0.24 * Math.sign(z || 1));
  }
  g.computeVertexNormals();
  return g;
}

export function templeGeometry() {
  const parts: THREE.BufferGeometry[] = [box(9.4, 0.35, 5.6, 0, 0.17), box(8.8, 0.35, 5, 0, 0.52), box(8.2, 0.35, 4.4, 0, 0.87)];
  const col = columnGeometry(3.2);
  col.scale(0.72, 0.9, 0.72);
  for (let i = 0; i < 6; i++) for (const z of [-1.7, 1.7]) parts.push(col.clone().translate(-3.4 + i * 1.36, 1.05, z));
  for (const x of [-3.4, 3.4]) parts.push(col.clone().translate(x, 1.05, 0));
  parts.push(box(8, 0.5, 4.3, 0, 4.95), box(4.8, 3.4, 1.8, 0, 2.7));
  const roof = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-4.3, 0), new THREE.Vector2(4.3, 0), new THREE.Vector2(0, 1.5)]), { depth: 4.6, bevelEnabled: false });
  parts.push(move(roof.index ? roof.toNonIndexed() : roof, 0, 5.2, -2.3));
  const g = mergeGeometries(parts.map((x) => { x.deleteAttribute("uv"); return x; }));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count * 2 }, (_, i) => { const v = Math.floor(i / 2), p = g.attributes.position; return i % 2 ? p.getY(v) * 0.4 : (p.getX(v) + p.getZ(v)) * 0.4; }), 2));
  g.computeVertexNormals();
  return g;
}

/** Conifer built from drooping, ragged tiers, so the outline breaks up like real branches. */
export function pineGeometry() {
  const r = rng(41), tiers = 13, tall = 4.6;
  const parts = [move(new THREE.CylinderGeometry(0.03, 0.14, tall, 7).toNonIndexed(), 0, tall / 2, 0)];
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1), reach = (1 - t) * 1.05 + 0.1, c = new THREE.ConeGeometry(1, 0.62 - t * 0.2, 26, 3, true).toNonIndexed(), p = c.attributes.position;
    const turn = r() * 6, phase = r() * 9;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), z = p.getZ(k), rad = Math.hypot(x, z), an = Math.atan2(z, x);
      const jag = 0.62 + 0.38 * Math.abs(Math.sin(an * 6.5 + phase)) * (0.55 + 0.45 * Math.sin(an * 3 + phase * 2));
      const f = reach * (rad > 0.05 ? jag : 1);
      p.setXYZ(k, x * f, p.getY(k) - rad * rad * 0.2 * (1 - t), z * f);
    }
    c.rotateY(turn);
    parts.push(move(c, (r() - 0.5) * 0.06, 0.75 + t * (tall - 0.75), (r() - 0.5) * 0.06));
  }
  return flat(mergeGeometries(parts));
}

export const crystalGeometry = () => {
  const r = rng(8);
  return flat(mergeGeometries(Array.from({ length: 6 }, (_, i) => {
    const h = 1.2 + r() * 2.4, g = new THREE.CylinderGeometry(0.02, 0.24, h, 6).toNonIndexed();
    g.translate(0, h / 2, 0); g.rotateZ((r() - 0.5) * 1.1); g.rotateY(i * 1.05);
    return g;
  })));
};

export function spireGeometry() {
  const g = new THREE.ConeGeometry(1, 6, 9, 14).toNonIndexed(), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = fbm(x * 1.4 + 5, y * 0.9 + z + 5, 31, 3) - 0.5;
    p.setXYZ(i, x + n * 0.9 + (y + 3) * 0.08, y + 3, z + n * 0.9);
  }
  return flat(g);
}

export function archGeometry() {
  const g = new THREE.TorusGeometry(3, 0.55, 9, 34, Math.PI).toNonIndexed(), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = fbm(x + 9, y + z + 9, 12, 3) - 0.5;
    p.setXYZ(i, x + n * 0.9, y * 1.25 + n * 0.6, z + n * 0.9);
  }
  return flat(g);
}

export function hutGeometry() {
  const roof = new THREE.CylinderGeometry(0.02, 1.35, 1.3, 4).toNonIndexed();
  roof.rotateY(Math.PI / 4); roof.scale(1.25, 1, 0.95);
  return flat(mergeGeometries([box(2, 1.2, 1.5, 0, 0.6), move(roof, 0, 1.85, 0), box(0.3, 0.7, 0.3, 0.6, 2.2)]));
}

export function wallGeometry() {
  const parts = [box(7, 2.6, 0.9, 0, 1.3)];
  for (let i = 0; i < 9; i++) parts.push(box(0.42, 0.45, 0.9, -3.2 + i * 0.8, 2.82));
  parts.push(box(1.5, 4.2, 1.5, -3.6, 2.1), box(1.5, 4.2, 1.5, 3.6, 2.1));
  return flat(mergeGeometries(parts));
}

export function treeGeometry() {
  const parts: THREE.BufferGeometry[] = [], r = rng(77);
  const branch = (from: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, depth: number) => {
    const mid = from.clone().addScaledVector(dir, len * 0.5).add(new THREE.Vector3(r() - 0.5, r() * 0.3, r() - 0.5).multiplyScalar(len * 0.22));
    const to = from.clone().addScaledVector(dir, len);
    parts.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, mid, to), 6, rad, depth > 2 ? 9 : 5).toNonIndexed());
    if (depth === 0) {
      // Loose leaves around each twig, instead of a solid ball.
      for (let i = 0; i < 26; i++) {
        const leaf = new THREE.PlaneGeometry(0.16 + r() * 0.12, 0.3 + r() * 0.2).toNonIndexed();
        leaf.rotateX(r() * 6); leaf.rotateY(r() * 6);
        const q = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(Math.cbrt(r()) * 1.05);
        parts.push(move(leaf, to.x + q.x, to.y + q.y * 0.65, to.z + q.z));
      }
      return;
    }
    for (let i = 0; i < 4; i++) {
      const d = dir.clone().add(new THREE.Vector3(r() - 0.5, r() * 0.35, r() - 0.5).multiplyScalar(1.5)).normalize();
      branch(to, d, len * 0.68, rad * 0.58, depth - 1);
    }
  };
  branch(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), 3, 0.55, 3);
  return flat(mergeGeometries(parts));
}

export interface Placement { x: number; y: number; z: number; s: number; ry: number; tilt?: number }

export function Instances({ geometry, places, color, emissive, metalness = 0.05, roughness = 0.95, textured = true, relief = 1 }: { geometry: THREE.BufferGeometry; places: Placement[]; color: string; emissive?: string; metalness?: number; roughness?: number; textured?: boolean; relief?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const maps = stoneMaps();
  useLayoutEffect(() => {
    const o = new THREE.Object3D(), c = new THREE.Color(), r = rng(places.length + 3);
    places.forEach((p, i) => {
      o.position.set(p.x, p.y, p.z); o.rotation.set(p.tilt ?? 0, p.ry, (p.tilt ?? 0) * 0.6); o.scale.setScalar(p.s); o.updateMatrix();
      ref.current!.setMatrixAt(i, o.matrix);
      ref.current!.setColorAt(i, c.set(color).multiplyScalar(0.8 + r() * 0.4));
    });
    ref.current!.instanceMatrix.needsUpdate = true;
    if (ref.current!.instanceColor) ref.current!.instanceColor.needsUpdate = true;
  }, [places, color]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <instancedMesh key={places.length} ref={ref} args={[geometry, undefined, places.length]} castShadow receiveShadow frustumCulled={false}>
      <meshStandardMaterial roughness={roughness} metalness={metalness} emissive={emissive ?? "#000"} emissiveIntensity={emissive ? 0.6 : 0} normalMap={textured ? maps.normal : null} normalScale={[relief, relief]} side={textured ? THREE.FrontSide : THREE.DoubleSide} />
    </instancedMesh>
  );
}

export const useGeometry = (make: () => THREE.BufferGeometry, deps: unknown[]) => {
  // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/use-memo
  return useMemo(make, deps);
};
