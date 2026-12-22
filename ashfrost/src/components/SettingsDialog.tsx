"use client";
import { useEffect, useId, useState, type Ref } from "react";
import { audio } from "@/lib/audio";
import { updateSettings, useSettings, useText } from "@/lib/storage";
import type { Provider } from "@/lib/types";
import Picks from "./ui/Picks";

interface Status { id: Provider; configured: boolean; model: string }

function Volume({ label, value, onChange, onCommit }: { label: string; value: number; onChange: (v: number) => void; onCommit?: () => void }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="flex justify-between font-bold">{label}<span className="font-normal text-dust tabular-nums">{Math.round(value * 100)}%</span></label>
      <input id={id} type="range" min={0} max={1} step={0.05} value={value} onChange={(e) => onChange(Number(e.target.value))} onPointerUp={onCommit} onKeyUp={onCommit} />
    </div>
  );
}

export default function SettingsDialog({ ref }: { ref: Ref<HTMLDialogElement> }) {
  const s = useSettings();
  const t = useText().t.settings;
  const [status, setStatus] = useState<Status[] | "failed" | null>(null);
  useEffect(() => {
    fetch("/api/status").then((r) => (r.ok ? r.json() : Promise.reject())).then((d: { providers: Status[] }) => setStatus(d.providers)).catch(() => setStatus("failed"));
  }, []);
  const ready = (p: Provider) => Array.isArray(status) && status.some((x) => x.id === p && x.configured);
  const hint = status === null ? t.checking
    : status === "failed" ? t.unreachable
    : status.some((x) => x.configured) ? t.ready(status.filter((x) => x.configured).map((x) => `${x.id === "groq" ? "Groq" : "Gemini"} (${x.model})`).join(", "))
    : t.noKey;

  return (
    <dialog ref={ref} aria-labelledby="settings-title" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] border border-line bg-pit p-0 text-bone">
      <div className="grid gap-7 p-6 sm:p-8">
        <div className="flex items-center justify-between">
          <h2 id="settings-title" className="text-3xl font-bold">{t.title}</h2>
          <form method="dialog"><button className="px-2 py-1 text-dust hover:text-bone">{t.close}</button></form>
        </div>
        <Picks legend={t.provider} value={s.provider} onChange={(provider) => updateSettings({ provider })} hint={hint}
          options={[{ value: "auto", label: t.auto }, { value: "groq", label: "Groq", disabled: !ready("groq") }, { value: "gemini", label: "Google Gemini", disabled: !ready("gemini") }]} />
        <div className="grid gap-4">
          <Volume label={t.musicVolume} value={s.musicVolume} onChange={(musicVolume) => updateSettings({ musicVolume })} />
          <Volume label={t.sfxVolume} value={s.sfxVolume} onChange={(sfxVolume) => updateSettings({ sfxVolume })} onCommit={() => audio.play("select")} />
          <label className="flex items-center gap-3"><input type="checkbox" className="size-5 accent-gold" checked={s.muted} onChange={(e) => updateSettings({ muted: e.target.checked })} />{t.mute}</label>
        </div>
        <Picks legend={t.graphics} value={s.graphics} onChange={(graphics) => updateSettings({ graphics })} hint={t.graphicsHint}
          options={[{ value: "auto", label: t.auto }, { value: "high", label: t.high }, { value: "low", label: t.low }]} />
      </div>
    </dialog>
  );
}
