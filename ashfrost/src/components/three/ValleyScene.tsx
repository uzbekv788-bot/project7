"use client";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { CameraRig, Particles, Sky } from "./atmosphere";
import { rng } from "./noise";
import { Terrain, heightAt, type TerrainSpec } from "./Terrain";
import { hallGeometry, ridgeGeometry, snowPineGeometry, woodMap } from "./valley";

export type Torch = "idle" | "current" | "right" | "wrong";
const GROUND: TerrainSpec = { seed: 14, height: 7, scale: 0.07, ridge: 0.35, low: "#a9b8c6", high: "#c9d5df", cap: "#e6eef5" };
const HALL = { x: 3.2, z: -15, ry: -0.24 };
const FLAME: Record<Torch, string> = { idle: "#000000", current: "#7fb6d6", right: "#ff9a3c", wrong: "#a3220f" };

function useDisposed<T extends { dispose(): void }>(make: () => T) {
  // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/use-memo
  const x = useMemo(make, []);
  useEffect(() => () => x.dispose(), [x]);
  return x;
}

function Forest({ seed, count, near, far, fine = false }: { seed: number; count: number; near: number; far: number; fine?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useDisposed(() => snowPineGeometry(seed, fine));
  useLayoutEffect(() => {
    const r = rng(seed * 7), o = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      let x = 0, z = 0;
      // Leave the road, and the ground in front of the hall, open.
      do { const side = r() < 0.5 ? -1 : 1; z = near - r() * (near - far); x = side * (5.4 + r() * (fine ? 11 : 26) + Math.max(0, z) * 0.6); } while (Math.hypot(x - HALL.x, (z - HALL.z) * 0.7) < 8.5);
      const s = 0.7 + r() * 0.95;
      o.position.set(x, heightAt(GROUND, x, z) - 0.15, z); o.rotation.set((r() - 0.5) * 0.06, r() * 6.3, (r() - 0.5) * 0.06); o.scale.set(s, s * (1 + r() * 0.35), s); o.updateMatrix();
      ref.current!.setMatrixAt(i, o.matrix);
      ref.current!.setColorAt(i, c.setScalar(0.75 + r() * 0.4));
    }
    ref.current!.instanceMatrix.needsUpdate = true;
    ref.current!.instanceColor!.needsUpdate = true;
  }, [seed, count, near, far, fine]);
  return (
    <instancedMesh ref={ref} args={[geo, undefined, count]} castShadow receiveShadow frustumCulled={false}>
      <meshStandardMaterial vertexColors roughness={0.95} side={THREE.DoubleSide} />
    </instancedMesh>
  );
}

function Ridge({ seed, z, tall, far }: { seed: number; z: number; tall: number; far: number }) {
  const geo = useDisposed(() => ridgeGeometry(seed, 300, tall, "#8a9dae", far));
  return <mesh geometry={geo} position={[0, -3, z]}><meshBasicMaterial vertexColors fog={false} /></mesh>;
}

const FIRE_VERT = "varying vec2 vUv; void main(){ vUv=uv; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); c.xy+=position.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz)); gl_Position=projectionMatrix*c; }";
const FIRE_FRAG = `varying vec2 vUv; uniform float uTime,uSeed; uniform vec3 uColor;
  float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  void main(){
    vec2 p=vec2((vUv.x-.5)*2.,vUv.y); float t=uTime*1.7+uSeed;
    float w=n(vec2(p.x*2.6+uSeed,p.y*3.-t*1.9))*.6+n(vec2(p.x*5.,p.y*6.-t*3.1))*.4;
    p.x+=(w-.5)*p.y*1.1;
    float body=1.-smoothstep(.0,.62*(1.-p.y)*smoothstep(-.05,.22,p.y)+.02,abs(p.x));
    float a=body*smoothstep(1.,.35,p.y+w*.45);
    vec3 c=mix(uColor,vec3(1.,.86,.55),smoothstep(.45,1.,a)*step(.2,uColor.r));
    gl_FragColor=vec4(c*2.2*a,a);
  }`;

