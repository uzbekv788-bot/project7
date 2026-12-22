"use client";
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { fbm } from "./noise";
import { stoneMaps } from "./textures";

export interface TerrainSpec { seed: number; height: number; scale: number; ridge: number; low: string; high: string; cap?: string; cracks?: string }

/** Flat where the visitor stands, rising into mountains with distance. */
export function heightAt(t: TerrainSpec, x: number, z: number) {
  // Behind the visitor the ground stays low, or a ridge can cut across a camera that sits further back.
  const d = Math.hypot(x * 0.75, z > -2 ? (z + 2) * 0.25 : z + 2);
  const rise = THREE.MathUtils.smoothstep(d, 7, 34);
  const n = fbm(x * t.scale + 50, z * t.scale + 50, t.seed, 6, t.ridge);
  return n * t.height * (0.1 + rise * 1.9) - t.height * 0.1 - 0.3 * (1 - rise);
}

export function Terrain({ spec, size = 90, detail = 150 }: { spec: TerrainSpec; size?: number; detail?: number }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(size, size, detail, detail).rotateX(-Math.PI / 2);
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    const low = new THREE.Color(spec.low), high = new THREE.Color(spec.high), cap = new THREE.Color(spec.cap ?? spec.high), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) p.setY(i, heightAt(spec, p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const nrm = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), t = THREE.MathUtils.clamp(y / spec.height, 0, 1), flatness = nrm.getY(i);
      c.copy(low).lerp(high, THREE.MathUtils.smoothstep(t, 0, 0.8));
      if (spec.cap) c.lerp(cap, THREE.MathUtils.smoothstep(flatness, 0.62, 0.9) * THREE.MathUtils.smoothstep(t, 0.05, 0.55));
      c.multiplyScalar(0.75 + 0.5 * fbm(p.getX(i) * 0.9 + 40, p.getZ(i) * 0.9 + 40, 3, 3));
      c.toArray(col, i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 26, uv.getY(i) * 26);
    return g;
  }, [spec, size, detail]);
  useEffect(() => () => geo.dispose(), [geo]);
  const { normal } = stoneMaps();

  const shared = useMemo(() => ({ uTime: { value: 0 }, uCrack: { value: new THREE.Color(spec.cracks ?? "#000") } }), [spec.cracks]);
  useFrame(({ clock }) => { shared.uTime.value = clock.elapsedTime; });
  const cracked = Boolean(spec.cracks);
  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial
        key={spec.cracks ?? "plain"} vertexColors roughness={0.96} metalness={0.02} normalMap={normal} normalScale={[1.3, 1.3]}
        customProgramCacheKey={() => (cracked ? "terrain-cracks" : "terrain")}
        onBeforeCompile={(s) => {
          if (!cracked) return;
          Object.assign(s.uniforms, shared);
          s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvWp = position;");
          s.fragmentShader = s.fragmentShader
            .replace("#include <common>", `#include <common>
              varying vec3 vWp; uniform float uTime; uniform vec3 uCrack;
              vec2 h2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
              float cell(vec2 p){ vec2 i=floor(p),f=fract(p); float a=8.,b=8.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); float d=length(g+h2(i+g)-f); if(d<a){b=a;a=d;} else if(d<b) b=d; } return b-a; }`)
            .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
              float ck = smoothstep(.09,.0,cell(vWp.xz*.42+sin(vWp.zx*1.7)*.12));
              totalEmissiveRadiance += uCrack*ck*(1.5+.7*sin(uTime*1.4+vWp.x))*smoothstep(3.5,.0,vWp.y);`);
        }}
      />
    </mesh>
  );
}

export function Water({ color, level = -0.35 }: { color: string; level?: number }) {
  const { normal } = stoneMaps();
  const map = useMemo(() => { const t = normal.clone(); t.repeat.set(14, 14); t.needsUpdate = true; return t; }, [normal]);
  useEffect(() => () => map.dispose(), [map]);
  useFrame((_, dt) => { map.offset.x += dt * 0.012; map.offset.y += dt * 0.02; });
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={level}>
      <planeGeometry args={[90, 90]} />
      <meshStandardMaterial color={color} roughness={0.16} metalness={0.75} normalMap={map} normalScale={[0.35, 0.35]} transparent opacity={0.92} />
    </mesh>
  );
}
