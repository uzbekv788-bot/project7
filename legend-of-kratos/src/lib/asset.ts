/**
 * URL of a file in /public. The site serves it from the root; the single-file
 * build swaps this module for one that returns a path relative to the page.
 */
export function asset(path: string): string {
  return `/${path.replace(/^\/+/, "")}`;
}

/** The bytes of a binary file in /public; `onProgress` gets 0–1 while they arrive. */
export async function loadBinary(path: string, onProgress?: (p: number) => void): Promise<ArrayBuffer> {
  const res = await fetch(asset(path));
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  const total = Number(res.headers.get("Content-Length")) || 0;
  if (!res.body || !total || !onProgress) return res.arrayBuffer();
  const reader = res.body.getReader();
  const out = new Uint8Array(total);
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (got + value.length > out.length) return new Blob([out.subarray(0, got), value]).arrayBuffer();
    out.set(value, got);
    got += value.length;
    onProgress(got / total);
  }
  return out.buffer.slice(0, got);
}
