import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface MarqueeItem {
  key: string;
  label: string;
  description?: string;
  /** An emoji, or an <img> or <svg>. */
  icon: ReactNode;
  /** Friendship and activity cards carry a sage tint. */
  social?: boolean;
}

/** Each row starts at a different card, so the rows don't line up. */
function startingAt<T>(items: T[], offset: number): T[] {
  const n = offset % items.length;
  return [...items.slice(n), ...items.slice(0, n)];
}

/**
 * Endless horizontal tickers in pure CSS (see "Marquee" in globals.css). Rows
 * alternate direction: the first moves left to right, the next right to left.
 *
 * Each row renders its list twice, side by side, and slides by exactly one
 * list's width before starting over, so the loop has no gap or jump. It keeps
 * moving under the pointer. Visitors who ask for reduced motion get the cards
 * laid out still, once.
 */
export function Marquee({ items, rows = 3, secondsPerItem = 5.5 }: { items: MarqueeItem[]; rows?: number; secondsPerItem?: number }) {
  return (
    <div className="marquee">
      {Array.from({ length: rows }, (_, row) => (
        // Every row holds the same cards, so screen readers only hear the first.
        <div key={row} className={cn("marquee-row", row > 0 && "marquee-extra")} aria-hidden={row > 0 || undefined}>
          <div
            className="marquee-track"
            data-direction={row % 2 === 0 ? "right" : "left"}
            // The middle row is a touch slower, so the rows never move in step.
            style={{ animationDuration: `${items.length * (secondsPerItem + (row % 2))}s` }}
          >
            {[false, true].map((copy) => (
              <ul key={String(copy)} className={cn("marquee-list", copy && "marquee-copy")} aria-hidden={copy || undefined}>
                {startingAt(items, row * 2).map((item) => (
                  <li key={item.key} className="theme-ivory flex w-64 shrink-0 items-center gap-3 rounded-2xl border border-ink/12 px-4 py-3 transition-colors duration-300 hover:border-coral-deep/60 sm:w-[22rem]">
                    <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl text-[1.7rem] leading-none [&>img]:size-6 [&>svg]:size-6", item.social ? "bg-sage-soft" : "bg-surface-muted")} aria-hidden>
                      {item.icon}
                    </span>
                    <span className="min-w-0">
                      <h3 className="font-display text-sm font-bold text-ink sm:text-base">{item.label}</h3>
                      {item.description ? <p className="mt-0.5 text-xs leading-snug text-ink-muted">{item.description}</p> : null}
                    </span>
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
