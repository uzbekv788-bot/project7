import type { Metadata } from "next";
import { RunView } from "@/components/new/run-view";

export const metadata: Metadata = { title: "Создание презентации" };

export default function RunPage() {
  return <RunView />;
}
