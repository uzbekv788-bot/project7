import type { Metadata } from "next";
import { NewPlaceholder } from "./placeholder";

export const metadata: Metadata = { title: "Новая презентация" };

export default function NewPage() {
  return <NewPlaceholder />;
}
