"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";

/**
 * Original procedural ambience generated in the browser with the Web Audio API
 * (no recorded or licensed audio files). Always starts OFF; it only plays after
 * the visitor presses the sound toggle, and fades in quietly.
 *
 * Greek pages: low drone + fire crackle. Norse pages: wind.
 */
type Ctx = { enabled: boolean; toggle: () => void; supported: boolean };
const SoundContext = createContext<Ctx>({ enabled: false, toggle: () => {}, supported: false });
export const useSound = () => useContext(SoundContext);

type Graph = {
  ctx: AudioContext;
  master: GainNode;
  wind: GainNode;
  fire: GainNode;
  drone: GainNode;
  crackleTimer: number;
};

const MASTER = 0.16;

function noiseBuffer(ctx: AudioContext, brown: boolean) {
  const len = ctx.sampleRate * 4;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    } else data[i] = white;
  }
  return buf;
}

function build(): Graph {
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AC();
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);

  // Wind: brown noise through a slowly sweeping low-pass filter.
  const windSrc = ctx.createBufferSource();
  windSrc.buffer = noiseBuffer(ctx, true);
  windSrc.loop = true;
  const windFilter = ctx.createBiquadFilter();
  windFilter.type = "lowpass";
  windFilter.frequency.value = 420;
  windFilter.Q.value = 0.8;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 260;
  lfo.connect(lfoGain).connect(windFilter.frequency);
  const wind = ctx.createGain();
  wind.gain.value = 0;
  windSrc.connect(windFilter).connect(wind).connect(master);

  // Fire: band-passed white noise with random short "pops".
  const fireSrc = ctx.createBufferSource();
  fireSrc.buffer = noiseBuffer(ctx, false);
  fireSrc.loop = true;
  const fireFilter = ctx.createBiquadFilter();
  fireFilter.type = "bandpass";
  fireFilter.frequency.value = 900;
  fireFilter.Q.value = 0.6;
  const crackle = ctx.createGain();
  crackle.gain.value = 0.15;
  const fire = ctx.createGain();
  fire.gain.value = 0;
  fireSrc.connect(fireFilter).connect(crackle).connect(fire).connect(master);

  // Drone: two low sine voices a fifth apart.
  const drone = ctx.createGain();
  drone.gain.value = 0;
  [55, 82.4].forEach((f, i) => {
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.value = i === 0 ? 0.5 : 0.25;
    o.connect(g).connect(drone);
    o.start();
  });
  drone.connect(master);

  windSrc.start();
  fireSrc.start();
  lfo.start();

  const crackleTimer = window.setInterval(() => {
    const t = ctx.currentTime;
    const peak = 0.4 + Math.random() * 0.9;
    crackle.gain.cancelScheduledValues(t);
    crackle.gain.setValueAtTime(0.12, t);
    crackle.gain.linearRampToValueAtTime(peak, t + 0.008);
    crackle.gain.exponentialRampToValueAtTime(0.12, t + 0.06 + Math.random() * 0.08);
  }, 140);

  return { ctx, master, wind, fire, drone, crackleTimer };
}

export function SoundProvider({ children }: { children: React.ReactNode }) {
  const [enabled, setEnabled] = useState(false);
  const supported = useSyncExternalStore(
    () => () => {},
    () => "AudioContext" in window || "webkitAudioContext" in window,
    () => false,
  );
  const graph = useRef<Graph | null>(null);
  const pathname = usePathname() ?? "";
  const norse = /\/(realms)(\/|$)/.test(pathname);


  const applyMix = useCallback((g: Graph, isNorse: boolean) => {
    const t = g.ctx.currentTime;
    g.wind.gain.setTargetAtTime(isNorse ? 0.9 : 0.25, t, 1.2);
    g.fire.gain.setTargetAtTime(isNorse ? 0.05 : 0.5, t, 1.2);
    g.drone.gain.setTargetAtTime(isNorse ? 0.08 : 0.18, t, 1.2);
  }, []);

  useEffect(() => {
    if (enabled && graph.current) applyMix(graph.current, norse);
  }, [norse, enabled, applyMix]);

  const toggle = useCallback(() => {
    if (!supported) return;
    if (!enabled) {
      if (!graph.current) graph.current = build();
      const g = graph.current;
      void g.ctx.resume();
      applyMix(g, norse);
      g.master.gain.cancelScheduledValues(g.ctx.currentTime);
      g.master.gain.setTargetAtTime(MASTER, g.ctx.currentTime, 1.5);
      setEnabled(true);
    } else if (graph.current) {
      const g = graph.current;
      g.master.gain.cancelScheduledValues(g.ctx.currentTime);
      g.master.gain.setTargetAtTime(0, g.ctx.currentTime, 0.25);
      window.setTimeout(() => void g.ctx.suspend(), 900);
      setEnabled(false);
    }
  }, [enabled, supported, applyMix, norse]);

  useEffect(
    () => () => {
      if (graph.current) {
        window.clearInterval(graph.current.crackleTimer);
        void graph.current.ctx.close();
      }
    },
    [],
  );

  return <SoundContext.Provider value={{ enabled, toggle, supported }}>{children}</SoundContext.Provider>;
}

export function SoundToggle({ labelOn, labelOff, toggleLabel }: { labelOn: string; labelOff: string; toggleLabel: string }) {
  const { enabled, toggle, supported } = useSound();
  if (!supported) return null;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={enabled}
      aria-label={toggleLabel}
      title={enabled ? labelOn : labelOff}
      className="grid h-11 w-11 place-items-center rounded-full text-marble-dim transition hover:text-gold-bright"
    >
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
        <path d="M4 9v6h4l5 4V5L8 9z" />
        {enabled ? (
          <>
            <path d="M16 9c1 1 1.5 2 1.5 3s-.5 2-1.5 3" />
            <path d="M18.5 6.5C20 8 21 10 21 12s-1 4-2.5 5.5" />
          </>
        ) : (
          <path d="m16 9 5 6M21 9l-5 6" />
        )}
      </svg>
      <span className="sr-only">{enabled ? labelOn : labelOff}</span>
    </button>
  );
}
