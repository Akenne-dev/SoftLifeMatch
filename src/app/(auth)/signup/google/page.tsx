"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2 } from "lucide-react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { useMutation, useQuery } from "urql";
import { Button } from "@/components/ui/button";
import { ErrorNotice, Field, Input, Skeleton } from "@/components/ui/primitives";
import { errorMessage, fieldErrors } from "@/graphql/client";
import { CompleteGoogleSignupMutation, PendingGoogleSignupQuery } from "@/graphql/documents/account";
import { googleSignupSchema, type GoogleSignupValues } from "@/lib/validation";

/** After "Continue with Google": the details Google doesn't share. */
export default function GoogleSignupPage() {
  const [{ data, fetching }] = useQuery({ query: PendingGoogleSignupQuery, requestPolicy: "network-only" });

  if (fetching || !data) return <Skeleton className="h-80" />;
  const pending = data.pendingGoogleSignup;
  if (!pending) {
    return (
      <div className="text-center">
        <h1 className="font-display text-2xl font-extrabold text-ink">Let&apos;s start again</h1>
        <p className="mt-2 text-ink-muted">Your Google sign-up timed out.</p>
        <Button asChild className="mt-6">
          <Link href="/signup">Back to sign up</Link>
        </Button>
      </div>
    );
  }
  return <DetailsForm email={pending.email} name={pending.name} />;
}

function DetailsForm({ email, name }: { email: string; name: string }) {
  const [state, complete] = useMutation(CompleteGoogleSignupMutation);
  const form = useForm<GoogleSignupValues>({
    resolver: zodResolver(googleSignupSchema),
    defaultValues: { displayName: name.split(" ")[0]?.slice(0, 40) ?? "", dateOfBirth: "", referralCode: "", acceptTerms: false as unknown as true },
  });
  const serverFields = fieldErrors(state.error);

  const onSubmit = form.handleSubmit(async (values) => {
    const res = await complete({ input: { ...values, referralCode: values.referralCode || null } });
    // A full page load, so nothing cached from before signing in is reused.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (res.data) window.location.assign("/onboarding");
  });

  return (
    <div>
      <h1 className="font-display text-3xl font-extrabold text-ink">Almost there</h1>
      <p className="mt-2 text-ink-muted">
        Signing up as <strong className="text-ink">{email}</strong>. Your email is already confirmed by Google.
      </p>
      <form onSubmit={onSubmit} className="mt-8 space-y-4" noValidate>
        <Field label="What should we call you?" error={form.formState.errors.displayName?.message ?? serverFields.displayName}>
          {(p) => <Input {...p} autoComplete="given-name" {...form.register("displayName")} />}
        </Field>
        <Field label="Date of birth" hint="You must be 18 or older. Only your age is shown, never your birthday." error={form.formState.errors.dateOfBirth?.message ?? serverFields.dateOfBirth}>
          {(p) => <Input {...p} type="date" {...form.register("dateOfBirth")} />}
        </Field>
        <Field label="Referral code (optional)" error={form.formState.errors.referralCode?.message}>
          {(p) => <Input {...p} autoComplete="off" {...form.register("referralCode")} />}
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
    </div>
  );
}
