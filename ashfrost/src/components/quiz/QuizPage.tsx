"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { drawArchive } from "@/lib/quiz";
import { getSeen, loadSession, saveSession, useIsClient } from "@/lib/storage";
import type { QuizSession, QuizSettings } from "@/lib/types";
import { DEFAULT_QUIZ } from "./Forge";
import QuizRunner from "./QuizRunner";

const QUICK: QuizSettings = { ...DEFAULT_QUIZ, source: "archive" };
const fresh = (settings: QuizSettings): QuizSession => ({ settings, questions: drawArchive(settings, getSeen()) });

function Loaded({ startNew }: { startNew: boolean }) {
  const router = useRouter();
  const [session, setSession] = useState<QuizSession>(() => (startNew ? null : loadSession()) ?? fresh(QUICK));
  const [run, setRun] = useState(0);
  useEffect(() => {
    saveSession(session);
    // Drop ?new=1 so a refresh keeps this quiz instead of drawing another.
    if (startNew) window.history.replaceState(null, "", "/quiz");
  }, [session, startNew]);
  return (
    <QuizRunner key={run} session={session} onRestart={() => setRun((n) => n + 1)}
      onAnother={() => { if (session.settings.source === "ai") router.push("/forge"); else { setSession(fresh(session.settings)); setRun((n) => n + 1); } }} />
  );
}

export default function QuizPage() {
  const startNew = useSearchParams().has("new");
  return useIsClient() ? <Loaded startNew={startNew} /> : <div className="stage-fallback min-h-dvh" />;
}
