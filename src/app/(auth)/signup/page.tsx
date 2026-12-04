"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2, MailCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useClient, useMutation } from "urql";
import { GoogleButton } from "@/components/app/google-button";
import { Button } from "@/components/ui/button";
import { ErrorNotice, Field, Input, PasswordInput } from "@/components/ui/primitives";
import { errorMessage, fieldErrors } from "@/graphql/client";
import { AppShellQuery, RegisterMutation } from "@/graphql/documents/account";
import { registerSchema, signupFormSchema, type SignupFormValues } from "@/lib/validation";

export default function SignupPage() {
  const router = useRouter();
  const [state, register] = useMutation(RegisterMutation);
  // After an email sign-up: whether they are already signed in, or must confirm first.
  const [created, setCreated] = useState<{ signedIn: boolean } | null>(null);
  const form = useForm<SignupFormValues>({
    resolver: zodResolver(signupFormSchema),
    defaultValues: { email: "", password: "", confirmPassword: "", displayName: "", dateOfBirth: "", referralCode: "", acceptTerms: false as unknown as true },
  });
  const serverFields = fieldErrors(state.error);

  // The confirmation link may open in a different browser (some email apps always use Chrome).
  // So this page keeps watching, and carries on by itself as soon as the email is confirmed.
  const client = useClient();
  const [confirmed, setConfirmed] = useState(false);
  const watching = Boolean(created?.signedIn);
  useEffect(() => {
    if (!watching) return;
    let stop = false;
    async function check() {
      const res = await client.query(AppShellQuery, {}, { requestPolicy: "network-only" }).toPromise();
      if (!stop && res.data?.me?.emailVerified) {
        setConfirmed(true);
        setTimeout(() => {
          router.replace("/onboarding");
          router.refresh();
        }, 1800);
      }
    }
    const timer = setInterval(() => void check(), 4000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [watching, client, router]);

  const onSubmit = form.handleSubmit(async (formValues) => {
    const values = registerSchema.parse(formValues); // drops confirmPassword
    const res = await register({ input: { ...values, referralCode: values.referralCode || null } });
    if (!res.data) return;
    setCreated({ signedIn: !res.data.register.requiresEmailConfirmation });
  });

  if (created) {
    return (
      <div role="status" className="rounded-3xl border border-success/30 bg-success/5 p-6 text-center">
        <MailCheck className="mx-auto size-12 text-success" />
        <h1 className="mt-4 font-display text-2xl font-extrabold text-ink">Account created</h1>
        <p className="mt-3 text-ink">
          Your account has been created successfully. We have sent a confirmation email to your email address. Please follow the instructions in the confirmation email in order to activate your account.
        </p>
        {confirmed ? (
          <p className="mt-3 rounded-xl bg-success/15 px-3 py-2 font-semibold text-ink">Email confirmed ✔ Taking you in…</p>
        ) : (
          <p className="mt-2 text-sm text-ink-muted">
            Can&apos;t find it? Check your spam folder. If the link opens in another browser, just come back to this page. It continues by itself once your email is confirmed.
          </p>
        )}
        {created.signedIn ? (
          <Button
            className="mt-5 w-full"
            variant="coral"
            onClick={() => {
              router.replace("/onboarding");
              router.refresh();
            }}
          >
            Continue to set up your profile
          </Button>
        ) : (
          <Button asChild className="mt-5 w-full" variant="outline">
            <Link href="/login">Back to log in</Link>
          </Button>
        )}
      </div>
    );
  }

  return (
    <div>
      <h1 className="font-display text-3xl font-extrabold text-ink">Find your vibe</h1>
      <p className="mt-2 text-ink-muted">Create your account. It takes about a minute.</p>
      <GoogleButton />
      <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
        <Field label="What should we call you?" error={form.formState.errors.displayName?.message ?? serverFields.displayName}>
          {(p) => <Input {...p} autoComplete="given-name" placeholder="Your first name" {...form.register("displayName")} />}
        </Field>
        <Field label="Email" error={form.formState.errors.email?.message ?? serverFields.email}>
          {(p) => <Input {...p} type="email" autoComplete="email" placeholder="you@example.com" {...form.register("email")} />}
        </Field>
        <Field label="Password" hint="At least 10 characters, with a letter and a number." error={form.formState.errors.password?.message ?? serverFields.password}>
          {(p) => <PasswordInput {...p} autoComplete="new-password" {...form.register("password")} />}
        </Field>
        <Field label="Confirm password" error={form.formState.errors.confirmPassword?.message}>
          {(p) => <PasswordInput {...p} autoComplete="new-password" {...form.register("confirmPassword")} />}
        </Field>
        <Field label="Date of birth" hint="You must be 18 or older. Only your age is shown, never your birthday." error={form.formState.errors.dateOfBirth?.message ?? serverFields.dateOfBirth}>
          {(p) => <Input {...p} type="date" {...form.register("dateOfBirth")} />}
        </Field>
        <Field label="Referral code (optional)" error={form.formState.errors.referralCode?.message}>
          {(p) => <Input {...p} autoComplete="off" placeholder="e.g. SLM1A2B3C4D" {...form.register("referralCode")} />}
        </Field>
        <div className="space-y-1.5">
          <label className="flex items-start gap-3 text-sm text-ink">
            <input type="checkbox" className="mt-0.5 size-5 rounded-md accent-[var(--accent-strong)]" {...form.register("acceptTerms")} />
            <span>
              I&apos;m 18 or older and I agree to the{" "}
              <Link href="/terms" className="font-semibold underline" target="_blank">
                Terms
              </Link>
              ,{" "}
              <Link href="/privacy" className="font-semibold underline" target="_blank">
                Privacy policy
              </Link>{" "}
              and{" "}
              <Link href="/community-guidelines" className="font-semibold underline" target="_blank">
                Community guidelines
              </Link>
              .
            </span>
          </label>
          {form.formState.errors.acceptTerms ? (
            <p role="alert" className="text-sm font-medium text-danger">
              {form.formState.errors.acceptTerms.message}
            </p>
          ) : null}
        </div>
        {state.error ? <ErrorNotice message={errorMessage(state.error)} /> : null}
        <Button type="submit" size="lg" variant="coral" className="w-full" disabled={state.fetching}>
          {state.fetching ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Create account
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-accent-ink hover:underline">
          Log in
        </Link>
      </p>
    </div>
  );
}
