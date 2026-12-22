"use client";
import Link from "next/link";
import { useEffect } from "react";
import { motion } from "framer-motion";
import { audio } from "@/lib/audio";
import { CHARACTERS, localCharacter } from "@/lib/data/characters";
import { REALMS, localRealm } from "@/lib/data/realms";
import { useText } from "@/lib/storage";
import { useImages } from "@/lib/useImages";
import { Stage, ValleyScene } from "./scenes";
import Backdrop from "./ui/Backdrop";

const open = () => audio.play("open");
const reveal = { initial: { opacity: 0, y: 26 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-80px" } };

export default function Home({ counts, artwork }: { counts: [number, number, number, number]; artwork: Record<string, string> }) {
  const main = useImages("home", artwork.home), kratos = useImages("kratos", artwork.kratos);
  const hero = main.src ? main : kratos;
  const { count, step } = hero;
  useEffect(() => {
    if (count < 2) return;
    const id = setInterval(() => { if (!document.hidden) step(1); }, 9000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- step only wraps a state setter
  }, [count]);
  const { lang, t: dict } = useText();
  const t = dict.home;
  const stats = t.stats(...counts);
  return (
    <>
      <section className="relative h-[115svh]">
        <div className="sticky top-0 h-svh overflow-hidden">
          {hero.src
            ? <Backdrop src={hero.src} alt={main.src ? "" : localCharacter(CHARACTERS[0], lang).name} local={hero.local} className="absolute inset-0" />
            : main.ready && kratos.ready && <Stage className="absolute inset-0" label={t.scene} bloom={0.7}><ValleyScene /></Stage>}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-ink/75 via-ink/10 to-transparent max-lg:hidden" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-transparent to-transparent" />
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay: 0.25 }}
            className="absolute inset-x-0 bottom-0 grid gap-5 px-5 pb-10 sm:px-10 sm:pb-14 lg:max-w-[46rem] lg:pl-16">
            <h1 className="font-display font-extrabold">
              <span className="block text-[clamp(3.6rem,10.5vw,8.2rem)] leading-[0.86] tracking-[-0.03em] [text-shadow:0_4px_40px_#000]"><span className="text-[#f3c48f]">Ash</span><span className="text-ice">frost</span></span>
              <span className="mt-4 block text-[clamp(1.7rem,4vw,3rem)] leading-tight font-semibold text-[#f0d6a4] [text-shadow:0_2px_16px_#000]">{t.tagline}</span>
            </h1>
            <p className="max-w-lg text-xl text-[#d5cdbf]">{t.intro}</p>
            <div className="flex flex-wrap gap-3">
              <Link href="/quiz?new=1" onClick={open} className="btn btn-gold cut">{t.start}</Link>
              <Link href="/forge" onClick={open} className="btn btn-line">{t.ai}</Link>
              <Link href="/realms" onClick={open} className="btn btn-line">{t.explore}</Link>
            </div>
          </motion.div>
        </div>
      </section>

      <section aria-label={t.statsLabel} className="relative z-10 border-y border-line bg-pit">
        <dl className="mx-auto grid max-w-7xl grid-cols-2 lg:grid-cols-4">
          {stats.map((s, i) => (
            <div key={i} className="flex flex-col-reverse justify-end border-line px-5 py-8 odd:border-r sm:px-8 lg:border-r lg:last:border-r-0">
              <dt><span className="block font-bold">{s.label}</span><span className="block text-base text-dust">{s.note}</span></dt>
              <dd className="font-display text-6xl font-bold tabular-nums text-gold">{s.n}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="relative z-10 bg-ink px-5 py-24 sm:px-10 lg:px-16">
        <motion.div {...reveal} className="mx-auto grid max-w-7xl items-end gap-10 lg:grid-cols-[1.1fr_1fr]">
          <h2 className="text-[clamp(2.4rem,5.5vw,4.6rem)] font-bold">{t.trialTitle}</h2>
          <div className="grid gap-5 text-xl text-[#d5cdbf]">
            <p>{t.trialText}</p>
            <Link href="/forge" onClick={open} className="btn btn-gold cut justify-self-start">{t.forge}</Link>
          </div>
        </motion.div>
      </section>

      <section className="relative z-10 grid bg-ink lg:grid-cols-2">
        <motion.div {...reveal} className="border-t border-line bg-[linear-gradient(160deg,#2a130a,#0b0908_65%)] px-5 py-20 sm:px-10 lg:px-16">
          <h2 className="mb-8 text-4xl font-bold">{dict.nav.characters}</h2>
          <ul className="flex flex-wrap gap-x-6 gap-y-1">
            {CHARACTERS.map((c) => <li key={c.id}><Link href={`/characters?view=${c.id}`} onClick={open} className="inline-block py-1 font-display text-3xl text-[#c9b8a4] transition-colors hover:text-ember sm:text-4xl">{localCharacter(c, lang).name}</Link></li>)}
          </ul>
        </motion.div>
        <motion.div {...reveal} className="border-t border-line bg-[linear-gradient(200deg,#0d2430,#080a0c_65%)] px-5 py-20 sm:px-10 lg:px-16">
          <h2 className="mb-8 text-4xl font-bold">{dict.nav.realms}</h2>
          <ul className="flex flex-wrap gap-x-6 gap-y-1">
            {REALMS.map((r) => <li key={r.id}><Link href={`/realms?view=${r.id}`} onClick={open} className="inline-block py-1 font-display text-3xl text-[#a9bcc5] transition-colors hover:text-ice sm:text-4xl">{localRealm(r, lang).name}</Link></li>)}
          </ul>
        </motion.div>
      </section>

      <footer className="relative z-10 border-t border-line bg-ink px-5 py-10 text-base text-dust sm:px-10 lg:px-16">
        <p className="max-w-3xl">{t.legal}</p>
      </footer>
    </>
  );
}
