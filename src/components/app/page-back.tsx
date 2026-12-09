"use client";

import { ArrowLeft } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { cn } from "@/lib/utils";

/** How many pages have been opened in this tab, so "Back" knows whether there is an earlier page of ours. */
let pagesOpened = 0;

/** Call once in each shell: counts page changes (including the first page). */
export function useTrackPages() {
  const pathname = usePathname();
  useEffect(() => {
    pagesOpened += 1;
  }, [pathname]);
}

/** The section a page belongs to, used when someone opened it directly: /app/messages/123 goes to /app/messages. */
function parentOf(pathname: string, home: string): string {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length <= 2) return home;
  return `/${parts.slice(0, -1).join("/")}`;
}

/** Pages with no earlier page, or with their own back control. */
function hidden(pathname: string, home: string, edit: boolean): boolean {
  if (pathname === home) return true;
  if (/^\/app\/messages\/[^/]+$/.test(pathname)) return true; // the chat has its own arrow in its header
  if (pathname === "/app/profile" && edit) return true; // the editor has its own arrow
  return false;
}

/**
 * One Back button for every page of the app. It returns to the page you came from, or to the page's
 * section when you opened it directly (from a link or a notification).
 */
export function PageBack({ home, className }: { home: string; className?: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  if (hidden(pathname, home, Boolean(params.get("edit") ?? params.get("tab")))) return null;
  return (
    <button
      type="button"
      aria-label="Go back"
      onClick={() => (pagesOpened > 1 ? router.back() : router.push(parentOf(pathname, home)))}
      className={cn("mb-3 -ml-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-semibold text-ink-muted transition hover:bg-ink/5 hover:text-ink", className)}
    >
      <ArrowLeft aria-hidden className="size-4" /> Back
    </button>
  );
}
