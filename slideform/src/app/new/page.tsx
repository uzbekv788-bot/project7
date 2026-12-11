import type { Metadata } from "next";
import { NewForm } from "@/components/new/new-form";

export const metadata: Metadata = { title: "Новая презентация" };

export default function NewPage() {
  return <NewForm />;
}
