"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { FlaskConical, Loader2, LogIn } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { useMutation, useQuery } from "urql";
import { Button } from "@/components/ui/button";
import { ErrorNotice, Field, Input, PasswordInput } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { AppConfigQuery, DemoLoginMutation, LoginMutation } from "@/graphql/documents/account";
import { loginSchema, type LoginValues } from "@/lib/validation";

function safeNext(next: string | null): string | null {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : null;
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [{ data: config }] = useQuery({ query: AppConfigQuery, requestPolicy: "cache-first" });
  const [loginState, login] = useMutation(LoginMutation);
  const [demoState, demoLogin] = useMutation(DemoLoginMutation);
  const form = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });

  function go(viewer: { onboardingCompleted: boolean; role: string }) {
    if (!viewer.onboardingCompleted) router.replace("/onboarding");
    else router.replace(next ?? (viewer.role === "USER" ? "/app" : "/admin"));
    router.refresh();
  }

  const onSubmit = form.handleSubmit(async (values) => {
    const res = await login({ input: values });
    if (res.data) go(res.data.login.viewer);
  });

  async function tryDemo(account: string) {
    const res = await demoLogin({ account });
    if (res.data) go(res.data.demoLogin.viewer);
  }

  const busy = loginState.fetching || demoState.fetching;
  const error = loginState.error ?? demoState.error;

  return (
    <div>
      <h1 className="font-display text-3xl font-extrabold text-plum">Welcome back</h1>
      <p className="mt-2 text-plum-muted">Log in to catch up with your people.</p>

      {params.get("error") === "link" ? <div className="mt-6"><ErrorNotice message="That link has expired. Please log in or request a new one." /></div> : null}

      <form onSubmit={onSubmit} className="mt-8 space-y-4" noValidate>
        <Field label="Email" error={form.formState.errors.email?.message}>
          {(p) => <Input {...p} type="email" autoComplete="email" placeholder="you@example.com" {...form.register("email")} />}
        </Field>
        <Field label="Password" error={form.formState.errors.password?.message}>
          {(p) => <PasswordInput {...p} autoComplete="current-password" {...form.register("password")} />}
        </Field>
        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-sm font-semibold text-accent-ink hover:underline">
            Forgot password?
          </Link>
        </div>
        {error ? <ErrorNotice message={errorMessage(error)} /> : null}
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {loginState.fetching ? <Loader2 className="animate-spin" /> : <LogIn />} Log in
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-plum-muted">
        New here?{" "}
        <Link href="/signup" className="font-semibold text-accent-ink hover:underline">
          Create an account
        </Link>
      </p>

      {config?.appConfig.demoMode && config.appConfig.demoAccounts.length > 0 ? (
        <section aria-labelledby="demo-title" className="mt-10 rounded-[var(--radius-card)] border border-[#f0d58c] bg-[#fff8e6] p-5">
          <h2 id="demo-title" className="flex items-center gap-2 font-display font-bold text-[#6b4c00]">
            <FlaskConical className="size-4" /> Demo mode
          </h2>
          <p className="mt-1 text-sm text-[#6b4c00]">
            This is a demonstration environment with fictional, seeded data. Try it with a demo account:
          </p>
          <div className="mt-4 grid gap-2">
            {config.appConfig.demoAccounts.map((a) => (
              <Button key={a.email} variant="outline" className="justify-between" disabled={busy} onClick={() => tryDemo(a.label.startsWith("Admin") ? "admin" : a.label.startsWith("Moderator") ? "moderator" : "member")}>
                <span>{a.label}</span>
                <span className="truncate text-xs font-normal text-plum-muted">{a.email}</span>
              </Button>
            ))}
          </div>
          <p className="mt-3 text-xs text-[#6b4c00]">Demo password for all accounts: {config.appConfig.demoAccounts[0]?.password}</p>
        </section>
      ) : null}
    </div>
  );
}
