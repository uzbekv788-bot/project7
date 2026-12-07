"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Component, type ReactNode, Suspense, use, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { type GLTF, GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { loadBinary } from "@/lib/asset";

// @react-three/fiber still creates a THREE.Clock for its frame loop, which three
// r183+ reports as deprecated on every mount. Drop only that notice; every other
// three.js message reaches the console unchanged.
if (!THREE.getConsoleFunction()) {
  THREE.setConsoleFunction((type: "log" | "warn" | "error", message: string, ...params: unknown[]) => {
    if (type === "warn" && message.startsWith("THREE.Clock:")) return;
    console[type](message, ...params);
  });
}

/**
 * The supplied "Blades of Chaos" model (GLB), shown as two pairs: four copies of
 * the same mesh and material arranged as a symmetrical crossed X. Each diagonal
 * of the X is one pair, pommels meeting at the centre and blades pointing out;
 * the two pairs sit a little apart in depth so no blade passes through another.
 * The model's geometry, textures and material are used exactly as supplied.
 */

export const BLADES_URL = "models/blades-of-chaos.glb";

/** Pommel-to-tip length of the blade in the model's own units (from its bounds). */
const POMMEL_X = -2.1547;
/** Gap between each pommel and the centre of the X. */
const HUB = 0.06;
/** Depth offset of each pair: the blade is ±0.106 thick, so 0.15 leaves a clear gap. */
const PAIR_Z = 0.15;
/** Whole composition scale, so the X fits the frame. */
const SCALE = 0.385;

type Arm = { angle: number; flip: boolean; z: number };

// Angles from the +x axis. "/" pair: up-right and down-left; "\" pair: up-left and down-right.
// Flipping a blade about its long axis mirrors its curve, so the X is symmetrical left/right and top/bottom.
const ARMS: Arm[] = [
  { angle: Math.PI / 4, flip: false, z: PAIR_Z },
  { angle: (5 * Math.PI) / 4, flip: false, z: PAIR_Z },
  { angle: (3 * Math.PI) / 4, flip: true, z: -PAIR_Z },
  { angle: (7 * Math.PI) / 4, flip: true, z: -PAIR_Z },
];

/* The model is read once per visit and shared by every viewer; progress is exposed for the loading bar. */
let modelPromise: Promise<GLTF> | null = null;
let progress = 0;
const progressListeners = new Set<() => void>();
function setProgress(p: number) {
  progress = p;
  for (const l of progressListeners) l();
}
function loadModel(): Promise<GLTF> {
  if (!modelPromise) {
    setProgress(0);
    modelPromise = loadBinary(BLADES_URL, setProgress).then((buf) => new GLTFLoader().parseAsync(buf, ""));
    modelPromise.catch(() => {
      modelPromise = null; // let a later visit retry
    });
  }
  return modelPromise;
}

/** Start reading the model in the background (e.g. from the home page) so the museum opens with it ready. */
export function preloadBlades() {
  loadModel().catch(() => {});
}

function useBladeMesh() {
  const gltf = use(loadModel());
  const gl = useThree((s) => s.gl);
  return useMemo(() => {
    let found: THREE.Mesh | null = null;
    gltf.scene.traverse((o) => {
      if (!found && (o as THREE.Mesh).isMesh) found = o as THREE.Mesh;
    });
    const mesh = found as THREE.Mesh | null;
    if (!mesh) throw new Error("No mesh in the model");
    const maxAniso = gl.capabilities.getMaxAnisotropy();
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      const std = m as THREE.MeshStandardMaterial;
      for (const t of [std.map, std.normalMap, std.roughnessMap, std.metalnessMap]) if (t) t.anisotropy = maxAniso;
    }
    return { geometry: mesh.geometry, material: mesh.material };
  }, [gltf, gl]);
}

function Blades({ still }: { still: boolean }) {
  const { geometry, material } = useBladeMesh();
  const group = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!group.current || still) return;
    const t = clock.getElapsedTime();
    group.current.rotation.y = Math.sin(t * 0.35) * 0.07;
    group.current.position.y = Math.sin(t * 0.6) * 0.02;
  });
  return (
    <group ref={group} scale={SCALE}>
      {ARMS.map((a, i) => (
        <group key={i} rotation={[0, 0, a.angle]} position={[0, 0, a.z]}>
          <mesh
            geometry={geometry}
            material={material}
            position={[-POMMEL_X + HUB, 0, 0]}
            rotation={[a.flip ? Math.PI : 0, 0, 0]}
            castShadow
            receiveShadow
          />
        </group>
      ))}
    </group>
  );
}

/** A soft, warm pool of light on a dark stone wall behind the blades, to catch their shadows. */
function Backdrop() {
  return (
    <mesh position={[0, 0, -0.75]} receiveShadow>
      <planeGeometry args={[30, 30]} />
      <meshStandardMaterial color="#1b1512" roughness={0.96} metalness={0} />
    </mesh>
  );
}

