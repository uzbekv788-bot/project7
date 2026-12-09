"use client";

import * as RTooltip from "@radix-ui/react-tooltip";
import type { ReactNode } from "react";
import { Kbd } from "./kbd";

export const TooltipProvider = RTooltip.Provider;

export function Tooltip({
  content,
  shortcut,
  side = "bottom",
  children,
}: {
  content: ReactNode;
  shortcut?: string[];
  side?: "top" | "bottom" | "left" | "right";
  children: ReactNode;
}) {
  return (
    <RTooltip.Root>
      <RTooltip.Trigger asChild>{children}</RTooltip.Trigger>
      <RTooltip.Portal>
        <RTooltip.Content
          side={side}
          sideOffset={6}
          className="anim-pop z-50 flex items-center gap-2 rounded-sm bg-fg px-2 py-1 text-xs text-bg shadow-pop"
        >
          {content}
          {shortcut ? (
            <span className="flex gap-0.5 opacity-70">
              {shortcut.map((k) => (
                <Kbd key={k} inverted>
                  {k}
                </Kbd>
              ))}
            </span>
          ) : null}
        </RTooltip.Content>
      </RTooltip.Portal>
    </RTooltip.Root>
  );
}
