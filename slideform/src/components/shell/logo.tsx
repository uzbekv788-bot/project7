import { cn } from "@/lib/cn";

/** Geometric mark: a slide frame with an offset block — no gradients, no sparkles. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-6", className)} aria-hidden>
      <rect
        x="2.75"
        y="5.75"
        width="18.5"
        height="12.5"
        rx="2.25"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <rect x="6" y="9" width="7" height="2" rx="1" fill="var(--accent)" />
      <rect x="6" y="13" width="11" height="1.5" rx="0.75" fill="currentColor" opacity="0.45" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-fg", className)}>
      <LogoMark />
      <span className="text-[15px] font-semibold tracking-[-0.01em]">Slideform</span>
    </span>
  );
}
