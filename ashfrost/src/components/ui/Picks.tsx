"use client";
import { useId } from "react";
import { audio } from "@/lib/audio";

export interface Option<T> { value: T; label: string; disabled?: boolean }

/** A radio group styled as cut-stone chips. Real inputs, so arrow keys and screen readers work. */
export default function Picks<T extends string | number>({ legend, options, value, onChange, hint, className = "" }: {
  legend: string; options: Option<T>[]; value: T; onChange: (v: T) => void; hint?: string; className?: string;
}) {
  const name = useId();
  return (
    <fieldset className={className}>
      <legend className="mb-2 font-bold text-bone">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.value} className="pick">
            <input type="radio" name={name} checked={o.value === value} disabled={o.disabled} onChange={() => { audio.play("select"); onChange(o.value); }} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
      {hint && <p className="mt-2 text-base text-dust">{hint}</p>}
    </fieldset>
  );
}
