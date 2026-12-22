"use client";
import { useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Float, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import type { Character, RelicForm } from "@/lib/data/characters";
import { CameraRig, Particles } from "./atmosphere";
import { fbm, rng } from "./noise";
import { flat } from "./props";
import { stoneMaps } from "./textures";

/*
 * Each relic is an original abstract object that suggests a trait.
 * None of them depicts a character, costume or weapon from the games.
 */

const Metal = ({ color = "#b58a4c", rough = 0.28 }: { color?: string; rough?: number }) => <meshStandardMaterial color={color} metalness={1} roughness={rough} />;
const Glow = ({ color, power = 3 }: { color: string; power?: number }) => <meshStandardMaterial color="#000" emissive={color} emissiveIntensity={power} toneMapped={false} />;
function Rock({ color }: { color: string }) {
  const m = stoneMaps();
  return <meshStandardMaterial color={color} roughness={0.8} metalness={0.25} normalMap={m.normal} normalScale={[1.4, 1.4]} flatShading />;
}
function Spin({ children, speed = 0.3, axis = "y" }: { children: ReactNode; speed?: number; axis?: "x" | "y" | "z" }) {
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => { if (g.current) g.current.rotation[axis] += dt * speed; });
  return <group ref={g}>{children}</group>;
}

function shard(seed: number, w: number, h: number) {
  const g = new THREE.CylinderGeometry(w * 0.55, w, h, 6, 4).toNonIndexed(), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const n = fbm(p.getX(i) * 2 + 7, p.getY(i) * 2 + p.getZ(i) + 7, seed, 3) - 0.5;
    p.setXYZ(i, p.getX(i) + n * w * 0.7, p.getY(i) + n * 0.15, p.getZ(i) + n * w * 0.7);
  }
  return flat(g);
}

function Ember({ c }: { c: Character }) {
  const halves = useMemo(() => [0, 1].map((k) => {
    const g = new THREE.IcosahedronGeometry(1.5, 14), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i);
      v.multiplyScalar(0.86 + 0.34 * fbm(v.x * 1.5 + 9, v.y * 1.5 + v.z * 1.1 + 9, 14, 4, 0.7));
      const seam = 0.75 * (fbm(v.y * 1.3 + 9, v.z * 1.3 + 9, 22, 4) - 0.5);
      v.x = k ? Math.max(v.x, seam + 0.11) : Math.min(v.x, seam - 0.11);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    return flat(g);
  }), []);
  const light = useRef<THREE.PointLight>(null);
  const body = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (light.current) light.current.intensity = 30 + Math.sin(t * 2.1) * 10;
    // Sways instead of spinning, so the burning seam stays in view.
    if (body.current) body.current.rotation.y = Math.sin(t * 0.3) * 0.55;
  });
  return (
    <group ref={body}>
      <mesh geometry={halves[0]} position-x={-0.12} rotation-z={0.07} castShadow><Rock color="#3a3533" /></mesh>
      <mesh geometry={halves[1]} position-x={0.12} rotation-z={-0.07} castShadow><Rock color="#3a3533" /></mesh>
      <mesh scale={[0.5, 1.17, 1.17]}><icosahedronGeometry args={[1, 4]} /><Glow color={c.accent} power={2.6} /></mesh>
      <pointLight ref={light} color={c.accent} distance={7} />
    </group>
  );
}

function Crescents({ c }: { c: Character }) {
  return (
    <>
      {[0, 1].map((k) => (
        <Spin key={k} speed={k ? -0.35 : 0.35} axis={k ? "x" : "y"}>
          <mesh rotation={[k * 1.2, 0, k * Math.PI + 0.4]} castShadow>
            <torusGeometry args={[1.35 + k * 0.28, 0.12, 20, 120, Math.PI * 1.25]} />
            {k ? <Metal color="#7c8f86" /> : <Metal />}
          </mesh>
        </Spin>
      ))}
      <mesh><sphereGeometry args={[0.34, 48, 48]} /><Glow color={c.accent} power={2.4} /></mesh>
      <pointLight color={c.accent} intensity={16} distance={6} />
    </>
  );
}

