"use client";

import { Loader2, LogOut } from "lucide-react";
import { toast } from "sonner";
import { useClient, useMutation } from "urql";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/graphql/client";
import { LogoutMutation } from "@/graphql/documents/account";
import { disablePush } from "@/lib/push";
import { cn } from "@/lib/utils";
import { forgetIdleClock } from "./idle-logout";

/** Signs out and reloads the site, so nothing cached from this account stays in memory. */
export function LogoutButton({ className, compact = false, to = "/" }: { className?: string; compact?: boolean; to?: string }) {
  const [{ fetching }, logout] = useMutation(LogoutMutation);

  const client = useClient();

  async function signOut() {
    // This device must stop receiving the account's notifications.
    await disablePush(client).catch(() => undefined);
    const res = await logout({});
    if (res.error) toast.error(errorMessage(res.error));
    // A full page load on purpose: it empties the data cache.
    else {
      forgetIdleClock();
      window.location.assign(to);
    }
  }

  return (
    <Button variant="outline" size={compact ? "sm" : "md"} className={cn(compact && "px-3", className)} onClick={signOut} disabled={fetching} aria-label="Log out">
      {fetching ? <Loader2 className="animate-spin" /> : <LogOut />}
      <span className={cn(compact && "hidden sm:inline")}>Log out</span>
    </Button>
  );
}
