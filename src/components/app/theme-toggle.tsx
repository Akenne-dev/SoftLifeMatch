"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { isDark, setTheme, storedTheme, subscribeTheme, type ThemeChoice } from "@/lib/theme";
import { cn } from "@/lib/utils";

/** The quick sun/moon switch in the header. */
export function ThemeButton({ className }: { className?: string }) {
  const dark = useSyncExternalStore(subscribeTheme, isDark, () => false);
  return (
    <Button variant="ghost" size="icon" className={className} aria-label={dark ? "Switch to light theme" : "Switch to dark theme"} onClick={() => setTheme(dark ? "light" : "dark")}>
      {dark ? <Sun /> : <Moon />}
    </Button>
  );
}

const CHOICES = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "Same as my phone", icon: Monitor },
] as const;

/** The full choice, in Settings. */
export function ThemePicker() {
  const choice = useSyncExternalStore<ThemeChoice>(subscribeTheme, storedTheme, () => "light");
  return (
    <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Appearance">
      {CHOICES.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={choice === value}
          onClick={() => setTheme(value)}
          className={cn("flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-bold transition", choice === value ? "border-accent-strong bg-accent-strong text-white" : "border-ink/15 bg-surface text-ink hover:border-ink/35")}
        >
          <Icon className="size-4" /> {label}
        </button>
      ))}
    </div>
  );
}
