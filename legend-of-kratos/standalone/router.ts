/**
 * In-page router for the single-file build. The current route lives in memory
 * and is mirrored into the hash ("#/ru/history/?q=1#anchor") when the browser
 * allows it, so reload, back/forward and "open in new tab" work from file://.
 * Inside a sandboxed frame where history writes fail it keeps working in memory.
 */

export type Loc = { path: string; search: string; anchor: string };

const listeners = new Set<() => void>();
let loc: Loc = { path: "/ru/", search: "", anchor: "" };
let key = 0;
let nextKey = 1;
const scrollByKey = new Map<number, number>();
let pendingScroll: { anchor: string } | { y: number } | null = null;

export function getLoc(): Loc {
  return loc;
}

export function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function emit() {
  for (const cb of [...listeners]) cb();
}

/** Split "/ru/history/?a=1#x" into its parts; the path always ends with "/". */
export function parse(url: string): Loc {
  let rest = url.trim();
  let anchor = "";
  const h = rest.indexOf("#");
  if (h >= 0) {
    anchor = rest.slice(h + 1);
    rest = rest.slice(0, h);
  }
  let search = "";
  const q = rest.indexOf("?");
  if (q >= 0) {
    search = rest.slice(q);
    rest = rest.slice(0, q);
  }
  if (search === "?") search = "";
  let path = rest || "/";
  if (!path.startsWith("/")) path = `/${path}`;
  if (!path.endsWith("/")) path = `${path}/`;
  path = path.replace(/\/{2,}/g, "/");
  try {
    anchor = decodeURIComponent(anchor);
  } catch {}
  return { path, search, anchor };
}

export function format(l: Loc): string {
  return l.path + l.search + (l.anchor ? `#${encodeURIComponent(l.anchor)}` : "");
}

function writeHistory(mode: "push" | "replace") {
  try {
    const state = { lok: key };
    const url = `#${format(loc)}`;
    if (mode === "push") window.history.pushState(state, "", url);
    else window.history.replaceState(state, "", url);
  } catch {
    // Sandboxed frames may refuse history writes; the in-memory route still works.
  }
}

/** Resolves a route before it is shown, so navigation never flashes an empty page. */
let prepare: (path: string) => Promise<string> = async (p) => p;
export function setPrepare(fn: (path: string) => Promise<string>) {
  prepare = fn;
}

let seq = 0;

export async function navigate(url: string, opts: { replace?: boolean; scroll?: boolean } = {}) {
  const target = parse(url);
  const id = ++seq;
  target.path = await prepare(target.path);
  if (id !== seq) return; // a newer navigation won

  const samePage = target.path === loc.path && target.search === loc.search;
  if (samePage && !opts.replace) {
    // Only the anchor changes: scroll, keep the history entry readable.
    loc = { ...loc, anchor: target.anchor };
    writeHistory("replace");
    emit();
    if (target.anchor) scrollToAnchor(target.anchor);
    else window.scrollTo({ top: 0 });
    return;
  }

  if (!opts.replace) {
    scrollByKey.set(key, window.scrollY);
    key = nextKey++;
  }
  loc = target;
  writeHistory(opts.replace ? "replace" : "push");
  pendingScroll = opts.scroll === false ? null : target.anchor ? { anchor: target.anchor } : { y: 0 };
  emit();
}

/** Change only the query string in place (no new history entry). */
export function setSearch(search: string) {
  if (search === loc.search) return;
  loc = { ...loc, search };
  writeHistory("replace");
  emit();
}

/** Called by the app after a new route has been rendered. */
export function flushScroll() {
  const s = pendingScroll;
  pendingScroll = null;
  if (!s) return;
  // A new page jumps into place, like a page load; in-page links keep the CSS smooth scroll.
  if ("anchor" in s) {
    if (!scrollToAnchor(s.anchor, "instant")) window.scrollTo({ top: 0, behavior: "instant" });
  } else window.scrollTo({ top: s.y, behavior: "instant" });
}

