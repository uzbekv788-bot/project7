"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { seeded } from "./random";

/**
 * Original 3D composition for the home page: a ruined Greek temple nave at
 * night, two braziers, drifting embers and low fog, with a gate of light at
 * the far end. The camera is static; it only leans slightly toward the
 * pointer (parallax). No game assets are used.
 */

const STONE = "#857a6a";
const STONE_DARK = "#4c443a";

function Column({ x, z, h = 7.2, broken = 0, tilt = 0 }: { x: number; z: number; h?: number; broken?: number; tilt?: number }) {
  const shaft = h * (1 - broken);
  return (
    <group position={[x, 0, z]} rotation={[0, 0, tilt]}>
      <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.5, 0.36, 1.5]} />
        <meshStandardMaterial color={STONE_DARK} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.36 + shaft / 2, 0]}>
        <cylinderGeometry args={[0.5, 0.56, shaft, 18, 1]} />
        <meshStandardMaterial color={STONE} roughness={0.85} flatShading />
      </mesh>
      {!broken && (
        <>
          <mesh position={[0, 0.36 + shaft + 0.12, 0]}>
            <cylinderGeometry args={[0.72, 0.5, 0.26, 18]} />
            <meshStandardMaterial color={STONE} roughness={0.85} flatShading />
          </mesh>
          <mesh position={[0, 0.36 + shaft + 0.38, 0]}>
            <boxGeometry args={[1.6, 0.28, 1.6]} />
            <meshStandardMaterial color={STONE_DARK} roughness={0.9} />
          </mesh>
        </>
      )}
    </group>
  );
}

function Temple() {
  const cols = useMemo(() => {
    const out: { x: number; z: number; broken: number; tilt: number }[] = [];
    const rows = [-2, -6.5, -11, -15.5, -20];
    rows.forEach((z, i) => {
      out.push({ x: -5.2, z, broken: i === 2 ? 0.55 : 0, tilt: 0 });
      out.push({ x: 5.2, z, broken: i === 1 ? 0.7 : i === 3 ? 0.35 : 0, tilt: 0 });
    });
    return out;
  }, []);
  return (
    <group>
      {cols.map((c, i) => (
        <Column key={i} {...c} />
      ))}
      {/* Fallen drum */}
      <mesh position={[3.6, 0.5, -5]} rotation={[0.1, 0.8, Math.PI / 2]}>
        <cylinderGeometry args={[0.5, 0.5, 2.2, 18]} />
        <meshStandardMaterial color={STONE_DARK} roughness={0.9} flatShading />
      </mesh>
      {/* Architrave fragments over the far rows */}
      <mesh position={[-5.2, 8.35, -17.75]}>
        <boxGeometry args={[1.7, 0.7, 6.2]} />
        <meshStandardMaterial color={STONE_DARK} roughness={0.9} />
      </mesh>
      {/* Steps toward the gate */}
      {Array.from({ length: 7 }).map((_, i) => (
        <mesh key={i} position={[0, 0.2 + i * 0.4, -23 - i * 0.9]}>
          <boxGeometry args={[12 - i * 0.6, 0.4, 1]} />
          <meshStandardMaterial color={i % 2 ? STONE_DARK : "#5a5145"} roughness={0.9} />
        </mesh>
      ))}
      {/* Gate */}
      <group position={[0, 3, -30]}>
        <mesh position={[-2.6, 3.2, 0]}>
          <boxGeometry args={[1.2, 9, 1.2]} />
          <meshStandardMaterial color={STONE_DARK} roughness={0.9} />
        </mesh>
        <mesh position={[2.6, 3.2, 0]}>
          <boxGeometry args={[1.2, 9, 1.2]} />
          <meshStandardMaterial color={STONE_DARK} roughness={0.9} />
        </mesh>
        <mesh position={[0, 8.1, 0]}>
          <boxGeometry args={[7.4, 1.1, 1.4]} />
          <meshStandardMaterial color={STONE_DARK} roughness={0.9} />
        </mesh>
        <GateLight />
      </group>
    </group>
  );
}

