/** Single-file replacement for @/lib/url: the URL lives in the in-page router. */
import { getLoc, setSearch, subscribe } from "../router";

export const URL_EVENT = "lok:urlchange";

export function readSearch(): string {
  return getLoc().search;
}

export function readHash(): string {
  const a = getLoc().anchor;
  return a ? `#${a}` : "";
}

export function writeSearch(search: string) {
  setSearch(search);
}

export function subscribeUrl(cb: () => void) {
  return subscribe(cb);
}
