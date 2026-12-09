"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AppHeader } from "@/components/shell/app-header";
import { Button } from "@/components/ui";
import { createDemoDeck } from "@/store/factory";
import { useProjects } from "@/store/projects";

// Temporary: the creation screen (prompt, text, files, streaming) arrives in stage 6.
export function NewPlaceholder() {
  const router = useRouter();
  const add = useProjects((s) => s.add);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <AppHeader />
      <main id="main" className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6">
        <h1 className="text-xl font-semibold tracking-[-0.02em]">Новая презентация</h1>
        <p className="mt-2 max-w-xl text-muted">
          Экран создания по промпту, тексту и файлам появится на этапе 6.
        </p>
        <Button
          className="mt-6"
          variant="primary"
          loading={busy}
          onClick={async () => {
            setBusy(true);
            const deck = await add(await createDemoDeck("ru", "editorial"));
            router.push(`/p/${deck.id}`);
          }}
        >
          Создать пример
        </Button>
      </main>
    </>
  );
}
