"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div role="alert" className="grid min-h-[60dvh] place-items-center px-5 text-center">
      <div>
        <h1 className="font-display text-3xl font-extrabold text-plum">Something went wrong</h1>
        <p className="mt-2 text-plum-muted">It&apos;s on our side. Please try again.</p>
        {error.digest ? <p className="mt-1 text-xs text-plum-muted">Reference: {error.digest}</p> : null}
        <Button className="mt-6" onClick={() => retry()}>
          Try again
        </Button>
      </div>
    </div>
  );
}
