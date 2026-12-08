"use client";

import { Heart } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";
import { useMutation } from "urql";
import { Button } from "@/components/ui/button";
import { LeaveChemistryQueueMutation, StartChemistryMutation } from "@/graphql/documents/engage";
import { CHEMISTRY_CLIENT, setChemistryBackground, useChemistryBackground } from "@/lib/chemistry";

/**
 * Shown only when the person chose "Continue in background". Checks quietly (which also keeps
 * their queue entry alive), tells them when someone arrives, and lets them leave from anywhere.
 */
export function ChemistryQueueBanner() {
  const background = useChemistryBackground();
  const pathname = usePathname();
  const router = useRouter();
  const [, start] = useMutation(StartChemistryMutation);
  const [, leave] = useMutation(LeaveChemistryQueueMutation);
  const onChemistry = pathname.startsWith("/app/chemistry");

  useEffect(() => {
    if (!background || onChemistry) return;
    let stopped = false;
    const check = async () => {
      const res = await start({});
      if (stopped || res.error) return;
      const r = res.data!.startChemistrySession;
      if (r.session) {
        setChemistryBackground(false);
        toast.success("A blind introduction is waiting for you", { action: { label: "Open", onClick: () => router.push(`/app/chemistry/${r.session!.id}`) }, duration: 15000 });
      } else if (!r.status.queued) {
        setChemistryBackground(false);
      }
    };
    const t = window.setInterval(() => void check(), CHEMISTRY_CLIENT.backgroundPollMs);
    return () => {
      stopped = true;
      window.clearInterval(t);
    };
  }, [background, onChemistry, start, router]);

  if (!background || onChemistry) return null;
  return (
    <div role="status" className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl bg-accent-soft px-4 py-3 text-sm text-accent-ink">
      <Heart className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 font-semibold">Chemistry is waiting in the background. We&apos;ll tell you when someone compatible is ready.</span>
      <Button asChild size="sm" variant="accent">
        <Link href="/app/chemistry">Open</Link>
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={async () => {
          await leave({});
          setChemistryBackground(false);
          toast("You've left the Chemistry queue.");
        }}
      >
        Leave queue
      </Button>
    </div>
  );
}
