"use client";

import { useSyncExternalStore } from "react";

/**
 * Browser-only state read through useSyncExternalStore: the server and the
 * hydration pass see the fallback, the client then re-renders with the real
 * value. No effects that copy browser state into React state.
 */

const URL_EVENT = "lok:urlchange";
const STORAGE_EVENT = "lok:storage";
const noop = () => () => {};

function subscribeUrl(cb: () => void) {
  window.addEventListener("popstate", cb);
  window.addEventListener(URL_EVENT, cb);
  return () => {
    window.removeEventListener("popstate", cb);
    window.removeEventListener(URL_EVENT, cb);
  };
}

/** A query parameter of the current URL (null on the server). */
export function useSearchParam(name: string): string | null {
  return useSyncExternalStore(
    subscribeUrl,
    () => new URLSearchParams(window.location.search).get(name),
    () => null,
  );
}

/** Update query parameters in place (no navigation) and notify listeners. `null` removes a key. */
export function setSearchParams(updates: Record<string, string | null>) {
  const url = new URL(window.location.href);
  for (const [k, v] of Object.entries(updates)) {
    if (v === null || v === "") url.searchParams.delete(k);
    else url.searchParams.set(k, v);
  }
  window.history.replaceState(window.history.state, "", url);
  window.dispatchEvent(new Event(URL_EVENT));
}

function subscribeStorage(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(STORAGE_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(STORAGE_EVENT, cb);
  };
}

function readFlag(kind: "local" | "session", key: string) {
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
