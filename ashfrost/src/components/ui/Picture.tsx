"use client";
import Image from "next/image";
import { useId, useRef } from "react";
import { useText } from "@/lib/storage";
import type { Images } from "@/lib/useImages";

/** Controls for the images behind a page: browse, full screen, add, remove, or say which file is missing. */
export default function Picture({ id, name, images }: { id: string; name: string; images: Images }) {
  const t = useText().t.picture;
  const input = useId();
  const full = useRef<HTMLDialogElement>(null);
  const { src, count, at } = images;
  const link = "py-1.5 text-[#cfc7ba] hover:text-bone";
  return (
    <div className="grid gap-1">
      {images.ready && !src && <p className="border-l-2 border-gold pl-4"><span className="block font-bold">{t.missing(name)}</span><span className="text-[#d5cdbf]">{t.need(id)}</span></p>}
      <div className="flex flex-wrap items-center gap-x-5">
        {count > 1 && <button className={link} onClick={() => images.step(-1)}>{t.prev}</button>}
        {count > 1 && <span className="tabular-nums">{t.count(at + 1, count)}</span>}
        {count > 1 && <button className={link} onClick={() => images.step(1)}>{t.next}</button>}
        {src && <button className={link} onClick={() => full.current?.showModal()}>{t.full}</button>}
        <input id={input} type="file" multiple accept="image/*" className="peer sr-only" onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; if (f.length) void images.add(f); }} />
        {!images.full && <label htmlFor={input} className="cursor-pointer py-1.5 text-gold underline decoration-line underline-offset-4 hover:text-bone peer-focus-visible:outline-2 peer-focus-visible:outline-gold">{t.add}</label>}
        {count > 0 && <button className={link} onClick={images.remove}>{t.remove}</button>}
      </div>
      <p role="status" className="text-gold empty:hidden">{images.note}</p>
      <dialog ref={full} aria-label={name} onClick={(e) => e.currentTarget.close()} className="m-0 h-dvh max-h-none w-dvw max-w-none cursor-zoom-out bg-black p-0">
        {src && <Image src={src} alt={name} fill sizes="100vw" unoptimized={images.local} className="object-contain" />}
        <button className="absolute right-4 top-4 bg-black/70 px-4 py-2 text-bone">{t.close}</button>
      </dialog>
    </div>
  );
}
