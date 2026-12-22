"use client";
import { useText } from "@/lib/storage";

export default function Loading() {
  return <div className="stage-fallback grid min-h-dvh place-items-center" role="status"><p className="text-dust">{useText().t.loading}</p></div>;
}