export function scrollToAnchor(id: string, behavior?: ScrollBehavior): boolean {
  const el = document.getElementById(id);
  if (!el) return false;
  el.scrollIntoView({ block: "start", behavior });
  if (el.tabIndex >= 0 || el.id === "main") el.focus({ preventScroll: true });
  return true;
}

/** Read the route from the real hash, if it holds one. */
export function locFromHash(): Loc | null {
  let h = "";
  try {
    h = window.location.hash;
  } catch {
    return null;
  }
  if (!h.startsWith("#/")) return null;
  return parse(h.slice(1));
}

export function readHistoryKey(): number | null {
  try {
    const s = window.history.state as { lok?: number } | null;
    return typeof s?.lok === "number" ? s.lok : null;
  } catch {
    return null;
  }
}

/** Set the first route without a history entry of its own. */
export async function start(initial: Loc) {
  initial.path = await prepare(initial.path);
  loc = initial;
  const k = readHistoryKey();
  key = k ?? 0;
  nextKey = Math.max(nextKey, key + 1);
  writeHistory("replace");
  pendingScroll = initial.anchor ? { anchor: initial.anchor } : null;

  const onPop = async () => {
    const next = locFromHash();
    if (!next) {
      // A plain "#name" (e.g. a native in-page link): treat it as an anchor of the current page.
      let h = "";
      try {
        h = window.location.hash.slice(1);
      } catch {}
      if (h && h !== loc.anchor) {
        let id = h;
        try {
          id = decodeURIComponent(h);
        } catch {}
        loc = { ...loc, anchor: id };
        writeHistory("replace");
        emit();
        scrollToAnchor(id);
      }
      return;
    }
    if (format(next) === format(loc)) return;
    const id = ++seq;
    next.path = await prepare(next.path);
    if (id !== seq) return;
    const samePage = next.path === loc.path && next.search === loc.search;
    scrollByKey.set(key, window.scrollY);
    const k2 = readHistoryKey();
    key = k2 ?? nextKey++;
    loc = next;
    const saved = scrollByKey.get(key);
    if (samePage) {
      emit();
      if (next.anchor) scrollToAnchor(next.anchor);
      return;
    }
    pendingScroll = saved !== undefined ? { y: saved } : next.anchor ? { anchor: next.anchor } : { y: 0 };
    emit();
  };
  window.addEventListener("popstate", onPop);
  window.addEventListener("hashchange", onPop);
}

/** Same-document links: "#/…" and "/…" navigate, a plain "#id" scrolls. */
export function interceptLinks() {
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element | null)?.closest?.("a");
    if (!a) return;
    const raw = a.getAttribute("href") ?? a.getAttributeNS("http://www.w3.org/1999/xlink", "href");
    if (!raw) return;
    const target = a.getAttribute("target");
    if ((target && target !== "_self") || a.hasAttribute("download")) return;
    if (raw.startsWith("#/") || raw.startsWith("/")) {
      e.preventDefault();
      void navigate(raw.startsWith("#") ? raw.slice(1) : raw, {
        replace: a.hasAttribute("data-replace"),
        scroll: !a.hasAttribute("data-noscroll"),
      });
    } else if (raw.startsWith("#") && raw.length > 1) {
      e.preventDefault();
      let id = raw.slice(1);
      try {
        id = decodeURIComponent(id);
      } catch {}
      loc = { ...loc, anchor: id };
      writeHistory("replace");
      emit();
      scrollToAnchor(id);
    }
  });
}

export const router = {
  push: (url: string, opts?: { scroll?: boolean }) => void navigate(url, { scroll: opts?.scroll }),
  replace: (url: string, opts?: { scroll?: boolean }) => void navigate(url, { replace: true, scroll: opts?.scroll }),
  prefetch: () => {},
  refresh: () => {},
  back: () => {
    try {
      window.history.back();
    } catch {}
  },
  forward: () => {
    try {
      window.history.forward();
    } catch {}
  },
};
