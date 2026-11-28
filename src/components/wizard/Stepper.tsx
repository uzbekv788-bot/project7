"use client";

import { useApp } from "@/providers/AppProvider";
import type { DictKey } from "@/lib/i18n";

const STEPS: DictKey[] = ["step.platform", "step.topic", "step.tone", "step.result"];

export function Stepper({ current }: { current: number }) {
  const { t } = useApp();
  return (
    <ol className="flex items-center gap-2" aria-label="progress">
      {STEPS.map((key, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={key} className="flex flex-1 items-center gap-2" aria-current={active ? "step" : undefined}>
            <span
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold transition-all ${
                active || done ? "text-white" : "glass-strong text-muted"
              }`}
              style={active || done ? { background: "var(--gradient)" } : undefined}
            >
              {done ? "✓" : i + 1}
            </span>
            <span className={`hidden text-sm font-semibold sm:inline ${active ? "" : "text-muted"}`}>
              {t(key)}
            </span>
            {i < STEPS.length - 1 && (
              <span className="h-0.5 flex-1 rounded-full bg-[var(--glass-border)]">
                <span
                  className="block h-full rounded-full transition-all duration-300"
                  style={{ width: done ? "100%" : "0%", background: "var(--gradient)" }}
                />
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
