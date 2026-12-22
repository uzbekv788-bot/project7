import type { Metadata } from "next";
import { Suspense } from "react";
import QuizPage from "@/components/quiz/QuizPage";
export const metadata: Metadata = { title: "Quiz" };
export default function Page() { return <Suspense><QuizPage /></Suspense>; }
