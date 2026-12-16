"use client";

import { ArrowLeft, ArrowRight, Check, Heart, Loader2, Sparkles, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { CityField, CountryField } from "@/components/app/location-fields";
import { LocationShare } from "@/components/app/location-share";
import { PhotoManager } from "@/components/app/photo-manager";
import { LogoutButton } from "@/components/app/logout-button";
import { Logo } from "@/components/marketing/logo";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Card, Chip, ErrorNotice, Field, Input, NativeSelect, Progress, Skeleton, Switch, Textarea } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import { CompleteOnboardingMutation, OnboardingQuery } from "@/graphql/documents/account";
import type { Gender, Intention } from "@/graphql/generated/graphql";
import { ENERGY_LEVELS, GENDER_LABEL, GENDERS, INTENTION_INFO, INTENTIONS, MAX_INTERESTS_PER_TOPIC, MIN_INTERESTS, countryOptions } from "@/lib/constants";
import { cn, dimOthers } from "@/lib/utils";

const STEPS = ["About you", "What you want", "Your interests", "Your profile"] as const;

/** The country the device is set to (for example "en-GB" gives GB), or "" when it can't tell. */
function deviceCountry(): string {
  try {
    return new Intl.Locale(navigator.language).maximize().region ?? "";
  } catch {
    return "";
  }
}

