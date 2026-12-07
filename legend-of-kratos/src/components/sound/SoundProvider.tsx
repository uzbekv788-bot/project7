"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { asset } from "@/lib/asset";
import type { Locale } from "@/lib/i18n";

/**
 * The site's soundtrack: one audio element for the whole visit, kept outside
 * React so page changes never restart it, and it loops forever.
 *
 * It tries to start on its own as soon as the page opens. Browsers usually block
 * sound until the visitor interacts with the page; then an "Enable sound" button
 * appears and the first click, tap or key press anywhere starts the music.
 * Pressing pause is remembered and the music then stays off until the visitor
 * presses play again. The position and volume are remembered too, so a full
 * page load (e.g. switching language) carries on from the same moment.
 */

export const TRACK = {
  src: "audio/soundtrack.mp3",
  title: "God of War Ragnarök",
  artist: "Bear McCreary ft. Eivør",
  album: { ru: "Оригинальный саундтрек God of War Ragnarök", en: "God of War Ragnarök Original Soundtrack" },
};

type State = {
  playing: boolean;
  volume: number;
  muted: boolean;
  time: number;
  duration: number;
  loading: boolean;
  /** iOS ignores element volume; the slider is hidden there. */
  volumeControl: boolean;
  supported: boolean;
  /** The browser refused to start the music before an interaction. */
  blocked: boolean;
};

const SESSION_KEY = "lok-music";
const VOLUME_KEY = "lok-music-volume";
/** "off" after the visitor pauses: the site then never starts the music by itself. */
const PREF_KEY = "lok-music-pref";
const DEFAULT_VOLUME = 0.55;

let state: State = {
  playing: false,
  volume: DEFAULT_VOLUME,
  muted: false,
  time: 0,
  duration: 0,
  loading: false,
  volumeControl: true,
  supported: false,
  blocked: false,
};
const SERVER_STATE = state;
const listeners = new Set<() => void>();
let audio: HTMLAudioElement | null = null;
let fade = 0;
let restored = false;

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  for (const l of listeners) l();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

const getState = () => state;
const getServerState = () => SERVER_STATE;

function save() {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ playing: state.playing, t: audio?.currentTime ?? state.time }));
  } catch {}
}

function target() {
  return state.muted ? 0 : state.volume;
}

function rampTo(to: number, ms: number, done?: () => void) {
  if (!audio) return;
  cancelAnimationFrame(fade);
  const a = audio;
  const from = a.volume;
  const start = performance.now();
  const step = (now: number) => {
    const k = Math.min(1, (now - start) / ms);
    a.volume = Math.max(0, Math.min(1, from + (to - from) * k * (2 - k)));
    if (k < 1) fade = requestAnimationFrame(step);
    else done?.();
  };
  fade = requestAnimationFrame(step);
}

type AudioWindow = Window & { __lokAudio?: HTMLAudioElement };

function element(): HTMLAudioElement {
  if (audio) return audio;
  // One audio element per page, even if this module is evaluated twice (hot reload).
  const w = window as AudioWindow;
  if (w.__lokAudio) {
    w.__lokAudio.pause();
    w.__lokAudio.src = "";
  }
  const a = new Audio();
  w.__lokAudio = a;
  a.preload = "auto";
  a.loop = true;
  a.src = asset(TRACK.src);
  a.volume = 0;
  let lastSave = 0;
  a.addEventListener("loadedmetadata", () => set({ duration: a.duration || 0 }));
  a.addEventListener("waiting", () => set({ loading: true }));
  a.addEventListener("playing", () => set({ loading: false }));
  a.addEventListener("canplay", () => set({ loading: false }));
  a.addEventListener("timeupdate", () => {
    set({ time: a.currentTime });
    const now = Date.now();
    if (now - lastSave > 2000) {
      lastSave = now;
      save();
    }
  });
  a.addEventListener("pause", () => {
    if (state.playing && !a.ended) set({ playing: false });
  });
  // `loop` restarts the track; this is a safety net for browsers that fire "ended" anyway.
  a.addEventListener("ended", () => {
    if (!state.playing) return;
    a.currentTime = 0;
    void a.play().catch(() => set({ playing: false }));
  });
  a.addEventListener("error", () => set({ playing: false, loading: false }));
  audio = a;
  return a;
}