/** A flame that always faces the camera. Black means unlit. */
function Flame({ position, size, color, seed }: { position: [number, number, number]; size: number; color: string; seed: number }) {
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uSeed: { value: seed * 3.7 }, uColor: { value: new THREE.Color("#000") } }), [seed]);
  const goal = useMemo(() => new THREE.Color(color), [color]);
  useFrame((_, dt) => { uniforms.uTime.value += Math.min(dt, 0.1); uniforms.uColor.value.lerp(goal, 1 - Math.exp(-dt * 4)); });
  if (color === "#000000") return null;
  return (
    <mesh position={position} scale={[size, size * 1.7, 1]}>
      <planeGeometry args={[1, 1]} />
      <shaderMaterial transparent depthWrite={false} blending={THREE.AdditiveBlending} uniforms={uniforms} vertexShader={FIRE_VERT} fragmentShader={FIRE_FRAG} />
    </mesh>
  );
}

function FireLight({ position, power, color = "#ff8a3a" }: { position: [number, number, number]; power: number; color?: string }) {
  const ref = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => { const t = clock.elapsedTime; if (ref.current) ref.current.intensity = power * (0.85 + 0.1 * Math.sin(t * 9 + position[0]) + 0.08 * Math.sin(t * 23)); });
  return <pointLight ref={ref} position={position} color={color} intensity={power} distance={16} decay={2} />;
}

/** Firelight seen through the open door: bright at the hearth, dark at the edges, with rafters behind. */
function Doorway() {
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  useFrame((_, dt) => { uniforms.uTime.value += Math.min(dt, 0.1); });
  return (
    <mesh position={[0, 1.72, 4.7]}>
      <planeGeometry args={[1.78, 2.3]} />
      <shaderMaterial uniforms={uniforms} vertexShader="varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }"
        fragmentShader={`varying vec2 vUv; uniform float uTime;
          void main(){
            vec2 p=(vUv-vec2(.5,.2))*vec2(1.2,.8); float f=.9+.06*sin(uTime*9.)+.05*sin(uTime*21.);
            float g=exp(-dot(p,p)*7.)*f;
            float posts=smoothstep(.02,.035,abs(abs(vUv.x-.5)-.27))*smoothstep(.012,.022,abs(vUv.y-.8));
            vec3 c=mix(vec3(.045,.015,.006),vec3(1.5,.52,.13),g)+vec3(1.2,.9,.5)*exp(-dot(p,p)*46.)*f;
            gl_FragColor=vec4(c*mix(.25,1.,posts),1.);
            #include <colorspace_fragment>
          }`} />
    </mesh>
  );
}

function Hall() {
  const parts = useMemo(() => hallGeometry(), []);
  useEffect(() => () => { parts.wood.dispose(); parts.snow.dispose(); }, [parts]);
  return (
    <group position={[HALL.x, heightAt(GROUND, HALL.x, HALL.z) - 0.1, HALL.z]} rotation-y={HALL.ry} scale={1.15}>
      <mesh geometry={parts.wood} castShadow receiveShadow><meshStandardMaterial map={woodMap()} color="#6d5139" roughness={0.88} /></mesh>
      <mesh geometry={parts.snow} castShadow receiveShadow><meshStandardMaterial color="#dce7f1" roughness={0.95} /></mesh>
      <Doorway />
      <FireLight position={[0, 1.9, 6.6]} power={60} />
    </group>
  );
}

/** Slow banks of mist between the trees. */
function Mist({ small }: { small: boolean }) {
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  useFrame((_, dt) => { uniforms.uTime.value += Math.min(dt, 0.1); });
  return (small ? [-9, -26] : [-3, -9, -18, -30]).map((z, i) => (
    <mesh key={z} position={[0, 1.4 + i * 0.9, z]} renderOrder={3}>
      <planeGeometry args={[90, 9 + i * 3]} />
      <shaderMaterial transparent depthWrite={false} uniforms={uniforms} defines={{ SEED: `${i}.7` }}
        vertexShader="varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }"
        fragmentShader={`varying vec2 vUv; uniform float uTime;
          float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
          float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
          float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*n(p); p=p*2.03+5.1; a*=.5; } return s; }
          void main(){ float m=fbm(vec2(vUv.x*9.+uTime*.05+SEED*8.,vUv.y*2.2+SEED)); float a=smoothstep(.32,.8,m)*smoothstep(0.,.25,vUv.y)*smoothstep(1.,.35,vUv.y)*smoothstep(0.,.1,vUv.x)*smoothstep(1.,.9,vUv.x);
            gl_FragColor=vec4(vec3(.56,.65,.73),a*.36);
            #include <colorspace_fragment>
          }`} />
    </mesh>
  ));
}

