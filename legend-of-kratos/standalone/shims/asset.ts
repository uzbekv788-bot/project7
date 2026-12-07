/** Single-file replacement for @/lib/asset: files sit next to index.html, or inside it. */
const blobUrls = new Map<string, string>();
export function asset(path: string): string {
  const p = path.replace(/^\/+/, "");
  // A media file inlined into the page (one-file private copy) plays from a blob: URL.
  if (/\.(mp3|mp4|webm|ogg|wav)$/.test(p)) {
    const b64 = (window as unknown as Record<string, string | undefined>)[binaryKey(p)];
    if (b64) {
      let url = blobUrls.get(p);
      if (!url) {
        url = URL.createObjectURL(new Blob([decode(b64)], { type: p.endsWith(".mp3") ? "audio/mpeg" : "application/octet-stream" }));
        blobUrls.set(p, url);
      }
      return url;
    }
  }
  return p;
}

function decode(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/** Global name under which a binary file's script stores its base64 bytes (see build.mjs). */
export function binaryKey(path: string): string {
  return `__lok_bin_${path.replace(/^\/+/, "").replace(/\W/g, "_")}`;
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
      s.src = `${path.replace(/^\/+/, "")}.js`;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error(`${path}: could not load`));
      document.head.appendChild(s);
    });
  }
  const b64 = w[key];
  if (!b64) throw new Error(`${path}: no data`);
  onProgress?.(0.9);
  const bytes = decode(b64);
  onProgress?.(1);
  return bytes.buffer;
}
