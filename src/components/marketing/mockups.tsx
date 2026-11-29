import { BadgeCheck, Heart, MapPin, MessageCircle, Sparkles, Users } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/primitives";
import { ProfileArt } from "@/components/ui/profile-art";
import { cn } from "@/lib/utils";

/**
 * Product mockups for the landing page, assembled from the real app's UI
 * components with clearly fictional sample data.
 */
export function PhoneFrame({ children, className, tone = "light" }: { children: ReactNode; className?: string; tone?: "light" | "dark" }) {
  return (
    <div className={cn("relative mx-auto w-[280px] rounded-[2.6rem] border-[10px] border-panel bg-panel p-0 shadow-lift sm:w-[300px]", className)}>
      <div className="absolute left-1/2 top-2 z-10 h-5 w-24 -translate-x-1/2 rounded-full bg-panel" aria-hidden />
      <div className={cn("relative h-[560px] overflow-hidden rounded-[2rem]", tone === "dark" ? "bg-panel" : "bg-canvas")}>{children}</div>
    </div>
  );
}

export function MockProfileCard({
  name,
  age,
  city,
  seed,
  intention,
  mode,
  reasons,
  className,
}: {
  name: string;
  age: number;
  city: string;
  seed: string;
  intention: string;
  mode: "DATING" | "FRIENDSHIP";
  reasons: string[];
  className?: string;
}) {
  return (
    <div className={cn("overflow-hidden rounded-[1.6rem] bg-surface shadow-lift", className)}>
      <div className="relative h-64">
        <ProfileArt seed={seed} name={name} className="size-full" rounded="rounded-none" />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent p-4 pt-16 text-white">
          <div className="flex items-center gap-1.5">
            <p className="font-display text-2xl font-bold">
              {name}, {age}
            </p>
            <BadgeCheck className="size-5 text-white" aria-label="Verified (sample)" />
          </div>
          <p className="mt-0.5 flex items-center gap-1 text-sm text-white/85">
            <MapPin className="size-3.5" /> {city}
          </p>
        </div>
        <span className={cn("absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-bold", mode === "DATING" ? "bg-coral text-plum" : "bg-lavender text-plum")}>
          {mode === "DATING" ? "Dating" : "Friends & activities"}
        </span>
      </div>
      <div className="space-y-2 p-4">
        <Badge tone={mode === "DATING" ? "coral" : "lavender"}>{intention}</Badge>
        <ul className="space-y-1">
          {reasons.map((r) => (
            <li key={r} className="flex items-center gap-1.5 text-xs text-ink-muted">
              <Sparkles className="size-3.5 text-coral" /> {r}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function MockChatBubble({ side, children, className }: { side: "me" | "them"; children: ReactNode; className?: string }) {
  return (
    <div className={cn("max-w-[80%] rounded-2xl px-3.5 py-2 text-[13px] leading-snug shadow-soft", side === "me" ? "ml-auto rounded-br-md bg-panel text-cream" : "rounded-bl-md bg-surface text-ink", className)}>
      {children}
    </div>
  );
}

export function MockMatchToast({ name, seed, kind = "match" }: { name: string; seed: string; kind?: "match" | "friend" | "gift" }) {
  const Icon = kind === "friend" ? Users : kind === "gift" ? Heart : MessageCircle;
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-surface/95 p-3 pr-4 shadow-lift backdrop-blur">
      <ProfileArt seed={seed} name={name} className="size-11 text-xs" rounded="rounded-full" />
      <div className="min-w-0">
        <p className="text-sm font-bold text-ink">{kind === "match" ? "It's a match" : kind === "friend" ? "New friend connection" : "You received a rose"}</p>
        <p className="truncate text-xs text-ink-muted">{kind === "gift" ? `${name} sent you a rose` : `You and ${name} both said yes`}</p>
      </div>
      <span className={cn("grid size-8 place-items-center rounded-full", kind === "friend" ? "bg-mist text-lavender-deep" : "bg-coral/20 text-coral-deep")}>
        <Icon className="size-4" />
      </span>
    </div>
  );
}

export function SampleLabel({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full bg-surface/80 px-2.5 py-1 text-[11px] font-semibold text-ink-muted backdrop-blur", className)}>
      Product preview · sample data
    </span>
  );
}
