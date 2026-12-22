"use client";
import { useText } from "@/lib/storage";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useText().t.error;
  return (
    <div className="stage-fallback grid min-h-dvh place-content-center justify-items-start gap-5 px-6">
      <h1 className="text-5xl font-bold">{t.title}</h1>
      <p className="max-w-md text-dust">{t.text}</p>
      <button onClick={reset} className="btn btn-gold cut">{t.retry}</button>
    </div>
  );
}
