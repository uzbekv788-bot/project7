import { cn } from "@/lib/cn";

export function Kbd({
  children,
  inverted,
  className,
}: {
  children: React.ReactNode;
  inverted?: boolean;
  className?: string;
}) {
  return (
    <kbd
      className={cn(
        "inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[4px] px-1 font-sans text-[11px] font-medium",
        inverted ? "bg-white/15 text-inherit" : "border border-line bg-surface-2 text-muted",
        className,
      )}
    >
      {children}
    </kbd>
  );
}
