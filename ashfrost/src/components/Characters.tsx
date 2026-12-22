"use client";
import { AnimatePresence, motion } from "framer-motion";
import { CHARACTERS, localCharacter } from "@/lib/data/characters";
import { useText } from "@/lib/storage";
import { useView } from "@/lib/useView";
import { REALMS, localRealm } from "@/lib/data/realms";
import { useImages } from "@/lib/useImages";
import { RealmScene, Stage } from "./scenes";
import Backdrop from "./ui/Backdrop";
import Picture from "./ui/Picture";

/** Where each character is met. Shown until there is an image of them. */
const PLACE: Record<string, string> = { kratos: "midgard", atreus: "jotunheim", freya: "vanaheim", mimir: "midgard", thor: "asgard", odin: "asgard", baldur: "midgard", zeus: "olympus", ares: "athens", athena: "olympus", heimdall: "asgard" };

const List = ({ title, items }: { title: string; items: string[] }) => (
  <section><h3 className="mb-2 text-2xl font-semibold text-gold">{title}</h3><ul className="grid gap-1 text-[#d5cdbf]">{items.map((x) => <li key={x}>{x}</li>)}</ul></section>
);

export default function Characters({ artwork }: { artwork: Record<string, string> }) {
  const { item, select } = useView(CHARACTERS);
  const { lang, t: dict } = useText();
  const t = dict.characters;
  const c = localCharacter(item, lang);
  const images = useImages(c.id, artwork[c.id]);
  const place = REALMS.find((r) => r.id === PLACE[c.id])!;
  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <div className="relative h-[62svh] lg:sticky lg:top-0 lg:h-dvh">
        {images.src
          ? <Backdrop src={images.src} alt={c.name} local={images.local} whole className="absolute inset-0" />
          : images.ready && <Stage className="absolute inset-0" position={[0, 2.6, 11]} fov={50} bloom={0.6} pulse={place.id} label={dict.realms.scene(localRealm(place, lang).name)}><RealmScene key={place.id} realm={place} /></Stage>}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-transparent to-transparent lg:bg-gradient-to-l lg:via-15%" />
      </div>
      <div className="px-5 pb-24 pt-6 sm:px-10 lg:pt-28">
        <nav aria-label={dict.nav.characters} className="mb-10 flex flex-wrap gap-x-5 gap-y-0">
          {CHARACTERS.map((x) => (
            <button key={x.id} onClick={() => select(x.id)} aria-current={x.id === c.id ? "true" : undefined} className="py-1.5 font-display text-xl text-dust transition-colors hover:text-bone aria-[current=true]:text-bone aria-[current=true]:underline aria-[current=true]:decoration-gold aria-[current=true]:decoration-2 aria-[current=true]:underline-offset-8">{localCharacter(x, lang).name}</button>
          ))}
        </nav>
        <AnimatePresence mode="wait">
          <motion.article key={c.id} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: 0.35 }} className="grid gap-9">
            <header>
              <h1 className="text-[clamp(3.4rem,8vw,6.5rem)] font-extrabold tracking-tight">{c.name}</h1>
              <p className="mt-2 text-2xl" style={{ color: c.accent }}>{c.epithet}</p>
            </header>
            <Picture id={c.id} name={c.name} images={images} />
            <section className="grid gap-4 text-xl leading-relaxed"><h2 className="sr-only">{t.biography}</h2><p>{c.bio}</p></section>
            <section><h3 className="mb-2 text-2xl font-semibold text-gold">{t.personality}</h3><p className="text-[#d5cdbf]">{c.personality}</p></section>
            <div className="grid gap-9 sm:grid-cols-2"><List title={t.abilities} items={c.abilities} /><List title={t.weapons} items={c.weapons} /></div>
            <section>
              <h3 className="mb-2 text-2xl font-semibold text-gold">{t.relations}</h3>
              <dl className="grid border-t border-line">{c.relations.map((r) => <div key={r.who} className="flex justify-between gap-6 border-b border-line py-2"><dt className="font-bold">{r.who}</dt><dd className="text-right text-dust">{r.how}</dd></div>)}</dl>
            </section>
            <section>
              <h3 className="mb-3 text-2xl font-semibold text-gold">{t.story}</h3>
              <ol className="grid gap-4 border-l border-bronze pl-5">{c.history.map((h) => <li key={h.when}><p className="font-bold">{h.when}</p><p className="text-[#d5cdbf]">{h.what}</p></li>)}</ol>
            </section>
            <List title={t.facts} items={c.facts} />
          </motion.article>
        </AnimatePresence>
      </div>
    </div>
  );
}
