import Link from "next/link";
import { AppHeader } from "@/components/shell/app-header";

export default function NotFound() {
  return (
    <>
      <AppHeader />
      <main id="main" className="mx-auto flex max-w-[1280px] flex-col items-start px-4 py-24 sm:px-6">
        <p className="tnum text-sm text-subtle">404</p>
        <h1 className="mt-2 text-xl font-semibold tracking-[-0.02em]">Страница не найдена</h1>
        <p className="mt-2 max-w-md text-muted">Возможно, презентация была удалена или ссылка устарела.</p>
        <Link
          href="/"
          className="mt-6 inline-flex h-9 items-center rounded-md bg-accent px-3.5 text-sm font-medium text-accent-fg transition-colors hover:bg-accent-hover"
        >
          К проектам
        </Link>
      </main>
    </>
  );
}
