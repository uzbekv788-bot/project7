"use client";
import { motion } from "framer-motion";
import Link from "next/link";
import { gameTitle } from "@/lib/data/games";
import { questionText } from "@/lib/i18n";
import { rankFor } from "@/lib/quiz";
import { useText } from "@/lib/storage";
import type { QuizSession } from "@/lib/types";

export default function Results({ session, answers, score, onRestart, onAnother }: { session: QuizSession; answers: number[]; score: number; onRestart: () => void; onAnother: () => void }) {
  const { questions } = session;
  const percent = Math.round((score / questions.length) * 100);
  const { lang, t: dict } = useText();
  const t = dict.results;
  const [rank, line] = t.ranks[rankFor(percent)];
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }} className="relative mx-auto max-w-4xl px-5 pb-24 pt-[42dvh] sm:px-8">
      <div className="mb-14 grid gap-5 [text-shadow:0_2px_18px_#000]">
        <h1 className="flex flex-wrap items-baseline gap-x-6">
          <span className="text-[clamp(4.5rem,15vw,9rem)] font-extrabold leading-none tracking-tight text-gold tabular-nums">{percent}%</span>
          <span className="text-[clamp(2rem,6vw,3.6rem)] font-bold">{rank}</span>
        </h1>
        <p className="text-xl text-[#d5cdbf]">{t.summary(score, questions.length)} {line}</p>
        <div className="flex flex-wrap gap-3">
          <button onClick={onAnother} className="btn btn-gold cut">{session.settings.source === "ai" ? t.anotherAi : t.another}</button>
          <button onClick={onRestart} className="btn btn-line">{t.restart}</button>
          {session.settings.source === "archive" && <Link href="/forge" className="btn btn-line">{t.tryAi}</Link>}
        </div>
      </div>
      <h2 className="mb-5 text-3xl font-bold">{t.answers}</h2>
      <ol className="grid gap-px bg-line">
        {questions.map((q, i) => {
          const text = questionText(q, lang);
          const ok = answers[i] === q.answer;
          return (
            <li key={q.id} lang={text.lang} className="grid gap-2 bg-pit p-5 sm:p-6">
              <p className="text-base text-dust">{gameTitle(q.game)}</p>
              <p className="font-display text-xl font-semibold">{text.question}</p>
              <p className={ok ? "text-gold" : "text-bone"}><span className="font-bold">{ok ? t.gotIt : t.answer}</span>{text.options[q.answer]}</p>
              {!ok && <p className="text-[#f0917f]">{answers[i] === -1 ? t.ranOut : t.chose(text.options[answers[i]])}</p>}
              <p className="text-dust">{text.explanation}</p>
            </li>
          );
        })}
      </ol>
    </motion.div>
  );
}
