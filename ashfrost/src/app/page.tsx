import { ownedArtwork } from "@/lib/artwork";
import type { Metadata } from "next";
import Home from "@/components/Home";
import { ARCHIVE } from "@/lib/data/archive";
import { DIFFICULTIES, GAME_IDS, THEMES } from "@/lib/types";

export const metadata: Metadata = { title: { absolute: "Ashfrost: the unofficial God of War quiz" } };

export default function Page() {
  return <Home counts={[ARCHIVE.length, GAME_IDS.length, THEMES.length, DIFFICULTIES.length]} artwork={ownedArtwork()} />;
}
