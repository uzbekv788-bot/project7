/**
 * URL of a file in /public. The site serves it from the root; the single-file
 * build swaps this module for one that returns a path relative to the page.
 */
export function asset(path: string): string {
  return `/${path.replace(/^\/+/, "")}`;
}
