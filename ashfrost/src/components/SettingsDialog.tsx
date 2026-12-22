"use client";
import { useEffect, useId, useState, type Ref } from "react";
import { audio } from "@/lib/audio";
import { FILES_CHANGED, importFiles } from "@/lib/import";
import { loadTracks, saveTracks } from "@/lib/music";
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

function AddAll() {
  const t = useText().t.settings.all;
  const id = useId();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const add = async (files: File[]) => {
    setBusy(true);
    setNote("");
    const r = await importFiles(files);
    setNote([t.done(r.pictures, r.tracks), r.skipped ? t.skipped(r.skipped) : "", r.saved ? "" : t.notSaved].filter(Boolean).join(" "));
    setBusy(false);
  };
  return (
    <div className="grid gap-2">
      <h3 className="font-bold">{t.title}</h3>
      <p className="text-dust">{t.hint}</p>
      <div>
        <input id={id} type="file" multiple accept="image/*,audio/*,video/mp4,.m4a" className="peer sr-only" disabled={busy}
          onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; if (files.length) void add(files); }} />
        <label htmlFor={id} className="inline-block cursor-pointer bg-gold px-4 py-2 font-bold text-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold">{busy ? t.busy : t.choose}</label>
      </div>
      <p role="status" className="text-gold empty:hidden">{note}</p>
    </div>
  );
}

function OwnMusic() {
  const t = useText().t.settings.own;
  const id = useId();
  const [names, setNames] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const load = () => void loadTracks().then((f) => setNames(f.map((x) => x.name)));
    load();
    window.addEventListener(FILES_CHANGED, load);
    return () => window.removeEventListener(FILES_CHANGED, load);
  }, []);
  const save = async (files: File[]) => {
    setBusy(true);
    const r = await saveTracks(files);
    setNames(r.tracks.map((x) => x.name));
    setNote([r.skipped ? t.skipped(r.skipped) : "", r.saved ? "" : t.notSaved].filter(Boolean).join(" "));
    setBusy(false);
  };
  return (
    <div className="grid gap-2">
      <h3 className="font-bold">{t.title}</h3>
      <p className="text-dust">{t.hint}</p>
      {names.length > 0 && <ol className="list-decimal pl-5">{names.map((n, i) => <li key={i} className="break-words">{n}</li>)}</ol>}
      <div className="flex flex-wrap gap-3">
        <input id={id} type="file" multiple accept="audio/*,video/mp4,.mp3,.m4a,.mp4,.ogg,.wav" className="peer sr-only" disabled={busy}
          onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; if (files.length) void save(files); }} />
        <label htmlFor={id} className="cursor-pointer border border-line px-4 py-2 hover:border-gold peer-focus-visible:outline-2 peer-focus-visible:outline-gold">{busy ? t.busy : t.choose}</label>
        {names.length > 0 && <button className="px-2 py-2 text-dust hover:text-bone" disabled={busy} onClick={() => void save([])}>{t.remove}</button>}
      </div>
      <p role="status" className="text-gold empty:hidden">{note}</p>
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
        <AddAll />
        <Picks legend={t.provider} value={s.provider} onChange={(provider) => updateSettings({ provider })} hint={hint}
          options={[{ value: "auto", label: t.auto }, { value: "groq", label: "Groq", disabled: !ready("groq") }, { value: "gemini", label: "Google Gemini", disabled: !ready("gemini") }]} />
        <div className="grid gap-4">
          <Volume label={t.musicVolume} value={s.musicVolume} onChange={(musicVolume) => updateSettings({ musicVolume })} />
          <Volume label={t.sfxVolume} value={s.sfxVolume} onChange={(sfxVolume) => updateSettings({ sfxVolume })} onCommit={() => audio.play("select")} />
          <label className="flex items-center gap-3"><input type="checkbox" className="size-5 accent-gold" checked={s.muted} onChange={(e) => updateSettings({ muted: e.target.checked })} />{t.mute}</label>
        </div>
        <OwnMusic />
        <Picks legend={t.graphics} value={s.graphics} onChange={(graphics) => updateSettings({ graphics })} hint={t.graphicsHint}
          options={[{ value: "auto", label: t.auto }, { value: "high", label: t.high }, { value: "low", label: t.low }]} />
      </div>
    </dialog>
  );
}
