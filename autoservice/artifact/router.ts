import { useSyncExternalStore } from "react";

/** App paths travel in the artifact URL as plain #names: /admin/qa ↔ #admin-qa */
const ROUTES = [
  "/admin",
  "/admin/feedback",
  "/admin/chats",
  "/admin/qa",
  "/admin/content",
  "/admin/services",
  "/admin/reviews",
  "/tg",
];

export const pathToHash = (path: string) => {
  const p = path.split(/[?#]/)[0].replace(/\/$/, "") || "/";
  return p === "/" ? "#top" : `#${p.slice(1).replace(/\//g, "-")}`;
};

export function currentPath(): string {
  const h = window.location.hash.slice(1);
  const p = `/${h.replace(/-/g, "/")}`;
  return ROUTES.includes(p) ? p : "/";
}

export function navigate(path: string) {
  const target = path === "/admin/login" ? "/admin" : path;
  if (currentPath() === "/" && target === "/") return window.scrollTo({ top: 0 });
  window.location.hash = pathToHash(target);
  window.scrollTo({ top: 0 });
}

const subscribe = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};
export const usePathname = () => useSyncExternalStore(subscribe, currentPath);

/** Clicks on app links (/admin/..., /) stay inside the artifact */
export function interceptLinks() {
  document.addEventListener(
    "click",
    (e) => {
      const a = (e.target as Element | null)?.closest?.("a");
      const href = a?.getAttribute("href");
      if (!a || !href || !href.startsWith("/") || href.startsWith("//")) return;
      e.preventDefault();
      navigate(href);
    },
    true,
  );
  // window.location.href = "/admin/login" in the app code is rewritten to this setter at build time
  Object.defineProperty(window, "__ustaNav", {
    set: (v: string) => navigate(v),
    configurable: true,
  });
}
