"use client";

import { ArrowLeft, Bot, Eye, Flag, Loader2, Pencil, Smile, Trophy } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useMutation, useQuery } from "urql";
import { GetVerifiedCard } from "@/components/app/get-verified";
import { VoiceHelloCard } from "@/components/app/voice-hello";
import { CityField, CountryField } from "@/components/app/location-fields";
import { PhotoManager } from "@/components/app/photo-manager";
import { PhotoStrikesNotice } from "@/components/app/photo-strikes";
import { ProfileShowcase } from "@/components/app/profile-showcase";
import { SaveRow } from "@/components/app/save-row";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Badge, Card, CardBody, CardHeader, Chip, ErrorNotice, Field, Input, NativeSelect, Progress, Skeleton, Textarea } from "@/components/ui/primitives";
import { errorMessage } from "@/graphql/client";
import {
  GenerateBioMutation,
  HideComplimentMutation,
  MyProfileQuery,
  SetIntentionsMutation,
  SetInterestsMutation,
  UpdateProfileMutation,
  UpsertPromptsMutation,
} from "@/graphql/documents/engage";
import type { CommunicationStyle, Gender, Intention, MyProfileQuery as MyProfileData } from "@/graphql/generated/graphql";
import {
  COMMUNICATION_LABEL,
  COMMUNICATION_STYLES,
  CORE_VALUE_LABEL,
  ENERGY_LEVELS,
  GENDER_LABEL,
  GENDERS,
  INTENTION_INFO,
  INTENTIONS,
  LIFESTYLE_FIELDS,
  LOVE_LANGUAGE_LABEL,
  MAX_INTERESTS_PER_TOPIC,
  MIN_INTERESTS,
  type LifestyleKey,
} from "@/lib/constants";
import { cn } from "@/lib/utils";

const EDIT_TABS = [
  { key: "basics", label: "Basics" },
  { key: "photos", label: "Photos & voice" },
  { key: "preferences", label: "Preferences" },
  { key: "interests", label: "Interests" },
  { key: "prompts", label: "Prompts" },
  { key: "achievements", label: "Achievements" },
  { key: "compliments", label: "Compliments" },
] as const;

export default function MyProfilePage() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: MyProfileQuery });
  if (error && !data) return <ErrorNotice message={errorMessage(error)} onRetry={() => refetch()} />;
  if (fetching && !data) return <Skeleton className="h-[70vh]" />;
  const p = data?.me?.profile;
  if (!data?.me || !p) return null;
  return <ProfileEditor key={p.id} data={data} p={p} refetch={() => refetch({ requestPolicy: "network-only" })} />;
}

type MyProfile = NonNullable<NonNullable<MyProfileData["me"]>["profile"]>;

/** Comparable snapshots: the order things were picked in, or a blank answer, is not a change. */
const sorted = <T,>(list: T[]) => [...list].sort();
const filled = (record: Record<string, string>) => sorted(Object.entries(record).filter(([, v]) => v.trim()).map(([k, v]) => JSON.stringify([k, v])));

