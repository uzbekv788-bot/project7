"use client";

import { ContactShadows, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { seeded } from "./random";

/**
 * Stylised, original 3D interpretations of the weapons, built from primitive
 * geometry. They are NOT the game's models and do not copy their designs.
 * The camera is user-controlled (rotate and zoom within limits); the model
 * only breathes slightly.
 */

export type WeaponModel = "chainBlades" | "axe" | "spear" | "greatsword" | "shield" | "rage";
type Palette = { metal: string; glow: string; accent: string };

const WOOD = "#3a2a1e";

function metal(color: string, rough = 0.35) {
  return new THREE.MeshStandardMaterial({ color, metalness: 0.85, roughness: rough });
}
function glowMat(color: string, intensity = 2.2) {
  return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, metalness: 0.2, roughness: 0.4 });
}

function extrude(shape: THREE.Shape, depth = 0.08, bevel = 0.03) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 24 });
  g.center();
  return g;
}

/* ---------- Chained blades ---------- */
function CurvedBlade({ p, flip = 1 }: { p: Palette; flip?: number }) {
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(0.35, 0.5, 0.42, 1.25, 0.12, 2.0);
    s.bezierCurveTo(0.3, 1.25, 0.18, 0.6, -0.16, 0.12);
    s.lineTo(0, 0);
    return extrude(s, 0.05, 0.02);
  }, []);
  const edge = useMemo(() => {
    const curve = new THREE.CubicBezierCurve3(new THREE.Vector3(0.0, 0, 0), new THREE.Vector3(0.35, 0.5, 0), new THREE.Vector3(0.42, 1.25, 0), new THREE.Vector3(0.12, 2.0, 0));
    return new THREE.TubeGeometry(curve, 40, 0.012, 6, false);
  }, []);
  return (
    <group scale={[flip, 1, 1]}>
      <mesh geometry={geo} material={metal(p.metal)} position={[0.08, 1.05, 0]} />
      <mesh geometry={edge} material={glowMat(p.glow, 1.6)} position={[-0.08, 0.05, 0.05]} />
      <mesh position={[0, -0.1, 0]} material={metal(p.accent, 0.5)}>
        <cylinderGeometry args={[0.07, 0.08, 0.5, 12]} />
      </mesh>
      <mesh position={[0, 0.17, 0]} material={metal(p.metal, 0.3)}>
        <boxGeometry args={[0.36, 0.06, 0.12]} />
      </mesh>
    </group>
  );
}
function Chain({ from, to, links = 14, color }: { from: THREE.Vector3; to: THREE.Vector3; links?: number; color: string }) {
  const mat = useMemo(() => metal(color, 0.45), [color]);
  const items = useMemo(() => {
    const out: { pos: THREE.Vector3; rot: THREE.Euler }[] = [];
    const sag = new THREE.Vector3(0, -0.6, 0);
    for (let i = 0; i < links; i++) {
      const t = i / (links - 1);
      const pos = from.clone().lerp(to, t).add(sag.clone().multiplyScalar(Math.sin(Math.PI * t)));
      out.push({ pos, rot: new THREE.Euler(0, i % 2 ? Math.PI / 2 : 0, Math.PI / 2) });
    }
    return out;
  }, [from, to, links]);
  return (
    <group>
      {items.map((it, i) => (
        <mesh key={i} position={it.pos} rotation={it.rot} material={mat}>
          <torusGeometry args={[0.06, 0.018, 8, 16]} />
        </mesh>
      ))}
    </group>
  );
}
function ChainBlades({ p }: { p: Palette }) {
  return (
    <group position={[0, -0.6, 0]}>
      <group position={[-0.55, 0, 0]} rotation={[0, 0, 0.35]}>
        <CurvedBlade p={p} />
      </group>
      <group position={[0.55, 0, 0]} rotation={[0, 0, -0.35]}>
        <CurvedBlade p={p} flip={-1} />
      </group>
      <Chain from={new THREE.Vector3(-0.45, -0.38, 0)} to={new THREE.Vector3(0.45, -0.38, 0)} color={p.metal} />
    </group>
  );
}

