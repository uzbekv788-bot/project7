"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { translate, type DictKey } from "@/lib/i18n";
import type { HistoryItem, Lang } from "@/lib/types";
import { addToHistory, loadHistory, removeFromHistory, saveHistory } from "@/lib/history";

type Theme = "light" | "dark";

interface AppContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (k: DictKey) => string;
  theme: Theme;
  toggleTheme: () => void;
  history: HistoryItem[];
  pushHistory: (item: HistoryItem) => void;
  deleteHistory: (id: string) => void;
  clearHistory: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const THEME_KEY = "smm-spark:theme";
export const LANG_KEY = "smm-spark:lang";

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function safeSet(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("ru");
  const [theme, setTheme] = useState<Theme>("light");
  const [history, setHistory] = useState<HistoryItem[]>([]);

  useEffect(() => {
    const storedLang = safeGet(LANG_KEY);
    if (storedLang === "ru" || storedLang === "en") setLangState(storedLang);
    const current = document.documentElement.dataset.theme;
    setTheme(current === "dark" ? "dark" : "light");
    setHistory(loadHistory());
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    safeSet(LANG_KEY, l);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      safeSet(THEME_KEY, next);
      return next;
    });
  }, []);

  const updateHistory = useCallback((fn: (l: HistoryItem[]) => HistoryItem[]) => {
    setHistory((prev) => {
      const next = fn(prev);
      saveHistory(next);
      return next;
    });
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      lang,
      setLang,
      t: (k) => translate(lang, k),
      theme,
      toggleTheme,
      history,
      pushHistory: (item) => updateHistory((l) => addToHistory(l, item)),
      deleteHistory: (id) => updateHistory((l) => removeFromHistory(l, id)),
      clearHistory: () => updateHistory(() => []),
    }),
    [lang, setLang, theme, toggleTheme, history, updateHistory],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
