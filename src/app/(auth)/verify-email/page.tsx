"use client";

import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import { useMutation, useQuery } from "urql";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/graphql/client";
import { AppShellQuery, VerifyEmailMutation } from "@/graphql/documents/account";

function Verify() {
  const token = useSearchParams().get("token");
  const router = useRouter();
  const [state, verify] = useMutation(VerifyEmailMutation);
  const [me] = useQuery({ query: AppShellQuery, requestPolicy: "network-only" });
  const started = useRef(false);
  useEffect(() => {
    if (token && !started.current) {
      started.current = true;
      void verify({ token });
    }
  }, [token, verify]);

  // Opened in the browser where they are already signed in: take them straight in.
  const confirmedId = state.data?.verifyEmail.id;
  const signedIn = Boolean(confirmedId && me.data?.me?.id === confirmedId);
  useEffect(() => {
    if (!signedIn) return;
    const timer = setTimeout(() => {
      router.replace("/app");
      router.refresh();
    }, 3000);
    return () => clearTimeout(timer);
  }, [signedIn, router]);

  if (!token) return <p className="text-ink-muted">This page needs the link from your confirmation email.</p>;
  if (state.fetching || (!state.data && !state.error) || me.fetching)
    return (
      <p className="flex items-center gap-2 text-ink-muted">
        <Loader2 className="size-5 animate-spin" /> Confirming your email…
      </p>
    );
  if (state.error)
    return (
      <div className="rounded-3xl border border-danger/30 bg-danger/5 p-6 text-center">
        <XCircle className="mx-auto size-12 text-danger" />
        <h1 className="mt-4 font-display text-2xl font-extrabold text-ink">That link didn&apos;t work</h1>
        <p className="mt-2 text-ink-muted">{errorMessage(state.error)}</p>
        <Button asChild className="mt-6">
          <Link href="/login">Go to log in</Link>
        </Button>
      </div>
    );
  return (
    <div role="status" className="rounded-3xl border border-success/30 bg-success/5 p-6 text-center">
      <CheckCircle2 className="mx-auto size-12 text-success" />
      <h1 className="mt-4 font-display text-2xl font-extrabold text-ink">Success</h1>
      <p className="mt-2 text-ink">Your account has been confirmed successfully. You can now proceed and sign in to your new account.</p>
      {signedIn ? (
        <>
          <p className="mt-2 text-sm text-ink-muted">Taking you to your account…</p>
          <Button asChild className="mt-5 w-full" variant="coral">
            <Link href="/app">Continue now</Link>
          </Button>
        </>
      ) : (
        <>
          <p className="mt-3 rounded-xl bg-success/15 px-3 py-2 text-sm text-ink">
            Signed up in another browser, like Safari? Go back to it. It carries on by itself, nothing more to do there.
          </p>
          <Button asChild className="mt-4 w-full" variant="outline">
            <Link href="/login">« Or sign in here</Link>
          </Button>
        </>
      )}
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
