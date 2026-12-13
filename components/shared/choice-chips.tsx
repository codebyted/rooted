"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export function ChoiceChips({
  options,
  value,
  onChange,
  label,
  max,
}: {
  options: readonly string[];
  value: string[];
  onChange: (next: string[]) => void;
  label: string;
  max?: number;
}) {
  const toggle = (option: string) => {
    if (value.includes(option)) onChange(value.filter((v) => v !== option));
    else if (!max || value.length < max) onChange([...value, option]);
  };
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const selected = value.includes(option);
        return (
          <button
            key={option}
            type="button"
            aria-pressed={selected}
            onClick={() => toggle(option)}
            className={cn(
              "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-sm transition-colors",
              selected
                ? "border-forest bg-forest text-primary-foreground"
                : "border-input bg-card text-foreground hover:border-sage hover:bg-sage-soft/60",
            )}
          >
            {selected ? <Check className="size-3.5" aria-hidden="true" /> : null}
            {option}
          </button>
        );
      })}
    </div>
  );
}
