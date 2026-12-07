"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/cn";

type Theme = "dark" | "light";
const listeners = new Set<() => void>();

function readTheme(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function setTheme(theme: Theme) {
  if (theme === "light") document.documentElement.dataset.theme = "light";
  else delete document.documentElement.dataset.theme;
  try {
    localStorage.setItem("pickup-theme", theme);
  } catch {
    // Private mode: theme still applies for this session.
  }
  listeners.forEach((l) => l());
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    readTheme,
    () => "dark" as Theme,
  );

  return (
    <div className="grid grid-cols-2 gap-1 rounded-full bg-surface-2 p-1" role="radiogroup" aria-label="Tema">
      {(["dark", "light"] as const).map((option) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={theme === option}
          onClick={() => setTheme(option)}
          className={cn(
            "flex h-9 items-center justify-center gap-2 rounded-full text-sm font-semibold transition-colors",
            theme === option ? "bg-surface text-fg shadow-card" : "text-muted",
          )}
        >
          {option === "dark" ? <Moon className="size-4" /> : <Sun className="size-4" />}
          {option === "dark" ? "Escuro" : "Claro"}
        </button>
      ))}
    </div>
  );
}
