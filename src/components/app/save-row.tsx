"use client";

import { Check, Loader2, Save } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * The foot of an editable section. It reads "Saved" until something changes;
 * then it says so and stays in view while the person is still in that section.
 */
export function SaveRow({
  dirty,
  saving,
  onSave,
  label = "Save changes",
  blocked,
}: {
  dirty: boolean;
  saving: boolean;
  onSave: () => void;
  label?: string;
  /** Why the changes can't be saved yet. */
  blocked?: string | null;
}) {
  // Closing or reloading the tab would lose the changes, so the browser asks first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  return (
    <div className={cn("flex flex-wrap items-center gap-3", dirty && "sticky bottom-16 z-10 justify-between rounded-2xl border border-notice-line bg-notice p-3 shadow-lift lg:bottom-4")}>
      {dirty ? (
        <p role="status" className="text-sm font-semibold text-notice-ink">
          {blocked ?? "You haven't saved these changes."}
        </p>
      ) : null}
      <Button variant="accent" onClick={onSave} disabled={!dirty || saving || Boolean(blocked)}>
        {saving ? <Loader2 className="animate-spin" /> : dirty ? <Save /> : <Check />}
        {saving ? "Saving…" : dirty ? label : "Saved"}
      </Button>
    </div>
  );
}
