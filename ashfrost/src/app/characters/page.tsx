import type { Metadata } from "next";
import { Suspense } from "react";
import Characters from "@/components/Characters";
import { ownedArtwork } from "@/lib/artwork";
export const metadata: Metadata = { title: "Characters" };
export default function Page() { return <Suspense fallback={<div className="stage-fallback min-h-dvh" />}><Characters artwork={ownedArtwork()} /></Suspense>; }
