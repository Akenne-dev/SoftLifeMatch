"use client";

import { Download, Share2 } from "lucide-react";
import { toast } from "sonner";
import { useQuery } from "urql";
import { PageHeader } from "@/components/app/common";
import { Button } from "@/components/ui/button";
import { Card, ErrorNotice, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { WeeklyWrappedQuery } from "@/graphql/documents/extras";
import { compactNaira } from "@/lib/softcash";

interface Wrapped {
  name: string;
  title?: string | null;
  streak: number;
  likesReceived: number;
  matchesMade: number;
  messagesSent: number;
  dashedOut: number;
  dashedIn: number;
}

function stats(w: Wrapped): [string, string][] {
  return [
    ["💖", `${w.likesReceived} ${w.likesReceived === 1 ? "like" : "likes"} received`],
    ["🤝", `${w.matchesMade} new ${w.matchesMade === 1 ? "connection" : "connections"}`],
    ["💬", `${w.messagesSent} messages sent`],
    ["🔥", `${w.streak}-day vibe streak`],
    ["💸", `${compactNaira(w.dashedOut)} dashed out`],
    ["🫴", `${compactNaira(w.dashedIn)} received`],
  ];
}

/** Draws the shareable card on a canvas, so it works offline and needs no server image. */
async function makeCard(w: Wrapped): Promise<Blob> {
  const size = 1080;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = 1350;
  const c = canvas.getContext("2d")!;
  const g = c.createLinearGradient(0, 0, size, 1350);
  g.addColorStop(0, "#5b1230");
  g.addColorStop(1, "#2a0a18");
  c.fillStyle = g;
  c.fillRect(0, 0, size, 1350);
  c.fillStyle = "#e8b866";
  c.font = "700 44px system-ui, sans-serif";
  c.fillText("SoftLifeMatch", 80, 120);
  c.fillStyle = "#fff3e6";
  c.font = "800 84px system-ui, sans-serif";
  c.fillText("My week", 80, 260);
  c.font = "600 40px system-ui, sans-serif";
  c.fillStyle = "#e8b866";
  c.fillText(w.name + (w.title ? `  ·  ${w.title}` : ""), 80, 330);
  c.fillStyle = "#fff3e6";
  c.font = "700 54px system-ui, sans-serif";
  stats(w).forEach(([emoji, text], i) => c.fillText(`${emoji}  ${text}`, 80, 470 + i * 115));
  c.fillStyle = "#e8b866";
  c.font = "600 36px system-ui, sans-serif";
  c.fillText("softlifematch.onrender.com", 80, 1260);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't make the picture"))), "image/png"));
}

export default function WrappedPage() {
  const [{ data, error }, refetch] = useQuery({ query: WeeklyWrappedQuery, requestPolicy: "cache-and-network" });
  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  if (!data) return <Skeleton className="h-[60vh]" />;
  const w = data.weeklyWrapped;

  async function share(download: boolean) {
    try {
      const blob = await makeCard(w);
      const file = new File([blob], "my-softlifematch-week.png", { type: "image/png" });
      if (!download && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: "My week on SoftLifeMatch" });
      else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = file.name;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast.error((e as Error).message);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Weekly Wrapped" title="Your week on SoftLifeMatch" description="The last 7 days at a glance. Share it on your WhatsApp status or Instagram." />
      <Card className="theme-wine wine-wash p-6 sm:p-8">
        <p className="font-display text-3xl font-extrabold text-ink">{w.name}</p>
        {w.title ? <p className="text-sm font-semibold text-ink/80">{w.title}</p> : null}
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {stats(w).map(([emoji, text]) => (
            <li key={text} className="flex items-center gap-3 rounded-2xl bg-surface/20 px-4 py-3 text-lg font-bold text-ink">
              <span aria-hidden className="text-2xl">{emoji}</span> {text}
            </li>
          ))}
        </ul>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button variant="accent" onClick={() => share(false)}>
            <Share2 /> Share my week
          </Button>
          <Button variant="outline" onClick={() => share(true)}>
            <Download /> Save picture
          </Button>
        </div>
      </Card>
    </div>
  );
}