/* ---------- Axe ---------- */
function Axe({ p }: { p: Palette }) {
  const head = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.28);
    s.lineTo(0.35, 0.36);
    s.bezierCurveTo(0.62, 0.5, 0.82, 0.55, 0.9, 0.62);
    s.bezierCurveTo(1.0, 0.25, 1.0, -0.35, 0.84, -0.72);
    s.bezierCurveTo(0.66, -0.5, 0.5, -0.2, 0.33, -0.18);
    s.lineTo(0, -0.22);
    s.lineTo(0, 0.28);
    return extrude(s, 0.1, 0.03);
  }, []);
  const edge = useMemo(() => {
    const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.9, 0.62, 0), new THREE.Vector3(1.06, -0.05, 0), new THREE.Vector3(0.84, -0.72, 0));
    return new THREE.TubeGeometry(c, 40, 0.018, 8, false);
  }, []);
  return (
    <group rotation={[0, 0, -0.25]} position={[-0.2, -0.2, 0]}>
      <mesh position={[0, -0.25, 0]} material={metal(WOOD, 0.8)}>
        <cylinderGeometry args={[0.06, 0.07, 2.6, 12]} />
      </mesh>
      {[-1.1, -0.95, -0.8, -0.65].map((y) => (
        <mesh key={y} position={[0, y, 0]} material={metal("#2a2018", 0.8)}>
          <torusGeometry args={[0.075, 0.018, 8, 16]} />
        </mesh>
      ))}
      <mesh position={[0, -1.58, 0]} material={metal(p.metal, 0.3)}>
        <sphereGeometry args={[0.1, 16, 12]} />
      </mesh>
      <group position={[0.43, 0.82, 0]}>
        <mesh geometry={head} material={metal(p.metal, 0.25)} />
        <mesh geometry={edge} material={glowMat(p.glow, 1.8)} position={[-0.45, 0.05, 0.07]} />
        {/* engraved knot (original pattern) */}
        <mesh position={[-0.05, 0.02, 0.09]} material={glowMat(p.glow, 1.2)}>
          <torusKnotGeometry args={[0.1, 0.012, 64, 6, 2, 3]} />
        </mesh>
      </group>
      <mesh position={[0, 0.84, 0]} material={metal(p.metal, 0.3)}>
        <boxGeometry args={[0.18, 0.6, 0.2]} />
      </mesh>
    </group>
  );
}

/* ---------- Spear ---------- */
function Spear({ p }: { p: Palette }) {
  const blade = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(0.2, 0.25, 0.18, 0.7, 0, 1.15);
    s.bezierCurveTo(-0.18, 0.7, -0.2, 0.25, 0, 0);
    return extrude(s, 0.04, 0.025);
  }, []);
  return (
    <group rotation={[0, 0, -0.5]} scale={0.78} position={[0.15, -0.25, 0]}>
      <mesh position={[0, -0.4, 0]} material={metal(WOOD, 0.8)}>
        <cylinderGeometry args={[0.045, 0.05, 3.2, 12]} />
      </mesh>
      <mesh position={[0, 1.75, 0]} geometry={blade} material={metal(p.metal, 0.2)} />
      <mesh position={[0, 1.2, 0]} rotation={[Math.PI / 2, 0, 0]} material={glowMat(p.glow, 2)}>
        <torusGeometry args={[0.16, 0.03, 12, 40]} />
      </mesh>
      <mesh position={[0, 1.2, 0]} material={metal(p.metal, 0.3)}>
        <cylinderGeometry args={[0.07, 0.09, 0.24, 12]} />
      </mesh>
      {[-0.3, 0.1].map((y) => (
        <mesh key={y} position={[0, y, 0]} material={glowMat(p.glow, 0.9)}>
          <torusGeometry args={[0.055, 0.012, 8, 20]} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------- Greatsword ---------- */
function Greatsword({ p }: { p: Palette }) {
  const blade = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.14, 0);
    s.lineTo(-0.11, 2.3);
    s.lineTo(0, 2.6);
    s.lineTo(0.11, 2.3);
    s.lineTo(0.14, 0);
    s.lineTo(-0.14, 0);
    return extrude(s, 0.04, 0.02);
  }, []);
  return (
    <group rotation={[0, 0, -0.08]} position={[0, -0.95, 0]} scale={0.85}>
      <mesh position={[0, 1.55, 0]} geometry={blade} material={metal(p.metal, 0.15)} />
      <mesh position={[0, 1.55, 0.04]} material={glowMat(p.glow, 1.6)}>
        <boxGeometry args={[0.03, 2.3, 0.01]} />
      </mesh>
      <mesh position={[0, 0.25, 0]} material={metal(p.accent, 0.3)}>
        <boxGeometry args={[0.9, 0.09, 0.16]} />
      </mesh>
      <mesh position={[0, -0.12, 0]} material={metal("#2a2018", 0.8)}>
        <cylinderGeometry args={[0.05, 0.05, 0.65, 12]} />
      </mesh>
      <mesh position={[0, -0.5, 0]} material={glowMat(p.glow, 1.4)}>
        <octahedronGeometry args={[0.1]} />
      </mesh>
    </group>
  );
}

/* ---------- Shield ---------- */
function Shield({ p }: { p: Palette }) {
  return (
    <group rotation={[Math.PI / 2 - 0.15, 0, 0]}>
      <mesh material={metal(WOOD, 0.85)}>
        <cylinderGeometry args={[1.05, 1.05, 0.08, 48]} />
      </mesh>
      {[-0.6, -0.2, 0.2, 0.6].map((x) => (
        <mesh key={x} position={[x, 0.042, 0]} material={metal("#24190f", 0.9)}>
          <boxGeometry args={[0.01, 0.005, 1.9 * Math.sqrt(1 - (x / 1.05) ** 2)]} />
        </mesh>
      ))}
      <mesh rotation={[Math.PI / 2, 0, 0]} material={metal(p.metal, 0.3)}>
        <torusGeometry args={[1.05, 0.06, 12, 64]} />
      </mesh>
      <mesh position={[0, 0.06, 0]} material={metal(p.metal, 0.25)}>
        <sphereGeometry args={[0.22, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      {Array.from({ length: 16 }).map((_, i) => {
        const a = (i / 16) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.82, 0.05, Math.sin(a) * 0.82]} rotation={[0, -a, 0]} material={glowMat(p.glow, 1.3)}>
            <boxGeometry args={[0.03, 0.01, 0.12]} />
          </mesh>
        );
      })}
      <mesh position={[0, 0.05, 0]} rotation={[Math.PI / 2, 0, 0]} material={glowMat(p.glow, 0.9)}>
        <torusGeometry args={[0.55, 0.012, 8, 64]} />
      </mesh>
    </group>
  );
}

