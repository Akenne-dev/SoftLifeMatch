"use client";

import { ArrowLeft, ArrowRight, Check, Heart, Loader2, Sparkles, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { CityField, CountryField } from "@/components/app/location-fields";
import { PhotoManager } from "@/components/app/photo-manager";
import { LogoutButton } from "@/components/app/logout-button";
import { Logo } from "@/components/marketing/logo";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Card, Chip, ErrorNotice, Field, Input, NativeSelect, Progress, Skeleton, Switch, Textarea } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { CompleteOnboardingMutation, OnboardingQuery } from "@/graphql/documents/account";
import type { Gender, Intention } from "@/graphql/generated/graphql";
import { ENERGY_LEVELS, GENDER_LABEL, GENDERS, INTENTION_INFO, INTENTIONS, countryName } from "@/lib/constants";
import { cn } from "@/lib/utils";

const STEPS = ["About you", "Intentions", "Connection energy", "Modes", "Interests", "Prompts", "Profile picture", "Review"] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const [{ data, fetching, error }, refetch] = useQuery({ query: OnboardingQuery });
  const [submitState, submit] = useMutation(CompleteOnboardingMutation);
  const [step, setStep] = useState(0);

  const [countryCode, setCountryCode] = useState("NG");
  const [city, setCity] = useState("");
  const [gender, setGender] = useState<Gender | "">("");
  const [genderLabel, setGenderLabel] = useState("");
  const [pronouns, setPronouns] = useState("");
  const [bio, setBio] = useState("");
  const [intentions, setIntentions] = useState<Intention[]>([]);
  const [energy, setEnergy] = useState<number[]>([]);
  const [dating, setDating] = useState(true);
  const [friendship, setFriendship] = useState(true);
  const [datingGenders, setDatingGenders] = useState<Gender[]>([]);
  const [ageRange, setAgeRange] = useState<[number, number]>([21, 35]);
  const [interestIds, setInterestIds] = useState<string[]>([]);
  const [prompts, setPrompts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (data?.me?.onboardingCompleted) router.replace("/app");
  }, [data, router]);

  // Sensible defaults when intentions change: romantic intentions switch dating on; platonic ones switch friendship on.
  function changeIntentions(next: Intention[]) {
    setIntentions(next);
    if (next.length === 0) return;
    const romantic = next.some((i) => ["CASUAL", "SLOW_DATING", "SERIOUS"].includes(i));
    const platonic = next.some((i) => ["FRIENDSHIP", "ACTIVITY_PARTNER"].includes(i));
    setDating(romantic || next.includes("UNCERTAIN"));
    setFriendship(platonic || !romantic);
  }

  const grouped = useMemo(() => {
    const map = new Map<string, { id: string; name: string; icon: string }[]>();
    for (const i of data?.interests ?? []) {
      const list = map.get(i.category) ?? [];
      list.push(i);
      map.set(i.category, list);
    }
    return [...map.entries()];
  }, [data]);

  const photos = data?.me?.profile?.photos ?? [];
  const answeredPrompts = Object.entries(prompts).filter(([, v]) => v.trim().length > 0);
  const canContinue = [
    city.trim().length > 0 && bio.trim().length <= 500,
    intentions.length > 0,
    energy.length > 0 || !dating,
    dating || friendship,
    interestIds.length >= 3,
    answeredPrompts.length >= 1,
    true,
    true,
  ][step];

  async function finish() {
    const pref = (mode: "DATING" | "FRIENDSHIP") => ({
      mode,
      discoverable: mode === "DATING" ? dating : friendship,
      minAge: ageRange[0],
      maxAge: ageRange[1],
      genders: mode === "DATING" ? datingGenders : [],
      maxDistanceKm: null,
      // Open to everyone by default; people can narrow it to their own country in settings.
      sameCountryOnly: false,
      acceptableIntentions: [],
    });
    const res = await submit({
      input: {
        profile: {
          city,
          gender: gender || null,
          genderLabel: gender === "OTHER" ? genderLabel || null : null,
          pronouns: pronouns || null,
          bio: bio || null,
          datingEnabled: dating,
          friendshipEnabled: friendship,
          countryCode,
        },
        intentions,
        energyLevels: energy,
        interestIds,
        prompts: answeredPrompts.map(([key, answer]) => ({ key, answer })),
        datingPreferences: pref("DATING"),
        friendshipPreferences: pref("FRIENDSHIP"),
      },
    });
    if (res.data) {
      toast.success("You're all set! Welcome to SoftLifeMatch.");
      router.replace("/app");
      router.refresh();
    }
  }

  if (fetching && !data)
    return (
      <div className="mx-auto max-w-2xl space-y-4 p-8">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64" />
      </div>
    );
  if (error) return <div className="mx-auto max-w-2xl p-8"><ErrorNotice message={errorMessage(error)} /></div>;

  return (
    <div className="min-h-dvh bg-canvas" data-mode={dating && friendship ? "COMBINED" : dating ? "DATING" : "FRIENDSHIP"}>
      <header className="mx-auto flex max-w-3xl items-center justify-between px-5 py-6">
        <Link href="/" aria-label="Home">
          <Logo />
        </Link>
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold text-ink-muted">
          Step {step + 1} of {STEPS.length}
        </span>
          <LogoutButton compact />
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 pb-16">
        <Progress value={((step + 1) / STEPS.length) * 100} label="Onboarding progress" />
        <p className="mt-6 text-sm font-bold uppercase tracking-wider text-accent-ink">{STEPS[step]}</p>

        {step === 0 ? (
          <section className="mt-2 space-y-5">
            <h1 className="font-display text-3xl font-extrabold text-ink">Hi {data?.me?.profile?.displayName ?? "there"}! Tell us a little about you.</h1>
            <div className="grid gap-4 sm:grid-cols-2">
              <CountryField
                value={countryCode}
                onChange={(code) => {
                  setCountryCode(code);
                  setCity("");
                }}
              />
              <CityField countryCode={countryCode} value={city} onChange={setCity} hint="Only this is shown, never your exact location." />
              <Field label="Gender (optional)" hint="Used for discovery preferences you and others set.">
                {(p) => (
                  <NativeSelect {...p} value={gender} onChange={(e) => setGender(e.target.value as Gender | "")}>
                    <option value="">Prefer not to say</option>
                    {GENDERS.map((g) => (
                      <option key={g} value={g}>
                        {GENDER_LABEL[g]}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </Field>
              {gender === "OTHER" ? <Field label="How do you describe your gender?">{(p) => <Input {...p} maxLength={40} value={genderLabel} onChange={(e) => setGenderLabel(e.target.value)} />}</Field> : null}
              <Field label="Pronouns (optional)">{(p) => <Input {...p} maxLength={30} placeholder="e.g. she/her" value={pronouns} onChange={(e) => setPronouns(e.target.value)} />}</Field>
            </div>
            <Field label="Short bio" hint={`${bio.length}/500. You can polish it later with Cupid AI.`}>
              {(p) => <Textarea {...p} maxLength={500} rows={4} placeholder="Food lover, weekend explorer, always down for a good conversation…" value={bio} onChange={(e) => setBio(e.target.value)} />}
            </Field>
          </section>
        ) : null}

        {step === 1 ? (
          <section className="mt-2">
            <h1 className="font-display text-3xl font-extrabold text-ink">What are you looking for?</h1>
            <p className="mt-2 text-ink-muted">Pick as many as feel true. They&apos;re shown on your profile so people know what you want, and you can change them anytime.</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {INTENTIONS.map((i) => {
                const info = INTENTION_INFO[i];
                const on = intentions.includes(i);
                return (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={on}
                    onClick={() => changeIntentions(on ? intentions.filter((x) => x !== i) : [...intentions, i])}
                    className={cn("rounded-[var(--radius-card)] border-2 theme-ivory p-5 text-left transition", on ? "border-accent-strong shadow-soft" : "border-transparent shadow-soft hover:border-ink/15")}
                  >
                    <span className="flex items-center justify-between">
                      <span className="font-display text-lg font-bold text-ink">{info.label}</span>
                      <span className={cn("grid size-6 place-items-center rounded-full border-2", on ? "border-accent-strong bg-accent-strong text-white" : "border-ink/20")}>{on ? <Check className="size-3.5" /> : null}</span>
                    </span>
                    <span className="mt-1 block text-sm text-ink-muted">{info.description}</span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        {step === 2 ? (
          <section className="mt-2">
            <h1 className="font-display text-3xl font-extrabold text-ink">What&apos;s your connection energy?</h1>
            <p className="mt-2 text-ink-muted">How are you approaching connections right now? Pick up to four. This is about pace and approach, never a ranking of anyone&apos;s worth.</p>
            <div className="mt-6 grid gap-2 sm:grid-cols-2">
              {ENERGY_LEVELS.map((e) => {
                const on = energy.includes(e.level);
                return (
                  <button
                    key={e.level}
                    type="button"
                    aria-pressed={on}
                    disabled={!on && energy.length >= 4}
                    onClick={() => setEnergy((list) => (on ? list.filter((x) => x !== e.level) : [...list, e.level]))}
                    className={cn("flex items-start gap-3 rounded-2xl border-2 theme-ivory p-4 text-left transition disabled:opacity-40", on ? "border-accent-strong" : "border-transparent hover:border-ink/15")}
                  >
                    <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl font-display font-extrabold", on ? "bg-accent-strong text-white" : "bg-accent-soft text-accent-ink")}>{e.level}</span>
                    <span>
                      <span className="block font-semibold text-ink">{e.label}</span>
                      <span className="block text-sm text-ink-muted">{e.description}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        {step === 3 ? (
          <section className="mt-2 space-y-5">
            <h1 className="font-display text-3xl font-extrabold text-ink">Where do you want to be discovered?</h1>
            <Card className="divide-y divide-ink/8 px-5">
              <Switch checked={dating} onCheckedChange={setDating} label={<span className="flex items-center gap-2"><Heart className="size-4 text-coral-deep" /> Dating mode</span>} description="Appear to people looking for romance, at any pace." />
              <Switch checked={friendship} onCheckedChange={setFriendship} label={<span className="flex items-center gap-2"><Users className="size-4 text-lavender-deep" /> Friendship & activity mode</span>} description="Appear to people looking for friends and activity partners. No romantic advances here." />
            </Card>
            {dating ? (
              <Card className="p-5">
                <p className="font-semibold text-ink">In dating mode, show me</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {GENDERS.map((g) => (
                    <Chip key={g} selected={datingGenders.includes(g)} onClick={() => setDatingGenders((l) => (l.includes(g) ? l.filter((x) => x !== g) : [...l, g]))}>
                      {GENDER_LABEL[g]}
                    </Chip>
                  ))}
                </div>
                <p className="mt-2 text-sm text-ink-muted">{datingGenders.length === 0 ? "Everyone. Pick one or more to narrow it down." : "You'll only see people you've chosen, who are also open to meeting you."}</p>
              </Card>
            ) : null}
            <Card className="p-5">
              <p className="font-semibold text-ink">Age range</p>
              <div className="mt-3 flex items-center gap-3">
                <Input type="number" min={18} max={100} aria-label="Minimum age" value={ageRange[0]} onChange={(e) => setAgeRange([Math.max(18, Number(e.target.value)), ageRange[1]])} className="w-24" />
                <span className="text-ink-muted">to</span>
                <Input type="number" min={18} max={100} aria-label="Maximum age" value={ageRange[1]} onChange={(e) => setAgeRange([ageRange[0], Math.min(100, Number(e.target.value))])} className="w-24" />
              </div>
            </Card>
            {!dating && !friendship ? <ErrorNotice message="Switch on at least one mode to continue." /> : null}
          </section>
        ) : null}

        {step === 4 ? (
          <section className="mt-2">
            <h1 className="font-display text-3xl font-extrabold text-ink">What are you into?</h1>
            <p className="mt-2 text-ink-muted">Pick at least 3, and as many more as you like. We&apos;ll use them to explain why people and activities are recommended.</p>
            <p className="mt-2 text-sm font-semibold text-accent-ink">{interestIds.length} selected</p>
            <div className="mt-4 space-y-5">
              {grouped.map(([category, list]) => (
                <div key={category}>
                  <p className="text-sm font-bold text-ink-muted">{category}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {list.map((i) => {
                      const on = interestIds.includes(i.id);
                      return (
                        <Chip key={i.id} selected={on} onClick={() => setInterestIds((l) => (on ? l.filter((x) => x !== i.id) : [...l, i.id]))}>
                          <Icon name={i.icon} /> {i.name}
                        </Chip>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {step === 5 ? (
          <section className="mt-2">
            <h1 className="font-display text-3xl font-extrabold text-ink">Give people something to talk about</h1>
            <p className="mt-2 text-ink-muted">Answer as many as you like, even all of them (at least one). Good answers make great conversation starters.</p>
            <div className="mt-6 space-y-3">
              {(data?.profilePromptCatalogue ?? []).map((p) => {
                return (
                  <Field key={p.key} label={p.prompt}>
                    {(f) => <Input {...f} maxLength={300} value={prompts[p.key] ?? ""} onChange={(e) => setPrompts((s) => ({ ...s, [p.key]: e.target.value }))} placeholder="Your answer…" />}
                  </Field>
                );
              })}
            </div>
          </section>
        ) : null}

        {step === 6 ? (
          <section className="mt-2">
            <h1 className="font-display text-3xl font-extrabold text-ink">Add your profile picture</h1>
            <p className="mt-2 text-ink-muted">A clear photo of your face works best. You can add more or change it later in your profile.</p>
            <Card className="mt-6 p-5">
              <PhotoManager photos={photos} name={data?.me?.profile?.displayName ?? "You"} seed={data?.me?.profile?.avatarSeed ?? "me"} onChanged={() => refetch({ requestPolicy: "network-only" })} />
            </Card>
          </section>
        ) : null}

        {step === 7 ? (
          <section className="mt-2">
            <h1 className="font-display text-3xl font-extrabold text-ink">Looking good!</h1>
            <Card className="mt-6 space-y-3 p-6 text-sm text-ink">
              <p>
                <strong>Location:</strong> {city}, {countryName(countryCode)}
              </p>
              <p>
                <strong>Looking for:</strong> {intentions.map((i) => INTENTION_INFO[i].label).join(", ")}
              </p>
              <p>
                <strong>Connection energy:</strong> {energy.sort((a, b) => a - b).map((l) => ENERGY_LEVELS[l - 1]!.label).join(", ") || "Not set"}
              </p>
              <p>
                <strong>Modes:</strong> {[dating && "Dating", friendship && "Friendship & activities"].filter(Boolean).join(" + ")}
              </p>
              <p>
                <strong>Interests:</strong> {interestIds.length} selected · <strong>Prompts:</strong> {answeredPrompts.length} answered · <strong>Photos:</strong> {photos.length}
              </p>
            </Card>
            <p className="mt-4 flex items-center gap-2 text-sm text-ink-muted">
              <Sparkles className="size-4 text-accent-ink" /> Next up: discover your Love DNA.
            </p>
            {submitState.error ? <div className="mt-4"><ErrorNotice message={errorMessage(submitState.error)} /></div> : null}
          </section>
        ) : null}

        <div className="mt-10 flex items-center justify-between">
          <Button variant="ghost" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
            <ArrowLeft /> Back
          </Button>
          {step < STEPS.length - 1 ? (
            <Button variant="accent" onClick={() => setStep((s) => s + 1)} disabled={!canContinue}>
              {step === 6 && photos.length === 0 ? "Skip for now" : "Continue"} <ArrowRight />
            </Button>
          ) : (
            <Button variant="accent" size="lg" onClick={finish} disabled={submitState.fetching}>
              {submitState.fetching ? <Loader2 className="animate-spin" /> : <Check />} Finish
            </Button>
          )}
        </div>
      </main>
    </div>
  );
}
