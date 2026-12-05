"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { MessageCircle, X } from "lucide-react";
import { ChatPanel } from "./ChatPanel";

const EASE = [0.22, 1, 0.36, 1] as const;

export function ChatWidget({ greeting, suggestions }: { greeting: string; suggestions: string[] }) {
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-3 md:bottom-6 md:right-6">
      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Чат с ассистентом"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.28, ease: EASE }}
            style={{ transformOrigin: "bottom right" }}
            className="h-[min(600px,calc(100svh-104px))] w-[calc(100vw-32px)] overflow-hidden rounded-[4px] border border-line bg-card shadow-float sm:w-[384px]"
          >
            <ChatPanel
              greeting={greeting}
              suggestions={suggestions}
              onClose={() => setOpen(false)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? "Свернуть чат" : "Открыть чат с ассистентом"}
        initial={reduce ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: EASE, delay: 0.6 }}
        whileTap={{ scale: 0.97 }}
        className="flex h-14 items-center justify-center gap-2.5 rounded-[4px] bg-accent px-4 sm:pl-4 sm:pr-5 text-[15px] font-medium text-white shadow-float transition-colors duration-150 hover:bg-accent-strong"
        data-testid="chat-launcher"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={open ? "x" : "m"}
            initial={{ opacity: 0, rotate: -30 }}
            animate={{ opacity: 1, rotate: 0 }}
            exit={{ opacity: 0, rotate: 30 }}
            transition={{ duration: 0.15 }}
          >
            {open ? (
              <X size={20} strokeWidth={1.5} />
            ) : (
              <MessageCircle size={20} strokeWidth={1.5} />
            )}
          </motion.span>
        </AnimatePresence>
        <span className="sr-only sm:not-sr-only">{open ? "Свернуть" : "Спросить мастера"}</span>
      </motion.button>
    </div>
  );
}
