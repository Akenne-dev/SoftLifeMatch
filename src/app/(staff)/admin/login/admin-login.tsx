"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, LogIn, ShieldAlert, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { useMutation, useQuery } from "urql";
import { GoogleButton } from "@/components/app/google-button";
import { LogoutButton } from "@/components/app/logout-button";
import { Button } from "@/components/ui/button";
import { ErrorNotice, Field, Input, PasswordInput, Spinner } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { AppShellQuery, LoginMutation } from "@/graphql/documents/account";
import { loginSchema, type LoginValues } from "@/lib/validation";

/** Only ever returns to an admin screen. */
function adminDestination(next: string | null): string {
  return next && /^\/admin(\/[a-z-]+)*$/.test(next) && next !== "/admin/login" ? next : "/admin";
}

export function AdminLogin() {
  const router = useRouter();
  const params = useSearchParams();
  const destination = adminDestination(params.get("next"));
  const [{ data, fetching, error: checkError }] = useQuery({ query: AppShellQuery, requestPolicy: "network-only" });
  const [loginState, login] = useMutation(LoginMutation);
  const form = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });
  const me = data?.me;
  const isStaff = Boolean(me && me.role !== "USER");

  useEffect(() => {
    if (isStaff) router.replace(destination);
  }, [isStaff, destination, router]);

  const onSubmit = form.handleSubmit(async (values) => {
    const res = await login({ input: values });
    // A full page load, so nothing cached from an earlier account is shown.
    if (res.data) window.location.assign(destination);
  });

  if ((!data && !checkError) || (fetching && !data) || isStaff) return <div className="grid place-items-center py-10"><Spinner /></div>;

  if (me) {
    return (
      <div className="text-center">
        <ShieldAlert className="mx-auto size-10 text-accent-ink" />
        <h1 className="mt-3 font-display text-2xl font-extrabold text-ink">No admin access</h1>
        <p className="mt-2 break-words text-ink-muted">
          You&apos;re signed in as <span className="font-semibold text-ink">{me.email}</span>.
        </p>
        <p className="mt-3 text-sm text-ink-muted">
          {me.emailVerified
            ? "This email isn't on the admin list. The site owner adds admin emails in the server settings."
            : "This email isn't confirmed yet. Admin access needs a confirmed email: open the link we emailed you, or log out and use Continue with Google with this address."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <LogoutButton to="/admin/login" />
          <Button asChild>
            <Link href="/app">Back to the app</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1 className="flex items-center gap-2 font-display text-2xl font-extrabold text-ink">
        <ShieldCheck className="size-6 text-accent-ink" /> Staff sign in
      </h1>
      <p className="mt-2 text-sm text-ink-muted">For the SoftLifeMatch team. Use an account whose email is on the admin list.</p>

      {params.get("error") ? (
        <div className="mt-5">
          <ErrorNotice message={params.get("error") === "google-unavailable" ? "Google sign-in isn't set up yet. Please use your email and password." : "Google sign-in didn't finish. Please try again."} />
        </div>
      ) : null}

      <GoogleButton forAdmin />

      <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
        <Field label="Email" error={form.formState.errors.email?.message}>
          {(p) => <Input {...p} type="email" autoComplete="email" {...form.register("email")} />}
        </Field>
        <Field label="Password" error={form.formState.errors.password?.message}>
          {(p) => <PasswordInput {...p} autoComplete="current-password" {...form.register("password")} />}
        </Field>
        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-sm font-semibold text-accent-ink hover:underline">
            Forgot password?
          </Link>
        </div>
        {loginState.error ? <ErrorNotice message={errorMessage(loginState.error)} /> : null}
        <Button type="submit" size="lg" className="w-full" disabled={loginState.fetching}>
          {loginState.fetching ? <Loader2 className="animate-spin" /> : <LogIn />} Sign in
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-ink-muted">
        No account yet?{" "}
        <Link href="/signup" className="font-semibold text-accent-ink hover:underline">
          Create one
        </Link>
        , then come back here.
      </p>
    </div>
  );
}
