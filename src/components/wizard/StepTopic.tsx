"use client";

import { useApp } from "@/providers/AppProvider";

interface Props {
  topic: string;
  audience: string;
  keywords: string;
  showError: boolean;
  onChange: (patch: { topic?: string; audience?: string; keywords?: string }) => void;
}

export function StepTopic({ topic, audience, keywords, showError, onChange }: Props) {
  const { t } = useApp();
  const invalid = showError && topic.trim().length < 3;
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-extrabold">{t("topic.title")}</h2>
      <div>
        <label htmlFor="topic" className="mb-1.5 block text-sm font-semibold">
          {t("topic.label")}
        </label>
        <textarea
          id="topic"
          data-testid="topic-input"
          className="field min-h-28 resize-y"
          maxLength={500}
          placeholder={t("topic.placeholder")}
          value={topic}
          aria-invalid={invalid}
          aria-describedby={invalid ? "topic-error" : undefined}
          onChange={(e) => onChange({ topic: e.target.value })}
        />
        <div className="mt-1 flex justify-between text-xs">
          <span id="topic-error" className="text-danger" role={invalid ? "alert" : undefined}>
            {invalid ? t("topic.error") : ""}
          </span>
          <span className="text-muted">{topic.length}/500</span>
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
