"use client";

import { Loader2, LogOut } from "lucide-react";
import { toast } from "sonner";
import { useMutation } from "urql";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/graphql/client";
import { LogoutMutation } from "@/graphql/documents/account";
import { cn } from "@/lib/utils";

/** Signs out and reloads the site, so nothing cached from this account stays in memory. */
export function LogoutButton({ className, compact = false }: { className?: string; compact?: boolean }) {
  const [{ fetching }, logout] = useMutation(LogoutMutation);

  async function signOut() {
    const res = await logout({});
    if (res.error) toast.error(errorMessage(res.error));
    // A full page load on purpose: it empties the data cache.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    else window.location.assign("/");
  }

  return (
    <Button variant="outline" size={compact ? "sm" : "md"} className={cn(compact && "px-3", className)} onClick={signOut} disabled={fetching} aria-label="Log out">
      {fetching ? <Loader2 className="animate-spin" /> : <LogOut />}
      <span className={cn(compact && "hidden sm:inline")}>Log out</span>
    </Button>
  );
}
