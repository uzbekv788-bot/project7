"use client";

import { useCallback, useRef, useState } from "react";
import { HistoryPanel } from "@/components/history/HistoryPanel";
import type { ImageStatus } from "@/components/preview/PostPreview";
import { Stepper } from "@/components/wizard/Stepper";
import { StepPlatform } from "@/components/wizard/StepPlatform";
import { StepResult } from "@/components/wizard/StepResult";
import { StepTone } from "@/components/wizard/StepTone";
import { StepTopic } from "@/components/wizard/StepTopic";
import {
  compressImage,
  generatePostImage,
  generate as requestPost,
  isInClaudeViewer,
} from "@/lib/generateClient";
import { renderCover } from "@/lib/cover";
import type { GenerateInput, GenerateOutput, HistoryItem } from "@/lib/types";
import { useApp } from "@/providers/AppProvider";

const DEFAULT_INPUT: Omit<GenerateInput, "lang"> = {
  platform: "instagram",
  mode: "topic",
  topic: "",
  sourceText: "",
  audience: "",
  keywords: "",
  tone: "friendly",
  length: "medium",
  emoji: true,
  hashtags: true,
  cta: true,
  image: true,
};

type Current = { id: string; createdAt: number; input: GenerateInput };

export function Generator() {
  const { t, lang, pushHistory } = useApp();
  const [step, setStep] = useState(0);
  const [input, setInput] = useState<Omit<GenerateInput, "lang">>(DEFAULT_INPUT);
  const [output, setOutput] = useState<GenerateOutput | null>(null);
  const [status, setStatus] = useState<"loading" | "done" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [animate, setAnimate] = useState(false);
  const [topicTouched, setTopicTouched] = useState(false);
  const [image, setImage] = useState<string | undefined>();
  const [imageStatus, setImageStatus] = useState<ImageStatus>("off");
  const [imageError, setImageError] = useState<string | null>(null);
  const [imageNote, setImageNote] = useState<string | null>(null);
  const current = useRef<Current | null>(null);
  const outputRef = useRef<GenerateOutput | null>(null);
  const imageRun = useRef(0);
  const cardRef = useRef<HTMLDivElement>(null);

  const patch = (p: Partial<GenerateInput>) => setInput((prev) => ({ ...prev, ...p }));
  const mainText = input.mode === "text" ? input.sourceText : input.topic;
  const topicValid = mainText.trim().length >= 3;

  const saveCurrent = useCallback(
    (out: GenerateOutput, img?: string) => {
      const c = current.current;
      if (!c) return;
      pushHistory({ id: c.id, createdAt: c.createdAt, input: c.input, output: out, image: img });
    },
    [pushHistory],
  );

  const makeImage = useCallback(
    async (out: GenerateOutput, platform: GenerateInput["platform"]) => {
      const run = ++imageRun.current;
      setImage(undefined);
      setImageError(null);
      setImageNote(null);
      setImageStatus("loading");

      let img: string | undefined;
      let note: string | null = null;
      // 1) A real photo from Gemini (site only; needs a paid Gemini API plan).
      if (!isInClaudeViewer()) {
        const photo = await generatePostImage({ platform, title: out.title, text: out.text });
        if (run !== imageRun.current) return;
        if (photo.ok) img = photo.image;
        else note = photo.error === "image_quota" ? "image.coverNote" : null;
      }
      // 2) Otherwise draw the AI-designed cover in the browser.
      if (!img) {
        try {
          img = await renderCover(out.cover, platform, run * 7919 + Date.now());
        } catch {
          img = undefined;
        }
      }
      if (run !== imageRun.current) return;
      if (!img) {
        setImageStatus("error");
        setImageError("image_failed");
        return;
      }
      setImage(img);
      setImageNote(note);
      setImageStatus("done");
      const small = await compressImage(img);
      if (run === imageRun.current) saveCurrent(outputRef.current ?? out, small);
    },
    [saveCurrent],
  );

  const generate = useCallback(async () => {
    const payload: GenerateInput = { ...input, lang };
    const wantImage = payload.image;
    imageRun.current++;
    setStep(3);
    setStatus("loading");
    setError(null);
    setImage(undefined);
    setImageError(null);
    setImageNote(null);
    setImageStatus(wantImage ? "loading" : "off");

    const result = await requestPost(payload);
    if (!result.ok) {
      setError(result.error);
      setStatus("error");
      setImageStatus("off");
      return;
    }
    const out = result.output;
    const id =
      typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now());
    current.current = { id, createdAt: Date.now(), input: payload };
    outputRef.current = out;
    setOutput(out);
    setAnimate(true);
    setStatus("done");
    saveCurrent(out);
    if (wantImage) void makeImage(out, payload.platform);
  }, [input, lang, saveCurrent, makeImage]);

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
    imageRun.current++;
    setInput(DEFAULT_INPUT);
    setOutput(null);
    setTopicTouched(false);
    setImage(undefined);
    setImageStatus("off");
    setImageError(null);
    setImageNote(null);
    current.current = null;
    outputRef.current = null;
    setStep(0);
  };

  const openHistory = (item: HistoryItem) => {
    imageRun.current++;
    const { lang: _lang, ...rest } = item.input;
    void _lang;
    setInput({ ...DEFAULT_INPUT, ...rest });
    setOutput(item.output);
    outputRef.current = item.output;
    current.current = { id: item.id, createdAt: item.createdAt, input: { ...DEFAULT_INPUT, ...item.input } };
    setImage(item.image);
    setImageStatus(item.image ? "done" : "off");
    setImageError(null);
    setAnimate(false);
    setStatus("done");
    setStep(3);
    cardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const edit = (text: string) => {
    if (!output) return;
    const updated = { ...output, text };
    setOutput(updated);
    outputRef.current = updated;
    setAnimate(false);
    if (image) void compressImage(image).then((small) => saveCurrent(updated, small));
    else saveCurrent(updated);
  };

  const regenerateImage = () => {
    if (output) void makeImage(output, input.platform);
  };

  return (
    <section
      id="generator"
      className="mx-auto grid max-w-6xl scroll-mt-24 gap-6 px-4 pb-16 lg:grid-cols-[1fr_320px]"
    >
      <div ref={cardRef} className="glass min-w-0 scroll-mt-24 p-5 sm:p-7" data-testid="wizard">
        <Stepper current={step} />
        <div key={step} className="step-enter mt-7">
          {step === 0 && <StepPlatform value={input.platform} onChange={(platform) => patch({ platform })} />}
          {step === 1 && (
            <StepTopic
              mode={input.mode}
              topic={input.topic}
              sourceText={input.sourceText}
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
              image={image}
              imageStatus={imageStatus}
              imageError={imageError}
              imageNote={imageNote}
              onRegenerateImage={regenerateImage}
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
