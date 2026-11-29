"use client";

import { Loader2, Mail } from "lucide-react";
import { toast } from "sonner";
import { useMutation } from "urql";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/graphql/client";
import { RequestEmailVerificationMutation } from "@/graphql/documents/account";

/** Shown on every screen until the member's email address is confirmed. */
export function EmailBanner({ email }: { email: string }) {
  const [state, request] = useMutation(RequestEmailVerificationMutation);
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-notice px-4 py-2 text-center text-sm font-medium text-notice-ink">
      <span className="flex items-center gap-2">
        <Mail className="size-4 shrink-0" /> Confirm your email: we use {email}. Check your inbox and spam folder.
      </span>
      <Button
        size="sm"
        variant="outline"
        disabled={state.fetching}
        onClick={async () => {
          const res = await request({});
          const r = res.data?.requestEmailVerification;
          if (res.error) toast.error(errorMessage(res.error));
          else if (r?.delivered) toast.success(r.message);
          else if (r) toast(r.message);
        }}
      >
        {state.fetching ? <Loader2 className="animate-spin" /> : null} Send the link again
      </Button>
    </div>
  );
}
