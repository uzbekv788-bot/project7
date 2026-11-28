"use client";

import { useRef } from "react";
import { MicButton } from "@/components/MicButton";
import type { Mode } from "@/lib/types";
import { appendPhrase, useSpeechInput } from "@/lib/useSpeechInput";
import { useApp } from "@/providers/AppProvider";

type Field = "topic" | "sourceText";

interface Props {
  mode: Mode;
  topic: string;
  sourceText: string;
  audience: string;
  keywords: string;
  showError: boolean;
  onChange: (patch: {
    mode?: Mode;
    topic?: string;
    sourceText?: string;
    audience?: string;
    keywords?: string;
  }) => void;
}

const LIMITS: Record<Field, number> = { topic: 500, sourceText: 3000 };

export function StepTopic({ mode, topic, sourceText, audience, keywords, showError, onChange }: Props) {
  const { t } = useApp();
  const field: Field = mode === "text" ? "sourceText" : "topic";
  const value = field === "topic" ? topic : sourceText;
  const latest = useRef({ field, value });
  latest.current = { field, value };

  const speech = useSpeechInput((phrase) => {
    const { field: f, value: v } = latest.current;
    onChange({ [f]: appendPhrase(v, phrase, LIMITS[f]) });
  });

  const invalid = showError && value.trim().length < 3;
  const errorText = field === "topic" ? t("topic.error") : t("source.error");
  const micMessage =
    speech.status === "denied"
      ? t("mic.denied")
      : speech.status === "unsupported"
        ? t("mic.unsupported")
        : speech.status === "error"
          ? t("mic.error")
          : "";

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-extrabold">{t("topic.title")}</h2>

      <div role="radiogroup" aria-label={t("mode.label")} className="glass-strong inline-flex gap-1 p-1">
        {(["topic", "text"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            data-testid={`mode-${m}`}
            onClick={() => onChange({ mode: m })}
            className={`focus-ring rounded-[10px] px-4 py-2 text-sm font-semibold transition-all ${
              mode === m ? "text-white" : "text-muted"
            }`}
            style={mode === m ? { background: "var(--gradient)" } : undefined}
          >
            {m === "topic" ? `💡 ${t("mode.topic")}` : `✍️ ${t("mode.text")}`}
          </button>
        ))}
      </div>

      <div>
        <div className="mb-1.5 flex items-end justify-between gap-3">
          <label htmlFor={field} className="block text-sm font-semibold">
            {field === "topic" ? t("topic.label") : t("source.label")}
          </label>
          {speech.supported && (
            <MicButton listening={speech.listening} onClick={speech.toggle} testId="mic-btn" />
          )}
        </div>
        <textarea
          key={field}
          id={field}
          data-testid={field === "topic" ? "topic-input" : "source-input"}
          className={`field resize-y ${field === "topic" ? "min-h-28" : "min-h-48"}`}
          maxLength={LIMITS[field]}
          placeholder={field === "topic" ? t("topic.placeholder") : t("source.placeholder")}
          value={value}
          aria-invalid={invalid}
          aria-describedby={invalid ? `${field}-error` : undefined}
          onChange={(e) => onChange({ [field]: e.target.value })}
        />
        {speech.listening && (
          <p
            data-testid="mic-status"
            className="mt-1 text-sm font-semibold"
            style={{ color: "var(--accent)" }}
            aria-live="polite"
          >
            ● {t("mic.listening")}{" "}
            {speech.interim && <span className="text-muted font-normal italic">{speech.interim}</span>}
          </p>
        )}
        {micMessage && (
          <p className="text-danger mt-1 text-xs" role="status">
            {micMessage}
          </p>
        )}
        <div className="mt-1 flex justify-between gap-3 text-xs">
          <span
            id={`${field}-error`}
            className={invalid ? "text-danger" : "text-muted"}
            role={invalid ? "alert" : undefined}
          >
            {invalid ? errorText : field === "sourceText" ? t("source.hint") : ""}
          </span>
          <span className="text-muted shrink-0">
            {value.length}/{LIMITS[field]}
          </span>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="audience" className="mb-1.5 block text-sm font-semibold">
            {t("audience.label")}
          </label>
          <input
            id="audience"
            className="field"
            maxLength={200}
            placeholder={t("audience.placeholder")}
            value={audience}
            onChange={(e) => onChange({ audience: e.target.value })}
          />
        </div>
        <div>
          <label htmlFor="keywords" className="mb-1.5 block text-sm font-semibold">
            {t("keywords.label")}
          </label>
          <input
            id="keywords"
            className="field"
            maxLength={200}
            placeholder={t("keywords.placeholder")}
            value={keywords}
            onChange={(e) => onChange({ keywords: e.target.value })}
          />
        </div>
      </div>
    </div>
  );
}
