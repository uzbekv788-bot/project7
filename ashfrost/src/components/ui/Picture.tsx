"use client";
import { motion, useMotionTemplate, useReducedMotion, useSpring } from "framer-motion";
import Image from "next/image";
import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import { dbGet, dbPut } from "@/lib/db";
import { FILES_CHANGED, MAX_IMAGES, readableImage } from "@/lib/import";
import { useText } from "@/lib/storage";

const spring = { stiffness: 120, damping: 18 };

/** A framed picture with real depth: frame, image and light sit on separate planes and turn with the pointer. */
function Frame({ src, alt, local }: { src: string; alt: string; local: boolean }) {
  const still = useReducedMotion();
  const rx = useSpring(0, spring), ry = useSpring(0, spring), gx = useSpring(30, spring), gy = useSpring(20, spring);
  const light = useMotionTemplate`radial-gradient(60% 60% at ${gx}% ${gy}%, rgb(255 236 200 / 0.28), transparent 70%)`;
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (still) return;
    const b = e.currentTarget.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
    ry.set((x - 0.5) * 16); rx.set((0.5 - y) * 12); gx.set(x * 100); gy.set(y * 100);
  };
  const rest = () => { rx.set(0); ry.set(0); gx.set(30); gy.set(20); };
  return (
    <div className="p-3 [perspective:1100px]" onPointerMove={move} onPointerLeave={rest}>
      <motion.div style={{ rotateX: rx, rotateY: ry }} className="relative [transform-style:preserve-3d]">
        <div aria-hidden className="absolute -inset-3 bg-gradient-to-br from-[#3a2c18] to-[#0c0d0f] shadow-[0_40px_70px_-20px_#000] [transform:translateZ(-36px)]" />
        <Image src={src} alt={alt} width={1920} height={1080} unoptimized={local} className="relative h-auto w-full" />
        <motion.div aria-hidden style={{ background: light }} className="pointer-events-none absolute inset-0 mix-blend-screen [transform:translateZ(6px)]" />
        <div aria-hidden className="pointer-events-none absolute -inset-1.5 border-2 border-gold/80 [transform:translateZ(34px)]" />
      </motion.div>
    </div>
  );
}

/** The visitor's own images for this page, or the site's image if there is one. */
export default function Picture({ id, name, owned }: { id: string; name: string; owned?: string }) {
  const t = useText().t.picture;
  const input = useId();
  const full = useRef<HTMLDialogElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [urls, setUrls] = useState<string[]>([]);
  const [at, setAt] = useState(0);
  const [note, setNote] = useState("");
  useEffect(() => {
    let live = true;
    const load = () => void dbGet<File[]>("images", id).then((f) => { if (live && f?.length) { setAt(0); setFiles(f); setUrls(f.map((x) => URL.createObjectURL(x))); } });
    load();
    window.addEventListener(FILES_CHANGED, load);
    return () => { live = false; window.removeEventListener(FILES_CHANGED, load); };
  }, [id]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);

  const show = async (next: File[], index: number, message = "") => {
    setFiles(next);
    setUrls(next.map((f) => URL.createObjectURL(f)));
    setAt(index);
    setNote([message, (await dbPut("images", id, next.length ? next : undefined)) ? "" : t.notSaved].filter(Boolean).join(" "));
  };
  const add = async (chosen: File[]) => {
    const ok = await Promise.all(chosen.map(readableImage));
    const good = chosen.filter((_, i) => ok[i]).slice(0, MAX_IMAGES - files.length);
    const skipped = chosen.length - good.length;
    if (good.length) await show([...files, ...good], files.length, skipped ? t.bad(skipped) : "");
    else setNote(t.bad(skipped));
  };
  const src = urls[at] ?? owned;
  const link = "py-1.5 text-dust hover:text-bone";
  return (
    <div className="grid gap-2">
      {src && (
        <button className="block w-full cursor-zoom-in" aria-label={t.full} onClick={() => full.current?.showModal()}>
          <Frame src={src} alt={name} local={src !== owned} />
        </button>
      )}
      {urls.length > 1 && (
        <div className="flex items-center gap-4">
          <button className={link} onClick={() => setAt((at + urls.length - 1) % urls.length)}>{t.prev}</button>
          <span className="tabular-nums">{t.count(at + 1, urls.length)}</span>
          <button className={link} onClick={() => setAt((at + 1) % urls.length)}>{t.next}</button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-4">
        <input id={input} type="file" multiple accept="image/*" className="peer sr-only" onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; if (f.length) void add(f); }} />
        {files.length < MAX_IMAGES && <label htmlFor={input} className="cursor-pointer py-1.5 text-dust underline decoration-line underline-offset-4 hover:text-bone peer-focus-visible:outline-2 peer-focus-visible:outline-gold">{t.add}</label>}
        {files.length > 0
          ? <button className={link} onClick={() => void show(files.filter((_, i) => i !== at), Math.max(0, Math.min(at, files.length - 2)))}>{t.remove}</button>
          : <span className="text-base text-dust">{t.hint}</span>}
      </div>
      <p role="status" className="text-gold empty:hidden">{note}</p>
      <dialog ref={full} aria-label={name} onClick={(e) => e.currentTarget.close()} className="m-0 h-dvh max-h-none w-dvw max-w-none cursor-zoom-out bg-black p-0">
        {src && <Image src={src} alt={name} fill sizes="100vw" unoptimized={src !== owned} className="object-contain" />}
        <button className="absolute right-4 top-4 bg-black/70 px-4 py-2 text-bone">{t.close}</button>
      </dialog>
    </div>
  );
}
