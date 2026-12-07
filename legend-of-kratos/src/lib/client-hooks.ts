"use client";

import { useSyncExternalStore } from "react";
import { readHash, readSearch, subscribeUrl, writeSearch } from "@/lib/url";

/**
 * Browser-only state read through useSyncExternalStore: the server and the
 * hydration pass see the fallback, the client then re-renders with the real
 * value. No effects that copy browser state into React state.
 */

const STORAGE_EVENT = "lok:storage";
const noop = () => () => {};

/** A query parameter of the current URL (null on the server). */
export function useSearchParam(name: string): string | null {
  return useSyncExternalStore(
    subscribeUrl,
    () => new URLSearchParams(readSearch()).get(name),
    () => null,
  );
}

/** Update query parameters in place (no navigation) and notify listeners. `null` removes a key. */
export function setSearchParams(updates: Record<string, string | null>) {
  const sp = new URLSearchParams(readSearch());
  for (const [k, v] of Object.entries(updates)) {
    if (v === null || v === "") sp.delete(k);
    else sp.set(k, v);
  }
  const s = sp.toString();
  writeSearch(s ? `?${s}` : "");
}

/** The current query string plus hash, e.g. to carry them across a language switch. */
export function useUrlSuffix(): string {
  return useSyncExternalStore(subscribeUrl, () => readSearch() + readHash(), () => "");
}

/** The current hash without "#", decoded ("" on the server). */
export function useHashTarget(): string {
  return useSyncExternalStore(
    subscribeUrl,
    () => {
      try {
        return decodeURIComponent(readHash().slice(1));
      } catch {
        return readHash().slice(1);
      }
    },
    () => "",
  );
}

function subscribeStorage(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(STORAGE_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(STORAGE_EVENT, cb);
  };
}

const memoryFlags = new Set<string>();

function readFlag(kind: "local" | "session", key: string) {
  if (memoryFlags.has(`${kind}:${key}`)) return true;
  try {
    return (kind === "local" ? localStorage : sessionStorage).getItem(key) === "1";
  } catch {
    return false;
  }
}

/** A "1"-valued flag in local or session storage; null until hydrated. */
export function useStoredFlag(key: string, kind: "local" | "session" = "local"): boolean | null {
  return useSyncExternalStore(subscribeStorage, () => readFlag(kind, key), () => null);
}

export function setStoredFlag(key: string, kind: "local" | "session" = "local") {
  memoryFlags.add(`${kind}:${key}`);
  try {
    (kind === "local" ? localStorage : sessionStorage).setItem(key, "1");
  } catch {}
  window.dispatchEvent(new Event(STORAGE_EVENT));
}

let webgl: boolean | undefined;
function detectWebGL() {
  if (webgl === undefined) {
    try {
      const c = document.createElement("canvas");
      webgl = !!(c.getContext("webgl2") || c.getContext("webgl"));
    } catch {
      webgl = false;
    }
  }
  return webgl;
}

/** Whether WebGL is available; null on the server and during hydration. */
export function useWebGL(): boolean | null {
  return useSyncExternalStore(noop, detectWebGL, () => null);
}

/** A media query; `fallback` on the server. */
export function useMediaQuery(query: string, fallback = false): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => fallback,
  );
}

/** True once running in the browser after hydration. */
export function useHydrated(): boolean {
  return useSyncExternalStore(noop, () => true, () => false);
}
