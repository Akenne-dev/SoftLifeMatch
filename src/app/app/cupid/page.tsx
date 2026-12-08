"use client";

import {
  ArrowRight,
  CalendarDays,
  CalendarHeart,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  ExternalLink,
  Info,
  Loader2,
  MapPin,
  MessageCircle,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Ticket,
  UserRound,
  WandSparkles,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { CupidBotArt } from "@/components/app/heart-art";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/profile-art";
import { Dialog, DialogContent, ErrorNotice, Skeleton } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { ConversationStartersMutation, CupidQuery, DateIdeasMutation, GenerateBioMutation, ProfileBoostQuery, UpdateProfileMutation } from "@/graphql/documents/engage";
import { cn } from "@/lib/utils";

type Result = { suggestions: string[]; source: string; verified?: { kind: string; title: string; detail: string; link?: string | null }[] };
type Tab = "write" | "dates" | "boost";

const BIO_TONES = [
  { value: "warm", label: "Warm & friendly" },
  { value: "playful", label: "Playful" },
  { value: "confident", label: "Confident" },
  { value: "intentional", label: "Intentional" },
  { value: "funny", label: "Funny" },
];
const STARTER_TONES = [
  { value: "playful", label: "Playful" },
  { value: "flirty", label: "Flirty" },
  { value: "warm", label: "Warm" },
  { value: "deep", label: "Deep" },
  { value: "funny", label: "Funny" },
];

function SparkRays({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 30 40" aria-hidden className={className} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
      <path d="M6 4 L10 14" />
      <path d="M16 20 L27 16" />
      <path d="M14 30 L24 34" />
    </svg>
  );
}

function Select({ label, hint, value, onChange, children, icon }: { label: string; hint?: string; value: string; onChange: (v: string) => void; children: ReactNode; icon?: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-sm font-semibold text-ink">
        {label} {hint ? <span className="font-normal text-ink-muted">{hint}</span> : null}
      </span>
      <span className="relative block">
        {icon ? <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2">{icon}</span> : null}
        <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className={cn("h-11 w-full appearance-none rounded-xl border border-ink/15 bg-surface pr-9 text-sm text-ink outline-none transition focus:border-accent-strong", icon ? "pl-11" : "pl-3.5")}>
          {children}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
      </span>
    </label>
  );
}

function Card({ icon: CardIcon, title, subtitle, children, className, collapsible = false }: { icon: LucideIcon; title: string; subtitle: string; children: ReactNode; className?: string; collapsible?: boolean }) {
  const [open, setOpen] = useState(false);
  const head = (
    <>
      <CardIcon aria-hidden className="mt-0.5 size-6 shrink-0 text-accent-ink" />
      <span className="min-w-0 flex-1">
        <span className="block font-display text-xl font-bold text-accent-ink">{title}</span>
        <span className="block text-sm text-ink-muted">{subtitle}</span>
      </span>
    </>
  );
  return (
    <section aria-label={title} className={cn("rounded-[var(--radius-card)] border border-ink/8 theme-ivory p-5 shadow-soft", className)}>
      {collapsible ? (
        <h2>
          <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex w-full items-start gap-3 text-left lg:pointer-events-none">
            {head}
            <ChevronRight aria-hidden className={cn("mt-1 size-5 shrink-0 text-ink-muted transition lg:hidden", open && "rotate-90")} />
          </button>
        </h2>
      ) : (
        <h2 className="flex items-start gap-3">{head}</h2>
      )}
      <div className={cn("mt-4", collapsible && !open && "max-lg:hidden")}>{children}</div>
    </section>
  );
}

function GenerateButton({ busy, onClick, children, disabled }: { busy: boolean; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <Button variant="accent" className="h-11 rounded-full px-7" disabled={busy || disabled} onClick={onClick}>
      {busy ? <Loader2 className="animate-spin" /> : <Sparkles />} {children}
    </Button>
  );
}

function SourceNote({ source }: { source: string }) {
  return <span className="text-xs text-ink-muted">{source === "AI" ? "Written by Cupid AI" : "Ideas based on your profile"}</span>;
}

function copy(text: string) {
  void navigator.clipboard.writeText(text).then(
    () => toast.success("Copied. Paste it wherever you like."),
    () => toast.error("Couldn't copy. Select the text and copy it instead."),
  );
}

/** Suggestions you can pick, edit and copy. Nothing is ever sent or saved for you. */
function Choices({ items, kind, selected, onSelect, onEdit }: { items: string[]; kind: "bio" | "opener"; selected?: number; onSelect?: (i: number) => void; onEdit: (i: number, text: string) => void }) {
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  return (
    <ul className="space-y-2.5" role={onSelect ? "radiogroup" : undefined} aria-label={kind === "bio" ? "Bio options" : "Suggested openers"}>
      {items.map((s, i) => (
        <li key={`${i}-${s}`} className={cn("flex items-start gap-3 rounded-2xl border p-3 transition", selected === i ? "border-accent-strong/30 bg-accent-soft/60" : "border-ink/8 bg-surface/70")}>
          {onSelect ? (
            <button type="button" role="radio" aria-checked={selected === i} aria-label={`Choose option ${i + 1}`} onClick={() => onSelect(i)} className={cn("mt-1 grid size-5 shrink-0 place-items-center rounded-full border-2", selected === i ? "border-accent-strong" : "border-ink/30")}>
              {selected === i ? <span className="size-2.5 rounded-full bg-accent-strong" /> : null}
            </button>
          ) : (
            <span aria-hidden className="mt-1.5 size-2.5 shrink-0 rounded-full border-2 border-[#E9A93F]" />
          )}
          <div className="min-w-0 flex-1">
            {editing === i ? (
              <div className="space-y-2">
                <textarea aria-label="Edit suggestion" value={draft} maxLength={kind === "bio" ? 500 : 300} onChange={(e) => setDraft(e.target.value)} rows={3} className="w-full rounded-xl border border-ink/15 bg-surface p-2 text-sm text-ink outline-none focus:border-accent-strong" />
                <div className="flex gap-2">
                  <Button size="sm" variant="accent" onClick={() => { onEdit(i, draft.trim() || s); setEditing(null); }}>
                    <Check /> Done
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-sm leading-relaxed text-ink wrap-anywhere">{s}</p>
            )}
          </div>
          {editing === i ? null : (
            <span className="flex shrink-0 gap-1">
              <button type="button" aria-label="Copy" onClick={() => copy(s)} className="grid size-8 place-items-center rounded-lg text-ink-muted hover:bg-ink/5 hover:text-ink">
                <Copy className="size-4" />
              </button>
              <button type="button" aria-label="Edit" onClick={() => { setDraft(s); setEditing(i); }} className="grid size-8 place-items-center rounded-lg text-ink-muted hover:bg-ink/5 hover:text-ink">
                <Pencil className="size-4" />
              </button>
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

type Data = NonNullable<ReturnType<typeof useQuery<import("@/graphql/generated/graphql").CupidQuery>>[0]["data"]>;

function BioIdeas({ data }: { data: Data }) {
  const [state, gen] = useMutation(GenerateBioMutation);
  const [, updateProfile] = useMutation(UpdateProfileMutation);
  const [tone, setTone] = useState("warm");
  const [mention, setMention] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [items, setItems] = useState<string[]>([]);
  const [chosen, setChosen] = useState(0);
  const [saving, setSaving] = useState(false);

  async function run() {
    const res = await gen({ input: { currentBio: data.me?.profile?.bio ?? null, tone, highlights: mention.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 5) } });
    if (res.error) return toast.error(errorMessage(res.error));
    setResult(res.data!.generateBioSuggestions);
    setItems(res.data!.generateBioSuggestions.suggestions.slice(0, 3));
    setChosen(0);
  }

  return (
    <Card icon={Pencil} title="Bio ideas" subtitle="Get a few bio options that sound like you.">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Select label="Tone" value={tone} onChange={setTone}>
          {BIO_TONES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </Select>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold text-ink">
            Things to mention <span className="font-normal text-ink-muted">(optional)</span>
          </span>
          <input value={mention} onChange={(e) => setMention(e.target.value)} maxLength={120} placeholder="e.g. movies, travel, good food" aria-label="Things to mention" className="h-11 w-full rounded-xl border border-ink/15 bg-surface px-3.5 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-accent-strong" />
        </label>
      </div>
      <div className="mt-4 flex justify-center">
        <GenerateButton busy={state.fetching} onClick={run}>
          {result ? "Generate new ideas" : "Generate bio ideas"}
        </GenerateButton>
      </div>
      {result ? (
        <div className="mt-5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-ink">Cupid&apos;s suggestions</p>
            <SourceNote source={result.source} />
          </div>
          <Choices items={items} kind="bio" selected={chosen} onSelect={setChosen} onEdit={(i, t) => setItems((l) => l.map((x, j) => (j === i ? t : x)))} />
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="accent"
              disabled={saving || !items[chosen]}
              onClick={async () => {
                setSaving(true);
                const res = await updateProfile({ input: { bio: items[chosen]!.slice(0, 500) } });
                setSaving(false);
                if (res.error) toast.error(errorMessage(res.error));
                else toast.success("Saved as your bio. You can change it any time in Edit profile.");
              }}
            >
              {saving ? <Loader2 className="animate-spin" /> : <Check />} Use my favourite as my bio
            </Button>
            <Button size="sm" variant="ghost" onClick={run} disabled={state.fetching}>
              <RefreshCw /> Regenerate
            </Button>
          </div>
          <p className="mt-2 text-xs text-ink-muted">Your bio only changes if you press &ldquo;Use my favourite&rdquo;.</p>
        </div>
      ) : null}
    </Card>
  );
}

function Starters({ data }: { data: Data }) {
  const [state, gen] = useMutation(ConversationStartersMutation);
  const matches = data.myMatches.nodes.filter((m) => m.otherProfile);
  const [matchId, setMatchId] = useState(matches[0]?.id ?? "");
  const [tone, setTone] = useState("playful");
  const [result, setResult] = useState<Result | null>(null);
  const [items, setItems] = useState<string[]>([]);
  const current = matches.find((m) => m.id === matchId);
  const friends = current?.mode === "FRIENDSHIP";

  return (
    <Card icon={MessageCircle} title="Conversation starters" subtitle="Break the ice with thoughtful, playful or deep openers." collapsible>
      {matches.length === 0 ? (
        <p className="text-sm text-ink-muted">
          Once you match with someone, Cupid can suggest ways to say hi.{" "}
          <Link href="/app/discover" className="font-semibold text-accent-ink hover:underline">Discover people</Link>
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1.3fr_1fr]">
            <Select
              label="For"
              value={matchId}
              onChange={setMatchId}
              icon={current?.otherProfile ? <Avatar seed={current.otherProfile.avatarSeed} name={current.otherProfile.displayName} photoUrl={current.otherProfile.photos[0]?.url} size={26} /> : <UserRound className="size-5 text-ink-muted" />}
            >
              {matches.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.otherProfile!.displayName} ({m.mode === "DATING" ? "dating" : "friends"})
                </option>
              ))}
            </Select>
            <Select label="Vibe" value={friends && tone === "flirty" ? "playful" : tone} onChange={setTone}>
              {STARTER_TONES.map((t) => (
                <option key={t.value} value={t.value} disabled={friends && t.value === "flirty"}>
                  {t.label}
                  {friends && t.value === "flirty" ? " (dating only)" : ""}
                </option>
              ))}
            </Select>
          </div>
          <div className="mt-4 flex justify-center">
            <GenerateButton
              busy={state.fetching}
              disabled={!matchId}
              onClick={async () => {
                const res = await gen({ matchId, tone: friends && tone === "flirty" ? "playful" : tone });
                if (res.error) return toast.error(errorMessage(res.error));
                setResult(res.data!.generateConversationStarters);
                setItems(res.data!.generateConversationStarters.suggestions.slice(0, 3));
              }}
            >
              {result ? "More starters" : "Get starters"}
            </GenerateButton>
          </div>
          {result ? (
            <div className="mt-5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-ink">Suggested openers</p>
                <SourceNote source={result.source} />
              </div>
              <Choices items={items} kind="opener" onEdit={(i, t) => setItems((l) => l.map((x, j) => (j === i ? t : x)))} />
              <p className="mt-2 text-xs text-ink-muted">Cupid never sends anything. Copy one and say it your way.</p>
            </div>
          ) : null}
        </>
      )}
    </Card>
  );
}

function DateIdeas({ data, compact = false }: { data: Data; compact?: boolean }) {
  const [state, gen] = useMutation(DateIdeasMutation);
  const matches = data.myMatches.nodes.filter((m) => m.otherProfile);
  const [withId, setWithId] = useState("");
  const [budget, setBudget] = useState("moderate");
  const [vibe, setVibe] = useState("relaxed");
  const [city, setCity] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  return (
    <Card icon={CalendarHeart} title="Date & hangout ideas" subtitle="Get thoughtful, fun and realistic ideas for you and your match.">
      <div className={cn("grid grid-cols-1 gap-3 sm:grid-cols-2", compact ? "lg:grid-cols-[1.2fr_1fr_1fr_1fr_auto] lg:items-end" : "lg:grid-cols-4")}>
        <Select label="With" value={withId} onChange={setWithId}>
          <option value="">A match or friend</option>
          {matches.map((m) => <option key={m.id} value={m.id}>{m.otherProfile!.displayName}</option>)}
        </Select>
        <Select label="Budget" value={budget} onChange={setBudget}>
          <option value="low">Low</option>
          <option value="moderate">Moderate</option>
          <option value="splurge">Treat yourselves</option>
        </Select>
        <Select label="Vibe" value={vibe} onChange={setVibe}>
          <option value="relaxed">Relaxed</option>
          <option value="adventurous">Adventurous</option>
          <option value="romantic">Romantic</option>
          <option value="creative">Creative</option>
          <option value="fun">Fun</option>
        </Select>
        <Select label="Location" hint="(optional)" value={city} onChange={setCity}>
          <option value="">Any{data.me?.profile?.city ? ` (${data.me.profile.city})` : ""}</option>
          {data.eventCities.map((c) => <option key={c.slug} value={c.name}>{c.name}</option>)}
        </Select>
        <div className={cn("flex justify-center", compact ? "sm:col-span-2 lg:col-span-1" : "sm:col-span-2 lg:col-span-4")}>
          <GenerateButton
            busy={state.fetching}
            onClick={async () => {
              const res = await gen({ input: { matchId: withId || null, budget, vibe, city: city || data.me?.profile?.city || null } });
              if (res.error) return toast.error(errorMessage(res.error));
              setResult(res.data!.suggestDateIdeas);
            }}
          >
            {result ? "More ideas" : "Suggest ideas"}
          </GenerateButton>
        </div>
      </div>
      {result ? (
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-ink">Ideas</p>
              <SourceNote source={result.source} />
            </div>
            <Choices items={result.suggestions} kind="opener" onEdit={() => undefined} />
          </div>
          <div>
            <p className="mb-2 text-sm font-bold text-ink">Real places and events{city || data.me?.profile?.city ? ` in ${city || data.me?.profile?.city}` : ""}</p>
            {result.verified?.length ? (
              <ul className="space-y-2.5">
                {result.verified.map((v) => (
                  <li key={`${v.kind}-${v.title}`} className="flex items-start gap-3 rounded-2xl border border-ink/8 bg-surface/70 p-3">
                    <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-ink">
                      {v.kind === "EVENT" ? <Ticket className="size-4" /> : <MapPin className="size-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-ink">{v.title}</p>
                      <p className="text-xs text-ink-muted">{v.detail}</p>
                      <p className="mt-1 text-[11px] font-semibold text-success">{v.kind === "EVENT" ? "Listed public event" : "Real, public place"}</p>
                    </div>
                    {v.link ? (
                      <a href={v.link} target="_blank" rel="noopener noreferrer" aria-label={`Open ${v.title}`} className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-muted hover:bg-ink/5 hover:text-ink">
                        <ExternalLink className="size-4" />
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-2xl bg-canvas p-3 text-sm text-ink-muted">No checked places or listed events for this city yet. Try another city, or see what&apos;s on in <Link href="/app/activities" className="font-semibold text-accent-ink hover:underline">Activities</Link>.</p>
            )}
            <p className="mt-2 text-xs text-ink-muted">Cupid only names places and events it can point to. Meet somewhere public, and tell a friend your plans.</p>
          </div>
        </div>
      ) : null}
    </Card>
  );
}

function ProfileBoost() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: ProfileBoostQuery, requestPolicy: "cache-and-network" });
  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch({ requestPolicy: "network-only" })} />;
  const tips = data?.profileBoost ?? [];
  const todo = tips.filter((t) => !t.done).length;
  return (
    <Card icon={WandSparkles} title="Profile boost" subtitle="Small, honest changes that make your profile clearer. Nothing changes unless you change it.">
      {fetching && !data ? (
        <div className="space-y-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-16" />)}</div>
      ) : (
        <>
          <p className="mb-3 text-sm text-ink">{todo ? `${todo} ${todo === 1 ? "idea" : "ideas"} to try.` : "Your profile covers the basics. Here's what's working."}</p>
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {tips.map((t) => (
              <li key={t.key} className={cn("flex items-start gap-3 rounded-2xl border p-4", t.done ? "border-success/25 bg-success/5" : "border-ink/8 bg-surface/70")}>
                <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-full", t.done ? "bg-success text-white" : "bg-accent-soft text-accent-ink")}>
                  {t.done ? <Check className="size-4" /> : <Sparkles className="size-4" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-ink-muted">{t.area}</p>
                  <p className="font-semibold text-ink">{t.title}</p>
                  <p className="mt-0.5 text-sm text-ink-muted">{t.detail}</p>
                  {t.done ? null : (
                    <Link href={t.href} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-accent-ink hover:underline">
                      Do it now <ArrowRight className="size-4" />
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-ink-muted">Profile boost gives suggestions only. It never promises more matches or changes how compatibility is worked out.</p>
        </>
      )}
    </Card>
  );
}

const TABS: { key: Tab; label: string; short: string; icon: LucideIcon }[] = [
  { key: "write", label: "Write for me", short: "Write for me", icon: Sparkles },
  { key: "dates", label: "Date & hangout ideas", short: "Date ideas", icon: CalendarDays },
  { key: "boost", label: "Profile boost", short: "Profile boost", icon: UserRound },
];

export default function CupidPage() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: CupidQuery });
  const [tab, setTab] = useState<Tab>("write");
  const [howOpen, setHowOpen] = useState(false);

  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch({ requestPolicy: "network-only" })} />;
  if (fetching && !data) return <Skeleton className="h-96" />;
  if (!data) return null;

  return (
    <div className="space-y-5">
      <header className="relative pr-28 sm:pr-64">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent-ink sm:text-sm">Cupid AI</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold leading-[1.05] tracking-tight text-ink sm:text-5xl">
          A little help, never a ghostwriter<SparkRays className="ml-1 inline-block h-7 w-6 -translate-y-3 text-[#E9A93F] sm:h-10 sm:w-8 sm:-translate-y-5" />
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-muted sm:text-base">
          Cupid suggests; you decide. It never sends messages for you<span className="hidden sm:inline">, and it only sees public profile details, never your email, phone, birthday, location or chats</span>
          <span className="sm:hidden">. It never sees your private info</span>.
        </p>
        <CupidBotArt className="absolute -top-4 right-0 h-28 w-auto sm:-top-8 sm:h-44 lg:right-4" />
      </header>

      <section aria-label="Your privacy" className="flex items-center gap-3 rounded-[var(--radius-card)] border border-ink/8 theme-ivory px-4 py-3 shadow-soft sm:px-5 sm:py-4">
        <ShieldCheck aria-hidden className="size-8 shrink-0 text-accent-ink" />
        <div className="min-w-0 flex-1">
          <p className="font-display font-bold text-ink">Your privacy is protected</p>
          <p className="hidden text-sm text-ink-muted sm:block">Cupid uses only public profile info and your preferences. You review and edit every suggestion.</p>
        </div>
        <button type="button" onClick={() => setHowOpen(true)} className="hidden items-center gap-1.5 rounded-full border border-ink/15 bg-surface/70 px-4 py-2 text-sm font-semibold text-ink hover:border-accent-strong/50 sm:inline-flex">
          <Info className="size-4" /> How Cupid AI works
        </button>
        <button type="button" onClick={() => setHowOpen(true)} aria-label="How Cupid AI works" className="grid size-9 place-items-center rounded-full text-ink-muted sm:hidden">
          <ChevronRight className="size-5" />
        </button>
      </section>

      <div role="tablist" aria-label="Cupid tools" className="grid grid-cols-3 gap-2 rounded-[1.6rem] sm:gap-0 sm:rounded-full sm:border sm:border-ink/8 sm:bg-surface/60 sm:p-1.5 sm:shadow-soft">
        {TABS.map((t) => {
          const active = tab === t.key;
          const TabIcon = t.icon;
          return (
            <button
              key={t.key}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setTab(t.key)}
              className={cn(
                "flex flex-col items-center justify-center gap-1.5 rounded-[1.4rem] px-2 py-3 text-center text-sm font-semibold transition sm:flex-row sm:gap-2.5 sm:rounded-full sm:py-3 sm:text-base",
                active ? "bg-accent-strong text-white shadow-soft" : "border border-ink/8 bg-surface/70 text-ink hover:bg-accent-soft/40 sm:border-0 sm:bg-transparent",
              )}
            >
              <TabIcon aria-hidden className="size-6 sm:size-5" />
              <span className="sm:hidden">{t.short}</span>
              <span className="hidden sm:inline">{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === "write" ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
            <BioIdeas data={data} />
            <Starters data={data} />
          </div>
          <div className="hidden lg:block">
            <DateIdeas data={data} compact />
          </div>
        </div>
      ) : tab === "dates" ? (
        <DateIdeas data={data} />
      ) : (
        <ProfileBoost />
      )}

      <Dialog open={howOpen} onOpenChange={setHowOpen}>
        <DialogContent title="How Cupid AI works" description="A small helper for saying things your way.">
          <ul className="space-y-3 text-sm text-ink">
            <li className="flex gap-3"><ShieldCheck className="size-5 shrink-0 text-accent-ink" /> It only uses public profile details (yours, and your connection&apos;s) plus the options you pick. Never your email, phone, birthday, exact location or chats.</li>
            <li className="flex gap-3"><Pencil className="size-5 shrink-0 text-accent-ink" /> Everything is a suggestion. You choose, edit and copy. It never sends a message or changes your profile unless you press a button to do so.</li>
            <li className="flex gap-3"><MapPin className="size-5 shrink-0 text-accent-ink" /> Date ideas only name real public places and listed events it can point to. It doesn&apos;t invent venues.</li>
            <li className="flex gap-3"><Sparkles className="size-5 shrink-0 text-accent-ink" /> Suggestions are written by an AI model when one is connected, and otherwise come from ideas based on your profile. Each list says which.</li>
          </ul>
        </DialogContent>
      </Dialog>
    </div>
  );
}
