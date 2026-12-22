"use client";
import { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import type { Prop, Realm } from "@/lib/data/realms";
import { CameraRig, Particles, Sky } from "./atmosphere";
import { rng } from "./noise";
import * as P from "./props";
import { Terrain, Water, heightAt } from "./Terrain";
import { snowPineGeometry } from "./valley";

type Zone = { n: number; near: number; far: number; s: [number, number]; geo: (scene: Realm["scene"]) => THREE.BufferGeometry; sink?: number; glow?: boolean };
/** Snow lies on the boughs only where the ground has it too. */
const pine = (scene: Realm["scene"]) => {
  const leaf = new THREE.Color(scene.foliage ?? "#2c4433");
  return snowPineGeometry(41, false, leaf.clone().multiplyScalar(0.45).getStyle(), scene.particles === "snow" ? undefined : leaf.clone().multiplyScalar(1.5));
};
const ZONES: Record<Prop, Zone> = {
  temple: { n: 1, near: 9, far: 9, s: [1.15, 1.15], geo: P.templeGeometry, sink: 0.4 },
  columns: { n: 9, near: 5, far: 17, s: [0.7, 1.2], geo: () => P.columnGeometry(3.4, true, 7) },
  pines: { n: 95, near: 6, far: 32, s: [0.5, 1.4], geo: pine },
  crystals: { n: 22, near: 5, far: 24, s: [0.5, 1.7], geo: P.crystalGeometry, glow: true },
  spires: { n: 16, near: 9, far: 30, s: [0.6, 1.9], geo: P.spireGeometry, sink: 0.6 },
  stones: { n: 12, near: 5, far: 20, s: [0.6, 1.3], geo: () => P.stoneGeometry(12) },
  wall: { n: 1, near: 15, far: 15, s: [2, 2], geo: P.wallGeometry, sink: 0.8 },
  islands: { n: 6, near: 12, far: 26, s: [0.6, 1.4], geo: P.spireGeometry },
  tree: { n: 1, near: 10, far: 10, s: [1.15, 1.15], geo: P.treeGeometry, sink: 0.4 },
  arches: { n: 4, near: 8, far: 24, s: [0.8, 1.5], geo: P.archGeometry, sink: 0.5 },
  huts: { n: 15, near: 8, far: 20, s: [0.6, 1.1], geo: P.hutGeometry, sink: 0.1 },
};
const BUILT: Prop[] = ["temple", "wall", "huts", "columns"];
const FOLIAGE: Prop[] = ["pines", "tree", "crystals"];

function Scatter({ kind, realm, index, small }: { kind: Prop; realm: Realm; index: number; small: boolean }) {
  const z = ZONES[kind], { scene } = realm;
  const geometry = P.useGeometry(() => z.geo(scene), [kind, realm.id]);
  const places = useMemo(() => {
    const r = rng(scene.seed * 31 + index * 7), n = small ? Math.ceil(z.n / 2) : z.n;
    return Array.from({ length: n }, (): P.Placement => {
      // Landmarks sit straight ahead; everything else fans out and leaves the middle open.
      const landmark = z.n === 1;
      const side = r() < 0.5 ? -1 : 1;
      const a = landmark ? (index % 2 ? 0.34 : -0.05) : side * (0.2 + r() * 1.15);
      const d = z.near + r() * (z.far - z.near);
      const x = Math.sin(a) * d, zz = 2 - Math.cos(a) * d, s = z.s[0] + r() * (z.s[1] - z.s[0]);
      return { x, z: zz, s, y: heightAt(scene, x, zz) - (z.sink ?? 0.08) * s, ry: landmark ? -a : r() * Math.PI * 2, tilt: landmark ? 0 : (r() - 0.5) * 0.12 };
    });
  }, [z, scene, index, small]);
  return <P.Instances geometry={geometry} places={places} painted={kind === "pines"} color={kind === "pines" ? "#ffffff" : kind === "tree" ? scene.foliage ?? "#2c4433" : scene.propColor} relief={BUILT.includes(kind) ? 0.4 : 1} emissive={z.glow ? scene.propColor : undefined} metalness={z.glow ? 0.3 : 0.05} roughness={z.glow ? 0.15 : 0.95} textured={!FOLIAGE.includes(kind)} />;
}

export default function RealmScene({ realm }: { realm: Realm }) {
  const { scene } = realm;
  const small = useThree((s) => s.size.width < 768);
  const fog = useMemo(() => new THREE.Color(scene.horizon).lerp(new THREE.Color(scene.sky), 0.68).getStyle(), [scene]);
  const sun = useMemo(() => ({ color: scene.light, dir: [-0.42, 0.2, -1] as [number, number, number], size: 0.06 }), [scene.light]);
  return (
    <>
      <CameraRig base={[0, 2.6, 11]} target={[0, 2.9, -8]} drift={1.6} />
      <Sky top={scene.sky} horizon={scene.horizon} sun={sun} />
      <fogExp2 key={fog + scene.fog} attach="fog" args={[fog, scene.fog * 0.8]} />
      <hemisphereLight args={["#b9c8dc", scene.low, 0.8]} />
      <directionalLight position={[-12, 8, -7]} intensity={5} color={scene.light} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-20} shadow-camera-right={20} shadow-camera-top={18} shadow-camera-bottom={-10} shadow-bias={-0.0005} />
      <directionalLight position={[8, 6, 10]} intensity={0.9} color="#c4d2e6" />
      <Environment key={`env-${realm.id}`} resolution={32} frames={1}>
        <Lightformer intensity={1.6} color={scene.horizon} position={[0, 1, -6]} scale={[14, 4, 1]} />
        <Lightformer intensity={0.7} color={scene.light} position={[-5, 6, 2]} scale={5} />
      </Environment>
      <Terrain spec={scene} detail={small ? 90 : 150} />
      {scene.water && <Water color={scene.water} />}
      {scene.props.map((p, i) => <Scatter key={realm.id + p} kind={p} realm={realm} index={i} small={small} />)}
      <Particles key={`air-${realm.id}`} kind={scene.particles} count={small ? 260 : 650} />
    </>
  );
}