const spot = (i: number, n: number): [number, number, number] => {
  const rows = Math.ceil(n / 2), row = Math.floor(i / 2), z = 6.5 - (row / Math.max(1, rows - 1)) * 15, x = (i % 2 ? 1 : -1) * 2.7 + (6.5 - z) * 0.05;
  return [x, heightAt(GROUND, x, z), z];
};

function Torches({ states }: { states: Torch[] }) {
  return states.map((s, i) => {
    const [x, y, z] = spot(i, states.length);
    return (
      <group key={i} position={[x, y, z]}>
        <mesh position-y={0.85} castShadow><cylinderGeometry args={[0.045, 0.07, 1.9, 7]} /><meshStandardMaterial map={woodMap()} color="#59432f" roughness={0.9} /></mesh>
        <mesh position-y={1.8}><cylinderGeometry args={[0.15, 0.08, 0.22, 8]} /><meshStandardMaterial color="#2b2a2a" roughness={0.45} metalness={0.85} /></mesh>
        <Flame position={[0, 2.3, 0]} size={0.7} color={FLAME[s]} seed={i} />
      </group>
    );
  });
}

/** Snowbound valley with a timber hall. In a quiz every answer lights a torch along the road. */
export default function ValleyScene({ torches, mood = 0, quiet = false }: { torches?: Torch[]; mood?: -1 | 0 | 1; quiet?: boolean }) {
  const portrait = useThree((s) => s.size.width < s.size.height);
  const small = useThree((s) => s.size.width < 768);
  const states = useMemo<Torch[]>(() => torches ?? Array.from({ length: 6 }, () => "right" as const), [torches]);
  const flash = useRef<THREE.PointLight>(null);
  useFrame(({ clock, camera }, dt) => {
    // A slow drift, so the shot never quite stands still.
    const t = clock.elapsedTime;
    camera.position.x += Math.sin(t * 0.13) * 0.0045;
    camera.position.y += Math.sin(t * 0.21) * 0.0016;
    if (!flash.current) return;
    if (mood) flash.current.color.set(mood > 0 ? "#ffb45c" : "#ff2a12");
    flash.current.intensity += ((mood ? 120 : 0) - flash.current.intensity) * (1 - Math.exp(-dt * 4));
  });
  const sun = useMemo(() => ({ color: "#ffd2a0", dir: [-0.62, 0.2, -1] as [number, number, number], size: 0.035 }), []);
  return (
    <>
      <CameraRig base={quiet ? [0, 2.3, 13] : [portrait ? 0 : -0.8, 2, 13]} target={quiet ? [0.3, 3.2, -8] : [portrait ? 1.6 : -1.2, 3.6, -10]} drift={0.7} scroll={!quiet} />
      <Sky top="#2c4358" horizon="#b4bec6" sun={sun} />
      <fogExp2 attach="fog" args={["#6d8193", 0.022]} />
      <hemisphereLight args={["#a9c0d6", "#4c5a67", 0.75]} />
      <directionalLight position={[-13, 9, -9]} intensity={3.1} color="#ffd4a6" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-22} shadow-camera-right={22} shadow-camera-top={22} shadow-camera-bottom={-14} shadow-camera-far={60} shadow-bias={-0.0005} />
      <directionalLight position={[9, 8, 12]} intensity={0.5} color="#a9c6e2" />
      <pointLight ref={flash} position={[0, 3.2, 5]} intensity={0} distance={22} />
      <Environment resolution={32} frames={1}>
        <Lightformer intensity={0.8} color="#a8c0d4" position={[0, 5, 0]} scale={[12, 12, 1]} rotation-x={Math.PI / 2} />
        <Lightformer intensity={0.9} color="#ffcb98" position={[-6, 2, -5]} scale={[6, 3, 1]} />
      </Environment>
      <Ridge seed={5} z={-108} tall={78} far={0.3} />
      <Ridge seed={12} z={-78} tall={38} far={0.04} />
      <Terrain spec={GROUND} detail={small ? 90 : 150} />
      <Hall />
      <Forest seed={3} count={small ? 16 : 34} near={5} far={-14} fine={!small} />
      <Forest seed={8} count={small ? 60 : 150} near={-10} far={-36} />
      <Torches states={states} />
      {!torches && <FireLight position={[0, 2.6, 5]} power={22} />}
      <Mist small={small} />
      <Particles kind="snow" count={small ? 320 : 850} area={[26, 12, 24]} offset={[0, -0.5, 0]} />
      <Particles kind="ember" count={small ? 40 : 90} area={[8, 6, 14]} offset={[1, 0.5, -2]} />
    </>
  );
}