function Bloom({ c }: { c: Character }) {
  const petal = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.95, 2, 16, 28).translate(0, 1, 0), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i) / 2, w = Math.sin(Math.PI * Math.pow(t, 0.72)) * 0.95 + 0.05, x = p.getX(i) * w;
      p.setXYZ(i, x, Math.sin(t * 2.1) * 0.95 + x * x * 0.7, 0.12 + Math.pow(t, 1.15) * 1.75);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  return (
    <group position-y={-0.55} rotation-x={0.42} scale={1.12}>
      <Spin speed={0.14}>
        {[8, 6, 5].flatMap((n, ring) => Array.from({ length: n }, (_, i) => (
          <mesh key={`${ring}-${i}`} geometry={petal} rotation-y={(i / n) * Math.PI * 2 + ring * 0.4} scale={[1.05 - ring * 0.2, 0.7 + ring * 0.42, 1 - ring * 0.27]} castShadow>
            <meshPhysicalMaterial color={["#a9793a", "#c99a56", "#e6c58a"][ring]} metalness={0.85} roughness={0.3} clearcoat={0.4} side={THREE.DoubleSide} />
          </mesh>
        )))}
      </Spin>
      <mesh position-y={0.62}><sphereGeometry args={[0.26, 40, 40]} /><Glow color={c.accent} power={2.2} /></mesh>
      <pointLight position-y={1} color={c.accent} intensity={14} distance={5} />
    </group>
  );
}

function Well({ c }: { c: Character }) {
  const rings = useRef<THREE.Group>(null);
  useFrame(({ clock }) => rings.current?.children.forEach((r, i) => {
    r.position.y = Math.sin(clock.elapsedTime * 1.5 - i * 0.7) * (0.26 - i * 0.022);
  }));
  return (
    <group rotation-x={0.55}>
      <group ref={rings}>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i} rotation-x={Math.PI / 2} castShadow>
            <torusGeometry args={[0.36 + i * 0.2, 0.045, 14, 100]} />
            {i % 2 ? <Metal color="#6f8f8b" /> : <Metal color="#a7834d" />}
          </mesh>
        ))}
      </group>
      <mesh><sphereGeometry args={[0.2, 40, 40]} /><Glow color={c.accent} power={3} /></mesh>
      <pointLight color={c.accent} intensity={14} distance={5} />
    </group>
  );
}

function Storm({ c }: { c: Character }) {
  const bolts = useMemo(() => {
    const r = rng(5);
    return Array.from({ length: 9 }, () => {
      const dir = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
      const pts = Array.from({ length: 9 }, (_, i) => dir.clone().multiplyScalar((i / 8) * 1.3).add(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(i ? 0.34 : 0)));
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.05), 40, 0.016, 5);
    });
  }, []);
  const g = useRef<THREE.Group>(null), l = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => {
    const beat = Math.floor(clock.elapsedTime * 5);
    g.current?.children.forEach((b, i) => { b.visible = Math.sin(beat * 12.9 + i * 78.2) > 0.25; });
    if (l.current) l.current.intensity = Math.sin(beat * 7.7) > 0.4 ? 42 : 12;
  });
  return (
    <Spin speed={0.22}>
      <mesh castShadow><boxGeometry args={[2.1, 2.1, 2.1]} /><meshPhysicalMaterial color="#20314a" transparent opacity={0.32} roughness={0.05} metalness={0.2} clearcoat={1} depthWrite={false} /></mesh>
      {[0, 1, 2].flatMap((ax) => [-1, 1].flatMap((a) => [-1, 1].map((b) => {
        const pos: [number, number, number] = [0, 0, 0]; pos[(ax + 1) % 3] = a * 1.06; pos[(ax + 2) % 3] = b * 1.06;
        const dim: [number, number, number] = [0.13, 0.13, 0.13]; dim[ax] = 2.25;
        return <mesh key={`${ax}${a}${b}`} position={pos} castShadow><boxGeometry args={dim} /><Metal color="#77808c" rough={0.42} /></mesh>;
      })))}
      <group ref={g}>{bolts.map((b, i) => <mesh key={i} geometry={b}><Glow color={c.accent} power={5} /></mesh>)}</group>
      <pointLight ref={l} color={c.accent} distance={7} />
    </Spin>
  );
}

