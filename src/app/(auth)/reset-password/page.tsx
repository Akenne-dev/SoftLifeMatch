"use client";

import { KeyRound, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useMutation } from "urql";
import { Button } from "@/components/ui/button";
import { ErrorNotice, Field, PasswordInput } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { ResetPasswordMutation } from "@/graphql/documents/account";
import { passwordSchema } from "@/lib/validation";

function ResetForm() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [state, reset] = useMutation(ResetPasswordMutation);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = passwordSchema.safeParse(password);
    if (!parsed.success) return setLocalError(parsed.error.issues[0]!.message);
    if (password !== confirm) return setLocalError("The passwords don't match.");
    setLocalError(null);
    const res = await reset({ token, newPassword: password });
    if (res.data?.resetPassword) {
      router.replace("/app");
      router.refresh();
    }
  }

  return (
    <div>
      <h1 className="font-display text-3xl font-extrabold text-plum">Choose a new password</h1>
      <form onSubmit={submit} className="mt-8 space-y-4">
        <Field label="New password" hint="At least 10 characters, with a letter and a number.">
          {(p) => <PasswordInput {...p} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
        </Field>
        <Field label="Confirm password">{(p) => <PasswordInput {...p} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />}</Field>
        {localError || state.error ? <ErrorNotice message={localError ?? errorMessage(state.error)} /> : null}
        <Button type="submit" size="lg" className="w-full" disabled={state.fetching || !token}>
          {state.fetching ? <Loader2 className="animate-spin" /> : <KeyRound />} Save password
        </Button>
        {!token ? <p className="text-sm text-danger">This page needs a reset link. Request one from the forgot-password page.</p> : null}
      </form>
      <p className="mt-6 text-center text-sm">
        <Link href="/forgot-password" className="font-semibold text-accent-ink hover:underline">
          Request a new link
        </Link>
      </p>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}
