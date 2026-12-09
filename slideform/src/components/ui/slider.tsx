"use client";

import * as RSlider from "@radix-ui/react-slider";
import { cn } from "@/lib/cn";

export function Slider({
  value,
  onValueChange,
  onValueCommit,
  min = 0,
  max = 100,
  step = 1,
  label,
  className,
  formatValue,
  showValue = true,
}: {
  value: number;
  onValueChange: (value: number) => void;
  onValueCommit?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label: string;
  className?: string;
  formatValue?: (value: number) => string;
  showValue?: boolean;
}) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <RSlider.Root
        className="relative flex h-5 flex-1 touch-none select-none items-center"
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={(v) => onValueChange(v[0])}
        onValueCommit={(v) => onValueCommit?.(v[0])}
      >
        <RSlider.Track className="relative h-1 grow overflow-hidden rounded-full bg-surface-3">
          <RSlider.Range className="absolute h-full rounded-full bg-accent" />
        </RSlider.Track>
        <RSlider.Thumb
          aria-label={label}
          className="block size-4 rounded-full border border-line-strong bg-surface shadow-sm transition-[transform,box-shadow] duration-[var(--dur-1)] ease-out hover:scale-110 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] active:scale-95"
        />
      </RSlider.Root>
      {showValue ? (
        <span className="tnum w-10 text-right text-xs text-muted">
          {formatValue ? formatValue(value) : value}
        </span>
      ) : null}
    </div>
  );
}
