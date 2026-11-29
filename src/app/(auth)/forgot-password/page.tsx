"use client";

import { Loader2, Mail } from "lucide-react";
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
      <h1 className="font-display text-3xl font-extrabold text-ink">Reset your password</h1>
      <p className="mt-2 text-ink-muted">Enter your email and we&apos;ll send you a reset link.</p>
      {result ? (
        <div className="mt-8 space-y-4">
          <div role="status" className={`rounded-2xl p-4 text-sm ${result.deliveryConfigured ? "bg-mint text-mint-deep" : "bg-notice text-notice-ink"}`}>
            {result.message}
          </div>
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
