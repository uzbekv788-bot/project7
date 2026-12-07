/** Single-file replacement for @/lib/asset: files sit next to index.html. */
export function asset(path: string): string {
  return path.replace(/^\/+/, "");
}

/** Global name under which a binary file's script stores its base64 bytes (see build.mjs). */
export function binaryKey(path: string): string {
  return `__lok_bin_${asset(path).replace(/\W/g, "_")}`;
}

/**
 * The bytes of a binary file. The artifact host serves only web file types and
 * file:// pages cannot fetch, so a binary file ships as "<path>.js", a script
 * that stores its bytes in base64; it is loaded the first time it is needed.
 */
export async function loadBinary(path: string, onProgress?: (p: number) => void): Promise<ArrayBuffer> {
  const key = binaryKey(path);
  const w = window as unknown as Record<string, string | undefined>;
  if (!w[key]) {
    onProgress?.(0.05);
    await new Promise<void>((resolve, reject) => {
      const s = document.createElement("script");
      s.src = `${asset(path)}.js`;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error(`${path}: could not load`));
      document.head.appendChild(s);
    });
  }
  const b64 = w[key];
  if (!b64) throw new Error(`${path}: no data`);
  onProgress?.(0.9);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  onProgress?.(1);
  return bytes.buffer;
}