function setPref(v: "on" | "off") {
  try {
    localStorage.setItem(PREF_KEY, v);
  } catch {}
}

/** Start the music. `auto` = the site's own attempt, which the browser may refuse. */
export async function play(auto = false) {
  const a = element();
  if (state.playing && !a.paused) return;
  set({ playing: true, loading: a.readyState < 3 });
  if (!auto) setPref("on");
  a.volume = 0;
  try {
    await a.play();
    stopWaiting();
    set({ blocked: false });
    rampTo(target(), auto ? 2200 : 1400);
    save();
  } catch (e) {
    set({ playing: false, loading: false });
    // NotAllowedError: no interaction yet. Wait for the first one.
    if ((e as DOMException)?.name === "NotAllowedError") waitForInteraction();
    save();
  }
}

export function pause() {
  stopWaiting();
  set({ blocked: false });
  setPref("off");
  if (!audio) return;
  set({ playing: false });
  save();
  const a = audio;
  rampTo(0, 380, () => a.pause());
}

export function toggle() {
  if (state.playing) pause();
  else void play();
}

/* ---------- start on the first interaction when autoplay is blocked ---------- */
const GESTURES = ["pointerdown", "keydown", "touchend"] as const;
let waiting = false;

function onGesture(e: Event) {
  // The sound controls handle their own clicks (otherwise a click on "pause" would start and stop it at once).
  if ((e.target as Element | null)?.closest?.("[data-sound-control]")) return;
  if (e instanceof KeyboardEvent && (e.key === "Tab" || e.key === "Shift" || e.key === "Escape")) return;
  stopWaiting();
  void play(true);
}

function waitForInteraction() {
  set({ blocked: true });
  if (waiting) return;
  waiting = true;
  for (const g of GESTURES) window.addEventListener(g, onGesture, { capture: true });
}

function stopWaiting() {
  if (!waiting) return;
  waiting = false;
  for (const g of GESTURES) window.removeEventListener(g, onGesture, { capture: true });
}

export function setVolume(v: number) {
  const volume = Math.max(0, Math.min(1, v));
  set({ volume, muted: volume === 0 ? state.muted : false });
  try {
    localStorage.setItem(VOLUME_KEY, String(volume));
  } catch {}
  if (audio && state.playing) {
    cancelAnimationFrame(fade);
    audio.volume = target();
  }
}

export function toggleMute() {
  set({ muted: !state.muted });
  if (audio && state.playing) rampTo(target(), 200);
}

export function seek(t: number) {
  const a = element();
  a.currentTime = t;
  set({ time: t });
  save();
}

/** Runs once per page load: feature checks, saved volume, and resuming a session that was playing. */
function restore() {
  if (restored) return;
  restored = true;
  const probe = document.createElement("audio");
  // A build can ship without the track (NEXT_PUBLIC_LOK_AUDIO=0); the player then stays hidden.
  const supported = process.env.NEXT_PUBLIC_LOK_AUDIO !== "0" && !!probe.canPlayType && probe.canPlayType("audio/mpeg") !== "";
  probe.volume = 0.5;
  const volumeControl = probe.volume === 0.5;
  let volume = DEFAULT_VOLUME;
  try {
    const v = parseFloat(localStorage.getItem(VOLUME_KEY) ?? "");
    if (Number.isFinite(v)) volume = Math.max(0, Math.min(1, v));
  } catch {}
  set({ supported, volumeControl, volume });
  if (!supported) return;
  let saved: { playing?: boolean; t?: number } | null = null;
  try {
    saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? "null");
  } catch {}
  if (saved && typeof saved.t === "number" && saved.t > 0) {
    const a = element();
    const t = saved.t;
    const apply = () => {
      try {
        a.currentTime = t;
      } catch {}
      set({ time: t });
    };
    if (a.readyState >= 1) apply();
    else a.addEventListener("loadedmetadata", apply, { once: true });
  }
  let pref: string | null = null;
  try {
    pref = localStorage.getItem(PREF_KEY);
  } catch {}
  // Start by itself unless the visitor switched the music off.
  if (pref !== "off") void play(true);
  window.addEventListener("pagehide", save);
}

