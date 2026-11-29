"use client";

import { Check, Heart, Users } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { ProfileArt } from "@/components/ui/profile-art";
import { cn } from "@/lib/utils";
import { SampleLabel } from "./mockups";

/* ------------------------------------------------------------ Dating vs Friendship */
const MODE_COPY = {
  DATING: {
    label: "Dating Mode",
    tagline: "Romance, at your pace",
    points: ["Profiles filtered by relationship intentions", "Chemistry games and slow-dating prompts", "Connection Journey milestones", "Romantic gifts only between dating matches"],
    filters: ["Slow dating", "Serious", "Open to see", "Ages 24–32"],
    swatch: ["#E3B46B", "#F6E8DA", "#8A2334"],
  },
  FRIENDSHIP: {
    label: "Friendship & Activity Mode",
    tagline: "Your people, your plans",
    points: ["Shared interests and activity preferences first", "Join group activities and communities", "Friendship streaks and challenges", "No romantic gifts or advances"],
    filters: ["Gym buddies", "Concerts", "Book club", "Weekend explorers"],
    swatch: ["#CDBDFF", "#6FD3A6", "#6A4BD4"],
  },
} as const;

export function ModeDemo() {
  const [mode, setMode] = useState<"DATING" | "FRIENDSHIP">("DATING");
  const reduce = useReducedMotion();
  const c = MODE_COPY[mode];
  return (
    <div data-mode={mode}>
    <div className="theme-ivory rounded-[2rem] p-4 shadow-soft transition-colors sm:p-8">
      <div className="mx-auto flex w-fit rounded-full bg-ink/6 p-1.5" role="tablist" aria-label="Choose a mode to preview">
        {(["DATING", "FRIENDSHIP"] as const).map((m) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={cn("relative rounded-full px-5 py-2.5 text-sm font-bold transition-colors sm:px-7", mode === m ? "text-white" : "text-ink-muted hover:text-ink")}
          >
            {mode === m ? <motion.span layoutId="mode-pill" className="absolute inset-0 rounded-full bg-accent-strong" transition={{ type: "spring", duration: reduce ? 0 : 0.5 }} /> : null}
            <span className="relative flex items-center gap-2">
              {m === "DATING" ? <Heart className="size-4" /> : <Users className="size-4" />}
              {m === "DATING" ? "Dating" : "Friendship & Activities"}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-8 grid items-center gap-8 lg:grid-cols-2">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={mode} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? undefined : { opacity: 0, y: -12 }} transition={{ duration: 0.35 }}>
            <p className="text-sm font-bold uppercase tracking-wider text-accent-ink">{c.label}</p>
            <h3 className="mt-2 font-display text-3xl font-extrabold text-ink sm:text-4xl">{c.tagline}</h3>
            <ul className="mt-6 space-y-3">
              {c.points.map((p) => (
                <li key={p} className="flex items-start gap-3 text-ink">
                  <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-ink">
                    <Check className="size-3.5" />
                  </span>
                  {p}
                </li>
              ))}
            </ul>
            <div className="mt-6 flex items-center gap-2" aria-label="Mode colours">
              {c.swatch.map((s) => (
                <span key={s} className="size-7 rounded-full ring-2 ring-surface shadow-soft" style={{ background: s }} />
              ))}
              <span className="ml-2 text-sm text-ink-muted">Colours, filters and categories change with the mode.</span>
            </div>
          </motion.div>
        </AnimatePresence>

        <div className="rounded-[1.6rem] bg-accent-gradient p-5 transition-all duration-500 sm:p-6">
          <div className="rounded-2xl bg-surface/85 p-4 backdrop-blur">
            <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">Discovery filters</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {c.filters.map((f, i) => (
                <span key={f} className={cn("rounded-full px-3 py-1.5 text-sm font-semibold", i === 0 ? "bg-accent-strong text-white" : "bg-accent-soft text-accent-ink")}>
                  {f}
                </span>
              ))}
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {[0, 1, 2].map((i) => (
              <div key={`${mode}-${i}`} className="overflow-hidden rounded-2xl bg-surface shadow-soft">
                <ProfileArt seed={`${mode}-${i}-demo`} name={["Kemi", "Chidera", "Seun"][i]!} className="aspect-[3/4] w-full text-base" rounded="rounded-none" />
                <p className="truncate px-2 py-1.5 text-xs font-bold text-ink">{["Kemi", "Chidera", "Seun"][i]}</p>
              </div>
            ))}
          </div>
          <SampleLabel className="mt-4" />
        </div>
      </div>
    </div>
    </div>
  );
}
