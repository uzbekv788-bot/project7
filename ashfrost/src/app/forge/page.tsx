import type { Metadata } from "next";
import Forge from "@/components/quiz/Forge";
export const metadata: Metadata = { title: "AI question forge" };
export default function Page() { return <Forge />; }
