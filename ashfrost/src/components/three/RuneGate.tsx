"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { stoneMaps } from "./textures";

export type Segment = "idle" | "current" | "right" | "wrong";

// Strokes on a 0..1 grid. Even segments use Greek key fragments, odd ones use rune-like staves.
const KEYS: number[][][] = [
  [[0, 0, 0, 1], [0, 1, 1, 1], [1, 1, 1, 0.3], [1, 0.3, 0.4, 0.3], [0.4, 0.3, 0.4, 0.68]],
  [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 1, 0.7], [1, 0.7, 0.4, 0.7]],
  [[0, 0, 1, 0], [0, 0, 0, 1], [0, 1, 1, 1], [0.4, 0.5, 1, 0.5], [1, 0.5, 1, 0]],
];
const STAVES: number[][][] = [
  [[0.3, 0, 0.3, 1], [0.3, 1, 0.85, 0.7], [0.3, 0.62, 0.85, 0.32]],
  [[0.5, 0, 0.5, 1], [0.5, 0.6, 0.05, 1], [0.5, 0.6, 0.95, 1]],
  [[0.2, 0, 0.2, 1], [0.8, 0, 0.8, 1], [0.2, 0.65, 0.8, 0.35]],
  [[0.5, 0, 0.5, 1], [0.15, 0.3, 0.85, 0.7]],
];

function sector(r0: number, r1: number, a0: number, a1: number, depth: number) {
  // Every point is distinct: a repeated first or last point sends the bevel off to infinity.
  const N = 14, arc = (r: number) => Array.from({ length: N + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / N; return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); });
  return new THREE.ExtrudeGeometry(new THREE.Shape([...arc(r1), ...arc(r0).reverse()]), { depth, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.07, bevelSegments: 3 });
}

function glyph(strokes: number[][], size: number) {
  return mergeGeometries(strokes.map(([x0, y0, x1, y1]) => {
    const dx = (x1 - x0) * size, dy = (y1 - y0) * size;
    const g = new THREE.BoxGeometry(Math.hypot(dx, dy) + 0.07, 0.07, 0.05);
    g.rotateZ(Math.atan2(dy, dx));
    g.translate(((x0 + x1) / 2 - 0.5) * size, ((y0 + y1) / 2 - 0.5) * size, 0);
    return g;
  }));
}

const GLOW: Record<Segment, string> = { idle: "#000000", current: "#bfe9ff", right: "#ffb347", wrong: "#8f1d12" };

/**
 * The gate is the site's centrepiece and also the quiz's progress bar:
 * each stone is one question, and lights up with the result.
 */
export default function RuneGate({ segments, radius = 3.6 }: { segments?: Segment[]; radius?: number }) {
  const n = segments?.length ?? 16;
  const { normal, rough } = stoneMaps();
  const parts = useMemo(() => {
    const step = (Math.PI * 2) / n, gap = 0.02 + 0.05 / n;
    return Array.from({ length: n }, (_, i) => {
      const a = Math.PI / 2 - (i + 0.5) * step; // clockwise from the top
      const set = i % 2 ? STAVES : KEYS;
      const mark = glyph(set[(i >> 1) % set.length], Math.min(0.62, step * radius * 0.6));
      mark.rotateZ(a - Math.PI / 2);
      mark.translate(Math.cos(a) * radius, Math.sin(a) * radius, 0.4);
      return { stone: sector(radius - 0.55, radius + 0.55, a - step / 2 + gap, a + step / 2 - gap, 0.6), mark, a, jitter: ((i * 7919) % 13) / 13 - 0.5 };
    });
  }, [n, radius]);
  useEffect(() => () => parts.forEach((p) => { p.stone.dispose(); p.mark.dispose(); }), [parts]);

  const mats = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const portal = useMemo(() => ({ uTime: { value: 0 } }), []);
  const color = useMemo(() => new THREE.Color(), []);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    portal.uTime.value = t;
    mats.current.forEach((m, i) => {
      if (!m) return;
      const s = segments?.[i];
      if (s) {
        m.emissive.lerp(color.set(s === "idle" ? "#5a4a34" : GLOW[s]), 1 - Math.exp(-dt * 5));
        const goal = s === "right" ? 3.4 : s === "wrong" ? 2.2 : s === "current" ? 2.2 + Math.sin(t * 3) * 0.9 : 0.35;
        m.emissiveIntensity += (goal - m.emissiveIntensity) * (1 - Math.exp(-dt * 5));
      } else {
        // A slow wave of light: warm on the left half, cold on the right.
        const a = parts[i]?.a ?? 0;
        m.emissive.set(Math.cos(a) < 0 ? "#ff8a3c" : "#7fd4ff");
        m.emissiveIntensity = 0.7 + 2.6 * Math.pow(Math.max(0, Math.sin(t * 0.55 + a)), 6);
      }
    });
  });

  return (
    <group>
      {parts.map((p, i) => (
        <group key={i} position={[Math.cos(p.a) * p.jitter * 0.06, Math.sin(p.a) * p.jitter * 0.06, p.jitter * 0.12]}>
          <mesh geometry={p.stone} position-z={-0.3} castShadow receiveShadow>
            <meshStandardMaterial color="#6d6a66" metalness={0.12} normalMap={normal} normalScale={[1.6, 1.6]} roughnessMap={rough} roughness={0.95} />
          </mesh>
          <mesh geometry={p.mark}>
            <meshStandardMaterial ref={(m) => { mats.current[i] = m; }} color="#1a1510" emissive="#000" emissiveIntensity={0} toneMapped={false} />
          </mesh>
        </group>
      ))}
      <mesh position-z={0.36}>
        <torusGeometry args={[radius - 0.6, 0.05, 12, 120]} />
        <meshStandardMaterial color="#b98a4a" metalness={1} roughness={0.32} />
      </mesh>
      <mesh position-z={0.36}>
        <torusGeometry args={[radius + 0.6, 0.045, 12, 140]} />
        <meshStandardMaterial color="#8a6233" metalness={1} roughness={0.38} />
      </mesh>
      <mesh position-z={-0.05}>
        <circleGeometry args={[radius - 0.55, 72]} />
        <shaderMaterial
          transparent depthWrite={false} uniforms={portal}
          vertexShader="varying vec2 vU; void main(){ vU=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }"
          fragmentShader={`
            varying vec2 vU; uniform float uTime;
            float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
            float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
            float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.05+1.7; a*=.5; } return s; }
            void main(){
              float r=length(vU); vec2 p=vU*2.4;
              float w=fbm(p+vec2(0.,-uTime*.12)); float v=fbm(p*1.6+w*2.4+vec2(uTime*.06,uTime*.04));
              float side=smoothstep(-.35,.35,vU.x+(w-.5)*.9);
              vec3 fire=mix(vec3(.10,.015,.0),vec3(1.5,.48,.10),pow(v,2.6)*2.1);
              vec3 ice=mix(vec3(.0,.03,.06),vec3(.42,.95,1.25),pow(v,2.6)*1.9);
              vec3 c=mix(fire,ice,side);
              float seam=exp(-pow((vU.x+(w-.5)*.9)*7.,2.)); c+=vec3(1.,.9,.72)*seam*pow(v,2.)*1.5;
              float edge=smoothstep(1.,.72,r); c*=.35+.65*edge;
              gl_FragColor=vec4(c,.93);
            }`}
        />
      </mesh>
    </group>
  );
}
