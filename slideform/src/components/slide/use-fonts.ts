"use client";

import { useEffect, useState } from "react";
import { ensureStyleFonts, styleFontsLoaded } from "@/core/text/fonts";
import type { Style } from "@/core/styles/types";

/** True once the style's fonts are loaded (text must not be measured before). */
export function useStyleFonts(styles: Style | Style[]): boolean {
  const list = Array.isArray(styles) ? styles : [styles];
  const key = list.map((s) => s.id + Object.values(s.fonts).join()).join("|");
  const [ready, setReady] = useState(() => typeof document !== "undefined" && list.every(styleFontsLoaded));
  useEffect(() => {
    let alive = true;
    if (list.every(styleFontsLoaded)) {
      setReady(true);
      return;
    }
    setReady(false);
    Promise.all(list.map(ensureStyleFonts)).then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  // Never report ready for a style whose fonts are not loaded yet (e.g. right after a style switch).
  return ready && list.every(styleFontsLoaded);
}
