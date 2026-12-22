const TYPES: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif",
  mp3: "audio/mpeg", m4a: "audio/mp4", mp4: "video/mp4", ogg: "audio/ogg", wav: "audio/wav",
};
const MAX_ENTRY = 100 * 1024 * 1024;

/** Reads the images and audio out of a zip, in the browser. Throws if the file is not a readable zip. */
export async function unzip(zip: Blob): Promise<File[]> {
  const v = new DataView(await zip.arrayBuffer());
  let end = v.byteLength - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("Not a zip file");
  const files: File[] = [];
  let at = v.getUint32(end + 16, true);
  for (let n = v.getUint16(end + 10, true); n > 0; n--) {
    if (v.getUint32(at, true) !== 0x02014b50) throw new Error("Damaged zip file");
    const method = v.getUint16(at + 10, true), packed = v.getUint32(at + 20, true), size = v.getUint32(at + 24, true);
    const nameLength = v.getUint16(at + 28, true), start = v.getUint32(at + 42, true);
    const path = new TextDecoder().decode(new Uint8Array(v.buffer, at + 46, nameLength));
    at += 46 + nameLength + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
    const name = path.split("/").pop()!, type = TYPES[name.split(".").pop()!.toLowerCase()];
    if (!type || name.startsWith(".") || path.startsWith("__MACOSX") || size > MAX_ENTRY || (method !== 0 && method !== 8)) continue;
    const from = start + 30 + v.getUint16(start + 26, true) + v.getUint16(start + 28, true);
    const raw = new Blob([new Uint8Array(v.buffer, from, packed) as Uint8Array<ArrayBuffer>]);
    const data = method === 0 ? raw : await new Response(raw.stream().pipeThrough(new DecompressionStream("deflate-raw"))).blob();
    files.push(new File([data], name, { type }));
  }
  return files;
}
