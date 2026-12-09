import type { Metadata } from "next";
import { Showcase } from "./showcase";

export const metadata: Metadata = { title: "Витрина компонентов" };

export default function DevUiPage() {
  return <Showcase />;
}
