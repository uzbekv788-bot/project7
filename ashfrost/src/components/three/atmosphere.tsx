"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { rng } from "./noise";

export function Sky({ top, horizon, split, sun }: { top: string; horizon: string; split?: string; sun?: { color: string; dir: [number, number, number]; size?: number } }) {
  const uniforms = useMemo(() => ({
    uTop: { value: new THREE.Color(top) }, uHor: { value: new THREE.Color(horizon) }, uHor2: { value: new THREE.Color(split ?? horizon) }, uTime: { value: 0 },
    uSun: { value: new THREE.Color(sun?.color ?? "#000") }, uDir: { value: new THREE.Vector3(...(sun?.dir ?? [0, -1, 0])).normalize() }, uSize: { value: sun?.size ?? 0.03 },
  }), [top, horizon, split, sun]);
  useFrame((_, dt) => { uniforms.uTime.value += dt; });
  return (
    <mesh scale={150} renderOrder={-1}>
      <sphereGeometry args={[1, 48, 32]} />
      <shaderMaterial
        key={`${top}${horizon}${split}`} side={THREE.BackSide} depthWrite={false} uniforms={uniforms}
        vertexShader="varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }"
        fragmentShader={`
          varying vec3 vP; uniform vec3 uTop,uHor,uHor2,uSun,uDir; uniform float uTime,uSize;
          float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
          float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
          float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.1+3.7; a*=.5; } return s; }
          void main(){
            float y = clamp(vP.y,0.,1.);
            vec3 hor = mix(uHor,uHor2,smoothstep(-.35,.35,vP.x));
            vec3 c = mix(hor*.62, uTop, pow(y,.42));
            vec2 p = vP.xz/(y+.18);
            float cl = smoothstep(.42,.85,fbm(p*1.3+uTime*.012));
            c = mix(c, hor*.55, cl*.5*(1.-y)*step(0.,vP.y));
            float st = step(.9975,h(floor(vP.xy*260.)+floor(vP.z*260.)))*smoothstep(.25,.6,y)*(1.-cl);
            c += st*.5;
            float sd = distance(normalize(vP),uDir);
            c += uSun*(smoothstep(uSize*1.12,uSize*.9,sd)*2.2*(1.-cl*.6) + exp(-sd*7.)*.75 + exp(-sd*2.2)*.28);
            gl_FragColor = vec4(c,1.);
            #include <colorspace_fragment>
          }`}
      />
    </mesh>
  );
}

const KIND = {
  ember: { color: "#ff7a2e", size: 0.09, rise: 0.75, sway: 0.5, glow: 2.6 },
  snow: { color: "#e8f6ff", size: 0.075, rise: -0.65, sway: 0.35, glow: 0.9 },
  mote: { color: "#ffe6b0", size: 0.05, rise: 0.1, sway: 0.25, glow: 1.5 },
  ash: { color: "#a79a8c", size: 0.07, rise: -0.25, sway: 0.7, glow: 0.7 },
};

/** Drifting particles, moved entirely on the GPU. */
export function Particles({ kind, count = 500, area = [26, 12, 22], offset = [0, 0, 0] }: { kind: keyof typeof KIND; count?: number; area?: [number, number, number]; offset?: [number, number, number] }) {
  const k = KIND[kind];
  const [ax, ay, az] = area;
  const geo = useMemo(() => {
    const r = rng(count + kind.length * 99);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: count * 3 }, (_, i) => (i % 3 === 1 ? r() : r() - 0.5) * [ax, ay, az][i % 3]), 3));
    g.setAttribute("seed", new THREE.Float32BufferAttribute(Array.from({ length: count }, () => r()), 1));
    return g;
  }, [count, kind, ax, ay, az]);
  useEffect(() => () => geo.dispose(), [geo]);
  const uniforms = useMemo(() => ({
    uTime: { value: 0 }, uColor: { value: new THREE.Color(k.color).multiplyScalar(k.glow) }, uSize: { value: k.size }, uRise: { value: k.rise }, uSway: { value: k.sway }, uH: { value: ay },
  }), [k, ay]);
  useFrame((_, dt) => { uniforms.uTime.value += Math.min(dt, 0.1); });
  return (
    <points geometry={geo} position={offset} frustumCulled={false}>
      <shaderMaterial
        key={kind} transparent depthWrite={false} blending={kind === "ash" ? THREE.NormalBlending : THREE.AdditiveBlending} uniforms={uniforms}
        vertexShader={`
          attribute float seed; uniform float uTime,uSize,uRise,uSway,uH; varying float vA;
          void main(){
            vec3 p = position; float t = uTime*(.5+seed);
            p.y = mod(p.y + t*uRise, uH);
            p.x += sin(t*1.3+seed*40.)*uSway; p.z += cos(t*.9+seed*70.)*uSway;
            vA = smoothstep(0.,.15,p.y/uH)*(1.-smoothstep(.7,1.,p.y/uH))*(.55+.45*sin(t*4.+seed*90.));
            vec4 mv = modelViewMatrix*vec4(p,1.);
            gl_PointSize = min(uSize*(.5+seed)*900./-mv.z, 26.);
            gl_Position = projectionMatrix*mv;
          }`}
        fragmentShader="uniform vec3 uColor; varying float vA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(uColor, smoothstep(.5,.05,d)*vA); }"
      />
    </points>
  );
}

/** Camera drifts with the pointer; `dolly` moves it further in or out. */
export function CameraRig({ base, target, drift = 0.8, scroll = false }: { base: [number, number, number]; target: [number, number, number]; drift?: number; scroll?: boolean }) {
  const look = useRef(new THREE.Vector3(...target));
  const pointer = useRef({ x: 0, y: 0 });
  useEffect(() => {
    // Listen on the window: page content sits above the canvas.
    const f = (e: PointerEvent) => { pointer.current = { x: (e.clientX / innerWidth) * 2 - 1, y: (e.clientY / innerHeight) * 2 - 1 }; };
    addEventListener("pointermove", f, { passive: true });
    return () => removeEventListener("pointermove", f);
  }, []);
  useFrame(({ camera, size }, dt) => {
    const e = 1 - Math.exp(-dt * 2.2);
    const back = size.width < size.height ? 1.35 : 1;
    const s = scroll ? Math.min(1, scrollY / innerHeight) : 0;
    camera.position.x += (base[0] + pointer.current.x * drift - camera.position.x) * e;
    camera.position.y += (base[1] - pointer.current.y * drift * 0.4 + s * 0.6 - camera.position.y) * e;
    camera.position.z += (base[2] * back - s * 7 - camera.position.z) * e;
    look.current.lerp(new THREE.Vector3(...target), e);
    camera.lookAt(look.current);
  });
  return null;
}
