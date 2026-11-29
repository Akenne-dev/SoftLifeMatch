"use client";

import { FlaskConical, Loader2, Mail } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useMutation } from "urql";
import { Button } from "@/components/ui/button";
import { ErrorNotice, Field, Input } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { RequestPasswordResetMutation } from "@/graphql/documents/account";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [state, request] = useMutation(RequestPasswordResetMutation);
  const result = state.data?.requestPasswordReset;

  return (
    <div>
      <h1 className="font-display text-3xl font-extrabold text-plum">Reset your password</h1>
      <p className="mt-2 text-plum-muted">Enter your email and we&apos;ll send you a reset link.</p>
      {result ? (
        <div className="mt-8 space-y-4">
          <div role="status" className="rounded-2xl bg-mint p-4 text-sm text-mint-deep">
            {result.message}
          </div>
          {result.demoPreview ? (
            <div className="rounded-2xl border border-[#f0d58c] bg-[#fff8e6] p-4 text-sm text-[#6b4c00]">
              <p className="flex items-center gap-2 font-bold">
                <FlaskConical className="size-4" /> Demo mode: email isn&apos;t configured
              </p>
              <a href={result.demoPreview} className="mt-2 block break-all font-semibold underline">
                Open the reset link
              </a>
            </div>
          ) : null}
        </div>
      ) : (
        <form
          className="mt-8 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void request({ email });
          }}
        >
          <Field label="Email">{(p) => <Input {...p} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
          {state.error ? <ErrorNotice message={errorMessage(state.error)} /> : null}
          <Button type="submit" size="lg" className="w-full" disabled={state.fetching || !email}>
            {state.fetching ? <Loader2 className="animate-spin" /> : <Mail />} Send reset link
          </Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="font-semibold text-accent-ink hover:underline">
          Back to log in
        </Link>
      </p>
    </div>
  );
}
