"use client";
import { motion } from "framer-motion";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { audio } from "@/lib/audio";
import { gameTitle } from "@/lib/data/games";
import { questionText } from "@/lib/i18n";
import { addSeen, useText } from "@/lib/storage";
import type { QuizSession } from "@/lib/types";
import { ValleyScene, Stage } from "../scenes";
import Backdrop from "../ui/Backdrop";
import { useHero } from "@/lib/useImages";
import type { Torch } from "../three/ValleyScene";
import Results from "./Results";

const TIMEOUT = -1;

export default function QuizRunner({ session, onRestart, onAnother }: { session: QuizSession; onRestart: () => void; onAnother: () => void }) {
  const { questions, settings } = session;
  const { lang, t: dict } = useText();
  const t = dict.quiz;
  const [index, setIndex] = useState(0);
  /** One entry per answered question: the chosen option, or TIMEOUT. */
  const [answers, setAnswers] = useState<number[]>([]);
  const [left, setLeft] = useState(settings.timer);
  const next = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const q = questions[index];
  const text = q && questionText(q, lang);
  const finished = index >= questions.length;
  const chosen = answers[index];
  const answered = chosen !== undefined;
  const right = answered && chosen === q?.answer;
  const score = answers.filter((a, i) => a === questions[i].answer).length;

  const answer = useCallback((choice: number) => {
    if (!q || answers[index] !== undefined) return;
    setAnswers((a) => [...a, choice]);
    addSeen([q.question]);
    audio.play(choice === q.answer ? "correct" : "wrong");
  }, [q, answers, index]);

  const advance = useCallback(() => {
    audio.play(index + 1 >= questions.length ? "finish" : "open");
    setIndex((i) => i + 1);
    setLeft(settings.timer);
  }, [index, questions.length, settings.timer]);

  useEffect(() => { if (answered) next.current?.focus({ preventScroll: true }); }, [answered]);
  useEffect(() => { if (index) { heading.current?.focus({ preventScroll: true }); scrollTo({ top: 0 }); } }, [index]);

  useEffect(() => {
    if (!settings.timer || answered || finished) return;
    const t = setTimeout(() => {
      if (left <= 1) { setLeft(0); answer(TIMEOUT); return; }
      if (left <= 6) audio.play("tick");
      setLeft(left - 1);
    }, 1000);
    return () => clearTimeout(t);
  }, [left, answered, finished, settings.timer, answer]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
      const n = Number(e.key) - 1;
      if (q && n >= 0 && n < q.options.length) answer(n);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [q, answer]);

  const hero = useHero(undefined, index);
  const torches = useMemo(() => questions.map((x, i): Torch => (answers[i] !== undefined ? (answers[i] === x.answer ? "right" : "wrong") : i === index ? "current" : "idle")), [questions, answers, index]);

  if (!questions.length) {
    return (
      <div className="stage-fallback grid min-h-dvh place-content-center justify-items-start gap-5 px-6">
        <h1 className="text-4xl font-bold">{t.empty}</h1>
        <Link href="/forge" className="btn btn-gold cut">{t.change}</Link>
      </div>
    );
  }

  return (
    <div className="relative min-h-dvh">
      {hero.src
        ? <Backdrop src={hero.src} alt="" local={hero.local} className="fixed! inset-0" />
        : hero.ready && (
          <Stage className="fixed inset-0" label={t.scene(score, questions.length)} pulse={`${index}-${answers.length}`}>
            <ValleyScene quiet torches={torches} mood={answered ? (right ? 1 : -1) : 0} />
          </Stage>
        )}
      <div className="fixed inset-0 bg-gradient-to-t from-ink via-ink/60 to-ink/10" />

      {finished ? <Results session={session} answers={answers} score={score} onRestart={onRestart} onAnother={onAnother} /> : (
        <div className="relative mx-auto flex min-h-dvh max-w-4xl flex-col justify-end px-5 pb-10 pt-32 sm:px-8">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 [text-shadow:0_1px_10px_#000]">
            <p><span className="font-display text-2xl font-bold tabular-nums">{index + 1}</span><span className="text-dust"> {t.of(questions.length)}</span></p>
            <p className="text-dust">{gameTitle(q.game)}, {dict.kind[q.theme].toLowerCase()}, {dict.difficulty[q.difficulty].toLowerCase()}</p>
            <p className="tabular-nums">{t.score(score)}</p>
          </div>
          <div className="mb-6 h-1 bg-line" role="progressbar" aria-label={t.progress} aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={answers.length}>
            <motion.div className="h-full origin-left bg-gold" initial={false} animate={{ scaleX: answers.length / questions.length }} />
          </div>

            <motion.div key={q.id} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3 }}>
              {settings.timer > 0 && (
                <p className={`mb-2 font-display text-3xl font-bold tabular-nums ${left <= 5 ? "text-blood" : "text-ice"}`}>{left}<span className="sr-only"> {t.secondsLeft}</span></p>
              )}
              <h1 ref={heading} lang={text.lang} tabIndex={-1} className="mb-7 text-[clamp(1.6rem,4vw,2.7rem)] font-semibold leading-tight outline-none [text-shadow:0_2px_18px_#000]">
                {q.format === "truefalse" && <span className="mb-2 block font-body text-lg font-bold text-ice">{t.trueFalse}</span>}
                {text.question}
              </h1>
              <ul className="grid gap-3 sm:grid-cols-2">
                {text.options.map((o, i) => {
                  const isRight = answered && i === q.answer, isWrong = answered && i === chosen && !isRight;
                  return (
                    <li key={i}>
                      <motion.button type="button" onClick={() => answer(i)} aria-disabled={answered} whileTap={answered ? undefined : { scale: 0.98 }}
                        animate={isWrong ? { x: [0, -8, 7, -4, 0] } : isRight ? { scale: [1, 1.025, 1] } : {}}
                        className={`cut flex min-h-16 w-full items-center gap-4 px-5 py-3 text-left text-xl leading-snug transition-colors ${
                          isRight ? "bg-[#5a4212] text-[#ffe9bd]" : isWrong ? "bg-[#57170f] text-[#ffd9d0]" : answered ? "bg-slate/80 text-dust" : "bg-[#1d2026f2] hover:bg-[#33290f] hover:text-[#ffe9bd]"}`}>
                        <span className="w-5 shrink-0 font-display font-bold text-gold" aria-hidden>{i + 1}</span>
                        <span className="grow">{o}</span>
                        {isRight && <span className="shrink-0 text-base font-bold">{t.correct}</span>}
                        {isWrong && <span className="shrink-0 text-base font-bold">{t.yours}</span>}
                      </motion.button>
                    </li>
                  );
                })}
              </ul>
              <div aria-live="polite">
                {answered && (
                  <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="mt-6 grid items-center gap-5 bg-pit/95 p-5 sm:grid-cols-[1fr_auto] sm:p-6">
                    <div>
                      <p className={`mb-1 font-display text-2xl font-bold ${right ? "text-gold" : "text-blood"}`}>{right ? t.correct : chosen === TIMEOUT ? t.timeout : t.wrong}</p>
                      <p lang={text.lang}>{text.explanation}</p>
                    </div>
                    <button ref={next} onClick={advance} className="btn btn-gold cut">{index + 1 === questions.length ? t.finish : t.next}</button>
                  </motion.div>
                )}
              </div>
            </motion.div>
        </div>
      )}
    </div>
  );
}