export function useSoundtrack() {
  return useSyncExternalStore(subscribe, getState, getServerState);
}

/** Mount once near the root; it holds no audio itself, so remounting never interrupts playback. */
export function SoundProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    restore();
  }, []);
  return <>{children}</>;
}

const T: Record<Locale, { play: string; pause: string; volume: string; mute: string; unmute: string; soundtrack: string; position: string; panel: string; enable: string; enableHint: string }> = {
  ru: {
    enable: "Включить звук",
    enableHint: "Браузер ждёт вашего действия, чтобы включить музыку",
    play: "Включить музыку",
    pause: "Пауза",
    volume: "Громкость",
    mute: "Выключить звук",
    unmute: "Включить звук",
    soundtrack: "Саундтрек",
    position: "Позиция трека",
    panel: "Музыка: громкость и трек",
  },
  en: {
    enable: "Enable sound",
    enableHint: "Your browser is waiting for you before it plays music",
    play: "Play music",
    pause: "Pause",
    volume: "Volume",
    mute: "Mute",
    unmute: "Unmute",
    soundtrack: "Soundtrack",
    position: "Track position",
    panel: "Music: volume and track",
  },
};

function fmt(s: number) {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${r.toString().padStart(2, "0")}`;
}

function Bars({ on }: { on: boolean }) {
  return (
    <span aria-hidden className={`lok-eq ${on ? "is-on" : ""}`}>
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

function PlayIcon({ playing, size = 18 }: { playing: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      {playing ? (
        <g fill="currentColor">
          <rect x="6.5" y="5" width="3.6" height="14" rx="1" />
          <rect x="13.9" y="5" width="3.6" height="14" rx="1" />
        </g>
      ) : (
        <path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l10.6-6.8a.8.8 0 0 0 0-1.4L9.2 4.5A.8.8 0 0 0 8 5.2z" fill="currentColor" />
      )}
    </svg>
  );
}

function SpeakerIcon({ level }: { level: number }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" fillOpacity=".15" />
      {level === 0 ? (
        <path d="m16 9.5 5 5M21 9.5l-5 5" />
      ) : (
        <>
          <path d="M15.5 9.5c.8.8 1.2 1.6 1.2 2.5s-.4 1.7-1.2 2.5" />
          {level > 0.5 && <path d="M18 7c1.4 1.4 2.2 3.1 2.2 5s-.8 3.6-2.2 5" />}
        </>
      )}
    </svg>
  );
}

/** Track details, position and volume: used in the header popover and in the mobile menu. */
export function SoundtrackPanel({ locale, compact = false }: { locale: Locale; compact?: boolean }) {
  const s = useSoundtrack();
  const t = T[locale];
  const level = s.muted ? 0 : s.volume;
  const duration = s.duration || 276;
  return (
    <div className="font-sans" data-sound-control>
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={toggle}
          aria-pressed={s.playing}
          aria-label={s.playing ? t.pause : t.play}
          className="lok-play grid h-12 w-12 shrink-0 place-items-center rounded-full text-obsidian"
        >
          <PlayIcon playing={s.playing} size={20} />
        </button>
        <div className="min-w-0">
          <p className="text-[0.62rem] font-semibold uppercase tracking-[0.28em] text-gold">{t.soundtrack}</p>
          <p className="mt-1 truncate font-display text-lg leading-tight text-marble">{TRACK.title}</p>
          <p className="truncate text-[0.75rem] text-marble-dim">{TRACK.artist}</p>
        </div>
        <Bars on={s.playing} />
      </div>
      <div className="mt-4">
        <input
          type="range"
          min={0}
          max={Math.round(duration)}
          step={1}
          value={Math.min(Math.round(s.time), Math.round(duration))}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label={t.position}
          aria-valuetext={`${fmt(s.time)} / ${fmt(duration)}`}
          className="lok-range w-full"
          style={{ ["--p" as string]: `${(Math.min(s.time, duration) / duration) * 100}%` }}
        />
        <div className="mt-1 flex justify-between text-[0.68rem] tabular-nums text-ash">
          <span>{fmt(s.time)}</span>
          <span>{fmt(duration)}</span>
        </div>
      </div>
      {s.volumeControl && (
        <div className={`flex items-center gap-3 ${compact ? "mt-2" : "mt-3"}`}>
          <button
            type="button"
            onClick={toggleMute}
            aria-label={s.muted ? t.unmute : t.mute}
            aria-pressed={s.muted}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-marble-dim transition-colors hover:text-gold-bright"
          >
            <SpeakerIcon level={level} />
          </button>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(level * 100)}
            onChange={(e) => setVolume(Number(e.target.value) / 100)}
            aria-label={t.volume}
            aria-valuetext={`${Math.round(level * 100)}%`}
            className="lok-range w-full"
            style={{ ["--p" as string]: `${level * 100}%` }}
          />
          <span className="w-9 text-right text-[0.68rem] tabular-nums text-ash">{Math.round(level * 100)}</span>
        </div>
      )}
    </div>
  );
}

/** Header control: play/pause, plus a popover with the track, position and volume. */
export function SoundtrackControl({ locale }: { locale: Locale }) {
  const s = useSoundtrack();
  const t = T[locale];
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        document.getElementById(`${id}-btn`)?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, id]);

  if (!s.supported) return null;

  return (
    <div ref={wrap} className="relative flex items-center" data-testid="soundtrack" data-sound-control>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={s.playing}
        aria-label={s.playing ? t.pause : t.play}
        title={s.playing ? t.pause : t.play}
        className={`group flex h-11 items-center gap-2 rounded-full pl-2.5 pr-3 transition-colors ${
          s.playing ? "text-gold-bright" : "text-marble-dim hover:text-gold-bright"
        }`}
      >
        <span className="grid h-7 w-7 place-items-center rounded-full border border-current/40">
          <PlayIcon playing={s.playing} size={13} />
        </span>
        <Bars on={s.playing} />
      </button>
      <button
        id={`${id}-btn`}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        aria-label={t.panel}
        title={t.volume}
        className="hidden h-11 w-9 place-items-center rounded-full text-marble-dim transition-colors hover:text-gold-bright sm:grid"
      >
        <SpeakerIcon level={s.muted ? 0 : s.volume} />
      </button>
      <div
        id={`${id}-panel`}
        hidden={!open}
        role="group"
        aria-label={t.panel}
        className="panel absolute right-0 top-full z-50 mt-2 w-[20rem] p-5 shadow-[0_24px_60px_rgba(0,0,0,.55)]"
      >
        <SoundtrackPanel locale={locale} />
      </div>
    </div>
  );
}

/**
 * Shown only when the browser refused to start the music by itself: a clear
 * button to switch the sound on (any other click on the page starts it too).
 */
export function SoundPrompt({ locale }: { locale: Locale }) {
  const s = useSoundtrack();
  const t = T[locale];
  if (!s.supported || !s.blocked || s.playing) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-[60] flex justify-center px-4" data-sound-control>
      <button
        type="button"
        onClick={() => void play()}
        title={t.enableHint}
        data-testid="enable-sound"
        className="lok-sound-prompt pointer-events-auto flex min-h-12 items-center gap-3 rounded-full border border-gold/50 bg-obsidian/90 py-2 pl-2.5 pr-6 font-sans text-[0.78rem] font-semibold uppercase tracking-[0.24em] text-gold-bright shadow-[0_18px_50px_rgba(0,0,0,.6)] backdrop-blur-md transition-colors hover:border-gold hover:text-marble"
      >
        <span className="lok-play grid h-9 w-9 place-items-center rounded-full text-obsidian">
          <SpeakerIcon level={1} />
        </span>
        {t.enable}
      </button>
    </div>
  );
}
