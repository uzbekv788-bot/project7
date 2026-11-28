"use client";

import { PLATFORM_META } from "@/lib/platforms";
import { PLATFORMS, type Platform } from "@/lib/types";
import { useApp } from "@/providers/AppProvider";

export function StepPlatform({ value, onChange }: { value: Platform; onChange: (p: Platform) => void }) {
  const { t } = useApp();
  return (
    <div>
      <h2 className="text-2xl font-extrabold">{t("platform.title")}</h2>
      <div
        role="radiogroup"
        aria-label={t("step.platform")}
        className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5"
      >
        {PLATFORMS.map((p) => {
          const meta = PLATFORM_META[p];
          return (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={value === p}
              data-testid={`platform-${p}`}
              onClick={() => onChange(p)}
              className="choice focus-ring flex flex-col items-center gap-2 p-4"
            >
              <span className="text-3xl" aria-hidden="true">
                {meta.icon}
              </span>
              <span className="font-bold">{meta.name}</span>
              <span className="text-muted text-xs">≤ {meta.limit}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