function Orrery({ c }: { c: Character }) {
  return (
    <group rotation-z={0.3}>
      {[1.7, 1.38, 1.06, 0.74].map((r, i) => (
        <Spin key={r} speed={0.2 + i * 0.17} axis={(["y", "x", "z", "y"] as const)[i]}>
          <mesh rotation-x={i * 0.8} castShadow><torusGeometry args={[r, 0.05, 6, 110]} /><Metal color={i % 2 ? "#7a7391" : "#b08848"} rough={0.22} /></mesh>
          {i < 3 && <mesh position={[r * Math.cos(i), 0, r * Math.sin(i)]}><sphereGeometry args={[0.09, 24, 24]} /><Metal color="#d9cfae" /></mesh>}
        </Spin>
      ))}
      <group position={[0.42, 0.16, 0.2]}>
        <mesh><sphereGeometry args={[0.27, 48, 48]} /><Glow color={c.accent} power={2.4} /></mesh>
        <pointLight color={c.accent} intensity={18} distance={6} />
      </group>
    </group>
  );
}

function Crystal({ c }: { c: Character }) {
  return (
    <Spin speed={0.2}>
      <mesh castShadow scale={[1, 1.3, 1]}>
        <icosahedronGeometry args={[1.3, 1]} />
        <meshPhysicalMaterial color="#dff7ff" metalness={0.1} roughness={0.02} transparent opacity={0.42} clearcoat={1} envMapIntensity={3} flatShading iridescence={0.5} depthWrite={false} />
      </mesh>
      <mesh scale={[0.5, 0.65, 0.5]}><icosahedronGeometry args={[1.3, 0]} /><meshPhysicalMaterial color={c.accent} roughness={0.05} metalness={0.4} flatShading envMapIntensity={2.4} emissive={c.accent} emissiveIntensity={0.25} /></mesh>
      <pointLight color={c.accent} intensity={9} distance={5} />
    </Spin>
  );
}

function Bolt({ c }: { c: Character }) {
  const g = useMemo(() => Array.from({ length: 6 }, (_, i) => shard(40 + i, 0.62 - i * 0.02, 0.56)), []);
  return (
    <Spin speed={0.18}>
      {g.map((s, i) => (
        <group key={i} position={[(i % 2 ? 0.17 : -0.17) * (i / 3), -1.75 + i * 0.68, 0]} rotation={[0, i * 0.8, (i % 2 ? 1 : -1) * 0.1]}>
          <mesh geometry={s} castShadow><Rock color="#8f8774" /></mesh>
          {i < 5 && <mesh position-y={0.34}><cylinderGeometry args={[0.36, 0.36, 0.05, 7]} /><Glow color={c.accent} power={2} /></mesh>}
        </group>
      ))}
      <pointLight color={c.accent} intensity={5} distance={5} position={[0, 0, 1.4]} />
    </Spin>
  );
}

function Thorns({ c }: { c: Character }) {
  const spikes = useMemo(() => {
    const up = new THREE.Vector3(0, 1, 0), r = rng(12);
    return Array.from({ length: 74 }, (_, i) => {
      const y = 1 - (i / 73) * 2, a = i * 2.39996, q = Math.sqrt(1 - y * y), d = new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q), len = 0.7 + r() * 0.85;
      return { pos: d.clone().multiplyScalar(0.62 + len / 2), q: new THREE.Quaternion().setFromUnitVectors(up, d), len };
    });
  }, []);
  return (
    <Spin speed={0.2}>
      <mesh><icosahedronGeometry args={[0.72, 3]} /><Glow color={c.accent} power={1.5} /></mesh>
      {spikes.map((s, i) => <mesh key={i} position={s.pos} quaternion={s.q} castShadow><coneGeometry args={[0.13, s.len, 5]} /><Metal color="#5b5352" rough={0.36} /></mesh>)}
      <pointLight color={c.accent} intensity={26} distance={6} />
    </Spin>
  );
}

function Lamp({ c }: { c: Character }) {
  const cages = useMemo(() => [new THREE.DodecahedronGeometry(1.65), new THREE.OctahedronGeometry(1.12)].map((g) => {
    const e = new THREE.EdgesGeometry(g), p = e.attributes.position, up = new THREE.Vector3(0, 1, 0);
    return Array.from({ length: p.count / 2 }, (_, i) => {
      const a = new THREE.Vector3().fromBufferAttribute(p, i * 2), b = new THREE.Vector3().fromBufferAttribute(p, i * 2 + 1);
      return { mid: a.clone().add(b).multiplyScalar(0.5), len: a.distanceTo(b), q: new THREE.Quaternion().setFromUnitVectors(up, b.sub(a).normalize()) };
    });
  }), []);
  return (
    <>
      {cages.map((edges, k) => (
        <Spin key={k} speed={k ? -0.4 : 0.22}>
          {edges.map((e, i) => <mesh key={i} position={e.mid} quaternion={e.q} castShadow><cylinderGeometry args={[0.05, 0.05, e.len + 0.05, 10]} /><Metal color={k ? "#e2c27e" : "#b88a45"} rough={0.22} /></mesh>)}
        </Spin>
      ))}
      <mesh><sphereGeometry args={[0.36, 48, 48]} /><Glow color={c.accent} power={2.2} /></mesh>
      <pointLight color={c.accent} intensity={24} distance={7} />
    </>
  );
}

