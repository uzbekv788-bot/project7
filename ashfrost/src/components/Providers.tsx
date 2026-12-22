"use client";
import { MotionConfig } from "framer-motion";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { openWithMusic } from "@/lib/music";
import { useText } from "@/lib/storage";

export default function Providers({ children }: { children: React.ReactNode }) {
  const { lang, t } = useText();
  const path = usePathname();
  useEffect(() => { void openWithMusic(); }, []);
  useEffect(() => {
    const page = t.nav[path.slice(1) as keyof typeof t.nav];
    const title = page ? `${page} | Ashfrost` : t.title;
    const apply = () => { if (document.title !== title) document.title = title; };
    document.documentElement.lang = lang;
    apply();
    // Next.js writes the English title after a navigation, so keep ours on top.
    const watch = new MutationObserver(apply);
    watch.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => watch.disconnect();
  }, [lang, t, path]);
  return <MotionConfig reducedMotion="user" transition={{ duration: 0.45, ease: [0.2, 0.7, 0.2, 1] }}>{children}</MotionConfig>;
}
