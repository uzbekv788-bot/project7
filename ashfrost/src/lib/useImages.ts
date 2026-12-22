"use client";
import { useEffect, useMemo, useState } from "react";
import { dbGet, dbPut } from "./db";
import { FILES_CHANGED, MAX_IMAGES, readableImage } from "./import";
import { useText } from "./storage";

/** The visitor's own images for one page, or the site's image if there is one. */
export function useImages(id: string, owned?: string) {
  const t = useText().t.picture;
  // Files are kept with the page they belong to, so a late read never shows on another page.
  const [state, setState] = useState<{ id: string; files: File[]; ready: boolean }>({ id, files: [], ready: false });
  const [at, setAt] = useState(0);
  const [note, setNote] = useState("");
  const files = useMemo(() => (state.id === id ? state.files : []), [state, id]);
  const [urls, setUrls] = useState<string[]>([]);

  useEffect(() => {
    let live = true;
    const load = () => void dbGet<File[]>("images", id).then((f) => { if (live) { setAt(0); setNote(""); setState({ id, files: f ?? [], ready: true }); } });
    load();
    window.addEventListener(FILES_CHANGED, load);
    return () => { live = false; window.removeEventListener(FILES_CHANGED, load); };
  }, [id]);
  useEffect(() => {
    const made = files.map((f) => URL.createObjectURL(f));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- object URLs must be created and revoked together
    setUrls(made);
    return () => made.forEach((u) => URL.revokeObjectURL(u));
  }, [files]);

  const show = async (next: File[], index: number, message = "") => {
    setState({ id, files: next, ready: true });
    setAt(index);
    setNote([message, (await dbPut("images", id, next.length ? next : undefined)) ? "" : t.notSaved].filter(Boolean).join(" "));
  };
  const add = async (chosen: File[]) => {
    const ok = await Promise.all(chosen.map(readableImage));
    const good = chosen.filter((_, i) => ok[i]).slice(0, MAX_IMAGES - files.length), skipped = chosen.length - good.length;
    if (good.length) await show([...files, ...good], files.length, skipped ? t.bad(skipped) : "");
    else setNote(t.bad(skipped));
  };
  const own = urls.length === files.length ? urls : [];
  return {
    src: own[at] ?? (files.length ? undefined : owned), local: own.length > 0, at, count: files.length, note, ready: state.ready && state.id === id, full: files.length >= MAX_IMAGES,
    step: (d: number) => setAt((i) => (i + d + files.length) % Math.max(1, files.length)),
    remove: () => void show(files.filter((_, i) => i !== at), Math.max(0, Math.min(at, files.length - 2))),
    add,
  };
}
/** The large picture behind the main pages. It changes on a timer, or whenever `tick` does. */
export function useHero(artwork: Record<string, string> = {}, tick?: number) {
  const main = useImages("home", artwork.home), kratos = useImages("kratos", artwork.kratos);
  const hero = main.src ? main : kratos;
  const { count, step } = hero;
  useEffect(() => {
    if (count < 2) return;
    if (tick !== undefined) { if (tick > 0) step(1); return; }
    const id = setInterval(() => { if (!document.hidden) step(1); }, 9000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- step only wraps a state setter
  }, [count, tick]);
  return { src: hero.src, local: hero.local, ready: main.ready && kratos.ready };
}
export type Images = ReturnType<typeof useImages>;
