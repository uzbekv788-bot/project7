import { deflateRawSync } from "node:zlib";
import { expect, test } from "vitest";
import { unzip } from "../src/lib/unzip";

function zip(entries: [string, string][]) {
  const parts: Buffer[] = [], index: Buffer[] = [];
  let at = 0;
  entries.forEach(([name, text], i) => {
    const raw = Buffer.from(text), data = i % 2 ? raw : deflateRawSync(raw), n = Buffer.from(name), local = Buffer.alloc(30), dir = Buffer.alloc(46);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(n.length, 26);
    dir.writeUInt32LE(0x02014b50, 0); dir.writeUInt16LE(i % 2 ? 0 : 8, 10); dir.writeUInt32LE(data.length, 20); dir.writeUInt32LE(raw.length, 24); dir.writeUInt16LE(n.length, 28); dir.writeUInt32LE(at, 42);
    parts.push(local, n, data); index.push(dir, n); at += 30 + n.length + data.length;
  });
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(at, 16);
  return new Blob([Buffer.concat([...parts, ...index, end])]);
}

test("a zip gives back its images and audio, and nothing else", async () => {
  const files = await unzip(zip([["pack/", ""], ["pack/thor-1.jpg", "stored"], ["pack/odin-1.png", "deflated deflated"], ["pack/notes.txt", "no"], ["__MACOSX/pack/._thor-1.jpg", "no"], ["music-1.m4a", "sound"]]));
  expect(files.map((f) => [f.name, f.type])).toEqual([["thor-1.jpg", "image/jpeg"], ["odin-1.png", "image/png"], ["music-1.m4a", "audio/mp4"]]);
  expect(await files[1].text()).toBe("deflated deflated");
});

test("a file that is not a zip is refused", async () => {
  await expect(unzip(new Blob(["hello"]))).rejects.toThrow();
});
