import type { Metadata } from "next";
import { Gallery } from "./gallery";

export const metadata: Metadata = { title: "Галерея макетов" };

export default function GalleryPage() {
  return <Gallery />;
}