/** A soft vertical gradient of light inside the gate (unaffected by fog). */
function GateLight() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 } },
        vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
        fragmentShader: `
          varying vec2 vUv; uniform float uTime;
          void main(){
            float x = abs(vUv.x - 0.5) * 2.0;
            float core = smoothstep(1.0, 0.0, x);
            float v = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y));
            float pulse = 0.9 + 0.1 * sin(uTime * 0.6);
            vec3 col = mix(vec3(1.0, 0.55, 0.22), vec3(1.0, 0.92, 0.75), core * core);
            gl_FragColor = vec4(col, core * v * 0.85 * pulse);
          }`,
      }),
    [],
  );
  useFrame((_, dt) => {
    mat.uniforms.uTime.value += dt;
  });
  return (
    <mesh position={[0, 3.2, -0.2]} material={mat}>
      <planeGeometry args={[4.2, 9]} />
    </mesh>
  );
}

/** Particle fire for a brazier: additive points rising and shrinking. */
function Fire({ position, count = 90, seed = 7 }: { position: [number, number, number]; count?: number; seed?: number }) {
  const ref = useRef<THREE.Points>(null);
  const light = useRef<THREE.PointLight>(null);
  const { geo, seeds } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const life = new Float32Array(count);
    const seeds = new Float32Array(count * 3);
    const rnd = seeded(seed);
    for (let i = 0; i < count; i++) {
      seeds[i * 3] = rnd() * Math.PI * 2;
      seeds[i * 3 + 1] = 0.6 + rnd() * 0.8;
      seeds[i * 3 + 2] = rnd();
      life[i] = rnd();
    }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aLife", new THREE.BufferAttribute(life, 1));
    return { geo: g, seeds };
  }, [count, seed]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uScale: { value: 1 } },
        vertexShader: `
          attribute float aLife; varying float vLife; uniform float uScale;
          void main(){
            vLife = aLife;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = (1.0 - aLife) * 160.0 * uScale / -mv.z;
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          varying float vLife;
          void main(){
            float d = length(gl_PointCoord - 0.5);
            float a = smoothstep(0.5, 0.0, d);
            vec3 hot = vec3(1.0, 0.86, 0.55);
            vec3 mid = vec3(1.0, 0.45, 0.12);
            vec3 cool = vec3(0.55, 0.08, 0.04);
            vec3 c = mix(hot, mid, smoothstep(0.0, 0.45, vLife));
            c = mix(c, cool, smoothstep(0.45, 1.0, vLife));
            gl_FragColor = vec4(c, a * (1.0 - vLife) * 0.9);
          }`,
      }),
    [],
  );
  useFrame((state, dt) => {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const life = geo.attributes.aLife as THREE.BufferAttribute;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      let l = life.array[i] + dt * seeds[i * 3 + 1] * 0.9;
      if (l > 1) l -= 1;
      (life.array as Float32Array)[i] = l;
      const a = seeds[i * 3] + t * 0.8;
      const r = 0.32 * (1 - l) * (0.4 + seeds[i * 3 + 2]);
      pos.setXYZ(i, Math.cos(a) * r + Math.sin(t * 2 + i) * 0.04 * l, l * 1.6, Math.sin(a) * r);
    }
    pos.needsUpdate = true;
    life.needsUpdate = true;
    if (light.current) light.current.intensity = 26 + Math.sin(t * 9.1) * 3 + Math.sin(t * 13.7 + 1) * 2.5 + Math.random() * 2;
  });
  return (
    <group position={position}>
      <points ref={ref} geometry={geo} material={mat} position={[0, 0.1, 0]} />
      <pointLight ref={light} color="#ff8a3c" intensity={26} distance={16} decay={1.6} position={[0, 0.8, 0]} />
    </group>
  );
}

function Brazier({ position }: { position: [number, number, number] }) {
  const bowl = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, 0),
      new THREE.Vector2(0.25, 0.02),
      new THREE.Vector2(0.62, 0.22),
      new THREE.Vector2(0.78, 0.5),
      new THREE.Vector2(0.7, 0.52),
    ];
    return new THREE.LatheGeometry(pts, 24);
  }, []);
  return (
    <group position={position}>
      <mesh position={[0, 0.65, 0]}>
        <cylinderGeometry args={[0.12, 0.3, 1.3, 12]} />
        <meshStandardMaterial color="#4a3a28" metalness={0.7} roughness={0.45} />
      </mesh>
      <mesh position={[0, 1.3, 0]} geometry={bowl}>
        <meshStandardMaterial color="#7a5530" metalness={0.8} roughness={0.35} side={THREE.DoubleSide} />
      </mesh>
      <Fire position={[0, 1.55, 0]} seed={position[0] < 0 ? 11 : 29} />
    </group>
  );
}

