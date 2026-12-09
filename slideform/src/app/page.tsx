import Link from "next/link";
import { AppHeader } from "@/components/shell/app-header";

// Temporary entry page; the project dashboard arrives in stage 4.
export default function HomePage() {
  return (
    <>
      <AppHeader />
      <main id="main" className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6">
        <h1 className="text-xl font-semibold tracking-[-0.02em] sm:text-2xl">Презентации</h1>
        <p className="mt-2 max-w-xl text-muted">
          Каркас и дизайн-система готовы. Главная страница проектов появится на этапе 4.
        </p>
        <Link href="/dev/ui" className="mt-6 inline-block text-sm font-medium text-accent hover:underline">
          Открыть витрину компонентов →
        </Link>
      </main>
    </>
  );
}
