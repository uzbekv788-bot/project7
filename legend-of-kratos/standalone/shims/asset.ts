/** Single-file replacement for @/lib/asset: files sit next to index.html. */
export function asset(path: string): string {
  return path.replace(/^\/+/, "");
}
