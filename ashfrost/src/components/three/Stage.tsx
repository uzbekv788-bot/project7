"use client";
import { Component, Suspense, useEffect, useState, type ReactNode } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { AdaptiveDpr, PerformanceMonitor } from "@react-three/drei";
import { Bloom, EffectComposer, Noise, SMAA, Vignette } from "@react-three/postprocessing";
import { useReducedMotion } from "framer-motion";
import * as THREE from "three";
import { useIsClient, useSettings } from "@/lib/storage";

class SceneBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

let webgl: boolean | undefined;
function hasWebGL() {
  if (webgl === undefined) {
    try {
      const gl = document.createElement("canvas").getContext("webgl2");
      webgl = Boolean(gl);
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch { webgl = false; }
  }
  return webgl;
}

/** With reduced motion the scene holds still, and redraws only briefly after something changes. */
function Pulse({ on }: { on: unknown }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const tick = setInterval(invalidate, 60), stop = setTimeout(() => clearInterval(tick), 2500);
    return () => { clearInterval(tick); clearTimeout(stop); };
  }, [on, invalidate]);
  return null;
}

interface Props { children: ReactNode; pulse?: string; label: string; className?: string; bloom?: number; position?: [number, number, number]; fov?: number }

/** Shared canvas: quality control, filmic grading, and a still backdrop when WebGL is missing. */
export default function Stage({ children, pulse, label, className = "", bloom = 0.9, position = [0, 2.2, 13], fov = 42 }: Props) {
  const client = useIsClient();
  const { graphics } = useSettings();
  const reduced = useReducedMotion();
  const [slow, setSlow] = useState(false);
  const fallback = <div className="stage-fallback absolute inset-0" />;
  if (!client) return <div className={className}>{fallback}</div>;

  const small = window.matchMedia("(max-width: 767px)").matches;
  const low = graphics === "low" || (graphics === "auto" && (slow || small));
  return (
    <div className={className} role="img" aria-label={label}>
      {!hasWebGL() ? fallback : (
        <SceneBoundary fallback={fallback}>
          <Canvas
            shadows={low ? false : "percentage"}
            dpr={graphics === "high" ? [1, 2] : low ? [1, 1.25] : [1, 1.6]}
            frameloop={reduced ? "demand" : "always"}
            camera={{ position, fov, near: 0.1, far: 220 }}
            gl={{ antialias: low, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.15 }}
            fallback={fallback}
          >
            {graphics === "auto" && <PerformanceMonitor onDecline={() => setSlow(true)} />}
            <AdaptiveDpr />
            {reduced && <Pulse on={pulse} />}
            <Suspense fallback={null}>{children}</Suspense>
            {!low && (
              <EffectComposer multisampling={0}>
                <SMAA />
                <Bloom intensity={bloom} luminanceThreshold={0.75} luminanceSmoothing={0.3} mipmapBlur />
                <Vignette offset={0.22} darkness={0.72} />
                <Noise opacity={0.035} />
              </EffectComposer>
            )}
          </Canvas>
        </SceneBoundary>
      )}
    </div>
  );
}
