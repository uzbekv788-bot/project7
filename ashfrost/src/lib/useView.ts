"use client";
import { useSearchParams } from "next/navigation";
import { audio } from "./audio";

/** Keeps the selected item in the URL, so links, refresh and the back button all work. */
export function useView<T extends { id: string }>(items: T[]) {
  const id = useSearchParams().get("view");
  const index = Math.max(0, items.findIndex((x) => x.id === id));
  const select = (next: string) => { audio.play("open"); window.history.pushState(null, "", `?view=${next}`); };
  return { item: items[index], index, select, step: (d: number) => select(items[(index + d + items.length) % items.length].id) };
}
