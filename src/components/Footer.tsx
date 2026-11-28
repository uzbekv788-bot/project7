"use client";

import { useApp } from "@/providers/AppProvider";

export function Footer() {
  const { t } = useApp();
  return (
    <footer className="text-muted px-4 pb-8 text-center text-xs">
      © {new Date().getFullYear()} SMM Spark · {t("footer.note")}
    </footer>
  );
}
