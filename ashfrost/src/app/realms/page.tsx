import type { Metadata } from "next";
import { Suspense } from "react";
import Realms from "@/components/Realms";
import { ownedArtwork } from "@/lib/artwork";
export const metadata: Metadata = { title: "Realms" };
export default function Page() { return <Suspense fallback={<div className="stage-fallback min-h-dvh" />}><Realms artwork={ownedArtwork()} /></Suspense>; }
