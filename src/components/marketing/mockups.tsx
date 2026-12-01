import { cn } from "@/lib/utils";

/** Marks the interface previews on the landing page, which use example data. */
export function SampleLabel({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full bg-surface/80 px-2.5 py-1 text-[11px] font-semibold text-ink-muted backdrop-blur", className)}>
      Product preview · sample data
    </span>
  );
}
