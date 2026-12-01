"use client";

import { Heart, HeartCrack, UserMinus, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useMutation } from "urql";
import { Button } from "@/components/ui/button";
import { Badge, ConfirmDialog } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { UnmatchMutation } from "@/graphql/documents/connect";
import type { ConnectionMode } from "@/graphql/generated/graphql";
import { cn } from "@/lib/utils";

/** How two people are connected. There is only ever one way at a time. */
export function ConnectionBadge({ mode, className }: { mode: ConnectionMode; className?: string }) {
  const dating = mode === "DATING";
  return (
    <Badge tone={dating ? "coral" : "lavender"} className={cn("gap-1", className)}>
      {dating ? <Heart className="fill-current" /> : <Users />} {dating ? "Dating" : "Friends"}
    </Badge>
  );
}

/** "Undate" or "Unfriend", after asking to be sure. */
export function EndConnectionButton({ matchId, mode, name, onEnded }: { matchId: string; mode: ConnectionMode; name: string; onEnded: () => void }) {
  const [{ fetching }, unmatch] = useMutation(UnmatchMutation);
  const [open, setOpen] = useState(false);
  const dating = mode === "DATING";
  const label = dating ? "Undate" : "Unfriend";

  return (
    <>
      <Button variant="ghost" className="text-danger" onClick={() => setOpen(true)}>
        {dating ? <HeartCrack /> : <UserMinus />} {label}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`${label} ${name}?`}
        description={`The chat closes for you both and they aren't notified. Afterwards you can send each other a new request, ${dating ? "including a friend request" : "including to date"}.`}
        confirmLabel={label}
        busy={fetching}
        onConfirm={async () => {
          const res = await unmatch({ matchId });
          if (res.error) toast.error(errorMessage(res.error));
          else {
            setOpen(false);
            toast.success(dating ? `You're no longer dating ${name}` : `You and ${name} are no longer friends`);
            onEnded();
          }
        }}
      />
    </>
  );
}