function Embers({ still }: { still: boolean }) {
  const count = 70;
  const points = useRef<THREE.Points>(null);
  const { geometry, material, speed } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const speed = new Float32Array(count);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rnd() - 0.5) * 5;
      pos[i * 3 + 1] = (rnd() - 0.5) * 4;
      pos[i * 3 + 2] = -0.4 + rnd() * 1.6;
      speed[i] = 0.08 + rnd() * 0.22;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, "rgba(255,236,200,1)");
    g.addColorStop(0.35, "rgba(255,140,60,.75)");
    g.addColorStop(1, "rgba(255,90,20,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
    const material = new THREE.PointsMaterial({
      size: 0.05,
      map: new THREE.CanvasTexture(c),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: "#ffb070",
    });
    return { geometry, material, speed };
  }, []);
  useEffect(() => () => {
    geometry.dispose();
    material.map?.dispose();
    material.dispose();
  }, [geometry, material]);
  useFrame((_, dt) => {
    if (still || !points.current) return;
    const p = geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < count; i++) {
      let y = p.getY(i) + speed[i] * Math.min(dt, 0.05);
      let x = p.getX(i) + Math.sin(y * 3 + i) * 0.002;
      if (y > 2.1) {
        y = -2.1;
        x = (Math.sin(i * 12.9898) * 0.5) * 5;
      }
      p.setXY(i, x, y);
    }
    p.needsUpdate = true;
  });
  return <points ref={points} geometry={geometry} material={material} />;
}

/** Image-based lighting from three's built-in room environment (no network request). */
function Environment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const tex = pmrem.fromScene(room, 0.04).texture;
    scene.environment = tex;
    scene.environmentIntensity = 0.32;
    return () => {
      scene.environment = null;
      tex.dispose();
      pmrem.dispose();
      room.dispose?.();
    };
  }, [gl, scene]);
  return null;
}

function Lights() {
  const key = useRef<THREE.SpotLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => {
    if (key.current) key.current.target = target;
  }, [target]);
  return (
    <>
      <primitive object={target} position={[0, 0, 0]} />
      <hemisphereLight args={["#56606b", "#1a0e08", 0.35]} />
      {/* Warm key from the upper left: the light pool and the shadows on the wall. */}
      <spotLight
        ref={key}
        position={[-2.6, 3.4, 4.6]}
        angle={0.52}
        penumbra={0.85}
        intensity={3.4}
        decay={0}
        color="#ffe1b8"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0004}
        shadow-normalBias={0.015}
        shadow-radius={6}
      />
      {/* Fire rim from behind, for the edges. */}
      <directionalLight position={[3.2, 2.2, -3]} intensity={2.4} color="#ff7a2e" />
      <directionalLight position={[-3.5, -2.2, -2.5]} intensity={1.4} color="#ff5a1a" />
      {/* Cool fill from the right. */}
      <directionalLight position={[4, -0.6, 3.5]} intensity={0.45} color="#9cc3d5" />
      {/* Ember glow at the heart of the X. */}
      <pointLight position={[0, -0.1, 0.9]} intensity={2.2} distance={3.2} decay={1.6} color="#ff6a1f" />
    </>
  );
}

function Ready({ onReady }: { onReady?: () => void }) {
  useEffect(() => {
    onReady?.();
  }, [onReady]);
  return null;
}

class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function BladesLoading({ label }: { label: string }) {
  const p = useSyncExternalStore(
    (cb) => {
      progressListeners.add(cb);
      return () => {
        progressListeners.delete(cb);
      };
    },
    () => progress,
    () => 0,
  );
  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center">
      <div className="text-center">
        <p className="font-sans text-[0.66rem] uppercase tracking-[0.3em] text-ash">{label}</p>
        <div className="mx-auto mt-3 h-px w-40 overflow-hidden bg-gold/15">
          <div className="h-full bg-gradient-to-r from-crimson via-ember to-gold-bright transition-[width] duration-300" style={{ width: `${Math.max(6, p * 100)}%` }} />
        </div>
      </div>
    </div>
  );
}

export default function BladesViewer({
  label,
  still = false,
  onReady,
  failed,
}: {
  label: string;
  still?: boolean;
  onReady?: () => void;
  failed: ReactNode;
}) {
  return (
    <Boundary fallback={failed}>
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ position: [0, 0.15, 5.6], fov: 34, near: 0.1, far: 50 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        aria-label={label}
        role="img"
        className="!absolute inset-0"
      >
        <color attach="background" args={["#0d0b0a"]} />
        <fog attach="fog" args={["#0d0b0a", 6.5, 11]} />
        <Environment />
        <Lights />
        <Suspense fallback={null}>
          <Blades still={still} />
          <Ready onReady={onReady} />
        </Suspense>
        <Backdrop />
        <Embers still={still} />
        <OrbitControls
          enablePan={false}
          enableDamping
          dampingFactor={0.08}
          minDistance={3.4}
          maxDistance={8}
          minAzimuthAngle={-0.75}
          maxAzimuthAngle={0.75}
          minPolarAngle={1.05}
          maxPolarAngle={2.05}
          rotateSpeed={0.6}
        />
      </Canvas>
    </Boundary>
  );
}