/** Edit form; state initialises from props once per profile (keyed), so no effect is needed. */
function ProfileEditor({ data, p, refetch }: { data: MyProfileData; p: MyProfile; refetch: () => void }) {
  const [saveState, updateProfile] = useMutation(UpdateProfileMutation);
  const [intentState, setIntentions] = useMutation(SetIntentionsMutation);
  const [interestState, setInterests] = useMutation(SetInterestsMutation);
  const [promptState, upsertPrompts] = useMutation(UpsertPromptsMutation);
  const [bioState, genBio] = useMutation(GenerateBioMutation);
  const [, hideCompliment] = useMutation(HideComplimentMutation);
  const [bioIdeas, setBioIdeas] = useState<string[]>([]);
  // The open editor tab lives in the address (?edit=photos), so links and the back button work.
  // Older links used ?tab=compliments.
  const params = useSearchParams();
  const router = useRouter();
  const legacy = params.get("tab");
  const tab = params.get("edit") ?? (legacy === "compliments" || legacy === "achievements" ? legacy : null);
  const openTab = (t: string | null) => router.replace(t ? `/app/profile?edit=${t}` : "/app/profile", { scroll: false });
  const [form, setForm] = useState(() => ({
    displayName: p.displayName,
    bio: p.bio ?? "",
    countryCode: p.countryCode,
    city: p.city ?? "",
    gender: (p.gender ?? "") as Gender | "",
    pronouns: p.pronouns ?? "",
    occupation: p.occupation ?? "",
    education: p.education ?? "",
    communicationStyle: (p.communicationStyle ?? "") as CommunicationStyle | "",
    loveLanguages: p.loveLanguages,
    coreValues: p.coreValues,
    lifestyle: Object.fromEntries(p.lifestyle.map((l) => [l.key, l.value])) as Record<string, string>,
  }));
  const [intentions, setIntentionList] = useState<Intention[]>(p.intentions.slice(0, 1));
  const [energy, setEnergy] = useState<number[]>(p.energyLevels.slice(0, 1));
  // Earlier choices beyond the per-topic limit are dropped when the form opens.
  const [interestIds, setInterestIds] = useState<string[]>(() =>
    p.interests.filter((i, at) => p.interests.slice(0, at).filter((x) => x.category === i.category).length < MAX_INTERESTS_PER_TOPIC).map((i) => i.id),
  );
  const [prompts, setPrompts] = useState<Record<string, string>>(() => Object.fromEntries(p.prompts.map((pr) => [pr.key, pr.answer])));

  // What each section looked like when it was last saved.
  const now = {
    basics: JSON.stringify({ ...form, loveLanguages: sorted(form.loveLanguages), coreValues: sorted(form.coreValues), lifestyle: filled(form.lifestyle) }),
    intention: JSON.stringify([intentions, sorted(energy)]),
    interests: JSON.stringify(sorted(interestIds)),
    prompts: JSON.stringify(filled(prompts)),
  };
  const [saved, setSaved] = useState(now);
  const dirty = (section: keyof typeof now) => now[section] !== saved[section];
  const markSaved = (section: keyof typeof now) => setSaved((s) => ({ ...s, [section]: now[section] }));

  const grouped = useMemo(() => {
    const map = new Map<string, { id: string; name: string; icon: string }[]>();
    for (const i of data.interests) map.set(i.category, [...(map.get(i.category) ?? []), i]);
    return [...map.entries()];
  }, [data]);

  const completion = data.me!.profileCompletion;

  // Arriving from a "next step" link: bring that section into view once it exists.
  useEffect(() => {
    if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ block: "start" });
  }, [tab]);

  const toggle = <T,>(list: T[], item: T, max = Number.POSITIVE_INFINITY) => (list.includes(item) ? list.filter((x) => x !== item) : list.length >= max ? list : [...list, item]);

  async function saveBasics() {
    const res = await updateProfile({
      input: {
        displayName: form.displayName,
        bio: form.bio || null,
        countryCode: form.countryCode,
        city: form.city.trim() || null,
        gender: form.gender || null,
        pronouns: form.pronouns || null,
        occupation: form.occupation || null,
        education: form.education || null,
        communicationStyle: form.communicationStyle || null,
        loveLanguages: form.loveLanguages,
        coreValues: form.coreValues,
        lifestyle: Object.entries(form.lifestyle)
          .filter(([, v]) => v)
          .map(([key, value]) => ({ key, value })),
      },
    });
    if (res.error) toast.error(errorMessage(res.error));
    else {
      markSaved("basics");
      toast.success("Profile saved");
      refetch();
    }
  }

  if (!tab) {
    return (
      <div className="space-y-4">
        {!p.isPhotoVerified ? <GetVerifiedCard compact /> : null}
        <ProfileShowcase
          p={p}
          editHref={(t) => `/app/profile?edit=${t}`}
          completion={completion.percent < 100 ? completion : undefined}
          onChanged={refetch}
          actions={
            <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
              <Button variant="accent" className="w-full rounded-full" onClick={() => openTab("basics")}>
                <Pencil /> Edit profile
              </Button>
              <Button asChild variant="outline" className="w-full rounded-full">
                <Link href={`/app/profile/${p.id}`}>
                  <Eye /> Preview
                </Link>
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header className="flex items-center gap-3">
        <button type="button" aria-label="Back to your profile" onClick={() => openTab(null)} className="grid size-10 place-items-center rounded-full text-ink hover:bg-ink/5">
          <ArrowLeft className="size-6" />
        </button>
        <h1 className="flex-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">Edit profile</h1>
        <Button asChild variant="outline" size="sm" className="rounded-full">
          <Link href={`/app/profile/${p.id}`}>
            <Eye /> Preview
          </Link>
        </Button>
      </header>
      <div role="tablist" aria-label="Profile sections" className="flex flex-wrap gap-2">
        {EDIT_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => openTab(t.key)}
            className={cn(
              "h-10 rounded-full border px-5 text-sm font-semibold transition",
              tab === t.key ? "border-accent-strong bg-accent-strong text-white shadow-soft" : "border-ink/15 bg-surface/70 text-ink hover:border-accent-strong/50",
            )}
          >
            {t.key === "compliments" ? `Compliments (${data.myCompliments.length})` : t.label}
          </button>
        ))}
      </div>

      {tab === "basics" ? (
        <>
          <Card id="about">
            <CardHeader title="Basic details" description="Your core info helps people get to know you." />
            <CardBody className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Display name">{(f) => <Input {...f} maxLength={40} value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />}</Field>
                <CountryField value={form.countryCode} onChange={(countryCode) => setForm({ ...form, countryCode, city: "" })} />
                <CityField countryCode={form.countryCode} value={form.city} onChange={(city) => setForm({ ...form, city })} />
                <Field label="Gender">
                  {(f) => (
                    <NativeSelect {...f} value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value as Gender | "" })}>
                      <option value="">Prefer not to say</option>
                      {GENDERS.map((g) => (
                        <option key={g} value={g}>
                          {GENDER_LABEL[g]}
                        </option>
                      ))}
                    </NativeSelect>
                  )}
                </Field>
                <Field label="Pronouns">{(f) => <Input {...f} maxLength={30} value={form.pronouns} onChange={(e) => setForm({ ...form, pronouns: e.target.value })} />}</Field>
                <Field label="Work">{(f) => <Input {...f} maxLength={80} value={form.occupation} onChange={(e) => setForm({ ...form, occupation: e.target.value })} />}</Field>
                <Field label="Education">{(f) => <Input {...f} maxLength={80} value={form.education} onChange={(e) => setForm({ ...form, education: e.target.value })} />}</Field>
              </div>
              <Field label="Bio" hint={`${form.bio.length}/500`}>
                {(f) => <Textarea {...f} rows={4} maxLength={500} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />}
              </Field>
              <div>
                <Button
                  size="sm"
                  variant="soft"
                  disabled={bioState.fetching}
                  onClick={async () => {
                    const res = await genBio({ input: { currentBio: form.bio || null, tone: "warm" } });
                    if (res.error) toast.error(errorMessage(res.error));
                    else setBioIdeas(res.data!.generateBioSuggestions.suggestions);
                  }}
                >
                  {bioState.fetching ? <Loader2 className="animate-spin" /> : <Bot />} Bio ideas from Cupid
                </Button>
                {bioIdeas.length ? (
                  <div className="mt-2 space-y-2">
                    {bioIdeas.map((b) => (
                      <button key={b} onClick={() => setForm({ ...form, bio: b.slice(0, 500) })} className="block w-full rounded-xl bg-canvas p-3 text-left text-sm text-ink hover:bg-accent-soft">
                        {b}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
              <SaveRow dirty={dirty("basics")} saving={saveState.fetching} onSave={saveBasics} />
            </CardBody>
          </Card>
        </>
      ) : null}
      {tab === "photos" ? (
        <>
          <PhotoStrikesNotice />
          <Card id="photos">
            <CardHeader title="Photos" description="Your profile picture and up to 5 more; you can choose several at once. JPG, PNG or WebP. Photos can be reported and removed by moderators." />
            <CardBody>
              <PhotoManager photos={p.photos} name={p.displayName} seed={p.avatarSeed} onChanged={refetch} />
            </CardBody>
          </Card>
          <div id="voice" className="scroll-mt-24">
            <VoiceHelloCard url={p.voiceIntroUrl} onChanged={refetch} />
          </div>
        </>
      ) : null}
      {tab === "preferences" ? (
        <>
          <Card id="intentions">
            <CardHeader title="Intention & connection" description="What you're looking for is shown on your profile, so people know your intention up front." />
            <CardBody className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {INTENTIONS.map((i) => (
                  <Chip key={i} selected={intentions.includes(i)} onClick={() => setIntentionList([i])}>
                    {INTENTION_INFO[i].label}
                  </Chip>
                ))}
              </div>
              <p className="text-sm font-semibold text-ink">Connection energy (pick one)</p>
              <div className="flex flex-wrap gap-2">
                {ENERGY_LEVELS.map((e) => (
                  <Chip key={e.level} selected={energy.includes(e.level)} onClick={() => setEnergy([e.level])} title={e.description}>
                    {e.level}. {e.label}
                  </Chip>
                ))}
              </div>
              <SaveRow
                label="Save intention"
                dirty={dirty("intention")}
                saving={intentState.fetching}
                blocked={intentions.length === 0 ? "Choose what you're looking for to save." : null}
                onSave={async () => {
                  const res = await setIntentions({ intentions, energyLevels: energy });
                  if (res.error) toast.error(errorMessage(res.error));
                  else {
                    markSaved("intention");
                    toast.success("Intention updated");
                  }
                }}
              />
            </CardBody>
          </Card>
          <Card id="preferences">
            <CardHeader title="Lifestyle & preferences" description="How you like to connect, what you value and how you live." />
            <CardBody className="space-y-4">
              <Field label="Preferred way to keep in touch">
                {(f) => (
                  <NativeSelect {...f} value={form.communicationStyle} onChange={(e) => setForm({ ...form, communicationStyle: e.target.value as CommunicationStyle | "" })}>
                    <option value="">Choose…</option>
                    {COMMUNICATION_STYLES.map((c) => (
                      <option key={c} value={c}>
                        {COMMUNICATION_LABEL[c]}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </Field>
              <div>
                <p className="text-sm font-semibold text-ink">Love languages (up to 3)</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {Object.entries(LOVE_LANGUAGE_LABEL).map(([k, v]) => (
                    <Chip key={k} selected={form.loveLanguages.includes(k)} onClick={() => setForm({ ...form, loveLanguages: toggle(form.loveLanguages, k, 3) })}>
                      {v}
                    </Chip>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-sm font-semibold text-ink">Values (up to 5)</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {Object.entries(CORE_VALUE_LABEL).map(([k, v]) => (
                    <Chip key={k} selected={form.coreValues.includes(k)} onClick={() => setForm({ ...form, coreValues: toggle(form.coreValues, k, 5) })}>
                      {v}
                    </Chip>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(Object.keys(LIFESTYLE_FIELDS) as LifestyleKey[]).map((k) => (
                  <Field key={k} label={LIFESTYLE_FIELDS[k].label}>
                    {(f) => (
                      <NativeSelect {...f} value={form.lifestyle[k] ?? ""} onChange={(e) => setForm({ ...form, lifestyle: { ...form.lifestyle, [k]: e.target.value } })}>
                        <option value="">Prefer not to say</option>
                        {LIFESTYLE_FIELDS[k].options.map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </NativeSelect>
                    )}
                  </Field>
                ))}
              </div>
              <SaveRow dirty={dirty("basics")} saving={saveState.fetching} onSave={saveBasics} />
            </CardBody>
          </Card>
        </>
      ) : null}
      {tab === "interests" ? (
        <>
          <Card id="interests">
            <CardHeader title="Interests" description={`${interestIds.length} selected. Up to ${MAX_INTERESTS_PER_TOPIC} in each topic, at least ${MIN_INTERESTS} altogether.`} />
            <CardBody className="space-y-4">
              {grouped.map(([cat, list]) => (
                <div key={cat}>
                  <p className="text-xs font-bold text-ink-muted">{cat}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {list.map((i) => (
                      <Chip
                        key={i.id}
                        selected={interestIds.includes(i.id)}
                        disabled={!interestIds.includes(i.id) && list.filter((x) => interestIds.includes(x.id)).length >= MAX_INTERESTS_PER_TOPIC}
                        onClick={() => setInterestIds(toggle(interestIds, i.id))}
                      >
                        <Icon name={i.icon} /> {i.name}
                      </Chip>
                    ))}
                  </div>
                </div>
              ))}
              <SaveRow
                label="Save interests"
                dirty={dirty("interests")}
                saving={interestState.fetching}
                blocked={interestIds.length < MIN_INTERESTS ? `Not saved yet: choose at least ${MIN_INTERESTS} interests.` : null}
                onSave={async () => {
                  const res = await setInterests({ interestIds });
                  if (res.error) toast.error(errorMessage(res.error));
                  else {
                    markSaved("interests");
                    toast.success("Interests updated");
                  }
                }}
              />
            </CardBody>
          </Card>
        </>
      ) : null}
      {tab === "prompts" ? (
        <>
          <Card id="prompts">
            <CardHeader title="Prompts" description="Answer as many as you like." />
            <CardBody className="space-y-3">
              {data.profilePromptCatalogue.map((pr) => {
                return (
                  <Field key={pr.key} label={pr.prompt}>
                    {(f) => <Input {...f} maxLength={300} value={prompts[pr.key] ?? ""} onChange={(e) => setPrompts({ ...prompts, [pr.key]: e.target.value })} />}
                  </Field>
                );
              })}
              <SaveRow
                label="Save prompts"
                dirty={dirty("prompts")}
                saving={promptState.fetching}
                onSave={async () => {
                  const res = await upsertPrompts({ prompts: Object.entries(prompts).filter(([, v]) => v.trim()).map(([key, answer]) => ({ key, answer })) });
                  if (res.error) toast.error(errorMessage(res.error));
                  else {
                    markSaved("prompts");
                    toast.success("Prompts saved");
                  }
                }}
              />
            </CardBody>
          </Card>
        </>
      ) : null}

        {tab === "achievements" ? (
        <div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.myAchievements.map((a) => (
              <Card key={a.key} className={cn("p-4", !a.earned && "opacity-80")}>
                <div className="flex items-center gap-3">
                  <span className={cn("grid size-11 place-items-center rounded-xl", a.earned ? "bg-accent-strong text-white" : "bg-ink/6 text-ink-muted")}>
                    <Icon name={a.icon} className="size-5" />
                  </span>
                  <div>
                    <p className="font-display font-bold text-ink">{a.title}</p>
                    <p className="text-xs text-ink-muted">{a.description}</p>
                  </div>
                </div>
                <Progress value={(a.progress / a.target) * 100} className="mt-3" label={a.title} />
                <p className="mt-1 text-right text-xs text-ink-muted">{a.earned ? "Earned" : `${a.progress}/${a.target}`}</p>
              </Card>
            ))}
          </div>
          <p className="mt-4 flex items-center gap-2 text-sm text-ink-muted">
            <Trophy className="size-4" /> Achievements are just for fun. They never unlock access to people.
          </p>
        </div>
        ) : null}

        {tab === "compliments" ? (
        <div>
          {data.myCompliments.length ? (
            <ul className="space-y-2">
              {data.myCompliments.map((c) => (
                <li key={c.id} className="flex items-center gap-3 rounded-2xl theme-ivory p-4 shadow-soft">
                  <Smile className="size-5 text-accent-ink" />
                  <p className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-ink wrap-anywhere">
                    <Badge tone="plum">Anonymous</Badge> “{c.body}”
                  </p>
                  <Button size="sm" variant="ghost" onClick={async () => { await hideCompliment({ id: c.id, report: false }); refetch(); }}>
                    Hide
                  </Button>
                  <Button size="icon-sm" variant="ghost" aria-label="Report compliment" onClick={async () => { await hideCompliment({ id: c.id, report: true }); toast.success("Reported and hidden"); refetch(); }}>
                    <Flag />
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-muted">No compliments yet. They&apos;re anonymous to you, but not to our safety team.</p>
          )}
        </div>
        ) : null}
    </div>
  );
}
