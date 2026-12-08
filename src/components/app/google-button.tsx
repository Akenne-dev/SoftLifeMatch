"use client";

import { useQuery } from "urql";
import { forgetIdleClock } from "@/components/app/idle-logout";
import { Button } from "@/components/ui/button";
import { AppConfigQuery } from "@/graphql/documents/account";

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09a6.6 6.6 0 0 1 0-4.18V7.07H2.18a11 11 0 0 0 0 9.86z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.96 10.96 0 0 0 12 1 11 11 0 0 0 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

/** Shown only once Google sign-in has been set up on the server. */
export function GoogleButton({ forAdmin = false }: { forAdmin?: boolean }) {
  const [{ data }] = useQuery({ query: AppConfigQuery });
  if (!data?.appConfig.googleConfigured) return null;
  return (
    <div className="mt-6">
      <Button asChild variant="outline" size="lg" className="theme-ivory w-full">
        {/* A full page load on purpose: this leaves the site for Google. */}
        <a href={forAdmin ? "/api/auth/google?to=admin" : "/api/auth/google"} onClick={forgetIdleClock}>
          <GoogleMark /> Continue with Google
        </a>
      </Button>
      <p className="mt-5 flex items-center gap-3 text-xs font-semibold text-ink-muted">
        <span className="h-px flex-1 bg-ink/15" /> or use your email <span className="h-px flex-1 bg-ink/15" />
      </p>
    </div>
  );
}
