"use client";
import { useId, useState } from "react";
import { importFiles } from "@/lib/import";
import { useText } from "@/lib/storage";

/** One pick for everything: a zip, or any mix of images and audio. */
export default function AddFiles({ label, className = "bg-gold px-4 py-2 font-bold text-ink", onBusy }: { label?: string; className?: string; onBusy?: (busy: boolean) => void }) {
  const t = useText().t.settings.all;
  const id = useId();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const add = async (files: File[]) => {
    setBusy(true);
    onBusy?.(true);
    setNote("");
    try {
      const r = await importFiles(files);
      setNote([t.done(r.pictures, r.tracks), r.skipped ? t.skipped(r.skipped) : "", r.saved ? "" : t.notSaved].filter(Boolean).join(" "));
    } catch { setNote(t.broken); }
    setBusy(false);
    onBusy?.(false);
  };
  return (
    <div>
      <input id={id} type="file" multiple accept=".zip,application/zip,image/*,audio/*,video/mp4,.m4a" className="peer sr-only" disabled={busy}
        onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; if (files.length) void add(files); }} />
      <label htmlFor={id} className={`inline-block cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold ${className}`}>{busy ? t.busy : label ?? t.choose}</label>
      <p role="status" className="pt-2 text-gold empty:hidden">{note}</p>
    </div>
  );
}
