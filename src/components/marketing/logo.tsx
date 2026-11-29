import { cn } from "@/lib/utils";

/** Wordmark with an original two-hearts-as-speech-bubbles mark. */
export function Logo({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <svg viewBox="0 0 40 40" className="size-9" aria-hidden>
        <rect width="40" height="40" rx="12" fill={inverted ? "#FDF0EE" : "#6A1626"} />
        <path d="M14.5 12c-3 0-5 2.2-5 5 0 4.6 5.3 7.9 7.8 9.6.5.3 1 .3 1.4 0 .4-.3.9-.6 1.4-1-1.7-1.6-3.2-3.8-3.2-6.4 0-2.6 1.4-4.8 3.6-5.9A5.1 5.1 0 0 0 14.5 12Z" fill="#C8B6FF" />
        <path d="M25.5 14c-1.6 0-3 .8-3.8 2-.8-1.2-2.2-2-3.8-2-2.6 0-4.4 2-4.4 4.6 0 4.2 4.9 7.3 7.2 8.9.6.4 1.4.4 2 0 2.3-1.6 7.2-4.7 7.2-8.9 0-2.6-1.8-4.6-4.4-4.6Z" fill="#E3B46B" />
        <circle cx="29.5" cy="27.5" r="2.5" fill={inverted ? "#6A1626" : "#FDF0EE"} />
      </svg>
      <span className={cn("font-display text-[19px] font-extrabold tracking-tight", "text-ink")}>
        SoftLife<span className="logo-accent text-coral">Match</span>
      </span>
    </span>
  );
}