/** Embers drifting up through the whole nave. */
function Embers({ count }: { count: number }) {
  const { geo, speed } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const speed = new Float32Array(count);
    const rnd = seeded(1871);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rnd() - 0.5) * 18;
      pos[i * 3 + 1] = rnd() * 10;
      pos[i * 3 + 2] = 4 - rnd() * 26;
      speed[i] = 0.25 + rnd() * 0.6;
    }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return { geo: g, speed };
  }, [count]);
  const mat = useMemo(
    () =>
      new THREE.PointsMaterial({
        color: "#ffae5c",
        size: 0.06,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );
  useFrame((state, dt) => {
    const p = geo.attributes.position as THREE.BufferAttribute;
    const t = state.clock.elapsedTime;
    const a = p.array as Float32Array;
    for (let i = 0; i < count; i++) {
      a[i * 3 + 1] += speed[i] * dt;
      a[i * 3] += Math.sin(t * 0.7 + i) * 0.004;
      if (a[i * 3 + 1] > 10) a[i * 3 + 1] = 0;
    }
    p.needsUpdate = true;
  });
  return <points geometry={geo} material={mat} />;
}

/** Large, slow smoke sheets made from a procedural canvas texture. */
function Smoke() {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    const rnd = seeded(404);
    for (let i = 0; i < 40; i++) {
      const x = 40 + rnd() * 176;
      const y = 60 + rnd() * 136;
      const r = 30 + rnd() * 70;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, "rgba(255,255,255,0.12)");
      grd.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grd;
      g.fillRect(0, 0, 256, 256);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  const sheets = useRef<THREE.Group>(null);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    sheets.current?.children.forEach((m, i) => {
      m.position.x = Math.sin(t * 0.05 + i * 1.7) * 3;
    });
  });
  return (
    <group ref={sheets}>
      {[
        [0, 1.2, -4, 0.35],
        [0, 1.6, -10, 0.3],
        [0, 2.4, -16, 0.35],
        [0, 1.0, 1, 0.18],
      ].map(([x, y, z, o], i) => (
        <mesh key={i} position={[x, y, z]}>
          <planeGeometry args={[26, 6]} />
          <meshBasicMaterial map={tex} color="#b9a48a" transparent opacity={o} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function Rig({ reduced }: { reduced: boolean }) {
  const { camera, pointer } = useThree();
  const target = useMemo(() => new THREE.Vector3(0, 3.2, -22), []);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const px = reduced ? 0 : pointer.x * 0.7;
    const py = reduced ? 0 : pointer.y * 0.35;
    camera.position.x += (px - camera.position.x) * 0.03;
    camera.position.y += (2.3 + py + Math.sin(t * 0.25) * 0.05 - camera.position.y) * 0.03;
    camera.lookAt(target);
  });
  return null;
}

function Scene({ lowPower, reduced }: { lowPower: boolean; reduced: boolean }) {
  return (
    <>
      <color attach="background" args={["#0b0807"]} />
      <fogExp2 attach="fog" args={["#120c09", 0.045]} />
      <ambientLight intensity={0.22} color="#a58a6c" />
      <hemisphereLight args={["#3a2a20", "#050404", 0.6]} />
      <directionalLight position={[0, 6, -30]} intensity={1.6} color="#ffb56b" />
      <pointLight position={[0, 5, -28]} intensity={60} distance={30} color="#ffc27a" decay={1.5} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -10]} receiveShadow>
        <planeGeometry args={[80, 80]} />
        <meshStandardMaterial color="#120f0c" roughness={0.42} metalness={0.25} />
      </mesh>
      <Temple />
      <Brazier position={[-3.4, 0, -1.2]} />
      <Brazier position={[3.4, 0, -1.2]} />
      <Embers count={lowPower ? 140 : 320} />
      {!lowPower && <Smoke />}
      <Rig reduced={reduced} />
    </>
  );
}

export default function HeroScene({ onReady, paused = false }: { onReady?: () => void; paused?: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  const lowPower = typeof window !== "undefined" && (window.innerWidth < 768 || (navigator.hardwareConcurrency ?? 8) <= 4);
  const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={wrap} className="absolute inset-0" aria-hidden>
      <Canvas
        dpr={[1, lowPower ? 1.25 : 1.75]}
        camera={{ position: [0, 2.3, 9], fov: 46, near: 0.1, far: 120 }}
        gl={{ antialias: !lowPower, powerPreference: "high-performance" }}
        frameloop={paused || !inView ? "never" : "always"}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.05;
          requestAnimationFrame(() => onReady?.());
        }}
      >
        <Scene lowPower={lowPower} reduced={reduced} />
      </Canvas>
    </div>
  );
}
