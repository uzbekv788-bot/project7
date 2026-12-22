"use client";
import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { CameraRig, Particles, Sky } from "./atmosphere";
import { Instances, columnGeometry, stoneGeometry, useGeometry, type Placement } from "./props";
import RuneGate, { type Segment } from "./RuneGate";
import { Terrain, heightAt, type TerrainSpec } from "./Terrain";

const GROUND: TerrainSpec = { seed: 8, height: 8, scale: 0.08, ridge: 0.85, low: "#24211f", high: "#55524f", cap: "#8e99a3" };
const at = (x: number, z: number, s: number, ry: number, tilt = 0): Placement => ({ x, y: heightAt(GROUND, x, z) - 0.12, z, s, ry, tilt });

export default function GateScene({ segments, mood = 0, quiet = false }: { segments?: Segment[]; mood?: -1 | 0 | 1; quiet?: boolean }) {
  const portrait = useThree((s) => s.size.width < s.size.height);
  const column = useGeometry(() => columnGeometry(4.2), []);
  const broken = useGeometry(() => columnGeometry(2.4, true, 4), []);
  const slab = useGeometry(() => stoneGeometry(6), []);
  const slab2 = useGeometry(() => stoneGeometry(19, 1.3, 4.6, 0.6), []);
  const cols = useMemo(() => [at(-5.6, -1.4, 1, 0.2), at(-8.2, -4.4, 1.15, 1), at(-11.4, -8, 1.3, 0.4)], []);
  const ruins = useMemo(() => [at(-6.8, 2, 0.95, 0.4, 0.05), at(-9.8, -0.6, 1.1, 2), at(-4.6, -5.4, 1, 1, -0.06)], []);
  const stones = useMemo(() => [at(5.6, 1.2, 0.8, -0.5, 0.05), at(7.6, -1.4, 0.95, -0.7, -0.07), at(5, -5, 1.05, -0.2), at(10, -4.4, 1.2, -0.9, 0.06)], []);
  const tall = useMemo(() => [at(6.6, -7.6, 1.15, -0.4, 0.03), at(12.4, -9, 1.5, -0.8, -0.04), at(9, 1.6, 0.7, -1, 0.1)], []);

  const flash = useRef<THREE.PointLight>(null);
  useFrame((_, dt) => {
    if (!flash.current) return;
    if (mood) flash.current.color.set(mood > 0 ? "#ffc066" : "#ff2a12");
    flash.current.intensity += ((mood ? 95 : 0) - flash.current.intensity) * (1 - Math.exp(-dt * 4));
  });

  return (
    <>
      <CameraRig base={quiet ? [0, 2.4, 15] : [portrait ? 0 : -1.9, 1.9, 13.8]} target={quiet ? [0, 3.4, 0] : [portrait ? 0 : -3, 3.1, 0]} drift={quiet ? 0.35 : 0.9} scroll={!quiet} />
      <Sky top="#07090e" horizon="#7a3a1c" split="#2f6580" />
      <fogExp2 attach="fog" args={["#17181c", 0.03]} />
      <ambientLight intensity={0.16} />
      <directionalLight position={[-9, 8, 7]} intensity={2.3} color="#ffab6b" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-15} shadow-camera-right={15} shadow-camera-top={14} shadow-camera-bottom={-6} shadow-bias={-0.0004} />
      <directionalLight position={[10, 7, 5]} intensity={1.9} color="#86cdf0" />
      <pointLight position={[-1.6, 3.2, 2.2]} intensity={26} color="#ff7a30" distance={14} />
      <pointLight position={[1.6, 3.2, 2.2]} intensity={26} color="#62c8ff" distance={14} />
      <pointLight ref={flash} position={[0, 3.4, 4]} intensity={0} distance={22} />
      <Environment resolution={64} frames={1}>
        <Lightformer form="rect" intensity={2.4} color="#ff9450" position={[-6, 2, 3]} scale={[4, 7, 1]} />
        <Lightformer form="rect" intensity={2.2} color="#70c6f2" position={[6, 2, 3]} scale={[4, 7, 1]} />
        <Lightformer form="ring" intensity={1.2} color="#fff0d8" position={[0, 6, -4]} scale={3} />
      </Environment>
      <group position={[0, 3.35, 0]}><RuneGate segments={segments} /></group>
      <mesh position={[0, -0.55, 0]} receiveShadow castShadow><cylinderGeometry args={[3.7, 4.4, 0.55, 10]} /><meshStandardMaterial color="#4b4845" roughness={0.9} /></mesh>
      <mesh position={[0, -0.2, 0]} receiveShadow castShadow><cylinderGeometry args={[2.7, 3.1, 0.35, 10]} /><meshStandardMaterial color="#5a5652" roughness={0.9} /></mesh>
      <Terrain spec={GROUND} detail={120} />
      <Instances geometry={column} places={cols} color="#9d9082" />
      <Instances geometry={broken} places={ruins} color="#94877a" />
      <Instances geometry={slab} places={stones} color="#59656e" />
      <Instances geometry={slab2} places={tall} color="#505c66" />
      <Particles kind="ember" count={portrait ? 160 : 360} area={[14, 10, 16]} offset={[-6, -0.5, 1]} />
      <Particles kind="snow" count={portrait ? 220 : 520} area={[15, 11, 16]} offset={[7, -0.5, 1]} />
    </>
  );
}
