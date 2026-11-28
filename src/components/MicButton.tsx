"use client";

import { useApp } from "@/providers/AppProvider";

interface Props {
  listening: boolean;
  onClick: () => void;
  testId?: string;
}

export function MicButton({ listening, onClick, testId }: Props) {
  const { t } = useApp();
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={testId}
      aria-pressed={listening}
      aria-label={listening ? t("mic.stop") : t("mic.start")}
      title={listening ? t("mic.stop") : t("mic.start")}
      className={`focus-ring grid h-10 w-10 shrink-0 place-items-center rounded-full transition-all ${
        listening ? "mic-live text-white" : "btn-ghost"
      }`}
      style={listening ? { background: "var(--gradient)" } : undefined}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="9" y="3" width="6" height="11" rx="3" stroke="currentColor" strokeWidth="2" />
        <path d="M5 11a7 7 0 0 0 14 0M12 18v3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </button>
  );
}
