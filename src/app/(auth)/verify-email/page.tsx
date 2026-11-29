"use client";

import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import { useMutation } from "urql";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/graphql/client";
import { VerifyEmailMutation } from "@/graphql/documents/account";

function Verify() {
  const token = useSearchParams().get("token");
  const [state, verify] = useMutation(VerifyEmailMutation);
  const started = useRef(false);
  useEffect(() => {
    if (token && !started.current) {
      started.current = true;
      void verify({ token });
    }
  }, [token, verify]);

  if (!token) return <p className="text-plum-muted">This page needs the link from your confirmation email.</p>;
  if (state.fetching || (!state.data && !state.error))
    return (
      <p className="flex items-center gap-2 text-plum-muted">
        <Loader2 className="size-5 animate-spin" /> Confirming your email…
      </p>
    );
  if (state.error)
    return (
      <div className="text-center">
        <XCircle className="mx-auto size-12 text-danger" />
        <h1 className="mt-4 font-display text-2xl font-extrabold text-plum">That link didn&apos;t work</h1>
        <p className="mt-2 text-plum-muted">{errorMessage(state.error)}</p>
        <Button asChild className="mt-6">
          <Link href="/app/settings">Go to settings</Link>
        </Button>
      </div>
    );
  return (
    <div className="text-center">
      <CheckCircle2 className="mx-auto size-12 text-success" />
      <h1 className="mt-4 font-display text-2xl font-extrabold text-plum">Email confirmed</h1>
      <p className="mt-2 text-plum-muted">Thanks! Your email address is verified.</p>
      <Button asChild className="mt-6">
        <Link href="/app">Continue</Link>
      </Button>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <Verify />
    </Suspense>
  );
}
