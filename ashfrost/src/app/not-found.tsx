"use client";
import Link from "next/link";
import { useText } from "@/lib/storage";

export default function NotFound() {
  const t = useText().t.notFound;
  return (
    <div className="stage-fallback grid min-h-dvh place-content-center justify-items-start gap-5 px-6">
      <h1 className="text-5xl font-bold">{t.title}</h1>
      <p className="max-w-md text-dust">{t.text}</p>
      <Link href="/" className="btn btn-gold cut">{t.back}</Link>
    </div>
  );
}
