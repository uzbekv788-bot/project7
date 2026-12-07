/**
 * The one place that reads and writes the browser URL. The site uses the real
 * location; the single-file build swaps this module for an in-memory one.
 */

export const URL_EVENT = "lok:urlchange";

export function readSearch(): string {
  return window.location.search;
}

export function readHash(): string {
  return window.location.hash;
}

/** Replace the query string in place (no navigation) and notify listeners. */
export function writeSearch(search: string) {
  const url = new URL(window.location.href);
  url.search = search;
  window.history.replaceState(window.history.state, "", url);
  window.dispatchEvent(new Event(URL_EVENT));
}

/** Subscribe to any change of the query or hash. */
export function subscribeUrl(cb: () => void) {
  window.addEventListener("popstate", cb);
  window.addEventListener("hashchange", cb);
  window.addEventListener(URL_EVENT, cb);
  return () => {
    window.removeEventListener("popstate", cb);
    window.removeEventListener("hashchange", cb);
    window.removeEventListener(URL_EVENT, cb);
  };
}
