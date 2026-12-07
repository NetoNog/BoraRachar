"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

/** Pill radio group that submits through a native radio input. */
export function ChoiceGroup<T extends string>({
  name,
  label,
  options,
  defaultValue,
  columns = 2,
}: {
  name: string;
  label: string;
  options: { value: T; label: string }[];
  defaultValue: T;
  columns?: 2 | 3 | 4 | 5;
}) {
  const [value, setValue] = useState<T>(defaultValue);
  const grid = { 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4", 5: "grid-cols-5" }[columns];

  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-semibold">{label}</legend>
      <div className={cn("grid gap-2", grid)}>
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              "flex h-11 cursor-pointer items-center justify-center rounded-full border px-3 text-center text-sm font-semibold transition-colors",
              "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand",
              value === o.value ? "border-brand bg-brand text-white" : "border-line bg-surface-2 text-fg",
            )}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => setValue(o.value)}
              className="sr-only"
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