export default function OnboardingPage() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: OnboardingQuery });
  const [submitState, submit] = useMutation(CompleteOnboardingMutation);
  const [step, setStep] = useState(0);

  const detected = useSyncExternalStore(
    () => () => {},
    deviceCountry,
    () => "",
  );
  const [chosenCountry, setChosenCountry] = useState<string | null>(null);
  const countryCode = chosenCountry ?? (countryOptions().some((c) => c.code === detected) ? detected : "");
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
  const [interestIds, setInterestIds] = useState<string[]>([]);
  const [prompts, setPrompts] = useState<Record<string, string>>({});
  const [skipPrompts, setSkipPrompts] = useState(false);

  // Set while the Finish button is doing its own page load, so only one navigation happens.
  const finishing = useRef(false);
  useEffect(() => {
    // A full page load, so nothing remembered from before onboarding can send the person back here.
    if (data?.me?.onboardingCompleted && !finishing.current) window.location.replace("/app");
  }, [data]);

  // One intention. Romantic ones switch dating on; friendship stays open so everyone can be found.
  function chooseIntention(choice: Intention) {
    setIntentions([choice]);
    setDating(["CASUAL", "SLOW_DATING", "SERIOUS", "UNCERTAIN"].includes(choice));
    setFriendship(true);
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
  const answeredPrompts = skipPrompts ? [] : Object.entries(prompts).filter(([, v]) => v.trim().length > 0);
  const canContinue = [
    countryCode !== "" && city.trim().length > 0 && bio.trim().length <= 500,
    intentions.length > 0 && (energy.length > 0 || !dating) && (dating || friendship),
    interestIds.length >= MIN_INTERESTS,
    skipPrompts || answeredPrompts.length >= 1,
  ][step];

  async function finish() {
    const pref = (mode: "DATING" | "FRIENDSHIP") => ({
      mode,
      discoverable: mode === "DATING" ? dating : friendship,
      minAge: 18,
      maxAge: 100,
      genders: mode === "DATING" ? datingGenders : [],
      maxDistanceKm: null,
      // Open to everyone by default; people can narrow it to their own country in settings.
      sameCountryOnly: false,
      acceptableIntentions: [],
    });
    finishing.current = true;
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
      window.location.assign("/app");
    } else finishing.current = false;
  }

  if (fetching && !data)
    return (
      <div className="mx-auto max-w-2xl space-y-4 p-8">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64" />
      </div>
    );
  if (error) return <div className="mx-auto max-w-2xl p-8"><ErrorNotice message={errorMessage(error)} /></div>;

  const allGenders = datingGenders.length === GENDERS.length;
  return (
    <div data-themed className="onboarding min-h-dvh bg-canvas" data-mode={dating && friendship ? "COMBINED" : dating ? "DATING" : "FRIENDSHIP"}>
      <header className="mx-auto flex max-w-3xl items-center justify-between px-5 py-6">
        <Link href="/" aria-label="Home">
          <Logo />
        </Link>
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold text-ink-muted">
            Step {step + 1} of {STEPS.length}
          </span>
          <LogoutButton compact className="onboarding-logout" />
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
                  setChosenCountry(code);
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
            <Card className="px-5">
              <LocationShare />
            </Card>
          </section>
        ) : null}

        {step === 1 ? (
          <section className="mt-2 space-y-8">
            <div>
              <h1 className="font-display text-3xl font-extrabold text-ink">What are you looking for?</h1>
              <p className="mt-2 text-ink-muted">Pick the one that fits you best. It&apos;s shown on your profile so people know what you want, and you can change it anytime.</p>
              <div className="mt-5 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="What are you looking for?">
                {INTENTIONS.map((i) => {
                  const info = INTENTION_INFO[i];
                  const on = intentions.includes(i);
                  return (
                    <button
                      key={i}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => chooseIntention(i)}
                      className={cn("rounded-[var(--radius-card)] border-2 theme-ivory p-4 text-left transition", on ? "border-accent-strong shadow-soft" : "border-transparent shadow-soft hover:border-ink/15", dimOthers(intentions.length > 0, on))}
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
            </div>

            {dating ? (
              <div>
                <h2 className="font-display text-2xl font-extrabold text-ink">What&apos;s your connection energy?</h2>
                <p className="mt-1 text-ink-muted">How you&apos;re approaching connections right now. It&apos;s about pace, never a ranking of anyone&apos;s worth.</p>
                <div className="mt-4 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Connection energy">
                  {ENERGY_LEVELS.map((e) => {
                    const on = energy.includes(e.level);
                    return (
                      <button
                        key={e.level}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setEnergy([e.level])}
                        className={cn("flex items-start gap-3 rounded-2xl border-2 theme-ivory p-3 text-left transition", on ? "border-accent-strong" : "border-transparent hover:border-ink/15", dimOthers(energy.length > 0, on))}
                      >
                        <span className={cn("grid size-8 shrink-0 place-items-center rounded-xl font-display font-extrabold", on ? "bg-accent-strong text-white" : "bg-accent-soft text-accent-ink")}>{e.level}</span>
                        <span>
                          <span className="block font-semibold text-ink">{e.label}</span>
                          <span className="block text-sm text-ink-muted">{e.description}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <div className="space-y-4">
              <h2 className="font-display text-2xl font-extrabold text-ink">Where do you want to be discovered?</h2>
              <Card className="divide-y divide-ink/8 px-5">
                <Switch
                  checked={dating && friendship}
                  onCheckedChange={(on) => {
                    setDating(on);
                    setFriendship(on);
                  }}
                  label={<span className="flex items-center gap-2"><Sparkles className="size-4 text-accent-ink" /> All</span>}
                  description="Be discovered for dating, friendship and activities."
                />
                <Switch checked={dating} onCheckedChange={setDating} label={<span className="flex items-center gap-2"><Heart className="size-4 text-coral-deep" /> Dating mode</span>} description="Appear to people looking for romance, at any pace." />
                <Switch checked={friendship} onCheckedChange={setFriendship} label={<span className="flex items-center gap-2"><Users className="size-4 text-sage-deep" /> Friendship & activity mode</span>} description="Appear to people looking for friends and activity partners. No romantic advances here." />
              </Card>
              {dating ? (
                <Card className="p-5">
                  <p className="font-semibold text-ink">In dating mode, show me</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Chip selected={allGenders} onClick={() => setDatingGenders(allGenders ? [] : [...GENDERS])}>
                      All
                    </Chip>
                    {GENDERS.map((g) => (
                      <Chip key={g} selected={datingGenders.includes(g)} onClick={() => setDatingGenders((l) => (l.includes(g) ? l.filter((x) => x !== g) : [...l, g]))}>
                        {GENDER_LABEL[g]}
                      </Chip>
                    ))}
                  </div>
                  <p className="mt-2 text-sm text-ink-muted">{datingGenders.length === 0 ? "Everyone. Pick one or more to see them first." : "The people you've chosen are shown first."}</p>
                </Card>
              ) : null}
              {!dating && !friendship ? <ErrorNotice message="Switch on at least one mode to continue." /> : null}
            </div>
          </section>
        ) : null}

        {step === 2 ? (
          <section className="mt-2">
            <h1 className="font-display text-3xl font-extrabold text-ink">What are you into?</h1>
            <p className="mt-2 text-ink-muted">Pick up to {MAX_INTERESTS_PER_TOPIC} in each topic, and at least {MIN_INTERESTS} altogether. We&apos;ll use them to explain why people and activities are recommended.</p>
            <p className="mt-2 text-sm font-semibold text-accent-ink">{interestIds.length} selected</p>
            <div className="mt-4 space-y-5">
              {grouped.map(([category, list]) => (
                <div key={category}>
                  <p className="text-sm font-bold text-ink-muted">{category}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {list.map((i) => {
                      const on = interestIds.includes(i.id);
                      return (
                        <Chip key={i.id} selected={on} disabled={!on && list.filter((x) => interestIds.includes(x.id)).length >= MAX_INTERESTS_PER_TOPIC} onClick={() => setInterestIds((l) => (on ? l.filter((x) => x !== i.id) : [...l, i.id]))}>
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

        {step === 3 ? (
          <section className="mt-2 space-y-8">
            <div>
              <h1 className="font-display text-3xl font-extrabold text-ink">Show yourself</h1>
              <p className="mt-2 text-ink-muted">A clear photo of your face works best. You can add more or change it later in your profile.</p>
              <Card className="mt-4 p-5">
                <PhotoManager photos={photos} name={data?.me?.profile?.displayName ?? "You"} seed={data?.me?.profile?.avatarSeed ?? "me"} onChanged={() => refetch({ requestPolicy: "network-only" })} />
              </Card>
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold text-ink">Give people something to talk about</h2>
              <p className="mt-1 text-ink-muted">Answer as many as you like, even all of them (at least one). Good answers make great conversation starters.</p>
              <Card className="mt-4 px-5">
                <Switch
                  checked={skipPrompts}
                  onCheckedChange={setSkipPrompts}
                  label="Prefer not to answer"
                  description="I'd rather talk directly to people I like and get to know them in chat. You can add answers later in your profile."
                />
              </Card>
              <div className={cn("mt-4 space-y-3 transition", skipPrompts && "pointer-events-none opacity-45 grayscale")}>
                {(data?.profilePromptCatalogue ?? []).map((p) => (
                  <Field key={p.key} label={p.prompt}>
                    {(f) => <Input {...f} disabled={skipPrompts} maxLength={300} value={prompts[p.key] ?? ""} onChange={(e) => setPrompts((v) => ({ ...v, [p.key]: e.target.value }))} placeholder="Your answer…" />}
                  </Field>
                ))}
              </div>
            </div>
            <div className="text-sm text-ink-muted">
              <p className="flex items-center gap-2">
                <Sparkles className="size-4 text-accent-ink" /> Next up: discover your Love DNA.
              </p>
              <p className="mt-2">
                By finishing, you confirm you accept our{" "}
                <Link href="/terms" target="_blank" className="font-semibold underline">
                  Terms
                </Link>
                ,{" "}
                <Link href="/community-guidelines" target="_blank" className="font-semibold underline">
                  Community Guidelines
                </Link>{" "}
                and{" "}
                <Link href="/privacy" target="_blank" className="font-semibold underline">
                  Privacy Policy
                </Link>
                .
              </p>
            </div>
            {submitState.error ? <ErrorNotice message={errorMessage(submitState.error)} /> : null}
          </section>
        ) : null}

        <div className="mt-10 flex items-center justify-between">
          <Button variant="ghost" onClick={() => setStep((n) => Math.max(0, n - 1))} disabled={step === 0}>
            <ArrowLeft /> Back
          </Button>
          {step < STEPS.length - 1 ? (
            <Button variant="accent" className="onboarding-next" onClick={() => setStep((n) => n + 1)} disabled={!canContinue}>
              Continue <ArrowRight />
            </Button>
          ) : (
            <Button variant="accent" size="lg" className="onboarding-next" onClick={finish} disabled={submitState.fetching || !canContinue}>
              {submitState.fetching ? <Loader2 className="animate-spin" /> : <Check />} Finish
            </Button>
          )}
        </div>
      </main>
    </div>
  );
}
