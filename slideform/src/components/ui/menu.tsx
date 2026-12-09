"use client";

import * as DM from "@radix-ui/react-dropdown-menu";
import * as CM from "@radix-ui/react-context-menu";
import { Check, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Kbd } from "./kbd";

const content =
  "anim-pop z-50 min-w-[200px] overflow-hidden rounded-md border border-line bg-surface p-1 shadow-pop focus:outline-none";
const item =
  "relative flex h-8 cursor-pointer select-none items-center gap-2 rounded-sm px-2 text-sm text-fg outline-none " +
  "data-[highlighted]:bg-surface-2 data-[disabled]:pointer-events-none data-[disabled]:opacity-40 [&_svg]:size-4 [&_svg]:text-muted";

type ItemProps = {
  icon?: ReactNode;
  shortcut?: string[];
  danger?: boolean;
  disabled?: boolean;
  onSelect?: () => void;
  children: ReactNode;
};

function ItemInner({ icon, shortcut, children }: Pick<ItemProps, "icon" | "shortcut" | "children">) {
  return (
    <>
      {icon}
      <span className="flex-1 truncate">{children}</span>
      {shortcut ? (
        <span className="ml-4 flex gap-0.5">
          {shortcut.map((k) => (
            <Kbd key={k}>{k}</Kbd>
          ))}
        </span>
      ) : null}
    </>
  );
}

/* ── Dropdown menu ─────────────────────────────────────────────── */
/** Non-modal by default: dialogs opened from a menu item must not inherit a locked page. */
export function Menu(props: DM.DropdownMenuProps) {
  return <DM.Root modal={false} {...props} />;
}
export const MenuTrigger = DM.Trigger;

export function MenuContent({ className, align = "end", ...props }: DM.DropdownMenuContentProps) {
  return (
    <DM.Portal>
      <DM.Content
        align={align}
        sideOffset={6}
        collisionPadding={12}
        className={cn(content, className)}
        {...props}
      />
    </DM.Portal>
  );
}

export function MenuItem({ danger, onSelect, disabled, ...rest }: ItemProps) {
  return (
    <DM.Item
      disabled={disabled}
      onSelect={onSelect}
      className={cn(item, danger && "text-danger [&_svg]:text-danger data-[highlighted]:bg-danger-soft")}
    >
      <ItemInner {...rest} />
    </DM.Item>
  );
}

export function MenuCheckboxItem({
  checked,
  onCheckedChange,
  children,
}: {
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
  children: ReactNode;
}) {
  return (
    <DM.CheckboxItem checked={checked} onCheckedChange={onCheckedChange} className={cn(item, "pl-7")}>
      <DM.ItemIndicator className="absolute left-2 inline-flex">
        <Check className="!text-accent" />
      </DM.ItemIndicator>
      {children}
    </DM.CheckboxItem>
  );
}

export function MenuSub({ label, icon, children }: { label: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <DM.Sub>
      <DM.SubTrigger className={cn(item, "data-[state=open]:bg-surface-2")}>
        {icon}
        <span className="flex-1">{label}</span>
        <ChevronRight />
      </DM.SubTrigger>
      <DM.Portal>
        <DM.SubContent sideOffset={4} className={content}>
          {children}
        </DM.SubContent>
      </DM.Portal>
    </DM.Sub>
  );
}

export function MenuSeparator() {
  return <DM.Separator className="-mx-1 my-1 h-px bg-line" />;
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return (
    <DM.Label className="px-2 pb-1 pt-1.5 text-2xs font-medium uppercase tracking-wide text-subtle">
      {children}
    </DM.Label>
  );
}

/* ── Context menu ──────────────────────────────────────────────── */
export const ContextMenu = CM.Root;
export const ContextMenuTrigger = CM.Trigger;

export function ContextMenuContent({ className, ...props }: CM.ContextMenuContentProps) {
  return (
    <CM.Portal>
      <CM.Content collisionPadding={12} className={cn(content, className)} {...props} />
    </CM.Portal>
  );
}

export function ContextMenuItem({ danger, onSelect, disabled, ...rest }: ItemProps) {
  return (
    <CM.Item
      disabled={disabled}
      onSelect={onSelect}
      className={cn(item, danger && "text-danger [&_svg]:text-danger data-[highlighted]:bg-danger-soft")}
    >
      <ItemInner {...rest} />
    </CM.Item>
  );
}

export function ContextMenuSeparator() {
  return <CM.Separator className="-mx-1 my-1 h-px bg-line" />;
}
