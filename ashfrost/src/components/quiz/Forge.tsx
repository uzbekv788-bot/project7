"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { audio } from "@/lib/audio";
import { ForgeError, forgeQuiz, type Progress } from "@/lib/client-generate";
import { GAMES } from "@/lib/data/games";
import { drawArchive } from "@/lib/quiz";
import { getSeen, saveSession, useSettings, useText } from "@/lib/storage";
import { COUNTS, DIFFICULTIES, QUESTION_KINDS, TIMERS, type Question, type QuizSettings } from "@/lib/types";
import { ValleyScene, Stage } from "../scenes";
import Backdrop from "../ui/Backdrop";
import { useHero } from "@/lib/useImages";
import type { Torch } from "../three/ValleyScene";
import Picks from "../ui/Picks";

export const DEFAULT_QUIZ: QuizSettings = { source: "ai", count: 10, difficulty: "medium", game: "all", kind: "mixed", timer: 0 };

export default function Forge() {
  const router = useRouter();
  const { provider } = useSettings();
  const { lang, t: dict } = useText();
  const t = dict.forge;
  const [s, setS] = useState<QuizSettings>(DEFAULT_QUIZ);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<{ code: ForgeError["code"]; questions: Question[] } | null>(null);
  const hero = useHero();
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  const set = <K extends keyof QuizSettings>(k: K) => (v: QuizSettings[K]) => { setS((p) => ({ ...p, [k]: v })); setError(null); };

  const begin = (questions: Question[], settings = s) => {
    saveSession({ settings, questions });
    audio.play("open");
    router.push("/quiz");
  };

  const archive = () => {
    const settings: QuizSettings = { ...s, source: "archive" };
    begin(drawArchive(settings, getSeen()), settings);
  };
  // Counting needs no randomness, so this stays cheap and stable.
  const available = useMemo(() => drawArchive({ ...s, source: "archive", count: 999 }).length, [s]);

  const forge = async () => {
    setError(null);
    setProgress({ questions: [], waiting: 0 });
    audio.play("open");
    const c = (abort.current = new AbortController());
    try {
      begin(await forgeQuiz(s, lang, provider === "auto" ? undefined : provider, getSeen(), setProgress, c.signal));
    } catch (e) {
      if (c.signal.aborted) return;
      setProgress(null);
      setError(e instanceof ForgeError ? { code: e.code, questions: e.questions } : { code: "provider_error", questions: [] });
    }
  };
  const cancel = () => { abort.current?.abort(); setProgress(null); };

  const done = progress?.questions.length ?? 0;
  const torches = progress ? Array.from({ length: s.count }, (_, i): Torch => (i < done ? "right" : i === done ? "current" : "idle")) : undefined;

  return (
    <div className="relative min-h-dvh">
      {hero.src
        ? <Backdrop src={hero.src} alt="" local={hero.local} className="fixed! inset-0" />
        : hero.ready && <Stage className="fixed inset-0" pulse={`${done}-${s.count}-${progress !== null}`} label={t.scene}><ValleyScene quiet torches={torches} /></Stage>}
      <div className={`fixed inset-0 transition-colors duration-700 ${progress ? "bg-ink/20" : "bg-ink/75"}`} />
      <div className="relative mx-auto max-w-5xl px-5 pb-24 pt-36 sm:px-8 sm:pt-32">
        <AnimatePresence mode="wait">
          {progress ? (
            <motion.div key="work" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid min-h-[70dvh] content-end justify-items-center gap-4 text-center">
              <div role="status" className="grid gap-2 [text-shadow:0_2px_16px_#000]">
                <p className="font-display text-4xl font-bold">{t.progress(done, s.count)}</p>
                <p className="text-xl text-[#d5cdbf]">{progress.waiting ? t.waiting(progress.waiting) : t.writing}</p>
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                {done > 0 && <button className="btn btn-gold cut" onClick={() => { abort.current?.abort(); begin(progress.questions, { ...s }); }}>{t.startWith(done)}</button>}
                <button className="btn btn-line" onClick={cancel}>{t.cancel}</button>
              </div>
            </motion.div>
          ) : (
            <motion.form key="form" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} onSubmit={(e) => { e.preventDefault(); void forge(); }} className="grid gap-9">
              <div className="grid gap-3">
                <h1 className="text-[clamp(2.6rem,7vw,5rem)] font-bold">{t.title}</h1>
                <p className="max-w-2xl text-xl text-[#d5cdbf]">{t.intro}</p>
              </div>
              <Picks legend={t.game} value={s.game} onChange={set("game")} options={[{ value: "all", label: t.allGames }, ...GAMES.map((g) => ({ value: g.id, label: g.title }))]} />
              <div className="grid gap-9 md:grid-cols-2">
                <Picks legend={t.difficulty} value={s.difficulty} onChange={set("difficulty")} hint={dict.difficultyNote[s.difficulty]} options={DIFFICULTIES.map((d) => ({ value: d, label: dict.difficulty[d] }))} />
                <Picks legend={t.kind} value={s.kind} onChange={set("kind")} options={[...QUESTION_KINDS].reverse().map((k) => ({ value: k, label: dict.kind[k] }))} />
                <Picks legend={t.count} value={s.count} onChange={set("count")} options={COUNTS.map((n) => ({ value: n, label: String(n) }))} />
                <Picks legend={t.timer} value={s.timer} onChange={set("timer")} options={TIMERS.map((n) => ({ value: n, label: t.seconds(n) }))} />
              </div>
              {error && (
                <div role="alert" className="grid justify-items-start gap-3 border border-blood/70 bg-[#260d09] p-5">
                  <p>{dict.errors[error.code] ?? dict.errors.other}</p>
                  {error.questions.length > 0 && <button type="button" className="btn btn-line" onClick={() => begin(error.questions)}>{t.startWritten(error.questions.length)}</button>}
                </div>
              )}
              <div className="grid gap-3">
                <div className="flex flex-wrap gap-3">
                  <button className="btn btn-gold cut text-xl">{t.generate(s.count)}</button>
                  <button type="button" className="btn btn-line" onClick={archive} disabled={!available}>{t.archive}</button>
                </div>
                <p className="text-base text-dust">
                  {t.archiveHint(available)}
                </p>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