function Prism({ c }: { c: Character }) {
  return (
    <Spin speed={0.24}>
      <mesh castShadow><cylinderGeometry args={[0.95, 0.95, 2.5, 3]} /><meshPhysicalMaterial color="#eef2ff" roughness={0.03} metalness={0.15} iridescence={1} iridescenceIOR={1.9} transparent opacity={0.5} clearcoat={1} envMapIntensity={3} depthWrite={false} /></mesh>
      {["#ff5a6e", "#ffb14a", "#f7f06a", "#64e39a", "#5ab4ff", "#a878ff"].map((k, i) => (
        <mesh key={k} rotation={[0.35, i * 0.12, 0]} position-y={(i - 2.5) * 0.2}><torusGeometry args={[1.62 + i * 0.035, 0.022, 8, 120]} /><Glow color={k} power={2} /></mesh>
      ))}
      <pointLight color={c.accent} intensity={12} distance={6} />
    </Spin>
  );
}

const FORMS: Record<RelicForm, (p: { c: Character }) => ReactNode> = {
  ember: Ember, crescents: Crescents, bloom: Bloom, well: Well, storm: Storm, orrery: Orrery, crystal: Crystal, bolt: Bolt, thorns: Thorns, lamp: Lamp, prism: Prism,
};

export default function RelicScene({ character }: { character: Character }) {
  const Form = FORMS[character.relic];
  const enter = useRef<THREE.Group>(null);
  useFrame((_, dt) => { if (enter.current) enter.current.scale.setScalar(THREE.MathUtils.damp(enter.current.scale.x, 1, 4, dt)); });
  const cold = character.era === "norse";
  return (
    <>
      <color attach="background" args={["#08090b"]} />
      <fog attach="fog" args={["#08090b", 9, 20]} />
      <CameraRig base={[0, 0.7, 7.6]} target={[0, 0, 0]} drift={0.9} />
      <ambientLight intensity={0.2} />
      <spotLight position={[4, 7, 5]} angle={0.5} penumbra={1} intensity={150} color={cold ? "#cfe9ff" : "#ffe0b8"} castShadow shadow-mapSize={[1024, 1024]} />
      <spotLight position={[-6, 3, -3]} angle={0.7} penumbra={1} intensity={130} color={character.accent} />
      <Environment key={`env-${character.id}`} resolution={128} frames={1}>
        <color attach="background" args={[character.color]} />
        <Lightformer form="rect" intensity={4} color="#fff3e0" position={[3, 4, 3]} scale={[3, 5, 1]} />
        <Lightformer form="rect" intensity={3} color={character.accent} position={[-5, 1, -1]} scale={[2, 7, 1]} />
        <Lightformer form="ring" intensity={2} color={cold ? "#9fd3e6" : "#ffc27a"} position={[0, -4, 3]} scale={3} />
      </Environment>
      <group key={`relic-${character.id}`} ref={enter} scale={0.55}>
        <Float speed={1.1} rotationIntensity={0.12} floatIntensity={0.35}><Form c={character} /></Float>
      </group>
      <mesh position-y={-2.75} receiveShadow><cylinderGeometry args={[2.3, 2.6, 0.4, 64]} /><Rock color="#34322f" /></mesh>
      <mesh position-y={-2.55} rotation-x={Math.PI / 2}><torusGeometry args={[2.18, 0.03, 10, 120]} /><Metal /></mesh>
      <ContactShadows position={[0, -2.53, 0]} opacity={0.6} scale={6} blur={2.2} far={4} resolution={256} />
      <Particles kind={cold ? "snow" : "ember"} count={130} area={[11, 7, 6]} offset={[0, -3, -1]} />
    </>
  );
}
