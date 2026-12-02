"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";

/** Goes back to the page the visitor came from, or the home page when there isn't one. */
export function BackButton({ className }: { className?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
      className={"inline-flex items-center gap-1.5 rounded-full text-sm font-semibold text-ink-muted hover:text-ink " + (className ?? "")}
    >
      <ArrowLeft className="size-4" /> Back
    </button>
  );
}
