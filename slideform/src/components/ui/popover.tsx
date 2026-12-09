"use client";

import * as RPopover from "@radix-ui/react-popover";
import { cn } from "@/lib/cn";

export const Popover = RPopover.Root;
export const PopoverTrigger = RPopover.Trigger;
export const PopoverClose = RPopover.Close;
export const PopoverAnchor = RPopover.Anchor;

export function PopoverContent({ className, sideOffset = 8, ...props }: RPopover.PopoverContentProps) {
  return (
    <RPopover.Portal>
      <RPopover.Content
        sideOffset={sideOffset}
        collisionPadding={12}
        className={cn(
          "anim-pop z-50 rounded-lg border border-line bg-surface p-3 shadow-pop focus:outline-none",
          className,
        )}
        {...props}
      />
    </RPopover.Portal>
  );
}
