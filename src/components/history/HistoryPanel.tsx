"use client";

import { PLATFORM_META } from "@/lib/platforms";
import type { HistoryItem } from "@/lib/types";
import { useApp } from "@/providers/AppProvider";

export function HistoryPanel({ onOpen }: { onOpen: (item: HistoryItem) => void }) {
  const { t, history, deleteHistory, clearHistory, lang } = useApp();
  const fmt = new Intl.DateTimeFormat(lang === "ru" ? "ru-RU" : "en-US", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <aside id="history" className="glass p-5" aria-labelledby="history-title" data-testid="history-panel">
      <div className="mb-4 flex items-center justify-between">
        <h2 id="history-title" className="text-lg font-extrabold">
          {t("history.title")} <span className="text-muted text-sm">({history.length})</span>
        </h2>
        {history.length > 0 && (
          <button
            type="button"
            className="text-muted text-sm font-semibold hover:underline"
            onClick={clearHistory}
          >
            {t("history.clear")}
          </button>
        )}
      </div>
      {history.length === 0 ? (
        <p className="text-muted py-8 text-center text-sm">✦ {t("history.empty")}</p>
      ) : (
        <ul className="max-h-[560px] space-y-2 overflow-y-auto pr-1">
          {history.map((item) => (
            <li
              key={item.id}
              data-testid="history-item"
              className="glass-strong group p-3 transition-all hover:-translate-y-0.5"
            >
              <button
                type="button"
                className="w-full text-left"
                onClick={() => onOpen(item)}
                aria-label={`${t("history.open")}: ${item.output.title}`}
              >
                <div className="text-muted flex items-center gap-1.5 text-xs">
                  <span aria-hidden="true">{PLATFORM_META[item.input.platform].icon}</span>
                  <span>{PLATFORM_META[item.input.platform].name}</span>
                  <span>·</span>
                  <time dateTime={new Date(item.createdAt).toISOString()}>{fmt.format(item.createdAt)}</time>
                </div>
                <div className="mt-1 flex gap-3">
                  {item.image && (
                    // eslint-disable-next-line @next/next/no-img-element -- local data URL thumbnail
                    <img
                      src={item.image}
                      alt=""
                      data-testid="history-thumb"
                      className="h-12 w-12 shrink-0 rounded-[8px] object-cover"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">
                      {item.output.title || item.input.topic || item.input.sourceText}
                    </p>
                    <p className="text-muted line-clamp-2 text-xs">{item.output.text}</p>
                  </div>
                </div>
              </button>
              <button
                type="button"
                className="text-muted mt-1 text-xs hover:text-danger"
                onClick={() => deleteHistory(item.id)}
                aria-label={`${t("history.delete")}: ${item.output.title}`}
              >
                {t("history.delete")}
              </button>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
