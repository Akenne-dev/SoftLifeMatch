"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, LogIn, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useMutation } from "urql";
import { GoogleButton } from "@/components/app/google-button";
import { Button } from "@/components/ui/button";
import { ErrorNotice, Field, Input, PasswordInput } from "@/components/ui/primitives";
import { errorCode, errorMessage } from "@/graphql/client";
import { LoginMutation } from "@/graphql/documents/account";
import { loginSchema, type LoginValues } from "@/lib/validation";

function safeNext(next: string | null): string | null {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : null;
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [loginState, login] = useMutation(LoginMutation);
  const [codeAsked, setCodeAsked] = useState(false);
  const form = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "", twoFactorCode: "" } });

  function go(viewer: { onboardingCompleted: boolean; role: string }) {
    if (!viewer.onboardingCompleted) router.replace("/onboarding");
    else router.replace(next ?? (viewer.role === "USER" ? "/app" : "/admin"));
    router.refresh();
  }

  const onSubmit = form.handleSubmit(async (values) => {
    const res = await login({ input: values });
    if (errorCode(res.error) === "TWO_FACTOR_REQUIRED") setCodeAsked(true);
    if (res.data) go(res.data.login.viewer);
  });

  const busy = loginState.fetching;
  // When two-factor sign-in is on, the first try says so and a code box appears.
  const needsCode = codeAsked;
  const error = errorCode(loginState.error) === "TWO_FACTOR_REQUIRED" ? undefined : loginState.error;
  const problem = params.get("error");

  return (
    <div>
      <h1 className="font-display text-3xl font-extrabold text-ink">Welcome back</h1>
      <p className="mt-2 text-ink-muted">Log in to catch up with your people.</p>

      {problem ? (
        <div className="mt-6">
          <ErrorNotice
            message={
              problem === "google"
                ? "Google sign-in didn't finish. Please try again."
                : problem === "google-unavailable"
                  ? "Google sign-in isn't set up yet. Please use your email and password."
                  : "That link has expired. Please log in or request a new one."
            }
          />
        </div>
      ) : null}

      <GoogleButton />

      <form onSubmit={onSubmit} className="mt-8 space-y-4" noValidate>
        <Field label="Email" error={form.formState.errors.email?.message}>
          {(p) => <Input {...p} type="email" autoComplete="email" placeholder="you@example.com" {...form.register("email")} />}
        </Field>
        <Field label="Password" error={form.formState.errors.password?.message}>
          {(p) => <PasswordInput {...p} autoComplete="current-password" {...form.register("password")} />}
        </Field>
        {needsCode ? (
          <Field label="Authentication code" hint="From your authenticator app. Lost your phone? Use one of your recovery codes.">
            {(p) => <Input {...p} autoFocus inputMode="text" autoComplete="one-time-code" placeholder="123456" {...form.register("twoFactorCode")} />}
          </Field>
        ) : null}
        {needsCode && !error ? (
          <p className="flex items-center gap-2 rounded-xl bg-accent-soft px-3 py-2 text-sm text-accent-ink">
            <ShieldCheck className="size-4 shrink-0" /> Two-factor sign-in is on for this account.
          </p>
        ) : null}
        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-sm font-semibold text-accent-ink hover:underline">
            Forgot password?
          </Link>
        </div>
        {error ? <ErrorNotice message={errorMessage(error)} /> : null}
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <LogIn />} Log in
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-muted">
        New here?{" "}
        <Link href="/signup" className="font-semibold text-accent-ink hover:underline">
          Create an account
        </Link>
      </p>

    </div>
  );
}
