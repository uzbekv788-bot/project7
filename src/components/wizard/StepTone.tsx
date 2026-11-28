"use client";

import { useEffect, useState } from "react";
import { isInClaudeViewer } from "@/lib/generateClient";
import { LENGTHS, TONES, type GenerateInput } from "@/lib/types";
import { useApp } from "@/providers/AppProvider";

const TONE_ICON: Record<GenerateInput["tone"], string> = {
  friendly: "😊",
  expert: "🎓",
  humor: "😂",
  inspiring: "🚀",
  selling: "💰",
};

interface Props {
  value: GenerateInput;
  onChange: (patch: Partial<GenerateInput>) => void;
}

export function StepTone({ value, onChange }: Props) {
  const { t } = useApp();
  const [inChat, setInChat] = useState(false);
  useEffect(() => setInChat(isInClaudeViewer()), []);
  type ToggleKey = "emoji" | "hashtags" | "cta" | "image";
  const toggles: Array<{ key: ToggleKey; label: string }> = [
    { key: "emoji", label: t("opt.emoji") },
    { key: "hashtags", label: t("opt.hashtags") },
    { key: "cta", label: t("opt.cta") },
  ];
  if (!inChat) toggles.push({ key: "image", label: `🖼 ${t("opt.image")}` });

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-extrabold">{t("tone.title")}</h2>
      <div role="radiogroup" aria-label={t("step.tone")} className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {TONES.map((tone) => (
          <button
            key={tone}
            type="button"
            role="radio"
            aria-checked={value.tone === tone}
            data-testid={`tone-${tone}`}
            onClick={() => onChange({ tone })}
            className="choice focus-ring flex flex-col items-center gap-1.5 p-3"
          >
            <span className="text-2xl" aria-hidden="true">
              {TONE_ICON[tone]}
            </span>
            <span className="text-sm font-semibold">{t(`tone.${tone}`)}</span>
          </button>
        ))}
      </div>

      <div>
        <p className="mb-2 text-sm font-semibold">{t("length.label")}</p>
        <div role="radiogroup" aria-label={t("length.label")} className="glass-strong inline-flex gap-1 p-1">
          {LENGTHS.map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={value.length === l}
              data-testid={`length-${l}`}
              onClick={() => onChange({ length: l })}
              className={`focus-ring rounded-[10px] px-4 py-2 text-sm font-semibold transition-all ${
                value.length === l ? "text-white" : "text-muted"
              }`}
              style={value.length === l ? { background: "var(--gradient)" } : undefined}
            >
              {t(`length.${l}`)}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        {toggles.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            aria-pressed={value[key]}
            data-testid={`opt-${key}`}
            onClick={() => onChange({ [key]: !value[key] })}
            className="choice focus-ring flex items-center gap-2 px-4 py-2 text-sm font-semibold"
          >
            <span
              aria-hidden="true"
              className="relative h-5 w-9 rounded-full transition-all"
              style={{ background: value[key] ? "var(--gradient)" : "var(--glass-border)" }}
            >
              <span
                className="absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all"
                style={{ left: value[key] ? "18px" : "2px" }}
              />
            </span>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
