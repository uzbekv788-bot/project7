"use client";
import { AnimatePresence, motion } from "framer-motion";
import { REALMS, localRealm } from "@/lib/data/realms";
import { useText } from "@/lib/storage";
import { useView } from "@/lib/useView";
import { RealmScene, Stage } from "./scenes";
import { useImages } from "@/lib/useImages";
import Backdrop from "./ui/Backdrop";
import Picture from "./ui/Picture";

export default function Realms({ artwork }: { artwork: Record<string, string> }) {
  const { item, select, step } = useView(REALMS);
  const { lang, t: dict } = useText();
  const t = dict.realms;
  const r = localRealm(item, lang);
  const images = useImages(r.id, artwork[r.id]);
  return (
    <div className="relative min-h-dvh">
      {images.src
        ? <Backdrop src={images.src} alt={r.name} local={images.local} className="fixed! inset-0" />
        : images.ready && <Stage className="fixed inset-0" position={[0, 2.6, 11]} fov={50} bloom={0.6} pulse={r.id} label={t.scene(r.name)}><RealmScene key={r.id} realm={item} /></Stage>}
      <motion.div key={r.id} initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.9 }} className="pointer-events-none fixed inset-0 bg-ink" />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-t from-ink via-ink/20 to-transparent" />
      <div className="relative flex min-h-dvh flex-col justify-end gap-8 px-5 pb-8 pt-[46dvh] sm:px-10 lg:px-16">
        <AnimatePresence mode="wait">
          <motion.article key={r.id} initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: 0.35 }} className="grid items-end gap-x-14 gap-y-5 [text-shadow:0_1px_14px_#000] lg:grid-cols-[1.1fr_1fr]">
            <header>
              <h1 className="text-[clamp(2.8rem,8vw,6.8rem)] font-extrabold tracking-tight">{r.name}</h1>
              <p className="mt-3 text-2xl text-[#f3dcae]">{r.line}</p>
              <div className="mt-6 flex gap-3">
                <button className="btn btn-line" onClick={() => step(-1)}>{t.prev}</button>
                <button className="btn btn-line" onClick={() => step(1)}>{t.next}</button>
              </div>
            </header>
            <div className="grid gap-3">
              <Picture id={r.id} name={r.name} images={images} />
              <p className="text-xl">{r.text}</p>
              <ul className="grid gap-1 text-[#d5cdbf]">{r.facts.map((f) => <li key={f}>{f}</li>)}</ul>
              <p className="text-base text-[#bdb6a9]">{t.seen(r.seen)}</p>
            </div>
          </motion.article>
        </AnimatePresence>
        <nav aria-label={dict.nav.realms} className="grid gap-x-10 gap-y-3 border-t border-bone/20 pt-4 lg:grid-cols-[2fr_3fr]">
          {(["greek", "norse"] as const).map((m) => (
            <div key={m}>
              <h2 className="text-lg font-semibold text-[#bdb6a9]">{m === "greek" ? t.greek : t.norse}</h2>
              <ul className="flex flex-wrap gap-x-5">
                {REALMS.filter((x) => x.myth === m).map((x) => (
                  <li key={x.id}><button onClick={() => select(x.id)} aria-current={x.id === r.id ? "true" : undefined} className="py-1.5 text-[#cfc7ba] transition-colors hover:text-bone aria-[current=true]:font-bold aria-[current=true]:text-gold">{localRealm(x, lang).name}</button></li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
    </div>
  );
}
