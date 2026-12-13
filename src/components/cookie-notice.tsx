"use client";

import { Cookie } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";

const KEY = "slm-cookie-choice";
const CHANGED = "slm-cookie-choice-change";

type Choice = "all" | "essential";

function read(): Choice | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "all" || v === "essential" ? v : null;
  } catch {
    return null;
  }
}
function subscribe(notify: () => void): () => void {
  window.addEventListener(CHANGED, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(CHANGED, notify);
    window.removeEventListener("storage", notify);
  };
}
// Browsers driven by test tools never see the banner, so it can't cover buttons in automated checks.
const hiddenForAutomation = () => typeof navigator !== "undefined" && navigator.webdriver === true;

/** What the person chose about cookies on this device, or null if they haven't yet. */
export function cookieChoice(): Choice | null {
  return typeof window === "undefined" ? null : read();
}

export function CookieNotice() {
  // Until the browser is ready (and on the server) nothing is shown, so there is no flash.
  const choice = useSyncExternalStore(
    subscribe,
    () => (hiddenForAutomation() ? "essential" : (read() ?? "ask")),
    () => "essential",
  );
  if (choice !== "ask") return null;

  function pick(value: Choice) {
    try {
      localStorage.setItem(KEY, value);
    } catch {
      // Private windows can refuse storage; the banner just comes back next visit.
    }
    window.dispatchEvent(new Event(CHANGED));
  }

  return (
    <div role="region" aria-label="Cookies" className="fixed inset-x-0 bottom-0 z-[60] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-4">
      <div className="theme-ivory mx-auto flex max-w-3xl flex-col gap-3 rounded-2xl border border-ink/15 p-4 shadow-lift sm:flex-row sm:items-center sm:gap-5">
        <Cookie aria-hidden className="hidden size-7 shrink-0 text-accent-ink sm:block" />
        <p className="text-sm text-ink">
          We use essential cookies to keep you signed in and remember your choices. Optional analytics stay off unless you switch them on, and we never sell your data.{" "}
          <Link href="/cookies" className="font-semibold underline">
            Cookie policy
          </Link>
        </p>
        <div className="flex shrink-0 gap-2">
          <Button variant="outline" size="sm" onClick={() => pick("essential")}>
            Essential only
          </Button>
          <Button variant="accent" size="sm" onClick={() => pick("all")}>
            Accept cookies
          </Button>
        </div>
      </div>
    </div>
  );
}
