"use client";

import { useCallback, useRef, useState } from "react";
import { HistoryPanel } from "@/components/history/HistoryPanel";
import { Stepper } from "@/components/wizard/Stepper";
import { StepPlatform } from "@/components/wizard/StepPlatform";
import { StepResult } from "@/components/wizard/StepResult";
import { StepTone } from "@/components/wizard/StepTone";
import { StepTopic } from "@/components/wizard/StepTopic";
import type { GenerateInput, GenerateOutput, HistoryItem } from "@/lib/types";
import { useApp } from "@/providers/AppProvider";

const DEFAULT_INPUT: Omit<GenerateInput, "lang"> = {
  platform: "instagram",
  topic: "",
  audience: "",
  keywords: "",
  tone: "friendly",
  length: "medium",
  emoji: true,
  hashtags: true,
  cta: true,
};

export function Generator() {
  const { t, lang, pushHistory } = useApp();
  const [step, setStep] = useState(0);
  const [input, setInput] = useState<Omit<GenerateInput, "lang">>(DEFAULT_INPUT);
  const [output, setOutput] = useState<GenerateOutput | null>(null);
  const [status, setStatus] = useState<"loading" | "done" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [animate, setAnimate] = useState(false);
  const [topicTouched, setTopicTouched] = useState(false);
  const currentId = useRef<string | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const patch = (p: Partial<GenerateInput>) => setInput((prev) => ({ ...prev, ...p }));
  const topicValid = input.topic.trim().length >= 3;

  const generate = useCallback(async () => {
    const payload: GenerateInput = { ...input, lang };
    setStep(3);
    setStatus("loading");
    setError(null);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as Partial<GenerateOutput> & { error?: string };
      if (!res.ok || !data.text) {
        setError(data.error && data.error !== "generation_failed" ? data.error : "generic");
        setStatus("error");
        return;
      }
      const out: GenerateOutput = { title: data.title ?? "", text: data.text, hashtags: data.hashtags ?? [] };
      const id =
        typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now());
      currentId.current = id;
      setOutput(out);
      setAnimate(true);
      setStatus("done");
      pushHistory({ id, createdAt: Date.now(), input: payload, output: out });
    } catch {
      setError("generic");
      setStatus("error");
    }
  }, [input, lang, pushHistory]);

  const next = () => {
    if (step === 1 && !topicValid) {
      setTopicTouched(true);
      return;
    }
    if (step === 2) {
      void generate();
      return;
    }
    setStep((s) => Math.min(3, s + 1));
  };

  const restart = () => {
    setInput(DEFAULT_INPUT);
    setOutput(null);
    setTopicTouched(false);
    currentId.current = null;
    setStep(0);
  };

  const openHistory = (item: HistoryItem) => {
    const { lang: _lang, ...rest } = item.input;
    void _lang;
    setInput(rest);
    setOutput(item.output);
    currentId.current = item.id;
    setAnimate(false);
    setStatus("done");
    setStep(3);
    cardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const edit = (text: string) => {
    if (!output) return;
    const updated = { ...output, text };
    setOutput(updated);
    setAnimate(false);
    if (currentId.current) {
      pushHistory({
        id: currentId.current,
        createdAt: Date.now(),
        input: { ...input, lang },
        output: updated,
      });
    }
  };

  return (
    <section
      id="generator"
      className="mx-auto grid max-w-6xl scroll-mt-24 gap-6 px-4 pb-16 lg:grid-cols-[1fr_320px]"
    >
      <div ref={cardRef} className="glass scroll-mt-24 p-5 sm:p-7" data-testid="wizard">
        <Stepper current={step} />
        <div key={step} className="step-enter mt-7">
          {step === 0 && <StepPlatform value={input.platform} onChange={(platform) => patch({ platform })} />}
          {step === 1 && (
            <StepTopic
              topic={input.topic}
              audience={input.audience}
              keywords={input.keywords}
              showError={topicTouched}
              onChange={patch}
            />
          )}
          {step === 2 && <StepTone value={{ ...input, lang }} onChange={patch} />}
          {step === 3 && (
            <StepResult
              platform={input.platform}
              status={status}
              output={output}
              error={error}
              animate={animate}
              onEdit={edit}
              onRegenerate={() => void generate()}
              onRestart={restart}
            />
          )}
        </div>
        {step < 3 && (
          <div className="mt-8 flex justify-between gap-3">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
              data-testid="back-btn"
            >
              ← {t("btn.back")}
            </button>
            <button type="button" className="btn btn-primary" onClick={next} data-testid="next-btn">
              {step === 2 ? `✦ ${t("btn.generate")}` : `${t("btn.next")} →`}
            </button>
          </div>
        )}
      </div>
      <HistoryPanel onOpen={openHistory} />
    </section>
  );
}