/* ---------- Rage (abstract flame) ---------- */
function Rage({ p }: { p: Palette }) {
  const ref = useRef<THREE.Points>(null);
  const count = 600;
  const { geo, seeds } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 2);
    const rnd = seeded(300);
    for (let i = 0; i < count; i++) {
      seeds[i * 2] = rnd() * Math.PI * 2;
      seeds[i * 2 + 1] = rnd();
    }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return { geo: g, seeds };
  }, []);
  const mat = useMemo(() => new THREE.PointsMaterial({ color: p.glow, size: 0.05, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }), [p.glow]);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    const a = geo.attributes.position.array as Float32Array;
    for (let i = 0; i < count; i++) {
      const life = (seeds[i * 2 + 1] + t * 0.35) % 1;
      const ang = seeds[i * 2] + t * 0.6;
      const r = 0.9 * (1 - life) + 0.05;
      a[i * 3] = Math.cos(ang) * r;
      a[i * 3 + 1] = -1 + life * 2.4;
      a[i * 3 + 2] = Math.sin(ang) * r;
    }
    geo.attributes.position.needsUpdate = true;
  });
  return (
    <group>
      <points ref={ref} geometry={geo} material={mat} />
      <mesh>
        <icosahedronGeometry args={[0.22, 2]} />
        <meshStandardMaterial color={p.accent} emissive={p.glow} emissiveIntensity={3} transparent opacity={0.75} />
      </mesh>
    </group>
  );
}

function Model({ model, palette, reduced }: { model: WeaponModel; palette: Palette; reduced: boolean }) {
  const g = useRef<THREE.Group>(null);
  useFrame((s) => {
    if (!g.current || reduced) return;
    const t = s.clock.elapsedTime;
    g.current.position.y = Math.sin(t * 0.8) * 0.05;
    g.current.rotation.y = Math.sin(t * 0.3) * 0.08;
  });
  return (
    <group ref={g}>
      {model === "chainBlades" && <ChainBlades p={palette} />}
      {model === "axe" && <Axe p={palette} />}
      {model === "spear" && <Spear p={palette} />}
      {model === "greatsword" && <Greatsword p={palette} />}
      {model === "shield" && <Shield p={palette} />}
      {model === "rage" && <Rage p={palette} />}
    </group>
  );
}

export default function WeaponViewer({ model, palette, label }: { model: WeaponModel; palette: Palette; label: string }) {
  const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return (
    <div className="absolute inset-0" role="img" aria-label={label}>
      <Canvas dpr={[1, 1.75]} camera={{ position: [0, 0.3, 4.6], fov: 40 }} gl={{ antialias: true }}>
        <color attach="background" args={["#0d0b0a"]} />
        <ambientLight intensity={0.35} />
        <hemisphereLight args={["#e8d8c0", "#120e0a", 0.5]} />
        <directionalLight position={[3, 4, 5]} intensity={2.2} color="#ffe2b8" />
        <pointLight position={[-3, 1, -2]} intensity={14} color={palette.glow} distance={10} />
        <pointLight position={[2, -2, 3]} intensity={6} color="#9cc3d5" distance={10} />
        <Model model={model} palette={palette} reduced={reduced} />
        <ContactShadows position={[0, -1.9, 0]} opacity={0.55} scale={7} blur={2.4} far={4} />
        <OrbitControls
          enablePan={false}
          enableDamping
          dampingFactor={0.08}
          minDistance={3}
          maxDistance={7}
          minPolarAngle={Math.PI * 0.22}
          maxPolarAngle={Math.PI * 0.72}
          rotateSpeed={0.7}
        />
      </Canvas>
    </div>
  );
}
