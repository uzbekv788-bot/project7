/** Single-file replacement for next/navigation. */
import { useSyncExternalStore } from "react";
import { getLoc, router, subscribe } from "../router";

export const NOT_FOUND = "NEXT_HTTP_ERROR_FALLBACK;404";

export function usePathname(): string {
  return useSyncExternalStore(subscribe, () => getLoc().path, () => getLoc().path);
}

export function useRouter() {
  return router;
}

export function useSearchParams(): URLSearchParams {
  const s = useSyncExternalStore(subscribe, () => getLoc().search, () => getLoc().search);
  return new URLSearchParams(s);
}

export function notFound(): never {
  throw Object.assign(new Error("NEXT_NOT_FOUND"), { digest: NOT_FOUND });
}

export function redirect(url: string): never {
  router.replace(url);
  throw Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT" });
}
