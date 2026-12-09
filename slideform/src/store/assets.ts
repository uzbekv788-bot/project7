"use client";

import { useEffect, useState } from "react";
import { uid } from "@/core/model/ids";
import { db } from "./db";

export const MAX_IMAGE_SIDE = 2560;
const urls = new Map<string, string>();
const pending = new Map<string, Promise<string | undefined>>();

/** Downscales large images (longest side ≤ 2560 px); keeps small images and SVG as they are. */
async function compress(file: Blob): Promise<{ blob: Blob; w: number; h: number }> {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return { blob: file, w: 1600, h: 900 };
  const { width: w, height: h } = bmp;
  const k = Math.min(1, MAX_IMAGE_SIDE / Math.max(w, h));
  if (k === 1 || file.type === "image/svg+xml" || file.type === "image/gif") {
    bmp.close();
    return { blob: file, w, h };
  }
  const cw = Math.round(w * k);
  const ch = Math.round(h * k);
  const canvas = new OffscreenCanvas(cw, ch);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, cw, ch);
  bmp.close();
  const type = file.type === "image/png" ? "image/png" : "image/jpeg";
  return { blob: await canvas.convertToBlob({ type, quality: 0.88 }), w: cw, h: ch };
}

/** Stores an image in IndexedDB; returns its `asset:` src and pixel size. */
export async function putImageAsset(file: Blob): Promise<{ src: string; w: number; h: number }> {
  const { blob, w, h } = await compress(file);
  const id = uid("as");
  await (await db()).put("assets", { id, blob, type: blob.type, createdAt: Date.now() });
  urls.set(id, URL.createObjectURL(blob));
  return { src: `asset:${id}`, w, h };
}

export async function getAssetBlob(src: string): Promise<Blob | undefined> {
  if (!src.startsWith("asset:")) return undefined;
  return (await (await db()).get("assets", src.slice(6)))?.blob;
}

export function assetUrl(src: string): Promise<string | undefined> {
  const id = src.slice(6);
  const ready = urls.get(id);
  if (ready) return Promise.resolve(ready);
  let p = pending.get(id);
  if (!p) {
    p = getAssetBlob(src).then((b) => {
      if (!b) return undefined;
      const u = URL.createObjectURL(b);
      urls.set(id, u);
      return u;
    });
    pending.set(id, p);
  }
  return p;
}

/** Resolves an image src for <img>: asset ids become object URLs, other srcs pass through. */
export function useImageUrl(src: string): string | undefined {
  const isAsset = src.startsWith("asset:");
  const [url, setUrl] = useState<string | undefined>(() => (isAsset ? urls.get(src.slice(6)) : src));
  useEffect(() => {
    if (!isAsset) {
      setUrl(src);
      return;
    }
    let alive = true;
    assetUrl(src).then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [src, isAsset]);
  return url;
}
