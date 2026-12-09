"use client";

import * as RTabs from "@radix-ui/react-tabs";
import { cn } from "@/lib/cn";

export const Tabs = RTabs.Root;
export const TabsContent = RTabs.Content;

export function TabsList({ className, ...props }: RTabs.TabsListProps) {
  return <RTabs.List className={cn("flex gap-1 border-b border-line", className)} {...props} />;
}

export function TabsTrigger({ className, ...props }: RTabs.TabsTriggerProps) {
  return (
    <RTabs.Trigger
      className={cn(
        "relative -mb-px inline-flex h-9 items-center gap-1.5 border-b-2 border-transparent px-2.5 text-sm font-medium text-muted",
        "transition-colors duration-[var(--dur-1)] hover:text-fg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]",
        "data-[state=active]:border-fg data-[state=active]:text-fg [&_svg]:size-4",
        className,
      )}
      {...props}
    />
  );
}
