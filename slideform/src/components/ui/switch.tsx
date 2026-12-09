"use client";

import * as RSwitch from "@radix-ui/react-switch";
import { useId } from "react";
import { cn } from "@/lib/cn";

export function Switch({
  checked,
  onCheckedChange,
  label,
  description,
  className,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  description?: string;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn("flex items-start justify-between gap-4", className)}>
      <label htmlFor={id} className="cursor-pointer">
        <span className="block text-sm text-fg">{label}</span>
        {description ? <span className="block text-xs text-muted">{description}</span> : null}
      </label>
      <RSwitch.Root
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        className="relative mt-0.5 h-5 w-9 shrink-0 rounded-full bg-surface-3 transition-colors duration-[var(--dur-2)] ease-out focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] data-[state=checked]:bg-accent"
      >
        <RSwitch.Thumb className="block size-4 translate-x-0.5 rounded-full bg-white shadow-sm transition-transform duration-[var(--dur-2)] ease-out data-[state=checked]:translate-x-[18px]" />
      </RSwitch.Root>
    </div>
  );
}
